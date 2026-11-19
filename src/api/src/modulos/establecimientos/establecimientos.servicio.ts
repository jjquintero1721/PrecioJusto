import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Establecimiento, PropuestaEstablecimiento } from '@pj/contracts';
import { duplicadosCercanos, normalizarNombre, PARAMETROS_GEO } from '@pj/domain';
import { eq, sql } from 'drizzle-orm';
import { BusEventos } from '../../comun/eventos';
import { ErrorHttp } from '../../comun/http';
import { DB, type Db, type Ejecutor } from '../../infra/db';
import { establecimiento } from '../../infra/esquema';

type Fila = typeof establecimiento.$inferSelect;

export function aContrato(e: Pick<Fila, 'id' | 'nombre' | 'tipo' | 'direccion' | 'barrio' | 'lat' | 'lon' | 'estado'>): Establecimiento {
  return {
    id: e.id,
    nombre: e.nombre,
    tipo: e.tipo as Establecimiento['tipo'],
    direccion: e.direccion,
    barrio: e.barrio,
    ubicacion: { lat: e.lat, lon: e.lon },
    estado: e.estado === 'activo' ? 'activo' : 'pendiente',
  };
}

@Injectable()
export class EstablecimientosServicio {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly eventos: BusEventos,
  ) {}

  /** RF-08: directorio; con punto, filtra por radio (ST_DWithin) y ordena por distancia. */
  async listar(q: { lat?: number; lon?: number; radio: number; limite: number }): Promise<Array<Establecimiento & { distanciaM: number | null }>> {
    const conPunto = q.lat !== undefined && q.lon !== undefined;
    const punto = conPunto ? sql`ST_SetSRID(ST_MakePoint(${q.lon}, ${q.lat}), 4326)::geography` : sql`NULL`;
    const filas = await this.db.execute<Fila & { distancia_m: number | null }>(sql`
      SELECT id, nombre, tipo, direccion, barrio, lat, lon, estado,
             ${conPunto ? sql`ST_Distance(ubicacion, ${punto})` : sql`NULL`} AS distancia_m
      FROM establecimiento
      WHERE fusionado_en IS NULL AND estado <> 'rechazado' ${conPunto ? sql`AND ST_DWithin(ubicacion, ${punto}, ${q.radio})` : sql``}
      ORDER BY ${conPunto ? sql`distancia_m` : sql`nombre`}
      LIMIT ${q.limite}`);
    return filas.rows.map((f) => ({ ...aContrato(f), distanciaM: f.distancia_m === null ? null : Math.round(Number(f.distancia_m)) }));
  }

  async obtener(id: string, ejecutor: Ejecutor = this.db): Promise<Establecimiento & { fusionadoEn: string | null }> {
    const [e] = await ejecutor.select().from(establecimiento).where(eq(establecimiento.id, id));
    if (!e) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Establecimiento no encontrado');
    return { ...aContrato(e), fusionadoEn: e.fusionadoEn };
  }

  /** RF-09 / RN-10: propone un establecimiento advirtiendo duplicados a menos de 75 m con nombre similar. */
  async proponer(dto: PropuestaEstablecimiento, usuarioId: string, confirmarNuevo: boolean): Promise<Establecimiento> {
    if (!confirmarNuevo) {
      const cercanos = await this.db.execute<Fila>(sql`
        SELECT id, nombre, lat, lon FROM establecimiento
        WHERE fusionado_en IS NULL
          AND ST_DWithin(ubicacion, ST_SetSRID(ST_MakePoint(${dto.ubicacion.lon}, ${dto.ubicacion.lat}), 4326)::geography, ${PARAMETROS_GEO.radioDuplicadoM})`);
      const candidatos = duplicadosCercanos(
        { nombre: dto.nombre, ubicacion: dto.ubicacion },
        cercanos.rows.map((c) => ({ id: c.id, nombre: c.nombre, ubicacion: { lat: c.lat, lon: c.lon } })),
      );
      if (candidatos.length > 0) {
        throw new ErrorHttp(HttpStatus.CONFLICT, 'Posible establecimiento duplicado', '¿Es alguno de estos?', {
          candidatos: candidatos.map((c) => ({ id: c.id, nombre: c.nombre, distanciaM: Math.round(c.distanciaM), similitud: c.similitud })),
        });
      }
    }
    const [nuevo] = await this.db
      .insert(establecimiento)
      .values({
        nombre: dto.nombre,
        nombreNormalizado: normalizarNombre(dto.nombre),
        tipo: dto.tipo,
        direccion: dto.direccion ?? null,
        barrio: dto.barrio ?? null,
        lat: dto.ubicacion.lat,
        lon: dto.ubicacion.lon,
        estado: 'pendiente',
        creadoPor: usuarioId,
      })
      .returning();
    this.eventos.emitir('caso.requerido', {
      tipo: 'establecimiento_nuevo',
      objetoTipo: 'establecimiento',
      objetoId: nuevo!.id,
      motivo: 'Establecimiento propuesto por un reportante',
      prioridad: 4,
    });
    return aContrato(nuevo!);
  }
}
