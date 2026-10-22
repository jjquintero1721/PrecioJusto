import { ErrorDominio } from './errores';

export type TipoVigencia = 'fresco' | 'empacado';
export type EtapaVigencia = 'fresca' | 'envejecida' | 'caducada';

export function edadEnDias(observadoEn: Date, ahora: Date): number {
  const ms = ahora.getTime() - observadoEn.getTime();
  if (ms < -5 * 60_000) throw new ErrorDominio('FECHA_FUTURA', 'La fecha de observación está en el futuro');
  if (ms < 0) return 0;
  return ms / 86_400_000;
}

export function etapaVigencia(tipo: TipoVigencia, observadoEn: Date, ahora: Date): EtapaVigencia {
  const edad = edadEnDias(observadoEn, ahora);
  if (tipo === 'fresco') {
    if (edad <= 3) return 'fresca';
    if (edad <= 7) return 'envejecida';
    return 'caducada';
  }
  if (edad <= 10) return 'fresca';
  if (edad <= 30) return 'envejecida';
  return 'caducada';
}

export function factorDecaimiento(tipo: TipoVigencia, observadoEn: Date, ahora: Date): number {
  const vidaMedia = tipo === 'fresco' ? 3 : 10;
  return Math.pow(0.5, edadEnDias(observadoEn, ahora) / vidaMedia);
}
