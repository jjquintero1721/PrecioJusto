/**
 * Presentación de la sustentación del corte 3 (pptxgenjs).
 * Uso: pnpm exec tsx tools/src/sustentacion.ts  → entregables/corte3/ambas/Sustentacion.pptx
 */
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';

const RAIZ = path.resolve(import.meta.dirname, '../..');
const RENDER = path.join(RAIZ, 'docs/diagramas/render');
const SALIDA = path.join(RAIZ, 'entregables/corte3/ambas/Sustentacion.pptx');

// Identidad de la PWA: verde cordillera y amarillo de etiqueta de precio.
// Mismo formato de los documentos: fondo blanco, texto negro, acentos en escala de grises y Times New Roman.
const C = { verde: '262626', verde2: '404040', hoja: '404040', amarillo: 'A6A6A6', crema: 'F2F2F2', niebla: 'FFFFFF', tinta: '000000', gris: '595959', blanco: 'FFFFFF', rojo: '000000' };
const TITULO = 'Times New Roman';
const TEXTO = 'Times New Roman';
const LOGO = path.join(RAIZ, 'tools/recursos/logo-humboldt.png');

const R = {
  ec04P95: '36,5 ms',
  ec04Err: '0 %',
  ec04SinCache: '48,4 ms',
  ec07P95: '196 ms',
};

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE'; // 13,33 × 7,5 pulgadas
pptx.author = 'Juan Jose Quintero Velasquez y Nicolas Santiago Carmona';
pptx.title = 'PrecioJusto — Sustentación del proyecto';

let numero = 0;
function diapositiva(titulo: string, opciones: { oscura?: boolean } = {}) {
  const s = pptx.addSlide();
  numero++;
  s.background = { color: C.niebla };
  if (titulo) {
    s.addText(titulo, { x: 0.6, y: 0.35, w: 12.1, h: 0.8, fontFace: TITULO, fontSize: 28, bold: true, color: C.tinta });
    s.addShape(pptx.ShapeType.rect, { x: 0.6, y: 1.15, w: 1.2, h: 0.08, fill: { color: C.amarillo }, line: { color: C.amarillo } });
  }
  s.addText(`${numero}`, { x: 12.4, y: 7.0, w: 0.6, h: 0.3, fontFace: TEXTO, fontSize: 10, color: C.gris, align: 'right' });
  return s;
}

function viñetas(s: PptxGenJS.Slide, items: string[], caja: { x: number; y: number; w: number; h: number }, tam = 18, color = C.tinta) {
  s.addText(
    items.map((t) => ({ text: t, options: { bullet: { indent: 18 }, paraSpaceAfter: 10 } })),
    { ...caja, fontFace: TEXTO, fontSize: tam, color, valign: 'top' },
  );
}

function tabla(s: PptxGenJS.Slide, filas: string[][], caja: { x: number; y: number; w: number }, anchos: number[], tam = 14) {
  const cuerpo = filas.map((f, i) =>
    f.map((t) => ({
      text: t,
      options: {
        bold: i === 0,
        color: i === 0 ? C.blanco : C.tinta,
        fill: { color: i === 0 ? C.verde : i % 2 === 0 ? C.blanco : C.niebla },
        fontFace: TEXTO,
        fontSize: tam,
        valign: 'middle' as const,
      },
    })),
  );
  s.addTable(cuerpo, { ...caja, colW: anchos, border: { type: 'solid', pt: 0.5, color: 'CBD6CF' }, margin: 0.08 });
}

function imagen(s: PptxGenJS.Slide, archivo: string, caja: { x: number; y: number; w: number; h: number }) {
  const ruta = path.join(RENDER, archivo);
  if (existsSync(ruta)) s.addImage({ path: ruta, ...caja, sizing: { type: 'contain', w: caja.w, h: caja.h } });
  else s.addText(`[Falta ${archivo}]`, { ...caja, fontFace: TEXTO, color: C.rojo });
}

/* 1. Portada: la misma estructura de la portada de los documentos */
{
  const s = diapositiva('');
  const centro = { x: 0.6, w: 12.1, align: 'center' as const, fontFace: TITULO, color: C.tinta };
  s.addText('PRECIOJUSTO', { ...centro, y: 0.5, h: 0.6, fontSize: 28, bold: true });
  s.addText('Diseño, evolución y evaluación de una plataforma colaborativa de comparación de precios entre tiendas y supermercados', { ...centro, y: 1.1, h: 0.8, fontSize: 18 });
  s.addText('Juan Jose Quintero Velasquez\nNicolas Santiago Carmona', { ...centro, y: 2.1, h: 0.8, fontSize: 16 });
  s.addImage({ path: LOGO, x: 5.99, y: 3.05, w: 1.35, h: 1.35 });
  s.addText(
    'Corporación Universitaria Empresarial Alexander von Humboldt\nFacultad de Ingenierías, Ingeniería de Software\nSeminario Nuclear 4: Arquitectura de Software II y Modelos de Calidad',
    { ...centro, y: 4.6, h: 1.1, fontSize: 14 },
  );
  s.addText('Rubén Darío Díaz Bautista', { ...centro, y: 5.9, h: 0.4, fontSize: 14, bold: true });
  s.addText('Armenia, Quindío, 2026', { ...centro, y: 6.4, h: 0.4, fontSize: 14 });
}

/* 2. Problema */
{
  const s = diapositiva('El problema');
  viñetas(s, [
    'El mismo producto cambia de precio entre tiendas a pocas cuadras, y el consumidor no lo sabe antes de salir.',
    'Las tiendas de barrio casi no publican precios en línea.',
    'Una plataforma colaborativa solo sirve si sus precios son creíbles, actuales y neutrales frente a los comercios.',
  ], { x: 0.6, y: 1.5, w: 7.2, h: 4.5 }, 20);
  s.addShape(pptx.ShapeType.roundRect, { x: 8.3, y: 1.6, w: 4.4, h: 4.2, fill: { color: C.crema }, line: { color: C.amarillo, width: 2, dashType: 'dash' }, rectRadius: 0.15 });
  s.addText([
    { text: 'Plataforma informativa\n', options: { bold: true, fontSize: 20, color: C.verde } },
    { text: 'No vende, no intermedia compras, no hace domicilios. Ordena por el criterio que elige el usuario y lo declara.', options: { fontSize: 16, color: C.tinta } },
  ], { x: 8.5, y: 1.8, w: 4.0, h: 3.8, fontFace: TEXTO, valign: 'top' });
}

/* 3. Escenarios */
{
  const s = diapositiva('Escenarios de calidad prioritarios');
  tabla(s, [
    ['Escenario', 'Atributo', 'Umbral'],
    ['EC-03', 'Credibilidad de los datos', 'Detección ≥ 90 %, falsos positivos ≤ 5 %'],
    ['EC-04', 'Desempeño', 'p95 ≤ 2 s con 500 usuarios, errores < 1 %'],
    ['EC-05', 'Mantenibilidad', 'Módulo comercial sin rediseño, ≤ 20 % de archivos del núcleo'],
    ['EC-02', 'Actualidad', 'Cambio de precio oficial visible en ≤ 60 s'],
    ['EC-06', 'Neutralidad', 'Orden solo por criterio declarado; promociones distinguibles'],
    ['EC-09', 'Privacidad', '0 coordenadas de usuarios persistidas'],
  ], { x: 0.6, y: 1.5, w: 12.1 }, [1.6, 3.6, 6.9], 16);
  s.addText('16 escenarios en total, todos con medida y umbral numérico (MC-E2).', { x: 0.6, y: 6.4, w: 12, h: 0.4, fontFace: TEXTO, fontSize: 14, color: C.gris });
}

/* 4. Arquitectura */
{
  const s = diapositiva('Arquitectura: monolito modular');
  imagen(s, 'c4-contenedores.png', { x: 0.4, y: 1.4, w: 8.6, h: 5.6 });
  viñetas(s, [
    'Monolito modular: equipo de 2 personas, consistencia transaccional (ADR-0001).',
    'Proyección de lectura indexada con PostGIS + caché de 30 s (ADR-0002).',
    'Tres puertos del núcleo: evidencias, promociones y decisiones de moderación (ADR-0024).',
    'Regla de dependencias verificada en cada integración.',
  ], { x: 9.2, y: 1.5, w: 3.8, h: 5.5 }, 14);
}

/* 5. Confianza */
{
  const s = diapositiva('Datos colaborativos confiables');
  viñetas(s, [
    'Peso por reputación y fuentes independientes: cuentas de la misma red cuentan como una.',
    'Decaimiento temporal según la vida media del producto (3 o 10 días).',
    'Anomalías con mediana y desviación absoluta mediana; banda SIPSA si hay pocos datos.',
    'Precio oficial del comercio como evidencia de peso 0,70 (ADR-0012).',
  ], { x: 0.6, y: 1.5, w: 7.4, h: 5 }, 18);
  s.addShape(pptx.ShapeType.roundRect, { x: 8.4, y: 1.7, w: 4.3, h: 3.6, fill: { color: C.verde }, line: { color: C.verde }, rectRadius: 0.15 });
  s.addText([
    { text: '91,3 %\n', options: { fontSize: 48, bold: true, color: C.amarillo, fontFace: TITULO } },
    { text: 'de detección de reportes falsos\n2,6 % de falsos positivos\n0 de 160 ataques coordinados quedan vigentes', options: { fontSize: 16, color: C.blanco } },
  ], { x: 8.6, y: 1.9, w: 3.9, h: 3.2, fontFace: TEXTO, align: 'center', valign: 'middle' });
  s.addText('La versión 1 no cumplió (85,9 %); se reemplazó con TDD (ADR-0023).', { x: 8.4, y: 5.5, w: 4.3, h: 0.8, fontFace: TEXTO, fontSize: 13, color: C.gris });
}

/* 6. Neutralidad */
{
  const s = diapositiva('Neutralidad verificable');
  imagen(s, 'capturas/comparar-promociones.png', { x: 0.6, y: 1.4, w: 3.3, h: 5.7 });
  viñetas(s, [
    'El orden depende solo del criterio elegido y siempre se declara (ADR-0013).',
    'Ningún plan de pago cambia el orden, la verificación ni la insignia.',
    'Las promociones van en un bloque aparte, etiquetadas (RN-C12).',
    'Los descuentos directos solo cuentan si el usuario lo pide (ADR-0025).',
    'Pruebas de invariancia del orden en dominio, integración y sistema.',
  ], { x: 4.4, y: 1.6, w: 8.3, h: 5.2 }, 19);
}

/* 7. Evolución */
{
  const s = diapositiva('Evolución: el módulo comercial (EC-05)');
  tabla(s, [
    ['Medida', 'Previsto', 'Real'],
    ['Archivos del núcleo modificados', '13 (18,8 %)', '22 (31,9 %)'],
    ['Rediseño estructural', 'Ninguno', 'Ninguno'],
    ['Puertos de extensión', '2', '3'],
    ['Esfuerzo (horas-persona)', '60,8 (PERT)', 'Sin registro'],
  ], { x: 0.6, y: 1.5, w: 7.6 }, [3.6, 2.0, 2.0], 16);
  viñetas(s, [
    'Los puertos funcionaron en la API.',
    'La PWA, sin puntos de extensión, concentró 7 de los 22 archivos.',
    'Veredicto: parcial. Lección: puertos en todas las capas.',
  ], { x: 8.6, y: 1.6, w: 4.2, h: 4.5 }, 17);
}

/* 8. ATAM */
{
  const s = diapositiva('Evaluación de la arquitectura (ATAM)');
  imagen(s, 'atam-arbol-utilidad.png', { x: 0.4, y: 1.4, w: 6.6, h: 5.6 });
  viñetas(s, [
    'Punto de sensibilidad: vida de la caché. La otra réplica converge en 29,8 s (umbral 60 s).',
    `Sin caché, el p95 de EC-04 pasa a ${R.ec04SinCache}.`,
    'Trade-off: caché local (desempeño, simplicidad) frente a actualidad entre réplicas.',
    'Riesgo: la PWA y el worker no tienen puntos de extensión.',
  ], { x: 7.2, y: 1.5, w: 5.8, h: 5.5 }, 16);
}

/* 9. Resultados */
{
  const s = diapositiva('Resultados de calidad (ISO/IEC 25040)');
  tabla(s, [
    ['Escenario', 'Medición', 'Resultado'],
    ['EC-04 Comparación, 500 usuarios', `p95 ${R.ec04P95}, errores ${R.ec04Err}`, 'Cumple'],
    ['EC-07 Cercanos, 200 usuarios', `p95 ${R.ec07P95}`, 'Cumple'],
    ['EC-02 Precio oficial', 'Máximo 29,8 s', 'Cumple'],
    ['EC-12 Ráfagas', '100 % rechazadas; p95 +20,6 %', 'Parcial'],
    ['EC-13 Accesibilidad', '0 violaciones graves (axe)', 'Cumple'],
    ['EC-14/15 Pagos', 'Firma e idempotencia', 'Cumple'],
    ['EC-05 Evolución', '31,9 % de archivos', 'Parcial'],
  ], { x: 0.6, y: 1.5, w: 12.1 }, [4.3, 5.4, 2.4], 15);
}

/* 10. Defecto encontrado */
{
  const s = diapositiva('Lo que encontró la evaluación');
  viñetas(s, [
    'El proceso de tareas periódicas no cargaba el módulo comercial: cada 15 minutos su recálculo descartaba los precios oficiales.',
    'Lo reveló una prueba de carga con latencias anómalas y una consulta a la base.',
    'Se corrigió con TDD: una prueba arma el contexto del worker tal como se despliega (PI-COM-09).',
    'Otras incidencias: invalidación de caché local (INC-06), exceso de EC-05 (INC-07), licencia de react-leaflet (INC-10).',
  ], { x: 0.6, y: 1.5, w: 12, h: 5 }, 19);
}

/* 11. Proceso */
{
  const s = diapositiva('Calidad del proceso y plan de mejora');
  tabla(s, [
    ['Fortaleza', 'Brecha', 'Acción'],
    ['32 ADR con alternativas', 'Historial con un solo autor', 'Ramas y PR por integrante'],
    ['13+ ciclos TDD con evidencia', 'Sin revisión por pares', 'Revisión cruzada obligatoria'],
    ['CI con reglas de arquitectura', 'Sin registro de horas', 'Horas por tarea'],
    ['Escenarios medibles', 'Datos de usuarios simulados', 'Aplicar instrumentos reales'],
  ], { x: 0.6, y: 1.5, w: 12.1 }, [4.0, 4.0, 4.1], 16);
  s.addText('Autoevaluación conceptual con CMMI V3.0 e ISO/IEC 33020 (MC-E6).', { x: 0.6, y: 6.2, w: 12, h: 0.4, fontFace: TEXTO, fontSize: 14, color: C.gris });
}

/* 12. Demostración */
{
  const s = diapositiva('Demostración');
  imagen(s, 'capturas/mi-comercio.png', { x: 0.5, y: 1.4, w: 7.6, h: 5.4 });
  viñetas(s, [
    'Consumidor: comparar, criterio, promociones aparte.',
    'Reportante: registrar sin conexión.',
    'Comercio: precio oficial y promoción.',
    'Moderador: verificar el reclamo.',
  ], { x: 8.4, y: 1.6, w: 4.5, h: 5 }, 17);
}

/* 13. Conclusiones */
{
  const s = diapositiva('Conclusiones');
  viñetas(s, [
    'Medir escenarios con umbrales permitió ver aciertos y límites con datos, no con impresiones.',
    'Los puertos de extensión funcionaron donde existían; faltaron en la interfaz.',
    'La credibilidad de los datos colaborativos se resolvió con diseño: independencia, decaimiento y anomalías.',
    'La neutralidad se convirtió en una propiedad que se prueba en cada integración.',
    'El proceso también se mide: horas y autoría son la primera mejora.',
  ], { x: 0.6, y: 1.5, w: 12, h: 5.3 }, 20);
}

mkdirSync(path.dirname(SALIDA), { recursive: true });
await pptx.writeFile({ fileName: SALIDA });
console.log('Presentación en', SALIDA);
