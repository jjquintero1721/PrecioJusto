import { Injectable } from '@nestjs/common';
import type { Comparacion, ConsultaComparacion, PrecioComparado } from '@pj/contracts';
import { describirCriterio, ordenarComparacion, redondearCoordenada, type Unidad } from '@pj/domain';
import { CacheTtl } from '../../comun/cache';
import { BusEventos } from '../../comun/eventos';
import { Reloj } from '../../comun/reloj';
import { LecturaPrecios, type FilaPrecioVigente } from '../precios';

const TTL_MS = 30_000;

function haceTexto(desde: Date, ahora: Date): string {
  const horas = (ahora.getTime() - desde.getTime()) / 3_600_000;
  if (horas < 1) return 'hace menos de 1 hora';
  if (horas < 24) return `hace ${Math.floor(horas)} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'hace 1 día' : `hace ${dias} días`;
}

/** RF-02, RF-03, RF-10 y RN-12: comparación neutral con criterio declarado (ADR-0013). */
@Injectable()
export class ComparacionServicio {
  private readonly cache = new CacheTtl<Comparacion>(TTL_MS);

  constructor(
    private readonly lectura: LecturaPrecios,
    private readonly reloj: Reloj,
    eventos: BusEventos,
  ) {
    // Las decisiones de moderación y las correcciones se reflejan sin esperar el TTL.
    eventos.suscribir('precios.cambiaron', () => this.cache.vaciar());
  }

  async consultar(q: ConsultaComparacion): Promise<Comparacion> {
    // La ubicación se redondea y vive solo en memoria durante la consulta (ADR-0018).
    const punto = q.lat !== undefined && q.lon !== undefined ? { lat: redondearCoordenada(q.lat), lon: redondearCoordenada(q.lon) } : undefined;
    const clave = JSON.stringify({ ...q, lat: punto?.lat, lon: punto?.lon });
    const enCache = this.cache.obtener(clave);
    if (enCache) return enCache;

    const ahora = this.reloj.ahora();
    const filas = await this.lectura.vigentes({
      productoId: q.producto,
      presentacionId: q.presentacion,
      punto,
      radioM: q.radio,
      incluirAdvertencia: q.incluirAdvertencia,
    });
    const items = filas.map((f) => this.aContrato(f, ahora));
    const ordenados = ordenarComparacion(
      items.map((i) => ({ ...i, id: `${i.establecimiento.id}:${i.presentacion.id}`, observadoEn: new Date(i.observadoEn) })),
      { codigo: q.orden, tarifaKm: q.tarifaKm },
    ).map(({ id: _id, ...resto }) => ({ ...resto, observadoEn: resto.observadoEn.toISOString() }));

    const productoId = filas[0]?.producto_id ?? q.producto;
    const referencia = productoId ? await this.lectura.referenciaMayorista(productoId) : null;
    const unidadBase = filas[0]?.unidad_base ?? 'kg';
    const respuesta: Comparacion = {
      criterio: { codigo: q.orden, descripcion: describirCriterio({ codigo: q.orden, tarifaKm: q.tarifaKm }, unidadBase) },
      items: ordenados,
      referenciaMayorista: referencia ? { ...referencia, fuente: 'Fuente: Departamento Administrativo Nacional de Estadística (DANE), SIPSA' } : null,
    };
    this.cache.guardar(clave, respuesta);
    return respuesta;
  }

  private aContrato(f: FilaPrecioVigente, ahora: Date): PrecioComparado {
    const observado = new Date(f.observado_en);
    const partes = [`${f.fuentes} ${f.fuentes === 1 ? 'fuente' : 'fuentes'}`, haceTexto(observado, ahora)];
    if (f.estado === 'advertencia') {
      const motivo = Number(f.confianza) >= 0.6 ? 'puede estar desactualizado' : f.fuentes > 1 ? 'confianza media' : 'pocas confirmaciones';
      partes.push(motivo);
    }
    if (f.en_conflicto) partes.push('hay reportes con otro precio');
    if (f.en_revision) partes.push('en revisión por solicitud del comercio');
    if (f.origen === 'sintetico') partes.push('dato de demostración');
    return {
      reporteId: f.reporte_id,
      establecimiento: {
        id: f.establecimiento_id,
        nombre: f.e_nombre,
        tipo: f.e_tipo as PrecioComparado['establecimiento']['tipo'],
        direccion: f.e_direccion,
        barrio: f.e_barrio,
        ubicacion: { lat: Number(f.lat), lon: Number(f.lon) },
        estado: f.e_estado === 'activo' ? 'activo' : 'pendiente',
      },
      presentacion: {
        id: f.presentacion_id,
        gtin: f.p_gtin,
        cantidad: Number(f.p_cantidad),
        unidad: f.p_unidad as Unidad,
        unidadesPorEmpaque: Number(f.p_empaque),
        descripcion: f.p_descripcion,
      },
      valorCop: Number(f.valor_cop),
      precioUnidad: Number(f.precio_unidad),
      unidadBase: f.unidad_base,
      estado: f.estado,
      confianza: Math.round(Number(f.confianza) * 100) / 100,
      fuentes: Number(f.fuentes),
      confirmaciones: Number(f.confirmaciones),
      observadoEn: observado.toISOString(),
      origen: f.origen,
      explicacion: partes.join(' · '),
      distanciaM: f.distancia_m === null ? null : Math.round(Number(f.distancia_m)),
    };
  }
}
