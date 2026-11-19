import { useCallback, useEffect, useState } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, Dialogo, EncabezadoVista, Paginacion, pesos, usePaginacion } from '../componentes';

interface Caso {
  id: string;
  objeto_id: string;
  tipo: string;
  objeto_tipo: string;
  motivo: string;
  prioridad: number;
  creado_en: string;
  valor_cop: number | null;
  valor_publicado: number | null;
  desviacion: number | null;
  confirmaciones: number | null;
  antiguedad_cuenta_dias: number | null;
  establecimiento_nombre: string | null;
  establecimiento_direccion: string | null;
  establecimiento_barrio: string | null;
  establecimiento_lat: number | null;
  establecimiento_lon: number | null;
  producto_nombre: string | null;
}

const ACCIONES: Array<[string, string]> = [
  ['ocultar', 'Ocultar precio'],
  ['restaurar', 'Restaurar / aceptar valor'],
  ['suspender_cuenta', 'Suspender cuenta'],
  ['descartar', 'Cerrar sin cambios'],
];
/** ADR-0027: el reclamo de un establecimiento se verifica o se rechaza; no se cierra sin decidir. */
const ACCIONES_RECLAMO: Array<[string, string]> = [
  ['verificar', 'Verificar comercio'],
  ['rechazar', 'Rechazar reclamo'],
];
/** RF-09, RF-11 y RF-14: una alta propuesta se aprueba, se rechaza o (si es una tienda repetida) se fusiona. */
const ACCIONES_ALTA_TIENDA: Array<[string, string]> = [
  ['descartar', 'Aprobar tienda'],
  ['rechazar', 'Rechazar'],
];
const ACCIONES_ALTA_PRODUCTO: Array<[string, string]> = [
  ['descartar', 'Aprobar producto'],
  ['rechazar', 'Rechazar'],
];
const CASOS_POR_PAGINA = 5;
const TIPOS_CASO: Record<string, string> = { anomalia: 'precio anómalo', denuncia: 'denuncia', correccion_comercio: 'corrección pedida por el comercio', reclamo_comercio: 'reclamo de un establecimiento', establecimiento_nuevo: 'tienda nueva propuesta', producto_nuevo: 'producto nuevo propuesto' };
const RESUELTO: Record<string, string> = {
  ocultar: 'Precio ocultado.',
  restaurar: 'Valor aceptado.',
  suspender_cuenta: 'Cuenta suspendida.',
  descartar: 'Caso cerrado sin cambios.',
  verificar: 'Comercio verificado: ya puede publicar precios y promociones.',
  rechazar: 'Rechazado.',
  fusionar: 'Tiendas fusionadas: los precios pasaron a la tienda existente.',
};

function accionesDe(c: Caso): Array<[string, string]> {
  if (c.tipo === 'reclamo_comercio') return ACCIONES_RECLAMO;
  if (c.tipo === 'establecimiento_nuevo') return ACCIONES_ALTA_TIENDA;
  if (c.tipo === 'producto_nuevo') return ACCIONES_ALTA_PRODUCTO;
  return ACCIONES.filter(([a]) => c.objeto_tipo === 'reporte' || a === 'descartar');
}

/** RF-14: cola priorizada con el contexto necesario para decidir rápido (entrevista M-01). */
export function Moderacion() {
  const [casos, setCasos] = useState<Caso[] | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);

  const cargar = useCallback(() => {
    api<{ items: Caso[] }>('/moderacion/casos')
      .then((r) => setCasos(r.items))
      .catch(() => setMensaje({ tipo: 'error', texto: 'No se pudo cargar la cola.' }));
  }, []);
  useEffect(cargar, [cargar]);

  const [fusionando, setFusionando] = useState<Caso | null>(null);
  const [cercanas, setCercanas] = useState<Array<{ id: string; nombre: string; distanciaM: number | null }>>([]);

  const abrirFusion = async (c: Caso) => {
    setFusionando(c);
    setCercanas([]);
    if (c.establecimiento_lat === null || c.establecimiento_lon === null) return;
    const r = await api<{ items: Array<{ id: string; nombre: string; distanciaM: number | null }> }>(
      `/establecimientos?lat=${c.establecimiento_lat}&lon=${c.establecimiento_lon}&radio=500&limite=10`,
    ).catch(() => ({ items: [] }));
    setCercanas(r.items.filter((x) => x.id !== c.objeto_id));
  };

  const decidir = async (c: Caso, accion: string, destinoId?: string) => {
    try {
      await api(`/moderacion/casos/${c.id}/decision`, { metodo: 'POST', cuerpo: { accion, destinoId } });
      setFusionando(null);
      setMensaje({ tipo: 'exito', texto: RESUELTO[accion] ?? 'Caso resuelto.' });
      cargar();
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof ErrorApi ? e.message : 'No se pudo aplicar la decisión.' });
    }
  };

  const paginado = usePaginacion(casos ?? [], CASOS_POR_PAGINA);

  const dato = (titulo: string, valor: string) => (
    <div>
      <span>{titulo}</span>
      <strong>{valor}</strong>
    </div>
  );

  return (
    <section aria-labelledby="titulo-mod" style={{ display: 'grid', gap: '1rem', maxWidth: 900 }}>
      <EncabezadoVista titulo="Cola de moderación" id="titulo-mod">
        {casos ? `${casos.length} caso(s) por revisar, del más urgente al menos urgente.` : 'Cargando casos…'}
      </EncabezadoVista>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {casos?.length === 0 && (
        <div className="vacio">
          <h2 style={{ fontSize: 'var(--t-xl)' }}>No hay casos pendientes</h2>
          <p>Las denuncias, solicitudes de comercios y precios anómalos aparecerán aquí.</p>
        </div>
      )}
      <ol className="casos">
        {paginado.visibles.map((c) => (
          <li key={c.id} className={`caso p${Math.min(c.prioridad, 3)}`}>
            <div className="cabecera">
              <h2 style={{ fontSize: 'var(--t-l)' }}>
                Prioridad {c.prioridad}: {TIPOS_CASO[c.tipo] ?? c.tipo.replaceAll('_', ' ')}
              </h2>
              <span className="dato">{new Date(c.creado_en).toLocaleString('es-CO')}</span>
            </div>
            <p>{c.motivo}</p>
            {c.establecimiento_nombre && (
              <div className="contexto">
                {dato('Tienda', c.establecimiento_nombre)}
                {dato('Dirección', c.establecimiento_direccion ?? 'Sin indicar')}
                {dato('Barrio', c.establecimiento_barrio ?? 'Sin indicar')}
              </div>
            )}
            {c.producto_nombre && <div className="contexto">{dato('Producto', c.producto_nombre)}</div>}
            {c.valor_cop !== null && (
              <div className="contexto">
                {dato('Valor reportado', pesos.format(c.valor_cop))}
                {dato('Valor publicado', c.valor_publicado !== null ? pesos.format(c.valor_publicado) : 'Ninguno')}
                {dato('Desviación robusta', c.desviacion?.toFixed(1) ?? 'Sin dato')}
                {dato('Confirmaciones', String(c.confirmaciones ?? 0))}
                {dato('Antigüedad de la cuenta', c.antiguedad_cuenta_dias !== null ? `${c.antiguedad_cuenta_dias} días` : 'Sin dato')}
              </div>
            )}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {accionesDe(c).map(([a, texto]) => (
                <button key={a} type="button" className={`boton ${a === 'descartar' || a === 'rechazar' ? 'boton-fantasma' : 'boton-secundario'}`} onClick={() => void decidir(c, a)}>
                  {texto}
                </button>
              ))}
              {c.objeto_tipo === 'establecimiento' && (
                <button type="button" className="boton boton-secundario" onClick={() => void abrirFusion(c)}>
                  Es una tienda repetida…
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <Dialogo abierto={fusionando !== null} titulo="Fusionar con una tienda existente" cerrar={() => setFusionando(null)}>
        <p className="ayuda">
          Los precios de «{fusionando?.establecimiento_nombre}» pasarán a la tienda que elijas, y la repetida dejará de aparecer. La decisión queda auditada.
        </p>
        {cercanas.length === 0 ? (
          <p>No hay otras tiendas a menos de 500 m.</p>
        ) : (
          <div className="lista-establecimientos">
            {cercanas.map((x) => (
              <button key={x.id} type="button" className="elegible" onClick={() => fusionando && void decidir(fusionando, 'fusionar', x.id)}>
                <span>{x.nombre}</span>
                {x.distanciaM !== null && (
                  <span className="distancia">
                    <span className="oculto-visual">, </span>a {x.distanciaM} m
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </Dialogo>
      <Paginacion
        pagina={paginado.pagina}
        paginas={paginado.paginas}
        desde={paginado.desde}
        visibles={paginado.visibles.length}
        total={paginado.total}
        nombre="los casos"
        alCambiar={(p) => (paginado.setPagina(p), scrollTo({ top: 0 }))}
      />
    </section>
  );
}
