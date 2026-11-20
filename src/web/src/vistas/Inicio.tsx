import { BadgeCheck, CircleCheck, Clock, EyeOff, Lock, Plus, Scale, Search, ShieldCheck, ShoppingBasket, Store, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { EstadoPrecio, EtiquetaPrecio } from '../componentes';
import { enlace, ir } from '../rutas';
import { crearPintorCarrito } from './carrito';
import { useEscenas } from './escenas';
import { SeccionPlanes } from './Planes';
import './landing.css';

const ATAJOS = ['arroz', 'huevos', 'aceite', 'panela', 'tomate'];

/** Estante ilustrativo: tres etiquetas de arroz; la más barata por kilo se marca. */
const ESTANTE = [
  { tienda: 'Tienda de barrio', barrio: 'Granada, a 300 m', valor: '$ 4.200', unidad: '$ 4.200 por kg', ganadora: true },
  { tienda: 'Supermercado', barrio: 'Centro, a 1,2 km', valor: '$ 21.900', unidad: '$ 4.380 por kg', ganadora: false },
  { tienda: 'Minimercado', barrio: 'La Castellana, a 800 m', valor: '$ 2.300', unidad: '$ 4.600 por kg', ganadora: false },
];

const PASOS: Array<[string, string]> = [
  ['Busca el producto', 'Escribe como hablas: sin tildes o en plural también sirve, como «azucar» o «tomates». Elige tu barrio o usa tu ubicación solo si quieres.'],
  ['Compara de verdad', 'Cada precio se convierte a precio por kilo, litro o unidad, para que la bolsa grande y la pequeña se puedan comparar.'],
  ['Comparte lo que ves', 'Registra el precio de la etiqueta en menos de 15 segundos o confirma el de otra persona. Así la información se mantiene al día.'],
];

const CLAVES = [
  { icono: <ShieldCheck aria-hidden="true" />, titulo: 'Estado visible', texto: '«Vigente» si varias personas lo respaldan; «con advertencia» si es muy distinto a lo habitual o hay reportes con otro precio.' },
  { icono: <Users aria-hidden="true" />, titulo: 'Fuentes independientes', texto: 'Varias cuentas creadas a la vez cuentan como una sola. Un grupo no puede inflar ni hundir el precio de una tienda.' },
  { icono: <Clock aria-hidden="true" />, titulo: 'Fecha de caducidad', texto: 'Los frescos pierden vigencia en días y los empacados en semanas. Un precio viejo nunca se muestra como actual.' },
];

const PREGUNTAS: Array<[string, string]> = [
  ['¿Necesito una cuenta para consultar precios?', 'No. Buscar y comparar es libre. La cuenta, con un seudónimo, solo se pide para registrar precios y confirmar los de otras personas.'],
  [
    '¿De dónde salen los precios?',
    'De personas que los ven en la etiqueta de la tienda y los registran. Cada precio se cruza con los demás reportes del mismo producto y lugar; si es muy distinto o nadie lo confirma, se muestra con advertencia o queda pendiente.',
  ],
  [
    '¿Por qué una tienda aparece primero?',
    'Solo por el criterio que elijas: precio por unidad de medida, distancia o precio más desplazamiento. Ningún comercio puede pagar por subir en la lista, y el criterio siempre está escrito encima de los resultados.',
  ],
  ['¿Guardan mi ubicación?', 'No. Tu ubicación se usa en tu teléfono para sugerir tiendas cercanas y se envía redondeada solo al consultar. Si prefieres, eliges un barrio y listo.'],
  ['¿Qué hago si tengo una tienda y un precio está mal?', 'Abre el precio y toca «Soy el comercio». No necesitas cuenta: el precio queda marcado «en revisión» y un moderador responde en máximo 48 horas.'],
  ['¿Los comercios pagan por aparecer o por salir primero?', 'No. Aparecer, ser verificado y publicar precios oficiales es gratis, y el orden de la comparación nunca depende de un pago. Los planes de pago solo dan más espacio: administrar varios locales y tener más promociones activas a la vez.'],
  ['¿Funciona sin señal?', 'Sí. Si registras un precio sin conexión, se guarda en el teléfono y se envía solo cuando vuelve la señal, sin duplicarse.'],
];

/** Franja de palabras que se desliza en horizontal con el desplazamiento vertical. */
function Marquesina({ filas }: { filas: string[][] }) {
  return (
    <div className="marquesina" data-escena="paso" aria-hidden="true">
      {filas.map((palabras, n) => (
        <div key={n} className={`marquesina-fila marquesina-${n % 2 === 0 ? 'izq' : 'der'}`}>
          {[...palabras, ...palabras].map((p, i) => (
            <span key={i}>
              {p}
              <svg viewBox="0 0 24 24" className="marquesina-etiqueta">
                <path d="M7 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7l-5-7z" />
                <circle cx="7.5" cy="12" r="1.6" />
              </svg>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Inicio() {
  const raiz = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const pintor = useRef<ReturnType<typeof crearPintorCarrito> | null>(null);
  const [texto, setTexto] = useState('');

  useEffect(() => {
    if (!lienzo.current) return;
    const p = crearPintorCarrito(lienzo.current, matchMedia('(prefers-reduced-motion: reduce)').matches);
    pintor.current = p;
    return () => p.destruir();
  }, []);
  const alPintar = useCallback((el: HTMLElement, p: number) => {
    if (el.classList.contains('escena-carrito')) pintor.current?.pintar(p);
  }, []);
  useEscenas(raiz, alPintar);

  const buscar = (e: FormEvent) => {
    e.preventDefault();
    ir('comparar', texto.trim() ? { q: texto.trim() } : undefined);
  };

  return (
    <div className="landing-escenas" ref={raiz}>
      {/* Escena 1: el carrito. Lleno con la portada, los productos salen y quedan convertidos en precios por kilo. */}
      <section className="escena-carrito" data-escena="fija" data-fases="0.26,0.62" aria-labelledby="titulo-inicio">
        <div className="fijo">
          <canvas ref={lienzo} aria-hidden="true" />
          <div className="fase fase-a">
            <p className="ceja">Armenia y el Quindío</p>
            <h1 id="titulo-inicio" className="cartel">
              Sabe cuánto cuesta antes de salir de casa.
            </h1>
            <div className="portada-cuerpo">
              <p className="bajada">Precios de tiendas, minimercados y supermercados de Armenia, reportados por vecinos y confirmados por la comunidad.</p>
              <form className="buscador-heroe" role="search" onSubmit={buscar} data-p-foco="0">
                <Search aria-hidden="true" />
                <label htmlFor="busqueda-inicio" className="oculto-visual">
                  Producto a comparar
                </label>
                <input id="busqueda-inicio" type="search" autoComplete="off" placeholder="Arroz, huevos, aceite…" value={texto} onChange={(e) => setTexto(e.target.value)} />
                <button className="boton boton-principal" type="submit">
                  Comparar
                </button>
              </form>
              <div className="atajos" data-p-foco="0">
                <span>Lo más buscado:</span>
                {ATAJOS.map((a) => (
                  <a key={a} className="chip" href={enlace('comparar', { q: a })}>
                    {a}
                  </a>
                ))}
              </div>
              <ul className="garantia">
                <li>
                  <CircleCheck aria-hidden="true" />
                  Consultar no requiere cuenta
                </li>
                <li>
                  <EyeOff aria-hidden="true" />
                  No guardamos tu ubicación
                </li>
                <li>
                  <Scale aria-hidden="true" />
                  Nadie paga por salir primero
                </li>
              </ul>
            </div>
          </div>

          <div className="fase fase-b">
            <p className="cartel cartel-b">Compara por kilo o por litro, sin trucos de tamaño.</p>
          </div>

          <figure className="fase fase-c estante" aria-label="Ejemplo: arroz comparado por kilo en tres tiendas">
            <figcaption className="estante-titulo">
              <strong className="cartel">Arroz blanco</strong>
              <span>Ordenado por precio por kg</span>
            </figcaption>
            <div className="estante-filas">
              {ESTANTE.map((e, i) => (
                <div key={e.tienda} className={`estante-fila${e.ganadora ? ' ganadora' : ''}`} style={{ '--i': i } as CSSProperties}>
                  <div>
                    <div className="tienda">
                      {e.tienda}
                      {e.ganadora && <span className="insignia-ganadora">Más barato por kilo</span>}
                    </div>
                    <div className="barrio">{e.barrio}</div>
                  </div>
                  <EtiquetaPrecio valor={e.valor} porUnidad={e.unidad} />
                </div>
              ))}
            </div>
            <p className="estante-pie">Ejemplo ilustrativo: presentaciones de 1 kg, 5 kg y 500 g.</p>
          </figure>

          <p className="pista-desliza" aria-hidden="true">
            Desliza
          </p>
          <div className="avance" aria-hidden="true" />
        </div>
      </section>

      <Marquesina filas={[['arroz', 'panela', 'huevos', 'aceite', 'tomate', 'café', 'leche'], ['por kilo', 'por litro', 'por unidad', 'cerca de ti']]} />

      {/* Escena 2: los tres pasos pasan en horizontal mientras se baja. */}
      <section className="escena-pasos" data-escena="fija" aria-labelledby="titulo-pasos">
        <div className="fijo">
          <div className="pista" data-pista>
            <div className="lamina lamina-intro">
              <h2 id="titulo-pasos" className="cartel">
                Así funciona
              </h2>
              <p className="bajada">Tres pasos, pensados para hacerse con una mano mientras recorres la tienda.</p>
            </div>
            <ol className="pasos-cartel">
              {PASOS.map(([titulo, detalle], i) => (
                <li key={titulo} className="lamina">
                  <span className="numero" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3>{titulo}</h3>
                  <p>{detalle}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="avance" aria-hidden="true" />
        </div>
      </section>

      {/* Escena 3: la anatomía de un precio; cada clave se enciende sobre la parte del precio que explica. */}
      <section className="escena-confianza" data-escena="fija" data-fases="0.36,0.68" aria-labelledby="titulo-confianza">
        <div className="fijo">
          <div className="marco confianza">
            <div className="confianza-texto">
              <h2 id="titulo-confianza" className="cartel cartel-m">
                Cada precio te dice cuánto confiar en él
              </h2>
              <p className="bajada">No hay estrellas ni puntajes opacos. Ves de dónde sale el dato y cuándo se vio por última vez.</p>
              <ul className="claves">
                {CLAVES.map((c) => (
                  <li key={c.titulo}>
                    <span className="icono">{c.icono}</span>
                    <div>
                      <h3>{c.titulo}</h3>
                      <p>{c.texto}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <article className="precio-ejemplo" aria-label="Ejemplo de un precio publicado">
              <h3>Supermercado del barrio</h3>
              <p className="lugar">Panela 500 g, barrio Granada</p>
              <div className="fila-precio">
                <EtiquetaPrecio valor="$ 3.100" porUnidad="$ 6.200 por kg" />
                <span className="marca-clave clave-0">
                  <EstadoPrecio estado="vigente" />
                </span>
              </div>
              <div className="datos">
                <span className="dato marca-clave clave-1">
                  <Users aria-hidden="true" />3 fuentes
                </span>
                <span className="dato marca-clave clave-1">
                  <BadgeCheck aria-hidden="true" />2 confirmaciones
                </span>
                <span className="dato marca-clave clave-2">
                  <Clock aria-hidden="true" />
                  visto hace 2 días
                </span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Escena 4: el título se arma desde los dos lados y los principios entran cruzados. */}
      <section className="escena-principios" data-escena="paso" aria-labelledby="titulo-principios">
        <div className="marco">
          <h2 id="titulo-principios" className="cartel cartel-m partido">
            <span className="de-izq">Neutral con las tiendas,</span> <span className="de-der">discreto contigo</span>
          </h2>
          <div className="principios">
            <article className="principio de-izq">
              <Scale className="icono" aria-hidden="true" />
              <h3>El orden no se vende</h3>
              <p>La lista se ordena con una regla pública que tú eliges. La tienda de la esquina y la gran superficie compiten en las mismas condiciones.</p>
              <ul>
                <li>El criterio de orden aparece siempre sobre los resultados.</li>
                <li>Las promociones nunca cambian la posición de un precio.</li>
              </ul>
            </article>
            <article className="principio de-der">
              <Lock className="icono" aria-hidden="true" />
              <h3>Lo mínimo sobre ti</h3>
              <p>Para aportar basta un correo y un seudónimo, que es lo único que otros ven. Puedes ver tus datos o eliminar tu cuenta cuando quieras.</p>
              <ul>
                <li>Tu ubicación no se guarda en ningún servidor.</li>
                <li>Tratamiento de datos según la Ley 1581 de 2012.</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <Marquesina filas={[['tiendas de barrio', 'minimercados', 'supermercados'], ['Armenia', 'Quindío', 'Armenia', 'Quindío']]} />

      {/* Escena 5: comercios. */}
      <section className="escena-comercios" data-escena="paso" aria-labelledby="titulo-comercios">
        <div className="marco comercios-cartel">
          <div>
            <h2 id="titulo-comercios" className="cartel cartel-m">
              ¿Tienes una tienda en Armenia?
            </h2>
            <p className="bajada">Reclama tu establecimiento y publica tus precios y promociones. Gratis para un local; si un precio está mal, también puedes pedir la corrección sin cuenta.</p>
            <a className="boton boton-principal" href={enlace('cuenta', { tipo: 'comercio' })}>
              <Store aria-hidden="true" />
              Crear cuenta de comercio
            </a>
          </div>
          <ul className="lista-comercio">
            <li>
              <CircleCheck aria-hidden="true" />
              Un moderador verifica que el negocio es tuyo
            </li>
            <li>
              <CircleCheck aria-hidden="true" />
              Tu precio oficial se ve de inmediato en la comparación
            </li>
            <li>
              <CircleCheck aria-hidden="true" />
              Promociones en un bloque aparte: nunca compran un mejor puesto
            </li>
          </ul>
        </div>
      </section>

      <div className="escena-planes revelar">
        <SeccionPlanes />
      </div>

      {/* Escena 6: preguntas. El título queda fijo mientras pasan las respuestas. */}
      <section className="escena-preguntas" aria-labelledby="titulo-preguntas">
        <div className="marco preguntas-cartel">
          <h2 id="titulo-preguntas" className="cartel cartel-m">
            Preguntas frecuentes
          </h2>
          <div className="preguntas">
            {PREGUNTAS.map(([p, r]) => (
              <details key={p} className="revelar">
                <summary>
                  {p}
                  <Plus aria-hidden="true" />
                </summary>
                <p>{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <nav className="dock" aria-label="Accesos rápidos">
        <a href={enlace('comparar')} aria-label="Buscar y comparar precios">
          <Search aria-hidden="true" />
        </a>
        <a href={enlace('canasta')} aria-label="Armar mi canasta">
          <ShoppingBasket aria-hidden="true" />
        </a>
      </nav>
    </div>
  );
}
