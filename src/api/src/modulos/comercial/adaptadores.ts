import { Inject, Injectable } from '@nestjs/common';
import { describirPromocion, participaEnOrden, precioConPromocion, promocionActiva, type Evidencia } from '@pj/domain';
import { and, eq, gte, lte, type SQL } from 'drizzle-orm';
import { Reloj } from '../../comun/reloj';
import { DB, type Db, type Ejecutor } from '../../infra/db';
import { establecimiento, perfilComercio, precioOficial, precioVigente, presentacion, promocion } from '../../infra/esquema';
import type { PromocionVigente, ProveedorPromociones } from '../comparacion';
import type { FuenteEvidencias } from '../precios';
import { aPromocion, ComercialServicio } from './comercial.servicio';

/** Adaptador de `FuenteEvidencias` (ADR-0012): el precio oficial vigente de un comercio verificado. */
@Injectable()
export class EvidenciasOficiales implements FuenteEvidencias {
  async evidencias(ejecutor: Ejecutor, presentacionId: string, establecimientoId: string, desde: Date): Promise<Evidencia[]> {
    const filas = await ejecutor
      .select({ id: precioOficial.id, valorCop: precioOficial.valorCop, confirmadoEn: precioOficial.confirmadoEn, perfilId: precioOficial.perfilId })
      .from(precioOficial)
      .innerJoin(perfilComercio, eq(perfilComercio.id, precioOficial.perfilId))
      .where(
        and(
          eq(precioOficial.presentacionId, presentacionId),
          eq(perfilComercio.establecimientoId, establecimientoId),
          eq(perfilComercio.estado, 'verificado'),
          eq(precioOficial.estado, 'vigente'),
          gte(precioOficial.confirmadoEn, desde),
        ),
      );
    return filas.map((f) => ({
      id: f.id,
      tipo: 'oficial',
      valorCop: f.valorCop,
      fuente: `comercio:${f.perfilId}`,
      observadoEn: f.confirmadoEn,
      pesoReputacion: 1,
      cercaniaVerificada: true,
      pendiente: false,
    }));
  }
}

/** Adaptador de `ProveedorPromociones` (ADR-0025): promociones vigentes de comercios verificados, sin las pausadas. */
@Injectable()
export class PromocionesVigentes implements ProveedorPromociones {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly reloj: Reloj,
    private readonly comercial: ComercialServicio,
  ) {}

  async vigentes(filtro: { productoId?: string; presentacionId?: string }, ahora: Date = this.reloj.ahora()): Promise<PromocionVigente[]> {
    const condiciones: SQL[] = [eq(promocion.estado, 'activa'), lte(promocion.inicio, ahora), gte(promocion.fin, ahora), eq(perfilComercio.estado, 'verificado')];
    if (filtro.presentacionId) condiciones.push(eq(promocion.presentacionId, filtro.presentacionId));
    else if (filtro.productoId) condiciones.push(eq(presentacion.productoId, filtro.productoId));
    else return [];
    const filas = await this.db
      .select({ p: promocion, usuarioId: perfilComercio.usuarioId, estId: establecimiento.id, estNombre: establecimiento.nombre, presDescripcion: presentacion.descripcion })
      .from(promocion)
      .innerJoin(perfilComercio, eq(perfilComercio.id, promocion.perfilId))
      .innerJoin(establecimiento, eq(establecimiento.id, perfilComercio.establecimientoId))
      .innerJoin(presentacion, eq(presentacion.id, promocion.presentacionId))
      .where(and(...condiciones));

    const pausadas = new Set<string>();
    for (const perfilId of new Set(filas.map((f) => f.p.perfilId))) {
      const dueno = filas.find((f) => f.p.perfilId === perfilId)!.usuarioId;
      for (const id of await this.comercial.promocionesPausadas(dueno, perfilId, ahora)) pausadas.add(id);
    }

    const resultado: PromocionVigente[] = [];
    for (const f of filas.filter((x) => !pausadas.has(x.p.id))) {
      const p = aPromocion(f.p);
      if (!promocionActiva(p, ahora)) continue;
      const [regular] = await this.db
        .select({ valor: precioVigente.valorCop })
        .from(precioVigente)
        .where(and(eq(precioVigente.presentacionId, f.p.presentacionId), eq(precioVigente.establecimientoId, f.estId)));
      const precioRegularCop = regular?.valor ?? null;
      resultado.push({
        id: f.p.id,
        establecimiento: { id: f.estId, nombre: f.estNombre },
        presentacion: { id: f.p.presentacionId, descripcion: f.presDescripcion },
        tipo: p.tipo,
        descripcion: describirPromocion(p),
        precioRegularCop,
        precioConPromocionCop: precioRegularCop === null ? null : precioConPromocion(p, precioRegularCop),
        condiciones: f.p.condiciones,
        fin: f.p.fin.toISOString(),
        participaEnOrden: participaEnOrden(p),
      });
    }
    return resultado;
  }
}
