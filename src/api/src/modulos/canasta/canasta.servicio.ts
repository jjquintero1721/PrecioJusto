import { Inject, Injectable } from '@nestjs/common';
import type { CanastaComparada, ConsultaCanasta } from '@pj/contracts';
import { compararCanasta, describirCriterioCanasta, dimensionDe, redondearCoordenada, type Unidad } from '@pj/domain';
import { CacheTtl } from '../../comun/cache';
import { CONFIG, type Config } from '../../comun/config';
import { BusEventos } from '../../comun/eventos';
import { Reloj } from '../../comun/reloj';
import { CatalogoServicio } from '../catalogo';
import { RegistroPromociones } from '../comparacion';
import { LecturaPrecios, type FilaPrecioVigente } from '../precios';

const UNIDAD_BASE = { masa: 'kg', volumen: 'L', conteo: 'und' } as const;

type Resultado = CanastaComparada['resultados'][number];

/**
 * Canasta comparada (anexo 1, A1; ADR-0033): se calcula en cada consulta sobre la proyección `precio_vigente`
 * y no se guarda. Las reglas viven en el dominio (`compararCanasta`, ADR-0034).
 */
@Injectable()
export class CanastaServicio {
  private readonly cache: CacheTtl<CanastaComparada>;

  constructor(
    private readonly lectura: LecturaPrecios,
    private readonly catalogo: CatalogoServicio,
    private readonly promociones: RegistroPromociones,
    private readonly reloj: Reloj,
    eventos: BusEventos,
    @Inject(CONFIG) config: Config,
  ) {
    this.cache = new CacheTtl<CanastaComparada>(config.CACHE_COMPARACION_MS);
    eventos.suscribir('precios.cambiaron', () => this.cache.vaciar());
  }

  async comparar(q: ConsultaCanasta): Promise<CanastaComparada> {
    // La ubicación se redondea y vive solo en memoria durante la consulta (ADR-0018).
    const punto = q.lat !== undefined && q.lon !== undefined ? { lat: redondearCoordenada(q.lat), lon: redondearCoordenada(q.lon) } : undefined;
    const items = [...q.items].sort((a, b) => a.producto.localeCompare(b.producto));
    const clave = JSON.stringify({ items, orden: q.orden, punto, radio: q.radio, adv: q.incluirAdvertencia });
    const enCache = this.cache.obtener(clave);
    if (enCache) return enCache;

    const productoIds = items.map((i) => i.producto);
    const [filas, productos, promociones] = await Promise.all([
      this.lectura.vigentes({ productoIds, punto, radioM: q.radio, incluirAdvertencia: q.incluirAdvertencia, limite: 20_000 }),
      this.catalogo.detallar(productoIds),
      Promise.all(productoIds.map((productoId) => this.promociones.vigentes({ productoId }, this.reloj.ahora()))),
    ]);

    const resultados = compararCanasta(
      items.map((i) => ({ productoId: i.producto, cantidad: i.cantidad })),
      filas.map((f) => ({ establecimientoId: f.establecimiento_id, productoId: f.producto_id, presentacionId: f.presentacion_id, precioUnidad: Number(f.precio_unidad) })),
      q.orden,
    );

    const filaPor = new Map(filas.map((f) => [`${f.establecimiento_id}:${f.presentacion_id}`, f]));
    const respuesta: CanastaComparada = {
      criterio: { codigo: q.orden, descripcion: describirCriterioCanasta(q.orden) },
      productos: items.map((i) => {
        const p = productos.find((x) => x.id === i.producto);
        const unidad = p?.presentaciones[0]?.unidad;
        return { id: i.producto, nombre: p?.nombre ?? 'Producto no disponible', unidadBase: unidad ? UNIDAD_BASE[dimensionDe(unidad)] : 'und', cantidad: i.cantidad };
      }),
      resultados: resultados.map((r): Resultado => {
        const lineas = r.lineas.map((l) => this.aLinea(l, filaPor.get(`${r.establecimientoId}:${l.presentacionId}`)!));
        const f = filaPor.get(`${r.establecimientoId}:${r.lineas[0]!.presentacionId}`)!;
        return {
          establecimiento: {
            id: f.establecimiento_id,
            nombre: f.e_nombre,
            tipo: f.e_tipo as Resultado['establecimiento']['tipo'],
            direccion: f.e_direccion,
            barrio: f.e_barrio,
            ubicacion: { lat: Number(f.lat), lon: Number(f.lon) },
            estado: f.e_estado === 'activo' ? 'activo' : 'pendiente',
          },
          totalCop: r.totalCop,
          disponibles: r.disponibles,
          faltantes: r.faltantes,
          lineas,
          distanciaM: f.distancia_m === null ? null : Math.round(Number(f.distancia_m)),
        };
      }),
      // ADR-0034: ninguna promoción cambia el total; se muestran aparte, identificadas como del comercio.
      promociones: promociones
        .flat()
        .map(({ participaEnOrden: _p, ...p }) => ({ ...p, etiqueta: 'Promoción publicada por el comercio' as const }))
        .sort((a, b) => a.establecimiento.nombre.localeCompare(b.establecimiento.nombre, 'es') || a.descripcion.localeCompare(b.descripcion, 'es')),
    };
    this.cache.guardar(clave, respuesta);
    return respuesta;
  }

  private aLinea(l: { productoId: string; cantidad: number; precioUnidad: number; subtotalCop: number }, f: FilaPrecioVigente) {
    return {
      productoId: l.productoId,
      presentacion: {
        id: f.presentacion_id,
        gtin: f.p_gtin,
        cantidad: Number(f.p_cantidad),
        unidad: f.p_unidad as Unidad,
        unidadesPorEmpaque: Number(f.p_empaque),
        descripcion: f.p_descripcion,
      },
      cantidad: l.cantidad,
      precioUnidad: l.precioUnidad,
      subtotalCop: l.subtotalCop,
      estado: f.estado,
      origen: f.origen,
    };
  }
}
