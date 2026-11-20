import type { EstadoPago, MetodoPago, MiSuscripcion, Pago as PagoSolicitud, PlanCatalogo } from '@pj/contracts';
import { Check, CircleCheck, CircleX, CreditCard, Info, Landmark, Loader, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, EncabezadoVista, pesos } from '../componentes';
import { ahorroAnual, tokenizarTarjeta, validarTarjeta, type DatosTarjeta } from '../pagos';
import { enlace } from '../rutas';
import { useSesion } from '../sesion';
import { AceptacionTerminos, DatosPrueba, FormularioTarjeta, TARJETA_VACIA, useConfiguracionPago } from './FormularioPago';
import { usePlanes, type Periodo } from './Planes';
import './pago.css';

type TipoPago = 'CARD' | 'NEQUI' | 'PSE';
/** Medios aceptados con un ícono genérico de su tipo (sin reproducir logotipos de marcas). */
const MEDIOS: Array<[string, ReactNode]> = [
  ['Visa', <CreditCard key="i" aria-hidden="true" />],
  ['Mastercard', <CreditCard key="i" aria-hidden="true" />],
  ['American Express', <CreditCard key="i" aria-hidden="true" />],
  ['Nequi', <Smartphone key="i" aria-hidden="true" />],
  ['PSE', <Landmark key="i" aria-hidden="true" />],
];
type PlanPago = 'comercio' | 'multisede';
const NUEVO = 'nuevo';
const ESPERA_MS = 2000;
const MAX_CONSULTAS = 45;

const METODOS: Array<[TipoPago, string, string, ReactNode]> = [
  ['CARD', 'Tarjeta', 'Crédito o débito', <CreditCard key="i" aria-hidden="true" />],
  ['NEQUI', 'Nequi', 'Desde tu celular', <Smartphone key="i" aria-hidden="true" />],
  ['PSE', 'PSE', 'Débito desde tu banco', <Landmark key="i" aria-hidden="true" />],
];

const PSE_VACIO = { tipoPersona: 0 as 0 | 1, tipoDocumento: 'CC' as 'CC' | 'NIT', documento: '', banco: '', nombre: '', telefono: '' };

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { dateStyle: 'long' });

/** Opción seleccionable en forma de tarjeta (plan, periodo o método). */
function Opcion({ nombre, valor, actual, cambiar, deshabilitada, children }: { nombre: string; valor: string; actual: string; cambiar: (v: string) => void; deshabilitada?: boolean; children: ReactNode }) {
  return (
    <label className={`opcion-pago${actual === valor ? ' elegida' : ''}${deshabilitada ? ' deshabilitada' : ''}`}>
      <input type="radio" name={nombre} value={valor} checked={actual === valor} disabled={deshabilitada} onChange={() => cambiar(valor)} />
      {children}
      {actual === valor && <Check className="marca-elegida" aria-hidden="true" />}
    </label>
  );
}

/** Checkout de planes (RF-C09, RF-C12, RF-C13; ADR-0031). */
export function Pago({ parametros }: { parametros: URLSearchParams }) {
  const s = useSesion();
  if (!s || s.usuario.rol !== 'comercio') {
    return (
      <section className="contenedor-estrecho" aria-labelledby="titulo-pago">
        <EncabezadoVista titulo="Completa tu suscripción" id="titulo-pago">
          Para contratar un plan necesitas iniciar sesión con una cuenta de comercio.
        </EncabezadoVista>
        <a className="boton boton-principal" href={enlace('cuenta')}>
          Ingresar
        </a>
      </section>
    );
  }
  const referencia = parametros.get('referencia');
  return referencia ? <ResultadoPago referencia={referencia} /> : <Checkout planInicial={(parametros.get('plan') as PlanPago | null) ?? 'comercio'} periodoInicial={(parametros.get('periodo') as Periodo | null) ?? 'mensual'} />;
}

function Checkout({ planInicial, periodoInicial }: { planInicial: PlanPago; periodoInicial: Periodo }) {
  const planes = usePlanes();
  const { config, error: errorConfig } = useConfiguracionPago();
  const [mia, setMia] = useState<MiSuscripcion | null>(null);
  const [metodos, setMetodos] = useState<MetodoPago[]>([]);
  const [plan, setPlan] = useState<PlanPago>(planInicial === 'multisede' ? 'multisede' : 'comercio');
  const [periodo, setPeriodo] = useState<Periodo>(periodoInicial === 'anual' ? 'anual' : 'mensual');
  const [tipo, setTipo] = useState<TipoPago>('CARD');
  const [eleccion, setEleccion] = useState<Record<'CARD' | 'NEQUI', string>>({ CARD: NUEVO, NEQUI: NUEVO });
  const [tarjeta, setTarjeta] = useState<DatosTarjeta>(TARJETA_VACIA);
  const [errores, setErrores] = useState<Partial<Record<keyof DatosTarjeta, string>>>({});
  const [guardar, setGuardar] = useState(true);
  const [telefono, setTelefono] = useState('');
  const [pse, setPse] = useState(PSE_VACIO);
  const [bancos, setBancos] = useState<Array<{ codigo: string; nombre: string }>>([]);
  const [aceptado, setAceptado] = useState(false);
  const [renovar, setRenovar] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    api<MiSuscripcion>('/suscripciones/mia')
      .then((m) => {
        setMia(m);
        if (m.planVigente !== 'esencial') setPlan(m.planVigente);
      })
      .catch(() => undefined);
    api<{ items: MetodoPago[] }>('/metodos-pago')
      .then((r) => {
        const activos = r.items.filter((x) => x.estado === 'activo');
        setMetodos(activos);
        const pred = activos.find((x) => x.predeterminado);
        if (pred) {
          setTipo(pred.tipo);
          setEleccion((e) => ({ ...e, [pred.tipo]: pred.id }));
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (tipo === 'PSE' && bancos.length === 0) {
      api<{ items: Array<{ codigo: string; nombre: string }> }>('/pagos/bancos-pse')
        .then((r) => setBancos(r.items))
        .catch(() => setMensaje('No se pudo cargar la lista de bancos. Inténtalo de nuevo.'));
    }
  }, [tipo, bancos.length]);

  if (errorConfig) return <Aviso tipo="error">{errorConfig}</Aviso>;
  if (!planes || !config || !mia) return <p className="ayuda">Cargando la pasarela de pagos…</p>;

  const elegido = planes.find((p) => p.plan === plan) as PlanCatalogo;
  const total = elegido.precio[periodo];
  const guardados = (t: 'CARD' | 'NEQUI') => metodos.filter((m) => m.tipo === t);
  const usaGuardado = tipo !== 'PSE' && eleccion[tipo] !== NUEVO;
  const puedeRenovar = (tipo === 'CARD' && (usaGuardado || guardar)) || (tipo === 'NEQUI' && usaGuardado);
  const vigente = mia.planVigente;

  const pagar = async (e: FormEvent) => {
    e.preventDefault();
    setMensaje('');
    if (!aceptado) return setMensaje('Debes aceptar los términos de la pasarela y la autorización de datos para continuar.');
    let pago: PagoSolicitud;
    if (tipo === 'CARD' && !usaGuardado) {
      const v = validarTarjeta(tarjeta);
      setErrores(v);
      if (Object.keys(v).length > 0) return;
    }
    if (tipo === 'NEQUI' && !usaGuardado && !/^3\d{9}$/.test(telefono)) return setMensaje('Escribe el número celular de 10 dígitos registrado en Nequi.');
    if (tipo === 'PSE' && (!pse.banco || pse.documento.length < 5 || pse.nombre.trim().length < 3 || !/^3\d{9}$/.test(pse.telefono))) return setMensaje('Completa los datos para PSE: banco, documento, nombre y celular.');

    setProcesando(true);
    try {
      if (tipo === 'PSE') pago = { tipo: 'PSE', ...pse };
      else if (usaGuardado) pago = { tipo: 'GUARDADO', metodoId: eleccion[tipo] };
      else if (tipo === 'NEQUI') pago = { tipo: 'NEQUI', telefono };
      else pago = { tipo: 'CARD', ...(await tokenizarTarjeta(config, tarjeta)), guardar };
      const r = await api<EstadoPago>('/suscripciones', {
        metodo: 'POST',
        cuerpo: { plan, periodo, pago, renovacionAutomatica: puedeRenovar && renovar, aceptacion: { tokenAceptacion: config.terminos.tokenAceptacion, tokenDatosPersonales: config.terminos.tokenDatosPersonales } },
      });
      if (r.estado === 'pendiente' && r.urlPagoAsincrono) location.assign(r.urlPagoAsincrono);
      else location.hash = enlace('pago', { referencia: r.referencia });
    } catch (err) {
      setMensaje(err instanceof ErrorApi ? (err.problema.detail ?? err.message) : (err as Error).message);
      setProcesando(false);
    }
  };

  return (
    <form className="checkout" onSubmit={(e) => void pagar(e)} aria-labelledby="titulo-pago" noValidate>
      <div className="checkout-principal">
        <EncabezadoVista titulo="Completa tu suscripción" id="titulo-pago">
          Elige el plan, cómo quieres pagarlo y el medio de pago.
        </EncabezadoVista>

        <section className="panel bloque-pago" aria-labelledby="titulo-plan">
          <h2 id="titulo-plan">Plan</h2>
          {vigente !== 'esencial' && <p className="ayuda">Tienes el plan {elegido.nombre} vigente: puedes pagar otro periodo. Para cambiar de plan, espera a que venza.</p>}
          <div className="opciones-pago dos">
            {planes
              .filter((p) => p.plan !== 'esencial')
              .map((p) => (
                <Opcion key={p.plan} nombre="plan" valor={p.plan} actual={plan} cambiar={(v) => setPlan(v as PlanPago)} deshabilitada={vigente !== 'esencial' && vigente !== p.plan}>
                  <span className="opcion-titulo">{p.nombre}</span>
                  <span className="opcion-detalle">
                    Hasta {p.establecimientos} establecimientos, {p.promocionesPorEstablecimiento} promociones activas
                  </span>
                </Opcion>
              ))}
          </div>
        </section>

        <section className="panel bloque-pago" aria-labelledby="titulo-periodo">
          <h2 id="titulo-periodo">Periodo de facturación</h2>
          <div className="opciones-pago dos">
            <Opcion nombre="periodo" valor="mensual" actual={periodo} cambiar={(v) => setPeriodo(v as Periodo)}>
              <span className="opcion-titulo">Mensual</span>
              <span className="opcion-precio cifra">
                {pesos.format(elegido.precio.mensual)}
                <small>/mes</small>
              </span>
            </Opcion>
            <Opcion nombre="periodo" valor="anual" actual={periodo} cambiar={(v) => setPeriodo(v as Periodo)}>
              <span className="opcion-titulo">Anual</span>
              <span className="opcion-precio cifra">
                {pesos.format(elegido.precio.anual)}
                <small>/año</small>
              </span>
              <span className="opcion-ahorro">Ahorras {pesos.format(ahorroAnual(elegido))}</span>
            </Opcion>
          </div>
        </section>

        <section className="panel bloque-pago" aria-labelledby="titulo-metodo">
          <h2 id="titulo-metodo">Método de pago</h2>
          <p className="ayuda">Con una tarjeta o un Nequi guardados puedes activar la renovación automática. PSE es un pago único.</p>
          <div className="opciones-pago tres" role="radiogroup" aria-labelledby="titulo-metodo">
            {METODOS.map(([valor, titulo, detalle, icono]) => (
              <Opcion key={valor} nombre="metodo" valor={valor} actual={tipo} cambiar={(v) => setTipo(v as TipoPago)}>
                <span className="opcion-icono">{icono}</span>
                <span className="opcion-titulo">{titulo}</span>
                <span className="opcion-detalle">{detalle}</span>
              </Opcion>
            ))}
          </div>

          {tipo !== 'PSE' && guardados(tipo).length > 0 && (
            <fieldset className="metodos-guardados">
              <legend>{tipo === 'CARD' ? 'Tus tarjetas' : 'Tus cuentas Nequi'}</legend>
              {guardados(tipo).map((m) => (
                <label key={m.id} className="casilla">
                  <input type="radio" name="guardado" checked={eleccion[tipo] === m.id} onChange={() => setEleccion((e) => ({ ...e, [tipo]: m.id }))} />
                  {m.etiqueta}
                  {m.predeterminado && <span className="chip-mini">Predeterminado</span>}
                </label>
              ))}
              <label className="casilla">
                <input type="radio" name="guardado" checked={eleccion[tipo] === NUEVO} onChange={() => setEleccion((e) => ({ ...e, [tipo]: NUEVO }))} />
                {tipo === 'CARD' ? 'Usar otra tarjeta' : 'Usar otro número'}
              </label>
            </fieldset>
          )}

          {tipo === 'CARD' && !usaGuardado && (
            <>
              <FormularioTarjeta datos={tarjeta} cambiar={setTarjeta} errores={errores} />
              <label className="casilla">
                <input type="checkbox" checked={guardar} onChange={(e) => setGuardar(e.target.checked)} />
                Guardar esta tarjeta para próximos pagos
              </label>
            </>
          )}

          {tipo === 'NEQUI' && !usaGuardado && (
            <div className="campo">
              <label htmlFor="nequi-telefono">Número celular registrado en Nequi</label>
              <input id="nequi-telefono" inputMode="numeric" autoComplete="tel-national" placeholder="3001234567" value={telefono} onChange={(e) => setTelefono(e.target.value.replace(/\D/g, '').slice(0, 10))} />
              <p className="ayuda">Recibirás una notificación en la aplicación Nequi para aprobar el pago. Para guardar un Nequi y renovar automáticamente, agrégalo desde tu cuenta.</p>
            </div>
          )}

          {tipo === 'PSE' && (
            <div className="formulario-pse">
              <div className="fila-campos">
                <div className="campo">
                  <label htmlFor="pse-persona">Tipo de persona</label>
                  <select id="pse-persona" value={pse.tipoPersona} onChange={(e) => setPse({ ...pse, tipoPersona: Number(e.target.value) as 0 | 1 })}>
                    <option value={0}>Natural</option>
                    <option value={1}>Jurídica</option>
                  </select>
                </div>
                <div className="campo">
                  <label htmlFor="pse-tipo-doc">Tipo de documento</label>
                  <select id="pse-tipo-doc" value={pse.tipoDocumento} onChange={(e) => setPse({ ...pse, tipoDocumento: e.target.value as 'CC' | 'NIT' })}>
                    <option value="CC">Cédula de ciudadanía</option>
                    <option value="NIT">NIT</option>
                  </select>
                </div>
              </div>
              <div className="campo">
                <label htmlFor="pse-documento">Número de documento</label>
                <input id="pse-documento" inputMode="numeric" value={pse.documento} onChange={(e) => setPse({ ...pse, documento: e.target.value.replace(/\D/g, '').slice(0, 15) })} />
              </div>
              <div className="campo">
                <label htmlFor="pse-banco">Banco</label>
                <select id="pse-banco" value={pse.banco} onChange={(e) => setPse({ ...pse, banco: e.target.value })}>
                  <option value="">Elige tu banco</option>
                  {bancos.map((b) => (
                    <option key={b.codigo} value={b.codigo}>
                      {b.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fila-campos">
                <div className="campo">
                  <label htmlFor="pse-nombre">Nombre del titular</label>
                  <input id="pse-nombre" autoComplete="name" value={pse.nombre} onChange={(e) => setPse({ ...pse, nombre: e.target.value })} />
                </div>
                <div className="campo">
                  <label htmlFor="pse-telefono">Celular</label>
                  <input id="pse-telefono" inputMode="numeric" autoComplete="tel-national" value={pse.telefono} onChange={(e) => setPse({ ...pse, telefono: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
                </div>
              </div>
              <p className="ayuda">
                <Info aria-hidden="true" className="icono-linea" />
                Te llevaremos a la página de tu banco para autorizar el débito y luego volverás aquí.
              </p>
            </div>
          )}
        </section>
      </div>

      <aside className="checkout-resumen panel" aria-labelledby="titulo-resumen">
        <h2 id="titulo-resumen">Resumen</h2>
        <div className="resumen-plan-pago">
          <div>
            <strong>{elegido.nombre}</strong>
            <span>{periodo === 'mensual' ? 'Mensual' : 'Anual'}</span>
          </div>
          <span className="chip-mini">{periodo === 'mensual' ? '1 mes' : '12 meses'}</span>
        </div>
        <ul className="beneficios">
          <li>
            <CircleCheck aria-hidden="true" />
            Hasta {elegido.establecimientos} establecimientos verificados
          </li>
          <li>
            <CircleCheck aria-hidden="true" />
            {elegido.promocionesPorEstablecimiento} promociones activas por establecimiento
          </li>
          <li>
            <CircleCheck aria-hidden="true" />
            Tu lugar en la comparación no cambia con el plan
          </li>
        </ul>
        <div className="total">
          <span>Total a pagar hoy</span>
          <strong className="cifra">{pesos.format(total)}</strong>
        </div>
        <p className="ayuda">Precio antes de IVA.</p>
        {puedeRenovar ? (
          <label className="casilla">
            <input type="checkbox" checked={renovar} onChange={(e) => setRenovar(e.target.checked)} />
            Renovar automáticamente cada {periodo === 'mensual' ? 'mes' : 'año'} con este método
          </label>
        ) : (
          <p className="ayuda">Pago por un {periodo === 'mensual' ? 'mes' : 'año'}; podrás renovarlo cuando quieras.</p>
        )}
        <AceptacionTerminos config={config} aceptado={aceptado} cambiar={setAceptado} />
        {mensaje && <Aviso tipo="error">{mensaje}</Aviso>}
        <button type="submit" className="boton boton-principal boton-ancho boton-pagar" disabled={procesando}>
          {procesando ? <Loader className="girando" aria-hidden="true" /> : <Lock aria-hidden="true" />}
          {procesando ? 'Procesando…' : `Pagar ${pesos.format(total)}`}
        </button>
        <p className="sello-pasarela">
          <ShieldCheck aria-hidden="true" />
          <span>
            {config.pasarela === 'wompi' ? (
              <>
                Pago procesado por <strong>Wompi</strong> en su entorno de pruebas. No se cobra dinero real.
              </>
            ) : (
              <>Pasarela de pruebas de PrecioJusto, compatible con Wompi y sus datos de prueba. Es un entorno de demostración: no se cobra dinero real.</>
            )}
          </span>
        </p>
        <div className="medios" aria-label="Medios de pago aceptados">
          <span className="ayuda">Medios de pago aceptados</span>
          <ul>
            {MEDIOS.map(([m, icono]) => (
              <li key={m}>
                {icono}
                {m}
              </li>
            ))}
          </ul>
        </div>
        <DatosPrueba />
      </aside>
    </form>
  );
}

/** Resultado del pago: consulta el estado hasta que la pasarela lo confirme. */
function ResultadoPago({ referencia }: { referencia: string }) {
  const [estado, setEstado] = useState<EstadoPago | null>(null);
  const [mia, setMia] = useState<MiSuscripcion | null>(null);
  const [agotado, setAgotado] = useState(false);
  const consultas = useRef(0);

  const consultar = useCallback(async () => {
    const r = await api<EstadoPago>(`/pagos/${encodeURIComponent(referencia)}`).catch(() => null);
    if (r) setEstado(r);
    if (r && r.estado !== 'pendiente') setMia(await api<MiSuscripcion>('/suscripciones/mia').catch(() => null));
    return r;
  }, [referencia]);

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout>;
    const ciclo = async () => {
      const r = await consultar();
      if (r?.estado === 'pendiente' && consultas.current++ < MAX_CONSULTAS) temporizador = setTimeout(() => void ciclo(), ESPERA_MS);
      else if (r?.estado === 'pendiente') setAgotado(true);
    };
    void ciclo();
    return () => clearTimeout(temporizador);
  }, [consultar]);

  let contenido: ReactNode;
  if (!estado || estado.estado === 'pendiente') {
    contenido = (
      <>
        <Loader className="girando icono-resultado" aria-hidden="true" />
        <h1 id="titulo-resultado">{agotado ? 'Tu pago sigue en confirmación' : 'Confirmando tu pago…'}</h1>
        <p>
          {agotado
            ? 'La pasarela aún no confirma el resultado. Lo verificaremos automáticamente y verás el estado en tu historial de pagos.'
            : 'Estamos esperando la confirmación de la pasarela de pagos. No cierres esta página.'}
        </p>
        {estado?.urlPagoAsincrono && (
          <a className="boton boton-principal" href={estado.urlPagoAsincrono}>
            Ir a mi banco para autorizar el pago
          </a>
        )}
      </>
    );
  } else if (estado.estado === 'aprobado') {
    contenido = (
      <>
        <CircleCheck className="icono-resultado aprobado" aria-hidden="true" />
        <h1 id="titulo-resultado">¡Pago aprobado!</h1>
        <p>{mia?.suscripcion?.vigenteHasta ? `Tu plan ${mia.planVigente === 'multisede' ? 'Multisede' : 'Comercio'} está activo hasta el ${fecha(mia.suscripcion.vigenteHasta)}.` : 'Tu plan está activo.'}</p>
        <a className="boton boton-principal" href={enlace('cuenta', { seccion: 'plan' })}>
          Ver mi plan
        </a>
      </>
    );
  } else {
    contenido = (
      <>
        <CircleX className="icono-resultado rechazado" aria-hidden="true" />
        <h1 id="titulo-resultado">El pago no se completó</h1>
        <p>La pasarela rechazó el pago o no se terminó. No se hizo ningún cobro; puedes intentarlo de nuevo con otro medio de pago.</p>
        <a className="boton boton-principal" href={enlace('pago')}>
          Intentar de nuevo
        </a>
      </>
    );
  }

  return (
    <section className="resultado-pago panel" aria-labelledby="titulo-resultado" aria-live="polite">
      {contenido}
      <p className="ayuda">Referencia {referencia}</p>
    </section>
  );
}
