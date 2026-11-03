import { Inject, Injectable } from '@nestjs/common';
import { evaluarPrecio, pesoReputacion, precioPorUnidad, type Evidencia, type ResultadoPrecio } from '@pj/domain';
import { and, eq, sql } from 'drizzle-orm';
import { CONFIG, type Config } from '../../comun/config';
import type { Ejecutor } from '../../infra/db';
import { precioVigente } from '../../infra/esquema';
import { CatalogoServicio } from '../catalogo';
import { EstablecimientosServicio } from '../establecimientos';
import { RegistroEvidencias } from './fuente-evidencias';

const VENTANA_DIAS = 30;

type FilaEvidencia = {
  id: string;
  tipo: string;
  reporte_id: string | null;
  valor_cop: number;
  fuente: string;
  observado_en: Date;
  cercania_verificada: boolean;
  anomalo: boolean;
  origen: string;
  creado_en: Date | null;
  aceptados: number | null;
  rechazados: number | null;
}

/**
 * Único punto de escritura de la proyección `precio_vigente` (ADR-0002). Recalcula la fila de un par
 * presentación–establecimiento a partir de todas sus evidencias de los últimos 30 días.
 */
@Injectable()
export class ProyectorPrecioVigente {
  constructor(
    private readonly catalogo: CatalogoServicio,
    private readonly establecimientos: EstablecimientosServicio,
    @Inject(CONFIG) private readonly config: Config,
    private readonly extensiones: RegistroEvidencias,
  ) {}

  async recalcular(ejecutor: Ejecutor, presentacionId: string, establecimientoId: string, ahora: Date): Promise<ResultadoPrecio | null> {
    const pres = await this.catalogo.obtenerPresentacion(presentacionId, ejecutor);
    const est = await this.establecimientos.obtener(establecimientoId, ejecutor);
    const desde = new Date(ahora.getTime() - VENTANA_DIAS * 86_400_000);
    const incluirSinteticos = this.config.MOSTRAR_SINTETICOS === 'true';

    const filas = await ejecutor.execute<FilaEvidencia>(sql`
      SELECT r.id, CASE WHEN r.con_foto THEN 'reporte_con_foto' ELSE 'reporte' END AS tipo, NULL::uuid AS reporte_id,
             r.valor_cop, r.fuente, r.observado_en, r.cercania_verificada, r.anomalo, r.origen,
             u.creado_en, rep.aceptados, rep.rechazados
      FROM reporte_precio r
      LEFT JOIN usuario u ON u.id = r.usuario_id
      LEFT JOIN reputacion rep ON rep.usuario_id = r.usuario_id
      WHERE r.presentacion_id = ${presentacionId} AND r.establecimiento_id = ${establecimientoId}
        AND r.estado = 'publicado' AND r.observado_en >= ${desde}
        ${incluirSinteticos ? sql`` : sql`AND r.origen <> 'sintetico'`}
      UNION ALL
      SELECT v.id, CASE WHEN v.tipo = 'confirmacion' THEN 'confirmacion' ELSE 'refutacion' END, v.reporte_id,
             0, v.fuente, v.creado_en, v.cercania_verificada, false, 'comunidad',
             u.creado_en, rep.aceptados, rep.rechazados
      FROM voto_precio v
      JOIN reporte_precio r ON r.id = v.reporte_id
      LEFT JOIN usuario u ON u.id = v.usuario_id
      LEFT JOIN reputacion rep ON rep.usuario_id = v.usuario_id
      WHERE r.presentacion_id = ${presentacionId} AND r.establecimiento_id = ${establecimientoId}
        AND r.estado = 'publicado' AND r.observado_en >= ${desde}`);

    const evidencias: Evidencia[] = filas.rows.map((f) => ({
      id: f.id,
      tipo: f.tipo as Evidencia['tipo'],
      reporteId: f.reporte_id ?? undefined,
      valorCop: Number(f.valor_cop),
      fuente: f.fuente,
      observadoEn: new Date(f.observado_en),
      pesoReputacion: f.creado_en
        ? pesoReputacion({ aceptados: f.aceptados ?? 0, rechazados: f.rechazados ?? 0, creadaEn: new Date(f.creado_en) }, ahora)
        : 0.4,
      cercaniaVerificada: f.cercania_verificada,
      pendiente: f.anomalo,
    }));
    // Puerto de extensión (ADR-0024): p. ej. el precio oficial del comercio (ADR-0012).
    const adicionales = await this.extensiones.evidencias(ejecutor, presentacionId, establecimientoId, desde);
    evidencias.push(...adicionales);

    const resultado = evaluarPrecio({ evidencias, tipoVigencia: pres.tipoVigencia, ahora });
    const clave = and(eq(precioVigente.presentacionId, presentacionId), eq(precioVigente.establecimientoId, establecimientoId));
    if (!resultado) {
      await ejecutor.delete(precioVigente).where(clave);
      return null;
    }

    const candidatos = [
      ...filas.rows.map((f) => ({ id: f.id, observadoEn: new Date(f.observado_en), origen: f.origen })),
      ...adicionales.map((e) => ({ id: e.id, observadoEn: e.observadoEn, origen: 'oficial' })),
    ];
    const representativo = candidatos.filter((c) => resultado.reporteIds.includes(c.id)).sort((a, b) => b.observadoEn.getTime() - a.observadoEn.getTime())[0]!;
    const { valor: precioUnidad, unidadBase } = precioPorUnidad(resultado.valorCop, pres);
    const enRevision = await ejecutor.execute<{ existe: boolean }>(sql`
      SELECT EXISTS (SELECT 1 FROM solicitud_correccion s WHERE s.establecimiento_id = ${establecimientoId} AND s.estado = 'abierta'
        AND (s.reporte_id IS NULL OR s.reporte_id IN (${sql.join(resultado.reporteIds.map((id) => sql`${id}::uuid`), sql`, `)}))) AS existe`);

    const valores = {
      presentacionId,
      establecimientoId,
      productoId: pres.productoId,
      reporteId: representativo.id,
      valorCop: resultado.valorCop,
      precioUnidad,
      unidadBase,
      confianza: resultado.confianza,
      estado: resultado.estado,
      fuentes: resultado.fuentes,
      confirmaciones: resultado.confirmaciones,
      observadoEn: resultado.observadoEn,
      origen: resultado.incluyeOficial ? 'oficial' : representativo.origen,
      enRevision: enRevision.rows[0]?.existe ?? false,
      enConflicto: resultado.enConflicto,
      lat: est.ubicacion.lat,
      lon: est.ubicacion.lon,
      actualizadoEn: ahora,
    };
    await ejecutor
      .insert(precioVigente)
      .values(valores)
      .onConflictDoUpdate({ target: [precioVigente.presentacionId, precioVigente.establecimientoId], set: valores });
    return resultado;
  }
}
