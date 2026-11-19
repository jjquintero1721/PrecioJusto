import type { Establecimiento } from '@pj/contracts';
import { normalizarNombre } from '@pj/domain';
import { Flag, LocateFixed, MapPin, Store } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { establecimientosLocales } from '../datos-locales';
import { Aviso, Dialogo, EncabezadoVista, Paginacion, usePaginacion } from '../componentes';
import { BARRIOS, obtenerUbicacion } from '../ubicacion';
import { Denunciar } from './Denunciar';
import { Mapa, type Marcador } from './Mapa';

type Tienda = Establecimiento & { distanciaM: number | null };
const TIPOS: Record<string, string> = { tienda: 'Tienda de barrio', minimercado: 'Minimercado', supermercado: 'Supermercado', plaza: 'Plaza de mercado', otro: 'Comercio' };
const POR_PAGINA = 10;
const distancia = (m: number) => (m < 1000 ? `a ${m} m` : `a ${(m / 1000).toFixed(1).replace('.', ',')} km`);

/**
 * RF-08: directorio de establecimientos en un mapa y en una lista accesible equivalente, con la ficha de
 * cada uno. La ubicación del usuario solo se usa para ordenar por cercanía y no se guarda (ADR-0018).
 */
export function Tiendas() {
  const [tiendas, setTiendas] = useState<Tienda[] | null>(null);
  const [texto, setTexto] = useState('');
  const [tipo, setTipo] = useState('');
  const [barrio, setBarrio] = useState('');
  const [punto, setPunto] = useState<{ lat: number; lon: number } | null>(null);
  const [ficha, setFicha] = useState<Tienda | null>(null);
  const [reportar, setReportar] = useState<Tienda | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'advertencia'; texto: string } | null>(null);

  useEffect(() => {
    const q = punto ? `?lat=${punto.lat.toFixed(3)}&lon=${punto.lon.toFixed(3)}&radio=10000&limite=200` : '?limite=200';
    api<{ items: Tienda[] }>(`/establecimientos${q}`)
      .then((r) => setTiendas(r.items))
      .catch(() => setTiendas(establecimientosLocales(punto ?? undefined, 10_000, 200)));
  }, [punto]);

  const filtradas = useMemo(() => {
    const q = normalizarNombre(texto);
    return (tiendas ?? []).filter((t) => (!q || normalizarNombre(t.nombre).includes(q)) && (!tipo || t.tipo === tipo) && (!barrio || t.barrio === barrio));
  }, [tiendas, texto, tipo, barrio]);
  const paginado = usePaginacion(filtradas, POR_PAGINA, `${texto}|${tipo}|${barrio}|${punto?.lat}`);

  const marcadores = useMemo<Marcador[]>(
    () => paginado.visibles.map((t) => ({ id: t.id, lat: t.ubicacion.lat, lon: t.ubicacion.lon, titulo: t.nombre, detalle: `${TIPOS[t.tipo] ?? 'Comercio'}${t.barrio ? `, ${t.barrio}` : ''}`, precio: t.nombre.slice(0, 14), mejor: false })),
    [paginado.visibles],
  );

  const usarUbicacion = async () => {
    try {
      const p = await obtenerUbicacion();
      setPunto({ lat: p.lat, lon: p.lon });
    } catch (e) {
      setMensaje({ tipo: 'advertencia', texto: `${(e as Error).message}. Puedes filtrar por barrio.` });
    }
  };

  return (
    <section aria-labelledby="titulo-tiendas" className="tiendas">
      <EncabezadoVista titulo="Tiendas" id="titulo-tiendas">
        Directorio de tiendas, minimercados, supermercados y plazas de Armenia, en mapa y en lista.
      </EncabezadoVista>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <div className="panel filtros-tiendas">
        <div className="campo">
          <label htmlFor="buscar-tienda">Buscar por nombre</label>
          <input id="buscar-tienda" value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
        </div>
        <div className="campo">
          <label htmlFor="tipo-tienda">Tipo</label>
          <select id="tipo-tienda" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(TIPOS).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="barrio-tienda">Barrio</label>
          <select id="barrio-tienda" value={barrio} onChange={(e) => setBarrio(e.target.value)}>
            <option value="">Todos</option>
            {BARRIOS.map((b) => (
              <option key={b.nombre} value={b.nombre}>
                {b.nombre}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="boton boton-secundario" onClick={() => void usarUbicacion()}>
          <LocateFixed aria-hidden="true" />
          {punto ? 'Ordenadas por cercanía' : 'Ordenar por cercanía'}
        </button>
      </div>

      <div className="tiendas-rejilla">
        <div>
          <p className="ayuda" aria-live="polite">
            {tiendas === null ? 'Cargando tiendas…' : `${filtradas.length} tienda(s)${punto ? ', de la más cercana a la más lejana' : ', en orden alfabético'}`}
          </p>
          <ol className="lista-tiendas lista-establecimientos" aria-label="Lista de tiendas">
            {paginado.visibles.map((t) => (
              <li key={t.id}>
                <button type="button" className="elegible" onClick={() => setFicha(t)}>
                  <Store aria-hidden="true" />
                  <span>
                    {t.nombre}
                    <span className="barrio">
                      <span className="oculto-visual">, </span>
                      {TIPOS[t.tipo] ?? 'Comercio'}
                      {t.barrio ? `, ${t.barrio}` : ''}
                      {t.estado === 'pendiente' ? ' · pendiente de revisión' : ''}
                    </span>
                  </span>
                  {t.distanciaM !== null && (
                    <span className="distancia">
                      <span className="oculto-visual">, </span>
                      {distancia(t.distanciaM)}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
          <Paginacion
            pagina={paginado.pagina}
            paginas={paginado.paginas}
            desde={paginado.desde}
            visibles={paginado.visibles.length}
            total={paginado.total}
            nombre="las tiendas"
            alCambiar={(p) => paginado.setPagina(p)}
          />
        </div>
        <div className="tiendas-mapa">
          <Mapa centro={punto ?? BARRIOS[0]!} marcadores={marcadores} />
          <p className="ayuda">El mapa muestra las tiendas de la página actual de la lista.</p>
        </div>
      </div>

      <Dialogo abierto={ficha !== null} titulo={ficha?.nombre ?? ''} cerrar={() => setFicha(null)}>
        {ficha && (
          <div className="formulario">
            <dl className="datos-personales">
              <dt>Tipo</dt>
              <dd>{TIPOS[ficha.tipo] ?? 'Comercio'}</dd>
              <dt>Dirección</dt>
              <dd>{ficha.direccion ?? 'Sin indicar'}</dd>
              <dt>Barrio</dt>
              <dd>{ficha.barrio ?? 'Sin indicar'}</dd>
              <dt>Estado</dt>
              <dd>{ficha.estado === 'pendiente' ? 'Pendiente de revisión por un moderador' : 'Activa'}</dd>
              {ficha.distanciaM !== null && (
                <>
                  <dt>Distancia</dt>
                  <dd>{distancia(ficha.distanciaM)}</dd>
                </>
              )}
            </dl>
            <a
              className="boton boton-secundario"
              href={`https://www.openstreetmap.org/?mlat=${ficha.ubicacion.lat}&mlon=${ficha.ubicacion.lon}#map=18/${ficha.ubicacion.lat}/${ficha.ubicacion.lon}`}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin aria-hidden="true" />
              Ver en OpenStreetMap
            </a>
            <button type="button" className="boton boton-fantasma" onClick={() => (setReportar(ficha), setFicha(null))}>
              <Flag aria-hidden="true" />
              Reportar un error de esta tienda
            </button>
          </div>
        )}
      </Dialogo>
      <Denunciar
        key={reportar?.id ?? 'ninguna'}
        abierto={reportar !== null}
        cerrar={() => setReportar(null)}
        alEnviar={(t) => (setReportar(null), setMensaje({ tipo: 'exito', texto: t }))}
        objetos={{ establecimiento: reportar ? { id: reportar.id, nombre: reportar.nombre } : undefined }}
      />
    </section>
  );
}
