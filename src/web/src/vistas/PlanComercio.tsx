import type { MetodoPago, MiSuscripcion, PagoHistorial } from '@pj/contracts';
import { CreditCard, Plus, Smartphone, Star, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, Confirmar, Dialogo, Paginacion, pesos } from '../componentes';
import { NOMBRE_METODO, tokenizarTarjeta, validarTarjeta, type DatosTarjeta } from '../pagos';
import { enlace } from '../rutas';
import { AceptacionTerminos, DatosPrueba, FormularioTarjeta, TARJETA_VACIA, useConfiguracionPago } from './FormularioPago';
import './pago.css';
import './planes.css';

const NOMBRES: Record<MiSuscripcion['planVigente'], string> = { esencial: 'Esencial', comercio: 'Comercio', multisede: 'Multisede' };
const ESTADO_PAGO: Record<PagoHistorial['estado'], string> = { pendiente: 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado', abandonado: 'Sin completar' };
const POR_PAGINA = 5;
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { dateStyle: 'long' });
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { dateStyle: 'medium' });

type Mensaje = { tipo: 'exito' | 'error' | 'info'; texto: string } | null;
const textoError = (e: unknown, defecto: string) => (e instanceof ErrorApi ? (e.problema.detail ?? e.message) : e instanceof Error ? e.message : defecto);

/** RF-C10, RF-C12 y RF-C13: plan, métodos de pago guardados, renovación automática e historial. */
export function PlanComercio() {
  const [mia, setMia] = useState<MiSuscripcion | null>(null);
  const [metodos, setMetodos] = useState<MetodoPago[]>([]);
  const [historial, setHistorial] = useState<{ items: PagoHistorial[]; total: number }>({ items: [], total: 0 });
  const [pagina, setPagina] = useState(1);
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const [agregar, setAgregar] = useState(false);
  const [eliminar, setEliminar] = useState<MetodoPago | null>(null);
  const [cancelar, setCancelar] = useState(false);

  const cargar = useCallback(async () => {
    const [m, l] = await Promise.all([api<MiSuscripcion>('/suscripciones/mia'), api<{ items: MetodoPago[] }>('/metodos-pago')]);
    setMia(m);
    setMetodos(l.items);
  }, []);

  const cargarHistorial = useCallback(async (p: number) => {
    setHistorial(await api<{ items: PagoHistorial[]; total: number }>(`/pagos?pagina=${p}&tamano=${POR_PAGINA}`));
  }, []);

  useEffect(() => {
    void cargar().catch(() => setMensaje({ tipo: 'error', texto: 'No se pudo cargar tu plan.' }));
  }, [cargar]);
  useEffect(() => {
    void cargarHistorial(pagina).catch(() => undefined);
  }, [cargarHistorial, pagina]);

  const accion = async (fn: () => Promise<unknown>, exito: string) => {
    try {
      await fn();
      setMensaje({ tipo: 'exito', texto: exito });
      await cargar();
    } catch (e) {
      setMensaje({ tipo: 'error', texto: textoError(e, 'No se pudo completar la acción.') });
    }
  };

  if (!mia) return null;
  const s = mia.suscripcion;
  const vigente = mia.planVigente;
  const activos = metodos.filter((m) => m.estado === 'activo');
  const metodoRenovacion = metodos.find((m) => m.id === s?.metodoPagoId);
  const paginas = Math.max(1, Math.ceil(historial.total / POR_PAGINA));

  return (
    <section className="panel mi-plan" aria-labelledby="titulo-mi-plan">
      <h2 id="titulo-mi-plan" style={{ fontSize: 'var(--t-xl)' }}>
        Plan de tu comercio
      </h2>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      <div className="resumen-plan">
        <strong>{NOMBRES[vigente]}</strong>
        <span className="ayuda">
          {mia.limites.establecimientos === 1 ? '1 establecimiento' : `Hasta ${mia.limites.establecimientos} establecimientos`}, {mia.limites.promocionesPorEstablecimiento} promociones activas por establecimiento
        </span>
        {s && vigente !== 'esencial' && s.vigenteHasta && (
          <span className="nivel">
            {s.estado === 'cancelada' ? 'Termina' : s.renovacionAutomatica ? 'Se renueva' : 'Vigente hasta'} el {fecha(s.vigenteHasta)}
          </span>
        )}
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <a className="boton boton-principal" href={enlace('pago', vigente === 'esencial' ? {} : { plan: vigente })}>
          {vigente === 'esencial' ? 'Ampliar mi plan' : 'Pagar otro periodo'}
        </a>
        {s?.estado === 'activa' && (
          <button type="button" className="boton boton-fantasma" onClick={() => setCancelar(true)}>
            Cancelar la renovación
          </button>
        )}
      </div>

      {s?.estado === 'activa' && (
        <div className="subseccion">
          <h3>Renovación automática</h3>
          <label className="interruptor">
            <input
              type="checkbox"
              role="switch"
              checked={s.renovacionAutomatica}
              disabled={activos.length === 0}
              onChange={(e) =>
                void accion(
                  () => api('/suscripciones/renovacion', { metodo: 'POST', cuerpo: { automatica: e.target.checked, metodoId: metodoRenovacion?.id ?? activos.find((m) => m.predeterminado)?.id } }),
                  e.target.checked ? 'Activaste la renovación automática.' : 'Desactivaste la renovación automática.',
                )
              }
            />
            {s.renovacionAutomatica ? `Activa con ${metodoRenovacion?.etiqueta ?? 'tu método predeterminado'}` : 'Desactivada: tendrás que pagar cada periodo'}
          </label>
          {s.renovacionAutomatica && activos.length > 1 && (
            <div className="campo" style={{ maxWidth: 420 }}>
              <label htmlFor="metodo-renovacion">Cobrar la renovación a</label>
              <select
                id="metodo-renovacion"
                value={s.metodoPagoId ?? ''}
                onChange={(e) => void accion(() => api('/suscripciones/renovacion', { metodo: 'POST', cuerpo: { automatica: true, metodoId: e.target.value } }), 'Cambiaste el método de la renovación.')}
              >
                {activos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.etiqueta}
                  </option>
                ))}
              </select>
            </div>
          )}
          {activos.length === 0 && <p className="ayuda">Guarda una tarjeta o un Nequi para activar la renovación automática.</p>}
        </div>
      )}

      <div className="subseccion">
        <div className="cabecera-subseccion">
          <h3>Métodos de pago</h3>
          <button type="button" className="boton boton-secundario" onClick={() => setAgregar(true)}>
            <Plus aria-hidden="true" />
            Agregar método
          </button>
        </div>
        {metodos.length === 0 ? (
          <p className="ayuda">No tienes métodos guardados. Puedes guardar una tarjeta al pagar o agregarla aquí.</p>
        ) : (
          <ul className="lista-metodos">
            {metodos.map((m) => (
              <li key={m.id}>
                <span className="descripcion">
                  {m.tipo === 'CARD' ? <CreditCard aria-hidden="true" /> : <Smartphone aria-hidden="true" />}
                  {m.etiqueta}
                  {m.predeterminado && <span className="chip-mini">Predeterminado</span>}
                  {m.estado === 'pendiente' && <span className="chip-mini pendiente">Pendiente de aprobar en Nequi</span>}
                </span>
                <span className="acciones-metodo">
                  {!m.predeterminado && m.estado === 'activo' && (
                    <button type="button" className="boton boton-fantasma" onClick={() => void accion(() => api(`/metodos-pago/${m.id}/predeterminado`, { metodo: 'POST' }), 'Cambiaste tu método predeterminado.')}>
                      <Star aria-hidden="true" />
                      Usar como predeterminado
                    </button>
                  )}
                  <button type="button" className="boton boton-fantasma" style={{ color: 'var(--alerta)' }} onClick={() => setEliminar(m)} aria-label={`Eliminar ${m.etiqueta}`}>
                    <Trash2 aria-hidden="true" />
                    Eliminar
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="ayuda">Por seguridad, los datos de una tarjeta no se editan: para actualizarla, agrega la nueva y elimina la anterior.</p>
      </div>

      <div className="subseccion">
        <h3>Historial de pagos</h3>
        {historial.total === 0 ? (
          <p className="ayuda">Aún no tienes pagos.</p>
        ) : (
          <>
            {/* Desplazable con el teclado en pantallas angostas. */}
            <div className="envoltura-tabla" tabIndex={0} role="region" aria-label="Historial de pagos (se desplaza horizontalmente)">
              <table className="tabla-pagos">
                <caption className="oculto-visual">Historial de pagos</caption>
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Plan</th>
                    <th scope="col">Medio</th>
                    <th scope="col">Monto</th>
                    <th scope="col">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {historial.items.map((p) => (
                    <tr key={p.referencia}>
                      <td>{fechaCorta(p.creadoEn)}</td>
                      <td>
                        {NOMBRES[p.plan]} {p.periodo}
                      </td>
                      <td>
                        {NOMBRE_METODO[p.metodo ?? ''] ?? '—'}
                        {p.automatico && ' (automático)'}
                      </td>
                      <td className="cifra">{pesos.format(p.montoCentavos / 100)}</td>
                      <td>{ESTADO_PAGO[p.estado]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacion pagina={pagina} paginas={paginas} desde={(pagina - 1) * POR_PAGINA} visibles={historial.items.length} total={historial.total} nombre="los pagos" alCambiar={setPagina} />
          </>
        )}
      </div>

      <AgregarMetodo
        abierto={agregar}
        cerrar={() => setAgregar(false)}
        alGuardar={(texto) => {
          setAgregar(false);
          setMensaje({ tipo: 'exito', texto });
          void cargar();
        }}
      />
      <Confirmar
        abierto={eliminar !== null}
        titulo="¿Eliminar este método de pago?"
        textoConfirmar="Sí, eliminar"
        peligrosa
        alConfirmar={async () => {
          const m = eliminar!;
          setEliminar(null);
          await accion(() => api(`/metodos-pago/${m.id}`, { metodo: 'DELETE' }), `Eliminaste ${m.etiqueta}.`);
        }}
        cerrar={() => setEliminar(null)}
      >
        <p>{eliminar?.etiqueta}</p>
        {eliminar?.id === s?.metodoPagoId && s?.renovacionAutomatica && <p>Es el método de tu renovación automática: la renovación se desactivará.</p>}
      </Confirmar>
      <Confirmar
        abierto={cancelar}
        titulo="¿Cancelar la renovación?"
        textoConfirmar="Sí, cancelar"
        peligrosa
        alConfirmar={async () => {
          setCancelar(false);
          await accion(() => api('/suscripciones/cancelacion', { metodo: 'POST' }), 'Cancelaste la renovación. Conservas los beneficios hasta la fecha de fin.');
        }}
        cerrar={() => setCancelar(false)}
      >
        <p>Tu plan sigue activo hasta la fecha de fin. Después, la cuenta vuelve al plan Esencial sin perder tus datos.</p>
      </Confirmar>
    </section>
  );
}

/** Ventana para guardar una tarjeta (tokenizada en la pasarela) o una cuenta Nequi. */
function AgregarMetodo({ abierto, cerrar, alGuardar }: { abierto: boolean; cerrar: () => void; alGuardar: (texto: string) => void }) {
  const { config, error: errorConfig } = useConfiguracionPago();
  const [tipo, setTipo] = useState<'CARD' | 'NEQUI'>('CARD');
  const [tarjeta, setTarjeta] = useState<DatosTarjeta>(TARJETA_VACIA);
  const [errores, setErrores] = useState<Partial<Record<keyof DatosTarjeta, string>>>({});
  const [telefono, setTelefono] = useState('');
  const [aceptado, setAceptado] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const guardar = async () => {
    if (!config) return;
    setError('');
    if (!aceptado) return setError('Debes aceptar los términos de la pasarela y la autorización de datos.');
    if (tipo === 'CARD') {
      const v = validarTarjeta(tarjeta);
      setErrores(v);
      if (Object.keys(v).length > 0) return;
    } else if (!/^3\d{9}$/.test(telefono)) return setError('Escribe el número celular de 10 dígitos registrado en Nequi.');
    setOcupado(true);
    try {
      const aceptacion = { tokenAceptacion: config.terminos.tokenAceptacion, tokenDatosPersonales: config.terminos.tokenDatosPersonales };
      const cuerpo = tipo === 'CARD' ? { tipo, ...(await tokenizarTarjeta(config, tarjeta)), aceptacion } : { tipo, telefono, aceptacion };
      const m = await api<MetodoPago>('/metodos-pago', { metodo: 'POST', cuerpo });
      setTarjeta(TARJETA_VACIA);
      setTelefono('');
      setAceptado(false);
      alGuardar(m.estado === 'pendiente' ? `Guardamos ${m.etiqueta}. Aprueba la inscripción en tu aplicación Nequi para activarlo.` : `Guardaste ${m.etiqueta}.`);
    } catch (e) {
      setError(textoError(e, 'No se pudo guardar el método de pago.'));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Dialogo abierto={abierto} titulo="Agregar método de pago" cerrar={cerrar}>
      {errorConfig && <Aviso tipo="error">{errorConfig}</Aviso>}
      <div className="pestanas-metodo" role="group" aria-label="Tipo de método">
        <button type="button" aria-pressed={tipo === 'CARD'} onClick={() => setTipo('CARD')}>
          Tarjeta
        </button>
        <button type="button" aria-pressed={tipo === 'NEQUI'} onClick={() => setTipo('NEQUI')}>
          Nequi
        </button>
      </div>
      {tipo === 'CARD' ? (
        <FormularioTarjeta datos={tarjeta} cambiar={setTarjeta} errores={errores} />
      ) : (
        <div className="campo">
          <label htmlFor="nuevo-nequi">Número celular registrado en Nequi</label>
          <input id="nuevo-nequi" inputMode="numeric" autoComplete="tel-national" value={telefono} onChange={(e) => setTelefono(e.target.value.replace(/\D/g, '').slice(0, 10))} />
          <p className="ayuda">Nequi te pedirá aprobar la inscripción en su aplicación.</p>
        </div>
      )}
      {config && <AceptacionTerminos config={config} aceptado={aceptado} cambiar={setAceptado} />}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <DatosPrueba />
      <div className="dialogo-acciones">
        <button type="button" className="boton boton-secundario" onClick={cerrar}>
          Cancelar
        </button>
        <button type="button" className="boton boton-principal" disabled={ocupado || !config} onClick={() => void guardar()}>
          {ocupado ? 'Guardando…' : 'Guardar método'}
        </button>
      </div>
    </Dialogo>
  );
}
