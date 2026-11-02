import type { Establecimiento, MiSuscripcion, NuevaPromocion, PerfilComercio, PrecioOficial, Presentacion, Producto, PromocionComercio, ResultadoCarga } from '@pj/contracts';
import { BadgeCheck, CircleCheck, Clock, FileUp, Hourglass, PauseCircle, Percent, Plus, Store, Tag } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, ErrorApi } from '../api';
import { Aviso, Confirmar, Dialogo, EncabezadoVista, Esqueleto, pesos } from '../componentes';
import { enlace } from '../rutas';
import { BuscarProducto } from './BuscarProducto';
import './comercio.css';

/** Lo único que se necesita de la presentación para publicarle un precio. */
type Elegida = Pick<Presentacion, 'id' | 'descripcion'>;
type Mensaje = { tipo: 'exito' | 'error' | 'info'; texto: string } | null;
const textoError = (e: unknown, defecto: string) =>
  e instanceof ErrorApi ? (e.problema.errores?.map((x) => x.mensaje).join('. ') ?? ([e.problema.title, e.problema.detail].filter(Boolean).join('. ') || e.message)) : defecto;
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

function hace(iso: string): string {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
}

const ESTADO_PROMO: Record<PromocionComercio['estado'], string> = {
  programada: 'Programada',
  activa: 'Activa',
  pausada: 'En pausa por el plan',
  vencida: 'Vencida',
  retirada: 'Retirada',
};

/** RF-C01 a RF-C03 y RF-C11: el comercio reclama su establecimiento y publica precios oficiales y promociones. */
export function MiComercio() {
  const [perfiles, setPerfiles] = useState<PerfilComercio[] | null>(null);
  const [mia, setMia] = useState<MiSuscripcion | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [reclamar, setReclamar] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje>(null);

  const cargar = useCallback(async () => {
    const [p, m] = await Promise.all([api<{ items: PerfilComercio[] }>('/comercio/perfiles'), api<MiSuscripcion>('/suscripciones/mia')]);
    setPerfiles(p.items);
    setMia(m);
    setElegido((actual) => actual ?? p.items.find((x) => x.estado === 'verificado')?.id ?? p.items[0]?.id ?? null);
  }, []);

  useEffect(() => {
    void cargar().catch(() => setMensaje({ tipo: 'error', texto: 'No se pudo cargar tu comercio. Revisa tu conexión.' }));
  }, [cargar]);

  const perfil = perfiles?.find((p) => p.id === elegido) ?? null;
  const usados = perfiles?.filter((p) => p.estado !== 'rechazado').length ?? 0;
  const limite = mia?.limites.establecimientos ?? 1;

  return (
    <section aria-labelledby="titulo-comercio" className="mi-comercio">
      <EncabezadoVista titulo="Mi comercio" id="titulo-comercio">
        Publica los precios de tu establecimiento. Se muestran como «Precio del comercio» y nunca cambian el criterio de orden.
      </EncabezadoVista>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      {!perfiles ? (
        <Esqueleto alto={160} />
      ) : (
        <>
          <div className="locales">
            <div className="locales-cabecera">
              <h2>Tus establecimientos</h2>
              <span className="ayuda">
                {usados} de {limite} en tu plan.{' '}
                <a href={enlace('cuenta', { seccion: 'plan' })}>Ver plan</a>
              </span>
            </div>
            {perfiles.length === 0 ? (
              <div className="vacio">
                <h3>Reclama tu establecimiento para empezar</h3>
                <p>Busca tu negocio en el mapa de PrecioJusto y cuéntanos cómo demostrar que es tuyo. Un moderador lo revisa en máximo 48 horas.</p>
                <button type="button" className="boton boton-principal" onClick={() => setReclamar(true)}>
                  <Store aria-hidden="true" />
                  Reclamar mi establecimiento
                </button>
              </div>
            ) : (
              <ul className="lista-locales">
                {perfiles.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="local" aria-pressed={p.id === elegido} onClick={() => setElegido(p.id)}>
                      <span className="local-nombre">{p.establecimiento.nombre}</span>
                      <span className="ayuda">{[p.establecimiento.barrio, p.establecimiento.direccion].filter(Boolean).join(', ') || 'Armenia'}</span>
                      <EstadoPerfil p={p} />
                    </button>
                  </li>
                ))}
                {usados < limite && (
                  <li>
                    <button type="button" className="local local-nuevo" onClick={() => setReclamar(true)}>
                      <Plus aria-hidden="true" />
                      Reclamar otro establecimiento
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>

          {perfil && <DetallePerfil key={perfil.id} perfil={perfil} alCambiar={() => void cargar()} />}
        </>
      )}

      <Reclamo
        abierto={reclamar}
        cerrar={() => setReclamar(false)}
        alEnviar={async () => {
          setReclamar(false);
          setMensaje({ tipo: 'exito', texto: 'Recibimos tu reclamo. Te avisaremos cuando un moderador lo verifique.' });
          setElegido(null);
          await cargar();
        }}
      />
    </section>
  );
}

function EstadoPerfil({ p }: { p: PerfilComercio }) {
  if (p.estado === 'solicitado')
    return (
      <span className="estado estado-pendiente">
        <Hourglass aria-hidden="true" />
        En verificación
      </span>
    );
  if (p.estado === 'rechazado') return <span className="estado estado-no_vigente">Reclamo rechazado</span>;
  if (p.soloLectura)
    return (
      <span className="estado estado-advertencia">
        <PauseCircle aria-hidden="true" />
        En pausa por el plan
      </span>
    );
  return (
    <span className="estado estado-vigente">
      <BadgeCheck aria-hidden="true" />
      Verificado
    </span>
  );
}

function DetallePerfil({ perfil, alCambiar }: { perfil: PerfilComercio; alCambiar: () => void }) {
  if (perfil.estado === 'solicitado') {
    return (
      <Aviso tipo="info">
        Un moderador está revisando la prueba que enviaste para «{perfil.establecimiento.nombre}». Cuando lo verifique podrás publicar precios y promociones aquí.
      </Aviso>
    );
  }
  if (perfil.estado === 'rechazado') {
    return <Aviso tipo="error">El moderador no pudo confirmar que «{perfil.establecimiento.nombre}» es tuyo. Puedes reclamarlo de nuevo con otra prueba.</Aviso>;
  }
  return (
    <>
      {perfil.soloLectura && (
        <Aviso tipo="advertencia">
          Este establecimiento supera el límite de tu plan: sus precios se conservan, pero no puedes cambiarlos y sus promociones están en pausa.{' '}
          <a href={enlace('cuenta', { seccion: 'plan' })}>Ampliar mi plan</a>
        </Aviso>
      )}
      <div className="paneles-comercio">
        <PreciosOficiales perfil={perfil} alCambiar={alCambiar} />
        <PromocionesComercio perfil={perfil} alCambiar={alCambiar} />
      </div>
    </>
  );
}

/* ---------------- Precios oficiales ---------------- */

function PreciosOficiales({ perfil, alCambiar }: { perfil: PerfilComercio; alCambiar: () => void }) {
  const [precios, setPrecios] = useState<PrecioOficial[] | null>(null);
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const [publicar, setPublicar] = useState<{ presentacion: Elegida; valor?: number } | 'buscar' | null>(null);
  const [archivo, setArchivo] = useState(false);
  const lectura = perfil.soloLectura;

  const cargar = useCallback(async () => setPrecios((await api<{ items: PrecioOficial[] }>(`/comercio/perfiles/${perfil.id}/precios`)).items), [perfil.id]);
  useEffect(() => {
    void cargar().catch(() => setMensaje({ tipo: 'error', texto: 'No se pudieron cargar tus precios.' }));
  }, [cargar]);

  const hecho = async (texto: string) => {
    setMensaje({ tipo: 'exito', texto });
    await cargar();
    alCambiar();
  };

  const sigueIgual = async () => {
    try {
      await api(`/comercio/perfiles/${perfil.id}/precios/sigue-igual`, { metodo: 'POST', cuerpo: {} });
      await hecho('Listo: tus precios quedan confirmados con la fecha de hoy.');
    } catch (e) {
      setMensaje({ tipo: 'error', texto: textoError(e, 'No se pudieron confirmar los precios.') });
    }
  };

  return (
    <section className="panel panel-comercio" aria-labelledby="titulo-oficiales">
      <div className="panel-comercio-cabecera">
        <h2 id="titulo-oficiales">
          <Tag aria-hidden="true" />
          Precios oficiales
        </h2>
        {!lectura && (
          <div className="acciones-comercio">
            <button type="button" className="boton boton-principal" onClick={() => setPublicar('buscar')}>
              <Plus aria-hidden="true" />
              Publicar precio
            </button>
            <button type="button" className="boton boton-secundario" onClick={() => setArchivo(true)}>
              <FileUp aria-hidden="true" />
              Cargar archivo
            </button>
          </div>
        )}
      </div>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {!precios ? (
        <Esqueleto alto={120} />
      ) : precios.length === 0 ? (
        <p className="ayuda">Aún no publicas precios. El primero aparece en la comparación apenas lo guardes.</p>
      ) : (
        <>
          <ul className="lista-oficiales">
            {precios.map((p) => (
              <li key={p.id}>
                <div>
                  <span className="oficial-producto">{p.presentacion.descripcion}</span>
                  <span className="ayuda">
                    <Clock aria-hidden="true" />
                    Confirmado {hace(p.confirmadoEn)}
                  </span>
                </div>
                <strong className="oficial-valor">{pesos.format(p.valorCop)}</strong>
                {!lectura && (
                  <button
                    type="button"
                    className="boton boton-fantasma"
                    aria-label={`Cambiar el precio de ${p.presentacion.descripcion}`}
                    onClick={() => setPublicar({ presentacion: p.presentacion, valor: p.valorCop })}
                  >
                    Cambiar
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!lectura && (
            <div className="sigue-igual">
              <p className="ayuda">Un precio oficial que no se confirma en 7 días pierde confianza. Si nada cambió, confírmalos todos de una vez.</p>
              <button type="button" className="boton boton-secundario" onClick={() => void sigueIgual()}>
                <CircleCheck aria-hidden="true" />
                Mis precios siguen igual
              </button>
            </div>
          )}
        </>
      )}
      <PublicarPrecio
        perfilId={perfil.id}
        estado={publicar}
        elegir={(presentacion) => setPublicar({ presentacion })}
        cerrar={() => setPublicar(null)}
        alPublicar={async (texto) => {
          setPublicar(null);
          await hecho(texto);
        }}
      />
      <CargaArchivo
        perfilId={perfil.id}
        abierto={archivo}
        cerrar={() => setArchivo(false)}
        alCargar={async (r) => {
          if (r.publicados > 0) await hecho(`Se publicaron ${r.publicados} precio(s) del archivo.`);
        }}
      />
    </section>
  );
}

function PublicarPrecio({
  perfilId,
  estado,
  elegir,
  cerrar,
  alPublicar,
}: {
  perfilId: string;
  estado: { presentacion: Elegida; valor?: number } | 'buscar' | null;
  elegir: (p: Elegida) => void;
  cerrar: () => void;
  alPublicar: (texto: string) => Promise<void>;
}) {
  const [producto, setProducto] = useState<Producto | null>(null);
  const [valor, setValor] = useState('');
  const [error, setError] = useState('');
  const elegida = estado && estado !== 'buscar' ? estado : null;

  useEffect(() => {
    setValor(elegida?.valor ? String(elegida.valor) : '');
    setError('');
    if (!estado) setProducto(null);
  }, [estado, elegida?.valor]);

  const guardar = async () => {
    if (!elegida) return;
    try {
      await api(`/comercio/perfiles/${perfilId}/precios`, { metodo: 'POST', cuerpo: { presentacionId: elegida.presentacion.id, valorCop: Number(valor) } });
      await alPublicar(`Publicado: ${elegida.presentacion.descripcion} a ${pesos.format(Number(valor))}. Ya se ve en la comparación.`);
    } catch (e) {
      setError(textoError(e, 'No se pudo publicar el precio.'));
    }
  };

  return (
    <Dialogo abierto={estado !== null} titulo={elegida?.valor ? 'Cambiar precio' : 'Publicar un precio'} cerrar={cerrar}>
      {!elegida ? (
        <>
          {!producto ? (
            <BuscarProducto alElegir={setProducto} />
          ) : (
            <fieldset className="presentaciones">
              <legend>¿Qué presentación de {producto.nombre.toLowerCase()} vendes?</legend>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {producto.presentaciones.map((p) => (
                  <button key={p.id} type="button" className="chip elegible" onClick={() => elegir(p)}>
                    {p.descripcion}
                  </button>
                ))}
              </div>
              <button type="button" className="boton boton-fantasma" onClick={() => setProducto(null)} style={{ marginTop: '0.75rem' }}>
                Buscar otro producto
              </button>
            </fieldset>
          )}
        </>
      ) : (
        <form
          className="formulario"
          onSubmit={(e) => {
            e.preventDefault();
            void guardar();
          }}
        >
          <p>
            <strong>{elegida.presentacion.descripcion}</strong>
          </p>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="campo">
            <label htmlFor="valor-oficial">Precio de venta en pesos</label>
            <input id="valor-oficial" inputMode="numeric" required autoFocus value={valor} onChange={(e) => setValor(e.target.value.replace(/\D/g, ''))} />
            {Number(valor) > 0 && <p className="ayuda">Se publicará como {pesos.format(Number(valor))}.</p>}
          </div>
          <div className="dialogo-acciones">
            <button type="button" className="boton boton-secundario" onClick={cerrar}>
              Cancelar
            </button>
            <button type="submit" className="boton boton-principal" disabled={!(Number(valor) >= 50)}>
              Publicar precio
            </button>
          </div>
        </form>
      )}
    </Dialogo>
  );
}

function CargaArchivo({ perfilId, abierto, cerrar, alCargar }: { perfilId: string; abierto: boolean; cerrar: () => void; alCargar: (r: ResultadoCarga) => Promise<void> }) {
  const [contenido, setContenido] = useState('');
  const [resultado, setResultado] = useState<ResultadoCarga | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!abierto) {
      setContenido('');
      setResultado(null);
      setError('');
    }
  }, [abierto]);

  const enviar = async () => {
    setOcupado(true);
    setError('');
    try {
      const r = await api<ResultadoCarga>(`/comercio/perfiles/${perfilId}/precios/csv`, { metodo: 'POST', cuerpo: { contenido } });
      setResultado(r);
      await alCargar(r);
    } catch (e) {
      setError(textoError(e, 'No se pudo cargar el archivo.'));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Dialogo abierto={abierto} titulo="Cargar precios desde un archivo" cerrar={cerrar}>
      <p className="ayuda">
        Una línea por producto: el código de barras (GTIN) y el precio, separados por punto y coma. Por ejemplo: <code>7702001021014;4500</code>. Hasta 1.000 líneas.
      </p>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {resultado ? (
        <div className="resultado-carga" role="status">
          <p>
            <strong>{resultado.publicados}</strong> precio(s) publicados. {resultado.errores.length > 0 ? `${resultado.errores.length} línea(s) con problemas:` : 'Sin errores.'}
          </p>
          {resultado.errores.length > 0 && (
            <ul>
              {resultado.errores.slice(0, 50).map((x) => (
                <li key={x.linea}>
                  Línea {x.linea} (<code>{x.texto}</code>): {x.motivo}
                </li>
              ))}
            </ul>
          )}
          <div className="dialogo-acciones">
            <button type="button" className="boton boton-principal" onClick={cerrar}>
              Terminar
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="campo">
            <label htmlFor="archivo-precios">Archivo .csv o .txt</label>
            <input id="archivo-precios" type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => void e.target.files?.[0]?.text().then(setContenido)} />
          </div>
          <div className="campo">
            <label htmlFor="texto-precios">O pega las líneas aquí</label>
            <textarea id="texto-precios" rows={6} value={contenido} onChange={(e) => setContenido(e.target.value)} spellCheck={false} />
          </div>
          <div className="dialogo-acciones">
            <button type="button" className="boton boton-secundario" onClick={cerrar}>
              Cancelar
            </button>
            <button type="button" className="boton boton-principal" disabled={!contenido.trim() || ocupado} onClick={() => void enviar()}>
              {ocupado ? 'Cargando…' : 'Publicar precios'}
            </button>
          </div>
        </>
      )}
    </Dialogo>
  );
}

/* ---------------- Promociones ---------------- */

function PromocionesComercio({ perfil, alCambiar }: { perfil: PerfilComercio; alCambiar: () => void }) {
  const [promos, setPromos] = useState<PromocionComercio[] | null>(null);
  const [oficiales, setOficiales] = useState<PrecioOficial[]>([]);
  const [nueva, setNueva] = useState(false);
  const [retirar, setRetirar] = useState<PromocionComercio | null>(null);
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const lectura = perfil.soloLectura;

  const cargar = useCallback(async () => {
    const [p, o] = await Promise.all([
      api<{ items: PromocionComercio[] }>(`/comercio/perfiles/${perfil.id}/promociones`),
      api<{ items: PrecioOficial[] }>(`/comercio/perfiles/${perfil.id}/precios`),
    ]);
    setPromos(p.items);
    setOficiales(o.items);
  }, [perfil.id]);
  useEffect(() => {
    void cargar().catch(() => setMensaje({ tipo: 'error', texto: 'No se pudieron cargar tus promociones.' }));
  }, [cargar, perfil.preciosOficiales]);

  const vigentes = promos?.filter((p) => p.estado !== 'retirada' && p.estado !== 'vencida') ?? [];
  const pasadas = promos?.filter((p) => p.estado === 'retirada' || p.estado === 'vencida') ?? [];

  const confirmarRetiro = async () => {
    if (!retirar) return;
    try {
      await api(`/comercio/promociones/${retirar.id}/retiro`, { metodo: 'POST' });
      setMensaje({ tipo: 'exito', texto: 'Promoción retirada: ya no se muestra a los consumidores.' });
      await cargar();
      alCambiar();
    } catch (e) {
      setMensaje({ tipo: 'error', texto: textoError(e, 'No se pudo retirar la promoción.') });
    } finally {
      setRetirar(null);
    }
  };

  const fila = (p: PromocionComercio, acciones: ReactNode) => (
    <li key={p.id} className={`promo-fila promo-${p.estado}`}>
      <div>
        <span className="promo-nombre">{p.descripcion}</span>
        <span>{p.presentacion.descripcion}</span>
        <span className="ayuda">
          Del {fecha(p.inicio)} al {fecha(p.fin)}
          {p.condiciones ? `. ${p.condiciones}` : ''}
        </span>
      </div>
      <span className={`estado-promo estado-promo-${p.estado}`}>{ESTADO_PROMO[p.estado]}</span>
      {acciones}
    </li>
  );

  return (
    <section className="panel panel-comercio" aria-labelledby="titulo-promos-comercio">
      <div className="panel-comercio-cabecera">
        <h2 id="titulo-promos-comercio">
          <Percent aria-hidden="true" />
          Promociones
        </h2>
        {!lectura && (
          <button type="button" className="boton boton-principal" onClick={() => setNueva(true)} disabled={oficiales.length === 0}>
            <Plus aria-hidden="true" />
            Nueva promoción
          </button>
        )}
      </div>
      <p className="ayuda">Se muestran en un bloque aparte de la comparación, con la etiqueta «Promoción publicada por el comercio».</p>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {!promos ? (
        <Esqueleto alto={100} />
      ) : (
        <>
          {oficiales.length === 0 && !lectura && <p className="ayuda">Publica primero el precio de un producto para crearle una promoción.</p>}
          {vigentes.length === 0 ? (
            <p className="ayuda">No tienes promociones activas ni programadas.</p>
          ) : (
            <ul className="lista-promos">
              {vigentes.map((p) =>
                fila(
                  p,
                  <button type="button" className="boton boton-fantasma" onClick={() => setRetirar(p)} aria-label={`Retirar ${p.descripcion} de ${p.presentacion.descripcion}`}>
                    Retirar
                  </button>,
                ),
              )}
            </ul>
          )}
          {pasadas.length > 0 && (
            <details className="promos-pasadas">
              <summary>Promociones anteriores ({pasadas.length})</summary>
              <ul className="lista-promos">{pasadas.map((p) => fila(p, null))}</ul>
            </details>
          )}
        </>
      )}
      <NuevaPromocionDialogo
        perfilId={perfil.id}
        abierto={nueva}
        oficiales={oficiales}
        cerrar={() => setNueva(false)}
        alCrear={async () => {
          setNueva(false);
          setMensaje({ tipo: 'exito', texto: 'Promoción publicada.' });
          await cargar();
          alCambiar();
        }}
      />
      <Confirmar abierto={retirar !== null} titulo="¿Retirar la promoción?" textoConfirmar="Sí, retirarla" peligrosa alConfirmar={confirmarRetiro} cerrar={() => setRetirar(null)}>
        <p>
          «{retirar?.descripcion}» en {retirar?.presentacion.descripcion} dejará de mostrarse de inmediato. Para volver a ofrecerla tendrás que crearla de nuevo.
        </p>
      </Confirmar>
    </section>
  );
}

const hoy = () => new Date().toLocaleDateString('en-CA');
const masDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toLocaleDateString('en-CA');

/** Fechas del formulario en hora de Colombia (UTC−5): el inicio desde ahora si es hoy y el fin al terminar el día. */
function vigencia(inicio: string, fin: string): { inicio: string; fin: string } {
  const desde = inicio === hoy() ? new Date().toISOString() : `${inicio}T00:00:00-05:00`;
  return { inicio: desde, fin: `${fin}T23:59:59-05:00` };
}

function NuevaPromocionDialogo({
  perfilId,
  abierto,
  oficiales,
  cerrar,
  alCrear,
}: {
  perfilId: string;
  abierto: boolean;
  oficiales: PrecioOficial[];
  cerrar: () => void;
  alCrear: () => Promise<void>;
}) {
  const [presentacionId, setPresentacionId] = useState('');
  const [tipo, setTipo] = useState<NuevaPromocion['tipo']>('descuento_porcentual');
  const [porcentaje, setPorcentaje] = useState('10');
  const [especial, setEspecial] = useState('');
  const [pague, setPague] = useState('2');
  const [lleve, setLleve] = useState('3');
  const [inicio, setInicio] = useState(hoy);
  const [fin, setFin] = useState(() => masDias(14));
  const [condiciones, setCondiciones] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (abierto) {
      setPresentacionId(oficiales[0]?.presentacion.id ?? '');
      setError('');
    }
  }, [abierto, oficiales]);

  const regular = oficiales.find((o) => o.presentacion.id === presentacionId)?.valorCop ?? null;

  const crear = async () => {
    const base = { presentacionId, ...vigencia(inicio, fin), ...(condiciones.trim() ? { condiciones: condiciones.trim() } : {}) };
    const cuerpo: NuevaPromocion =
      tipo === 'descuento_porcentual'
        ? { tipo, porcentaje: Number(porcentaje), ...base }
        : tipo === 'precio_especial'
          ? { tipo, precioEspecialCop: Number(especial), ...base }
          : { tipo, pague: Number(pague), lleve: Number(lleve), ...base };
    try {
      await api(`/comercio/perfiles/${perfilId}/promociones`, { metodo: 'POST', cuerpo });
      await alCrear();
    } catch (e) {
      setError(textoError(e, 'No se pudo crear la promoción.'));
    }
  };

  const vistaPrevia =
    regular === null
      ? null
      : tipo === 'descuento_porcentual' && Number(porcentaje) > 0
        ? `${pesos.format(Math.round(regular * (1 - Number(porcentaje) / 100)))} en lugar de ${pesos.format(regular)}`
        : tipo === 'precio_especial' && Number(especial) > 0
          ? `${pesos.format(Number(especial))} en lugar de ${pesos.format(regular)}`
          : tipo === 'pague_lleve' && Number(lleve) > 0
            ? `Cada unidad sale a ${pesos.format(Math.round((regular * Number(pague)) / Number(lleve)))}`
            : null;

  return (
    <Dialogo abierto={abierto} titulo="Nueva promoción" cerrar={cerrar}>
      <form
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault();
          void crear();
        }}
      >
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="campo">
          <label htmlFor="promo-producto">Producto</label>
          <select id="promo-producto" value={presentacionId} onChange={(e) => setPresentacionId(e.target.value)}>
            {oficiales.map((o) => (
              <option key={o.presentacion.id} value={o.presentacion.id}>
                {o.presentacion.descripcion} ({pesos.format(o.valorCop)})
              </option>
            ))}
          </select>
        </div>
        <fieldset className="segmentado">
          <legend>Tipo de promoción</legend>
          {(
            [
              ['descuento_porcentual', 'Descuento en porcentaje'],
              ['precio_especial', 'Precio especial'],
              ['pague_lleve', 'Pague X lleve Y'],
            ] as const
          ).map(([v, t]) => (
            <label key={v}>
              <input type="radio" name="tipo-promo" checked={tipo === v} onChange={() => setTipo(v)} />
              {t}
            </label>
          ))}
        </fieldset>
        {tipo === 'descuento_porcentual' && (
          <div className="campo">
            <label htmlFor="promo-porcentaje">Descuento (%)</label>
            <input id="promo-porcentaje" type="number" min={1} max={90} value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} />
          </div>
        )}
        {tipo === 'precio_especial' && (
          <div className="campo">
            <label htmlFor="promo-especial">Precio especial en pesos</label>
            <input id="promo-especial" inputMode="numeric" value={especial} onChange={(e) => setEspecial(e.target.value.replace(/\D/g, ''))} />
          </div>
        )}
        {tipo === 'pague_lleve' && (
          <div className="fila-campos">
            <div className="campo">
              <label htmlFor="promo-pague">Pague</label>
              <input id="promo-pague" type="number" min={1} max={9} value={pague} onChange={(e) => setPague(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="promo-lleve">Lleve</label>
              <input id="promo-lleve" type="number" min={2} max={10} value={lleve} onChange={(e) => setLleve(e.target.value)} />
            </div>
          </div>
        )}
        {vistaPrevia && <p className="vista-previa-promo">{vistaPrevia}</p>}
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="promo-inicio">Desde</label>
            <input id="promo-inicio" type="date" min={hoy()} value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="promo-fin">Hasta</label>
            <input id="promo-fin" type="date" min={inicio} value={fin} onChange={(e) => setFin(e.target.value)} />
          </div>
        </div>
        <p className="ayuda">Máximo 60 días. Vence sola al terminar el último día.</p>
        <div className="campo">
          <label htmlFor="promo-condiciones">Condiciones (opcional)</label>
          <input id="promo-condiciones" maxLength={300} placeholder="Hasta agotar existencias" value={condiciones} onChange={(e) => setCondiciones(e.target.value)} />
        </div>
        <div className="dialogo-acciones">
          <button type="button" className="boton boton-secundario" onClick={cerrar}>
            Cancelar
          </button>
          <button type="submit" className="boton boton-principal" disabled={!presentacionId}>
            Publicar promoción
          </button>
        </div>
      </form>
    </Dialogo>
  );
}

/* ---------------- Reclamo ---------------- */

function Reclamo({ abierto, cerrar, alEnviar }: { abierto: boolean; cerrar: () => void; alEnviar: () => Promise<void> }) {
  const [lista, setLista] = useState<Establecimiento[]>([]);
  const [filtro, setFiltro] = useState('');
  const [elegido, setElegido] = useState<Establecimiento | null>(null);
  const [relacion, setRelacion] = useState<'propietario' | 'administrador'>('propietario');
  const [evidencia, setEvidencia] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!abierto) return;
    setElegido(null);
    setEvidencia('');
    setError('');
    api<{ items: Establecimiento[] }>('/establecimientos?limite=200')
      .then((r) => setLista(r.items))
      .catch(() => setError('No se pudo cargar la lista de establecimientos.'));
  }, [abierto]);

  const visibles = lista.filter((e) => e.nombre.toLowerCase().includes(filtro.trim().toLowerCase())).slice(0, 8);

  const enviar = async () => {
    if (!elegido) return;
    try {
      await api('/comercio/reclamos', { metodo: 'POST', cuerpo: { establecimientoId: elegido.id, relacion, evidencia } });
      await alEnviar();
    } catch (e) {
      setError(textoError(e, 'No se pudo enviar el reclamo.'));
    }
  };

  return (
    <Dialogo abierto={abierto} titulo="Reclamar un establecimiento" cerrar={cerrar}>
      <form
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
      >
        {error && <Aviso tipo="error">{error}</Aviso>}
        {!elegido ? (
          <div className="campo">
            <label htmlFor="buscar-local">Nombre de tu negocio</label>
            <input id="buscar-local" type="search" autoComplete="off" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
            <ul className="lista-establecimientos">
              {visibles.map((e) => (
                <li key={e.id}>
                  <button type="button" className="elegible" onClick={() => setElegido(e)}>
                    <span>{e.nombre}</span>
                    <span className="categoria">{e.barrio ?? e.direccion ?? 'Armenia'}</span>
                  </button>
                </li>
              ))}
            </ul>
            {lista.length > 0 && visibles.length === 0 && <p className="ayuda">No aparece. Si tu negocio no está en PrecioJusto, escríbenos desde «Soy el comercio» en cualquier precio.</p>}
          </div>
        ) : (
          <>
            <p className="local-elegido">
              <Store aria-hidden="true" />
              <strong>{elegido.nombre}</strong>
              <button type="button" className="boton boton-fantasma" onClick={() => (setElegido(null), setError(''))}>
                Cambiar
              </button>
            </p>
            <div className="campo">
              <label htmlFor="relacion">Tu relación con el negocio</label>
              <select id="relacion" value={relacion} onChange={(e) => setRelacion(e.target.value as typeof relacion)}>
                <option value="propietario">Soy el propietario</option>
                <option value="administrador">Lo administro</option>
              </select>
            </div>
            <div className="campo">
              <label htmlFor="evidencia">¿Cómo podemos comprobarlo?</label>
              <textarea
                id="evidencia"
                rows={3}
                maxLength={500}
                value={evidencia}
                onChange={(e) => setEvidencia(e.target.value)}
                aria-describedby="evidencia-ayuda"
              />
              <p id="evidencia-ayuda" className="ayuda">
                Por ejemplo, el NIT del RUT o de la cámara de comercio, o una factura de servicios a nombre del negocio. Un moderador lo revisa en máximo 48 horas.
              </p>
            </div>
            <div className="dialogo-acciones">
              <button type="button" className="boton boton-secundario" onClick={cerrar}>
                Cancelar
              </button>
              <button type="submit" className="boton boton-principal" disabled={evidencia.trim().length < 10}>
                Enviar reclamo
              </button>
            </div>
          </>
        )}
      </form>
    </Dialogo>
  );
}
