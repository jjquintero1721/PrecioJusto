/**
 * Catálogo de demostración (ADR-0015): canasta de referencia con nombres genéricos (sin marcas reales),
 * precios base sintéticos en COP por unidad base y, para frescos, el nombre equivalente en SIPSA.
 */
import type { Unidad } from '@pj/domain';

export interface ProductoSemilla {
  nombre: string;
  categoria: string;
  /** Precio base sintético por kg, L o unidad. */
  base: number;
  presentaciones: Array<{ cantidad: number; unidad: Unidad; empaque?: number; descuentoVolumen?: number }>;
  sipsa?: string;
  sinonimos?: string[];
}

export const CATEGORIAS: Array<{ nombre: string; tipoVigencia: 'fresco' | 'empacado' }> = [
  { nombre: 'Frutas', tipoVigencia: 'fresco' },
  { nombre: 'Verduras y hortalizas', tipoVigencia: 'fresco' },
  { nombre: 'Tubérculos y plátanos', tipoVigencia: 'fresco' },
  { nombre: 'Carnes y huevos', tipoVigencia: 'fresco' },
  { nombre: 'Lácteos y panadería', tipoVigencia: 'fresco' },
  { nombre: 'Granos y abarrotes', tipoVigencia: 'empacado' },
  { nombre: 'Aceites y grasas', tipoVigencia: 'empacado' },
  { nombre: 'Bebidas', tipoVigencia: 'empacado' },
  { nombre: 'Aseo', tipoVigencia: 'empacado' },
  { nombre: 'Enlatados', tipoVigencia: 'empacado' },
];

const kgYLibra = [{ cantidad: 1, unidad: 'lb_co' as const }, { cantidad: 1, unidad: 'kg' as const }];

export const PRODUCTOS: ProductoSemilla[] = [
  { nombre: 'Tomate chonto', categoria: 'Verduras y hortalizas', base: 5200, presentaciones: kgYLibra, sipsa: 'Tomate' },
  { nombre: 'Cebolla cabezona blanca', categoria: 'Verduras y hortalizas', base: 3900, presentaciones: kgYLibra, sipsa: 'Cebolla cabezona blanca' },
  { nombre: 'Zanahoria', categoria: 'Verduras y hortalizas', base: 2900, presentaciones: kgYLibra, sipsa: 'Zanahoria' },
  { nombre: 'Habichuela', categoria: 'Verduras y hortalizas', base: 6200, presentaciones: [{ cantidad: 1, unidad: 'lb_co' }], sipsa: 'Habichuela' },
  { nombre: 'Ahuyama', categoria: 'Verduras y hortalizas', base: 1900, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sipsa: 'Ahuyama', sinonimos: ['zapallo'] },
  { nombre: 'Pimentón', categoria: 'Verduras y hortalizas', base: 5500, presentaciones: [{ cantidad: 1, unidad: 'lb_co' }], sipsa: 'Pimentón' },
  { nombre: 'Papa negra', categoria: 'Tubérculos y plátanos', base: 3100, presentaciones: [{ cantidad: 1, unidad: 'kg' }, { cantidad: 2.5, unidad: 'kg', descuentoVolumen: 0.95 }], sipsa: 'Papa negra', sinonimos: ['papa pastusa'] },
  { nombre: 'Papa criolla', categoria: 'Tubérculos y plátanos', base: 7200, presentaciones: kgYLibra, sipsa: 'Papa criolla' },
  { nombre: 'Plátano hartón verde', categoria: 'Tubérculos y plátanos', base: 2500, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sipsa: 'Plátano hartón verde' },
  { nombre: 'Yuca', categoria: 'Tubérculos y plátanos', base: 2900, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sipsa: 'Yuca' },
  { nombre: 'Banano', categoria: 'Frutas', base: 2700, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sipsa: 'Banano' },
  { nombre: 'Limón Tahití', categoria: 'Frutas', base: 3600, presentaciones: kgYLibra, sipsa: 'Limón Tahití' },
  { nombre: 'Tomate de árbol', categoria: 'Frutas', base: 6700, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sipsa: 'Tomate de árbol' },
  { nombre: 'Mora de Castilla', categoria: 'Frutas', base: 11500, presentaciones: [{ cantidad: 1, unidad: 'lb_co' }], sipsa: 'Mora de Castilla' },
  { nombre: 'Lulo', categoria: 'Frutas', base: 6300, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sipsa: 'Lulo' },
  { nombre: 'Mango Tommy', categoria: 'Frutas', base: 6800, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sipsa: 'Mango Tommy' },
  { nombre: 'Papaya Maradol', categoria: 'Frutas', base: 2700, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sipsa: 'Papaya Maradol' },
  { nombre: 'Huevo AA', categoria: 'Carnes y huevos', base: 600, presentaciones: [{ cantidad: 30, unidad: 'und', descuentoVolumen: 0.95 }, { cantidad: 1, unidad: 'docena' }] },
  { nombre: 'Pechuga de pollo', categoria: 'Carnes y huevos', base: 17500, presentaciones: [{ cantidad: 1, unidad: 'kg' }] },
  { nombre: 'Carne molida de res', categoria: 'Carnes y huevos', base: 26500, presentaciones: kgYLibra },
  { nombre: 'Leche entera', categoria: 'Lácteos y panadería', base: 4300, presentaciones: [{ cantidad: 1, unidad: 'L' }, { cantidad: 900, unidad: 'ml' }] },
  { nombre: 'Queso campesino', categoria: 'Lácteos y panadería', base: 22500, presentaciones: [{ cantidad: 1, unidad: 'lb_co' }] },
  { nombre: 'Pan tajado', categoria: 'Lácteos y panadería', base: 13000, presentaciones: [{ cantidad: 500, unidad: 'g' }] },
  { nombre: 'Arroz blanco', categoria: 'Granos y abarrotes', base: 4200, presentaciones: [{ cantidad: 500, unidad: 'g' }, { cantidad: 1, unidad: 'kg' }, { cantidad: 5, unidad: 'kg', descuentoVolumen: 0.92 }] },
  { nombre: 'Fríjol cargamanto', categoria: 'Granos y abarrotes', base: 11500, presentaciones: [{ cantidad: 500, unidad: 'g' }] },
  { nombre: 'Lenteja', categoria: 'Granos y abarrotes', base: 7600, presentaciones: [{ cantidad: 500, unidad: 'g' }] },
  { nombre: 'Azúcar blanca', categoria: 'Granos y abarrotes', base: 4700, presentaciones: [{ cantidad: 1, unidad: 'kg' }, { cantidad: 2.5, unidad: 'kg', descuentoVolumen: 0.95 }] },
  { nombre: 'Panela', categoria: 'Granos y abarrotes', base: 5200, presentaciones: [{ cantidad: 500, unidad: 'g' }], sinonimos: ['papelón', 'panela redonda'] },
  { nombre: 'Sal refinada', categoria: 'Granos y abarrotes', base: 2500, presentaciones: [{ cantidad: 500, unidad: 'g' }, { cantidad: 1, unidad: 'kg' }] },
  { nombre: 'Café molido', categoria: 'Granos y abarrotes', base: 39000, presentaciones: [{ cantidad: 250, unidad: 'g' }, { cantidad: 500, unidad: 'g', descuentoVolumen: 0.95 }] },
  { nombre: 'Chocolate de mesa', categoria: 'Granos y abarrotes', base: 27000, presentaciones: [{ cantidad: 250, unidad: 'g' }] },
  { nombre: 'Pasta spaghetti', categoria: 'Granos y abarrotes', base: 6500, presentaciones: [{ cantidad: 500, unidad: 'g' }] },
  { nombre: 'Harina de maíz precocida', categoria: 'Granos y abarrotes', base: 4300, presentaciones: [{ cantidad: 1, unidad: 'kg' }], sinonimos: ['harina para arepas'] },
  { nombre: 'Leche en polvo', categoria: 'Granos y abarrotes', base: 41000, presentaciones: [{ cantidad: 380, unidad: 'g' }] },
  { nombre: 'Aceite vegetal', categoria: 'Aceites y grasas', base: 9600, presentaciones: [{ cantidad: 900, unidad: 'ml' }, { cantidad: 1, unidad: 'L' }, { cantidad: 3, unidad: 'L', descuentoVolumen: 0.9 }] },
  { nombre: 'Gaseosa sabor cola', categoria: 'Bebidas', base: 3300, presentaciones: [{ cantidad: 400, unidad: 'ml', descuentoVolumen: 1.35 }, { cantidad: 1.5, unidad: 'L' }], sinonimos: ['refresco'] },
  { nombre: 'Agua sin gas', categoria: 'Bebidas', base: 2600, presentaciones: [{ cantidad: 600, unidad: 'ml', descuentoVolumen: 1.4 }] },
  { nombre: 'Detergente en polvo', categoria: 'Aseo', base: 9700, presentaciones: [{ cantidad: 500, unidad: 'g' }, { cantidad: 1, unidad: 'kg', descuentoVolumen: 0.95 }] },
  { nombre: 'Jabón en barra para ropa', categoria: 'Aseo', base: 9200, presentaciones: [{ cantidad: 300, unidad: 'g' }] },
  { nombre: 'Papel higiénico', categoria: 'Aseo', base: 1850, presentaciones: [{ cantidad: 4, unidad: 'und' }, { cantidad: 12, unidad: 'und', descuentoVolumen: 0.9 }] },
  { nombre: 'Atún en agua', categoria: 'Enlatados', base: 46000, presentaciones: [{ cantidad: 160, unidad: 'g' }, { cantidad: 160, unidad: 'g', empaque: 3, descuentoVolumen: 0.9 }] },
];

/** Barrios reales de Armenia con coordenadas aproximadas; los establecimientos son ficticios. */
export const BARRIOS: Array<{ nombre: string; lat: number; lon: number }> = [
  { nombre: 'Centro', lat: 4.5339, lon: -75.6811 },
  { nombre: 'Granada', lat: 4.5402, lon: -75.6735 },
  { nombre: 'La Castellana', lat: 4.5479, lon: -75.6688 },
  { nombre: 'El Bosque', lat: 4.5283, lon: -75.6906 },
  { nombre: 'La Patria', lat: 4.5235, lon: -75.6742 },
  { nombre: 'Laureles', lat: 4.5455, lon: -75.6603 },
  { nombre: 'Nueva Cecilia', lat: 4.5096, lon: -75.6875 },
  { nombre: 'Puerto Espejo', lat: 4.5049, lon: -75.6969 },
  { nombre: 'La Clarita', lat: 4.5170, lon: -75.6660 },
  { nombre: 'Los Quindos', lat: 4.5205, lon: -75.6987 },
  { nombre: 'Galán', lat: 4.5381, lon: -75.6933 },
  { nombre: 'El Placer', lat: 4.5130, lon: -75.6790 },
];

export const ESTABLECIMIENTOS: Array<{ nombre: string; tipo: 'tienda' | 'minimercado' | 'supermercado' | 'plaza'; perfil: 'super' | 'descuento' | 'mini' | 'tienda' | 'plaza'; barrio: string }> = [
  { nombre: 'Supermercado El Ahorro Centro', tipo: 'supermercado', perfil: 'super', barrio: 'Centro' },
  { nombre: 'Supermercado El Ahorro Norte', tipo: 'supermercado', perfil: 'super', barrio: 'La Castellana' },
  { nombre: 'Hipermercado Quindío Sur', tipo: 'supermercado', perfil: 'super', barrio: 'La Clarita' },
  { nombre: 'Mercados La Cosecha', tipo: 'supermercado', perfil: 'super', barrio: 'Granada' },
  { nombre: 'Precio Bajo Galán', tipo: 'supermercado', perfil: 'descuento', barrio: 'Galán' },
  { nombre: 'Precio Bajo La Patria', tipo: 'supermercado', perfil: 'descuento', barrio: 'La Patria' },
  { nombre: 'Precio Bajo Nueva Cecilia', tipo: 'supermercado', perfil: 'descuento', barrio: 'Nueva Cecilia' },
  { nombre: 'Súper Económico Laureles', tipo: 'supermercado', perfil: 'descuento', barrio: 'Laureles' },
  { nombre: 'Minimercado La Esquina', tipo: 'minimercado', perfil: 'mini', barrio: 'El Bosque' },
  { nombre: 'Autoservicio Don Pacho', tipo: 'minimercado', perfil: 'mini', barrio: 'Granada' },
  { nombre: 'Minimercado Los Quindos', tipo: 'minimercado', perfil: 'mini', barrio: 'Los Quindos' },
  { nombre: 'Surtimercado El Placer', tipo: 'minimercado', perfil: 'mini', barrio: 'El Placer' },
  { nombre: 'Tienda Don Hernando', tipo: 'tienda', perfil: 'tienda', barrio: 'Centro' },
  { nombre: 'Tienda Doña Rosa', tipo: 'tienda', perfil: 'tienda', barrio: 'La Patria' },
  { nombre: 'Tienda El Paisa', tipo: 'tienda', perfil: 'tienda', barrio: 'Puerto Espejo' },
  { nombre: 'Granero La Bendición', tipo: 'tienda', perfil: 'tienda', barrio: 'Nueva Cecilia' },
  { nombre: 'Tienda Mi Barrio', tipo: 'tienda', perfil: 'tienda', barrio: 'La Clarita' },
  { nombre: 'Tienda Los Almendros', tipo: 'tienda', perfil: 'tienda', barrio: 'Laureles' },
  { nombre: 'Tienda La Ceiba', tipo: 'tienda', perfil: 'tienda', barrio: 'El Bosque' },
  { nombre: 'Tienda Don Arturo', tipo: 'tienda', perfil: 'tienda', barrio: 'Galán' },
  { nombre: 'Tienda La Frontera', tipo: 'tienda', perfil: 'tienda', barrio: 'Los Quindos' },
  { nombre: 'Tienda El Guadual', tipo: 'tienda', perfil: 'tienda', barrio: 'La Castellana' },
  { nombre: 'Granero San José', tipo: 'tienda', perfil: 'tienda', barrio: 'El Placer' },
  { nombre: 'Tienda Doña Marleny', tipo: 'tienda', perfil: 'tienda', barrio: 'Granada' },
  { nombre: 'Tienda El Cafetal', tipo: 'tienda', perfil: 'tienda', barrio: 'Centro' },
  { nombre: 'Tienda Las Palmas', tipo: 'tienda', perfil: 'tienda', barrio: 'Puerto Espejo' },
  { nombre: 'Fruver La Huerta', tipo: 'tienda', perfil: 'plaza', barrio: 'La Patria' },
  { nombre: 'Plaza de mercado, puesto Don Luis', tipo: 'plaza', perfil: 'plaza', barrio: 'Centro' },
  { nombre: 'Plaza de mercado, puesto La Abundancia', tipo: 'plaza', perfil: 'plaza', barrio: 'Centro' },
  { nombre: 'Fruver El Campesino', tipo: 'tienda', perfil: 'plaza', barrio: 'Galán' },
];
