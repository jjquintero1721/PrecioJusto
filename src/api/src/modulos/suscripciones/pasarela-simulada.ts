import { createHmac, randomUUID } from 'node:crypto';
import { marcaTarjeta, numeroTarjetaValido } from '@pj/domain';
import type { Config } from '../../comun/config';
import { PasarelaPagos, type Aceptacion, type EstadoTokenNequi, type EstadoTransaccion, type SolicitudTransaccion, type Transaccion } from './pasarela';

/** Datos de prueba publicados por Wompi para su entorno de pruebas; el simulador responde igual. */
const TARJETAS: Record<string, EstadoTransaccion> = { '4242424242424242': 'APPROVED', '4111111111111111': 'DECLINED' };
const NEQUI: Record<string, EstadoTransaccion> = { '3991111111': 'APPROVED', '3992222222': 'DECLINED' };
const BANCOS_PSE: Record<string, EstadoTransaccion> = { '1': 'APPROVED', '2': 'DECLINED' };

interface Carga {
  [clave: string]: string | number | undefined;
}

export class ErrorTarjeta extends Error {}

/**
 * Simulador de la pasarela (ADR-0031): implementa el mismo puerto que Wompi y sus datos de prueba, sin red
 * ni llaves, para la demostración y las pruebas automáticas cuando no hay llaves de Wompi configuradas.
 * Sus tokens e identificadores son firmados y sin estado, de modo que funcionan con varias réplicas de la API.
 */
export class PasarelaSimulada extends PasarelaPagos {
  readonly nombre = 'simulada';

  constructor(private readonly config: Config) {
    super();
  }

  private firmar(texto: string): string {
    return createHmac('sha256', this.config.PAGOS_SECRETO_EVENTOS).update(texto).digest('base64url').slice(0, 22);
  }

  /** Empaqueta datos en un identificador firmado: `prefijo_carga.firma`. */
  private sellar(prefijo: string, carga: Carga): string {
    const cuerpo = Buffer.from(JSON.stringify(carga)).toString('base64url');
    return `${prefijo}_${cuerpo}.${this.firmar(`${prefijo}_${cuerpo}`)}`;
  }

  abrir(prefijo: string, id: string): Carga | null {
    const [base, firma] = id.split('.');
    if (!base?.startsWith(`${prefijo}_`) || firma !== this.firmar(base)) return null;
    try {
      return JSON.parse(Buffer.from(base.slice(prefijo.length + 1), 'base64url').toString()) as Carga;
    } catch {
      return null;
    }
  }

  configuracionNavegador() {
    return { llavePublica: 'pub_sim_demostracion', urlTokenizacion: new URL('/api/v1/pasarela-simulada/v1', this.config.URL_PUBLICA).toString() };
  }

  terminos() {
    // La pasarela de demostración es de PrecioJusto: sus términos y la autorización de datos son los documentos de la plataforma.
    return Promise.resolve({
      tokenAceptacion: 'sim-aceptacion',
      enlaceAceptacion: new URL('/legal/terminos-condiciones.pdf', this.config.URL_PUBLICA).toString(),
      tokenDatosPersonales: 'sim-datos-personales',
      enlaceDatosPersonales: new URL('/legal/politica-tratamiento-datos.pdf', this.config.URL_PUBLICA).toString(),
    });
  }

  bancosPse() {
    return Promise.resolve([
      { codigo: '1', nombre: 'Banco de pruebas que aprueba' },
      { codigo: '2', nombre: 'Banco de pruebas que rechaza' },
    ]);
  }

  /** Equivalente de `POST /tokens/cards` de Wompi, que el navegador llama directamente. */
  tokenizarTarjeta(t: { number: string; cvc: string; exp_month: string; exp_year: string; card_holder: string }): { id: string; brand: string; last_four: string } {
    const numero = String(t.number).replace(/\D/g, '');
    const mes = Number(t.exp_month);
    const anio = 2000 + Number(String(t.exp_year).slice(-2));
    const vence = new Date(Date.UTC(anio, mes, 1));
    if (!numeroTarjetaValido(numero)) throw new ErrorTarjeta('El número de la tarjeta no es válido');
    if (!(mes >= 1 && mes <= 12) || vence <= new Date()) throw new ErrorTarjeta('La fecha de vencimiento no es válida');
    if (!/^\d{3,4}$/.test(String(t.cvc))) throw new ErrorTarjeta('El código de seguridad no es válido');
    if (String(t.card_holder).trim().length < 5) throw new ErrorTarjeta('El nombre del titular no es válido');
    const marca = marcaTarjeta(numero);
    const id = this.sellar('tok_sim', { tipo: 'CARD', u: numero.slice(-4), m: marca, r: TARJETAS[numero] ?? 'ERROR' });
    return { id, brand: marca, last_four: numero.slice(-4) };
  }

  crearFuente(f: Aceptacion & { tipo: 'CARD' | 'NEQUI'; token: string; correo: string }): Promise<string> {
    const carga = this.abrir(f.tipo === 'CARD' ? 'tok_sim' : 'nequi_sim', f.token);
    if (!carga) return Promise.reject(new Error('Token inválido'));
    return Promise.resolve(this.sellar('src_sim', { ...carga, tipo: f.tipo }));
  }

  tokenizarNequi(telefono: string): Promise<{ id: string; estado: EstadoTokenNequi }> {
    const r = NEQUI[telefono] ?? 'DECLINED';
    const estado: EstadoTokenNequi = r === 'APPROVED' ? 'APPROVED' : 'DECLINED';
    return Promise.resolve({ id: this.sellar('nequi_sim', { tipo: 'NEQUI', tel: telefono, r }), estado });
  }

  estadoTokenNequi(id: string): Promise<EstadoTokenNequi> {
    return Promise.resolve(this.abrir('nequi_sim', id)?.['r'] === 'APPROVED' ? 'APPROVED' : 'DECLINED');
  }

  private resultado(s: SolicitudTransaccion): EstadoTransaccion {
    const m = s.metodo;
    if (m.tipo === 'CARD') return (this.abrir('tok_sim', m.token)?.['r'] as EstadoTransaccion | undefined) ?? 'ERROR';
    if (m.tipo === 'FUENTE') return (this.abrir('src_sim', m.fuenteId)?.['r'] as EstadoTransaccion | undefined) ?? 'ERROR';
    if (m.tipo === 'NEQUI') return NEQUI[m.telefono] ?? 'ERROR';
    return 'PENDING';
  }

  crearTransaccion(s: SolicitudTransaccion): Promise<Transaccion> {
    const estado = this.resultado(s);
    const banco = s.metodo.tipo === 'PSE' ? s.metodo.banco : undefined;
    const id = this.sellar('sim', { r: estado, ref: s.referencia, monto: s.montoCentavos, moneda: s.moneda, banco, n: randomUUID().slice(0, 8) });
    const urlPagoAsincrono = banco ? new URL(`/api/v1/pasarela-simulada/pse?transaccion=${encodeURIComponent(id)}`, this.config.URL_PUBLICA).toString() : null;
    return Promise.resolve({ id, referencia: s.referencia, estado, montoCentavos: s.montoCentavos, moneda: s.moneda, urlPagoAsincrono });
  }

  consultarTransaccion(id: string): Promise<Transaccion | null> {
    const c = this.abrir('sim', id);
    if (!c) return Promise.resolve(null);
    return Promise.resolve({ id, referencia: String(c['ref']), estado: c['r'] as EstadoTransaccion, montoCentavos: Number(c['monto']), moneda: String(c['moneda']) });
  }

  /** Resultado que daría el banco de pruebas de PSE al confirmar (código 1 aprueba, 2 rechaza). */
  resultadoPse(id: string): Transaccion | null {
    const c = this.abrir('sim', id);
    if (!c || c['banco'] === undefined) return null;
    return { id, referencia: String(c['ref']), estado: BANCOS_PSE[String(c['banco'])] ?? 'ERROR', montoCentavos: Number(c['monto']), moneda: String(c['moneda']) };
  }
}
