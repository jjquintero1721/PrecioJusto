import { useId, useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso } from '../componentes';
import { sesion } from '../sesion';

/**
 * RF-19 (Ley 1581): rectificar el seudónimo o el correo y otorgar o revocar la autorización de comunicaciones.
 * La autorización de tratamiento de datos se revoca eliminando la cuenta, porque sin ella no se puede prestar el servicio.
 */
export function EditarDatos({
  seudonimo,
  correo,
  comunicaciones,
  alCambiar,
}: {
  seudonimo: string;
  correo: string;
  comunicaciones: boolean;
  alCambiar: () => void;
}) {
  const id = useId();
  const [nuevoSeudonimo, setNuevoSeudonimo] = useState(seudonimo);
  const [nuevoCorreo, setNuevoCorreo] = useState(correo);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    const cambios = {
      seudonimo: nuevoSeudonimo.trim() !== seudonimo ? nuevoSeudonimo.trim() : undefined,
      correo: nuevoCorreo.trim() !== correo ? nuevoCorreo.trim() : undefined,
    };
    if (!cambios.seudonimo && !cambios.correo) return setMensaje({ tipo: 'error', texto: 'No hay cambios para guardar.' });
    setEnviando(true);
    try {
      const r = await api<{ seudonimo: string; correo: string }>('/me/datos/rectificacion', { metodo: 'POST', cuerpo: cambios });
      const actual = sesion.obtener();
      if (actual) sesion.iniciar({ ...actual, usuario: { ...actual.usuario, seudonimo: r.seudonimo } });
      setMensaje({ tipo: 'exito', texto: 'Tus datos quedaron actualizados.' });
      alCambiar();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err instanceof ErrorApi ? err.message : 'No se pudieron guardar los cambios.' });
    } finally {
      setEnviando(false);
    }
  };

  const cambiarComunicaciones = async (otorgar: boolean) => {
    try {
      await api('/me/autorizaciones/comunicaciones', { metodo: 'POST', cuerpo: { otorgar } });
      setMensaje({ tipo: 'exito', texto: otorgar ? 'Autorizaste recibir comunicaciones.' : 'Revocaste la autorización de comunicaciones.' });
      alCambiar();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err instanceof ErrorApi ? err.message : 'No se pudo cambiar la autorización.' });
    }
  };

  return (
    <form className="formulario editar-datos" onSubmit={(e) => void guardar(e)} aria-labelledby={`${id}-titulo`}>
      <h3 id={`${id}-titulo`}>Corregir tus datos</h3>
      <div className="campo-doble">
        <div className="campo">
          <label htmlFor={`${id}-seudonimo`}>Seudónimo</label>
          <input id={`${id}-seudonimo`} value={nuevoSeudonimo} onChange={(e) => setNuevoSeudonimo(e.target.value)} minLength={3} maxLength={30} autoComplete="nickname" />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-correo`}>Correo</label>
          <input id={`${id}-correo`} type="email" value={nuevoCorreo} onChange={(e) => setNuevoCorreo(e.target.value)} autoComplete="email" />
        </div>
      </div>
      <button type="submit" className="boton boton-secundario" disabled={enviando} style={{ justifySelf: 'start' }}>
        {enviando ? 'Guardando…' : 'Guardar cambios'}
      </button>
      <label className="casilla">
        <input type="checkbox" checked={comunicaciones} onChange={(e) => void cambiarComunicaciones(e.target.checked)} />
        Autorizo recibir comunicaciones de PrecioJusto (puedo revocarlo en cualquier momento)
      </label>
      <p className="ayuda">Para revocar la autorización de tratamiento de datos, elimina tu cuenta: sin ella no podemos prestarte el servicio.</p>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
    </form>
  );
}
