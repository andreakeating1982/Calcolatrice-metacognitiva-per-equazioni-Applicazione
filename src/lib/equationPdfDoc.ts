/**
 * Generatore vettoriale del PDF reale (`application/pdf`) per l'invio via email
 * della CALCOLATRICE METACOGNITIVA PER EQUAZIONI (modello: Calcolatrice
 * metacognitiva per proporzioni, `proportionPdfDoc.ts`).
 *
 * Rispetta le stesse regole contenutistiche di `equationPdf.ts`:
 * - intestazione con nome studente, classe, data e statistiche (escluse se completato automaticamente
 *   o se lo svolgimento è stato libero, senza feedback immediato);
 * - riga iniziale con l'equazione e poi SOLO le pillole blu confermate, nello stesso ordine
 *   dell'interfaccia, con frazioni impilate, radici con barra e indice, apici, pedici, sistemi
 *   e schema di Ruffini;
 * - risultato finale in marrone grassetto (in modalità libera anche la soluzione di riferimento);
 * - MAI una verifica finale, MAI il conteggio dei box dell'IA;
 * - margini 2 cm su tutti i 4 lati, OpenDyslexic incorporato (+ KaTeX per Δ, ⇒, θ e gli insiemi ℝ ℂ ℤ).
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { APP_NAME_SENTENCE } from '@/lib/appInfo';
import { equationToLatex } from '@/lib/equationNotationLatex';
import { buildEquationPills, pillLatex } from '@/lib/equationProgress';
import { schoolMonomialNotation } from '@/lib/schoolMonomialNotation';
import { unwrapLatex } from '@/lib/latexWrap';
import type { Exercise, Step } from '@/lib/equazioni';
import type { RuffiniStepSchema } from '@/lib/ruffiniSchema';
import type { PdfAnswer, PdfStudent } from '@/lib/equationPdf';

export type EquationPdfInput = {
  student: PdfStudent;
  exercise: Exercise;
  answers: PdfAnswer[];
  /** Solo nello svolgimento libero: soluzione matematica esatta da mostrare accanto a quella dell'utente. */
  reference?: Exercise | null;
};

export type EquationPdfFontBuffers = {
  regular: Uint8Array;
  bold: Uint8Array;
  mathRegular: Uint8Array;
  mathBold: Uint8Array;
  mathItalic: Uint8Array;
  mathBoldItalic: Uint8Array;
  ams: Uint8Array;
};

type KitFont = { hasGlyphForCodePoint(cp: number): boolean };
type FontSlot = { pdf: PDFFont; kit: KitFont };
/** Catene di font: OpenDyslexic → KaTeX_Main (Δ ⇒ ∈ …) → KaTeX_Math (lettere greche). */
type LoadedFonts = { regular: FontSlot[]; bold: FontSlot[]; ams: FontSlot[] };

const PAGE_W = 595.28; // A4 width (pt)
const PAGE_H = 841.89; // A4 height (pt)
const MARGIN = 56.69; // 2 cm su tutti e 4 i lati
const CONTENT_W = PAGE_W - 2 * MARGIN;

const COLOR_INK = rgb(0.102, 0.102, 0.102); // #1A1A1A
const COLOR_BROWN = rgb(0.545, 0.271, 0.075); // #8B4513
const COLOR_BROWN_TITLE = rgb(0.545, 0.227, 0.102); // #8B3A1A
const COLOR_BORDER = rgb(0.898, 0.878, 0.847); // #E5E0D8
const COLOR_MUTED = rgb(0.38, 0.33, 0.29);

let cachedFontBuffersPromise: Promise<EquationPdfFontBuffers> | null = null;

async function fetchFontBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Font PDF non disponibile (${url}): ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function loadBrowserFontBuffers(): Promise<EquationPdfFontBuffers> {
  if (!cachedFontBuffersPromise) {
    cachedFontBuffersPromise = Promise.all([
      fetchFontBytes('/fonts/OpenDyslexic-Regular.ttf'),
      fetchFontBytes('/fonts/OpenDyslexic-Bold.ttf'),
      fetchFontBytes('/katex/fonts/KaTeX_Main-Regular.ttf'),
      fetchFontBytes('/katex/fonts/KaTeX_Main-Bold.ttf'),
      fetchFontBytes('/katex/fonts/KaTeX_Math-Italic.ttf'),
      fetchFontBytes('/katex/fonts/KaTeX_Math-BoldItalic.ttf'),
      fetchFontBytes('/katex/fonts/KaTeX_AMS-Regular.ttf'),
    ]).then(([regular, bold, mathRegular, mathBold, mathItalic, mathBoldItalic, ams]) => ({
      regular, bold, mathRegular, mathBold, mathItalic, mathBoldItalic, ams,
    }));
    // Se una richiesta fallisce, la prossima prova riparte da zero.
    cachedFontBuffersPromise.catch(() => { cachedFontBuffersPromise = null; });
  }
  return cachedFontBuffersPromise;
}

async function embedFonts(doc: PDFDocument, buffers: EquationPdfFontBuffers): Promise<LoadedFonts> {
  doc.registerFontkit(fontkit as never);
  const fk = fontkit as unknown as { create(buf: Uint8Array): KitFont };
  const slot = async (buf: Uint8Array): Promise<FontSlot> => ({ pdf: await doc.embedFont(buf, { subset: true }), kit: fk.create(buf) });
  const [regular, bold, mathRegular, mathBold, mathItalic, mathBoldItalic, ams] = await Promise.all([
    slot(buffers.regular), slot(buffers.bold), slot(buffers.mathRegular), slot(buffers.mathBold),
    slot(buffers.mathItalic), slot(buffers.mathBoldItalic), slot(buffers.ams),
  ]);
  return { regular: [regular, mathRegular, mathItalic], bold: [bold, mathBold, mathBoldItalic], ams: [ams] };
}

// ============================================================================
// 1. Segmentazione testo per copertura glifi (OpenDyslexic → KaTeX)
// ============================================================================
type GlyphRun = { text: string; font: PDFFont; width: number };

function segmentText(text: string, size: number, bold: boolean, fonts: LoadedFonts, ams = false): GlyphRun[] {
  const chain = ams ? fonts.ams : bold ? fonts.bold : fonts.regular;
  const runs: GlyphRun[] = [];
  let current = '';
  let currentSlot: FontSlot | null = null;

  const flush = () => {
    if (!current || !currentSlot) return;
    runs.push({ text: current, font: currentSlot.pdf, width: currentSlot.pdf.widthOfTextAtSize(current, size) });
    current = '';
  };

  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined || cp === 10 || cp === 13) continue;
    const slot = chain.find(s => s.kit.hasGlyphForCodePoint(cp));
    if (!slot) continue;
    if (currentSlot === slot) {
      current += ch;
    } else {
      flush();
      current = ch;
      currentSlot = slot;
    }
  }
  flush();
  return runs;
}

function measureText(text: string, size: number, bold: boolean, fonts: LoadedFonts, ams = false): number {
  return segmentText(text, size, bold, fonts, ams).reduce((sum, r) => sum + r.width, 0);
}

function drawSegmentedText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  size: number,
  bold: boolean,
  color: ReturnType<typeof rgb>,
  fonts: LoadedFonts,
  ams = false,
): number {
  let cursor = x;
  for (const run of segmentText(text, size, bold, fonts, ams)) {
    page.drawText(run.text, { x: cursor, y, size, font: run.font, color });
    cursor += run.width;
  }
  return cursor;
}

function wrapPlainLines(text: string, maxW: number, size: number, bold: boolean, fonts: LoadedFonts): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r\n/g, '\n').split('\n')) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measureText(candidate, size, bold, fonts) <= maxW || !line) {
        line = candidate;
      } else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out.length ? out : [''];
}

// ============================================================================
// 2. Parser LaTeX leggero per le espressioni delle equazioni
// ============================================================================
type MathNode =
  | { kind: 'row'; items: MathNode[] }
  | { kind: 'text'; value: string; ams?: boolean }
  | { kind: 'space'; em: number }
  | { kind: 'frac'; num: MathNode; den: MathNode }
  | { kind: 'sqrt'; body: MathNode; index?: MathNode }
  | { kind: 'fenced'; open: string; close: string; body: MathNode }
  | { kind: 'overline'; body: MathNode }
  | { kind: 'script'; base: MathNode; sup?: MathNode; sub?: MathNode }
  | { kind: 'cases'; rows: MathNode[] }
  | { kind: 'gathered'; rows: MathNode[] };

const SYMBOL_MAP: Record<string, string> = {
  cdot: ' · ',
  times: ' × ',
  div: ' : ',
  pm: ' ± ',
  mp: ' ± ',
  neq: ' ≠ ',
  ne: ' ≠ ',
  le: ' ≤ ',
  leq: ' ≤ ',
  ge: ' ≥ ',
  geq: ' ≥ ',
  Longrightarrow: ' ⇒ ',
  Rightarrow: ' ⇒ ',
  implies: ' ⇒ ',
  to: ' → ',
  Delta: 'Δ',
  pi: 'π',
  infty: '∞',
  ln: 'ln',
  log: 'log',
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  cot: 'cot',
  '{': '{',
  '}': '}',
  '%': '%',
  cdots: ' ⋯ ',
  ldots: '…',
  in: ' ∈ ',
  theta: 'θ',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  lambda: 'λ',
  mu: 'μ',
  phi: 'φ',
  omega: 'ω',
  cup: ' ∪ ',
  cap: ' ∩ ',
  emptyset: '∅',
  varnothing: '∅',
  approx: ' ≈ ',
  vert: '|',
  lvert: '|',
  rvert: '|',
  mid: '|',
  lbrace: '{',
  rbrace: '}',
  setminus: ' ∖ ',
  Leftrightarrow: ' ⇔ ',
  leftrightarrow: ' ⇔ ',
  land: ' ∧ ',
  lor: ' ∨ ',
};

function parseLatexToAst(raw: string): MathNode {
  const s = schoolMonomialNotation(raw.trim());
  let pos = 0;

  function skipWs() {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  }

  function readBraced(): string {
    skipWs();
    if (pos >= s.length) return '';
    if (s[pos] !== '{') {
      if (s[pos] === '\\') {
        const start = pos;
        pos++;
        while (pos < s.length && /[a-zA-Z]/.test(s[pos])) pos++;
        if (pos === start + 1 && pos < s.length) pos++;
        return s.slice(start, pos);
      }
      return s[pos++];
    }
    pos++; // skip {
    let depth = 1;
    const start = pos;
    while (pos < s.length && depth > 0) {
      if (s[pos] === '\\') {
        pos += 2;
        continue;
      }
      if (s[pos] === '{') depth++;
      else if (s[pos] === '}') depth--;
      pos++;
    }
    return s.slice(start, depth === 0 ? pos - 1 : pos);
  }

  function readEnvironment(envName: string): string {
    const beginTag = `\\begin{${envName}}`;
    const endTag = `\\end{${envName}}`;
    // 19/12/2026: cerca la chiusura che corrisponde davvero (un ambiente con lo stesso nome può essere annidato).
    let depth = 1, from = pos;
    for (;;) {
      const endIdx = s.indexOf(endTag, from);
      if (endIdx < 0) {
        const rest = s.slice(pos);
        pos = s.length;
        return rest;
      }
      const beginIdx = s.indexOf(beginTag, from);
      if (beginIdx >= 0 && beginIdx < endIdx) { depth++; from = beginIdx + beginTag.length; continue; }
      depth--;
      if (depth === 0) {
        const content = s.slice(pos, endIdx);
        pos = endIdx + endTag.length;
        return content;
      }
      from = endIdx + endTag.length;
    }
  }

  function splitEnvRows(content: string): MathNode[] {
    const parts: string[] = [];
    let depth = 0;
    let env = 0;   // 19/12/2026: un «\\» dentro un ambiente annidato (cases dentro gathered, alignedat dentro cases) non separa le righe esterne
    let start = 0;
    for (let i = 0; i < content.length; i++) {
      if (content.startsWith('\\begin{', i)) env++;
      else if (content.startsWith('\\end{', i)) env = Math.max(0, env - 1);
      if (content[i] === '{') depth++;
      else if (content[i] === '}') depth = Math.max(0, depth - 1);
      else if (depth === 0 && env === 0 && content[i] === '\\' && content[i + 1] === '\\') {
        parts.push(content.slice(start, i));
        start = i + 2;
        i++;
      }
    }
    parts.push(content.slice(start));
    return parts.map(p => p.trim()).filter(Boolean).map(p => parseLatexToAst(p));
  }

  /** Legge il delimitatore dopo \left o \right: ( ) [ ] | \{ \} \vert, oppure '.' (nessuno). */
  function readDelimiter(): string {
    skipWs();
    if (pos >= s.length) return '';
    const ch = s[pos];
    if (ch === '.') {
      pos++;
      return '';
    }
    if (ch === '\\') {
      pos++;
      if (pos >= s.length) return '';
      if (!/[a-zA-Z]/.test(s[pos])) return s[pos++];
      const start = pos;
      while (pos < s.length && /[a-zA-Z]/.test(s[pos])) pos++;
      const name = s.slice(start, pos);
      if (name === 'vert' || name === 'lvert' || name === 'rvert') return '|';
      if (name === 'lbrace') return '{';
      if (name === 'rbrace') return '}';
      return '';
    }
    pos++;
    return ch;
  }

  function readAtom(): MathNode | null {
    skipWs();
    if (pos >= s.length) return null;
    const ch = s[pos];

    if (ch === '{') {
      const inner = readBraced();
      return parseLatexToAst(inner);
    }

    if (ch === '\\') {
      pos++;
      if (pos >= s.length) return null;
      const next = s[pos];
      if (!/[a-zA-Z]/.test(next)) {
        pos++;
        if (next === ',' || next === ';') return { kind: 'space', em: next === ';' ? 0.28 : 0.16 };
        if (next === '!' || next === ' ') return { kind: 'space', em: next === ' ' ? 0.22 : 0 };
        if (SYMBOL_MAP[next]) return { kind: 'text', value: SYMBOL_MAP[next] };
        return { kind: 'text', value: next };
      }
      const start = pos;
      while (pos < s.length && /[a-zA-Z]/.test(s[pos])) pos++;
      const cmd = s.slice(start, pos);

      if (cmd === 'left') {
        const open = readDelimiter();
        const innerStart = pos;
        let depth = 1;
        let i = pos;
        let rightIdx = -1;
        while (i < s.length) {
          if (s.startsWith('\\left', i) && !/[a-zA-Z]/.test(s[i + 5] ?? '')) {
            depth++;
            i += 5;
            continue;
          }
          if (s.startsWith('\\right', i) && !/[a-zA-Z]/.test(s[i + 6] ?? '')) {
            depth--;
            if (depth === 0) {
              rightIdx = i;
              break;
            }
            i += 6;
            continue;
          }
          i++;
        }
        const body = parseLatexToAst(s.slice(innerStart, rightIdx < 0 ? s.length : rightIdx));
        let close = '';
        if (rightIdx < 0) {
          pos = s.length;
        } else {
          pos = rightIdx + 6;
          close = readDelimiter();
        }
        return { kind: 'fenced', open, close, body };
      }
      if (cmd === 'right') {
        readDelimiter();
        return { kind: 'space', em: 0 };
      }
      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const num = parseLatexToAst(readBraced());
        const den = parseLatexToAst(readBraced());
        return { kind: 'frac', num, den };
      }
      if (cmd === 'sqrt') {
        skipWs();
        let index: MathNode | undefined;
        if (s[pos] === '[') {
          const close = s.indexOf(']', pos);
          if (close > pos) {
            index = parseLatexToAst(s.slice(pos + 1, close));
            pos = close + 1;
          }
        }
        const body = parseLatexToAst(readBraced());
        return { kind: 'sqrt', body, index };
      }
      if (cmd === 'overline') {
        return { kind: 'overline', body: parseLatexToAst(readBraced()) };
      }
      if (cmd === 'text' || cmd === 'mathrm' || cmd === 'textbf' || cmd === 'mathbf' || cmd === 'mathit' || cmd === 'operatorname') {
        return { kind: 'text', value: readBraced() };
      }
      if (cmd === 'mathbb') {
        return { kind: 'text', value: readBraced(), ams: true };
      }
      if (cmd === 'color') {
        readBraced(); // salta colore
        return { kind: 'space', em: 0 };
      }
      if (cmd === 'quad') return { kind: 'space', em: 0.9 };
      if (cmd === 'qquad') return { kind: 'space', em: 1.5 };
      if (cmd === 'begin') {
        const envName = readBraced().trim();
        const body = readEnvironment(envName);
        const rows = splitEnvRows(body);
        if (envName === 'cases') return { kind: 'cases', rows };
        return { kind: 'gathered', rows };
      }
      if (SYMBOL_MAP[cmd]) return { kind: 'text', value: SYMBOL_MAP[cmd] };
      return { kind: 'text', value: cmd };
    }

    // Operatori spaziati in modo leggibile per DSA
    if (ch === '=' || ch === ':' || ch === '+' || ch === '-') {
      pos++;
      if (ch === '=') return { kind: 'text', value: ' = ' };
      if (ch === ':') return { kind: 'text', value: ' : ' };
      if (ch === '+') return { kind: 'text', value: ' + ' };
      return { kind: 'text', value: ' − ' };
    }

    pos++;
    return { kind: 'text', value: ch };
  }

  const items: MathNode[] = [];
  while (pos < s.length) {
    skipWs();
    if (pos >= s.length) break;
    if (s[pos] === '^' || s[pos] === '_') {
      const isSup = s[pos] === '^';
      pos++;
      const arg = parseLatexToAst(readBraced());
      const prev = items.pop() ?? { kind: 'text', value: '' };
      if (prev.kind === 'script') {
        if (isSup) prev.sup = arg;
        else prev.sub = arg;
        items.push(prev);
      } else {
        items.push({ kind: 'script', base: prev, ...(isSup ? { sup: arg } : { sub: arg }) });
      }
      continue;
    }
    const atom = readAtom();
    if (!atom) break;
    // Compatta '-' unario iniziale o dopo '(', '=', ':', '·', '+' senza spazio prima del numero
    if (atom.kind === 'text' && atom.value === ' − ') {
      const prev = items[items.length - 1];
      const unary =
        !prev ||
        (prev.kind === 'text' && /[(=\[:·+−,]\s*$/.test(prev.value)) ||
        (prev.kind === 'space' && items.length === 1);
      if (unary) {
        items.push({ kind: 'text', value: '−' });
        continue;
      }
    }
    items.push(atom);
  }
  return items.length === 1 ? items[0] : { kind: 'row', items };
}

// ============================================================================
// 3. Misura e disegno vettoriale dei nodi matematici su pdf-lib
// ============================================================================
type BoxMetrics = { width: number; ascent: number; descent: number };

function measureMath(node: MathNode, size: number, bold: boolean, fonts: LoadedFonts): BoxMetrics {
  switch (node.kind) {
    case 'text':
      return {
        width: measureText(node.value, size, bold, fonts, node.ams),
        ascent: size * 0.85,
        descent: size * 0.25,
      };
    case 'space':
      return { width: size * node.em, ascent: size * 0.5, descent: 0 };
    case 'row': {
      let width = 0;
      let ascent = size * 0.8;
      let descent = size * 0.22;
      for (const item of node.items) {
        const m = measureMath(item, size, bold, fonts);
        width += m.width;
        ascent = Math.max(ascent, m.ascent);
        descent = Math.max(descent, m.descent);
      }
      return { width, ascent, descent };
    }
    case 'frac': {
      const subSize = Math.max(8, size * 0.82);
      const nm = measureMath(node.num, subSize, bold, fonts);
      const dm = measureMath(node.den, subSize, bold, fonts);
      const padX = Math.max(2.5, size * 0.2);
      const gap = Math.max(2, size * 0.16);
      const axis = size * 0.3;
      const barW = Math.max(nm.width, dm.width) + padX * 2;
      const ascent = axis + gap + nm.descent + nm.ascent;
      const descent = Math.max(size * 0.25, gap + dm.ascent + dm.descent - axis);
      return { width: barW + size * 0.22, ascent, descent };
    }
    case 'sqrt': {
      const bm = measureMath(node.body, size, bold, fonts);
      const tickW = size * 0.62;
      const padRight = size * 0.16;
      const lead = node.index ? Math.max(0, measureMath(node.index, Math.max(7.5, size * 0.52), bold, fonts).width - tickW * 0.3) : 0;
      return {
        width: lead + tickW + bm.width + padRight,
        ascent: bm.ascent + size * 0.22,
        descent: bm.descent,
      };
    }
    case 'overline': {
      const bm = measureMath(node.body, size, bold, fonts);
      return { width: bm.width, ascent: bm.ascent + size * 0.18, descent: bm.descent };
    }
    case 'fenced': {
      const bm = measureMath(node.body, size, bold, fonts);
      const tall = bm.ascent + bm.descent > size * 1.4;
      return {
        width: delimiterWidth(node.open, tall, size, bold, fonts) + bm.width + delimiterWidth(node.close, tall, size, bold, fonts),
        ascent: Math.max(bm.ascent, size * 0.85) + (tall ? size * 0.05 : 0),
        descent: Math.max(bm.descent, size * 0.25) + (tall ? size * 0.05 : 0),
      };
    }
    case 'script': {
      const bm = measureMath(node.base, size, bold, fonts);
      const scriptSize = Math.max(7.5, size * 0.68);
      const supM = node.sup ? measureMath(node.sup, scriptSize, bold, fonts) : null;
      const subM = node.sub ? measureMath(node.sub, scriptSize, bold, fonts) : null;
      const extraW = Math.max(supM?.width ?? 0, subM?.width ?? 0);
      const ascent = Math.max(bm.ascent, supM ? size * 0.42 + supM.ascent : 0);
      const descent = Math.max(bm.descent, subM ? size * 0.22 + subM.descent : 0);
      return { width: bm.width + extraW + size * 0.04, ascent, descent };
    }
    case 'cases':
    case 'gathered': {
      const gap = size * 0.42;
      const metrics = node.rows.map(r => measureMath(r, size, bold, fonts));
      const maxW = metrics.reduce((acc, m) => Math.max(acc, m.width), 0);
      const totalH =
        metrics.reduce((acc, m) => acc + m.ascent + m.descent, 0) +
        Math.max(0, metrics.length - 1) * gap;
      const braceW = node.kind === 'cases' ? size * 0.85 : 0;
      const midAxis = size * 0.3;
      return {
        width: braceW + maxW,
        ascent: totalH / 2 + midAxis,
        descent: Math.max(0, totalH / 2 - midAxis),
      };
    }
  }
}

function drawMath(
  page: PDFPage,
  node: MathNode,
  x: number,
  yBaseline: number,
  size: number,
  bold: boolean,
  color: ReturnType<typeof rgb>,
  fonts: LoadedFonts,
): BoxMetrics {
  const m = measureMath(node, size, bold, fonts);
  switch (node.kind) {
    case 'text':
      drawSegmentedText(page, node.value, x, yBaseline, size, bold, color, fonts, node.ams);
      return m;
    case 'space':
      return m;
    case 'row': {
      let cx = x;
      for (const item of node.items) {
        const im = drawMath(page, item, cx, yBaseline, size, bold, color, fonts);
        cx += im.width;
      }
      return m;
    }
    case 'frac': {
      const subSize = Math.max(8, size * 0.82);
      const nm = measureMath(node.num, subSize, bold, fonts);
      const dm = measureMath(node.den, subSize, bold, fonts);
      const padX = Math.max(2.5, size * 0.2);
      const gap = Math.max(2, size * 0.16);
      const axis = size * 0.3;
      const sideMargin = size * 0.11;
      const barW = Math.max(nm.width, dm.width) + padX * 2;
      const barX = x + sideMargin;
      const barY = yBaseline + axis;

      page.drawLine({
        start: { x: barX, y: barY },
        end: { x: barX + barW, y: barY },
        thickness: Math.max(0.85, size * 0.065),
        color,
      });

      const numX = barX + (barW - nm.width) / 2;
      const numY = barY + gap + nm.descent;
      drawMath(page, node.num, numX, numY, subSize, bold, color, fonts);

      const denX = barX + (barW - dm.width) / 2;
      const denY = barY - gap - dm.ascent;
      drawMath(page, node.den, denX, denY, subSize, bold, color, fonts);
      return m;
    }
    case 'sqrt': {
      const bm = measureMath(node.body, size, bold, fonts);
      const tickW = size * 0.62;
      if (node.index) {
        const idxSize = Math.max(7.5, size * 0.52);
        const idxW = measureMath(node.index, idxSize, bold, fonts).width;
        const lead = Math.max(0, idxW - tickW * 0.3);
        drawMath(page, node.index, x + lead - idxW + tickW * 0.28, yBaseline + bm.ascent * 0.45, idxSize, bold, color, fonts);
        x += lead;
      }
      const topY = yBaseline + bm.ascent + size * 0.14;
      const botY = yBaseline - bm.descent * 0.4;
      const midY = yBaseline + bm.ascent * 0.38;
      const thick = Math.max(0.9, size * 0.07);

      // Segno vettoriale √ + barra vinculum nitida
      page.drawLine({ start: { x: x + tickW * 0.06, y: midY }, end: { x: x + tickW * 0.26, y: midY + size * 0.05 }, thickness: thick, color });
      page.drawLine({ start: { x: x + tickW * 0.24, y: midY + size * 0.04 }, end: { x: x + tickW * 0.5, y: botY }, thickness: thick * 1.15, color });
      page.drawLine({ start: { x: x + tickW * 0.5, y: botY }, end: { x: x + tickW, y: topY }, thickness: thick, color });
      page.drawLine({ start: { x: x + tickW, y: topY }, end: { x: x + tickW + bm.width + size * 0.1, y: topY }, thickness: thick, color });

      drawMath(page, node.body, x + tickW + size * 0.03, yBaseline, size, bold, color, fonts);
      return m;
    }
    case 'overline': {
      const bm = drawMath(page, node.body, x, yBaseline, size, bold, color, fonts);
      const barY = yBaseline + bm.ascent + size * 0.1;
      page.drawLine({
        start: { x, y: barY },
        end: { x: x + bm.width, y: barY },
        thickness: Math.max(0.8, size * 0.06),
        color,
      });
      return m;
    }
    case 'fenced': {
      const bm = measureMath(node.body, size, bold, fonts);
      const tall = bm.ascent + bm.descent > size * 1.4;
      const top = yBaseline + m.ascent;
      const bottom = yBaseline - m.descent;
      let cx = x;
      cx += drawDelimiter(page, node.open, cx, top, bottom, yBaseline, size, bold, color, fonts, tall);
      drawMath(page, node.body, cx, yBaseline, size, bold, color, fonts);
      cx += bm.width;
      drawDelimiter(page, node.close, cx, top, bottom, yBaseline, size, bold, color, fonts, tall);
      return m;
    }
    case 'script': {
      const bm = drawMath(page, node.base, x, yBaseline, size, bold, color, fonts);
      const scriptSize = Math.max(7.5, size * 0.68);
      if (node.sup) {
        drawMath(page, node.sup, x + bm.width + size * 0.02, yBaseline + size * 0.42, scriptSize, bold, color, fonts);
      }
      if (node.sub) {
        drawMath(page, node.sub, x + bm.width + size * 0.02, yBaseline - size * 0.22, scriptSize, bold, color, fonts);
      }
      return m;
    }
    case 'cases':
    case 'gathered': {
      const gap = size * 0.42;
      const metrics = node.rows.map(r => measureMath(r, size, bold, fonts));
      const maxW = metrics.reduce((acc, rm) => Math.max(acc, rm.width), 0);
      const totalH =
        metrics.reduce((acc, rm) => acc + rm.ascent + rm.descent, 0) +
        Math.max(0, metrics.length - 1) * gap;
      const braceW = node.kind === 'cases' ? size * 0.85 : 0;
      const topY = yBaseline + m.ascent;
      const botY = topY - totalH;

      if (node.kind === 'cases') {
        const bx = x + braceW * 0.62;
        const midY = (topY + botY) / 2;
        const r = Math.min(6, totalH * 0.15);
        const thick = Math.max(1.0, size * 0.075);
        // Graffa sinistra { pulita in 3 tratti
        page.drawLine({ start: { x: bx + r * 0.55, y: topY - 1 }, end: { x: bx, y: topY - r }, thickness: thick, color });
        page.drawLine({ start: { x: bx, y: topY - r }, end: { x: bx, y: midY + r * 0.7 }, thickness: thick, color });
        page.drawLine({ start: { x: bx, y: midY + r * 0.7 }, end: { x: bx - r * 0.65, y: midY }, thickness: thick, color });
        page.drawLine({ start: { x: bx - r * 0.65, y: midY }, end: { x: bx, y: midY - r * 0.7 }, thickness: thick, color });
        page.drawLine({ start: { x: bx, y: midY - r * 0.7 }, end: { x: bx, y: botY + r }, thickness: thick, color });
        page.drawLine({ start: { x: bx, y: botY + r }, end: { x: bx + r * 0.55, y: botY + 1 }, thickness: thick, color });
      }

      let curTop = topY;
      for (let i = 0; i < node.rows.length; i++) {
        const rm = metrics[i];
        const rowY = curTop - rm.ascent;
        const rowX = node.kind === 'cases' ? x + braceW : x + (maxW - rm.width) / 2;
        drawMath(page, node.rows[i], rowX, rowY, size, bold, color, fonts);
        curTop -= rm.ascent + rm.descent + gap;
      }
      return m;
    }
  }
}


function delimiterWidth(d: string, tall: boolean, size: number, bold: boolean, fonts: LoadedFonts): number {
  if (!d) return 0;
  if (!tall) return measureText(d, size, bold, fonts);
  return size * (d === '|' ? 0.3 : 0.42);
}

/** Disegna ( ) [ ] | { } alti quanto il contenuto; restituisce la larghezza occupata. */
function drawDelimiter(
  page: PDFPage,
  d: string,
  x: number,
  top: number,
  bottom: number,
  baseline: number,
  size: number,
  bold: boolean,
  color: ReturnType<typeof rgb>,
  fonts: LoadedFonts,
  tall: boolean,
): number {
  const w = delimiterWidth(d, tall, size, bold, fonts);
  if (!d) return 0;
  if (!tall) {
    drawSegmentedText(page, d, x, baseline, size, bold, color, fonts);
    return w;
  }
  const thick = Math.max(0.9, size * 0.07);
  const seg = (x1: number, y1: number, x2: number, y2: number) =>
    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: thick, color });
  if (d === '|') {
    seg(x + w / 2, top, x + w / 2, bottom);
    return w;
  }
  if (d === '[' || d === ']') {
    const xv = d === '[' ? x + w * 0.35 : x + w * 0.65;
    const xe = d === '[' ? x + w * 0.8 : x + w * 0.2;
    seg(xe, top, xv, top);
    seg(xv, top, xv, bottom);
    seg(xv, bottom, xe, bottom);
    return w;
  }
  // parentesi tonde e graffe: arco a segmenti con la pancia verso l'esterno
  const opening = d === '(' || d === '{';
  const bulge = w * 0.62;
  const baseX = opening ? x + w * 0.85 : x + w * 0.15;
  const h = top - bottom;
  const steps = 14;
  let prevX = baseX;
  let prevY = top;
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    const px = baseX + (opening ? -1 : 1) * Math.sin(Math.PI * t) * bulge;
    const py = top - h * t;
    seg(prevX, prevY, px, py);
    prevX = px;
    prevY = py;
  }
  return w;
}

// ============================================================================
// 4. Costruzione del documento PDF completo
// ============================================================================
export function buildEquationPdfFileName(student: PdfStudent): string {
  const tag = [student.cognome.trim(), student.nome.trim()]
    .filter(Boolean)
    .join('-')
    .replace(/[^a-zA-Z0-9_-]/g, '');
  return tag ? `Equazione-${tag}.pdf` : 'Equazione-svolta.pdf';
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/** Segno meno tipografico per i numeri dello schema di Ruffini (+3 → +3, -8 → −8). */
function ruffiniToken(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.replace(/\s+/g, '').replace(/-/g, '−');
}

export async function buildEquationPdfBytes(
  { student, exercise, answers, reference }: EquationPdfInput,
  customFonts?: EquationPdfFontBuffers,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${exercise.original.includes(';') ? 'Sistema svolto' : 'Equazione svolta'} — ${APP_NAME_SENTENCE}`);
  doc.setProducer(APP_NAME_SENTENCE);
  doc.setCreator(APP_NAME_SENTENCE);

  const buffers = customFonts ?? (await loadBrowserFontBuffers());
  const fonts = await embedFonts(doc, buffers);

  const pages: PDFPage[] = [];
  let page = doc.addPage([PAGE_W, PAGE_H]);
  pages.push(page);
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = PAGE_H - MARGIN;
  };

  const ensure = (neededH: number) => {
    if (y - neededH < MARGIN + 16) newPage();
  };

  const drawCenteredTextLine = (
    text: string,
    size: number,
    bold: boolean,
    color: ReturnType<typeof rgb>,
    lineHeightRatio = 1.5,
  ) => {
    const lines = wrapPlainLines(text, CONTENT_W, size, bold, fonts);
    const stepH = size * lineHeightRatio;
    for (const line of lines) {
      ensure(stepH);
      const w = measureText(line, size, bold, fonts);
      drawSegmentedText(page, line, MARGIN + (CONTENT_W - w) / 2, y - size * 0.85, size, bold, color, fonts);
      y -= stepH;
    }
  };

  const drawCenteredFormula = (rawLatex: string, baseSize: number, bold: boolean, color: ReturnType<typeof rgb>) => {
    // 19/12/2026: sul telefono le righe lunghe vanno a capo con alignedat; nel PDF A4 c'è tutto lo spazio, quindi tornano righe intere
    // (come nel PDF HTML). Senza questo passaggio, dentro la graffa del sistema comparivano «&» e «1» letterali.
    const latex = unwrapLatex(rawLatex);
    let ast: MathNode;
    try {
      ast = parseLatexToAst(latex);
    } catch {
      // Rete di sicurezza: un comando LaTeX imprevisto non deve mai impedire l'invio del PDF.
      drawCenteredTextLine(latex.replace(/\\[a-zA-Z]+/g, ' ').replace(/[{}]/g, ''), baseSize, bold, color, 1.5);
      return;
    }
    let size = baseSize;
    let m = measureMath(ast, size, bold, fonts);
    if (m.width > CONTENT_W - 4 && m.width > 0) {
      size = Math.max(8.5, baseSize * ((CONTENT_W - 4) / m.width));
      m = measureMath(ast, size, bold, fonts);
    }
    const totalH = m.ascent + m.descent;
    ensure(totalH + 12);
    const x = MARGIN + Math.max(0, (CONTENT_W - m.width) / 2);
    const baseline = y - m.ascent;
    drawMath(page, ast, x, baseline, size, bold, color, fonts);
    y -= totalH + 14;
  };

  /** Schema di Ruffini completo (due linee verticali, una orizzontale, radice a sinistra, resto a destra). */
  const drawRuffini = (schema: RuffiniStepSchema) => {
    const m = schema.coeffs.length;
    const tokens = [...schema.coeffs, schema.root, ...(schema.productsAfter ?? []), ...(schema.bottomAfter ?? [])]
      .map(ruffiniToken)
      .filter(Boolean);
    const fs = 13;
    const widest = Math.max(fs * 2, ...tokens.map(t => measureText(t, fs, true, fonts)));
    const cols = m + 1; // colonna della radice + una colonna per coefficiente
    let cellW = widest + 14;
    if (cellW * cols > CONTENT_W - 8) cellW = (CONTENT_W - 8) / cols;
    const totalW = cellW * cols;
    const rowH = 23;
    ensure(rowH * 3 + 26);
    const x0 = MARGIN + (CONTENT_W - totalW) / 2;
    const gridTop = y - 4;
    const base1 = gridTop - rowH + 5;
    const base2 = base1 - rowH;
    const hLineY = base2 - 8;
    const base3 = hLineY - rowH + 5;
    const gridBottom = base3 - 7;
    const thick = 1.3;
    const line = (x1: number, y1: number, x2: number, y2: number) =>
      page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: thick, color: COLOR_INK });
    line(x0 + cellW, gridTop + 2, x0 + cellW, gridBottom);
    line(x0 + cellW * m, gridTop + 2, x0 + cellW * m, gridBottom);
    line(x0 + 3, hLineY, x0 + totalW - 3, hLineY);
    const put = (raw: string | null | undefined, col: number, baseline: number) => {
      const token = ruffiniToken(raw);
      if (!token) return;
      const w = measureText(token, fs, true, fonts);
      drawSegmentedText(page, token, x0 + cellW * col + (cellW - w) / 2, baseline, fs, true, COLOR_INK, fonts);
    };
    schema.coeffs.forEach((c, j) => put(c, j + 1, base1));
    put(schema.root, 0, base2);
    (schema.productsAfter ?? []).forEach((p, j) => { if (j > 0) put(p, j + 1, base2); });
    (schema.bottomAfter ?? []).forEach((b, j) => put(b, j + 1, base3));
    y = gridBottom - 12;
  };

  // --- Intestazione studente e statistiche (identica a equationPdf.ts) ---
  const completedAnswers = answers.slice(0, exercise.steps.length);
  const complete = completedAnswers.length === exercise.steps.length;

  const studentParts: string[] = [];
  const fullName = [student.cognome.trim(), student.nome.trim()].filter(Boolean).join(' ');
  if (fullName) studentParts.push(fullName);
  if (student.classe.trim()) studentParts.push(`Classe ${student.classe.trim()}`);
  if (student.data.trim()) studentParts.push(student.data.trim());

  // 18/12/2026: niente più «Risposte giuste al primo colpo» (come in equationPdf.ts): resta solo l'indicazione della modalità libera.
  const statsLine = exercise.allowWrongAnswers
    ? `Modalità senza feedback immediato · Box svolti: ${completedAnswers.length}`
    : '';

  if (studentParts.length || statsLine) {
    if (studentParts.length) {
      drawCenteredTextLine(studentParts.join('   ·   '), 14, true, COLOR_INK, 1.5);
    }
    if (statsLine) {
      drawCenteredTextLine(statsLine, 14, false, COLOR_INK, 1.5);
    }
    y -= 4;
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_W - MARGIN, y },
      thickness: 1,
      color: COLOR_BORDER,
    });
    y -= 18;
  }

  // --- Equazione di partenza ---
  drawCenteredFormula(equationToLatex(exercise.original), 15, false, COLOR_INK);

  // --- Passaggi svolti: SOLO il contenuto delle pillole blu confermate, nello stesso ordine ---
  const pills = buildEquationPills(exercise, completedAnswers);
  let inConditions = false;
  exercise.steps.slice(0, completedAnswers.length).forEach((step: Step, index) => {
    if (!completedAnswers[index]) return;
    if (/verifica/i.test(step.title)) return; // mai una verifica finale (regola BES)
    const isCondition = /condizion[ei] di esistenza/i.test(step.title);
    if (isCondition && !inConditions) {
      drawCenteredTextLine('CONDIZIONI DI ESISTENZA (C.E.)', 14, true, COLOR_BROWN_TITLE, 1.5);
    }
    inConditions = isCondition;
    const ruffini = step.ruffini;
    if (ruffini?.isLastInRound && ruffini.productsAfter && ruffini.bottomAfter) drawRuffini(ruffini);
    const latex = pillLatex(pills[index]);
    if (latex) drawCenteredFormula(latex, 15, false, COLOR_INK);
  });

  // --- Risultato finale (stesse regole di equationPdf.ts) ---
  const drawSolutionBlock = (ex: Exercise) => {
    if (ex.note) {
      drawCenteredTextLine(ex.note, 14, true, COLOR_BROWN, 1.5);
      return;
    }
    if (ex.solutionRows?.length) {
      for (const row of ex.solutionRows) {
        drawCenteredFormula(row, 15.5, true, COLOR_BROWN);
      }
      return;
    }
    const solution = ex.solutionLatex || ex.answerLatex.map((s, i) => `x_${i + 1}=${s}`).join('\\qquad ');
    drawCenteredFormula(solution, 15.5, true, COLOR_BROWN);
  };

  if (complete) {
    y -= 6;
    if (exercise.allowWrongAnswers) {
      drawCenteredTextLine('RISULTATO FINALE OTTENUTO DAI CALCOLI INSERITI', 14, true, COLOR_BROWN, 1.5);
      drawSolutionBlock(exercise);
      if (reference) {
        y -= 6;
        drawCenteredTextLine('SOLUZIONE MATEMATICA DI RIFERIMENTO', 14, true, COLOR_BROWN, 1.5);
        drawSolutionBlock(reference);
      }
    } else {
      drawCenteredTextLine('RISULTATO FINALE', 14, true, COLOR_BROWN, 1.5);
      drawSolutionBlock(exercise);
    }
  }

  // --- Numeri di pagina solo su documenti multi-pagina ---
  if (pages.length > 1) {
    const footerSize = 10;
    pages.forEach((p, idx) => {
      const label = `pagina ${idx + 1} di ${pages.length}`;
      const w = measureText(label, footerSize, false, fonts);
      drawSegmentedText(p, label, (PAGE_W - w) / 2, MARGIN - 22, footerSize, false, COLOR_MUTED, fonts);
    });
  }

  return doc.save();
}
