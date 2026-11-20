import type { PrecioComparado } from '@pj/contracts';
import { ChevronLeft, ChevronRight, CircleCheck, CircleHelp, TriangleAlert, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';

/** Documentos legales publicados con la PWA (Ley 1581 de 2012 y Ley 527 de 1999). */
export const DOCUMENTOS_LEGALES = {
  terminos: '/legal/terminos-condiciones.pdf',
  privacidad: '/legal/politica-tratamiento-datos.pdf',
} as const;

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

/** Divide una lista en páginas; vuelve a la primera cuando cambia la `clave` (p. ej., otro producto o criterio). */
export function usePaginacion<T>(items: readonly T[], tamano: number, clave = '') {
  const [pagina, setPagina] = useState(1);
  const paginas = Math.max(1, Math.ceil(items.length / tamano));
  useEffect(() => setPagina(1), [clave]);
  const actual = Math.min(pagina, paginas);
  const desde = (actual - 1) * tamano;
  const visibles = useMemo(() => items.slice(desde, desde + tamano), [items, desde, tamano]);
  return { pagina: actual, paginas, desde, visibles, setPagina, total: items.length };
}

/** Números de página a mostrar: siempre la primera, la última y las vecinas de la actual. */
function numeros(pagina: number, paginas: number): Array<number | null> {
  const r: Array<number | null> = [];
  for (let n = 1; n <= paginas; n++) {
    if (n === 1 || n === paginas || Math.abs(n - pagina) <= 1) r.push(n);
    else if (r.at(-1) !== null) r.push(null);
  }
  return r;
}

export function Paginacion({
  pagina,
  paginas,
  desde,
  visibles,
  total,
  nombre,
  alCambiar,
}: {
  pagina: number;
  paginas: number;
  desde: number;
  visibles: number;
  total: number;
  nombre: string;
  alCambiar: (p: number) => void;
}) {
  if (paginas <= 1) return null;
  return (
    <nav className="paginacion" aria-label={`Páginas de ${nombre}`}>
      <p className="ayuda">
        {desde + 1}–{desde + visibles} de {total}
      </p>
      <div className="paginas">
        <button type="button" className="pagina" onClick={() => alCambiar(pagina - 1)} disabled={pagina === 1} aria-label="Página anterior">
          <ChevronLeft aria-hidden="true" />
        </button>
        {numeros(pagina, paginas).map((n, i) =>
          n === null ? (
            <span key={`h${i}`} className="hueco" aria-hidden="true">
              …
            </span>
          ) : (
            <button key={n} type="button" className="pagina" aria-current={n === pagina ? 'page' : undefined} aria-label={`Página ${n}`} onClick={() => alCambiar(n)}>
              {n}
            </button>
          ),
        )}
        <button type="button" className="pagina" onClick={() => alCambiar(pagina + 1)} disabled={pagina === paginas} aria-label="Página siguiente">
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

/** Ventana modal con el estilo de la plataforma (reemplaza los diálogos nativos del navegador). */
export function Dialogo({
  abierto,
  titulo,
  cerrar,
  children,
  clase = '',
}: {
  abierto: boolean;
  titulo: string;
  cerrar: () => void;
  children: ReactNode;
  clase?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog ref={ref} className={clase} onClose={cerrar} aria-labelledby={id} onClick={(e) => e.target === ref.current && cerrar()}>
      <div className="dialogo-cuerpo">
        <div className="dialogo-cabecera">
          <h2 id={id}>{titulo}</h2>
          <button type="button" className="cerrar-dialogo" onClick={cerrar} aria-label="Cerrar">
            <X aria-hidden="true" />
          </button>
        </div>
        {abierto && children}
      </div>
    </dialog>
  );
}

/** Confirmación de una acción; `peligrosa` pinta el botón de confirmar en rojo. */
export function Confirmar({
  abierto,
  titulo,
  children,
  textoConfirmar,
  peligrosa = false,
  alConfirmar,
  cerrar,
}: {
  abierto: boolean;
  titulo: string;
  children: ReactNode;
  textoConfirmar: string;
  peligrosa?: boolean;
  alConfirmar: () => void | Promise<void>;
  cerrar: () => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const confirmar = async () => {
    setOcupado(true);
    try {
      await alConfirmar();
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Dialogo abierto={abierto} titulo={titulo} cerrar={cerrar}>
      <div className="dialogo-texto">{children}</div>
      <div className="dialogo-acciones">
        <button type="button" className="boton boton-secundario" onClick={cerrar}>
          Cancelar
        </button>
        <button type="button" className={`boton ${peligrosa ? 'boton-peligro' : 'boton-principal'}`} onClick={() => void confirmar()} disabled={ocupado}>
          {ocupado ? 'Procesando…' : textoConfirmar}
        </button>
      </div>
    </Dialogo>
  );
}

export function EncabezadoVista({ titulo, id, children }: { titulo: string; id: string; children?: ReactNode }) {
  return (
    <header className="encabezado-vista">
      <h1 id={id}>{titulo}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}
