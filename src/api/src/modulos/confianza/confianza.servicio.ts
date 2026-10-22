import { Inject, Injectable } from '@nestjs/common';
import { bandaDesdeReferencia, estadisticaRobusta, pesoReputacion, type ReferenciasAnomalia, type UnidadBase } from '@pj/domain';
import { eq, sql } from 'drizzle-orm';
import { DB, type Db, type Ejecutor } from '../../infra/db';
import { reputacion, usuario } from '../../infra/esquema';

export interface ContextoAutor {
  peso: number;
  fuente: string;
  rol: string;
  estado: string;
  verificado: boolean;
}

/**
 * Parámetros del modelo de confianza que dependen de datos: reputación, fuente independiente y
 * referencias para la detección de anomalías (ADR-0009, ADR-0021).
 */
@Injectable()
export class ConfianzaServicio {
  constructor(@Inject(DB) private readonly db: Db) {}

  async contextoAutor(usuarioId: string, ahora: Date, ejecutor: Ejecutor = this.db): Promise<ContextoAutor | null> {
    const [f] = await ejecutor
      .select({ u: usuario, aceptados: reputacion.aceptados, rechazados: reputacion.rechazados })
      .from(usuario)
      .leftJoin(reputacion, eq(reputacion.usuarioId, usuario.id))
      .where(eq(usuario.id, usuarioId));
    if (!f) return null;
    return {
      peso: pesoReputacion({ aceptados: f.aceptados ?? 0, rechazados: f.rechazados ?? 0, creadaEn: f.u.creadoEn }, ahora),
      fuente: f.u.grupoIndependencia ?? f.u.id,
      rol: f.u.rol,
      estado: f.u.estado,
      verificado: f.u.verificado,
    };
  }

  /**
   * Referencias para RN-07, calculadas en línea (ADR-0021): precios por unidad de la presentación en
   * 30 días sin anomalías ni ocultos, banda mayorista SIPSA del producto y mediana de la categoría.
   */
  async referenciasAnomalia(
    p: { presentacionId: string; productoId: string; categoriaId: string; unidadBase: UnidadBase },
    ahora: Date,
    ejecutor: Ejecutor = this.db,
  ): Promise<ReferenciasAnomalia> {
    const desde = new Date(ahora.getTime() - 30 * 86_400_000);
    const valores = await ejecutor.execute<{ precio_unidad: number }>(sql`
      SELECT precio_unidad FROM reporte_precio
      WHERE presentacion_id = ${p.presentacionId} AND observado_en >= ${desde} AND anomalo = false AND estado = 'publicado'`);
    const refs: ReferenciasAnomalia = {};
    if (valores.rows.length > 0) refs.estadistica = estadisticaRobusta(valores.rows.map((v) => Number(v.precio_unidad)));

    if (p.unidadBase === 'kg') {
      const ref = await ejecutor.execute<{ precio_kg: number }>(sql`
        SELECT precio_kg FROM referencia_mayorista WHERE producto_id = ${p.productoId} ORDER BY fecha DESC LIMIT 1`);
      if (ref.rows[0]) refs.banda = bandaDesdeReferencia(Number(ref.rows[0].precio_kg));
    }
    const cat = await ejecutor.execute<{ mediana: number | null }>(sql`
      SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY r.precio_unidad) AS mediana
      FROM reporte_precio r
      JOIN presentacion pr ON pr.id = r.presentacion_id
      JOIN producto pd ON pd.id = pr.producto_id
      WHERE pd.categoria_id = ${p.categoriaId} AND r.observado_en >= ${desde} AND r.anomalo = false AND r.estado = 'publicado'
        AND pr.unidad IN (${sql.join(unidadesDe(p.unidadBase).map((u) => sql`${u}`), sql`, `)})`);
    const med = cat.rows[0]?.mediana;
    if (med !== null && med !== undefined) refs.medianaCategoria = Number(med);
    return refs;
  }

  /** Tarea diferida: reputación derivada del historial (aceptados = publicados y corroborados; rechazados = ocultos o refutados ≥ 2). */
  async recalcularReputaciones(ahora: Date): Promise<number> {
    const r = await this.db.execute(sql`
      INSERT INTO reputacion (usuario_id, aceptados, rechazados, peso, actualizado_en)
      SELECT u.id,
        COUNT(*) FILTER (WHERE r.estado = 'publicado' AND r.anomalo = false
                         AND (EXISTS (SELECT 1 FROM voto_precio v WHERE v.reporte_id = r.id AND v.tipo = 'confirmacion')
                              OR EXISTS (SELECT 1 FROM precio_vigente pv WHERE pv.presentacion_id = r.presentacion_id
                                         AND pv.establecimiento_id = r.establecimiento_id AND pv.fuentes >= 2
                                         AND abs(pv.valor_cop - r.valor_cop) <= greatest(0.02 * pv.valor_cop, 50)))),
        COUNT(*) FILTER (WHERE r.estado = 'oculto'
                         OR (SELECT count(*) FROM voto_precio v WHERE v.reporte_id = r.id AND v.tipo = 'refutacion') >= 2),
        0.4, ${ahora}
      FROM usuario u LEFT JOIN reporte_precio r ON r.usuario_id = u.id
      GROUP BY u.id
      ON CONFLICT (usuario_id) DO UPDATE SET aceptados = EXCLUDED.aceptados, rechazados = EXCLUDED.rechazados, actualizado_en = EXCLUDED.actualizado_en`);
    const filas = await this.db.select({ u: usuario, rep: reputacion }).from(usuario).innerJoin(reputacion, eq(reputacion.usuarioId, usuario.id));
    for (const f of filas) {
      const peso = pesoReputacion({ aceptados: f.rep.aceptados, rechazados: f.rep.rechazados, creadaEn: f.u.creadoEn }, ahora);
      if (Math.abs(peso - f.rep.peso) > 1e-9) await this.db.update(reputacion).set({ peso }).where(eq(reputacion.usuarioId, f.u.id));
    }
    return r.rowCount ?? 0;
  }

  /**
   * Tarea diferida (RN-08): agrupa cuentas no independientes —misma huella de dispositivo, o tres o más
   * creadas desde la misma red en la misma hora— y reasigna la fuente de sus reportes y votos.
   * Devuelve los pares presentación–establecimiento afectados para recalcularlos.
   */
  async detectarGruposNoIndependientes(): Promise<Array<{ presentacionId: string; establecimientoId: string }>> {
    await this.db.execute(sql`
      WITH por_huella AS (
        SELECT id, min(id::text) OVER w AS g, count(*) OVER w AS n FROM usuario
        WHERE huella IS NOT NULL WINDOW w AS (PARTITION BY huella)
      ), por_red AS (
        SELECT id, min(id::text) OVER w AS g, count(*) OVER w AS n FROM usuario
        WHERE red_prefijo IS NOT NULL WINDOW w AS (PARTITION BY red_prefijo, date_trunc('hour', creado_en))
      ), candidatos AS (
        SELECT id, g FROM por_huella WHERE n >= 2
        UNION ALL
        SELECT id, g FROM por_red WHERE n >= 3
      ), asignado AS (
        SELECT id, min(g)::uuid AS grupo FROM candidatos GROUP BY id
      )
      UPDATE usuario u SET grupo_independencia = CASE WHEN a.grupo <> u.id THEN a.grupo END
      FROM asignado a WHERE u.id = a.id`);
    const cambios = await this.db.execute<{ presentacion_id: string; establecimiento_id: string }>(sql`
      WITH r AS (
        UPDATE reporte_precio rp SET fuente = COALESCE(u.grupo_independencia, u.id)::text
        FROM usuario u WHERE rp.usuario_id = u.id AND rp.fuente <> COALESCE(u.grupo_independencia, u.id)::text
        RETURNING rp.presentacion_id, rp.establecimiento_id
      ) SELECT DISTINCT presentacion_id, establecimiento_id FROM r`);
    await this.db.execute(sql`
      UPDATE voto_precio v SET fuente = COALESCE(u.grupo_independencia, u.id)::text
      FROM usuario u WHERE v.usuario_id = u.id AND v.fuente <> COALESCE(u.grupo_independencia, u.id)::text`);
    return cambios.rows.map((c) => ({ presentacionId: c.presentacion_id, establecimientoId: c.establecimiento_id }));
  }
}

function unidadesDe(base: UnidadBase): string[] {
  if (base === 'kg') return ['g', 'kg', 'lb_co', 'lb'];
  if (base === 'L') return ['ml', 'cc', 'L'];
  return ['und', 'docena'];
}
