import { useCallback, useEffect, useState } from 'react';
import { api, ErrorApi } from '../api';

interface Caso {
  id: string;
  tipo: string;
  objeto_tipo: string;
  motivo: string;
  prioridad: number;
  creado_en: string;
  valor_cop: number | null;
  valor_publicado: number | null;
  desviacion: number | null;
  confirmaciones: number | null;
  antiguedad_cuenta_dias: number | null;
}

const ACCIONES: Array<[string, string]> = [
  ['ocultar', 'Ocultar precio'],
  ['restaurar', 'Restaurar / aceptar valor'],
  ['suspender_cuenta', 'Suspender cuenta'],
  ['descartar', 'Cerrar sin cambios'],
];

/** RF-14: cola priorizada con el contexto necesario para decidir rápido (entrevista M-01). */
export function Moderacion() {
  const [casos, setCasos] = useState<Caso[]>([]);
  const [mensaje, setMensaje] = useState('');

  const cargar = useCallback(() => {
    api<{ items: Caso[] }>('/moderacion/casos')
      .then((r) => setCasos(r.items))
      .catch(() => setMensaje('No se pudo cargar la cola.'));
  }, []);
  useEffect(cargar, [cargar]);

  const decidir = async (c: Caso, accion: string) => {
    try {
      await api(`/moderacion/casos/${c.id}/decision`, { metodo: 'POST', cuerpo: { accion } });
      setMensaje(`Caso resuelto: ${accion}.`);
      cargar();
    } catch (e) {
      setMensaje(e instanceof ErrorApi ? e.message : 'No se pudo aplicar la decisión.');
    }
  };

  return (
    <section aria-labelledby="titulo-mod">
      <h2 id="titulo-mod">Cola de moderación ({casos.length})</h2>
      <p role="status" className={mensaje ? 'aviso' : 'oculto-visual'}>
        {mensaje}
      </p>
      <ol className="lista">
        {casos.map((c) => (
          <li key={c.id}>
            <div className="fila">
              <strong>
                Prioridad {c.prioridad} · {c.tipo.replace('_', ' ')}
              </strong>
              <span className="unidad">{new Date(c.creado_en).toLocaleString('es-CO')}</span>
            </div>
            <p>{c.motivo}</p>
            {c.valor_cop !== null && (
              <p className="ayuda">
                Valor reportado: ${c.valor_cop} · publicado: {c.valor_publicado ?? '—'} · desviación robusta: {c.desviacion?.toFixed(1) ?? '—'} · confirmaciones: {c.confirmaciones ?? 0} · antigüedad de la cuenta:{' '}
                {c.antiguedad_cuenta_dias ?? '—'} días
              </p>
            )}
            <div className="grupo-botones">
              {ACCIONES.filter(([a]) => c.objeto_tipo === 'reporte' || a === 'descartar').map(([a, texto]) => (
                <button key={a} className="secundario" onClick={() => void decidir(c, a)}>
                  {texto}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
