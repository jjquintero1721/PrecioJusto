/**
 * Pintor de la secuencia del carrito: 120 cuadros del video (carrito lleno → los productos salen → carrito vacío)
 * dibujados en un lienzo según el avance de la escena. El fondo beige del video se funde con el verde del escenario.
 * La posición y el tamaño del carrito también cambian con el avance: a un lado, al centro y de nuevo a un lado.
 */
const CUADROS = 120;
const FONDO = '18 55 42'; // #12372a, el lienzo de la landing

/** Puntos de la coreografía: avance, centro (fracción del ancho y del alto) y alto del cuadro (fracción del alto). */
type Punto = [p: number, x: number, y: number, alto: number];
const ESCRITORIO: Punto[] = [
  [0, 0.74, 0.77, 0.52],
  [0.24, 0.74, 0.77, 0.52],
  [0.36, 0.55, 0.66, 0.8],
  [0.58, 0.55, 0.66, 0.8],
  [0.7, 0.68, 0.62, 0.76],
  [1, 0.68, 0.62, 0.76],
];
// En el teléfono el carrito queda completo entre el texto y la barra inferior (que ocupa el último 8 % del alto).
const TELEFONO: Punto[] = [
  [0, 0.5, 0.79, 0.25],
  [0.24, 0.5, 0.79, 0.25],
  [0.36, 0.5, 0.6, 0.46],
  [0.58, 0.5, 0.6, 0.46],
  [0.7, 0.5, 0.79, 0.28],
  [1, 0.5, 0.79, 0.28],
];
// Teléfonos bajitos: no hay espacio bajo el texto; el carrito entra desde abajo cuando la portada se va
// y vuelve a salir cuando aparece el estante.
const TELEFONO_CORTO: Punto[] = [
  [0, 0.5, 1.3, 0.25],
  [0.22, 0.5, 1.3, 0.25],
  [0.36, 0.5, 0.6, 0.46],
  [0.58, 0.5, 0.6, 0.46],
  [0.7, 0.5, 1.3, 0.28],
  [1, 0.5, 1.3, 0.28],
];

const suave = (t: number) => t * t * (3 - 2 * t);

function ubicar(puntos: Punto[], p: number): [number, number, number] {
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1]!;
    const b = puntos[i]!;
    if (p <= b[0]) {
      const t = suave(Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0] || 1))));
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
    }
  }
  const u = puntos[puntos.length - 1]!;
  return [u[1], u[2], u[3]];
}

/** Primero el cuadro inicial y el final, luego cuadros cada vez más cercanos: el recorrido funciona antes de que todo cargue. */
function ordenDeCarga(): number[] {
  const orden: number[] = [0, CUADROS - 1];
  for (const paso of [16, 8, 4, 2, 1]) for (let i = 0; i < CUADROS; i += paso) if (!orden.includes(i)) orden.push(i);
  return orden;
}

export function crearPintorCarrito(cv: HTMLCanvasElement, soloPrimero: boolean) {
  const ctx = cv.getContext('2d');
  const tipo = innerWidth < 900 ? 'm' : 'e';
  const imagenes: Array<HTMLImageElement | null> = Array.from({ length: CUADROS }, () => null);
  let p = 0;
  let vivo = true;

  const cercana = (i: number) => {
    for (let d = 0; d < CUADROS; d++) {
      const antes = imagenes[i - d];
      if (antes) return antes;
      const despues = imagenes[i + d];
      if (despues) return despues;
    }
    return null;
  };

  const pintar = (avance = p) => {
    p = avance;
    if (!ctx) return;
    const W = cv.width;
    const H = cv.height;
    ctx.fillStyle = `rgb(${FONDO})`;
    ctx.fillRect(0, 0, W, H);
    const im = cercana(Math.round(p * (CUADROS - 1)));
    if (!im) return;
    const horizontal = W > H * 1.1;
    const [fx, fy, fa] = ubicar(horizontal ? ESCRITORIO : H / W < 2 ? TELEFONO_CORTO : TELEFONO, p);
    const escala = Math.min((H * fa) / im.height, (W * (horizontal ? 0.95 : 1.8)) / im.width);
    const ancho = im.width * escala;
    const alto = im.height * escala;
    const cx = W * fx;
    const cy = H * fy;
    ctx.drawImage(im, cx - ancho / 2, cy - alto / 2, ancho, alto);
    // Elipse que cabe dentro del cuadro: el beige se funde con el verde y ningún borde del video queda a la vista.
    const radio = alto * 0.5;
    const g = ctx.createRadialGradient(cx, cy, radio * 0.25, cx, cy, radio);
    g.addColorStop(0, `rgb(${FONDO} / 0)`);
    g.addColorStop(0.45, `rgb(${FONDO} / 0.1)`);
    g.addColorStop(0.8, `rgb(${FONDO} / 0.66)`);
    g.addColorStop(1, `rgb(${FONDO} / 1)`);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.55, 1);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = g;
    ctx.fillRect(cx - W * 2, -H, W * 4, H * 3);
    ctx.restore();
    // Sombras del lado del texto (arriba y, en escritorio, a la izquierda): el texto siempre conserva el contraste.
    const arriba = ctx.createLinearGradient(0, 0, 0, H * (horizontal ? 0.45 : 0.62));
    arriba.addColorStop(0, `rgb(${FONDO} / 0.92)`);
    arriba.addColorStop(0.6, `rgb(${FONDO} / 0.6)`);
    arriba.addColorStop(1, `rgb(${FONDO} / 0)`);
    ctx.fillStyle = arriba;
    ctx.fillRect(0, 0, W, H * (horizontal ? 0.45 : 0.62));
    if (horizontal) {
      const izquierda = ctx.createLinearGradient(0, 0, W * 0.55, 0);
      izquierda.addColorStop(0, `rgb(${FONDO} / 0.9)`);
      izquierda.addColorStop(0.6, `rgb(${FONDO} / 0.55)`);
      izquierda.addColorStop(1, `rgb(${FONDO} / 0)`);
      ctx.fillStyle = izquierda;
      ctx.fillRect(0, 0, W * 0.55, H);
    }
  };

  const ajustar = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(cv.clientWidth * dpr);
    cv.height = Math.round(cv.clientHeight * dpr);
    pintar();
  };
  const observador = new ResizeObserver(ajustar);
  observador.observe(cv);

  // Carga progresiva, seis a la vez. Con movimiento reducido basta el primer cuadro.
  const orden = soloPrimero ? [0] : ordenDeCarga();
  let k = 0;
  const cargar = () => {
    if (!vivo || k >= orden.length) return;
    const i = orden[k++]!;
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      imagenes[i] = im;
      if (Math.abs(i - Math.round(p * (CUADROS - 1))) <= 8) pintar();
      cargar();
    };
    im.onerror = cargar;
    im.src = `/landing/carrito/${tipo}-${String(i + 1).padStart(3, '0')}.webp`;
  };
  for (let j = 0; j < 6; j++) cargar();

  return {
    pintar,
    destruir: () => {
      vivo = false;
      observador.disconnect();
    },
  };
}
