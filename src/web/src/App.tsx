import { CirclePlus, Gavel, House, MapPinned, Search, ShoppingBasket, Store, UserRound } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { restaurarSesion } from './api';
import { sincronizar } from './cola';
import { refrescarDatosLocales } from './datos-locales';
import { DOCUMENTOS_LEGALES, Logo } from './componentes';
import { enlace, useRuta, type Vista } from './rutas';
import { sesion, useSesion } from './sesion';
import { AvisoInstalar } from './vistas/AvisoInstalar';
import { Canasta } from './vistas/Canasta';
import { Comparar } from './vistas/Comparar';
import { Cuenta } from './vistas/Cuenta';
import { Inicio } from './vistas/Inicio';
import { MiComercio } from './vistas/MiComercio';
import { Moderacion } from './vistas/Moderacion';
import { Pago } from './vistas/Pago';
import { Registrar } from './vistas/Registrar';
import { Tiendas } from './vistas/Tiendas';

export function App() {
  const s = useSesion();
  const ruta = useRuta();
  const [anuncio, setAnuncio] = useState('');

  // Al recuperar la conexión se envían los registros encolados (EC-10).
  useEffect(() => {
    const enviar = async () => {
      void refrescarDatosLocales();
      if (!s) return;
      // Sesión recordada (la app se cerró): se renueva con la cookie antes de enviar la cola.
      if (!sesion.token()) {
        const estado = await restaurarSesion();
        if (estado === 'vencida') setAnuncio('Tu sesión venció. Ingresa de nuevo para enviar los precios pendientes.');
        if (estado !== 'renovada') return;
      }
      const r = await sincronizar().catch(() => null);
      if (r && r.enviados > 0) setAnuncio(`Se enviaron ${r.enviados} precio(s) que estaban pendientes.`);
    };
    const alConectar = () => void enviar();
    alConectar();
    addEventListener('online', alConectar);
    return () => removeEventListener('online', alConectar);
  }, [s]);

  const secciones: Array<[Vista, string, ReactNode]> = [
    ['comparar', 'Comparar', <Search key="i" aria-hidden="true" />],
    ['canasta', 'Canasta', <ShoppingBasket key="i" aria-hidden="true" />],
    ['tiendas', 'Tiendas', <MapPinned key="i" aria-hidden="true" />],
    ...(s?.usuario.rol === 'comercio'
      ? ([['comercio', 'Mi comercio', <Store key="i" aria-hidden="true" />]] as Array<[Vista, string, ReactNode]>)
      : ([['registrar', 'Registrar', <CirclePlus key="i" aria-hidden="true" />]] as Array<[Vista, string, ReactNode]>)),
    ['cuenta', s ? 'Mi cuenta' : 'Cuenta', <UserRound key="i" aria-hidden="true" />],
    ...(s?.usuario.rol === 'moderador' ? ([['moderacion', 'Moderación', <Gavel key="i" aria-hidden="true" />]] as Array<[Vista, string, ReactNode]>) : []),
  ];
  const actual = (v: Vista) => (ruta.vista === v ? 'page' : undefined);
  // La landing usa el escenario oscuro: también la barra, el pie y el fondo del documento.
  const escenario = ruta.vista === 'inicio';
  const tema = escenario ? ' tema-escenario' : '';
  useEffect(() => {
    document.documentElement.classList.toggle('en-landing', escenario);
  }, [escenario]);

  return (
    <>
      <a className="saltar" href="#contenido" onClick={(e) => (e.preventDefault(), document.getElementById('contenido')?.focus())}>
        Saltar al contenido
      </a>
      <header className={`barra${tema}`}>
        <div className="contenedor">
          <Logo />
          <nav className="nav-escritorio" aria-label="Secciones">
            {secciones.map(([v, texto, icono]) => (
              <a key={v} href={enlace(v)} aria-current={actual(v)}>
                {icono}
                {texto}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main id="contenido" tabIndex={-1} className={escenario ? 'landing tema-escenario' : 'app-principal contenedor'}>
        <div role="status" aria-live="polite" className={anuncio ? 'aviso exito anuncio-global' : 'oculto-visual'}>
          {anuncio}
        </div>
        {ruta.vista !== 'inicio' && <AvisoInstalar />}
        {ruta.vista === 'inicio' && <Inicio />}
        {ruta.vista === 'comparar' && <Comparar key={ruta.visita} consultaInicial={ruta.parametros.get('q') ?? ''} />}
        {ruta.vista === 'canasta' && <Canasta />}
        {ruta.vista === 'tiendas' && <Tiendas />}
        {ruta.vista === 'registrar' && <Registrar key={ruta.visita} />}
        {ruta.vista === 'cuenta' && <Cuenta />}
        {ruta.vista === 'moderacion' && s?.usuario.rol === 'moderador' && <Moderacion />}
        {ruta.vista === 'comercio' && (s?.usuario.rol === 'comercio' ? <MiComercio /> : <Cuenta />)}
        {ruta.vista === 'pago' && <Pago key={ruta.visita} parametros={ruta.parametros} />}
      </main>

      <footer className={`pie${tema}`}>
        <div className="contenedor">
          <div>
            <Logo />
            <p style={{ marginTop: '0.75rem' }}>
              Plataforma informativa de precios de Armenia y el Quindío. No vende productos ni intermedia compras; los comercios pueden contratar planes de mayor escala.
            </p>
            <p>Los precios de demostración son datos sintéticos.</p>
          </div>
          <div>
            <h2>Fuentes</h2>
            <p>
              Mapa: © <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>.
            </p>
            <p>Precios mayoristas de referencia: DANE, SIPSA.</p>
          </div>
          <div>
            <h2>Legal</h2>
            <p>
              <a href={DOCUMENTOS_LEGALES.terminos} target="_blank" rel="noreferrer">
                Términos y condiciones de uso
              </a>
            </p>
            <p>
              <a href={DOCUMENTOS_LEGALES.privacidad} target="_blank" rel="noreferrer">
                Política de tratamiento de datos personales
              </a>
            </p>
          </div>
          <div>
            <h2>Proyecto académico</h2>
            <p>Seminario Nuclear 4, Ingeniería de Software. Corporación Universitaria Empresarial Alexander von Humboldt, 2026.</p>
          </div>
        </div>
        {escenario && (
          <div className="contenedor pie-firma-caja">
            <p className="pie-firma" aria-hidden="true">
              PrecioJusto
            </p>
          </div>
        )}
      </footer>

      <nav className={`nav-movil${tema}`} aria-label="Secciones (móvil)">
        <a href="#/" aria-current={actual('inicio')}>
          <House aria-hidden="true" />
          Inicio
        </a>
        {secciones.map(([v, texto, icono]) => (
          <a key={v} href={enlace(v)} aria-current={actual(v)}>
            {icono}
            {texto}
          </a>
        ))}
      </nav>
    </>
  );
}
