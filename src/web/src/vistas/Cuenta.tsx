import { useEffect, useState } from 'react';
import { api, ErrorApi } from '../api';
import { pendientes } from '../cola';
import { sesion, useSesion, type DatosSesion } from '../sesion';

const VERSION_POLITICA = '1.0';

export function Cuenta() {
  const s = useSesion();
  return s ? <MiCuenta s={s} /> : <Ingreso />;
}

function Ingreso() {
  const [modo, setModo] = useState<'ingresar' | 'registrarse'>('ingresar');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [seudonimo, setSeudonimo] = useState('');
  const [autoriza, setAutoriza] = useState(false);
  const [comunicaciones, setComunicaciones] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);

  const ingresar = async () => {
    try {
      const r = await api<{ acceso: string; usuario: DatosSesion['usuario'] }>('/auth/sesion', { metodo: 'POST', cuerpo: { correo, contrasena } });
      sesion.iniciar({ token: r.acceso, usuario: r.usuario });
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo iniciar sesión.' });
    }
  };

  const registrarse = async () => {
    try {
      const r = await api<{ verificado: boolean }>('/auth/registro', {
        metodo: 'POST',
        cuerpo: { correo, contrasena, seudonimo, autorizaciones: { tratamientoDatos: autoriza, comunicaciones, versionPolitica: VERSION_POLITICA } },
      });
      if (r.verificado) await ingresar();
      else setMensaje({ tipo: 'exito', texto: 'Cuenta creada. Revisa tu correo para verificarla.' });
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? (e.problema.errores?.map((x) => `${x.campo}: ${x.mensaje}`).join('; ') ?? e.message) : 'No se pudo crear la cuenta.' });
    }
  };

  return (
    <section aria-labelledby="titulo-cuenta">
      <h2 id="titulo-cuenta">{modo === 'ingresar' ? 'Ingresar' : 'Crear cuenta de reportante'}</h2>
      {mensaje && (
        <p className={`aviso ${mensaje.tipo}`} role={mensaje.tipo === 'error' ? 'alert' : 'status'}>
          {mensaje.texto}
        </p>
      )}
      <label htmlFor="correo">Correo electrónico</label>
      <input id="correo" type="email" autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} />
      <label htmlFor="contrasena">Contraseña</label>
      <input id="contrasena" type="password" autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'} value={contrasena} onChange={(e) => setContrasena(e.target.value)} aria-describedby="contrasena-ayuda" />
      {modo === 'registrarse' && (
        <>
          <p id="contrasena-ayuda" className="ayuda">
            Mínimo 10 caracteres.
          </p>
          <label htmlFor="seudonimo">Seudónimo (es lo único que otros pueden ver)</label>
          <input id="seudonimo" autoComplete="nickname" value={seudonimo} onChange={(e) => setSeudonimo(e.target.value)} />
          <label className="opcion" style={{ fontWeight: 400 }}>
            <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} />
            Autorizo el tratamiento de mis datos según la política de tratamiento de datos (Ley 1581 de 2012). No guardamos tu ubicación.
          </label>
          <label className="opcion" style={{ fontWeight: 400 }}>
            <input type="checkbox" checked={comunicaciones} onChange={(e) => setComunicaciones(e.target.checked)} />
            Quiero recibir comunicaciones (opcional).
          </label>
        </>
      )}
      <div className="grupo-botones">
        {modo === 'ingresar' ? (
          <>
            <button className="primario" onClick={() => void ingresar()}>
              Ingresar
            </button>
            <button className="secundario" onClick={() => setModo('registrarse')}>
              Crear cuenta
            </button>
          </>
        ) : (
          <>
            <button className="primario" onClick={() => void registrarse()} disabled={!autoriza}>
              Crear cuenta
            </button>
            <button className="secundario" onClick={() => setModo('ingresar')}>
              Ya tengo cuenta
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function MiCuenta({ s }: { s: DatosSesion }) {
  const [aportes, setAportes] = useState<{ reportes: number; preciosVigentesConTuAporte: number; confirmacionesRecibidas: number; nivel: string } | null>(null);
  const [enCola, setEnCola] = useState(0);
  const [datos, setDatos] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (s.usuario.rol === 'reportante') api<typeof aportes>('/me/aportes').then(setAportes).catch(() => undefined);
    pendientes()
      .then((p) => setEnCola(p.length))
      .catch(() => undefined);
  }, [s]);

  const cerrar = async () => {
    await api('/auth/cerrar', { metodo: 'POST' }).catch(() => undefined);
    sesion.cerrar();
  };

  const suprimir = async () => {
    if (!confirm('¿Eliminar tu cuenta? Tus precios se conservarán sin vínculo contigo. Esta acción no se puede deshacer.')) return;
    await api('/me/datos', { metodo: 'DELETE' });
    sesion.cerrar();
  };

  return (
    <section aria-labelledby="titulo-mi-cuenta">
      <h2 id="titulo-mi-cuenta">Hola, {s.usuario.seudonimo}</h2>
      {aportes && (
        <ul className="lista">
          <li>Has registrado {aportes.reportes} precio(s).</li>
          <li>{aportes.preciosVigentesConTuAporte} precio(s) vigentes se apoyan en tus aportes.</li>
          <li>Otras personas confirmaron tus precios {aportes.confirmacionesRecibidas} vez/veces.</li>
          <li>Nivel: {aportes.nivel.replace('_', ' ')} (privado: nadie más lo ve).</li>
        </ul>
      )}
      {enCola > 0 && <p className="aviso advertencia">Tienes {enCola} precio(s) guardados sin conexión, pendientes de envío.</p>}
      <div className="grupo-botones">
        <button className="secundario" onClick={() => void api<Record<string, unknown>>('/me/datos').then(setDatos)}>
          Ver mis datos personales
        </button>
        <button className="secundario" onClick={() => void cerrar()}>
          Cerrar sesión
        </button>
        <button className="secundario" onClick={() => void suprimir()}>
          Eliminar mi cuenta
        </button>
      </div>
      {datos && <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(datos, null, 2)}</pre>}
    </section>
  );
}
