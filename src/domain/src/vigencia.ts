import { ErrorDominio } from './errores';

export type TipoVigencia = 'fresco' | 'empacado';
export type EtapaVigencia = 'fresca' | 'envejecida' | 'caducada';

export interface PoliticaVigencia {
  vidaMediaDias: number;
  vidaMaximaDias: number;
}

/** Vida media y máxima por tipo de categoría (ADR-0010). */
export const POLITICA_VIGENCIA: Readonly<Record<TipoVigencia, PoliticaVigencia>> = {
  fresco: { vidaMediaDias: 3, vidaMaximaDias: 7 },
  empacado: { vidaMediaDias: 10, vidaMaximaDias: 30 },
};

const DIA_MS = 86_400_000;
const DESFASE_RELOJ_TOLERADO_MS = 5 * 60_000;

export function edadEnDias(observadoEn: Date, ahora: Date): number {
  const ms = ahora.getTime() - observadoEn.getTime();
  if (ms < -DESFASE_RELOJ_TOLERADO_MS) {
    throw new ErrorDominio('FECHA_FUTURA', 'La fecha de observación está en el futuro');
  }
  return Math.max(0, ms) / DIA_MS;
}

export function etapaVigencia(tipo: TipoVigencia, observadoEn: Date, ahora: Date): EtapaVigencia {
  const { vidaMediaDias, vidaMaximaDias } = POLITICA_VIGENCIA[tipo];
  const edad = edadEnDias(observadoEn, ahora);
  if (edad <= vidaMediaDias) return 'fresca';
  return edad <= vidaMaximaDias ? 'envejecida' : 'caducada';
}

/** 0,5^(edad / vida media): la evidencia pierde la mitad de su peso cada vida media. */
export function factorDecaimiento(tipo: TipoVigencia, observadoEn: Date, ahora: Date): number {
  return Math.pow(0.5, edadEnDias(observadoEn, ahora) / POLITICA_VIGENCIA[tipo].vidaMediaDias);
}
