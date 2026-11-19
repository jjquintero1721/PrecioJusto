/** Cliente HTTP de la API v1 con renovación transparente del token de acceso. */
import { sesion } from './sesion';

export class ErrorApi extends Error {
  constructor(
    public readonly status: number,
    public readonly problema: { title?: string; detail?: string; errores?: Array<{ campo: string; mensaje: string }>; candidatos?: unknown[] },
  ) {
    super(problema.detail ?? problema.title ?? `Error ${status}`);
  }
}

/** Error de red: el registro se encola para enviarse al recuperar la conexión (EC-10). */
export class SinConexion extends Error {}

/**
 * Renueva el token de acceso con la cookie de renovación. Si el servidor responde que la sesión venció,
 * se cierra la sesión recordada (los precios en cola se conservan y se envían al volver a ingresar).
 */
export async function restaurarSesion(): Promise<'renovada' | 'sin-conexion' | 'vencida'> {
  const r = await fetch('/api/v1/auth/renovar', { method: 'POST', credentials: 'same-origin' }).catch(() => null);
  if (!r) return 'sin-conexion';
  if (!r.ok) {
    if (r.status === 401) sesion.cerrar();
    return 'vencida';
  }
  sesion.actualizarToken(((await r.json()) as { acceso: string }).acceso);
  return 'renovada';
}

const renovar = async () => (await restaurarSesion()) === 'renovada';

export async function api<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown; encabezados?: Record<string, string>; reintento?: boolean } = {}): Promise<T> {
  // Sesión recordada sin token (la app se cerró): se renueva antes de llamar a la API.
  if (!sesion.token() && sesion.activa() && opciones.reintento !== false) await renovar();
  const token = sesion.token();
  let r: Response;
  try {
    r = await fetch(`/api/v1${ruta}`, {
      method: opciones.metodo ?? 'GET',
      credentials: 'same-origin',
      headers: {
        ...(opciones.cuerpo !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...opciones.encabezados,
      },
      body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
    });
  } catch {
    throw new SinConexion('Sin conexión');
  }
  if (r.status === 401 && sesion.activa() && opciones.reintento !== false && (await renovar())) {
    return api<T>(ruta, { ...opciones, reintento: false });
  }
  if (!r.ok) throw new ErrorApi(r.status, (await r.json().catch(() => ({ title: r.statusText }))) as ErrorApi['problema']);
  return (r.status === 204 ? undefined : await r.json()) as T;
}
