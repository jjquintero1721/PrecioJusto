import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Producto, PropuestaProducto } from '@pj/contracts';
import { normalizarNombre, UMBRAL_DUPLICADO_PRODUCTO, type TipoVigencia, type Unidad } from '@pj/domain';
import { eq, inArray, sql } from 'drizzle-orm';
import { BusEventos } from '../../comun/eventos';
import { ErrorHttp } from '../../comun/http';
import { DB, type Db, type Ejecutor } from '../../infra/db';
import { categoria, presentacion, producto, sinonimo } from '../../infra/esquema';

export interface InfoPresentacion {
  id: string;
  productoId: string;
  cantidad: number;
  unidad: Unidad;
  unidadesPorEmpaque: number;
  descripcion: string;
  tipoVigencia: TipoVigencia;
  categoriaId: string;
}

@Injectable()
export class CatalogoServicio {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly eventos: BusEventos,
  ) {}

  /** RF-01: búsqueda por nombre, sinónimo o GTIN, tolerante a errores (pg_trgm). */
  async buscar(q: string, limite: number): Promise<Producto[]> {
    const texto = normalizarNombre(q);
    const filas = await this.db.execute<{ id: string; sim: number }>(sql`
      SELECT p.id, GREATEST(
               similarity(p.nombre_normalizado, ${texto}),
               COALESCE((SELECT max(similarity(s.texto_normalizado, ${texto})) FROM sinonimo s WHERE s.producto_id = p.id), 0),
               CASE WHEN p.nombre_normalizado LIKE '%' || ${texto} || '%' THEN 0.99 ELSE 0 END,
               CASE WHEN EXISTS (SELECT 1 FROM presentacion pr WHERE pr.producto_id = p.id AND pr.gtin = ${q.trim()}) THEN 1 ELSE 0 END
             ) AS sim
      FROM producto p
      WHERE p.fusionado_en IS NULL AND p.estado <> 'rechazado'
        AND (p.nombre_normalizado % ${texto}
             OR p.nombre_normalizado LIKE '%' || ${texto} || '%'
             OR EXISTS (SELECT 1 FROM sinonimo s WHERE s.producto_id = p.id AND (s.texto_normalizado % ${texto} OR s.texto_normalizado LIKE '%' || ${texto} || '%'))
             OR EXISTS (SELECT 1 FROM presentacion pr WHERE pr.producto_id = p.id AND pr.gtin = ${q.trim()}))
      ORDER BY sim DESC, p.nombre
      LIMIT ${limite}`);
    return this.detallar(filas.rows.map((f) => f.id));
  }

  /** Catálogo activo completo con sinónimos, para buscar en el dispositivo sin conexión (EC-10). */
  async catalogoCompleto(): Promise<Array<Producto & { sinonimos: string[] }>> {
    const activos = await this.db.execute<{ id: string }>(sql`
      SELECT id FROM producto WHERE fusionado_en IS NULL AND estado = 'activo' ORDER BY nombre`);
    const ids = activos.rows.map((f) => f.id);
    const productos = await this.detallar(ids);
    const sinonimos = ids.length === 0 ? [] : await this.db.select({ productoId: sinonimo.productoId, texto: sinonimo.texto }).from(sinonimo).where(inArray(sinonimo.productoId, ids));
    return productos.map((p) => ({ ...p, sinonimos: sinonimos.filter((s) => s.productoId === p.id).map((s) => s.texto) }));
  }

  async categorias(): Promise<Array<{ id: string; nombre: string; tipoVigencia: string }>> {
    return this.db.select().from(categoria).orderBy(categoria.nombre);
  }

  async detallar(ids: string[]): Promise<Producto[]> {
    if (ids.length === 0) return [];
    const productos = await this.db
      .select({ p: producto, categoria: categoria.nombre, tipoVigencia: categoria.tipoVigencia })
      .from(producto)
      .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
      .where(inArray(producto.id, ids));
    const presentaciones = await this.db.select().from(presentacion).where(inArray(presentacion.productoId, ids));
    const porId = new Map(productos.map((x) => [x.p.id, x]));
    return ids.flatMap((pid) => {
      const x = porId.get(pid);
      if (!x) return [];
      return [
        {
          id: x.p.id,
          nombre: x.p.nombre,
          marca: x.p.marca,
          categoria: x.categoria,
          tipoVigencia: x.tipoVigencia as TipoVigencia,
          estado: x.p.estado === 'pendiente' ? 'pendiente' : 'activo',
          presentaciones: presentaciones
            .filter((pr) => pr.productoId === pid)
            .sort((a, b) => a.cantidad * a.unidadesPorEmpaque - b.cantidad * b.unidadesPorEmpaque)
            .map((pr) => ({
              id: pr.id,
              gtin: pr.gtin,
              cantidad: pr.cantidad,
              unidad: pr.unidad as Unidad,
              unidadesPorEmpaque: pr.unidadesPorEmpaque,
              descripcion: pr.descripcion,
            })),
        },
      ];
    });
  }

  async obtenerPresentacion(id: string, ejecutor: Ejecutor = this.db): Promise<InfoPresentacion> {
    const [fila] = await ejecutor
      .select({ pr: presentacion, tipoVigencia: categoria.tipoVigencia, categoriaId: categoria.id })
      .from(presentacion)
      .innerJoin(producto, eq(producto.id, presentacion.productoId))
      .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
      .where(eq(presentacion.id, id));
    if (!fila) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Presentación no encontrada');
    return {
      id: fila.pr.id,
      productoId: fila.pr.productoId,
      cantidad: fila.pr.cantidad,
      unidad: fila.pr.unidad as Unidad,
      unidadesPorEmpaque: fila.pr.unidadesPorEmpaque,
      descripcion: fila.pr.descripcion,
      tipoVigencia: fila.tipoVigencia as TipoVigencia,
      categoriaId: fila.categoriaId,
    };
  }

  /** RF-11: propuesta de producto; advierte duplicados (RN-02) antes de crear. */
  async proponer(dto: PropuestaProducto, usuarioId: string, confirmarNuevo: boolean): Promise<Producto> {
    const normalizado = normalizarNombre(dto.nombre);
    if (!confirmarNuevo) {
      const candidatos = await this.db.execute<{ id: string; nombre: string; similitud: number }>(sql`
        SELECT id, nombre, similarity(nombre_normalizado, ${normalizado}) AS similitud FROM producto
        WHERE fusionado_en IS NULL AND similarity(nombre_normalizado, ${normalizado}) >= ${UMBRAL_DUPLICADO_PRODUCTO}
        ORDER BY similitud DESC LIMIT 5`);
      if (candidatos.rows.length > 0) {
        throw new ErrorHttp(HttpStatus.CONFLICT, 'Existen productos similares', 'Revise los candidatos antes de crear uno nuevo', {
          candidatos: candidatos.rows,
        });
      }
    }
    const [nuevo] = await this.db
      .insert(producto)
      .values({ categoriaId: dto.categoriaId, nombre: dto.nombre, nombreNormalizado: normalizado, marca: dto.marca ?? null, estado: 'pendiente', creadoPor: usuarioId })
      .returning({ id: producto.id });
    const unidadTexto = dto.unidadesPorEmpaque > 1 ? `${dto.unidadesPorEmpaque} × ${dto.cantidad} ${dto.unidad}` : `${dto.cantidad} ${dto.unidad}`;
    await this.db.insert(presentacion).values({
      productoId: nuevo!.id,
      gtin: dto.gtin ?? null,
      cantidad: dto.cantidad,
      unidad: dto.unidad,
      unidadesPorEmpaque: dto.unidadesPorEmpaque,
      descripcion: `${dto.nombre} ${unidadTexto}`,
    });
    await this.db.insert(sinonimo).values({ productoId: nuevo!.id, texto: dto.nombre, textoNormalizado: normalizado });
    this.eventos.emitir('caso.requerido', { tipo: 'producto_nuevo', objetoTipo: 'producto', objetoId: nuevo!.id, motivo: 'Producto propuesto por un reportante', prioridad: 4 });
    const [creado] = await this.detallar([nuevo!.id]);
    return creado!;
  }
}
