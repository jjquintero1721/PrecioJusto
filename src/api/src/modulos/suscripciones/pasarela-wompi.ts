import { Logger } from '@nestjs/common';
import type { Config } from '../../comun/config';
import { PasarelaPagos, sha256, type EstadoTransaccion, type SolicitudPago, type Transaccion } from './pasarela';

const ESPERA_MS = 8000;

interface TransaccionWompi {
  id: string;
  reference: string;
  status: EstadoTransaccion;
  amount_in_cents: number;
  currency: string;
}

/**
 * Adaptador de Wompi en entorno de pruebas (ADR-0029): Web Checkout con firma de integridad calculada
 * en el servidor y consulta de transacciones por referencia con la llave privada. La configuración solo
 * acepta llaves `pub_test_` y `prv_test_`.
 */
export class PasarelaWompi extends PasarelaPagos {
  readonly nombre = 'wompi';
  private readonly log = new Logger('PasarelaWompi');

  constructor(private readonly config: Config) {
    super();
  }

  prepararPago(s: SolicitudPago): Promise<string> {
    const firma = sha256(`${s.referencia}${s.montoCentavos}${s.moneda}${this.config.WOMPI_SECRETO_INTEGRIDAD ?? ''}`);
    const url = new URL(this.config.WOMPI_URL_CHECKOUT);
    url.searchParams.set('public-key', this.config.WOMPI_LLAVE_PUBLICA ?? '');
    url.searchParams.set('currency', s.moneda);
    url.searchParams.set('amount-in-cents', String(s.montoCentavos));
    url.searchParams.set('reference', s.referencia);
    url.searchParams.set('signature:integrity', firma);
    url.searchParams.set('redirect-url', s.urlRetorno);
    return Promise.resolve(url.toString());
  }

  async consultar(referencia: string): Promise<Transaccion | null> {
    const url = `${this.config.WOMPI_URL_API}/transactions?reference=${encodeURIComponent(referencia)}`;
    const r = await fetch(url, { headers: { authorization: `Bearer ${this.config.WOMPI_LLAVE_PRIVADA ?? ''}` }, signal: AbortSignal.timeout(ESPERA_MS) });
    if (!r.ok) {
      this.log.warn(`Consulta de ${referencia}: HTTP ${r.status}`);
      return null;
    }
    const cuerpo = (await r.json()) as { data?: TransaccionWompi[] };
    const t = cuerpo.data?.[0];
    return t ? { id: t.id, referencia: t.reference, estado: t.status, montoCentavos: t.amount_in_cents, moneda: t.currency } : null;
  }
}
