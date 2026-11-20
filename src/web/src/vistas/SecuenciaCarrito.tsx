import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/**
 * Secuencia del carrito: el desplazamiento recorre los cuadros del video (carrito lleno → los productos salen → carrito vacío)
 * y, encima, cada tramo de texto aparece y se desvanece como las escenas de un video.
 * Los cuadros se pintan en un lienzo; los textos se animan con dos variables CSS (--o y --y), sin volver a renderizar React.
 */
const CUADROS = 120;
const FONDO: [number, number, number] = [12, 33, 25]; // #0c2119, el escenario de la landing

/** [entra desde, visible desde, visible hasta, sale hasta], en fracción del recorrido. */
const TRAMOS: Array<[number, number, number, number]> = [
  [-1, -0.5, 0.1, 0.17],
  [0.17, 0.23, 0.35, 0.41],
  [0.41, 0.47, 0.57, 0.63],
  [0.63, 0.69, 0.78, 0.84],
  [0.84, 0.9, 2, 3],
];

const cuadro = (tipo: 'e' | 'm', i: number) => `/landing/carrito/${tipo}-${String(i + 1).padStart(3, '0')}.webp`;

/** Primero el cuadro inicial y luego cuadros cada vez más cercanos: el recorrido funciona antes de que todo cargue. */
function ordenDeCarga(): number[] {
  const orden: number[] = [0, CUADROS - 1];
  for (const paso of [16, 8, 4, 2, 1]) for (let i = 0; i < CUADROS; i += paso) if (!orden.includes(i)) orden.push(i);
  return orden;
}

function opacidad(p: number, [a, b, c, d]: [number, number, number, number]): number {
  if (p <= a || p >= d) return 0;
  if (p < b) return (p - a) / (b - a);
  if (p <= c) return 1;
  return 1 - (p - c) / (d - c);
}

export function SecuenciaCarrito({ tramos, etiqueta }: { tramos: ReactNode[]; etiqueta: string }) {
  const seccion = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const capas = useRef<Array<HTMLDivElement | null>>([]);
  const avance = useRef<HTMLDivElement>(null);
  const pista = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const sec = seccion.current;
    const cv = lienzo.current;
    const ctx = cv?.getContext('2d');
    if (!sec || !cv || !ctx) return;
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tipo = innerWidth < 900 ? 'm' : 'e';
    const imagenes: Array<HTMLImageElement | null> = Array.from({ length: CUADROS }, () => null);
    let vivo = true;
    let actual = 0;
    let pintado = -1;
    let raf = 0;

    const recorrido = () => Math.max(1, sec.offsetHeight - innerHeight);
    const progreso = () => Math.min(1, Math.max(0, -sec.getBoundingClientRect().top / recorrido()));

    const cercana = (i: number) => {
      for (let d = 0; d < CUADROS; d++) {
        const antes = imagenes[i - d];
        if (antes) return antes;
        const despues = imagenes[i + d];
        if (despues) return despues;
      }
      return null;
    };

    const pintar = (forzar = false) => {
      const i = Math.round(actual * (CUADROS - 1));
      if (i === pintado && !forzar) return;
      const im = cercana(i);
      const W = cv.width;
      const H = cv.height;
      ctx.fillStyle = `rgb(${FONDO.join(' ')})`;
      ctx.fillRect(0, 0, W, H);
      if (!im) return;
      if (imagenes[i]) pintado = i;
      const horizontal = W > H * 1.15;
      // Escritorio: el carrito a la derecha y el texto a la izquierda. Teléfono: el carrito abajo y el texto arriba.
      const escala = horizontal ? Math.min((H * 0.98) / im.height, (W * 0.8) / im.width) : Math.min((W * 1.75) / im.width, (H * 0.56) / im.height);
      const ancho = im.width * escala;
      const alto = im.height * escala;
      const cx = horizontal ? W * (W / H > 1.5 ? 0.64 : 0.68) : W / 2;
      const cy = horizontal ? H * 0.54 : H * 0.72;
      ctx.drawImage(im, cx - ancho / 2, cy - alto / 2, ancho, alto);
      // Viñeta: el fondo beige del video se funde con el escenario verde, como un foco sobre el carrito.
      // Elipse que cabe dentro del cuadro: ningún borde del video queda a la vista.
      const radio = alto * 0.5;
      const g = ctx.createRadialGradient(cx, cy, radio * 0.3, cx, cy, radio);
      g.addColorStop(0, `rgb(${FONDO.join(' ')} / 0)`);
      g.addColorStop(0.45, `rgb(${FONDO.join(' ')} / 0.08)`);
      g.addColorStop(0.8, `rgb(${FONDO.join(' ')} / 0.62)`);
      g.addColorStop(1, `rgb(${FONDO.join(' ')} / 1)`);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1.55, 1);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = g;
      ctx.fillRect(cx - W * 2, -H, W * 4, H * 3);
      ctx.restore();
      // Sombra del lado del texto: asegura el contraste aunque un producto pase por detrás.
      const s = horizontal ? ctx.createLinearGradient(0, 0, W * 0.6, 0) : ctx.createLinearGradient(0, 0, 0, H * 0.62);
      s.addColorStop(0, `rgb(${FONDO.join(' ')} / 0.94)`);
      s.addColorStop(0.55, `rgb(${FONDO.join(' ')} / 0.7)`);
      s.addColorStop(1, `rgb(${FONDO.join(' ')} / 0)`);
      ctx.fillStyle = s;
      ctx.fillRect(0, 0, horizontal ? W * 0.6 : W, horizontal ? H : H * 0.62);
    };

    const aplicarTramos = (p: number) => {
      capas.current.forEach((capa, n) => {
        const tramo = TRAMOS[n];
        if (!capa || !tramo) return;
        const o = opacidad(p, tramo);
        const y = (1 - o) * (p < tramo[1] ? 56 : -56);
        capa.style.setProperty('--o', o.toFixed(3));
        capa.style.setProperty('--y', `${y.toFixed(1)}px`);
        capa.dataset['activa'] = o > 0.5 ? 'si' : 'no';
      });
      avance.current?.style.setProperty('--p', p.toFixed(4));
      pista.current?.style.setProperty('--o', Math.max(0, 1 - p / 0.05).toFixed(3));
    };

    const ajustar = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(cv.clientWidth * dpr);
      cv.height = Math.round(cv.clientHeight * dpr);
      pintar(true);
    };

    const bucle = () => {
      const objetivo = progreso();
      // Suavizado: el cuadro persigue al desplazamiento, como un video que se adelanta con la rueda.
      actual += (objetivo - actual) * 0.14;
      if (Math.abs(objetivo - actual) < 0.0004) actual = objetivo;
      pintar();
      aplicarTramos(actual);
      raf = requestAnimationFrame(bucle);
    };

    // Carga progresiva, seis a la vez. Con movimiento reducido basta el primer cuadro.
    const orden = reducir ? [0] : ordenDeCarga();
    let k = 0;
    const cargar = () => {
      if (!vivo || k >= orden.length) return;
      const i = orden[k++]!;
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        imagenes[i] = im;
        if (Math.abs(i - Math.round(actual * (CUADROS - 1))) <= 8) pintar(true);
        cargar();
      };
      im.onerror = cargar;
      im.src = cuadro(tipo, i);
    };
    for (let j = 0; j < 6; j++) cargar();

    const observador = new ResizeObserver(ajustar);
    observador.observe(cv);
    ajustar();

    if (reducir) {
      return () => {
        vivo = false;
        observador.disconnect();
      };
    }

    // El bucle solo corre mientras la secuencia está en pantalla.
    const visible = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e?.isIntersecting) raf = requestAnimationFrame(bucle);
    });
    visible.observe(sec);
    actual = progreso();
    aplicarTramos(actual);

    // Teclado: al enfocar un enlace de un tramo oculto, el recorrido salta a ese tramo.
    const alEnfocar = (ev: FocusEvent) => {
      const n = capas.current.findIndex((c) => c?.contains(ev.target as Node));
      const tramo = TRAMOS[n];
      if (!tramo || capas.current[n]?.dataset['activa'] === 'si') return;
      const p = Math.min(1, Math.max(0, (Math.max(0, tramo[1]) + Math.min(1, tramo[2])) / 2));
      scrollTo({ top: sec.offsetTop + p * recorrido(), behavior: 'instant' });
      actual = p;
      aplicarTramos(p);
      pintar(true);
    };
    sec.addEventListener('focusin', alEnfocar);

    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      observador.disconnect();
      visible.disconnect();
      sec.removeEventListener('focusin', alEnfocar);
    };
  }, []);

  return (
    <section ref={seccion} className="secuencia" aria-label={etiqueta}>
      <div className="escenario">
        <canvas ref={lienzo} aria-hidden="true" />
        {tramos.map((t, n) => (
          <div
            key={n}
            ref={(el) => {
              capas.current[n] = el;
            }}
            className={`tramo tramo-${n + 1}`}
            data-activa={n === 0 ? 'si' : 'no'}
            style={n === 0 ? undefined : ({ '--o': 0 } as CSSProperties)}
          >
            <div className="contenedor">{t}</div>
          </div>
        ))}
        <p ref={pista} className="pista-desliza" aria-hidden="true">
          Desliza para ver
        </p>
        <div ref={avance} className="avance" aria-hidden="true" />
      </div>
    </section>
  );
}
