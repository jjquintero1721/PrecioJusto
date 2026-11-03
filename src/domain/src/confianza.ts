import { mediana } from './estadistica';
import { etapaVigencia, factorDecaimiento, type EtapaVigencia, type TipoVigencia } from './vigencia';

/** `oficial`: precio publicado por un comercio verificado (ADR-0012). */
export type TipoEvidencia = 'reporte' | 'reporte_con_foto' | 'oficial' | 'confirmacion' | 'refutacion';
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
  /** Hay otro grupo publicado con confianza suficiente: ningún precio se muestra como vigente (ADR-0023). */
  enConflicto: boolean;
  /** El precio publicado incluye el precio oficial del comercio (ADR-0012). */
  incluyeOficial: boolean;
  /** El precio oficial y reportes de la comunidad coinciden. */
  confirmadoPorComunidad: boolean;
  /** Reportes anteriores al último precio oficial que no coinciden con él y ya no participan. */
  superados: number;
}

/** Parámetros del modelo de confianza (ADR-0009). Son hipótesis iniciales a calibrar. */
export const PARAMETROS_CONFIANZA = {
  pesoBase: { reporte: 0.5, reporte_con_foto: 0.6, oficial: 0.7, confirmacion: 0.35, refutacion: 0.35 } satisfies Record<TipoEvidencia, number>,
  factorSinCercania: 0.8,
  umbralVigente: 0.6,
  umbralAdvertencia: 0.3,
  toleranciaRelativa: 0.02,
  toleranciaAbsolutaCop: 50,
  fuentesParaCorroborarAnomalia: 3, // el autor + dos fuentes independientes
  reputacionCalificada: 0.6, // solo estas fuentes, con cercanía verificada, corroboran una anomalía (ADR-0023)
  reputacion: { minimo: 0.4, inicial: 0.6, maximo: 1, horasCuentaNueva: 72, aceptadosParaMaximo: 20 },
} as const;

const P = PARAMETROS_CONFIANZA;

/** RN-04: dos valores coinciden si difieren a lo sumo un 2 % o 50 COP (lo mayor). */
export function coinciden(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(P.toleranciaRelativa * Math.max(a, b), P.toleranciaAbsolutaCop);
}

/** Reputación derivada del historial, acotada para limitar la influencia de cualquier cuenta. */
export function pesoReputacion(cuenta: { aceptados: number; rechazados: number; creadaEn: Date }, ahora: Date): number {
  const r = P.reputacion;
  if (ahora.getTime() - cuenta.creadaEn.getTime() < r.horasCuentaNueva * 3_600_000) return r.minimo;
  const total = cuenta.aceptados + cuenta.rechazados;
  const tasaRechazo = total === 0 ? 0 : cuenta.rechazados / total;
  const progreso = Math.min(1, cuenta.aceptados / r.aceptadosParaMaximo) * (1 - tasaRechazo);
  return Math.min(r.maximo, Math.max(r.minimo, r.inicial + (r.maximo - r.inicial) * progreso));
}

function pesoEvidencia(e: Evidencia, tipoVigencia: TipoVigencia, ahora: Date): number {
  const cercania = e.cercaniaVerificada ? 1 : P.factorSinCercania;
  return P.pesoBase[e.tipo] * e.pesoReputacion * factorDecaimiento(tipoVigencia, e.observadoEn, ahora) * cercania;
}

function agruparPorCoincidencia(reportes: Evidencia[]): Evidencia[][] {
  const grupos: Evidencia[][] = [];
  for (const r of [...reportes].sort((a, b) => a.valorCop - b.valorCop)) {
    const actual = grupos.at(-1);
    if (actual && coinciden(mediana(actual.map((x) => x.valorCop)), r.valorCop)) actual.push(r);
    else grupos.push([r]);
  }
  return grupos;
}

/** RN-08: solo cuenta la evidencia de mayor peso de cada fuente independiente. */
function pesosPorFuente(lista: Evidencia[], tipoVigencia: TipoVigencia, ahora: Date): number[] {
  const porFuente = new Map<string, number>();
  for (const e of lista) porFuente.set(e.fuente, Math.max(porFuente.get(e.fuente) ?? 0, pesoEvidencia(e, tipoVigencia, ahora)));
  return [...porFuente.values()];
}

/** RN-05: C = [1 − Π(1 − wᵢ)] × Π(1 − uⱼ). */
function combinar(aFavor: number[], enContra: number[]): number {
  const producto = (xs: number[]) => xs.reduce((acc, x) => acc * (1 - x), 1);
  return (1 - producto(aFavor)) * producto(enContra);
}

/** RN-06: política de visualización. */
function estadoDe(confianza: number, etapa: EtapaVigencia, pendiente: boolean): EstadoPrecio {
  if (etapa === 'caducada') return 'no_vigente';
  if (pendiente) return 'pendiente';
  if (confianza < P.umbralAdvertencia) return 'no_vigente';
  return confianza >= P.umbralVigente && etapa === 'fresca' ? 'vigente' : 'advertencia';
}

function evaluarGrupo(grupo: Evidencia[], evidencias: Evidencia[], tipoVigencia: TipoVigencia, ahora: Date) {
  const ids = new Set(grupo.map((r) => r.id));
  const votos = evidencias.filter((e) => e.reporteId !== undefined && ids.has(e.reporteId));
  const confirmaciones = votos.filter((v) => v.tipo === 'confirmacion');
  const aFavor = [...grupo, ...confirmaciones];
  const pesosFavor = pesosPorFuente(aFavor, tipoVigencia, ahora);
  const confianza = combinar(pesosFavor, pesosPorFuente(votos.filter((v) => v.tipo === 'refutacion'), tipoVigencia, ahora));
  const observadoEn = new Date(Math.max(...aFavor.map((e) => e.observadoEn.getTime())));
  const calificadas = new Set(aFavor.filter((e) => e.pesoReputacion >= P.reputacionCalificada && e.cercaniaVerificada).map((e) => e.fuente));
  const pendiente = grupo.some((r) => r.pendiente) && calificadas.size < P.fuentesParaCorroborarAnomalia;
  return {
    valorCop: Math.round(mediana(grupo.map((r) => r.valorCop))),
    confianza,
    estado: estadoDe(confianza, etapaVigencia(tipoVigencia, observadoEn, ahora), pendiente),
    fuentes: pesosFavor.length,
    confirmaciones: confirmaciones.length,
    observadoEn,
    reporteIds: grupo.map((r) => r.id),
    incluyeOficial: grupo.some((r) => r.tipo === 'oficial'),
    confirmadoPorComunidad: grupo.some((r) => r.tipo === 'oficial') && grupo.some((r) => r.tipo !== 'oficial'),
  };
}

type GrupoEvaluado = ReturnType<typeof evaluarGrupo>;

/**
 * Elige el grupo a publicar (ADR-0023): un grupo pendiente de corroboración nunca desplaza a uno publicado,
 * y si otro grupo publicado tiene confianza suficiente hay conflicto y ninguno se muestra como vigente.
 */
function publicar(evaluados: GrupoEvaluado[], superados: number): ResultadoPrecio {
  const pendiente = (g: GrupoEvaluado) => Number(g.estado === 'pendiente');
  const [mejor, ...otros] = [...evaluados].sort(
    (a, b) => pendiente(a) - pendiente(b) || b.confianza - a.confianza || b.observadoEn.getTime() - a.observadoEn.getTime(),
  );
  const enConflicto = otros.some((g) => g.estado !== 'pendiente' && g.estado !== 'no_vigente' && g.confianza >= P.umbralAdvertencia);
  const estado: EstadoPrecio = enConflicto && mejor!.estado === 'vigente' ? 'advertencia' : mejor!.estado;
  return { ...mejor!, estado, enConflicto, gruposAlternativos: evaluados.length - 1, superados };
}

const esComunitario = (e: Evidencia) => e.tipo === 'reporte' || e.tipo === 'reporte_con_foto';
const masReciente = (a: Evidencia, b: Evidencia) => b.observadoEn.getTime() - a.observadoEn.getTime();

/**
 * ADR-0012: solo participa el último precio oficial; los reportes anteriores a él que no coinciden con su
 * valor quedan superados, de modo que un cambio oficial se refleja de inmediato (EC-02).
 */
function reportesParticipantes(evidencias: Evidencia[]): { reportes: Evidencia[]; superados: number } {
  const comunitarios = evidencias.filter(esComunitario);
  const [oficial] = evidencias.filter((e) => e.tipo === 'oficial').sort(masReciente);
  if (!oficial) return { reportes: comunitarios, superados: 0 };
  const vigentes = comunitarios.filter((r) => r.observadoEn >= oficial.observadoEn || coinciden(r.valorCop, oficial.valorCop));
  return { reportes: [...vigentes, oficial], superados: comunitarios.length - vigentes.length };
}

/** Evalúa las evidencias de un par presentación–establecimiento y devuelve el precio a publicar. */
export function evaluarPrecio(entrada: { evidencias: Evidencia[]; tipoVigencia: TipoVigencia; ahora: Date }): ResultadoPrecio | null {
  const { evidencias, tipoVigencia, ahora } = entrada;
  const { reportes, superados } = reportesParticipantes(evidencias);
  if (reportes.length === 0) return null;
  const grupos = agruparPorCoincidencia(reportes);
  return publicar(
    grupos.map((g) => evaluarGrupo(g, evidencias, tipoVigencia, ahora)),
    superados,
  );
}
