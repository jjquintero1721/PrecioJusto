import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { CONFIG, type Config } from '../../comun/config';
import { DB, type Db } from '../../infra/db';

export type FilaPrecioVigente = {
  reporte_id: string;
  presentacion_id: string;
  establecimiento_id: string;
  producto_id: string;
  valor_cop: number;
  precio_unidad: number;
  unidad_base: 'kg' | 'L' | 'und';
  confianza: number;
  estado: 'vigente' | 'advertencia' | 'pendiente' | 'no_vigente';
  fuentes: number;
  confirmaciones: number;
  observado_en: Date;
  origen: 'comunidad' | 'referencia' | 'sintetico' | 'oficial';
  en_revision: boolean;
  en_conflicto: boolean;
  e_nombre: string;
  e_tipo: string;
  e_direccion: string | null;
  e_barrio: string | null;
  e_estado: string;
  lat: number;
  lon: number;
  p_gtin: string | null;
  p_cantidad: number;
  p_unidad: string;
  p_empaque: number;
  p_descripcion: string;
  distancia_m: number | null;
}

/** Lectura de la proyección (ruta de consulta, ADR-0002): una consulta indexada con filtro espacial opcional. */
@Injectable()
export class LecturaPrecios {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async vigentes(q: {
    productoId?: string;
    /** Varios productos en una sola consulta (canasta comparada, ADR-0033). */
    productoIds?: string[];
    presentacionId?: string;
    punto?: { lat: number; lon: number };
    radioM?: number;
    incluirAdvertencia: boolean;
    limite?: number;
  }): Promise<FilaPrecioVigente[]> {
    const punto = q.punto ? sql`ST_SetSRID(ST_MakePoint(${q.punto.lon}, ${q.punto.lat}), 4326)::geography` : null;
    const estados = q.incluirAdvertencia ? sql`('vigente', 'advertencia')` : sql`('vigente')`;
    const filas = await this.db.execute<FilaPrecioVigente>(sql`
      SELECT pv.reporte_id, pv.presentacion_id, pv.establecimiento_id, pv.producto_id, pv.valor_cop, pv.precio_unidad,
             pv.unidad_base, pv.confianza, pv.estado, pv.fuentes, pv.confirmaciones, pv.observado_en, pv.origen, pv.en_revision, pv.en_conflicto,
             e.nombre AS e_nombre, e.tipo AS e_tipo, e.direccion AS e_direccion, e.barrio AS e_barrio, e.estado AS e_estado,
             pv.lat, pv.lon,
             p.gtin AS p_gtin, p.cantidad AS p_cantidad, p.unidad AS p_unidad, p.unidades_por_empaque AS p_empaque, p.descripcion AS p_descripcion,
             ${punto ? sql`ST_Distance(pv.ubicacion, ${punto})` : sql`NULL`} AS distancia_m
      FROM precio_vigente pv
      JOIN establecimiento e ON e.id = pv.establecimiento_id
      JOIN presentacion p ON p.id = pv.presentacion_id
      WHERE pv.estado IN ${estados}
        AND e.fusionado_en IS NULL
        ${this.filtroProducto(q)}
        ${punto ? sql`AND ST_DWithin(pv.ubicacion, ${punto}, ${q.radioM ?? 2000})` : sql``}
        ${this.config.MOSTRAR_SINTETICOS === 'true' ? sql`` : sql`AND pv.origen <> 'sintetico'`}
      LIMIT ${q.limite ?? 300}`);
    return filas.rows;
  }

  private filtroProducto(q: { productoId?: string; productoIds?: string[]; presentacionId?: string }) {
    if (q.presentacionId) return sql`AND pv.presentacion_id = ${q.presentacionId}`;
    if (q.productoIds) return sql`AND pv.producto_id IN (${sql.join(q.productoIds.map((id) => sql`${id}`), sql`, `)})`;
    return sql`AND pv.producto_id = ${q.productoId}`;
  }

  async referenciaMayorista(productoId: string): Promise<{ precioKg: number; mercado: string; fecha: string } | null> {
    const r = await this.db.execute<{ precio_kg: number; mercado: string; fecha: string }>(sql`
      SELECT precio_kg, mercado, fecha FROM referencia_mayorista WHERE producto_id = ${productoId} ORDER BY fecha DESC LIMIT 1`);
    const f = r.rows[0];
    return f ? { precioKg: Number(f.precio_kg), mercado: f.mercado, fecha: f.fecha } : null;
  }

  async historial(presentacionId: string, establecimientoId: string) {
    const r = await this.db.execute<{ observado_en: Date; valor_cop: number; estado: string; anomalo: boolean; origen: string }>(sql`
      SELECT observado_en, valor_cop, estado, anomalo, origen FROM reporte_precio
      WHERE presentacion_id = ${presentacionId} AND establecimiento_id = ${establecimientoId} AND estado = 'publicado'
      ORDER BY observado_en DESC LIMIT 100`);
    return r.rows.map((f) => ({
      observadoEn: new Date(f.observado_en).toISOString(),
      valorCop: Number(f.valor_cop),
      anomalo: f.anomalo,
      origen: f.origen,
    }));
  }
}
