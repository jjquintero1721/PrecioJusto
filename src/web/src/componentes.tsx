import type { PrecioComparado } from '@pj/contracts';
import { CircleCheck, CircleHelp, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

export const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

/** Marca: una etiqueta de precio con su perforación, inclinada como si colgara del estante. */
export function Logo({ titulo = true }: { titulo?: boolean }) {
  return (
    <a className="logo" href="#/" aria-label="PrecioJusto, inicio">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="#12372A" />
        <g transform="rotate(-18 20 20)">
          <path d="M11 13h17a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H11l-5-7z" fill="#F3C845" />
          <circle cx="11.5" cy="20" r="2" fill="#12372A" />
          <path d="M16 20.5l3 3 6-7" stroke="#12372A" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      {titulo && <span>PrecioJusto</span>}
    </a>
  );
}

/** Etiqueta amarilla de precio: el elemento visual que identifica a la plataforma. */
export function EtiquetaPrecio({ valor, porUnidad, apagada = false }: { valor: string; porUnidad?: ReactNode; apagada?: boolean }) {
  return (
    <span className={`etiqueta-precio${apagada ? ' apagada' : ''}`}>
      <span className="valor">{valor}</span>
      {porUnidad && <span className="por-unidad">{porUnidad}</span>}
    </span>
  );
}

const ESTADOS: Record<PrecioComparado['estado'], { texto: string; icono: ReactNode }> = {
  vigente: { texto: 'Vigente', icono: <CircleCheck aria-hidden="true" /> },
  advertencia: { texto: 'Con advertencia', icono: <TriangleAlert aria-hidden="true" /> },
  pendiente: { texto: 'Pendiente', icono: <CircleHelp aria-hidden="true" /> },
  no_vigente: { texto: 'No vigente', icono: <TriangleAlert aria-hidden="true" /> },
};

export function EstadoPrecio({ estado }: { estado: PrecioComparado['estado'] }) {
  const e = ESTADOS[estado];
  return (
    <span className={`estado estado-${estado}`}>
      {e.icono}
      {e.texto}
    </span>
  );
}

export function Aviso({ tipo, children }: { tipo: 'exito' | 'advertencia' | 'error' | 'info'; children: ReactNode }) {
  const icono = tipo === 'exito' ? <CircleCheck aria-hidden="true" /> : tipo === 'info' ? <CircleHelp aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />;
  return (
    <div className={`aviso ${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {icono}
      <p>{children}</p>
    </div>
  );
}

export function Esqueleto({ alto, ancho = '100%' }: { alto: number; ancho?: string }) {
  return <div className="esqueleto" style={{ height: alto, width: ancho }} aria-hidden="true" />;
}

export function EncabezadoVista({ titulo, id, children }: { titulo: string; id: string; children?: ReactNode }) {
  return (
    <header className="encabezado-vista">
      <h1 id={id}>{titulo}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}
