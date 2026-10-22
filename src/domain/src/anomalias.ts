export interface Estadistica {
  mediana: number;
  mad: number;
  n: number;
}

export interface ResultadoAnomalia {
  anomalo: boolean;
  motivo: 'desviacion' | 'fuera_de_banda' | 'categoria' | 'sin_referencia';
  desviacion?: number;
}

function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}

export function estadisticaRobusta(valores: number[]): Estadistica {
  const med = mediana(valores);
  return { mediana: med, mad: mediana(valores.map((x) => Math.abs(x - med))), n: valores.length };
}

export function bandaDesdeReferencia(precioMayoristaKg: number): { min: number; max: number } {
  return { min: precioMayoristaKg * 0.8, max: precioMayoristaKg * 3 };
}

export function detectarAnomalia(
  valor: number,
  ref: { estadistica?: Estadistica; banda?: { min: number; max: number }; medianaCategoria?: number },
): ResultadoAnomalia {
  if (ref.estadistica && ref.estadistica.n >= 5) {
    const mad = Math.max(ref.estadistica.mad, 0.02 * ref.estadistica.mediana);
    const z = Math.abs(valor - ref.estadistica.mediana) / (1.4826 * mad);
    return { anomalo: z > 3.5, motivo: 'desviacion', desviacion: z };
  }
  if (ref.banda) {
    return { anomalo: valor < ref.banda.min || valor > ref.banda.max, motivo: 'fuera_de_banda' };
  }
  if (ref.medianaCategoria) {
    return { anomalo: valor > ref.medianaCategoria * 3 || valor < ref.medianaCategoria / 3, motivo: 'categoria' };
  }
  return { anomalo: false, motivo: 'sin_referencia' };
}
