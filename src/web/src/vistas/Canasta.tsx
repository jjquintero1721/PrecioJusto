import type { CanastaComparada, Producto } from '@pj/contracts';
import { dimensionDe, MAXIMO_PRODUCTOS_CANASTA } from '@pj/domain';
import { Info, ListChecks, PackageX, Scale, ShoppingBasket, Trash2, Trophy } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, EncabezadoVista, Esqueleto, EstadoPrecio, EtiquetaPrecio, Paginacion, pesos, usePaginacion } from '../componentes';
import { BuscarProducto } from './BuscarProducto';
import './canasta.css';

/** Producto de la canasta guardado solo en este dispositivo (ADR-0033). */
interface ItemGuardado {
  id: string;
  nombre: string;
  unidadBase: 'kg' | 'L' | 'und';
  cantidad: number;
}

type Criterio = 'disponibles' | 'total';

const CLAVE = 'pj.canasta';
const POR_PAGINA = 5;
const UNIDAD_BASE = { masa: 'kg', volumen: 'L', conteo: 'und' } as const;
const NOMBRE_UNIDAD: Record<ItemGuardado['unidadBase'], string> = { kg: 'kg', L: 'L', und: 'unidades' };
const CRITERIOS: Array<[Criterio, string, ReactNode]> = [
  ['disponibles', 'Más productos disponibles', <ListChecks key="i" aria-hidden="true" />],
  ['total', 'Menor total', <Scale key="i" aria-hidden="true" />],
];
const TIPOS: Record<string, string> = { tienda: 'Tienda', minimercado: 'Minimercado', supermercado: 'Supermercado', plaza: 'Plaza de mercado', otro: 'Comercio' };

function leerCanasta(): ItemGuardado[] {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as ItemGuardado[];
    return Array.isArray(datos) ? datos.slice(0, MAXIMO_PRODUCTOS_CANASTA) : [];
  } catch {
    return [];
  }
}

function guardarCanasta(items: ItemGuardado[]): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(items));
  } catch {
    // Sin almacenamiento disponible: la canasta dura mientras la página esté abierta.
  }
}

const cantidadTexto = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 2 });

/** Anexo 1, A1: canasta comparada. Lista informativa; no genera pedidos ni se envía a ningún comercio. */
export function Canasta() {
  const idCantidad = useId();
  const [items, setItems] = useState<ItemGuardado[]>(leerCanasta);
  const [criterio, setCriterio] = useState<Criterio>('disponibles');
  const [datos, setDatos] = useState<CanastaComparada | null>(null);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'advertencia' | 'exito'; texto: string } | null>(null);

  useEffect(() => guardarCanasta(items), [items]);

  // Cada cambio de la canasta o del criterio vuelve a comparar.
  const claveConsulta = JSON.stringify([items.map((i) => [i.id, i.cantidad]), criterio]);
  useEffect(() => {
    if (items.length === 0) {
      setDatos(null);
      return;
    }
    let vigente = true;
    setCargando(true);
    const t = setTimeout(() => {
      api<CanastaComparada>('/canastas/comparacion', { metodo: 'POST', cuerpo: { items: items.map((i) => ({ producto: i.id, cantidad: i.cantidad })), orden: criterio } })
        .then((d) => vigente && (setDatos(d), setMensaje(null)))
        .catch((e) => vigente && setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo comparar la canasta. Revisa tu conexión e inténtalo de nuevo.' }))
        .finally(() => vigente && setCargando(false));
    }, 300);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [claveConsulta]);

  const agregar = (p: Producto) => {
    if (items.some((i) => i.id === p.id)) {
      setMensaje({ tipo: 'advertencia', texto: `${p.nombre} ya está en tu canasta.` });
      return;
    }
    if (items.length >= MAXIMO_PRODUCTOS_CANASTA) {
      setMensaje({ tipo: 'advertencia', texto: `La canasta admite como máximo ${MAXIMO_PRODUCTOS_CANASTA} productos.` });
      return;
    }
    const unidad = p.presentaciones[0]?.unidad;
    const unidadBase = unidad ? UNIDAD_BASE[dimensionDe(unidad)] : 'und';
    setItems((xs) => [...xs, { id: p.id, nombre: p.nombre, unidadBase, cantidad: 1 }]);
    setMensaje({ tipo: 'exito', texto: `Agregaste ${p.nombre}.` });
  };

  const cambiarCantidad = (id: string, valor: number) => {
    if (!Number.isFinite(valor)) return;
    const cantidad = Math.min(100, Math.max(0.1, Math.round(valor * 10) / 10));
    setItems((xs) => xs.map((i) => (i.id === id ? { ...i, cantidad } : i)));
  };

  // Paginación de los establecimientos: vuelve a la primera página al cambiar la canasta o el criterio.
  const paginado = usePaginacion(datos?.resultados ?? [], POR_PAGINA, claveConsulta);
  const inicioResultados = useRef<HTMLOListElement>(null);
  const cambiarPagina = (p: number) => {
    paginado.setPagina(p);
    inicioResultados.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  const nombre = (id: string) => items.find((i) => i.id === id)?.nombre ?? datos?.productos.find((p) => p.id === id)?.nombre ?? 'Producto';

  return (
    <section aria-labelledby="titulo-canasta" className="canasta">
      <EncabezadoVista titulo="Canasta comparada" id="titulo-canasta">
        Arma tu lista de hasta {MAXIMO_PRODUCTOS_CANASTA} productos y te mostramos en qué establecimiento sale más económica la compra completa.
      </EncabezadoVista>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      <div className="canasta-rejilla">
        <div className="panel canasta-lista">
          <BuscarProducto alElegir={agregar} />
          <h2>
            <ShoppingBasket aria-hidden="true" /> Tu canasta ({items.length} de {MAXIMO_PRODUCTOS_CANASTA})
          </h2>
          {items.length === 0 ? (
            <p className="ayuda">Busca un producto y elígelo para agregarlo. La canasta se guarda solo en este dispositivo.</p>
          ) : (
            <ul className="canasta-items">
              {items.map((i) => (
                <li key={i.id}>
                  <span className="canasta-nombre">{i.nombre}</span>
                  <label htmlFor={`${idCantidad}-${i.id}`} className="oculto-visual">
                    Cantidad de {i.nombre} en {NOMBRE_UNIDAD[i.unidadBase]}
                  </label>
                  <input
                    id={`${idCantidad}-${i.id}`}
                    type="number"
                    inputMode="decimal"
                    min={0.1}
                    max={100}
                    step={i.unidadBase === 'und' ? 1 : 0.5}
                    value={i.cantidad}
                    onChange={(e) => cambiarCantidad(i.id, e.target.valueAsNumber)}
                  />
                  <span className="canasta-unidad">{NOMBRE_UNIDAD[i.unidadBase]}</span>
                  <button type="button" className="boton boton-fantasma" onClick={() => setItems((xs) => xs.filter((x) => x.id !== i.id))} aria-label={`Quitar ${i.nombre}`}>
                    <Trash2 aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {items.length > 0 && (
            <button type="button" className="boton boton-secundario" onClick={() => setItems([])}>
              Vaciar canasta
            </button>
          )}
          <p className="ayuda">Es una lista informativa: no genera pedidos ni se envía a ningún comercio.</p>
        </div>

        <div className="canasta-resultados">
          <fieldset className="segmentado">
            <legend>Ordenar establecimientos por</legend>
            {CRITERIOS.map(([valor, texto, icono]) => (
              <label key={valor}>
                <input type="radio" name="criterio-canasta" value={valor} checked={criterio === valor} onChange={() => setCriterio(valor)} />
                {icono}
                {texto}
              </label>
            ))}
          </fieldset>

          {items.length > 0 && cargando && !datos && (
            <div style={{ display: 'grid', gap: '0.6rem' }}>
              <Esqueleto alto={120} />
              <Esqueleto alto={120} />
            </div>
          )}

          {datos && (
            <>
              <p className="criterio" aria-live="polite">
                <Info aria-hidden="true" />
                <span>
                  Ordenado por: <strong>{datos.criterio.descripcion}</strong>. El orden no depende de ningún acuerdo comercial. Los productos sin precio no se suman al total.
                </span>
              </p>
              {datos.resultados.length === 0 && <Aviso tipo="info">Ningún establecimiento tiene precios vigentes para los productos de tu canasta.</Aviso>}
              <ol className="canasta-establecimientos" ref={inicioResultados} aria-label="Establecimientos para tu canasta">
                {paginado.visibles.map((r, i) => {
                  const n = paginado.desde + i;
                  const completa = r.faltantes.length === 0;
                  return (
                    <li key={r.establecimiento.id} className="panel canasta-establecimiento">
                      <div className="canasta-cabecera">
                        <div>
                          <p className="canasta-posicion">
                            {n === 0 && <Trophy aria-hidden="true" />} {n + 1}.
                          </p>
                          <h3>{r.establecimiento.nombre}</h3>
                          <p className="ayuda">
                            {TIPOS[r.establecimiento.tipo] ?? 'Comercio'}
                            {r.establecimiento.barrio ? `, ${r.establecimiento.barrio}` : ''}
                          </p>
                        </div>
                        <EtiquetaPrecio valor={pesos.format(r.totalCop)} porUnidad={completa ? 'canasta completa' : `${r.disponibles} de ${datos.productos.length} productos`} />
                      </div>
                      {!completa && (
                        <p className="canasta-faltantes">
                          <PackageX aria-hidden="true" />
                          <span>
                            Sin precio aquí (no suman al total): <strong>{r.faltantes.map(nombre).join(', ')}</strong>
                          </span>
                        </p>
                      )}
                      <details>
                        <summary>Ver el detalle de {r.disponibles} producto(s)</summary>
                        <table className="canasta-detalle">
                          <caption className="oculto-visual">Detalle de la canasta en {r.establecimiento.nombre}</caption>
                          <thead>
                            <tr>
                              <th scope="col">Producto</th>
                              <th scope="col">Cantidad × precio por unidad</th>
                              <th scope="col">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {r.lineas.map((l) => {
                              const p = datos.productos.find((x) => x.id === l.productoId);
                              return (
                                <tr key={l.productoId}>
                                  <th scope="row">
                                    {nombre(l.productoId)}
                                    <span className="ayuda"> {l.presentacion.descripcion.replace(`${nombre(l.productoId)} `, "")}</span> <EstadoPrecio estado={l.estado} />
                                  </th>
                                  <td>
                                    {cantidadTexto(l.cantidad)} {p?.unidadBase ?? ''} × {pesos.format(l.precioUnidad)}
                                  </td>
                                  <td>{pesos.format(l.subtotalCop)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </details>
                    </li>
                  );
                })}
              </ol>
              <Paginacion
                pagina={paginado.pagina}
                paginas={paginado.paginas}
                desde={paginado.desde}
                visibles={paginado.visibles.length}
                total={paginado.total}
                nombre="los establecimientos"
                alCambiar={cambiarPagina}
              />
              {datos.promociones.length > 0 && (
                <section className="panel" aria-labelledby="promos-canasta">
                  <h2 id="promos-canasta">Promociones de los productos de tu canasta</h2>
                  <p className="ayuda">No cambian el total ni el orden; las publica cada comercio.</p>
                  <ul>
                    {datos.promociones.map((p) => (
                      <li key={p.id}>
                        <strong>{p.establecimiento.nombre}</strong>: {p.descripcion} en {p.presentacion.descripcion}. <span className="ayuda">{p.etiqueta}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
