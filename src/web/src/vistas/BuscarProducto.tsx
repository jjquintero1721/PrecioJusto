import type { Producto } from '@pj/contracts';
import { Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { api, SinConexion } from '../api';
import { buscarProductosLocales } from '../datos-locales';
import { Esqueleto } from '../componentes';

/** Búsqueda de productos tolerante a errores de escritura (RF-01). */
export function BuscarProducto({ alElegir, inicial = '' }: { alElegir: (p: Producto) => void; inicial?: string }) {
  const id = useId();
  const [texto, setTexto] = useState(inicial);
  const [resultados, setResultados] = useState<Producto[]>([]);
  const [estado, setEstado] = useState<'inactivo' | 'buscando' | 'error' | 'local'>('inactivo');

  useEffect(() => {
    if (texto.trim().length < 2) {
      setResultados([]);
      return;
    }
    const buscar = async () => {
      setEstado('buscando');
      try {
        const r = await api<{ items: Producto[] }>(`/productos?q=${encodeURIComponent(texto.trim())}&limite=8`);
        setResultados(r.items);
        setEstado('inactivo');
      } catch (e) {
        // Sin señal: se busca en el catálogo guardado en el dispositivo (EC-10).
        const locales = e instanceof SinConexion ? buscarProductosLocales(texto) : [];
        setResultados(locales);
        setEstado(e instanceof SinConexion ? 'local' : 'error');
      }
    };
    const t = setTimeout(() => void buscar(), 250);
    return () => clearTimeout(t);
  }, [texto]);

  const ayuda =
    estado === 'buscando'
      ? 'Buscando…'
      : estado === 'error'
        ? 'No se pudo buscar. Revisa tu conexión e inténtalo de nuevo.'
        : estado === 'local'
          ? resultados.length > 0
            ? `Sin señal: ${resultados.length} producto(s) del catálogo guardado en tu teléfono`
            : 'Sin señal y sin coincidencias en el catálogo guardado. Prueba con otra palabra.'
        : texto.trim().length >= 2
          ? resultados.length === 0
            ? 'Ningún producto coincide. Prueba con otra palabra, por ejemplo la marca.'
            : `${resultados.length} producto(s) encontrados`
          : 'Escribe al menos 2 letras. No importan las tildes ni el plural.';

  return (
    <div className="buscador campo">
      <label htmlFor={id}>¿Qué producto buscas?</label>
      <div className="entrada-icono">
        <Search aria-hidden="true" />
        <input id={id} type="search" autoComplete="off" placeholder="Arroz, aceite, tomate…" value={texto} onChange={(e) => setTexto(e.target.value)} aria-describedby={`${id}-ayuda`} />
      </div>
      <p id={`${id}-ayuda`} className="ayuda" aria-live="polite">
        {ayuda}
      </p>
      {estado === 'buscando' && resultados.length === 0 ? (
        <div style={{ display: 'grid', gap: '0.4rem' }}>
          <Esqueleto alto={56} />
          <Esqueleto alto={56} />
          <Esqueleto alto={56} />
        </div>
      ) : (
        <ul className="resultados-busqueda">
          {resultados.map((p) => (
            <li key={p.id}>
              <button type="button" className="elegible" onClick={() => alElegir(p)}>
                <span>{p.nombre}</span>
                <span className="categoria">{p.categoria}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
