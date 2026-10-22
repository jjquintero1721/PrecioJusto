import type { Producto } from '@pj/contracts';
import { useEffect, useId, useState } from 'react';
import { api } from '../api';

/** Búsqueda de productos tolerante a errores de escritura (RF-01). */
export function BuscarProducto({ alElegir, enfocar = false }: { alElegir: (p: Producto) => void; enfocar?: boolean }) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<Producto[]>([]);
  const [estado, setEstado] = useState<'inactivo' | 'buscando' | 'error'>('inactivo');

  useEffect(() => {
    if (texto.trim().length < 2) {
      setResultados([]);
      return;
    }
    const t = setTimeout(async () => {
      setEstado('buscando');
      try {
        const r = await api<{ items: Producto[] }>(`/productos?q=${encodeURIComponent(texto.trim())}&limite=8`);
        setResultados(r.items);
        setEstado('inactivo');
      } catch {
        setEstado('error');
      }
    }, 250);
    return () => clearTimeout(t);
  }, [texto]);

  return (
    <div>
      <label htmlFor={id}>¿Qué producto buscas?</label>
      <input
        id={id}
        type="search"
        autoFocus={enfocar}
        autoComplete="off"
        placeholder="Ej.: arroz, aceite, tomate"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        aria-describedby={`${id}-ayuda`}
      />
      <p id={`${id}-ayuda`} className="ayuda" aria-live="polite">
        {estado === 'buscando' ? 'Buscando…' : estado === 'error' ? 'No se pudo buscar. Revisa tu conexión.' : texto.length >= 2 ? `${resultados.length} resultado(s)` : 'Escribe al menos 2 letras.'}
      </p>
      <div role="list">
        {resultados.map((p) => (
          <div role="listitem" key={p.id}>
            <button className="elegible" onClick={() => alElegir(p)}>
              {p.nombre} <span className="unidad">· {p.categoria}</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
