import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { Rectificacion, Registro } from '@pj/contracts';
import { randomBytes } from 'node:crypto';
import { eq, or, sql } from 'drizzle-orm';
import { Tokens, type Rol, type UsuarioActual } from '../../comun/auth';
import { CONFIG, type Config } from '../../comun/config';
import { Cifrador, CIFRADOR, hashContrasena, huella, verificarContrasena } from '../../comun/cripto';
import { ErrorHttp } from '../../comun/http';
import { Reloj } from '../../comun/reloj';
import { DB, type Db } from '../../infra/db';
import { consentimiento, reputacion, usuario } from '../../infra/esquema';

/** Prefijo de red /24 (IPv4) o /48 (IPv6) como huella no reversible para RN-08. */
export function prefijoRed(ip: string): string {
  const limpia = ip.replace(/^::ffff:/, '');
  const prefijo = limpia.includes(':') ? limpia.split(':').slice(0, 3).join(':') : limpia.split('.').slice(0, 3).join('.');
  return huella(prefijo);
}

@Injectable()
export class IdentidadServicio {
  private readonly log = new Logger('Identidad');

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    @Inject(CONFIG) private readonly config: Config,
    private readonly tokens: Tokens,
    private readonly reloj: Reloj,
  ) {}

  /** RF-12 / RF-19: cuenta con seudónimo y autorización de tratamiento de datos (Ley 1581 de 2012). */
  async registrar(dto: Registro, ip: string, huellaDispositivo?: string): Promise<{ id: string; verificado: boolean }> {
    const correoHash = huella(dto.correo);
    const [existe] = await this.db
      .select({ id: usuario.id })
      .from(usuario)
      .where(or(eq(usuario.correoHash, correoHash), eq(usuario.seudonimo, dto.seudonimo)));
    if (existe) throw new ErrorHttp(HttpStatus.CONFLICT, 'El correo o el seudónimo ya están en uso');

    const token = randomBytes(24).toString('base64url');
    const auto = this.config.VERIFICACION_AUTOMATICA === 'true';
    const ahora = this.reloj.ahora();
    const id = await this.db.transaction(async (tx) => {
      const [u] = await tx
        .insert(usuario)
        .values({
          seudonimo: dto.seudonimo,
          correoHash,
          correoCifrado: this.cifrador.cifrar(dto.correo),
          contrasenaHash: await hashContrasena(dto.contrasena),
          // Una cuenta de comercio puede reclamar establecimientos; el reclamo lo verifica un moderador (ADR-0027).
          rol: dto.tipoCuenta,
          verificado: auto,
          tokenVerificacion: auto ? null : huella(token),
          huella: huellaDispositivo ? huella(huellaDispositivo) : null,
          redPrefijo: prefijoRed(ip),
          creadoEn: ahora,
        })
        .returning({ id: usuario.id });
      await tx.insert(reputacion).values({ usuarioId: u!.id });
      await tx.insert(consentimiento).values({ usuarioId: u!.id, finalidad: 'tratamiento_datos', versionPolitica: dto.autorizaciones.versionPolitica, otorgadoEn: ahora });
      if (dto.autorizaciones.comunicaciones) {
        await tx.insert(consentimiento).values({ usuarioId: u!.id, finalidad: 'comunicaciones', versionPolitica: dto.autorizaciones.versionPolitica, otorgadoEn: ahora });
      }
      return u!.id;
    });
    // Adaptador de correo de desarrollo: el enlace se registra en la bitácora en lugar de enviarse.
    if (!auto) this.log.log(`Verificación pendiente para ${dto.seudonimo}: /verificar?token=${token}`);
    return { id, verificado: auto };
  }

  async verificar(token: string): Promise<void> {
    const r = await this.db.update(usuario).set({ verificado: true, tokenVerificacion: null }).where(eq(usuario.tokenVerificacion, huella(token))).returning({ id: usuario.id });
    if (r.length === 0) throw new ErrorHttp(HttpStatus.BAD_REQUEST, 'Enlace de verificación inválido o ya usado');
  }

  async iniciarSesion(correo: string, contrasena: string): Promise<{ acceso: string; renovacion: string; usuario: UsuarioActual & { seudonimo: string } }> {
    const [u] = await this.db.select().from(usuario).where(eq(usuario.correoHash, huella(correo)));
    // Se verifica siempre una contraseña para no revelar por tiempo de respuesta si la cuenta existe.
    const valida = await verificarContrasena(contrasena, u?.contrasenaHash ?? 'argon2id$AAAAAAAAAAAAAAAAAAAAAA==$AAAA');
    if (!u || !valida) throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'Correo o contraseña incorrectos');
    if (u.estado !== 'activo') throw new ErrorHttp(HttpStatus.FORBIDDEN, 'La cuenta está suspendida');
    if (!u.verificado) throw new ErrorHttp(HttpStatus.FORBIDDEN, 'Verifique su correo antes de iniciar sesión');
    const actual: UsuarioActual = { id: u.id, rol: u.rol as Rol };
    return { acceso: await this.tokens.emitirAcceso(actual), renovacion: await this.tokens.emitirRenovacion(actual), usuario: { ...actual, seudonimo: u.seudonimo } };
  }

  async renovar(tokenRenovacion: string): Promise<{ acceso: string; renovacion: string }> {
    const actual = await this.tokens.verificar(tokenRenovacion, 'renovacion');
    const [u] = await this.db.select({ estado: usuario.estado, rol: usuario.rol }).from(usuario).where(eq(usuario.id, actual.id));
    if (!u || u.estado !== 'activo') throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'Sesión inválida');
    const vigente: UsuarioActual = { id: actual.id, rol: u.rol as Rol };
    return { acceso: await this.tokens.emitirAcceso(vigente), renovacion: await this.tokens.emitirRenovacion(vigente) };
  }

  /** RF-15: impacto privado de los aportes; nunca se publica. */
  async aportes(usuarioId: string) {
    const r = await this.db.execute<{ reportes: number; vigentes: number; confirmaciones: number; aceptados: number; peso: number }>(sql`
      SELECT
        (SELECT count(*)::int FROM reporte_precio WHERE usuario_id = ${usuarioId}) AS reportes,
        (SELECT count(*)::int FROM precio_vigente pv JOIN reporte_precio r ON r.id = pv.reporte_id WHERE r.usuario_id = ${usuarioId} AND pv.estado = 'vigente') AS vigentes,
        (SELECT count(*)::int FROM voto_precio v JOIN reporte_precio r ON r.id = v.reporte_id WHERE r.usuario_id = ${usuarioId} AND v.tipo = 'confirmacion') AS confirmaciones,
        COALESCE((SELECT aceptados FROM reputacion WHERE usuario_id = ${usuarioId}), 0) AS aceptados,
        COALESCE((SELECT peso FROM reputacion WHERE usuario_id = ${usuarioId}), 0.4) AS peso`);
    const f = r.rows[0]!;
    const nivel = f.peso >= 0.9 ? 'confiable' : f.peso >= 0.6 ? 'en_progreso' : 'nuevo';
    return { reportes: f.reportes, preciosVigentesConTuAporte: f.vigentes, confirmacionesRecibidas: f.confirmaciones, nivel };
  }

  /** Derecho de consulta (Ley 1581): datos personales que la plataforma conserva del titular. */
  async datos(usuarioId: string) {
    const [u] = await this.db.select().from(usuario).where(eq(usuario.id, usuarioId));
    if (!u) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Cuenta no encontrada');
    const autorizaciones = await this.db.select().from(consentimiento).where(eq(consentimiento.usuarioId, usuarioId));
    return {
      seudonimo: u.seudonimo,
      correo: this.cifrador.descifrar(u.correoCifrado),
      rol: u.rol,
      creadoEn: u.creadoEn.toISOString(),
      autorizaciones: autorizaciones.map((a) => ({ finalidad: a.finalidad, versionPolitica: a.versionPolitica, otorgadoEn: a.otorgadoEn, revocadoEn: a.revocadoEn })),
      ubicacionAlmacenada: 'Ninguna: la plataforma no guarda su ubicación',
    };
  }

  /** Derecho de rectificación (RF-19): seudónimo y correo, sin repetir los de otra cuenta. */
  async rectificar(usuarioId: string, d: Rectificacion): Promise<{ seudonimo: string; correo: string }> {
    const cambios: Partial<typeof usuario.$inferInsert> = {};
    if (d.seudonimo !== undefined) cambios.seudonimo = d.seudonimo;
    if (d.correo !== undefined) {
      cambios.correoHash = huella(d.correo);
      cambios.correoCifrado = this.cifrador.cifrar(d.correo);
    }
    const repetidos = await this.db
      .select({ id: usuario.id })
      .from(usuario)
      .where(or(cambios.seudonimo ? eq(usuario.seudonimo, cambios.seudonimo) : undefined, cambios.correoHash ? eq(usuario.correoHash, cambios.correoHash) : undefined));
    if (repetidos.some((x) => x.id !== usuarioId)) throw new ErrorHttp(HttpStatus.CONFLICT, 'Ese seudónimo o correo ya está en uso');
    await this.db.update(usuario).set(cambios).where(eq(usuario.id, usuarioId));
    const datos = await this.datos(usuarioId);
    return { seudonimo: datos.seudonimo, correo: datos.correo };
  }

  /** Otorgar o revocar la autorización de comunicaciones (RF-19); la de tratamiento se revoca suprimiendo la cuenta. */
  async autorizarComunicaciones(usuarioId: string, otorgar: boolean): Promise<void> {
    const ahora = this.reloj.ahora();
    if (otorgar) {
      const vigente = await this.db.execute(sql`SELECT 1 FROM consentimiento WHERE usuario_id = ${usuarioId} AND finalidad = 'comunicaciones' AND revocado_en IS NULL`);
      if (vigente.rows.length === 0) await this.db.insert(consentimiento).values({ usuarioId, finalidad: 'comunicaciones', versionPolitica: '1.0', otorgadoEn: ahora });
    } else {
      await this.db.execute(sql`UPDATE consentimiento SET revocado_en = ${ahora} WHERE usuario_id = ${usuarioId} AND finalidad = 'comunicaciones' AND revocado_en IS NULL`);
    }
  }

  /** Derecho de supresión: se elimina la cuenta; los precios aportados se conservan sin vínculo con la persona. */
  async suprimir(usuarioId: string): Promise<void> {
    await this.db.delete(usuario).where(eq(usuario.id, usuarioId));
  }
}
