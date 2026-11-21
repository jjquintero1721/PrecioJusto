import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/** Rutas por fragmento (#/comparar?q=arroz): funcionan sin configurar el servidor y sin conexión. */
export type Vista = 'inicio' | 'comparar' | 'canasta' | 'tiendas' | 'registrar' | 'cuenta' | 'moderacion' | 'pago' | 'comercio';
const VISTAS: Vista[] = ['inicio', 'comparar', 'canasta', 'tiendas', 'registrar', 'cuenta', 'moderacion', 'pago', 'comercio'];

export interface Ruta {
  vista: Vista;
  parametros: URLSearchParams;
  /** Cambia en cada navegación para reiniciar la vista aunque sea la misma. */
  visita: number;
}

let visitas = 0;

function leer(): Ruta {
  // Acepta también las rutas antiguas sin barra (#comparar).
  const [camino = '', consulta = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const vista = VISTAS.includes(camino as Vista) ? (camino as Vista) : 'inicio';
  return { vista, parametros: new URLSearchParams(consulta), visita: visitas };
}

/** Solo estas secciones entran con la transición cuando se llega desde la landing. */
const CON_TRANSICION: Vista[] = ['comparar', 'canasta', 'tiendas', 'comercio', 'cuenta'];

export function useRuta(): Ruta {
  const [ruta, setRuta] = useState(leer);
  const anterior = useRef(ruta.vista);
  useEffect(() => {
    const alCambiar = () => {
      visitas += 1;
      const nueva = leer();
      const desdeLanding = anterior.current === 'inicio' && CON_TRANSICION.includes(nueva.vista);
      anterior.current = nueva.vista;
      const aplicar = () => {
        flushSync(() => setRuta(nueva));
        scrollTo({ top: 0, behavior: 'instant' });
      };
      if (!desdeLanding || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        aplicar();
        return;
      }
      // La landing se aleja y la sección sube como una etiqueta que se despega (View Transitions).
      const raiz = document.documentElement;
      raiz.dataset['transicion'] = 'landing';
      const t = document.startViewTransition(aplicar);
      void t.finished.finally(() => delete raiz.dataset['transicion']);
    };
    addEventListener('hashchange', alCambiar);
    return () => removeEventListener('hashchange', alCambiar);
  }, []);
  return ruta;
}

export function enlace(vista: Vista, parametros?: Record<string, string>): string {
  const q = parametros ? `?${new URLSearchParams(parametros)}` : '';
  return vista === 'inicio' ? '#/' : `#/${vista}${q}`;
}

export function ir(vista: Vista, parametros?: Record<string, string>): void {
  location.hash = enlace(vista, parametros);
}
