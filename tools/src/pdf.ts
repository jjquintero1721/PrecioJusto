/**
 * Exporta los .docx de entregables/ a PDF con LibreOffice, actualizando antes la tabla de contenido
 * (LibreOffice no recalcula los números de página de los índices al convertir directamente).
 * Usa un perfil de LibreOffice aislado en tools/.lo-perfil con una macro Basic propia.
 * Uso: pnpm docs:pdf [ruta.docx ...]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PERFIL = path.join(RAIZ, 'tools', '.lo-perfil');
const SOFFICE = [
  process.env.SOFFICE,
  'C:/Program Files/LibreOffice/program/soffice.exe',
  '/usr/bin/soffice',
  '/Applications/LibreOffice.app/Contents/MacOS/soffice',
].find((r): r is string => Boolean(r) && existsSync(r!));

const MACRO = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE script:module PUBLIC "-//OpenOffice.org//DTD OfficeDocument 1.0//EN" "module.dtd">
<script:module xmlns:script="http://openoffice.org/2000/script" script:name="Module1" script:language="StarBasic">
Sub ExportarPDF(entrada As String, salida As String)
  Dim carga(0) As New com.sun.star.beans.PropertyValue
  carga(0).Name = &quot;Hidden&quot;
  carga(0).Value = True
  doc = StarDesktop.loadComponentFromURL(ConvertToURL(entrada), &quot;_blank&quot;, 0, carga())
  doc.getTextFields().refresh()
  indices = doc.getDocumentIndexes()
  For pasada = 1 To 2
    For i = 0 To indices.getCount() - 1
      indices.getByIndex(i).update()
    Next i
  Next pasada
  Dim filtro(0) As New com.sun.star.beans.PropertyValue
  filtro(0).Name = &quot;FilterName&quot;
  filtro(0).Value = &quot;writer_pdf_Export&quot;
  doc.storeToURL(ConvertToURL(salida), filtro())
  doc.close(True)
End Sub
</script:module>`;

function prepararPerfil(): string {
  const url = pathToFileURL(PERFIL).href;
  const modulo = path.join(PERFIL, 'user', 'basic', 'Standard', 'Module1.xba');
  if (!existsSync(modulo)) {
    mkdirSync(PERFIL, { recursive: true });
    execFileSync(SOFFICE!, [`-env:UserInstallation=${url}`, '--headless', '--terminate_after_init'], { stdio: 'ignore' });
  }
  writeFileSync(modulo, MACRO, 'utf8');
  return url;
}

function docxEn(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const r = path.join(dir, n);
    if (statSync(r).isDirectory()) return docxEn(r);
    return n.endsWith('.docx') && !n.startsWith('~$') ? [r] : [];
  });
}

if (!SOFFICE) throw new Error('No se encontró LibreOffice; defina la variable SOFFICE');
const perfil = prepararPerfil();
const args = process.argv.slice(2);
const archivos = args.length > 0 ? args.map((a) => path.resolve(process.cwd(), a)) : docxEn(path.join(RAIZ, 'entregables'));
for (const docx of archivos) {
  const pdf = docx.replace(/\.docx$/, '.pdf');
  console.log(`→ ${path.relative(RAIZ, pdf)}`);
  const llamada = `macro:///Standard.Module1.ExportarPDF("${docx}","${pdf}")`;
  execFileSync(SOFFICE, [`-env:UserInstallation=${perfil}`, '--headless', '--invisible', llamada], { stdio: 'inherit' });
  if (!existsSync(pdf)) throw new Error(`No se generó ${pdf}`);
}
