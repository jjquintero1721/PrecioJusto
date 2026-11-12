/**
 * Generador de documentos Word (.docx) a partir de fuentes Markdown.
 *
 * Convenciones de las fuentes (docs/fuentes/**.md):
 *  - Front matter YAML con: titulo, subtitulo, codigo, asignatura, corte, version, fecha,
 *    salida (ruta .docx relativa a la raíz), simulado (bool), historial [{version, fecha, descripcion, autor}].
 *  - Encabezados `#`..`####` numerados automáticamente; `{-}` al final evita la numeración;
 *    `{#sec:id}` define una etiqueta referenciable con `@sec:id`.
 *  - Figuras: párrafo con una sola imagen `![Título {#fig:id} | Fuente: ...](ruta.png)`; referencia `@fig:id`.
 *  - Tablas: párrafo `Tabla: Título {#tab:id} | Fuente: ...` justo antes de la tabla; referencia `@tab:id`.
 *  - Notas: `> [!NOTA] ...` e `> [!IMPORTANTE] ...` salen como párrafo con rótulo; `> [!SIMULADO] ...` se omite.
 *  - `<!-- salto -->` o `---` fuerza salto de página.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked, type Token, type Tokens } from 'marked';
import YAML from 'yaml';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type IParagraphOptions,
  type ParagraphChild,
} from 'docx';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CONFIG = JSON.parse(readFileSync(path.join(RAIZ, 'tools', 'docgen.config.json'), 'utf8')) as Config;

const ANCHO_UTIL_DXA = 9406; // Carta vertical con márgenes de 2,5 cm
const ANCHO_UTIL_HORIZONTAL_DXA = 13006; // Carta horizontal con márgenes de 2,5 cm
const ANCHO_MAX_IMG_PX = 620;
const ALTO_MAX_IMG_PX = 780;
const ANCHO_MAX_IMG_HORIZONTAL_PX = 860;
const ALTO_MAX_IMG_HORIZONTAL_PX = 400;
// Formato sobrio: Times New Roman, texto negro y tablas en escala de grises (tamaños de la plantilla IEEE).
const FUENTE = 'Times New Roman';
const TAM_TEXTO = 20; // 10 pt
const TAM_TABLA = 16; // 8 pt
const TAM_PORTADA = 24; // 12 pt
const GRIS_ENCABEZADO = 'D9D9D9';
const GRIS_BORDE = '808080';

interface Config {
  institucion: string;
  programa: string;
  seminario: string;
  periodo: string;
  ciudad: string;
  producto: string;
  proyecto: string;
  docente: string;
  facultad: string;
  integrantes: string[];
}

interface Version {
  version: string;
  fecha: string;
  descripcion: string;
  autor?: string;
}

interface Meta {
  titulo: string;
  subtitulo?: string;
  codigo?: string;
  asignatura?: string;
  corte?: string;
  version?: string;
  fecha?: string;
  salida: string;
  simulado?: boolean;
  historial?: Version[];
}

interface Formato {
  bold?: boolean;
  italics?: boolean;
  code?: boolean;
  size?: number;
  color?: string;
}

type Bloque = Paragraph | Table | TableOfContents;
interface Seccion {
  horizontal: boolean;
  bloques: Bloque[];
}

// ---------------------------------------------------------------------------
// Etiquetas y referencias cruzadas
// ---------------------------------------------------------------------------

const RE_ETIQUETA = /\s*\{#((?:fig|tab|sec):[\w-]+)\}/;
const RE_REFERENCIA = /@((?:fig|tab|sec):[\w-]+)/g;
const RE_SIN_NUMERO = /\s*\{-\}\s*$/;

class Referencias {
  private readonly etiquetas = new Map<string, string>();

  registrar(id: string, texto: string): void {
    if (this.etiquetas.has(id)) console.warn(`  ! etiqueta duplicada: ${id}`);
    this.etiquetas.set(id, texto);
  }

  resolver(id: string): string {
    const texto = this.etiquetas.get(id);
    if (!texto) {
      console.warn(`  ! referencia sin resolver: @${id}`);
      return `[${id}?]`;
    }
    return texto;
  }
}

function separarTituloFuente(texto: string): { titulo: string; id?: string; fuente?: string } {
  const [principal = '', fuente] = texto.split('|').map((s) => s.trim());
  const m = principal.match(RE_ETIQUETA);
  const titulo = principal.replace(RE_ETIQUETA, '').trim();
  return { titulo, id: m?.[1], fuente: fuente?.replace(/^Fuente:\s*/i, '') };
}

function esFigura(t: Token): t is Tokens.Paragraph {
  if (t.type !== 'paragraph') return false;
  const visibles = (t as Tokens.Paragraph).tokens.filter((x) => !(x.type === 'text' && x.raw.trim() === ''));
  return visibles.length === 1 && visibles[0]!.type === 'image';
}

function esLeyendaTabla(t: Token): t is Tokens.Paragraph {
  return t.type === 'paragraph' && /^Tabla:\s/.test((t as Tokens.Paragraph).text);
}

/** Primera pasada: numera encabezados, figuras y tablas para resolver referencias hacia adelante. */
function recolectarEtiquetas(tokens: Token[], refs: Referencias): void {
  const contadores = [0, 0, 0, 0];
  let figuras = 0;
  let tablas = 0;
  for (const t of tokens) {
    if (t.type === 'heading') {
      const h = t as Tokens.Heading;
      if (RE_SIN_NUMERO.test(h.text) || h.depth >= 4) continue;
      const numero = numerar(contadores, h.depth);
      const m = h.text.match(RE_ETIQUETA);
      if (m?.[1]) refs.registrar(m[1], `sección ${numero}`);
    } else if (esFigura(t)) {
      figuras++;
      const img = t.tokens.find((x) => x.type === 'image') as Tokens.Image;
      const { id } = separarTituloFuente(img.text);
      if (id) refs.registrar(id, `Figura ${figuras}`);
    } else if (esLeyendaTabla(t)) {
      tablas++;
      const { id } = separarTituloFuente(t.text.replace(/^Tabla:\s*/, ''));
      if (id) refs.registrar(id, `Tabla ${tablas}`);
    }
  }
}

function numerar(contadores: number[], nivel: number): string {
  const i = Math.min(nivel, contadores.length) - 1;
  contadores[i] = (contadores[i] ?? 0) + 1;
  for (let j = i + 1; j < contadores.length; j++) contadores[j] = 0;
  return contadores.slice(0, i + 1).join('.');
}

// ---------------------------------------------------------------------------
// Conversión de elementos en línea
// ---------------------------------------------------------------------------

function decodificar(texto: string): string {
  return texto
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function corridaTexto(texto: string, f: Formato): TextRun {
  return new TextRun({
    text: decodificar(texto),
    bold: f.bold,
    italics: f.italics,
    size: f.code ? (f.size ?? TAM_TEXTO) - 2 : f.size,
    color: f.color,
    font: f.code ? 'Consolas' : undefined,
  });
}

function textoConReferencias(texto: string, f: Formato, refs: Referencias): TextRun[] {
  const salida: TextRun[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(RE_REFERENCIA)) {
    if (m.index > ultimo) salida.push(corridaTexto(texto.slice(ultimo, m.index), f));
    salida.push(corridaTexto(refs.resolver(m[1]!), f));
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) salida.push(corridaTexto(texto.slice(ultimo), f));
  return salida;
}

function enLinea(tokens: Token[] | undefined, f: Formato, refs: Referencias): ParagraphChild[] {
  const salida: ParagraphChild[] = [];
  for (const t of tokens ?? []) {
    switch (t.type) {
      case 'text': {
        const tt = t as Tokens.Text;
        if (tt.tokens && tt.tokens.length > 0) salida.push(...enLinea(tt.tokens, f, refs));
        else salida.push(...textoConReferencias(tt.text, f, refs));
        break;
      }
      case 'escape':
        salida.push(corridaTexto((t as Tokens.Escape).text, f));
        break;
      case 'strong':
        salida.push(...enLinea((t as Tokens.Strong).tokens, { ...f, bold: true }, refs));
        break;
      case 'em':
        salida.push(...enLinea((t as Tokens.Em).tokens, { ...f, italics: true }, refs));
        break;
      case 'del':
        salida.push(...enLinea((t as Tokens.Del).tokens, f, refs));
        break;
      case 'codespan':
        salida.push(corridaTexto((t as Tokens.Codespan).text, { ...f, code: true }));
        break;
      case 'br':
        salida.push(new TextRun({ break: 1 }));
        break;
      case 'html':
        if (/<br\s*\/?>/i.test((t as Tokens.HTML).text)) salida.push(new TextRun({ break: 1 }));
        break;
      case 'link': {
        const l = t as Tokens.Link;
        salida.push(
          new ExternalHyperlink({
            link: l.href,
            children: [
              new TextRun({
                text: decodificar(l.text),
                size: f.size,
              }),
            ],
          }),
        );
        break;
      }
      default:
        if ('text' in t && typeof t.text === 'string') salida.push(corridaTexto(t.text, f));
    }
  }
  return salida;
}

// ---------------------------------------------------------------------------
// Bloques
// ---------------------------------------------------------------------------

function dimensionesPng(buf: Buffer): { ancho: number; alto: number } {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('Solo se admiten imágenes PNG');
  return { ancho: buf.readUInt32BE(16), alto: buf.readUInt32BE(20) };
}

function leyenda(etiqueta: string, titulo: string, opciones: IParagraphOptions = {}): Paragraph {
  return new Paragraph({
    style: 'Caption',
    alignment: AlignmentType.CENTER,
    ...opciones,
    children: [new TextRun({ text: `${etiqueta}. `, bold: true, size: TAM_TABLA }), new TextRun({ text: titulo, size: TAM_TABLA })],
  });
}

function notaFuente(fuente: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 240 },
    children: [new TextRun({ text: `Fuente: ${fuente}`, size: TAM_TABLA, italics: true })],
  });
}

class Constructor {
  private contadores = [0, 0, 0, 0];
  private figuras = 0;
  private tablas = 0;
  private listasNumeradas = 0;
  private leyendaPendiente: { titulo: string; fuente?: string } | undefined;
  private horizontal = false;

  constructor(
    private readonly refs: Referencias,
    private readonly dirFuente: string,
  ) {}

  private get anchoUtil(): number {
    return this.horizontal ? ANCHO_UTIL_HORIZONTAL_DXA : ANCHO_UTIL_DXA;
  }

  bloques(tokens: Token[]): Bloque[] {
    return this.secciones(tokens).flatMap((s) => s.bloques);
  }

  /** Divide el contenido en secciones verticales u horizontales según `<!-- horizontal -->` / `<!-- vertical -->`. */
  secciones(tokens: Token[]): Seccion[] {
    const salida: Seccion[] = [{ horizontal: false, bloques: [] }];
    for (const t of tokens) {
      const cambio = t.type === 'html' ? (t as Tokens.HTML).text.match(/<!--\s*(horizontal|vertical)\s*-->/) : null;
      if (cambio) {
        this.horizontal = cambio[1] === 'horizontal';
        salida.push({ horizontal: this.horizontal, bloques: [] });
        continue;
      }
      salida.at(-1)!.bloques.push(...this.bloque(t));
    }
    return salida.filter((s, i) => i === 0 || s.bloques.length > 0);
  }

  private bloque(t: Token): Bloque[] {
    switch (t.type) {
      case 'heading':
        return [this.encabezado(t as Tokens.Heading)];
      case 'paragraph':
        if (esFigura(t)) return this.figura(t);
        if (esLeyendaTabla(t)) {
          const { titulo, fuente } = separarTituloFuente(t.text.replace(/^Tabla:\s*/, ''));
          this.leyendaPendiente = { titulo, fuente };
          return [];
        }
        return [this.parrafo((t as Tokens.Paragraph).tokens)];
      case 'list':
        return this.lista(t as Tokens.List, 0);
      case 'table':
        return this.tabla(t as Tokens.Table);
      case 'code':
        return this.codigo(t as Tokens.Code);
      case 'blockquote':
        return this.recuadro(t as Tokens.Blockquote);
      case 'hr':
        return [new Paragraph({ children: [new PageBreak()] })];
      case 'html':
        if (/<!--\s*salto\s*-->/.test((t as Tokens.HTML).text)) return [new Paragraph({ children: [new PageBreak()] })];
        return [];
      default:
        return [];
    }
  }

  private encabezado(h: Tokens.Heading): Paragraph {
    const sinNumero = RE_SIN_NUMERO.test(h.text);
    const texto = decodificar(h.text.replace(RE_SIN_NUMERO, '').replace(RE_ETIQUETA, '').trim());
    const prefijo = sinNumero || h.depth >= 4 ? '' : `${numerar(this.contadores, h.depth)}${h.depth === 1 ? '.' : ''} `;
    const niveles = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4];
    return new Paragraph({
      heading: niveles[Math.min(h.depth, 4) - 1],
      children: [new TextRun({ text: `${prefijo}${texto}` })],
    });
  }

  private parrafo(tokens: Token[], opciones: IParagraphOptions = {}): Paragraph {
    return new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      ...opciones,
      children: enLinea(tokens, {}, this.refs),
    });
  }

  private figura(p: Tokens.Paragraph): Bloque[] {
    const img = p.tokens.find((x) => x.type === 'image') as Tokens.Image;
    const ruta = path.resolve(this.dirFuente, img.href);
    if (!existsSync(ruta)) {
      console.warn(`  ! imagen no encontrada: ${ruta}`);
      return [new Paragraph({ children: [new TextRun({ text: `[Imagen faltante: ${img.href}]`, color: 'FF0000' })] })];
    }
    const datos = readFileSync(ruta);
    const { ancho, alto } = dimensionesPng(datos);
    const [maxAncho, maxAlto] = this.horizontal ? [ANCHO_MAX_IMG_HORIZONTAL_PX, ALTO_MAX_IMG_HORIZONTAL_PX] : [ANCHO_MAX_IMG_PX, ALTO_MAX_IMG_PX];
    const escala = Math.min(1, maxAncho / ancho, maxAlto / alto);
    this.figuras++;
    const { titulo, fuente } = separarTituloFuente(img.text);
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        keepNext: true,
        spacing: { before: 120, after: 60 },
        children: [
          new ImageRun({
            type: 'png',
            data: datos,
            transformation: { width: Math.round(ancho * escala), height: Math.round(alto * escala) },
          }),
        ],
      }),
      leyenda(`Figura ${this.figuras}`, titulo, { keepNext: true, spacing: { after: 0 } }),
      notaFuente(fuente ?? 'Elaboración propia.'),
    ];
  }

  private lista(l: Tokens.List, nivel: number): Paragraph[] {
    const salida: Paragraph[] = [];
    const instancia = l.ordered ? ++this.listasNumeradas : 0;
    for (const item of l.items) {
      let primero = true;
      for (const sub of item.tokens) {
        if (sub.type === 'list') {
          salida.push(...this.lista(sub as Tokens.List, nivel + 1));
          continue;
        }
        const inline = sub.type === 'text' || sub.type === 'paragraph' ? (sub as Tokens.Text).tokens : undefined;
        if (!inline) continue;
        salida.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { after: 60 },
            numbering: primero
              ? l.ordered
                ? { reference: 'numerada', level: nivel, instance: instancia }
                : { reference: 'vinetas', level: nivel }
              : undefined,
            indent: primero ? undefined : { left: 720 * (nivel + 1) },
            children: [
              ...(item.task ? [new TextRun({ text: item.checked ? '☑ ' : '☐ ' })] : []),
              ...enLinea(inline, {}, this.refs),
            ],
          }),
        );
        primero = false;
      }
    }
    return salida;
  }

  /**
   * Reparte el ancho útil en proporción al largo del contenido, garantizando que ninguna columna sea
   * más angosta que su palabra más larga (para que no se corten palabras como «EC-01» o «Prioridad»).
   */
  private anchosColumnas(t: Tokens.Table): number[] {
    const DXA_POR_CARACTER = 92; // Times New Roman 8 pt; los encabezados van en negrita
    const RELLENO_DXA = 220;
    const celdas = (c: number): string[] => [t.header[c]!.text, ...t.rows.map((r) => r[c]?.text ?? '')];
    const columnas = t.header.length;
    const pesos = Array.from({ length: columnas }, (_, c) => Math.min(Math.max(...celdas(c).map((x) => x.length), 4), 60));
    const minimos = Array.from({ length: columnas }, (_, c) => {
      const palabra = Math.max(...celdas(c).flatMap((x) => x.replace(/[*`]/g, '').split(/\s+/).map((p) => p.length)));
      return Math.min(palabra * DXA_POR_CARACTER + RELLENO_DXA, this.anchoUtil * 0.4);
    });
    const anchos = pesos.map(() => 0);
    let libres = Array.from({ length: columnas }, (_, c) => c);
    let disponible = this.anchoUtil;
    // Las columnas cuyo reparto proporcional quedaría bajo su mínimo se fijan en el mínimo y se reparte el resto.
    for (let cambio = true; cambio; ) {
      cambio = false;
      const total = libres.reduce((s, c) => s + pesos[c]!, 0);
      for (const c of libres) {
        if ((pesos[c]! / total) * disponible < minimos[c]!) {
          anchos[c] = minimos[c]!;
          disponible -= minimos[c]!;
          libres = libres.filter((x) => x !== c);
          cambio = true;
          break;
        }
      }
    }
    const total = libres.reduce((s, c) => s + pesos[c]!, 0);
    for (const c of libres) anchos[c] = (pesos[c]! / total) * disponible;
    return anchos.map((a) => Math.round(a));
  }

  private tabla(t: Tokens.Table): Bloque[] {
    const columnas = t.header.length;
    const anchos = this.anchosColumnas(t);
    const alineacion = (a: string | null): (typeof AlignmentType)[keyof typeof AlignmentType] =>
      a === 'center' ? AlignmentType.CENTER : a === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT;
    const borde = { style: BorderStyle.SINGLE, size: 4, color: GRIS_BORDE };
    const bordes = { top: borde, bottom: borde, left: borde, right: borde };

    const celda = (tokens: Token[], c: number, encabezado: boolean): TableCell =>
      new TableCell({
        width: { size: anchos[c]!, type: WidthType.DXA },
        borders: bordes,
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 40, bottom: 40, left: 80, right: 80 },
        shading: encabezado ? { type: ShadingType.CLEAR, color: 'auto', fill: GRIS_ENCABEZADO } : undefined,
        children: [
          new Paragraph({
            alignment: encabezado ? AlignmentType.CENTER : alineacion(t.align[c] ?? null),
            spacing: { after: 0, line: 240 },
            children: enLinea(
              tokens,
              encabezado ? { bold: true, size: TAM_TABLA } : { size: TAM_TABLA },
              this.refs,
            ),
          }),
        ],
      });

    const filas = [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: t.header.map((h, c) => celda(h.tokens, c, true)),
      }),
      ...t.rows.map(
        (r) =>
          new TableRow({
            cantSplit: true,
            children: Array.from({ length: columnas }, (_, c) => celda(r[c]?.tokens ?? [], c, false)),
          }),
      ),
    ];

    const salida: Bloque[] = [];
    const pendiente = this.leyendaPendiente;
    this.leyendaPendiente = undefined;
    if (pendiente) {
      this.tablas++;
      salida.push(leyenda(`Tabla ${this.tablas}`, pendiente.titulo, { keepNext: true, spacing: { before: 200, after: 80 } }));
    }
    salida.push(new Table({ rows: filas, columnWidths: anchos, width: { size: this.anchoUtil, type: WidthType.DXA } }));
    salida.push(pendiente ? notaFuente(pendiente.fuente ?? 'Elaboración propia.') : new Paragraph({ spacing: { after: 120 }, children: [] }));
    return salida;
  }

  private codigo(c: Tokens.Code): Paragraph[] {
    const lineas = c.text.split('\n');
    return lineas.map(
      (linea, i) =>
        new Paragraph({
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F2F2' },
          spacing: { after: i === lineas.length - 1 ? 160 : 0, line: 240 },
          keepLines: true,
          children: [new TextRun({ text: linea.length > 0 ? linea : ' ', font: 'Consolas', size: 16 })],
        }),
    );
  }

  private recuadro(b: Tokens.Blockquote): Paragraph[] {
    const rotulos: Record<string, string> = { NOTA: 'Nota. ', IMPORTANTE: 'Importante. ' };
    const salida: Paragraph[] = [];
    for (const [i, sub] of b.tokens.entries()) {
      if (sub.type === 'list') {
        salida.push(...this.lista(sub as Tokens.List, 0));
        continue;
      }
      if (sub.type !== 'paragraph' && sub.type !== 'text') continue;
      let tokens = (sub as Tokens.Paragraph).tokens;
      const rotulo: TextRun[] = [];
      if (i === 0) {
        const m = (sub as Tokens.Paragraph).text.match(/^\[!(\w+)\]\s*/);
        if (m) {
          // Los avisos de datos simulados se explican en la sustentación, no en el documento.
          if (m[1] === 'SIMULADO') return [];
          if (rotulos[m[1]!]) rotulo.push(new TextRun({ text: rotulos[m[1]!], bold: true }));
          tokens = marked.lexer((sub as Tokens.Paragraph).text.slice(m[0].length)).flatMap((x) => ('tokens' in x && x.tokens ? x.tokens : []));
        }
      }
      salida.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, children: [...rotulo, ...enLinea(tokens, {}, this.refs)] }));
    }
    return salida;
  }
}

// ---------------------------------------------------------------------------
// Portada, control de versiones y documento
// ---------------------------------------------------------------------------

function centrado(texto: string, opciones: { bold?: boolean; after?: number; before?: number } = {}): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: opciones.before ?? 0, after: opciones.after ?? 0, line: 276 },
    children: [new TextRun({ text: texto, size: TAM_PORTADA, bold: opciones.bold })],
  });
}

const LOGO = path.join(RAIZ, 'tools', 'recursos', 'logo-humboldt.png');

/** Portada de la plantilla del programa: título, integrantes, logo, institución, docente, ciudad y año. */
function portada(meta: Meta): Paragraph[] {
  const entregable = [meta.asignatura, meta.codigo, meta.corte ? `corte ${meta.corte}` : ''].filter(Boolean).join(' – ');
  const anio = (meta.fecha ?? '').slice(0, 4) || '2026';
  return [
    centrado(meta.titulo.toUpperCase(), { bold: true, after: 160 }),
    ...(entregable ? [centrado(entregable, { after: 0 })] : []),
    new Paragraph({ spacing: { after: 1100 }, children: [] }),
    ...CONFIG.integrantes.map((n) => centrado(n)),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 900, after: 900 },
      children: [new ImageRun({ type: 'png', data: readFileSync(LOGO), transformation: { width: 125, height: 125 } })],
    }),
    centrado(CONFIG.institucion, { after: 280 }),
    centrado(CONFIG.facultad, { after: 280 }),
    centrado(CONFIG.programa, { after: 1100 }),
    centrado(CONFIG.docente, { bold: true, after: 1100 }),
    centrado(CONFIG.ciudad),
    centrado(anio),
  ];
}

function controlVersiones(meta: Meta, refs: Referencias): Bloque[] {
  const historial = meta.historial ?? [{ version: meta.version ?? '1.0', fecha: meta.fecha ?? '', descripcion: 'Versión inicial.', autor: 'Equipo del proyecto' }];
  const md = [
    '| Versión | Fecha | Descripción del cambio | Autor(es) |',
    '|:---:|:---:|---|---|',
    ...historial.map((v) => `| ${v.version} | ${v.fecha} | ${v.descripcion} | ${v.autor ?? 'Equipo del proyecto'} |`),
  ].join('\n');
  const c = new Constructor(refs, RAIZ);
  return [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Control de versiones')] }),
    ...c.bloques(marked.lexer(md)),
  ];
}

function crearDocumento(meta: Meta, secciones: Seccion[], refs: Referencias): Document {
  return new Document({
    creator: 'Equipo del proyecto',
    title: meta.titulo,
    description: meta.subtitulo,
    features: { updateFields: true },
    styles: {
      default: {
        document: { run: { font: FUENTE, size: TAM_TEXTO, color: '000000' }, paragraph: { spacing: { line: 240, after: 100 } } },
      },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { size: TAM_TEXTO, bold: true, smallCaps: true }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 120, after: 160 } } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: TAM_TEXTO, bold: true, smallCaps: true }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, keepLines: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: TAM_TEXTO, italics: true }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, keepLines: true, outlineLevel: 1 } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: TAM_TEXTO, italics: true }, paragraph: { spacing: { before: 160, after: 60 }, keepNext: true, keepLines: true, outlineLevel: 2 } },
        { id: 'Heading4', name: 'Heading 4', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: TAM_TEXTO, italics: true }, paragraph: { spacing: { before: 120, after: 60 }, keepNext: true, outlineLevel: 3 } },
        { id: 'Caption', name: 'Caption', basedOn: 'Normal', next: 'Normal', run: { size: TAM_TABLA }, paragraph: { spacing: { after: 60 } } },
      ],
    },
    numbering: {
      config: [
        {
          reference: 'vinetas',
          levels: ['•', '◦', '▪', '–'].map((simbolo, nivel) => ({
            level: nivel,
            format: LevelFormat.BULLET,
            text: simbolo,
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720 * (nivel + 1) - 360, hanging: 360 } } },
          })),
        },
        {
          reference: 'numerada',
          levels: [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN, LevelFormat.DECIMAL].map((formato, nivel) => ({
            level: nivel,
            format: formato,
            text: `%${nivel + 1}.`,
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720 * (nivel + 1) - 360, hanging: 360 } } },
          })),
        },
      ],
    },
    sections: secciones.map((seccion, i) => ({
        properties: {
          titlePage: i === 0,
          page: {
            size: seccion.horizontal
              ? { width: 12240, height: 15840, orientation: PageOrientation.LANDSCAPE }
              : { width: 12240, height: 15840 },
            margin: { top: 1417, bottom: 1417, left: 1417, right: 1417, header: 708, footer: 708 },
          },
        },
        headers: {
          first: new Header({ children: [] }),
          default: new Header({
            children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ size: TAM_TEXTO, children: [PageNumber.CURRENT] })] })],
          }),
        },
        footers: { first: new Footer({ children: [] }), default: new Footer({ children: [] }) },
        children:
          i === 0
            ? [
                ...portada(meta),
                new Paragraph({ children: [new PageBreak()] }),
                ...controlVersiones(meta, refs),
                new Paragraph({ heading: HeadingLevel.TITLE, spacing: { before: 480 }, children: [new TextRun('Tabla de contenido')] }),
                new TableOfContents('Tabla de contenido', { hyperlink: true, headingStyleRange: '1-3' }),
                new Paragraph({ children: [new PageBreak()] }),
                ...seccion.bloques,
              ]
            : seccion.bloques,
      })),
  });
}

// ---------------------------------------------------------------------------
// Punto de entrada
// ---------------------------------------------------------------------------

/**
 * Expande `<!-- incluir: ruta [nivel=N] -->`: inserta el archivo .md indicado, o todos los .md de un
 * directorio en orden alfabético, degradando sus encabezados N niveles y separándolos con salto de página.
 */
function expandirInclusiones(texto: string, dir: string): string {
  return texto.replace(/<!--\s*incluir:\s*(\S+)(?:\s+nivel=(\d))?\s*-->/g, (_, ruta: string, nivel?: string) => {
    const destino = path.resolve(dir, ruta);
    const archivos = statSync(destino).isDirectory()
      ? readdirSync(destino)
          .filter((n) => n.endsWith('.md') && !n.startsWith('_') && n !== 'README.md')
          .sort()
          .map((n) => path.join(destino, n))
      : [destino];
    const prefijo = '#'.repeat(Number(nivel ?? 0));
    return archivos
      .map((a) =>
        readFileSync(a, 'utf8')
          .replace(/\r\n/g, '\n')
          .replace(/^---\n[\s\S]*?\n---\n/, '')
          .replace(/^(#{1,6}) /gm, `$1${prefijo} `),
      )
      .join('\n\n<!-- salto -->\n\n');
  });
}

function leerFuente(ruta: string): { meta: Meta; cuerpo: string } {
  const crudo = readFileSync(ruta, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const texto = expandirInclusiones(crudo, path.dirname(ruta));
  const m = texto.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`Sin front matter: ${ruta}`);
  return { meta: YAML.parse(m[1]!) as Meta, cuerpo: m[2]! };
}

export async function generar(ruta: string): Promise<string> {
  const { meta, cuerpo } = leerFuente(ruta);
  const tokens = marked.lexer(cuerpo);
  const refs = new Referencias();
  recolectarEtiquetas(tokens, refs);
  const secciones = new Constructor(refs, path.dirname(ruta)).secciones(tokens);
  const doc = crearDocumento(meta, secciones, refs);
  const salida = path.resolve(RAIZ, meta.salida);
  mkdirSync(path.dirname(salida), { recursive: true });
  writeFileSync(salida, await Packer.toBuffer(doc));
  return salida;
}

function fuentesConSalida(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) return fuentesConSalida(ruta);
    if (!nombre.endsWith('.md')) return [];
    return /^salida:/m.test(readFileSync(ruta, 'utf8').slice(0, 2000)) ? [ruta] : [];
  });
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const argumentos = process.argv.slice(2);
  const rutas = argumentos.length > 0 ? argumentos.map((a) => path.resolve(process.cwd(), a)) : fuentesConSalida(path.join(RAIZ, 'docs', 'fuentes'));
  for (const ruta of rutas) {
    console.log(`→ ${path.relative(RAIZ, ruta)}`);
    const salida = await generar(ruta);
    console.log(`  ✓ ${path.relative(RAIZ, salida)}`);
  }
}
