import { etapaVigencia, factorDecaimiento, type TipoVigencia } from './vigencia';

export type TipoEvidencia = 'reporte' | 'reporte_con_foto' | 'confirmacion' | 'refutacion';
export type EstadoPrecio = 'vigente' | 'advertencia' | 'pendiente' | 'no_vigente';

export interface Evidencia {
  id: string;
  tipo: TipoEvidencia;
  /** Valor reportado; en los votos se ignora (heredan el del reporte votado). */
  valorCop: number;
  /** Reporte al que apunta un voto. */
  reporteId?: string;
  /** Identificador de fuente independiente (cuenta o grupo de cuentas no independientes, RN-08). */
  fuente: string;
  observadoEn: Date;
  pesoReputacion: number;
  cercaniaVerificada: boolean;
  /** Reporte marcado como anómalo (RN-07), pendiente de corroboración. */
  pendiente: boolean;
}

export interface ResultadoPrecio {
  valorCop: number;
  confianza: number;
  estado: EstadoPrecio;
  fuentes: number;
  confirmaciones: number;
  observadoEn: Date;
  reporteIds: string[];
  gruposAlternativos: number;
}

export function coinciden(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(0.02 * Math.max(a, b), 50);
}

export function pesoReputacion(
  cuenta: { aceptados: number; rechazados: number; creadaEn: Date },
  ahora: Date,
): number {
  if (ahora.getTime() - cuenta.creadaEn.getTime() < 72 * 3_600_000) return 0.4;
  const total = cuenta.aceptados + cuenta.rechazados;
  const tasaRechazo = total === 0 ? 0 : cuenta.rechazados / total;
  const peso = 0.6 + 0.4 * Math.min(1, cuenta.aceptados / 20) * (1 - tasaRechazo);
  return Math.min(1, Math.max(0.4, peso));
}

function peso(e: Evidencia, tipoVigencia: TipoVigencia, ahora: Date): number {
  let base = 0.5;
  if (e.tipo === 'reporte_con_foto') base = 0.6;
  if (e.tipo === 'confirmacion' || e.tipo === 'refutacion') base = 0.35;
  return base * e.pesoReputacion * factorDecaimiento(tipoVigencia, e.observadoEn, ahora) * (e.cercaniaVerificada ? 1 : 0.8);
}

function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[m]! : Math.round((v[m - 1]! + v[m]!) / 2);
}

export function evaluarPrecio(entrada: {
  evidencias: Evidencia[];
  tipoVigencia: TipoVigencia;
  ahora: Date;
}): ResultadoPrecio | null {
  const { evidencias, tipoVigencia, ahora } = entrada;
  const reportes = evidencias.filter((e) => e.tipo === 'reporte' || e.tipo === 'reporte_con_foto');
  if (reportes.length === 0) return null;

  // Agrupar reportes por coincidencia de valor (RN-04).
  const ordenados = [...reportes].sort((a, b) => a.valorCop - b.valorCop);
  const grupos: Evidencia[][] = [];
  for (const r of ordenados) {
    const actual = grupos[grupos.length - 1];
    if (actual && coinciden(mediana(actual.map((x) => x.valorCop)), r.valorCop)) actual.push(r);
    else grupos.push([r]);
  }

  const resultados = grupos.map((grupo) => {
    const ids = new Set(grupo.map((r) => r.id));
    const votos = evidencias.filter((e) => e.reporteId !== undefined && ids.has(e.reporteId));
    const aFavor = [...grupo, ...votos.filter((v) => v.tipo === 'confirmacion')];
    const enContra = votos.filter((v) => v.tipo === 'refutacion');

    // Una sola evidencia (la de mayor peso) por fuente independiente (RN-08).
    const maxPorFuente = (lista: Evidencia[]) => {
      const m = new Map<string, number>();
      for (const e of lista) m.set(e.fuente, Math.max(m.get(e.fuente) ?? 0, peso(e, tipoVigencia, ahora)));
      return m;
    };
    const favor = maxPorFuente(aFavor);
    const contra = maxPorFuente(enContra);
    let noFavor = 1;
    for (const w of favor.values()) noFavor *= 1 - w;
    let factorContra = 1;
    for (const u of contra.values()) factorContra *= 1 - u;
    const confianza = (1 - noFavor) * factorContra;

    const observadoEn = new Date(Math.max(...aFavor.map((e) => e.observadoEn.getTime())));
    const etapa = etapaVigencia(tipoVigencia, observadoEn, ahora);
    const pendiente = grupo.some((r) => r.pendiente) && favor.size < 3;

    let estado: EstadoPrecio;
    if (etapa === 'caducada' || confianza < 0.3) estado = 'no_vigente';
    else if (pendiente) estado = 'pendiente';
    else if (confianza >= 0.6 && etapa === 'fresca') estado = 'vigente';
    else estado = 'advertencia';
    if (pendiente && etapa !== 'caducada') estado = 'pendiente';

    return {
      valorCop: mediana(grupo.map((r) => r.valorCop)),
      confianza,
      estado,
      fuentes: favor.size,
      confirmaciones: votos.filter((v) => v.tipo === 'confirmacion').length,
      observadoEn,
      reporteIds: grupo.map((r) => r.id),
      gruposAlternativos: grupos.length - 1,
    };
  });

  resultados.sort((a, b) => b.confianza - a.confianza || b.observadoEn.getTime() - a.observadoEn.getTime());
  return resultados[0]!;
}
