import { Injectable } from '@nestjs/common';
import type { Evidencia } from '@pj/domain';
import type { Ejecutor } from '../../infra/db';

/** Evidencias adicionales de un par presentación–establecimiento, p. ej. el precio oficial de un comercio. */
export interface FuenteEvidencias {
  evidencias(ejecutor: Ejecutor, presentacionId: string, establecimientoId: string, desde: Date): Promise<Evidencia[]>;
}

/**
 * Puerto de extensión del proyector (ADR-0024). El núcleo no conoce las fuentes: los módulos opcionales
 * se registran al iniciar. Sin fuentes registradas, la proyección se comporta igual que en el corte 2.
 */
@Injectable()
export class RegistroEvidencias {
  private readonly fuentes: FuenteEvidencias[] = [];

  registrar(fuente: FuenteEvidencias): void {
    this.fuentes.push(fuente);
  }

  async evidencias(ejecutor: Ejecutor, presentacionId: string, establecimientoId: string, desde: Date): Promise<Evidencia[]> {
    const listas = await Promise.all(this.fuentes.map((f) => f.evidencias(ejecutor, presentacionId, establecimientoId, desde)));
    return listas.flat();
  }
}
