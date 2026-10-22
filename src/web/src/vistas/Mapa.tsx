import { useEffect, useRef, useState } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';

/** Proveedor de teselas configurable (ADR-0007); por defecto, teselas públicas de OpenStreetMap. */
const URL_TESELAS = import.meta.env['VITE_TILE_URL'] ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATRIBUCION = import.meta.env['VITE_TILE_ATTRIBUTION'] ?? '&copy; <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>';
const ESPERA_MS = 5000;

export interface Marcador {
  id: string;
  lat: number;
  lon: number;
  titulo: string;
  detalle: string;
}

/**
 * Mapa complementario: la lista accesible es siempre la vista principal. Si las teselas no cargan en 5 s,
 * se avisa y la comparación sigue disponible (EC-08).
 */
export function Mapa({ centro, marcadores }: { centro: { lat: number; lon: number }; marcadores: Marcador[] }) {
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'falla'>('cargando');
  const cargo = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => !cargo.current && setEstado('falla'), ESPERA_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <section aria-label="Mapa de establecimientos">
      {estado === 'falla' && (
        <p className="aviso advertencia" role="status">
          El mapa no está disponible en este momento. La lista de resultados sigue funcionando.
        </p>
      )}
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
        {marcadores.map((m) => (
          <CircleMarker key={m.id} center={[m.lat, m.lon]} radius={9} pathOptions={{ color: '#1F3864', fillOpacity: 0.85 }}>
            <Popup>
              <strong>{m.titulo}</strong>
              <br />
              {m.detalle}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </section>
  );
}
