import type { PlanCatalogo } from '@pj/contracts';
import { Check, Info } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../api';
import { EtiquetaPrecio, pesos } from '../componentes';
import { enlace } from '../rutas';
import './planes.css';

export type Periodo = 'mensual' | 'anual';

/** Lo que nunca depende del plan (ADR-0028, RN-C06). */
export const EN_TODOS = [
  'Aparecer en la comparación en las mismas condiciones',
  'Reclamar y verificar tu establecimiento',
  'Insignia «Comercio verificado»',
  'Publicar precios oficiales, uno a uno o con un archivo',
  'Pedir la revisión de un precio reportado sobre tu negocio',
  'Solicitar correcciones sin cuenta',
];

export function SelectorPeriodo({ periodo, cambiar }: { periodo: Periodo; cambiar: (p: Periodo) => void }) {
  return (
    <fieldset className="segmentado selector-periodo">
      <legend className="oculto-visual">Forma de pago</legend>
      {(['mensual', 'anual'] as const).map((p) => (
        <label key={p}>
          <input type="radio" name="periodo" value={p} checked={periodo === p} onChange={() => cambiar(p)} />
          {p === 'mensual' ? 'Mensual' : 'Anual (2 meses de ahorro)'}
        </label>
      ))}
    </fieldset>
  );
}

export function TarjetaPlan({ plan, periodo, accion }: { plan: PlanCatalogo; periodo: Periodo; accion?: ReactNode }) {
  const precio = plan.precio[periodo];
  return (
    <article className={`plan plan-${plan.plan}`} aria-labelledby={`plan-${plan.plan}`}>
      <h3 id={`plan-${plan.plan}`}>{plan.nombre}</h3>
      <EtiquetaPrecio valor={precio === 0 ? 'Gratis' : pesos.format(precio)} porUnidad={precio === 0 ? 'siempre' : periodo === 'mensual' ? 'al mes, antes de IVA' : 'al año, antes de IVA'} />
      <ul>
        <li>
          <Check aria-hidden="true" />
          {plan.establecimientos === 1 ? '1 establecimiento' : `Hasta ${plan.establecimientos} establecimientos`}
        </li>
        <li>
          <Check aria-hidden="true" />
          {plan.promocionesPorEstablecimiento} promociones activas por establecimiento
        </li>
        <li>
          <Check aria-hidden="true" />
          {plan.plan === 'esencial' ? 'Todas las funciones para participar' : 'Todo lo que incluye el plan Esencial'}
        </li>
      </ul>
      {accion}
    </article>
  );
}

export function usePlanes(): PlanCatalogo[] | null {
  const [planes, setPlanes] = useState<PlanCatalogo[] | null>(null);
  useEffect(() => {
    api<{ items: PlanCatalogo[] }>('/planes')
      .then((r) => setPlanes(r.items))
      .catch(() => setPlanes([]));
  }, []);
  return planes;
}

/** Sección de planes de la página de inicio (RF-C08). No se muestra si los planes están desactivados. */
export function SeccionPlanes() {
  const planes = usePlanes();
  const [periodo, setPeriodo] = useState<Periodo>('mensual');
  if (!planes || planes.length === 0) return null;

  return (
    <section className="seccion planes-seccion" aria-labelledby="titulo-planes" id="planes">
      <div className="contenedor">
        <h2 id="titulo-planes">Planes para comercios</h2>
        <p className="introduccion">Participar es gratis. Si administras varios locales o muchas promociones, un plan te da más espacio. Ningún plan cambia tu lugar en la comparación ni tu verificación.</p>
        <SelectorPeriodo periodo={periodo} cambiar={setPeriodo} />
        <div className="planes">
          {planes.map((p) => (
            <TarjetaPlan
              key={p.plan}
              plan={p}
              periodo={periodo}
              accion={
                p.plan === 'esencial' ? (
                  <a className="boton boton-secundario" href={enlace('cuenta', { tipo: 'comercio' })}>
                    Empezar gratis
                  </a>
                ) : (
                  <a className="boton boton-principal" href={enlace('pago', { plan: p.plan, periodo })}>
                    Elegir {p.nombre}
                  </a>
                )
              }
            />
          ))}
        </div>
        <div className="en-todos">
          <h3>En todos los planes, incluido el gratuito</h3>
          <ul>
            {EN_TODOS.map((t) => (
              <li key={t}>
                <Check aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="nota-planes">
          <Info aria-hidden="true" />
          <span>
            Los límites de cada plan se aplican a los establecimientos verificados y a las promociones activas. Si bajas de plan, nada se borra: lo que exceda queda en pausa. Los pagos se procesan en una pasarela de pruebas compatible con Wompi: no se cobra dinero real.
          </span>
        </p>
      </div>
    </section>
  );
}
