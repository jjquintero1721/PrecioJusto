import { Injectable } from '@nestjs/common';
import type { PromocionComparada } from '@pj/contracts';

/** Promoción vigente para la comparación; `participaEnOrden` solo para descuentos directos (ADR-0025). */
export interface PromocionVigente extends Omit<PromocionComparada, 'etiqueta'> {
  participaEnOrden: boolean;
}

export interface ProveedorPromociones {
  vigentes(filtro: { productoId?: string; presentacionId?: string }, ahora: Date): Promise<PromocionVigente[]>;
}

/**
 * Puerto de extensión de la comparación (ADR-0024). Sin proveedores registrados, la comparación no tiene
 * bloque de promociones y responde igual que en el corte 2.
 */
@Injectable()
export class RegistroPromociones {
  private readonly proveedores: ProveedorPromociones[] = [];

  registrar(proveedor: ProveedorPromociones): void {
    this.proveedores.push(proveedor);
  }

  async vigentes(filtro: { productoId?: string; presentacionId?: string }, ahora: Date): Promise<PromocionVigente[]> {
    const listas = await Promise.all(this.proveedores.map((p) => p.vigentes(filtro, ahora)));
    return listas.flat();
  }
}
