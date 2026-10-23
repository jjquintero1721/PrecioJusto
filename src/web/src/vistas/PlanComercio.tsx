import type { MiSuscripcion, PagoIniciado } from '@pj/contracts';
import { CreditCard } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, Confirmar, pesos } from '../componentes';
import { SelectorPeriodo, TarjetaPlan, usePlanes, type Periodo } from './Planes';
import './planes.css';

const ESTADO_PAGO: Record<MiSuscripcion['pagos'][number]['estado'], string> = {
  pendiente: 'Pendiente',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  abandonado: 'Sin completar',
};
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { dateStyle: 'long' });
const NOMBRES: Record<MiSuscripcion['planVigente'], string> = { esencial: 'Esencial', comercio: 'Comercio', multisede: 'Multisede' };

/** Referencia del pago con que la pasarela devolvió al comercio (#/cuenta?pago=…). */
function pagoDevuelto(): string | null {
  return new URLSearchParams(location.hash.split('?')[1] ?? '').get('pago');
}

/** RF-C09 y RF-C10: plan vigente, contratación con la pasarela y cancelación de la renovación. */
export function PlanComercio() {
  const planes = usePlanes();
  const [datos, setDatos] = useState<MiSuscripcion | null>(null);
  const [periodo, setPeriodo] = useState<Periodo>('mensual');
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error' | 'info'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmarCancelacion, setConfirmarCancelacion] = useState(false);

  const cargar = useCallback(async () => {
    const r = await api<MiSuscripcion>('/suscripciones/mia');
    setDatos(r);
    return r;
  }, []);

  useEffect(() => {
    const referencia = pagoDevuelto();
    let intentos = 0;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    // Al volver de la pasarela, el evento puede tardar unos segundos: se consulta de nuevo hasta saber el resultado.
    const revisar = async () => {
      const r = await cargar().catch(() => null);
      const pago = referencia ? r?.pagos.find((p) => p.referencia === referencia) : undefined;
      if (!pago) return;
      if (pago.estado === 'aprobado') setMensaje({ tipo: 'exito', texto: `Pago aprobado. Tu plan ${NOMBRES[r!.planVigente]} está activo hasta el ${fecha(r!.suscripcion!.vigenteHasta!)}.` });
      else if (pago.estado === 'rechazado') setMensaje({ tipo: 'error', texto: 'La pasarela rechazó el pago. No se hizo ningún cobro; puedes intentarlo de nuevo.' });
      else if (intentos++ < 5) {
        setMensaje({ tipo: 'info', texto: 'Estamos confirmando tu pago con la pasarela…' });
        temporizador = setTimeout(() => void revisar(), 2000);
      } else setMensaje({ tipo: 'info', texto: 'Tu pago sigue en confirmación. Lo verificaremos automáticamente en los próximos minutos.' });
    };
    void revisar();
    return () => clearTimeout(temporizador);
  }, [cargar]);

  const contratar = async (plan: 'comercio' | 'multisede') => {
    setOcupado(true);
    setMensaje(null);
    try {
      const r = await api<PagoIniciado>('/suscripciones', { metodo: 'POST', cuerpo: { plan, periodo } });
      location.assign(r.urlPago);
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? (e.problema.detail ?? e.message) : 'No se pudo iniciar el pago.' });
      setOcupado(false);
    }
  };

  const cancelar = async () => {
    try {
      await api('/suscripciones/cancelacion', { metodo: 'POST' });
      setConfirmarCancelacion(false);
      setMensaje({ tipo: 'exito', texto: 'Cancelaste la renovación. Conservas los beneficios de tu plan hasta la fecha de fin.' });
      await cargar();
    } catch (e) {
      setConfirmarCancelacion(false);
      setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo cancelar.' });
    }
  };

  if (!datos || !planes) return null;
  const s = datos.suscripcion;
  const vigente = datos.planVigente;
  const pagables = planes.filter((p) => p.plan !== 'esencial' && (vigente === 'esencial' || p.plan === vigente));

  return (
    <section className="panel mi-plan" aria-labelledby="titulo-mi-plan">
      <h2 id="titulo-mi-plan" style={{ fontSize: 'var(--t-xl)' }}>
        Plan de tu comercio
      </h2>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <div className="resumen-plan">
        <strong>{NOMBRES[vigente]}</strong>
        <span className="ayuda">
          {datos.limites.establecimientos === 1 ? '1 establecimiento' : `Hasta ${datos.limites.establecimientos} establecimientos`}, {datos.limites.promocionesPorEstablecimiento} promociones activas por
          establecimiento
        </span>
        {s && vigente !== 'esencial' && s.vigenteHasta && (
          <span className="nivel">
            {s.estado === 'cancelada' ? 'Termina' : 'Vigente hasta'} el {fecha(s.vigenteHasta)}
          </span>
        )}
      </div>

      <h3 style={{ fontSize: 'var(--t-l)' }}>{vigente === 'esencial' ? 'Amplía tu plan' : 'Renueva tu plan'}</h3>
      <SelectorPeriodo periodo={periodo} cambiar={setPeriodo} />
      <div className="planes">
        {pagables.map((p) => (
          <TarjetaPlan
            key={p.plan}
            plan={p}
            periodo={periodo}
            accion={
              <button type="button" className="boton boton-principal" disabled={ocupado} onClick={() => void contratar(p.plan as 'comercio' | 'multisede')}>
                <CreditCard aria-hidden="true" />
                {vigente === p.plan ? 'Pagar otro periodo' : `Pagar plan ${p.nombre}`}
              </button>
            }
          />
        ))}
      </div>
      <p className="ayuda">
        {datos.pasarela === 'simulada'
          ? 'Pasarela simulada: el pago es una demostración y no se cobra dinero real.'
          : 'Pasarela Wompi en entorno de pruebas: usa los datos de prueba (tarjeta 4242 4242 4242 4242); no se cobra dinero real.'}{' '}
        Ningún plan cambia tu lugar en la comparación ni tu verificación.
      </p>

      {s?.estado === 'activa' && (
        <div>
          <button type="button" className="boton boton-fantasma" onClick={() => setConfirmarCancelacion(true)}>
            Cancelar la renovación
          </button>
        </div>
      )}

      {datos.pagos.length > 0 && (
        <div className="envoltura-tabla">
          <table className="tabla-pagos">
            <caption className="oculto-visual">Historial de pagos</caption>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Referencia</th>
                <th scope="col">Monto</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {datos.pagos.map((p) => (
                <tr key={p.referencia}>
                  <td>{new Date(p.creadoEn).toLocaleDateString('es-CO', { dateStyle: 'medium' })}</td>
                  <td>{p.referencia.slice(0, 12)}…</td>
                  <td className="cifra">{pesos.format(p.montoCentavos / 100)}</td>
                  <td>{ESTADO_PAGO[p.estado]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Confirmar
        abierto={confirmarCancelacion}
        titulo="¿Cancelar la renovación?"
        textoConfirmar="Sí, cancelar"
        peligrosa
        alConfirmar={cancelar}
        cerrar={() => setConfirmarCancelacion(false)}
      >
        <p>Tu plan sigue activo hasta la fecha de fin. Después, la cuenta vuelve al plan Esencial sin perder tus datos.</p>
      </Confirmar>
    </section>
  );
}
