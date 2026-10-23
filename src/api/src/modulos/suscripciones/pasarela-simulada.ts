import { createHmac } from 'node:crypto';
import type { Config } from '../../comun/config';
import { PasarelaPagos, type SolicitudPago, type Transaccion } from './pasarela';

/**
 * Pasarela simulada (ADR-0029): no usa red ni llaves. Su página de pago la sirve la propia API y, al
 * confirmar, emite un evento firmado con el mismo esquema de Wompi, de modo que la verificación de firma,
 * la idempotencia y la activación se ejercitan igual que con la pasarela real. Solo para demostración y pruebas.
 */
export class PasarelaSimulada extends PasarelaPagos {
  readonly nombre = 'simulada';

  constructor(private readonly config: Config) {
    super();
  }

  /** Firma la referencia para que solo quien inició el pago pueda abrir su página simulada. */
  firmar(referencia: string): string {
    return createHmac('sha256', this.config.PAGOS_SECRETO_EVENTOS).update(referencia).digest('hex').slice(0, 32);
  }

  prepararPago(s: SolicitudPago): Promise<string> {
    const url = new URL('/api/v1/pasarela-simulada/checkout', this.config.URL_PUBLICA);
    url.searchParams.set('referencia', s.referencia);
    url.searchParams.set('firma', this.firmar(s.referencia));
    return Promise.resolve(url.toString());
  }

  /** La simulación confirma en el momento; no hay un sistema externo que consultar. */
  consultar(_referencia: string): Promise<Transaccion | null> {
    return Promise.resolve(null);
  }
}
