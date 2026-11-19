import { Download, X } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Evento que Chrome, Edge y Android disparan cuando la PWA se puede instalar. */
interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const CLAVE = 'pj.instalar.descartado';
const esIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const descartado = () => {
  try {
    return localStorage.getItem(CLAVE) === 'si';
  } catch {
    return false;
  }
};

/**
 * Ofrece instalar la app (PWA) para registrar precios sin señal (EC-10). En Chrome y Android usa el
 * diálogo del navegador; en iPhone, que no lo tiene, muestra cómo agregarla a la pantalla de inicio.
 */
export function AvisoInstalar() {
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);
  const [visible, setVisible] = useState(() => !instalada() && !descartado() && esIos());

  useEffect(() => {
    const alPoder = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalacion);
      if (!instalada() && !descartado()) setVisible(true);
    };
    const alInstalar = () => setVisible(false);
    addEventListener('beforeinstallprompt', alPoder);
    addEventListener('appinstalled', alInstalar);
    return () => {
      removeEventListener('beforeinstallprompt', alPoder);
      removeEventListener('appinstalled', alInstalar);
    };
  }, []);

  if (!visible) return null;

  const cerrar = () => {
    setVisible(false);
    try {
      localStorage.setItem(CLAVE, 'si');
    } catch {
      /* preferencia opcional */
    }
  };

  const instalar = async () => {
    if (!evento) return;
    await evento.prompt();
    if ((await evento.userChoice).outcome === 'accepted') setVisible(false);
    setEvento(null);
  };

  return (
    <aside className="aviso-instalar" aria-label="Instalar la app">
      <Download aria-hidden="true" />
      <p>
        {evento ? (
          <>Instala PrecioJusto en tu teléfono para registrar precios aunque no tengas señal en la tienda.</>
        ) : (
          <>
            Para usar PrecioJusto sin señal, agrégala a tu pantalla de inicio: toca <strong>Compartir</strong> y luego <strong>Agregar a inicio</strong>.
          </>
        )}
      </p>
      {evento && (
        <button type="button" className="boton boton-principal" onClick={() => void instalar()}>
          Instalar
        </button>
      )}
      <button type="button" className="cerrar-dialogo" onClick={cerrar} aria-label="No mostrar de nuevo">
        <X aria-hidden="true" />
      </button>
    </aside>
  );
}
