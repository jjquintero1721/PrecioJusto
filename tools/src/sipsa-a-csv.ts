/**
 * Extrae los precios mayoristas de «Armenia, Mercar» de los anexos diarios de SIPSA (DANE) en Excel y
 * los escribe como CSV para la semilla de referencia (ADR-0015).
 * Fuente: Departamento Administrativo Nacional de Estadística (DANE), SIPSA — www.dane.gov.co
 * Uso: pnpm tsx tools/src/sipsa-a-csv.ts salida.csv anexo1.xlsx [anexo2.xlsx ...]
 */
import { writeFileSync } from 'node:fs';
import ExcelJS from 'exceljs';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MERCADO = 'Armenia, Mercar';

function fechaDe(texto: string): string {
  const m = texto.toLowerCase().match(/(\d{1,2}) de (\w+) de (\d{4})/);
  if (!m) throw new Error(`Fecha no reconocida: ${texto}`);
  const mes = MESES.indexOf(m[2]!) + 1;
  return `${m[3]}-${String(mes).padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
}

async function extraer(archivo: string): Promise<string[]> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.readFile(archivo);
  const hoja = libro.worksheets[0]!;
  const fecha = fechaDe(String(hoja.getRow(2).getCell(1).value ?? ''));
  const encabezado = hoja.getRow(3);
  let columna = -1;
  encabezado.eachCell((celda, n) => {
    if (columna < 0 && String(celda.value ?? '').replace(/\s+/g, ' ').startsWith(MERCADO)) columna = n;
  });
  if (columna < 0) return []; // la central no reportó ese día
  const filas: string[] = [];
  hoja.eachRow((fila, n) => {
    if (n < 5) return;
    const producto = String(fila.getCell(1).value ?? '').trim().replace(/\*$/, '');
    const precio = fila.getCell(columna).value;
    if (producto && typeof precio === 'number' && precio > 0) filas.push(`${fecha},"${MERCADO}","${producto.replace(/"/g, '')}",${precio}`);
  });
  return filas;
}

const [salida, ...archivos] = process.argv.slice(2);
if (!salida || archivos.length === 0) throw new Error('Uso: sipsa-a-csv salida.csv anexo.xlsx [...]');
const lineas = ['fecha,mercado,producto,precio_kg'];
for (const a of archivos) lineas.push(...(await extraer(a)));
writeFileSync(salida, `${lineas.join('\n')}\n`);
console.log(`${lineas.length - 1} precios escritos en ${salida}`);
