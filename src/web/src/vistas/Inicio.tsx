import { BadgeCheck, CircleCheck, Clock, Lock, MapPinned, Plus, Scale, Search, ShieldCheck, ShoppingBasket, Store, Users } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { EstadoPrecio, EtiquetaPrecio } from '../componentes';
import { enlace, ir } from '../rutas';
import { SeccionPlanes } from './Planes';
import { SecuenciaCarrito } from './SecuenciaCarrito';
import './landing.css';

const ATAJOS = ['arroz', 'huevos', 'aceite', 'panela', 'tomate'];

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

/** Las secciones posteriores a la secuencia aparecen al entrar en pantalla y se desvanecen al salir, como escenas. */
function useRevelar() {
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const elementos = raiz.current?.querySelectorAll<HTMLElement>('.revelar');
    if (!elementos || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      elementos?.forEach((e) => e.classList.add('visible'));
      return;
    }
    const io = new IntersectionObserver((entradas) => entradas.forEach((e) => e.target.classList.toggle('visible', e.isIntersecting)), { rootMargin: '-10% 0px -10% 0px' });
    elementos.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return raiz;
}

function Buscador() {
  const [texto, setTexto] = useState('');
  const buscar = (e: FormEvent) => {
    e.preventDefault();
    ir('comparar', texto.trim() ? { q: texto.trim() } : undefined);
  };
  return (
    <>
      <form className="buscador-heroe" role="search" onSubmit={buscar}>
        <Search aria-hidden="true" />
        <label htmlFor="busqueda-inicio" className="oculto-visual">
          Producto a comparar
        </label>
        <input id="busqueda-inicio" type="search" autoComplete="off" placeholder="Arroz, huevos, aceite…" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button className="boton boton-principal" type="submit">
          Comparar
        </button>
      </form>
      <div className="atajos">
        <span>Lo más buscado:</span>
        {ATAJOS.map((a) => (
          <a key={a} className="chip" href={enlace('comparar', { q: a })}>
            {a}
          </a>
        ))}
      </div>
    </>
  );
}

/** Las cinco escenas que acompañan al carrito: lleno, los productos suben, vuelan, salen y queda vacío. */
const ESCENAS: ReactNode[] = [
  <div key="1" className="tramo-texto">
    <h1 id="titulo-inicio">Sabe cuánto cuesta antes de salir de casa.</h1>
    <p className="bajada">Precios de tiendas, minimercados y supermercados de Armenia, reportados por vecinos y confirmados por la comunidad.</p>
    <Buscador />
  </div>,
  <div key="2" className="tramo-texto">
    <h2>Lo grande y lo pequeño, por kilo.</h2>
    <p className="bajada">Cada precio se convierte a precio por kilo, litro o unidad. Así la bolsa de 5 kg y la de 500 g se comparan de verdad.</p>
    <div className="tramo-evidencia">
      <EtiquetaPrecio valor="$ 21.900" porUnidad="$ 4.380 por kg" />
      <span>Arroz blanco, bolsa de 5 kg</span>
    </div>
  </div>,
  <div key="3" className="tramo-texto">
    <h2>Precios que ven tus vecinos.</h2>
    <p className="bajada">Personas de Armenia registran la etiqueta que ven en la tienda. Cada precio dice cuántas fuentes lo respaldan y cuándo se vio por última vez.</p>
    <ul className="tramo-datos">
      <li>
        <Users aria-hidden="true" />3 fuentes
      </li>
      <li>
        <BadgeCheck aria-hidden="true" />2 confirmaciones
      </li>
      <li>
        <Clock aria-hidden="true" />
        visto hace 2 días
      </li>
    </ul>
  </div>,
  <div key="4" className="tramo-texto">
    <h2>Llena la canasta donde sale más barata.</h2>
    <p className="bajada">Agrega tu lista de mercado y mira cuánto cuesta completa en cada tienda cercana, con lo que falta en cada una.</p>
    <a className="boton boton-guadua" href={enlace('canasta')}>
      <ShoppingBasket aria-hidden="true" />
      Armar mi canasta
    </a>
  </div>,
  <div key="5" className="tramo-texto">
    <h2>Nadie paga por salir primero.</h2>
    <p className="bajada">El orden lo pone la regla que tú eliges: precio por unidad, distancia o precio más desplazamiento.</p>
    <div className="tramo-acciones">
      <a className="boton boton-guadua" href={enlace('comparar')}>
        <Search aria-hidden="true" />
        Comparar precios
      </a>
      <a className="boton boton-secundario" href={enlace('tiendas')}>
        <MapPinned aria-hidden="true" />
        Ver tiendas
      </a>
    </div>
  </div>,
];

export function Inicio() {
  const resto = useRevelar();

  return (
    <>
      <SecuenciaCarrito etiqueta="Presentación de PrecioJusto" tramos={ESCENAS} />

      <div className="landing-resto" ref={resto}>
        <section className="seccion" aria-labelledby="titulo-pasos">
          <div className="contenedor revelar">
            <h2 id="titulo-pasos">Así funciona</h2>
            <p className="introduccion">Tres pasos, pensados para hacerse con una mano mientras recorres la tienda.</p>
            <ol className="pasos">
              <li>
                <h3>Busca el producto</h3>
                <p>Escribe como hablas: sin tildes o en plural también sirve, como «azucar» o «tomates». Elige tu barrio o usa tu ubicación solo si quieres.</p>
              </li>
              <li>
                <h3>Compara de verdad</h3>
                <p>Cada precio se convierte a precio por kilo, litro o unidad, para que la bolsa grande y la pequeña se puedan comparar.</p>
              </li>
              <li>
                <h3>Comparte lo que ves</h3>
                <p>Registra el precio de la etiqueta en menos de 15 segundos o confirma el de otra persona. Así la información se mantiene al día.</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="seccion" aria-labelledby="titulo-confianza">
          <div className="contenedor revelar">
            <h2 id="titulo-confianza">Cada precio te dice cuánto confiar en él</h2>
            <p className="introduccion">No hay estrellas ni puntajes opacos. Ves de dónde sale el dato y cuándo se vio por última vez.</p>
            <div className="anatomia">
              <article className="precio-ejemplo" aria-label="Ejemplo de un precio publicado">
                <h3>Supermercado del barrio</h3>
                <p className="lugar">Panela 500 g, barrio Granada</p>
                <div className="fila-precio">
                  <EtiquetaPrecio valor="$ 3.100" porUnidad="$ 6.200 por kg" />
                  <EstadoPrecio estado="vigente" />
                </div>
                <div className="datos">
                  <span className="dato">
                    <Users aria-hidden="true" />3 fuentes
                  </span>
                  <span className="dato">
                    <BadgeCheck aria-hidden="true" />2 confirmaciones
                  </span>
                  <span className="dato">
                    <Clock aria-hidden="true" />
                    visto hace 2 días
                  </span>
                </div>
              </article>
              <ul className="claves">
                <li>
                  <span className="icono">
                    <ShieldCheck aria-hidden="true" />
                  </span>
                  <div>
                    <h3>Estado visible</h3>
                    <p>«Vigente» si varias personas lo respaldan; «con advertencia» si es muy distinto a lo habitual o hay reportes con otro precio.</p>
                  </div>
                </li>
                <li>
                  <span className="icono">
                    <Users aria-hidden="true" />
                  </span>
                  <div>
                    <h3>Fuentes independientes</h3>
                    <p>Varias cuentas creadas a la vez cuentan como una sola. Un grupo no puede inflar ni hundir el precio de una tienda.</p>
                  </div>
                </li>
                <li>
                  <span className="icono">
                    <Clock aria-hidden="true" />
                  </span>
                  <div>
                    <h3>Fecha de caducidad</h3>
                    <p>Los frescos pierden vigencia en días y los empacados en semanas. Un precio viejo nunca se muestra como actual.</p>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="seccion" aria-labelledby="titulo-principios">
          <div className="contenedor revelar">
            <h2 id="titulo-principios">Neutral con las tiendas, discreto contigo</h2>
            <div className="principios">
              <article className="principio">
                <Scale className="icono" aria-hidden="true" />
                <h3>El orden no se vende</h3>
                <p>La lista se ordena con una regla pública que tú eliges. La tienda de la esquina y la gran superficie compiten en las mismas condiciones.</p>
                <ul>
                  <li>El criterio de orden aparece siempre sobre los resultados.</li>
                  <li>Las promociones nunca cambian la posición de un precio.</li>
                </ul>
              </article>
              <article className="principio">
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

        <section className="seccion" aria-labelledby="titulo-comercios">
          <div className="contenedor revelar">
            <div className="comercios">
              <div>
                <h2 id="titulo-comercios">¿Tienes una tienda en Armenia?</h2>
                <p>Reclama tu establecimiento y publica tus precios y promociones. Gratis para un local; si un precio está mal, también puedes pedir la corrección sin cuenta.</p>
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
          </div>
        </section>

        <div className="revelar">
          <SeccionPlanes />
        </div>

        <section className="seccion" aria-labelledby="titulo-preguntas">
          <div className="contenedor revelar">
            <h2 id="titulo-preguntas">Preguntas frecuentes</h2>
            <div className="preguntas">
              {PREGUNTAS.map(([p, r]) => (
                <details key={p}>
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
      </div>
    </>
  );
}
