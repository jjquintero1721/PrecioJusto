import { useEffect, useState } from 'react';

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

export function useRuta(): Ruta {
  const [ruta, setRuta] = useState(leer);
  useEffect(() => {
    const alCambiar = () => {
      visitas += 1;
      setRuta(leer());
      scrollTo({ top: 0 });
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
