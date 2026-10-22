import { CircleCheck, FileText, LogOut, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../api';
import { pendientes } from '../cola';
import { Aviso } from '../componentes';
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
        cuerpo: { correo, contrasena, seudonimo, autorizaciones: { tratamientoDatos: autoriza, comunicaciones, versionPolitica: VERSION_POLITICA } },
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
          {modo === 'ingresar' ? 'Ingresar' : 'Crear cuenta de reportante'}
        </h1>
        <p>Con una cuenta puedes registrar precios y confirmar los que ven otras personas. Para consultar no la necesitas.</p>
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
              <div className="campo">
                <label htmlFor="seudonimo">Seudónimo (es lo único que otros pueden ver)</label>
                <input id="seudonimo" autoComplete="nickname" required value={seudonimo} onChange={(e) => setSeudonimo(e.target.value)} />
              </div>
              <label className="casilla">
                <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} />
                Autorizo el tratamiento de mis datos según la política de tratamiento de datos (Ley 1581 de 2012). No guardamos tu ubicación.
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

function MiCuenta({ s }: { s: DatosSesion }) {
  const [aportes, setAportes] = useState<Aportes | null>(null);
  const [enCola, setEnCola] = useState(0);
  const [datos, setDatos] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (s.usuario.rol === 'reportante') api<Aportes>('/me/aportes').then(setAportes).catch(() => undefined);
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
          <button type="button" className="boton boton-secundario" onClick={() => void api<Record<string, unknown>>('/me/datos').then(setDatos)}>
            <FileText aria-hidden="true" />
            Ver mis datos personales
          </button>
          <button type="button" className="boton boton-secundario" onClick={() => void cerrar()}>
            <LogOut aria-hidden="true" />
            Cerrar sesión
          </button>
          <button type="button" className="boton boton-fantasma" onClick={() => void suprimir()} style={{ color: 'var(--alerta)' }}>
            <Trash2 aria-hidden="true" />
            Eliminar mi cuenta
          </button>
        </div>
        {datos && (
          <dl className="datos-personales">
            {Object.entries(datos).map(([k, v]) => (
              <div key={k} style={{ display: 'contents' }}>
                <dt>{k}</dt>
                <dd>{typeof v === 'string' ? v : JSON.stringify(v)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
