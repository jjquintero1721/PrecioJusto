import { Logger } from '@nestjs/common';
import type { Config } from '../../comun/config';
import {
  firmaIntegridad,
  PasarelaPagos,
  type Aceptacion,
  type EstadoTokenNequi,
  type EstadoTransaccion,
  type SolicitudTransaccion,
  type Terminos,
  type Transaccion,
} from './pasarela';

const ESPERA_MS = 10_000;
const VIGENCIA_TERMINOS_MS = 10 * 60_000;

interface TransaccionWompi {
  id: string;
  reference: string;
  status: EstadoTransaccion;
  amount_in_cents: number;
  currency: string;
  payment_method?: { extra?: { async_payment_url?: string } };
}

export class ErrorPasarela extends Error {}

/**
 * Adaptador de la API de Wompi en su entorno de pruebas (ADR-0031). Usa la llave pública para los
 * términos, los bancos PSE y los tokens de Nequi, y la llave privada para fuentes de pago y transacciones.
 * La configuración solo acepta llaves `pub_test_` y `prv_test_` (R-10).
 */
export class PasarelaWompi extends PasarelaPagos {
  readonly nombre = 'wompi';
  private readonly log = new Logger('PasarelaWompi');
  private cacheTerminos: { valor: Terminos; hasta: number } | null = null;

  constructor(private readonly config: Config) {
    super();
  }

  private async pedir<T>(metodo: 'GET' | 'POST', ruta: string, llave: 'publica' | 'privada', cuerpo?: unknown, encabezados: Record<string, string> = {}): Promise<T> {
    const clave = llave === 'publica' ? this.config.WOMPI_LLAVE_PUBLICA : this.config.WOMPI_LLAVE_PRIVADA;
    const r = await fetch(`${this.config.WOMPI_URL_API}${ruta}`, {
      method: metodo,
      headers: { authorization: `Bearer ${clave ?? ''}`, 'content-type': 'application/json', ...encabezados },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    const datos = (await r.json().catch(() => ({}))) as { data?: T; error?: { reason?: string; messages?: unknown } };
    if (!r.ok || !datos.data) {
      this.log.warn(`${metodo} ${ruta}: HTTP ${r.status} ${JSON.stringify(datos.error ?? {})}`);
      throw new ErrorPasarela(datos.error?.reason ?? `La pasarela respondió ${r.status}`);
    }
    return datos.data;
  }

  configuracionNavegador() {
    return { llavePublica: this.config.WOMPI_LLAVE_PUBLICA ?? '', urlTokenizacion: this.config.WOMPI_URL_API };
  }

  async terminos(): Promise<Terminos> {
    if (this.cacheTerminos && this.cacheTerminos.hasta > Date.now()) return this.cacheTerminos.valor;
    type Contrato = { acceptance_token: string; permalink: string };
    const d = await this.pedir<{ presigned_acceptance: Contrato; presigned_personal_data_auth: Contrato }>('GET', '/merchants/info', 'publica', undefined, {
      'x-merchant-public-key': this.config.WOMPI_LLAVE_PUBLICA ?? '',
    });
    const valor = {
      tokenAceptacion: d.presigned_acceptance.acceptance_token,
      enlaceAceptacion: d.presigned_acceptance.permalink,
      tokenDatosPersonales: d.presigned_personal_data_auth.acceptance_token,
      enlaceDatosPersonales: d.presigned_personal_data_auth.permalink,
    };
    this.cacheTerminos = { valor, hasta: Date.now() + VIGENCIA_TERMINOS_MS };
    return valor;
  }

  async bancosPse() {
    const d = await this.pedir<Array<{ financial_institution_code: string; financial_institution_name: string }>>('GET', '/pse/financial_institutions', 'publica');
    return d.map((b) => ({ codigo: b.financial_institution_code, nombre: b.financial_institution_name }));
  }

  async crearFuente(f: Aceptacion & { tipo: 'CARD' | 'NEQUI'; token: string; correo: string }): Promise<string> {
    const d = await this.pedir<{ id: number | string }>('POST', '/payment_sources', 'privada', {
      type: f.tipo,
      token: f.token,
      customer_email: f.correo,
      acceptance_token: f.tokenAceptacion,
      accept_personal_auth: f.tokenDatosPersonales,
    });
    return String(d.id);
  }

  async tokenizarNequi(telefono: string) {
    const d = await this.pedir<{ id: string; status: EstadoTokenNequi }>('POST', '/tokens/nequi', 'publica', { phone_number: telefono });
    return { id: d.id, estado: d.status };
  }

  async estadoTokenNequi(id: string): Promise<EstadoTokenNequi> {
    return (await this.pedir<{ status: EstadoTokenNequi }>('GET', `/tokens/nequi/${encodeURIComponent(id)}`, 'publica')).status;
  }

  async crearTransaccion(s: SolicitudTransaccion): Promise<Transaccion> {
    const m = s.metodo;
    const cuerpo: Record<string, unknown> = {
      amount_in_cents: s.montoCentavos,
      currency: s.moneda,
      customer_email: s.correo,
      reference: s.referencia,
      signature: firmaIntegridad(s.referencia, s.montoCentavos, s.moneda, this.config.WOMPI_SECRETO_INTEGRIDAD ?? ''),
      acceptance_token: s.tokenAceptacion,
      accept_personal_auth: s.tokenDatosPersonales,
      redirect_url: s.urlRetorno,
    };
    if (m.tipo === 'CARD') cuerpo['payment_method'] = { type: 'CARD', token: m.token, installments: 1 };
    else if (m.tipo === 'FUENTE') {
      cuerpo['payment_source_id'] = Number(m.fuenteId);
      if (m.tipoFuente === 'CARD') cuerpo['payment_method'] = { installments: 1 };
    } else if (m.tipo === 'NEQUI') cuerpo['payment_method'] = { type: 'NEQUI', phone_number: m.telefono };
    else {
      cuerpo['payment_method'] = {
        type: 'PSE',
        user_type: m.tipoPersona,
        user_legal_id_type: m.tipoDocumento,
        user_legal_id: m.documento,
        financial_institution_code: m.banco,
        payment_description: s.descripcion.slice(0, 64),
      };
      cuerpo['customer_data'] = { phone_number: m.telefono, full_name: m.nombre };
    }
    return this.aTransaccion(await this.pedir<TransaccionWompi>('POST', '/transactions', 'privada', cuerpo));
  }

  async consultarTransaccion(id: string): Promise<Transaccion | null> {
    try {
      return this.aTransaccion(await this.pedir<TransaccionWompi>('GET', `/transactions/${encodeURIComponent(id)}`, 'publica'));
    } catch {
      return null;
    }
  }

  private aTransaccion(t: TransaccionWompi): Transaccion {
    return {
      id: String(t.id),
      referencia: t.reference,
      estado: t.status,
      montoCentavos: t.amount_in_cents,
      moneda: t.currency,
      urlPagoAsincrono: t.payment_method?.extra?.async_payment_url ?? null,
    };
  }
}
