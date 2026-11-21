import { useEffect, type RefObject } from 'react';

/**
 * Motor de escenas de la landing. Cada elemento con `data-escena` recibe su avance en la variable CSS `--p` (0 a 1)
 * y el CSS decide qué se mueve, en vertical o en horizontal. Un solo bucle de animación para toda la página.
 *
 * - `data-escena="fija"`: escena anclada (su hijo es sticky); el avance va de 0 a 1 mientras dura el anclaje.
 * - `data-escena="paso"`: escena que pasa por la pantalla; el avance va de 0 (entra por abajo) a 1 (sale por arriba).
 * - `data-fases="0.3,0.6"`: además publica `data-fase` (0, 1, 2…) para activar o desactivar controles.
 * - `data-pista`: pista horizontal; su recorrido sobrante se publica en `--d` (px) para desplazarla con `--p`.
 * - `data-p-foco="0.5"` en un elemento: al enfocarlo con teclado, la página salta a ese avance de su escena.
 */
interface Escena {
  el: HTMLElement;
  fija: boolean;
  p: number;
  fases: number[];
  pista: HTMLElement | null;
}

export function useEscenas(raiz: RefObject<HTMLElement | null>, alPintar?: (el: HTMLElement, p: number) => void) {
  useEffect(() => {
    const contenedor = raiz.current;
    if (!contenedor) return;
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const escenas: Escena[] = Array.from(contenedor.querySelectorAll<HTMLElement>('[data-escena]')).map((el) => ({
      el,
      fija: el.dataset['escena'] === 'fija',
      p: -1,
      fases: (el.dataset['fases'] ?? '').split(',').filter(Boolean).map(Number),
      pista: el.querySelector<HTMLElement>('[data-pista]'),
    }));

    // Revelado de bloques sueltos al entrar en pantalla.
    const revelables = contenedor.querySelectorAll<HTMLElement>('.revelar');
    let io: IntersectionObserver | null = null;
    if (reducir) revelables.forEach((e) => e.classList.add('visible'));
    else {
      io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('visible', e.isIntersecting)), { rootMargin: '-8% 0px -8% 0px' });
      revelables.forEach((e) => io?.observe(e));
    }

    const objetivo = (e: Escena) => {
      const r = e.el.getBoundingClientRect();
      const v = e.fija ? -r.top / Math.max(1, r.height - innerHeight) : (innerHeight - r.top) / (innerHeight + r.height);
      return Math.min(1, Math.max(0, v));
    };

    const publicar = (e: Escena, p: number) => {
      if (Math.abs(p - e.p) < 0.0002) return;
      e.p = p;
      e.el.style.setProperty('--p', p.toFixed(4));
      if (e.fases.length) e.el.dataset['fase'] = String(e.fases.filter((f) => p >= f).length);
      alPintar?.(e.el, p);
    };

    const medir = () => {
      for (const e of escenas) if (e.pista) e.el.style.setProperty('--d', `${Math.max(0, e.pista.scrollWidth - innerWidth)}px`);
      for (const e of escenas) {
        e.p = -1;
        publicar(e, reducir ? 0 : objetivo(e));
      }
    };
    medir();
    addEventListener('resize', medir);

    if (reducir) {
      return () => removeEventListener('resize', medir);
    }

    let raf = 0;
    const bucle = () => {
      for (const e of escenas) {
        const o = objetivo(e);
        // Suavizado: la escena persigue al desplazamiento, como un video que avanza con la rueda.
        const p = Math.abs(o - e.p) < 0.0005 ? o : e.p + (o - e.p) * (e.fija ? 0.14 : 0.2);
        publicar(e, p);
      }
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);

    const alEnfocar = (ev: FocusEvent) => {
      const destino = (ev.target as HTMLElement).closest<HTMLElement>('[data-p-foco]');
      const escena = destino?.closest<HTMLElement>('[data-escena="fija"]');
      const e = escenas.find((x) => x.el === escena);
      if (!destino || !e) return;
      const p = Number(destino.dataset['pFoco']);
      const arriba = e.el.getBoundingClientRect().top + scrollY;
      scrollTo({ top: arriba + p * Math.max(1, e.el.offsetHeight - innerHeight), behavior: 'instant' });
      publicar(e, p);
    };
    contenedor.addEventListener('focusin', alEnfocar);

    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      removeEventListener('resize', medir);
      contenedor.removeEventListener('focusin', alEnfocar);
    };
  }, [raiz, alPintar]);
}
