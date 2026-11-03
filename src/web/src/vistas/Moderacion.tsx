import { useCallback, useEffect, useState } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, EncabezadoVista, Paginacion, pesos, usePaginacion } from '../componentes';

interface Caso {
  id: string;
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
const CASOS_POR_PAGINA = 5;
const TIPOS_CASO: Record<string, string> = { anomalia: 'precio anómalo', denuncia: 'denuncia', correccion_comercio: 'corrección pedida por el comercio', reclamo_comercio: 'reclamo de un establecimiento' };
const RESUELTO: Record<string, string> = {
  ocultar: 'Precio ocultado.',
  restaurar: 'Valor aceptado.',
  suspender_cuenta: 'Cuenta suspendida.',
  descartar: 'Caso cerrado sin cambios.',
  verificar: 'Comercio verificado: ya puede publicar precios y promociones.',
  rechazar: 'Reclamo rechazado.',
};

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

  const decidir = async (c: Caso, accion: string) => {
    try {
      await api(`/moderacion/casos/${c.id}/decision`, { metodo: 'POST', cuerpo: { accion } });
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
              {(c.tipo === 'reclamo_comercio' ? ACCIONES_RECLAMO : ACCIONES.filter(([a]) => c.objeto_tipo === 'reporte' || a === 'descartar')).map(([a, texto]) => (
                <button key={a} type="button" className={`boton ${a === 'descartar' || a === 'rechazar' ? 'boton-fantasma' : 'boton-secundario'}`} onClick={() => void decidir(c, a)}>
                  {texto}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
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
