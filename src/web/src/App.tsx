import { useEffect, useState } from 'react';
import { sincronizar } from './cola';
import { useSesion } from './sesion';
import { Comparar } from './vistas/Comparar';
import { Cuenta } from './vistas/Cuenta';
import { Moderacion } from './vistas/Moderacion';
import { Registrar } from './vistas/Registrar';

type Vista = 'comparar' | 'registrar' | 'cuenta' | 'moderacion';

export function App() {
  const s = useSesion();
  const [vista, setVista] = useState<Vista>(() => (location.hash.slice(1) as Vista) || 'comparar');
  const [anuncio, setAnuncio] = useState('');

  useEffect(() => {
    const alCambiar = () => setVista((location.hash.slice(1) as Vista) || 'comparar');
    addEventListener('hashchange', alCambiar);
    return () => removeEventListener('hashchange', alCambiar);
  }, []);

  // Al recuperar la conexión se envían los registros encolados (EC-10).
  useEffect(() => {
    const enviar = async () => {
      if (!s) return;
      const r = await sincronizar().catch(() => null);
      if (r && r.enviados > 0) setAnuncio(`Se enviaron ${r.enviados} precio(s) que estaban pendientes.`);
    };
    const alConectar = () => void enviar();
    alConectar();
    addEventListener('online', alConectar);
    return () => removeEventListener('online', alConectar);
  }, [s]);

  const pestanas: Array<[Vista, string]> = [
    ['comparar', 'Comparar'],
    ['registrar', 'Registrar precio'],
    ['cuenta', s ? 'Mi cuenta' : 'Ingresar'],
    ...(s?.usuario.rol === 'moderador' ? ([['moderacion', 'Moderación']] as Array<[Vista, string]>) : []),
  ];

  return (
    <>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="barra">
        <h1>PrecioJusto</h1>
        <p>Precios de tiendas y supermercados de Armenia, reportados por la comunidad</p>
      </header>
      <nav className="pestanas" aria-label="Secciones">
        {pestanas.map(([id, texto]) => (
          <button key={id} aria-current={vista === id ? 'page' : undefined} onClick={() => (location.hash = id)}>
            {texto}
          </button>
        ))}
      </nav>
      <main id="contenido" tabIndex={-1}>
        <p role="status" aria-live="polite" className={anuncio ? 'aviso exito' : 'oculto-visual'}>
          {anuncio}
        </p>
        {vista === 'comparar' && <Comparar />}
        {vista === 'registrar' && <Registrar />}
        {vista === 'cuenta' && <Cuenta />}
        {vista === 'moderacion' && s?.usuario.rol === 'moderador' && <Moderacion />}
      </main>
      <footer className="pie">
        Plataforma informativa: no vende ni cobra. Los datos de demostración son sintéticos. Mapa: ©{' '}
        <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>. Precios mayoristas de referencia: DANE, SIPSA.
      </footer>
    </>
  );
}
