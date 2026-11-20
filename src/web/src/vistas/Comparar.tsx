import type { Comparacion, PrecioComparado, Producto, PromocionComparada } from '@pj/contracts';
import {
  BadgeCheck,
  Clock,
  Flag,
  History,
  Info,
  List,
  LocateFixed,
  Map as IconoMapa,
  MapPin,
  Navigation,
  Percent,
  Route,
  Scale,
  Store,
  ThumbsDown,
  ThumbsUp,
  TriangleAlert,
  Trophy,
  Users,
  Wheat,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, Dialogo, EncabezadoVista, Esqueleto, EstadoPrecio, EtiquetaPrecio, Paginacion, pesos, usePaginacion } from '../componentes';
import { enlace } from '../rutas';
import { useSesion } from '../sesion';
import { BARRIOS, obtenerUbicacion } from '../ubicacion';
import { BuscarProducto } from './BuscarProducto';
import { Denunciar } from './Denunciar';
import { Historial } from './Historial';
import { Mapa, type Marcador } from './Mapa';

type Criterio = 'precio_unidad' | 'distancia' | 'precio_desplazamiento';
type Mensaje = { tipo: 'error' | 'exito' | 'advertencia'; texto: string };

const CRITERIOS: Array<[Criterio, string, ReactNode]> = [
  ['precio_unidad', 'Precio por kg, L o unidad', <Scale key="i" aria-hidden="true" />],
  ['distancia', 'Distancia', <Navigation key="i" aria-hidden="true" />],
  ['precio_desplazamiento', 'Precio + desplazamiento', <Route key="i" aria-hidden="true" />],
];
const PRIMERO: Record<Criterio, string> = {
  precio_unidad: 'Más barato por unidad',
  distancia: 'Más cercano',
  precio_desplazamiento: 'Menor costo total',
};
const TIPOS: Record<string, string> = { tienda: 'Tienda', minimercado: 'Minimercado', supermercado: 'Supermercado', plaza: 'Plaza de mercado', otro: 'Comercio' };
const RADIOS = [1000, 2000, 3000, 5000, 10000];
const MAPA_FIJO = '(min-width: 1280px)';
const POR_PAGINA = 8;

function iconoDato(texto: string): ReactNode {
  if (/fuente/.test(texto)) return <Users aria-hidden="true" />;
  if (/hace|hoy|ayer/.test(texto)) return <Clock aria-hidden="true" />;
  if (/demostración/.test(texto)) return <Info aria-hidden="true" />;
  if (/otro precio|revisión|confianza|inusual|distinto/.test(texto)) return <TriangleAlert aria-hidden="true" />;
  return <BadgeCheck aria-hidden="true" />;
}

const distancia = (m: number) => (m < 1000 ? `a ${Math.round(m)} m` : `a ${(m / 1000).toFixed(1).replace('.', ',')} km`);

export function Comparar({ consultaInicial = '' }: { consultaInicial?: string }) {
  const s = useSesion();
  const [producto, setProducto] = useState<Producto | null>(null);
  const [criterio, setCriterio] = useState<Criterio>('precio_unidad');
  const [tarifaKm, setTarifaKm] = useState(500);
  const [radio, setRadio] = useState(2000);
  const [punto, setPunto] = useState<{ lat: number; lon: number; origen: string } | null>(null);
  const [datos, setDatos] = useState<Comparacion | null>(null);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const [verMapa, setVerMapa] = useState(() => matchMedia(MAPA_FIJO).matches);
  const [correccion, setCorreccion] = useState<PrecioComparado | null>(null);
  const [denuncia, setDenuncia] = useState<PrecioComparado | null>(null);
  const [historial, setHistorial] = useState<PrecioComparado | null>(null);
  const [detalle, setDetalle] = useState<PrecioComparado | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [descuentos, setDescuentos] = useState(false);

  useEffect(() => {
    if (!producto) return;
    const q = new URLSearchParams({ producto: producto.id, orden: criterio, tarifaKm: String(tarifaKm), radio: String(radio), descuentosDirectos: String(descuentos) });
    if (punto) {
      q.set('lat', punto.lat.toFixed(3));
      q.set('lon', punto.lon.toFixed(3));
    }
    let vigente = true;
    setCargando(true);
    api<Comparacion>(`/comparaciones?${q}`)
      .then((d) => vigente && setDatos(d))
      .catch(() => vigente && setMensaje({ tipo: 'error', texto: 'No se pudo cargar la comparación. Revisa tu conexión e inténtalo de nuevo.' }))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [producto, criterio, tarifaKm, radio, punto, recarga, descuentos]);

  // Con columna para el mapa (≥ 1280 px) se muestra al lado; si no, en una ventana flotante.
  const [pantallaAncha, setPantallaAncha] = useState(() => matchMedia(MAPA_FIJO).matches);
  useEffect(() => {
    const consulta = matchMedia(MAPA_FIJO);
    const alCambiar = () => {
      setPantallaAncha(consulta.matches);
      setVerMapa(consulta.matches);
    };
    consulta.addEventListener('change', alCambiar);
    return () => consulta.removeEventListener('change', alCambiar);
  }, []);

  // Votar recarga los datos sin perder la página; cambiar de producto o de filtros vuelve a la primera.
  const paginado = usePaginacion(datos?.items ?? [], POR_PAGINA, `${producto?.id}|${criterio}|${tarifaKm}|${radio}|${punto?.lat}|${punto?.lon}|${descuentos}`);
  const inicioResultados = useRef<HTMLDivElement>(null);
  const cambiarPagina = (p: number) => {
    paginado.setPagina(p);
    inicioResultados.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const { visibles, desde } = paginado;
  const marcadores = useMemo<Marcador[]>(
    () =>
      visibles.map((i, n) => ({
        id: `${i.establecimiento.id}${i.presentacion.id}`,
        lat: i.establecimiento.ubicacion.lat,
        lon: i.establecimiento.ubicacion.lon,
        titulo: `${desde + n + 1}. ${i.establecimiento.nombre}`,
        detalle: `${pesos.format(i.valorCop)}, ${i.presentacion.descripcion}`,
        precio: pesos.format(i.valorCop),
        mejor: desde + n === 0,
      })),
    [visibles, desde],
  );

  const usarUbicacion = async () => {
    try {
      const p = await obtenerUbicacion();
      setPunto({ lat: p.lat, lon: p.lon, origen: 'tu ubicación actual' });
    } catch (e) {
      setMensaje({ tipo: 'advertencia', texto: `${(e as Error).message}. Puedes elegir un barrio.` });
    }
  };

  const votar = async (p: PrecioComparado, tipo: 'confirma' | 'refuta') => {
    try {
      await api(`/reportes/${p.reporteId}/votos`, { metodo: 'POST', cuerpo: { tipo } });
      setMensaje({ tipo: 'exito', texto: tipo === 'confirma' ? 'Gracias por confirmar este precio.' : 'Gracias: tu aviso reduce la confianza de ese precio.' });
      setRecarga((r) => r + 1);
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo registrar el voto.' });
    }
  };

  // RF-13: el reporte puede ser del precio, de la tienda o del producto, con su motivo.
  const denunciar = (p: PrecioComparado) => {
    setDenuncia(p);
    return Promise.resolve();
  };

  const aviso = mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>;

  if (!producto) {
    return (
      <section aria-labelledby="titulo-comparar" style={{ maxWidth: 760 }}>
        <EncabezadoVista titulo="Comparar precios" id="titulo-comparar">
          Busca un producto y te mostramos dónde está más barato por kilo, litro o unidad.
        </EncabezadoVista>
        {aviso}
        <div className="panel">
          <BuscarProducto alElegir={setProducto} inicial={consultaInicial} />
        </div>
      </section>
    );
  }

  const presentaciones = producto.presentaciones.map((x) => x.descripcion.replace(`${producto.nombre} `, '')).join(', ');

  return (
    <section aria-labelledby="titulo-comparar" className="comparar con-producto">
      <h1 id="titulo-comparar" className="oculto-visual">
        Comparar precios de {producto.nombre}
      </h1>
      <aside className="filtros panel" aria-label="Opciones de comparación">
        <div className="producto-elegido">
          <div>
            <h2>{producto.nombre}</h2>
            <p>{presentaciones}</p>
          </div>
          <button type="button" className="boton boton-fantasma" onClick={() => (setProducto(null), setDatos(null))}>
            Cambiar producto
          </button>
        </div>

        <fieldset className="segmentado">
          <legend>Ordenar por</legend>
          {CRITERIOS.map(([valor, texto, icono]) => (
            <label key={valor}>
              <input type="radio" name="criterio" value={valor} checked={criterio === valor} onChange={() => setCriterio(valor)} />
              {icono}
              {texto}
            </label>
          ))}
        </fieldset>
        {criterio !== 'precio_unidad' && !punto && <p className="ayuda">Para ordenar por distancia, usa tu ubicación o elige un barrio.</p>}
        {criterio === 'precio_desplazamiento' && (
          <div className="campo">
            <label htmlFor="tarifa">Cuánto te cuesta cada km recorrido (ida y vuelta)</label>
            <input id="tarifa" type="number" inputMode="numeric" min={0} step={100} value={tarifaKm} onChange={(e) => setTarifaKm(Number(e.target.value) || 0)} />
          </div>
        )}

        <div className="campo">
          <span className="etiqueta-campo">Dónde buscar</span>
          <button type="button" className="boton boton-secundario" onClick={() => void usarUbicacion()}>
            <LocateFixed aria-hidden="true" />
            Usar mi ubicación
          </button>
        </div>
        <div className="campo">
          <label htmlFor="barrio">O elige un barrio</label>
          <select
            id="barrio"
            value={punto?.origen.startsWith('barrio') ? punto.origen : ''}
            onChange={(e) => {
              const b = BARRIOS.find((x) => `barrio ${x.nombre}` === e.target.value);
              setPunto(b ? { lat: b.lat, lon: b.lon, origen: `barrio ${b.nombre}` } : null);
            }}
          >
            <option value="">Toda la ciudad</option>
            {BARRIOS.map((b) => (
              <option key={b.nombre} value={`barrio ${b.nombre}`}>
                {b.nombre}
              </option>
            ))}
          </select>
        </div>
        {punto && (
          <div className="campo">
            <span className="ubicacion-activa">
              <MapPin aria-hidden="true" />
              Cerca de {punto.origen}
            </span>
            <span className="etiqueta-campo" id="radio-titulo">
              Radio de búsqueda
            </span>
            <div className="radios" role="group" aria-labelledby="radio-titulo">
              {RADIOS.map((r) => (
                <button key={r} type="button" className="chip" aria-pressed={radio === r} onClick={() => setRadio(r)}>
                  {r / 1000} km
                </button>
              ))}
            </div>
            <p className="ayuda">Tu ubicación se usa redondeada y no se guarda.</p>
          </div>
        )}
        <div className="campo">
          <label className="casilla">
            <input type="checkbox" checked={descuentos} onChange={(e) => setDescuentos(e.target.checked)} aria-describedby="descuentos-ayuda" />
            Considerar descuentos directos de los comercios
          </label>
          <p id="descuentos-ayuda" className="ayuda">
            Solo descuentos y precios especiales vigentes. Las promociones de «pague X lleve Y» se muestran aparte y no cambian el orden.
          </p>
        </div>
      </aside>

      <div className="zona-principal" style={{ display: 'grid', gap: '1rem', minWidth: 0 }}>
        {aviso}
        {!datos ? (
          <div style={{ display: 'grid', gap: '0.75rem' }} aria-busy="true">
            <Esqueleto alto={52} />
            <Esqueleto alto={150} />
            <Esqueleto alto={150} />
            <Esqueleto alto={150} />
          </div>
        ) : (
          <>
            <p className="criterio" aria-live="polite">
              <Info aria-hidden="true" />
              <span>
                Ordenado por: <strong>{datos.criterio.descripcion}</strong>. El orden no depende de ningún acuerdo comercial.
              </span>
            </p>
            {datos.referenciaMayorista && (
              <p className="referencia">
                <Wheat aria-hidden="true" />
                <span>
                  Referencia mayorista en {datos.referenciaMayorista.mercado} ({datos.referenciaMayorista.fecha}): <strong>{pesos.format(datos.referenciaMayorista.precioKg)} por kg</strong>. Es
                  un precio de central de abastos, no de tienda. Fuente: {datos.referenciaMayorista.fuente}.
                </span>
              </p>
            )}
            <div className="barra-resultados" ref={inicioResultados} style={{ scrollMarginTop: 88 }}>
              <h2>
                {datos.items.length} {datos.items.length === 1 ? 'precio' : 'precios'}
                {cargando && <span className="oculto-visual"> (actualizando)</span>}
              </h2>
              {datos.items.length > 0 && (
                <button type="button" className="boton boton-secundario" aria-pressed={verMapa} onClick={() => setVerMapa((v) => !v)}>
                  {verMapa ? <List aria-hidden="true" /> : <IconoMapa aria-hidden="true" />}
                  {verMapa ? 'Ocultar mapa' : 'Ver en el mapa'}
                </button>
              )}
            </div>
            {datos.items.length === 0 ? (
              <div className="vacio">
                <h3>Aún no hay precios de {producto.nombre.toLowerCase()} en esta zona</h3>
                <p>Amplía el radio, elige otro barrio o sé la primera persona en registrarlo.</p>
                <a className="boton boton-principal" href={enlace('registrar')}>
                  Registrar un precio
                </a>
              </div>
            ) : (
              <div className={`zona-resultados${verMapa && pantallaAncha ? ' con-mapa' : ''}`} style={{ opacity: cargando ? 0.6 : 1, transition: 'opacity .2s' }}>
                <div style={{ display: 'grid', gap: '1rem', minWidth: 0 }}>
                  <ol className="lista-precios" aria-label="Resultados de la comparación" start={paginado.desde + 1}>
                    {paginado.visibles.map((i, n) => (
                      <Resultado
                        key={`${i.establecimiento.id}${i.presentacion.id}`}
                        p={i}
                        puesto={paginado.desde + n + 1}
                        primero={paginado.desde + n === 0 ? PRIMERO[datos.criterio.codigo] : null}
                        verMas={setDetalle}
                      />
                    ))}
                  </ol>
                  <Paginacion
                    pagina={paginado.pagina}
                    paginas={paginado.paginas}
                    desde={paginado.desde}
                    visibles={paginado.visibles.length}
                    total={paginado.total}
                    nombre="los precios"
                    alCambiar={cambiarPagina}
                  />
                </div>
                {verMapa && pantallaAncha && <Mapa centro={punto ?? BARRIOS[0]!} marcadores={marcadores} />}
              </div>
            )}
            {datos.promociones.length > 0 && <Promociones items={datos.promociones} />}
          </>
        )}
      </div>
      {/* En pantallas sin columna para el mapa, se abre en una ventana flotante. */}
      <Dialogo abierto={verMapa && !pantallaAncha} titulo={`Mapa de ${producto.nombre}`} cerrar={() => setVerMapa(false)} clase="dialogo-mapa">
        <Mapa centro={punto ?? BARRIOS[0]!} marcadores={marcadores} />
        <p className="ayuda">Se muestran los precios de la página {paginado.pagina} de la lista.</p>
      </Dialogo>
      <Denunciar
        key={denuncia?.reporteId ?? 'ninguna'}
        abierto={denuncia !== null}
        cerrar={() => setDenuncia(null)}
        alEnviar={(texto) => (setDenuncia(null), setMensaje({ tipo: 'exito', texto }))}
        objetos={{
          reporteId: denuncia?.origen === 'oficial' ? undefined : denuncia?.reporteId,
          establecimiento: denuncia ? { id: denuncia.establecimiento.id, nombre: denuncia.establecimiento.nombre } : undefined,
          producto: { id: producto.id, nombre: producto.nombre },
        }}
      />
      <DetallePrecio
        p={detalle}
        cerrar={() => setDetalle(null)}
        puedeVotar={s?.usuario.rol === 'reportante'}
        votar={votar}
        denunciar={denunciar}
        corregir={setCorreccion}
        verHistorial={setHistorial}
      />
      <Historial
        abierto={historial !== null}
        cerrar={() => setHistorial(null)}
        presentacion={historial ? historial.presentacion : null}
        establecimiento={historial ? historial.establecimiento : null}
      />
      <SolicitudCorreccion precio={correccion} cerrar={() => setCorreccion(null)} alEnviar={(t) => setMensaje({ tipo: 'exito', texto: t })} />
    </section>
  );
}

/** Tarjeta compacta: lo que decide la compra (tienda, precio, precio por unidad y estado); el resto va en «Más información». */
function Resultado({ p, puesto, primero, verMas }: { p: PrecioComparado; puesto: number; primero: string | null; verMas: (p: PrecioComparado) => void }) {
  const e = p.establecimiento;
  const antiguedad = p.explicacion.split(' · ').find((d) => /hace/.test(d));
  return (
    <li className={`precio-item${primero ? ' mejor' : ''}`}>
      <span className="puesto" aria-hidden="true">
        {puesto}
      </span>
      <div className="cabecera">
        <div>
          <h3>{e.nombre}</h3>
          <span className="tipo">
            <Store aria-hidden="true" />
            {e.barrio ?? TIPOS[e.tipo] ?? 'Comercio'}
            {p.distanciaM !== null && `, ${distancia(p.distanciaM)}`}
          </span>
        </div>
        <div className="insignias">
          {primero && (
            <span className="etiqueta-mejor">
              <Trophy aria-hidden="true" />
              {primero}
            </span>
          )}
          {p.origen === 'oficial' && (
            <span className="etiqueta-oficial">
              <BadgeCheck aria-hidden="true" />
              Del comercio
            </span>
          )}
          <EstadoPrecio estado={p.estado} />
        </div>
      </div>
      <div className="cuerpo" style={{ gridColumn: 2 }}>
        <EtiquetaPrecio valor={pesos.format(p.valorCop)} porUnidad={`${pesos.format(p.precioUnidad)} por ${p.unidadBase}`} apagada={p.estado !== 'vigente'} />
        <span className="presentacion">
          {p.presentacion.descripcion}
          {antiguedad && <span className="antiguedad">{antiguedad}</span>}
        </span>
        {p.promocionAplicada && (
          <span className="promo-aplicada">
            <Percent aria-hidden="true" />
            Con {p.promocionAplicada.descripcion.toLowerCase()}
          </span>
        )}
      </div>
      <div className="acciones">
        <button type="button" className="boton boton-secundario" onClick={() => verMas(p)} aria-label={`Más información del precio en ${e.nombre}`}>
          <Info aria-hidden="true" />
          Más información
        </button>
      </div>
    </li>
  );
}

/** Detalle de un precio: por qué se confía en él, de dónde viene y las acciones sobre él. */
function DetallePrecio({
  p,
  cerrar,
  puedeVotar,
  votar,
  denunciar,
  corregir,
  verHistorial,
}: {
  p: PrecioComparado | null;
  cerrar: () => void;
  puedeVotar: boolean;
  votar: (p: PrecioComparado, t: 'confirma' | 'refuta') => Promise<void>;
  denunciar: (p: PrecioComparado) => Promise<void>;
  corregir: (p: PrecioComparado) => void;
  verHistorial: (p: PrecioComparado) => void;
}) {
  const datos = p ? p.explicacion.split(' · ').filter(Boolean) : [];
  // Un precio oficial lo publica el propio comercio verificado: no se vota ni se denuncia como un reporte (ADR-0012).
  const oficial = p?.origen === 'oficial';
  const luego = (accion: () => void) => () => {
    cerrar();
    accion();
  };
  return (
    <Dialogo abierto={p !== null} titulo={p?.establecimiento.nombre ?? ''} cerrar={cerrar} clase="dialogo-detalle">
      {p && (
        <div className="detalle-precio">
          <div className="detalle-cabecera">
            <EtiquetaPrecio valor={pesos.format(p.valorCop)} porUnidad={`${pesos.format(p.precioUnidad)} por ${p.unidadBase}`} apagada={p.estado !== 'vigente'} />
            <EstadoPrecio estado={p.estado} />
          </div>
          <dl className="detalle-datos">
            <dt>Producto</dt>
            <dd>{p.presentacion.descripcion}</dd>
            <dt>Tienda</dt>
            <dd>
              {TIPOS[p.establecimiento.tipo] ?? 'Comercio'}
              {p.establecimiento.barrio && `, ${p.establecimiento.barrio}`}
              {p.establecimiento.direccion && ` · ${p.establecimiento.direccion}`}
              {p.distanciaM !== null && ` · ${distancia(p.distanciaM)}`}
            </dd>
            <dt>Origen</dt>
            <dd>{oficial ? 'Publicado por el comercio verificado' : p.origen === 'sintetico' ? 'Dato de demostración' : 'Reportado por la comunidad'}</dd>
            {p.promocionAplicada && (
              <>
                <dt>Promoción</dt>
                <dd>
                  {p.promocionAplicada.descripcion}: {pesos.format(p.promocionAplicada.valorConPromocionCop)} (precio regular {pesos.format(p.promocionAplicada.valorRegularCop)})
                </dd>
              </>
            )}
          </dl>
          <div>
            <h3 className="detalle-subtitulo">Por qué lo mostramos así</h3>
            <ul className="detalle-razones">
              {datos.map((d) => (
                <li key={d}>
                  {iconoDato(d)}
                  {d}
                </li>
              ))}
              {p.confirmaciones > 0 && (
                <li>
                  <ThumbsUp aria-hidden="true" />
                  {p.confirmaciones} {p.confirmaciones === 1 ? 'confirmación' : 'confirmaciones'}
                </li>
              )}
            </ul>
          </div>
          {puedeVotar && !oficial && (
            <div className="detalle-acciones">
              <span className="detalle-subtitulo">¿Estuviste en la tienda?</span>
              <button type="button" className="boton boton-secundario" onClick={luego(() => void votar(p, 'confirma'))} aria-label={`Lo vi igual en ${p.establecimiento.nombre}`}>
                <ThumbsUp aria-hidden="true" />
                Lo vi igual
              </button>
              <button type="button" className="boton boton-secundario" onClick={luego(() => void votar(p, 'refuta'))} aria-label={`Ya no es así en ${p.establecimiento.nombre}`}>
                <ThumbsDown aria-hidden="true" />
                Ya no es así
              </button>
            </div>
          )}
          <div className="detalle-acciones">
            <button type="button" className="boton boton-fantasma" onClick={luego(() => verHistorial(p))} aria-label={`Historial del precio en ${p.establecimiento.nombre}`}>
              <History aria-hidden="true" />
              Historial
            </button>
            {!oficial && (
              <>
                <button type="button" className="boton boton-fantasma" onClick={luego(() => void denunciar(p))} aria-label={`Reportar error en el precio de ${p.establecimiento.nombre}`}>
                  <Flag aria-hidden="true" />
                  Reportar error
                </button>
                <button type="button" className="boton boton-fantasma" onClick={luego(() => corregir(p))} aria-label={`Soy el comercio ${p.establecimiento.nombre}`}>
                  <Store aria-hidden="true" />
                  Soy el comercio
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </Dialogo>
  );
}

/** RN-C12: las promociones van en un bloque propio, identificadas como publicadas por el comercio. */
function Promociones({ items }: { items: PromocionComparada[] }) {
  return (
    <section className="promociones" aria-labelledby="titulo-promociones">
      <h2 id="titulo-promociones">
        <Percent aria-hidden="true" />
        Promociones publicadas por los comercios
      </h2>
      <p className="ayuda">Las publica cada comercio verificado. No cambian el orden de la lista salvo que actives los descuentos directos.</p>
      <ul>
        {items.map((p) => (
          <li key={p.id}>
            <div>
              <strong>{p.establecimiento.nombre}</strong>
              <span>{p.presentacion.descripcion}</span>
            </div>
            <div className="promo-detalle">
              <span className="promo-nombre">{p.descripcion}</span>
              {p.precioConPromocionCop !== null && p.precioRegularCop !== null && p.precioConPromocionCop !== p.precioRegularCop && (
                <span>
                  {pesos.format(p.precioConPromocionCop)} <s aria-label={`precio regular ${pesos.format(p.precioRegularCop)}`}>{pesos.format(p.precioRegularCop)}</s>
                </span>
              )}
              <span className="ayuda">
                Hasta el {new Date(p.fin).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}
                {p.condiciones ? `. ${p.condiciones}` : ''}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** RF-16: un comercio, con o sin cuenta, pide corregir información de su negocio. */
function SolicitudCorreccion({ precio, cerrar, alEnviar }: { precio: PrecioComparado | null; cerrar: () => void; alEnviar: (t: string) => void }) {
  const [descripcion, setDescripcion] = useState('');
  const [contacto, setContacto] = useState('');
  const [error, setError] = useState('');

  const enviar = async () => {
    if (!precio) return;
    try {
      await api('/correcciones', { metodo: 'POST', cuerpo: { establecimientoId: precio.establecimiento.id, reporteId: precio.reporteId, descripcion, contacto } });
      alEnviar('Recibimos tu solicitud. El precio queda marcado «en revisión» y te responderemos en máximo 48 horas.');
      setDescripcion('');
      setContacto('');
      cerrar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo enviar la solicitud.');
    }
  };

  return (
    <Dialogo abierto={precio !== null} titulo={`Solicitar corrección${precio ? ` de ${precio.establecimiento.nombre}` : ''}`} cerrar={cerrar}>
      <>
        <p className="ayuda">No necesitas cuenta. Usaremos tu contacto solo para responderte.</p>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="campo">
          <label htmlFor="desc-corr">¿Qué está mal?</label>
          <textarea id="desc-corr" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="contacto-corr">Correo o teléfono de contacto</label>
          <input id="contacto-corr" value={contacto} onChange={(e) => setContacto(e.target.value)} autoComplete="email" />
        </div>
        <div className="dialogo-acciones">
          <button type="button" className="boton boton-secundario" onClick={cerrar}>
            Cancelar
          </button>
          <button type="button" className="boton boton-principal" onClick={() => void enviar()} disabled={descripcion.trim().length < 5 || contacto.trim().length < 5}>
            Enviar solicitud
          </button>
        </div>
      </>
    </Dialogo>
  );
}
