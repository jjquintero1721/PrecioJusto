import type { Establecimiento, Presentacion, Producto } from '@pj/contracts';
import { precioPorUnidad, verificarCercania } from '@pj/domain';
import { LocateFixed, Search, Store, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ErrorApi } from '../api';
import { enviarOEncolar } from '../cola';
import { establecimientosLocales } from '../datos-locales';
import { Aviso, EncabezadoVista } from '../componentes';
import { pesos } from '../componentes';
import { enlace } from '../rutas';
import { useSesion } from '../sesion';
import { obtenerUbicacion, type Posicion } from '../ubicacion';
import { BuscarProducto } from './BuscarProducto';
import { ColaPendientes } from './ColaPendientes';
import { NuevaTienda } from './NuevaTienda';
import { NuevoProducto } from './NuevoProducto';

type EstablecimientoConDistancia = Establecimiento & { distanciaM: number | null };
type Confirmacion = { estado: 'publicado' | 'recibido' | 'sin_conexion'; texto: string; detalle: string };
const CLAVE_ULTIMO = 'pj.ultimoEstablecimiento';

function leerUltimo(): EstablecimientoConDistancia | null {
  try {
    const crudo = localStorage.getItem(CLAVE_ULTIMO);
    return crudo ? (JSON.parse(crudo) as EstablecimientoConDistancia) : null;
  } catch {
    return null;
  }
}

const TITULOS: Record<Confirmacion['estado'], string> = {
  publicado: '¡Precio publicado!',
  recibido: 'Precio recibido',
  sin_conexion: 'Guardado en tu teléfono',
};

/**
 * Registro de un precio en pocos pasos (RF-04, EC-01). La ubicación se usa solo en el dispositivo para
 * sugerir establecimientos y verificar la cercanía; al servidor llega únicamente el resultado (ADR-0018).
 */
export function Registrar() {
  const s = useSesion();
  const [producto, setProducto] = useState<Producto | null>(null);
  const [presentacion, setPresentacion] = useState<Presentacion | null>(null);
  const [posicion, setPosicion] = useState<Posicion | null>(null);
  const [establecimientos, setEstablecimientos] = useState<EstablecimientoConDistancia[]>([]);
  const [filtro, setFiltro] = useState('');
  const [establecimiento, setEstablecimiento] = useState<EstablecimientoConDistancia | null>(leerUltimo);
  const [valor, setValor] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'advertencia' | 'error'; texto: string } | null>(null);
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const [altaTienda, setAltaTienda] = useState(false);
  const [paso, setPaso] = useState(1);
  const [altaProducto, setAltaProducto] = useState(false);

  useEffect(() => {
    const q = posicion ? `?lat=${posicion.lat.toFixed(4)}&lon=${posicion.lon.toFixed(4)}&radio=1500&limite=10` : '?limite=200';
    api<{ items: EstablecimientoConDistancia[] }>(`/establecimientos${q}`)
      .then((r) => setEstablecimientos(r.items))
      // Sin señal: establecimientos guardados, con la distancia calculada en el dispositivo (EC-10).
      .catch(() => setEstablecimientos(establecimientosLocales(posicion ?? undefined)));
  }, [posicion]);

  if (!s || s.usuario.rol !== 'reportante') {
    return (
      <section aria-labelledby="titulo-registrar" className="registrar">
        <EncabezadoVista titulo="Registrar un precio" id="titulo-registrar">
          Cuéntale a tu barrio cuánto vale algo hoy. Toma menos de 15 segundos.
        </EncabezadoVista>
        <div className="vacio">
          <h2 style={{ fontSize: 'var(--t-xl)' }}>Necesitas una cuenta con seudónimo</h2>
          <p>Así evitamos que una misma persona publique muchas veces el mismo precio. Consultar sigue siendo libre, sin cuenta.</p>
          <a className="boton boton-principal" href={enlace('cuenta')}>
            Ingresar o crear cuenta
          </a>
        </div>
      </section>
    );
  }

  const elegirProducto = (p: Producto) => {
    setProducto(p);
    setPresentacion(p.presentaciones.length === 1 ? p.presentaciones[0]! : null);
  };

  const usarUbicacion = async () => {
    try {
      setPosicion(await obtenerUbicacion());
    } catch (e) {
      setAviso({ tipo: 'advertencia', texto: `${(e as Error).message}. Busca el establecimiento por nombre.` });
    }
  };

  const elegirEstablecimiento = (e: EstablecimientoConDistancia) => {
    setEstablecimiento(e);
    try {
      localStorage.setItem(CLAVE_ULTIMO, JSON.stringify(e));
    } catch {
      /* preferencia opcional */
    }
  };

  // Al cambiar de paso, el foco va al título del nuevo paso (lectores de pantalla y teclado).
  const tituloPaso = useRef<HTMLHeadingElement>(null);
  const pasoInicial = useRef(true);
  useEffect(() => {
    if (pasoInicial.current) {
      pasoInicial.current = false;
      return;
    }
    tituloPaso.current?.focus();
  }, [paso]);

  const valorNumero = Number(valor.replace(/\D/g, ''));
  const unitario = presentacion && valorNumero >= 50 ? precioPorUnidad(valorNumero, { ...presentacion, unidadesPorEmpaque: presentacion.unidadesPorEmpaque }) : null;

  const enviar = async () => {
    if (!presentacion || !establecimiento || !unitario) return;
    setEnviando(true);
    setAviso(null);
    const cercania = posicion ? verificarCercania(posicion, establecimiento.ubicacion, posicion.precisionM) : { cercaniaVerificada: false, precision: 'baja' as const };
    const detalle = `${presentacion.descripcion} en ${establecimiento.nombre}: ${pesos.format(valorNumero)}`;
    try {
      const r = await enviarOEncolar(
        {
          presentacionId: presentacion.id,
          establecimientoId: establecimiento.id,
          valorCop: valorNumero,
          observadoEn: new Date().toISOString(),
          cercaniaVerificada: cercania.cercaniaVerificada,
          precisionUbicacion: posicion ? cercania.precision : 'desconocida',
        },
        `${presentacion.descripcion} en ${establecimiento.nombre}`,
      );
      if (r.enviado) {
        setConfirmacion({ estado: r.resultado.estado === 'vigente' ? 'publicado' : 'recibido', texto: r.resultado.mensaje, detalle });
      } else {
        setConfirmacion({ estado: 'sin_conexion', texto: 'Sin conexión: guardamos tu precio en este teléfono y lo enviaremos al recuperar la señal.', detalle });
      }
    } catch (e) {
      setAviso({ tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo registrar el precio. Inténtalo de nuevo.' });
    } finally {
      setEnviando(false);
    }
  };

  const otro = () => {
    setConfirmacion(null);
    setPaso(1);
    setProducto(null);
    setPresentacion(null);
    setValor('');
  };

  if (confirmacion) {
    return (
      <section aria-labelledby="titulo-registrar" className="registrar">
        <div className={`confirmacion${confirmacion.estado === 'publicado' ? '' : ' pendiente'}`} role="status">
          <svg className="marca" viewBox="0 0 72 72" aria-hidden="true">
            <circle cx="36" cy="36" r="36" />
            {confirmacion.estado === 'sin_conexion' ? <path d="M36 22v18M36 50v1" /> : <path d="M23 37l9 9 18-20" />}
          </svg>
          <h1 id="titulo-registrar" style={{ fontSize: 'var(--t-2xl)' }}>
            {TITULOS[confirmacion.estado]}
          </h1>
          <p>
            <strong>{confirmacion.detalle}</strong>
          </p>
          <p>{confirmacion.texto}</p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.5rem' }}>
            <button type="button" className="boton boton-principal" onClick={otro}>
              Registrar otro precio
            </button>
            <a className="boton boton-secundario" href={enlace('comparar')}>
              Ver precios
            </a>
          </div>
        </div>
        <ColaPendientes />
      </section>
    );
  }

  const visibles = establecimientos.filter((e) => e.nombre.toLowerCase().includes(filtro.toLowerCase())).slice(0, 8);
  const estadoPaso = (n: number) => (n < paso ? 'hecho' : n === paso ? 'actual' : '');

  return (
    <section aria-labelledby="titulo-registrar" className="registrar">
      <EncabezadoVista titulo="Registrar un precio" id="titulo-registrar">
        Escribe el precio tal como aparece en la etiqueta. Nosotros calculamos el valor por kilo o litro.
      </EncabezadoVista>
      <ColaPendientes />
      <ol className="progreso" aria-label="Progreso del registro">
        {['Producto', 'Tienda', 'Precio'].map((t, i) => (
          <li key={t} className={estadoPaso(i + 1)} aria-current={paso === i + 1 ? 'step' : undefined}>
            {t}
          </li>
        ))}
      </ol>
      {!navigator.onLine && (
        <Aviso tipo="advertencia">
          <WifiOff aria-hidden="true" style={{ display: 'inline', width: 18, height: 18, verticalAlign: '-3px', marginRight: 6 }} />
          Estás sin conexión. Puedes registrar igual: lo enviaremos cuando vuelva la señal.
        </Aviso>
      )}
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {paso === 1 && (
      <div className="panel paso">
        <div className="paso-titulo">
          <span className="numero">1</span>
          <h2 ref={tituloPaso} tabIndex={-1}>Producto</h2>
        </div>
        {!producto ? (
          <>
            <BuscarProducto alElegir={elegirProducto} />
            <button type="button" className="boton boton-fantasma alta-faltante" onClick={() => setAltaProducto(true)}>
              ¿No está el producto? Propónlo
            </button>
          </>
        ) : (
          <>
            <div className="elegido">
              <div>
                <strong>{producto.nombre}</strong>
                <span>{producto.categoria}</span>
              </div>
              <button type="button" className="boton boton-fantasma" onClick={() => setProducto(null)}>
                Cambiar
              </button>
            </div>
            <fieldset className="presentaciones">
              <legend>Presentación</legend>
              <div className="chips">
                {producto.presentaciones.map((p) => (
                  <button key={p.id} type="button" className="chip elegible" aria-pressed={presentacion?.id === p.id} onClick={() => setPresentacion(p)}>
                    {p.descripcion.replace(`${producto.nombre} `, '')}
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <div className="pasos-navegacion">
          <span />
          <button type="button" className="boton boton-principal" onClick={() => setPaso(2)} disabled={!presentacion}>
            Siguiente
          </button>
        </div>
      </div>
      )}

      {paso === 2 && (
      <div className="panel paso">
        <div className="paso-titulo">
          <span className="numero">2</span>
          <h2 ref={tituloPaso} tabIndex={-1}>Tienda</h2>
        </div>
        {establecimiento ? (
          <div className="elegido">
            <div>
              <strong>{establecimiento.nombre}</strong>
              {establecimiento.barrio && <span>{establecimiento.barrio}</span>}
            </div>
            <button type="button" className="boton boton-fantasma" onClick={() => setEstablecimiento(null)}>
              Cambiar
            </button>
          </div>
        ) : (
          <>
            <button type="button" className="boton boton-secundario" onClick={() => void usarUbicacion()} style={{ justifySelf: 'start' }}>
              <LocateFixed aria-hidden="true" />
              Sugerir los más cercanos
            </button>
            <div className="campo">
              <label htmlFor="filtro-est">Buscar establecimiento por nombre</label>
              <div className="buscador">
                <div className="entrada-icono">
                  <Search aria-hidden="true" />
                  <input id="filtro-est" value={filtro} onChange={(e) => setFiltro(e.target.value)} autoComplete="off" />
                </div>
              </div>
            </div>
            <div className="lista-establecimientos">
              {/* Las comas ocultas dan un nombre accesible legible: «Tienda X, Granada, a 221 m». */}
              {visibles.map((e) => (
                <button key={e.id} type="button" className="elegible" onClick={() => elegirEstablecimiento(e)}>
                  <Store aria-hidden="true" />
                  <span>
                    {e.nombre}
                    {e.barrio && (
                      <span className="barrio">
                        <span className="oculto-visual">, </span>
                        {e.barrio}
                      </span>
                    )}
                  </span>
                  {e.distanciaM !== null && (
                    <span className="distancia">
                      <span className="oculto-visual">, </span>a {e.distanciaM} m
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button type="button" className="boton boton-fantasma alta-faltante" onClick={() => setAltaTienda(true)}>
              ¿No encuentras la tienda? Agrégala
            </button>
          </>
        )}
        <div className="pasos-navegacion">
          <button type="button" className="boton boton-fantasma" onClick={() => setPaso(1)}>
            Atrás
          </button>
          <button type="button" className="boton boton-principal" onClick={() => setPaso(3)} disabled={!establecimiento}>
            Siguiente
          </button>
        </div>
      </div>
      )}
      <NuevaTienda
        abierto={altaTienda}
        cerrar={() => setAltaTienda(false)}
        alCrear={(e) => {
          setAltaTienda(false);
          setEstablecimientos((xs) => [e, ...xs.filter((x) => x.id !== e.id)]);
          elegirEstablecimiento(e);
        }}
      />
      <NuevoProducto
        abierto={altaProducto}
        cerrar={() => setAltaProducto(false)}
        alCrear={(p) => {
          setAltaProducto(false);
          elegirProducto(p);
        }}
      />

      {paso === 3 && (
      <div className="panel paso">
        <div className="paso-titulo">
          <span className="numero">3</span>
          <h2 ref={tituloPaso} tabIndex={-1}>Precio</h2>
        </div>
        <p className="resumen-registro">
          <strong>{presentacion?.descripcion}</strong> en <strong>{establecimiento?.nombre}</strong>
        </p>
        <div className="campo">
          <label htmlFor="valor">Precio en la etiqueta (pesos)</label>
          <div className="entrada-precio">
            <span aria-hidden="true">$</span>
            <input id="valor" inputMode="numeric" pattern="[0-9]*" autoComplete="off" placeholder="0" value={valor} onChange={(e) => setValor(e.target.value)} aria-describedby="valor-ayuda" />
          </div>
          <p id="valor-ayuda" className="ayuda" aria-live="polite">
            {unitario ? (
              <>
                Equivale a <strong>{pesos.format(unitario.valor)} por {unitario.unidadBase}</strong>.
              </>
            ) : (
              'Escribe solo números, sin puntos.'
            )}
          </p>
        </div>
        <div className="pasos-navegacion">
          <button type="button" className="boton boton-fantasma" onClick={() => setPaso(2)}>
            Atrás
          </button>
          <button type="button" className="boton boton-principal" onClick={() => void enviar()} disabled={!presentacion || !establecimiento || !unitario || enviando}>
            {enviando ? 'Enviando…' : 'Registrar precio'}
          </button>
        </div>
      </div>
      )}
    </section>
  );
}
