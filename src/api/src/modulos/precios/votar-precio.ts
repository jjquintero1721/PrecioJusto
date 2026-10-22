import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { UsuarioActual } from '../../comun/auth';
import { BusEventos } from '../../comun/eventos';
import { ErrorHttp } from '../../comun/http';
import { Reloj } from '../../comun/reloj';
import { DB, type Db } from '../../infra/db';
import { reportePrecio, votoPrecio } from '../../infra/esquema';
import { ConfianzaServicio } from '../confianza';
import { ProyectorPrecioVigente } from './proyector';

const VOTOS_POR_HORA = 60;

/** Caso de uso RF-06: confirmar o refutar un precio (ADR-0009). */
@Injectable()
export class VotarPrecio {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly reloj: Reloj,
    private readonly confianza: ConfianzaServicio,
    private readonly proyector: ProyectorPrecioVigente,
    private readonly eventos: BusEventos,
  ) {}

  async ejecutar(reporteId: string, tipo: 'confirma' | 'refuta', cercaniaVerificada: boolean, usuario: UsuarioActual) {
    const ahora = this.reloj.ahora();
    const autor = await this.confianza.contextoAutor(usuario.id, ahora);
    if (!autor || autor.estado !== 'activo' || !autor.verificado || autor.rol !== 'reportante') {
      throw new ErrorHttp(HttpStatus.FORBIDDEN, 'Solo las cuentas de reportante habilitadas pueden votar');
    }
    const [reporte] = await this.db.select().from(reportePrecio).where(eq(reportePrecio.id, reporteId));
    if (!reporte || reporte.estado !== 'publicado') throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Precio no encontrado');
    if (reporte.usuarioId === usuario.id || reporte.fuente === autor.fuente) {
      throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'No puedes votar tu propio precio');
    }
    const [recientes] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(votoPrecio)
      .where(and(eq(votoPrecio.usuarioId, usuario.id), gte(votoPrecio.creadoEn, new Date(ahora.getTime() - 3_600_000))));
    if ((recientes?.n ?? 0) >= VOTOS_POR_HORA) throw new ErrorHttp(HttpStatus.TOO_MANY_REQUESTS, 'Límite de votos alcanzado', undefined, { retryAfter: 3600 });

    const resultado = await this.db.transaction(async (tx) => {
      const insertado = await tx
        .insert(votoPrecio)
        .values({ reporteId, usuarioId: usuario.id, fuente: autor.fuente, tipo: tipo === 'confirma' ? 'confirmacion' : 'refutacion', cercaniaVerificada, creadoEn: ahora })
        .onConflictDoNothing()
        .returning({ id: votoPrecio.id });
      if (insertado.length === 0) throw new ErrorHttp(HttpStatus.CONFLICT, 'Ya votaste este precio');
      return this.proyector.recalcular(tx, reporte.presentacionId, reporte.establecimientoId, ahora);
    });
    this.eventos.emitir('precios.cambiaron', { presentacionId: reporte.presentacionId, establecimientoId: reporte.establecimientoId });
    return { estado: resultado?.estado ?? 'no_vigente', confianza: resultado?.confianza ?? 0, fuentes: resultado?.fuentes ?? 0 };
  }
}
