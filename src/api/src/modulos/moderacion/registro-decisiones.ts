import { Injectable } from '@nestjs/common';
import type { Ejecutor } from '../../infra/db';

export type DecisionExtension = 'verificar' | 'rechazar';
export type ManejadorDecision = (ejecutor: Ejecutor, objetoId: string, decision: DecisionExtension, moderadorId: string) => Promise<void>;

/**
 * Puerto de extensión de la moderación (ADR-0024): un módulo opcional registra cómo se resuelven sus tipos
 * de caso (p. ej. el reclamo de un comercio). La decisión se aplica en la misma transacción del caso.
 */
@Injectable()
export class RegistroDecisiones {
  private readonly manejadores = new Map<string, ManejadorDecision>();

  registrar(tipoCaso: string, manejador: ManejadorDecision): void {
    this.manejadores.set(tipoCaso, manejador);
  }

  para(tipoCaso: string): ManejadorDecision | undefined {
    return this.manejadores.get(tipoCaso);
  }
}
