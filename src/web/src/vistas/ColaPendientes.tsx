import { CircleAlert, CloudUpload, Hourglass } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EVENTO_COLA, olvidarRechazados, pendientes, rechazados, sincronizar, type Pendiente, type Rechazado } from '../cola';

const hora = (iso: string) => new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * Estado visible de cada precio registrado sin conexión (RF-05, EC-10): pendientes de enviar y rechazados
 * por el servidor con su motivo. La cola se envía sola al volver la señal mientras la app está abierta.
 */
export function ColaPendientes() {
  const [enCola, setEnCola] = useState<Pendiente[]>([]);
  const [fallidos, setFallidos] = useState<Rechazado[]>([]);
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const leer = () => {
      void pendientes()
        .then(setEnCola)
        .catch(() => setEnCola([]));
      setFallidos(rechazados());
      setEnLinea(navigator.onLine);
    };
    leer();
    for (const evento of [EVENTO_COLA, 'online', 'offline']) addEventListener(evento, leer);
    return () => {
      for (const evento of [EVENTO_COLA, 'online', 'offline']) removeEventListener(evento, leer);
    };
  }, []);

  if (enCola.length === 0 && fallidos.length === 0) return null;

  const enviarAhora = async () => {
    setEnviando(true);
    await sincronizar().catch(() => undefined);
    setEnviando(false);
  };

  return (
    <section className="panel cola-pendientes" aria-labelledby="titulo-cola">
      <h2 id="titulo-cola">
        <CloudUpload aria-hidden="true" /> Precios por enviar
      </h2>
      {enCola.length > 0 && (
        <>
          <p className="ayuda">
            {enLinea
              ? 'Hay señal: se están enviando. Si alguno sigue aquí, pulsa «Enviar ahora».'
              : 'Sin señal. Se enviarán solos cuando vuelva la conexión, con la app abierta.'}
          </p>
          <ul>
            {enCola.map((p) => (
              <li key={p.clave}>
                <Hourglass aria-hidden="true" />
                <span>
                  <strong>{p.descripcion}</strong>
                  <span className="ayuda"> · pendiente desde {hora(p.encoladoEn)}</span>
                </span>
              </li>
            ))}
          </ul>
          {enLinea && (
            <button type="button" className="boton boton-secundario" onClick={() => void enviarAhora()} disabled={enviando}>
              {enviando ? 'Enviando…' : 'Enviar ahora'}
            </button>
          )}
        </>
      )}
      {fallidos.length > 0 && (
        <>
          <h3>No se pudieron publicar</h3>
          <ul>
            {fallidos.map((r) => (
              <li key={`${r.rechazadoEn}${r.descripcion}`} className="rechazado">
                <CircleAlert aria-hidden="true" />
                <span>
                  <strong>{r.descripcion}</strong>
                  <span className="ayuda"> · {r.motivo}</span>
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className="boton boton-fantasma" onClick={olvidarRechazados}>
            Entendido, ocultar
          </button>
        </>
      )}
    </section>
  );
}
