import type { Comparacion, PrecioComparado, Producto } from '@pj/contracts';
import { useEffect, useRef, useState } from 'react';
import { api, ErrorApi } from '../api';
import { useSesion } from '../sesion';
import { BARRIOS, obtenerUbicacion } from '../ubicacion';
import { BuscarProducto } from './BuscarProducto';
import { Mapa } from './Mapa';

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const ETIQUETA_ESTADO: Record<PrecioComparado['estado'], string> = {
  vigente: 'Vigente',
  advertencia: 'Con advertencia',
  pendiente: 'Pendiente',
  no_vigente: 'No vigente',
};
type Criterio = 'precio_unidad' | 'distancia' | 'precio_desplazamiento';

export function Comparar() {
  const s = useSesion();
  const [producto, setProducto] = useState<Producto | null>(null);
  const [criterio, setCriterio] = useState<Criterio>('precio_unidad');
  const [tarifaKm, setTarifaKm] = useState(500);
  const [radio, setRadio] = useState(2000);
  const [punto, setPunto] = useState<{ lat: number; lon: number; origen: string } | null>(null);
  const [datos, setDatos] = useState<Comparacion | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito' | 'advertencia'; texto: string } | null>(null);
  const [verMapa, setVerMapa] = useState(false);
  const [correccion, setCorreccion] = useState<PrecioComparado | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    if (!producto) return;
    const q = new URLSearchParams({ producto: producto.id, orden: criterio, tarifaKm: String(tarifaKm), radio: String(radio) });
    if (punto) {
      q.set('lat', punto.lat.toFixed(3));
      q.set('lon', punto.lon.toFixed(3));
    }
    api<Comparacion>(`/comparaciones?${q}`)
      .then(setDatos)
      .catch(() => setMensaje({ tipo: 'error', texto: 'No se pudo cargar la comparación. Revisa tu conexión.' }));
  }, [producto, criterio, tarifaKm, radio, punto, recarga]);

  const usarUbicacion = async () => {
    try {
      const p = await obtenerUbicacion();
      setPunto({ lat: p.lat, lon: p.lon, origen: 'tu ubicación actual (no se guarda)' });
    } catch (e) {
      setMensaje({ tipo: 'advertencia', texto: `${(e as Error).message}. Puedes elegir un barrio.` });
    }
  };

  const votar = async (p: PrecioComparado, tipo: 'confirma' | 'refuta') => {
    try {
      await api(`/reportes/${p.reporteId}/votos`, { metodo: 'POST', cuerpo: { tipo } });
      setMensaje({ tipo: 'exito', texto: tipo === 'confirma' ? 'Gracias por confirmar este precio.' : 'Gracias: tu refutación reduce la confianza de ese precio.' });
      setRecarga((r) => r + 1);
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo registrar el voto.' });
    }
  };

  const denunciar = async (p: PrecioComparado) => {
    await api('/denuncias', { metodo: 'POST', cuerpo: { tipoObjeto: 'reporte', objetoId: p.reporteId, motivo: 'valor_erroneo' } });
    setMensaje({ tipo: 'exito', texto: 'Gracias: un moderador revisará este precio.' });
  };

  return (
    <section aria-labelledby="titulo-comparar">
      <h2 id="titulo-comparar">Comparar precios</h2>
      {mensaje && (
        <p className={`aviso ${mensaje.tipo}`} role={mensaje.tipo === 'error' ? 'alert' : 'status'}>
          {mensaje.texto}
        </p>
      )}
      {!producto ? (
        <BuscarProducto alElegir={setProducto} />
      ) : (
        <>
          <div className="fila">
            <p>
              <strong>{producto.nombre}</strong> <span className="unidad">({producto.presentaciones.map((x) => x.descripcion.replace(`${producto.nombre} `, '')).join(', ')})</span>
            </p>
            <button className="secundario" onClick={() => (setProducto(null), setDatos(null))}>
              Cambiar producto
            </button>
          </div>

          <fieldset>
            <legend>Ordenar por</legend>
            {(
              [
                ['precio_unidad', 'Precio por unidad de medida (kg, L o unidad)'],
                ['distancia', 'Distancia (requiere ubicación o barrio)'],
                ['precio_desplazamiento', 'Precio + desplazamiento'],
              ] as Array<[Criterio, string]>
            ).map(([valor, texto]) => (
              <label key={valor} className="opcion" style={{ fontWeight: 400 }}>
                <input type="radio" name="criterio" value={valor} checked={criterio === valor} onChange={() => setCriterio(valor)} />
                {texto}
              </label>
            ))}
            {criterio === 'precio_desplazamiento' && (
              <>
                <label htmlFor="tarifa">Valor que le das a cada km recorrido (ida y vuelta)</label>
                <input id="tarifa" type="number" inputMode="numeric" min={0} step={100} value={tarifaKm} onChange={(e) => setTarifaKm(Number(e.target.value) || 0)} />
              </>
            )}
          </fieldset>

          <fieldset>
            <legend>Dónde buscar</legend>
            <div className="grupo-botones">
              <button className="secundario" onClick={() => void usarUbicacion()}>
                Usar mi ubicación
              </button>
            </div>
            <label htmlFor="barrio">O elige un barrio</label>
            <select
              id="barrio"
              value={punto?.origen.startsWith('barrio') ? punto.origen : ''}
              onChange={(e) => {
                const b = BARRIOS.find((x) => `barrio ${x.nombre}` === e.target.value);
                setPunto(b ? { lat: b.lat, lon: b.lon, origen: `barrio ${b.nombre}` } : null);
              }}
            >
              <option value="">Toda la ciudad</option>
              {BARRIOS.map((b) => (
                <option key={b.nombre} value={`barrio ${b.nombre}`}>
                  {b.nombre}
                </option>
              ))}
            </select>
            {punto && (
              <>
                <label htmlFor="radio">Radio de búsqueda</label>
                <select id="radio" value={radio} onChange={(e) => setRadio(Number(e.target.value))}>
                  {[1000, 2000, 3000, 5000, 10000].map((r) => (
                    <option key={r} value={r}>
                      {r / 1000} km
                    </option>
                  ))}
                </select>
                <p className="ayuda">Buscando cerca de {punto.origen}.</p>
              </>
            )}
          </fieldset>

          {datos && (
            <>
              <p className="criterio" aria-live="polite">
                Ordenado por: {datos.criterio.descripcion}. {datos.items.length} resultado(s). El orden no depende de ningún acuerdo comercial.
              </p>
              {datos.referenciaMayorista && (
                <p className="aviso">
                  Precio mayorista de referencia en {datos.referenciaMayorista.mercado} ({datos.referenciaMayorista.fecha}): {pesos.format(datos.referenciaMayorista.precioKg)}/kg. Es un precio de
                  central de abastos, no de tienda. {datos.referenciaMayorista.fuente}.
                </p>
              )}
              <div className="grupo-botones">
                <button className="secundario" aria-pressed={verMapa} onClick={() => setVerMapa((v) => !v)}>
                  {verMapa ? 'Ocultar mapa' : 'Ver en el mapa'}
                </button>
              </div>
              {verMapa && (
                <Mapa
                  centro={punto ?? BARRIOS[0]!}
                  marcadores={datos.items.map((i) => ({
                    id: `${i.establecimiento.id}${i.presentacion.id}`,
                    lat: i.establecimiento.ubicacion.lat,
                    lon: i.establecimiento.ubicacion.lon,
                    titulo: i.establecimiento.nombre,
                    detalle: `${pesos.format(i.valorCop)} · ${i.presentacion.descripcion}`,
                  }))}
                />
              )}
              <ol className="lista" aria-label="Resultados de la comparación">
                {datos.items.map((i) => (
                  <Resultado key={`${i.establecimiento.id}${i.presentacion.id}`} p={i} puedeVotar={s?.usuario.rol === 'reportante'} votar={votar} denunciar={denunciar} corregir={setCorreccion} />
                ))}
              </ol>
              {datos.items.length === 0 && <p className="aviso">No hay precios vigentes para este producto en el área elegida. ¡Puedes registrar el primero!</p>}
            </>
          )}
        </>
      )}
      <SolicitudCorreccion precio={correccion} cerrar={() => setCorreccion(null)} alEnviar={(t) => setMensaje({ tipo: 'exito', texto: t })} />
    </section>
  );
}

function Resultado({
  p,
  puedeVotar,
  votar,
  denunciar,
  corregir,
}: {
  p: PrecioComparado;
  puedeVotar: boolean;
  votar: (p: PrecioComparado, t: 'confirma' | 'refuta') => Promise<void>;
  denunciar: (p: PrecioComparado) => Promise<void>;
  corregir: (p: PrecioComparado) => void;
}) {
  return (
    <li>
      <div className="fila">
        <span>
          <strong>{p.establecimiento.nombre}</strong>
          {p.distanciaM !== null && <span className="unidad"> · a {(p.distanciaM / 1000).toFixed(1)} km</span>}
        </span>
        <span className={`insignia ${p.estado}`}>
          {p.estado === 'vigente' ? '✓ ' : '⚠ '}
          {ETIQUETA_ESTADO[p.estado]}
        </span>
      </div>
      <div className="fila">
        <span className="precio">{pesos.format(p.valorCop)}</span>
        <span className="unidad">
          {pesos.format(p.precioUnidad)} por {p.unidadBase} · {p.presentacion.descripcion}
        </span>
      </div>
      <p className="ayuda">{p.explicacion}</p>
      <div className="grupo-botones">
        {puedeVotar && (
          <>
            <button className="secundario" onClick={() => void votar(p, 'confirma')} aria-label={`Confirmar el precio de ${p.establecimiento.nombre}`}>
              Lo vi igual
            </button>
            <button className="secundario" onClick={() => void votar(p, 'refuta')} aria-label={`Refutar el precio de ${p.establecimiento.nombre}`}>
              Ya no es así
            </button>
          </>
        )}
        <button className="secundario" onClick={() => void denunciar(p)}>
          Reportar error
        </button>
        <button className="secundario" onClick={() => corregir(p)}>
          Soy el comercio
        </button>
      </div>
    </li>
  );
}

/** RF-16: un comercio, con o sin cuenta, pide corregir información de su negocio. */
function SolicitudCorreccion({ precio, cerrar, alEnviar }: { precio: PrecioComparado | null; cerrar: () => void; alEnviar: (t: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [descripcion, setDescripcion] = useState('');
  const [contacto, setContacto] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (precio) ref.current?.showModal();
    else ref.current?.close();
  }, [precio]);

  const enviar = async () => {
    if (!precio) return;
    try {
      await api('/correcciones', { metodo: 'POST', cuerpo: { establecimientoId: precio.establecimiento.id, reporteId: precio.reporteId, descripcion, contacto } });
      alEnviar('Recibimos tu solicitud. El precio queda marcado «en revisión» y te responderemos en máximo 48 horas.');
      setDescripcion('');
      setContacto('');
      cerrar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo enviar la solicitud.');
    }
  };

  return (
    <dialog ref={ref} onClose={cerrar} aria-labelledby="titulo-correccion">
      <h3 id="titulo-correccion">Solicitar corrección {precio ? `— ${precio.establecimiento.nombre}` : ''}</h3>
      <p className="ayuda">No necesitas cuenta. Usaremos tu contacto solo para responderte.</p>
      {error && (
        <p className="aviso error" role="alert">
          {error}
        </p>
      )}
      <label htmlFor="desc-corr">¿Qué está mal?</label>
      <textarea id="desc-corr" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      <label htmlFor="contacto-corr">Correo o teléfono de contacto</label>
      <input id="contacto-corr" value={contacto} onChange={(e) => setContacto(e.target.value)} autoComplete="email" />
      <div className="grupo-botones">
        <button className="primario" onClick={() => void enviar()} disabled={descripcion.trim().length < 5 || contacto.trim().length < 5}>
          Enviar solicitud
        </button>
        <button className="secundario" onClick={cerrar}>
          Cancelar
        </button>
      </div>
    </dialog>
  );
}
