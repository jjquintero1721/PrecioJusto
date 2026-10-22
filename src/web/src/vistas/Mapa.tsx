import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Aviso } from '../componentes';

/** Proveedor de teselas configurable (ADR-0007); por defecto, teselas públicas de OpenStreetMap. */
const URL_TESELAS = import.meta.env.VITE_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATRIBUCION = import.meta.env.VITE_TILE_ATTRIBUTION ?? '&copy; <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>';
const ESPERA_MS = 5000;

export interface Marcador {
  id: string;
  lat: number;
  lon: number;
  titulo: string;
  detalle: string;
  /** Texto corto que se pinta en la etiqueta del marcador (p. ej. «$ 4.200»). */
  precio: string;
  mejor: boolean;
}

/** Ajusta la vista para que todos los marcadores queden a la vista. */
function Encuadre({ marcadores }: { marcadores: Marcador[] }) {
  const mapa = useMap();
  useEffect(() => {
    // Dentro de una ventana flotante el contenedor aún no tiene tamaño al crearse el mapa: se recalcula en el siguiente cuadro.
    const cuadro = requestAnimationFrame(() => {
      mapa.invalidateSize();
      if (marcadores.length > 0) mapa.fitBounds(L.latLngBounds(marcadores.map((m) => [m.lat, m.lon])), { padding: [48, 48], maxZoom: 16 });
    });
    return () => cancelAnimationFrame(cuadro);
  }, [mapa, marcadores]);
  return null;
}

function icono(m: Marcador) {
  const span = document.createElement('span');
  span.textContent = m.precio;
  return L.divIcon({ className: `marcador-precio${m.mejor ? ' mejor' : ''}`, html: span, iconSize: [0, 0] });
}

/**
 * Mapa complementario: la lista accesible es siempre la vista principal. Si las teselas no cargan en 5 s,
 * se avisa y la comparación sigue disponible (EC-08).
 */
export function Mapa({ centro, marcadores }: { centro: { lat: number; lon: number }; marcadores: Marcador[] }) {
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'falla'>('cargando');
  const cargo = useRef(false);
  const iconos = useMemo(() => new Map(marcadores.map((m) => [m.id, icono(m)])), [marcadores]);

  useEffect(() => {
    const t = setTimeout(() => !cargo.current && setEstado('falla'), ESPERA_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <section className="contenedor-mapa" aria-label="Mapa de establecimientos">
      {estado === 'falla' && <Aviso tipo="advertencia">El mapa no está disponible en este momento. La lista de resultados sigue funcionando.</Aviso>}
      <MapContainer center={[centro.lat, centro.lon]} zoom={14} className="mapa" scrollWheelZoom={false}>
        <TileLayer
          url={URL_TESELAS}
          attribution={ATRIBUCION}
          eventHandlers={{
            tileload: () => {
              cargo.current = true;
              setEstado('listo');
            },
            tileerror: () => !cargo.current && setEstado('falla'),
          }}
        />
        <Encuadre marcadores={marcadores} />
        {marcadores.map((m) => (
          <Marker key={m.id} position={[m.lat, m.lon]} icon={iconos.get(m.id)} title={m.titulo} zIndexOffset={m.mejor ? 1000 : 0}>
            <Popup>
              <strong>{m.titulo}</strong>
              <br />
              {m.detalle}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </section>
  );
}
