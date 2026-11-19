import type { Establecimiento } from '@pj/contracts';
import { LocateFixed, MapPin } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { api, ErrorApi, SinConexion } from '../api';
import { Aviso, Dialogo } from '../componentes';
import { BARRIOS, obtenerUbicacion, type Posicion } from '../ubicacion';

type Candidato = { id: string; nombre: string; distanciaM: number };
const TIPOS: Array<[Establecimiento['tipo'], string]> = [
  ['tienda', 'Tienda de barrio'],
  ['minimercado', 'Minimercado'],
  ['supermercado', 'Supermercado'],
  ['plaza', 'Plaza de mercado'],
  ['otro', 'Otro'],
];

/**
 * RF-09 y RN-10: proponer un establecimiento que no está en el directorio. La ubicación es la del
 * dispositivo en la tienda (es la ubicación del negocio, no se guarda como dato de la persona). Si hay uno
 * parecido a menos de 75 m, se muestra para elegirlo en lugar de crear un duplicado. Queda pendiente de
 * moderación, pero se puede usar de inmediato.
 */
export function NuevaTienda({ abierto, cerrar, alCrear }: { abierto: boolean; cerrar: () => void; alCrear: (e: Establecimiento & { distanciaM: number | null }) => void }) {
  const id = useId();
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<Establecimiento['tipo']>('tienda');
  const [direccion, setDireccion] = useState('');
  const [barrio, setBarrio] = useState('');
  const [posicion, setPosicion] = useState<Posicion | null>(null);
  const [candidatos, setCandidatos] = useState<Candidato[]>([]);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const ubicar = async () => {
    setError('');
    try {
      setPosicion(await obtenerUbicacion());
    } catch (e) {
      setError(`${(e as Error).message}. Para agregar una tienda necesitamos la ubicación de la tienda: actívala estando en ella.`);
    }
  };

  const enviar = async (confirmarNuevo: boolean) => {
    if (!posicion) return;
    setEnviando(true);
    setError('');
    try {
      const creado = await api<Establecimiento>(`/establecimientos${confirmarNuevo ? '?confirmarNuevo=true' : ''}`, {
        metodo: 'POST',
        cuerpo: { nombre: nombre.trim(), tipo, direccion: direccion.trim() || undefined, barrio: barrio || undefined, ubicacion: { lat: posicion.lat, lon: posicion.lon } },
      });
      alCrear({ ...creado, distanciaM: 0 });
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 409) setCandidatos((e.problema.candidatos ?? []) as Candidato[]);
      else if (e instanceof SinConexion) setError('Para agregar una tienda necesitas señal. Puedes registrar el precio en una tienda existente o intentarlo más tarde.');
      else setError(e instanceof ErrorApi ? e.message : 'No se pudo agregar la tienda. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const alEnviar = (e: FormEvent) => {
    e.preventDefault();
    void enviar(false);
  };

  return (
    <Dialogo abierto={abierto} titulo="Agregar una tienda" cerrar={cerrar}>
      {candidatos.length > 0 ? (
        <div className="formulario">
          <Aviso tipo="advertencia">Encontramos tiendas parecidas muy cerca. ¿Es alguna de estas?</Aviso>
          <div className="lista-establecimientos">
            {candidatos.map((c) => (
              <button
                key={c.id}
                type="button"
                className="elegible"
                onClick={() => alCrear({ id: c.id, nombre: c.nombre, tipo, direccion: null, barrio: null, ubicacion: posicion!, estado: 'activo', distanciaM: c.distanciaM })}
              >
                <MapPin aria-hidden="true" />
                <span>{c.nombre}</span>
                <span className="distancia">
                  <span className="oculto-visual">, </span>a {c.distanciaM} m
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="boton boton-secundario" onClick={() => void enviar(true)} disabled={enviando}>
            No, es otra tienda: agregarla
          </button>
        </div>
      ) : (
        <form className="formulario" onSubmit={alEnviar}>
          <p className="ayuda">La tienda queda pendiente de revisión, pero puedes registrar su precio de inmediato.</p>
          <div className="campo">
            <label htmlFor={`${id}-nombre`}>Nombre de la tienda</label>
            <input id={`${id}-nombre`} value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={2} maxLength={100} autoComplete="off" />
          </div>
          <div className="campo">
            <label htmlFor={`${id}-tipo`}>Tipo</label>
            <select id={`${id}-tipo`} value={tipo} onChange={(e) => setTipo(e.target.value as Establecimiento['tipo'])}>
              {TIPOS.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor={`${id}-direccion`}>Dirección (opcional)</label>
            <input id={`${id}-direccion`} value={direccion} onChange={(e) => setDireccion(e.target.value)} maxLength={150} autoComplete="off" />
          </div>
          <div className="campo">
            <label htmlFor={`${id}-barrio`}>Barrio (opcional)</label>
            <select id={`${id}-barrio`} value={barrio} onChange={(e) => setBarrio(e.target.value)}>
              <option value="">Sin indicar</option>
              {BARRIOS.map((b) => (
                <option key={b.nombre} value={b.nombre}>
                  {b.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <span className="etiqueta-campo">Ubicación</span>
            {posicion ? (
              <p className="ayuda">
                <MapPin aria-hidden="true" style={{ display: 'inline', width: 16, verticalAlign: '-3px' }} /> Ubicación tomada (precisión de unos {Math.round(posicion.precisionM)} m). Es la de la tienda.
              </p>
            ) : (
              <button type="button" className="boton boton-secundario" onClick={() => void ubicar()} style={{ justifySelf: 'start' }}>
                <LocateFixed aria-hidden="true" />
                Usar mi ubicación (estoy en la tienda)
              </button>
            )}
          </div>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <button type="submit" className="boton boton-principal" disabled={enviando || !posicion || nombre.trim().length < 2}>
            {enviando ? 'Agregando…' : 'Agregar tienda'}
          </button>
        </form>
      )}
    </Dialogo>
  );
}
