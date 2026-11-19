import { useEffect, useState } from 'react';
import { api } from '../api';
import { Dialogo, pesos } from '../componentes';

interface Punto {
  observadoEn: string;
  valorCop: number;
  anomalo: boolean;
  origen: string;
}

const ORIGENES: Record<string, string> = { comunidad: 'Comunidad', oficial: 'Comercio', sintetico: 'Demostración', referencia: 'Referencia pública' };
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

/** Línea de tiempo del precio, con un texto alternativo que resume la tendencia (accesibilidad). */
function Grafica({ puntos }: { puntos: Punto[] }) {
  const ancho = 320;
  const alto = 120;
  const margen = 8;
  const valores = puntos.map((p) => p.valorCop);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const t0 = new Date(puntos[0]!.observadoEn).getTime();
  const t1 = new Date(puntos[puntos.length - 1]!.observadoEn).getTime();
  const x = (p: Punto) => margen + ((new Date(p.observadoEn).getTime() - t0) / Math.max(1, t1 - t0)) * (ancho - 2 * margen);
  const y = (v: number) => alto - margen - ((v - min) / Math.max(1, max - min)) * (alto - 2 * margen);
  const resumen = `Precio entre ${pesos.format(min)} y ${pesos.format(max)}; el último es ${pesos.format(valores[valores.length - 1]!)}.`;
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="grafica-historial" role="img" aria-label={resumen}>
      <polyline points={puntos.map((p) => `${x(p)},${y(p.valorCop)}`).join(' ')} fill="none" />
      {puntos.map((p) => (
        <circle key={p.observadoEn + p.valorCop} cx={x(p)} cy={y(p.valorCop)} r={3.5} className={p.anomalo ? 'anomalo' : ''} />
      ))}
    </svg>
  );
}

/**
 * RF-18: historial de precios de una presentación en un establecimiento. Muestra solo precios publicados,
 * con su origen, y nunca quién los reportó (privacidad por diseño).
 */
export function Historial({ abierto, cerrar, presentacion, establecimiento }: { abierto: boolean; cerrar: () => void; presentacion: { id: string; descripcion: string } | null; establecimiento: { id: string; nombre: string } | null }) {
  const [puntos, setPuntos] = useState<Punto[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!abierto || !presentacion || !establecimiento) return;
    setPuntos(null);
    setError(false);
    api<{ items: Punto[] }>(`/presentaciones/${presentacion.id}/historial?establecimiento=${establecimiento.id}`)
      .then((r) => setPuntos([...r.items].reverse()))
      .catch(() => setError(true));
  }, [abierto, presentacion, establecimiento]);

  return (
    <Dialogo abierto={abierto} titulo={`Historial en ${establecimiento?.nombre ?? ''}`} cerrar={cerrar}>
      <p className="ayuda">{presentacion?.descripcion}. Precios publicados de los últimos registros; no se muestra quién los reportó.</p>
      {error && <p>No se pudo cargar el historial. Revisa tu conexión.</p>}
      {puntos && puntos.length === 0 && <p>Todavía no hay precios publicados para mostrar.</p>}
      {puntos && puntos.length > 1 && <Grafica puntos={puntos} />}
      {puntos && puntos.length > 0 && (
        <table className="canasta-detalle">
          <caption className="oculto-visual">Historial de precios</caption>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Origen</th>
              <th scope="col">Precio</th>
            </tr>
          </thead>
          <tbody>
            {[...puntos].reverse().map((p) => (
              <tr key={p.observadoEn + p.valorCop}>
                <td>{fecha(p.observadoEn)}</td>
                <td>
                  {ORIGENES[p.origen] ?? p.origen}
                  {p.anomalo ? ' · inusual' : ''}
                </td>
                <td>{pesos.format(p.valorCop)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Dialogo>
  );
}
