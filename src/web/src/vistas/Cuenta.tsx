import { CircleCheck, FileText, LogOut, Store, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../api';
import { pendientes } from '../cola';
import { Aviso, Confirmar, DOCUMENTOS_LEGALES } from '../componentes';
import { sesion, useSesion, type DatosSesion } from '../sesion';
import { EditarDatos } from './EditarDatos';
import { PlanComercio } from './PlanComercio';

const VERSION_POLITICA = '1.0';

export function Cuenta() {
  const s = useSesion();
  return s ? <MiCuenta s={s} /> : <Ingreso />;
}

function Ingreso() {
  const [modo, setModo] = useState<'ingresar' | 'registrarse'>(() => (location.hash.includes('tipo=comercio') ? 'registrarse' : 'ingresar'));
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [seudonimo, setSeudonimo] = useState('');
  const [autoriza, setAutoriza] = useState(false);
  const [comunicaciones, setComunicaciones] = useState(false);
  const [tipoCuenta, setTipoCuenta] = useState<'reportante' | 'comercio'>(() => (location.hash.includes('tipo=comercio') ? 'comercio' : 'reportante'));
  const [enviando, setEnviando] = useState(false);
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
        cuerpo: { correo, contrasena, seudonimo, tipoCuenta, autorizaciones: { tratamientoDatos: autoriza, comunicaciones, versionPolitica: VERSION_POLITICA } },
      });
      if (r.verificado) await ingresar();
      else setMensaje({ tipo: 'exito', texto: 'Cuenta creada. Revisa tu correo para verificarla.' });
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? (e.problema.errores?.map((x) => `${x.campo}: ${x.mensaje}`).join('; ') ?? e.message) : 'No se pudo crear la cuenta.' });
    }
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setMensaje(null);
    await (modo === 'ingresar' ? ingresar() : registrarse());
    setEnviando(false);
  };

  const cambiar = (m: typeof modo) => {
    setModo(m);
    setMensaje(null);
  };

  return (
    <section aria-labelledby="titulo-cuenta" className="cuenta anonima">
      <div className="lado-cuenta">
        <h1 id="titulo-cuenta" style={{ fontSize: 'var(--t-3xl)' }}>
          {modo === 'ingresar' ? 'Ingresar' : tipoCuenta === 'comercio' ? 'Crear cuenta de comercio' : 'Crear cuenta de reportante'}
        </h1>
        <p>
          {tipoCuenta === 'comercio' && modo === 'registrarse'
            ? 'Con una cuenta de comercio reclamas tu establecimiento y, una vez verificado, publicas tus precios y promociones.'
            : 'Con una cuenta puedes registrar precios y confirmar los que ven otras personas. Para consultar no la necesitas.'}
        </p>
        <ul>
          <li>
            <CircleCheck aria-hidden="true" />
            Solo pedimos correo y un seudónimo. El seudónimo es lo único que otros ven.
          </li>
          <li>
            <CircleCheck aria-hidden="true" />
            Nunca guardamos tu ubicación.
          </li>
          <li>
            <CircleCheck aria-hidden="true" />
            Puedes ver tus datos o eliminar tu cuenta cuando quieras.
          </li>
        </ul>
      </div>

      <div className="panel">
        <div className="pestanas-cuenta" role="tablist" aria-label="Tipo de acceso">
          <button type="button" role="tab" aria-selected={modo === 'ingresar'} onClick={() => cambiar('ingresar')}>
            Ya tengo cuenta
          </button>
          <button type="button" role="tab" aria-selected={modo === 'registrarse'} onClick={() => cambiar('registrarse')}>
            Soy nuevo aquí
          </button>
        </div>
        <form className="formulario" onSubmit={(e) => void enviar(e)}>
          {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
          <div className="campo">
            <label htmlFor="correo">Correo electrónico</label>
            <input id="correo" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="contrasena">Contraseña</label>
            <input
              id="contrasena"
              type="password"
              required
              autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'}
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              aria-describedby={modo === 'registrarse' ? 'contrasena-ayuda' : undefined}
            />
            {modo === 'registrarse' && (
              <p id="contrasena-ayuda" className="ayuda">
                Mínimo 10 caracteres.
              </p>
            )}
          </div>
          {modo === 'registrarse' && (
            <>
              <fieldset className="tipo-cuenta">
                <legend>¿Para qué usarás la cuenta?</legend>
                <label className="casilla">
                  <input type="radio" name="tipo-cuenta" checked={tipoCuenta === 'reportante'} onChange={() => setTipoCuenta('reportante')} />
                  Registrar y confirmar precios que veo
                </label>
                <label className="casilla">
                  <input type="radio" name="tipo-cuenta" checked={tipoCuenta === 'comercio'} onChange={() => setTipoCuenta('comercio')} />
                  Publicar los precios de mi comercio
                </label>
              </fieldset>
              <div className="campo">
                <label htmlFor="seudonimo">{tipoCuenta === 'comercio' ? 'Nombre de contacto (no se muestra a los consumidores)' : 'Seudónimo (es lo único que otros pueden ver)'}</label>
                <input id="seudonimo" autoComplete="nickname" required value={seudonimo} onChange={(e) => setSeudonimo(e.target.value)} />
              </div>
              <label className="casilla">
                <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} />
                <span>
                  Acepto los{' '}
                  <a href={DOCUMENTOS_LEGALES.terminos} target="_blank" rel="noreferrer">
                    términos y condiciones
                  </a>{' '}
                  y autorizo el tratamiento de mis datos según la{' '}
                  <a href={DOCUMENTOS_LEGALES.privacidad} target="_blank" rel="noreferrer">
                    política de tratamiento de datos
                  </a>{' '}
                  (Ley 1581 de 2012). No guardamos tu ubicación.
                </span>
              </label>
              <label className="casilla">
                <input type="checkbox" checked={comunicaciones} onChange={(e) => setComunicaciones(e.target.checked)} />
                Quiero recibir comunicaciones (opcional).
              </label>
            </>
          )}
          <button type="submit" className="boton boton-principal boton-ancho" disabled={enviando || (modo === 'registrarse' && !autoriza)}>
            {modo === 'ingresar' ? 'Ingresar' : 'Crear mi cuenta'}
          </button>
        </form>
      </div>
    </section>
  );
}

interface Aportes {
  reportes: number;
  preciosVigentesConTuAporte: number;
  confirmacionesRecibidas: number;
  nivel: string;
}

interface Autorizacion {
  finalidad: string;
  versionPolitica: string;
  otorgadoEn: string;
  revocadoEn: string | null;
}

/** Respuesta de GET /me/datos (derecho de consulta, Ley 1581). */
interface DatosPersonales {
  seudonimo: string;
  correo: string;
  rol: string;
  creadoEn: string;
  autorizaciones: Autorizacion[];
  ubicacionAlmacenada: string;
}

const ROLES: Record<string, string> = { reportante: 'Reportante', moderador: 'Moderador', comercio: 'Comercio' };
const FINALIDADES: Record<string, string> = { tratamiento_datos: 'Tratamiento de datos personales', comunicaciones: 'Recibir comunicaciones' };
const fecha = (iso: string) => new Date(iso).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });

function MiCuenta({ s }: { s: DatosSesion }) {
  const [aportes, setAportes] = useState<Aportes | null>(null);
  const [enCola, setEnCola] = useState(0);
  const [datos, setDatos] = useState<DatosPersonales | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  // Al volver del pago (#/cuenta?seccion=plan) el plan se muestra abierto.
  const [verPlan, setVerPlan] = useState(() => location.hash.includes('seccion=plan'));
  const [error, setError] = useState('');

  useEffect(() => {
    if (s.usuario.rol === 'reportante') api<Aportes>('/me/aportes').then(setAportes).catch(() => undefined);
    pendientes()
      .then((p) => setEnCola(p.length))
      .catch(() => undefined);
  }, [s]);

  const verDatos = async () => {
    if (datos) return setDatos(null);
    try {
      setDatos(await api<DatosPersonales>('/me/datos'));
    } catch {
      setError('No se pudieron cargar tus datos. Inténtalo de nuevo.');
    }
  };

  const cerrar = async () => {
    await api('/auth/cerrar', { metodo: 'POST' }).catch(() => undefined);
    sesion.cerrar();
  };

  const suprimir = async () => {
    try {
      await api('/me/datos', { metodo: 'DELETE' });
      sesion.cerrar();
    } catch (e) {
      setConfirmarBorrado(false);
      setError(e instanceof ErrorApi ? e.message : 'No se pudo eliminar la cuenta. Inténtalo de nuevo.');
    }
  };

  return (
    <section aria-labelledby="titulo-mi-cuenta" className="cuenta">
      <header className="encabezado-vista" style={{ marginBottom: 0 }}>
        <h1 id="titulo-mi-cuenta">Hola, {s.usuario.seudonimo}</h1>
        {aportes && (
          <p>
            Tu nivel: <span className="nivel">{aportes.nivel.replace('_', ' ')}</span> <span className="ayuda">Es privado: nadie más lo ve.</span>
          </p>
        )}
      </header>
      {enCola > 0 && <Aviso tipo="advertencia">Tienes {enCola} precio(s) guardados sin conexión, pendientes de envío.</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {aportes && (
        <div className="metricas">
          <div className="metrica">
            <div className="numero">{aportes.reportes}</div>
            <div className="texto">precios registrados</div>
          </div>
          <div className="metrica">
            <div className="numero">{aportes.preciosVigentesConTuAporte}</div>
            <div className="texto">precios vigentes se apoyan en tus aportes</div>
          </div>
          <div className="metrica">
            <div className="numero">{aportes.confirmacionesRecibidas}</div>
            <div className="texto">confirmaciones de otras personas</div>
          </div>
        </div>
      )}
      <div className="panel" style={{ display: 'grid', gap: '1rem' }}>
        <h2 style={{ fontSize: 'var(--t-xl)' }}>Tus datos y tu cuenta</h2>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="boton boton-secundario" aria-expanded={datos !== null} onClick={() => void verDatos()}>
            <FileText aria-hidden="true" />
            {datos ? 'Ocultar mis datos personales' : 'Ver mis datos personales'}
          </button>
          {s.usuario.rol === 'comercio' && (
            <button type="button" className="boton boton-secundario" aria-expanded={verPlan} aria-controls="panel-plan" onClick={() => setVerPlan((v) => !v)}>
              <Store aria-hidden="true" />
              {verPlan ? 'Ocultar plan de comercio' : 'Plan de comercio'}
            </button>
          )}
          <button type="button" className="boton boton-secundario" onClick={() => void cerrar()}>
            <LogOut aria-hidden="true" />
            Cerrar sesión
          </button>
          <button type="button" className="boton boton-fantasma" onClick={() => setConfirmarBorrado(true)} style={{ color: 'var(--alerta)' }}>
            <Trash2 aria-hidden="true" />
            Eliminar mi cuenta
          </button>
        </div>
        {datos && (
          <dl className="datos-personales">
            <dt>Seudónimo</dt>
            <dd>{datos.seudonimo}</dd>
            <dt>Correo</dt>
            <dd>{datos.correo}</dd>
            <dt>Rol</dt>
            <dd>{ROLES[datos.rol] ?? datos.rol}</dd>
            <dt>Cuenta creada</dt>
            <dd>{fecha(datos.creadoEn)}</dd>
            <dt>Autorizaciones</dt>
            <dd>
              {datos.autorizaciones.length === 0 ? (
                'Ninguna'
              ) : (
                <ul>
                  {datos.autorizaciones.map((a) => (
                    <li key={`${a.finalidad}${a.otorgadoEn}`}>
                      <strong>{FINALIDADES[a.finalidad] ?? a.finalidad}</strong>
                      <br />
                      <span className="ayuda">
                        Política versión {a.versionPolitica}. Otorgada el {fecha(a.otorgadoEn)}
                        {a.revocadoEn ? `; revocada el ${fecha(a.revocadoEn)}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
            <dt>Ubicación guardada</dt>
            <dd>{datos.ubicacionAlmacenada}</dd>
          </dl>
        )}
        {datos && (
          <EditarDatos
            seudonimo={datos.seudonimo}
            correo={datos.correo}
            comunicaciones={datos.autorizaciones.some((a) => a.finalidad === 'comunicaciones' && !a.revocadoEn)}
            alCambiar={() => void api<DatosPersonales>('/me/datos').then(setDatos).catch(() => undefined)}
          />
        )}
      </div>
      {s.usuario.rol === 'comercio' && verPlan && (
        <div id="panel-plan">
          <PlanComercio />
        </div>
      )}
      <Confirmar
        abierto={confirmarBorrado}
        titulo="¿Eliminar tu cuenta?"
        textoConfirmar="Sí, eliminar mi cuenta"
        peligrosa
        alConfirmar={suprimir}
        cerrar={() => setConfirmarBorrado(false)}
      >
        <p>Se borrarán tu correo, tu seudónimo y tus autorizaciones. Los precios que registraste se conservan sin ningún vínculo contigo.</p>
        <p>
          <strong>Esta acción no se puede deshacer.</strong>
        </p>
      </Confirmar>
    </section>
  );
}
