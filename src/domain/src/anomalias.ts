import { mediana } from './estadistica';

export interface Estadistica {
  mediana: number;
  mad: number;
  n: number;
}

export interface ResultadoAnomalia {
  anomalo: boolean;
  motivo: 'desviacion' | 'fuera_de_banda' | 'categoria' | 'sin_referencia' | 'cambio_frente_al_par';
  desviacion?: number;
}

export interface ReferenciasAnomalia {
  estadistica?: Estadistica;
  banda?: { min: number; max: number };
  medianaCategoria?: number;
  /** Precio por unidad publicado del mismo establecimiento y el número de fuentes que lo respaldan. */
  precioDelPar?: { precioUnidad: number; fuentes: number };
}

/** Parámetros del detector (RN-07; ADR-0009, ajustados en ADR-0023). */
export const PARAMETROS_ANOMALIA = {
  minimoObservaciones: 5,
  umbralDesviacion: 3.5, // Iglewicz y Hoaglin (1993)
  consistenciaNormal: 1.4826, // MAD → desviación estándar bajo normalidad
  madMinimaRelativa: 0.02,
  bandaMayorista: { min: 0.8, max: 3 },
  factorCategoria: 3,
  desviacionMaximaDelPar: 0.25,
  fuentesMinimasDelPar: 2,
} as const;

const P = PARAMETROS_ANOMALIA;

export function estadisticaRobusta(valores: number[]): Estadistica {
  const med = mediana(valores);
  return { mediana: med, mad: mediana(valores.map((x) => Math.abs(x - med))), n: valores.length };
}

/** Banda plausible del precio minorista por kg a partir del precio mayorista de referencia (SIPSA). */
export function bandaDesdeReferencia(precioMayoristaKg: number): { min: number; max: number } {
  return { min: precioMayoristaKg * P.bandaMayorista.min, max: precioMayoristaKg * P.bandaMayorista.max };
}

/**
 * RN-07: un valor es anómalo si se aparta del precio establecido del mismo establecimiento más de un 25 %
 * (ADR-0023) o si es atípico en la ciudad según la referencia más informativa disponible.
 */
export function detectarAnomalia(valor: number, ref: ReferenciasAnomalia): ResultadoAnomalia {
  const ciudad = detectarEnCiudad(valor, ref);
  const par = ref.precioDelPar;
  if (par && par.fuentes >= P.fuentesMinimasDelPar && Math.abs(valor - par.precioUnidad) / par.precioUnidad > P.desviacionMaximaDelPar) {
    return { ...ciudad, anomalo: true, motivo: 'cambio_frente_al_par' };
  }
  return ciudad;
}

/** Desviación robusta frente a la mediana de la ciudad (≥ 5 observaciones), banda mayorista o mediana de la categoría. */
function detectarEnCiudad(valor: number, ref: ReferenciasAnomalia): ResultadoAnomalia {
  const { estadistica, banda, medianaCategoria } = ref;
  if (estadistica && estadistica.n >= P.minimoObservaciones) {
    const mad = Math.max(estadistica.mad, P.madMinimaRelativa * estadistica.mediana);
    const desviacion = Math.abs(valor - estadistica.mediana) / (P.consistenciaNormal * mad);
    return { anomalo: desviacion > P.umbralDesviacion, motivo: 'desviacion', desviacion };
  }
  if (banda) return { anomalo: valor < banda.min || valor > banda.max, motivo: 'fuera_de_banda' };
  if (medianaCategoria) {
    const fuera = valor > medianaCategoria * P.factorCategoria || valor < medianaCategoria / P.factorCategoria;
    return { anomalo: fuera, motivo: 'categoria' };
  }
  return { anomalo: false, motivo: 'sin_referencia' };
}
