import type { Establecimiento, Presentacion, Producto } from '@pj/contracts';
import { precioPorUnidad, verificarCercania } from '@pj/domain';
import { useEffect, useState } from 'react';
import { api, ErrorApi } from '../api';
import { enviarOEncolar } from '../cola';
import { useSesion } from '../sesion';
import { obtenerUbicacion, type Posicion } from '../ubicacion';
import { BuscarProducto } from './BuscarProducto';

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
type EstablecimientoConDistancia = Establecimiento & { distanciaM: number | null };
const CLAVE_ULTIMO = 'pj.ultimoEstablecimiento';

function leerUltimo(): EstablecimientoConDistancia | null {
  try {
    const crudo = localStorage.getItem(CLAVE_ULTIMO);
    return crudo ? (JSON.parse(crudo) as EstablecimientoConDistancia) : null;
  } catch {
    return null;
  }
}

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
  const [resultado, setResultado] = useState<{ tipo: 'exito' | 'advertencia' | 'error'; texto: string } | null>(null);

  useEffect(() => {
    const q = posicion ? `?lat=${posicion.lat.toFixed(4)}&lon=${posicion.lon.toFixed(4)}&radio=1500&limite=10` : '?limite=200';
    api<{ items: EstablecimientoConDistancia[] }>(`/establecimientos${q}`)
      .then((r) => setEstablecimientos(r.items))
      .catch(() => undefined);
  }, [posicion]);

  if (!s || s.usuario.rol !== 'reportante') {
    return (
      <section aria-labelledby="titulo-registrar">
        <h2 id="titulo-registrar">Registrar un precio</h2>
        <p className="aviso">Para registrar precios necesitas una cuenta de reportante (con seudónimo). Consultar no requiere cuenta.</p>
        <a href="#cuenta">Ingresar o crear cuenta</a>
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
      setResultado({ tipo: 'advertencia', texto: `${(e as Error).message}. Busca el establecimiento por nombre.` });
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

  const valorNumero = Number(valor.replace(/\D/g, ''));
  const unitario = presentacion && valorNumero >= 50 ? precioPorUnidad(valorNumero, { ...presentacion, unidadesPorEmpaque: presentacion.unidadesPorEmpaque }) : null;

  const enviar = async () => {
    if (!presentacion || !establecimiento || !unitario) return;
    setEnviando(true);
    setResultado(null);
    const cercania = posicion ? verificarCercania(posicion, establecimiento.ubicacion, posicion.precisionM) : { cercaniaVerificada: false, precision: 'baja' as const };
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
        setResultado({ tipo: r.resultado.estado === 'vigente' ? 'exito' : 'advertencia', texto: r.resultado.mensaje });
      } else {
        setResultado({ tipo: 'advertencia', texto: 'Sin conexión: guardamos tu precio en este teléfono y lo enviaremos al recuperar la señal.' });
      }
      setProducto(null);
      setPresentacion(null);
      setValor('');
    } catch (e) {
      setResultado({ tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo registrar el precio.' });
    } finally {
      setEnviando(false);
    }
  };

  const visibles = establecimientos.filter((e) => e.nombre.toLowerCase().includes(filtro.toLowerCase())).slice(0, 8);

  return (
    <section aria-labelledby="titulo-registrar">
      <h2 id="titulo-registrar">Registrar un precio</h2>
      {resultado && (
        <p className={`aviso ${resultado.tipo}`} role={resultado.tipo === 'error' ? 'alert' : 'status'}>
          {resultado.texto}
        </p>
      )}

      <h3>1. Producto</h3>
      {!producto ? (
        <BuscarProducto alElegir={elegirProducto} />
      ) : (
        <div>
          <div className="fila">
            <strong>{producto.nombre}</strong>
            <button className="secundario" onClick={() => setProducto(null)}>
              Cambiar
            </button>
          </div>
          <fieldset>
            <legend>Presentación</legend>
            {producto.presentaciones.map((p) => (
              <button key={p.id} className="elegible" aria-pressed={presentacion?.id === p.id} onClick={() => setPresentacion(p)}>
                {p.descripcion}
              </button>
            ))}
          </fieldset>
        </div>
      )}

      <h3>2. Establecimiento</h3>
      {establecimiento ? (
        <div className="fila">
          <span>
            <strong>{establecimiento.nombre}</strong>
            {establecimiento.barrio && <span className="unidad"> · {establecimiento.barrio}</span>}
          </span>
          <button className="secundario" onClick={() => setEstablecimiento(null)}>
            Cambiar
          </button>
        </div>
      ) : (
        <div>
          <div className="grupo-botones">
            <button className="secundario" onClick={() => void usarUbicacion()}>
              Sugerir los más cercanos
            </button>
          </div>
          <label htmlFor="filtro-est">Buscar establecimiento por nombre</label>
          <input id="filtro-est" value={filtro} onChange={(e) => setFiltro(e.target.value)} autoComplete="off" />
          {visibles.map((e) => (
            <button key={e.id} className="elegible" onClick={() => elegirEstablecimiento(e)}>
              {e.nombre} <span className="unidad">{e.distanciaM !== null ? `· a ${e.distanciaM} m` : e.barrio ? `· ${e.barrio}` : ''}</span>
            </button>
          ))}
        </div>
      )}

      <h3>3. Precio</h3>
      <label htmlFor="valor">Precio en la etiqueta (pesos)</label>
      <input id="valor" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={valor} onChange={(e) => setValor(e.target.value)} aria-describedby="valor-ayuda" />
      <p id="valor-ayuda" className="ayuda" aria-live="polite">
        {unitario ? `Equivale a ${pesos.format(unitario.valor)} por ${unitario.unidadBase}.` : 'Escribe solo números, sin puntos.'}
      </p>
      <div className="grupo-botones">
        <button className="primario" onClick={() => void enviar()} disabled={!presentacion || !establecimiento || !unitario || enviando}>
          {enviando ? 'Enviando…' : 'Registrar precio'}
        </button>
      </div>
    </section>
  );
}
