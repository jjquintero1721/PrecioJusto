import { Inject, Injectable } from '@nestjs/common';
import type { Comparacion, ConsultaComparacion, PrecioComparado } from '@pj/contracts';
import { describirCriterio, ordenarComparacion, redondearCoordenada, type Unidad } from '@pj/domain';
import { CacheTtl } from '../../comun/cache';
import { CONFIG, type Config } from '../../comun/config';
import { BusEventos } from '../../comun/eventos';
import { Reloj } from '../../comun/reloj';
import { LecturaPrecios, type FilaPrecioVigente } from '../precios';
import { RegistroPromociones, type PromocionVigente } from './proveedor-promociones';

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
  private readonly cache: CacheTtl<Comparacion>;

  constructor(
    private readonly lectura: LecturaPrecios,
    private readonly reloj: Reloj,
    private readonly promociones: RegistroPromociones,
    eventos: BusEventos,
    @Inject(CONFIG) config: Config,
  ) {
    this.cache = new CacheTtl<Comparacion>(config.CACHE_COMPARACION_MS);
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
    const promociones = await this.promociones.vigentes({ productoId: q.producto, presentacionId: q.presentacion }, ahora);
    const items = filas.map((f) => this.aplicarDescuento(this.aContrato(f, ahora), promociones, q.descuentosDirectos));
    const ordenados = ordenarComparacion(
      items.map((i) => ({ ...i, id: `${i.establecimiento.id}:${i.presentacion.id}`, observadoEn: new Date(i.observadoEn) })),
      { codigo: q.orden, tarifaKm: q.tarifaKm },
    ).map(({ id: _id, ...resto }) => ({ ...resto, observadoEn: resto.observadoEn.toISOString() }));

    const productoId = filas[0]?.producto_id ?? q.producto;
    const referencia = productoId ? await this.lectura.referenciaMayorista(productoId) : null;
    const unidadBase = filas[0]?.unidad_base ?? 'kg';
    const respuesta: Comparacion = {
      criterio: {
        codigo: q.orden,
        descripcion: describirCriterio({ codigo: q.orden, tarifaKm: q.tarifaKm }, unidadBase) + (q.descuentosDirectos ? ', con los descuentos directos vigentes de los comercios' : ''),
      },
      items: ordenados,
      referenciaMayorista: referencia ? { ...referencia, fuente: 'Fuente: Departamento Administrativo Nacional de Estadística (DANE), SIPSA' } : null,
      // RN-C12: bloque aparte, en orden alfabético del comercio; nunca se intercala con los resultados.
      promociones: promociones
        .map(({ participaEnOrden: _p, ...p }) => ({ ...p, etiqueta: 'Promoción publicada por el comercio' as const }))
        .sort((a, b) => a.establecimiento.nombre.localeCompare(b.establecimiento.nombre, 'es') || a.descripcion.localeCompare(b.descripcion, 'es')),
    };
    this.cache.guardar(clave, respuesta);
    return respuesta;
  }

  /** ADR-0025: solo si el usuario lo pide, un descuento directo vigente ajusta el precio por unidad, marcado. */
  private aplicarDescuento(item: PrecioComparado, promociones: PromocionVigente[], activo: boolean): PrecioComparado {
    if (!activo) return item;
    const p = promociones.find(
      (x) => x.participaEnOrden && x.precioConPromocionCop !== null && x.establecimiento.id === item.establecimiento.id && x.presentacion.id === item.presentacion.id,
    );
    if (!p || p.precioConPromocionCop === null || p.precioConPromocionCop >= item.valorCop) return item;
    return {
      ...item,
      precioUnidad: Math.round((item.precioUnidad * p.precioConPromocionCop) / item.valorCop),
      promocionAplicada: { descripcion: p.descripcion, valorRegularCop: item.valorCop, valorConPromocionCop: p.precioConPromocionCop },
    };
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
    if (f.origen === 'oficial') partes.unshift(Number(f.fuentes) > 1 ? 'confirmado por el comercio y la comunidad' : 'publicado por el comercio');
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
      promocionAplicada: null,
    };
  }
}
