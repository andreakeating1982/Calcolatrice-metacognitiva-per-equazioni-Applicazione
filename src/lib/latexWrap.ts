/* Formule lunghe su più righe (telefono).
 *
 * Una riga come  (3·(−2)+1)x + (3·(−1)+2)z = 13 − 3·7  è larga ~500 px, ma un box da telefono ne offre ~290: il calcolo evidenziato
 * in rosso potrebbe finire fuori schermo e lo studente dovrebbe scorrere di lato per trovarlo. Qui la riga si spezza SOLO ai segni
 * + − = che stanno fuori da ogni parentesi, mai dentro un calcolo, e solo se supera il numero di caratteri indicato.
 * Una riga corta resta identica a prima (stessa stringa), quindi nessun altro percorso cambia. */

/** Le righe a capo del telefono sono scritte con  \begin{alignedat}{1} … \end{alignedat}: KaTeX le disegna come «aligned» (stesse colonne),
 *  ma il nome è usato SOLO qui, quindi il PDF A4 le riconosce e le ricompone in una riga sola con unwrapLatex. */
const WRAP_OPEN = '\\begin{alignedat}{1}', WRAP_CLOSE = '\\end{alignedat}';
const wrapRows = (rows: string[]) => `${WRAP_OPEN}${rows.map(r => `&${r}`).join('\\\\')}${WRAP_CLOSE}`;

/** Caratteri «visibili» che entrano in un box da telefono con la scrittura grande dei box: ~17 px per carattere, riga utile di ~254 px (schermo da 360 px). */
export const WRAP_GLYPHS = 14;

/** Il segnaposto del calcolo (@@CALCOLO@@) verrà sostituito da un'operazione di circa tanti caratteri. */
const PLACEHOLDER_GLYPHS = 8;
const PLACEHOLDER = '@@CALCOLO@@';

const visible = (latex: string) => latex
  .replace(/\\(?:left|right)/g, '')
  .replace(/\\cdot/g, '·')
  .replace(/\\[a-zA-Z]+/g, 'c')
  .replace(/[{}^_\s]/g, '').length;

/** Lunghezza «visibile» approssimata: la frazione vale quanto il suo lato più largo, il segnaposto quanto un calcolo medio. */
export function glyphCount(latex: string, placeholderGlyphs = PLACEHOLDER_GLYPHS): number {
  let s = latex.split(PLACEHOLDER).join('p'.repeat(placeholderGlyphs));
  for (let pass = 0; pass < 6; pass++) {
    const next = s.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, (_m, a: string, b: string) => 'f'.repeat(Math.max(visible(a), visible(b), 1)));
    if (next === s) break;
    s = next;
  }
  return visible(s);
}

/** Pezzi della formula, spezzati prima di ogni + − = che sta fuori dalle parentesi. */
function segments(latex: string): string[] {
  const out: string[] = [];
  let depth = 0, start = 0, lastSignificant = '';
  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i];
    if (ch === '\\') {                                  // comando LaTeX: si salta per intero (\left, \right, \cdot, \frac…)
      let j = i + 1;
      while (j < latex.length && /[a-zA-Z]/.test(latex[j])) j++;
      lastSignificant = latex.slice(i, j) === '\\cdot' ? '·' : 'c';
      i = Math.max(j - 1, i);
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') { depth++; lastSignificant = ch; continue; }
    if (ch === ')' || ch === ']' || ch === '}') { depth--; lastSignificant = ch; continue; }
    if (/\s/.test(ch)) continue;
    const binary = ch === '=' || ch === '+' || (ch === '-' && /[0-9A-Za-z)\]}]/.test(lastSignificant));
    if (depth === 0 && binary && i > start) { out.push(latex.slice(start, i)); start = i; }
    lastSignificant = ch;
  }
  out.push(latex.slice(start));
  return out.map(s => s.trim()).filter(Boolean);
}

/** Spezza una formula lunga su più righe (ambiente alignedat{1}, allineate a sinistra). Se entra in una riga la restituisce invariata. */
export function wrapLongLatex(latex: string, budget = WRAP_GLYPHS, placeholderGlyphs = PLACEHOLDER_GLYPHS): string {
  if (!latex || /\\begin\{|\\\\/.test(latex) || glyphCount(latex, placeholderGlyphs) <= budget) return latex;
  const rows: string[] = [];
  let current = '';
  for (const piece of segments(latex)) {
    if (current && glyphCount(current + piece, placeholderGlyphs) > budget) { rows.push(current); current = piece; }
    else current += piece;
  }
  if (current) rows.push(current);
  if (rows.length < 2) return latex;
  return wrapRows(rows);
}

/** Ricompone le righe a capo del telefono in una riga sola (PDF: c'è tutto lo spazio dell'A4, e la riga intera si legge meglio). */
export function unwrapLatex(latex: string): string {
  return latex.replace(/\\begin\{alignedat\}\{1\}([\s\S]*?)\\end\{alignedat\}/g, (_m, body: string) => body.split('\\\\').map(r => r.replace(/^\s*&/, '')).join('')
    .replace(/\\Bigl\[/g, '\\left[').replace(/\\Bigr\]/g, '\\right]'));
}

/** Vero se la formula ha più termini fuori dalle parentesi (somma o differenza). */
export const isMultiTerm = (latex: string) => segments(latex).length > 1;

/** Righe di  M·[corpo]  oppure  M·corpo. Il corpo lungo va a capo ai segni + − fuori dalle parentesi, con quadre «grandi» aperte nella prima riga. */
function multipliedRows(factor: string, body: string, bracket: boolean, budget: number): string[] {
  const head = `${factor}\\cdot `, text = body.trim();
  if (/^-?\d+$/.test(text)) return [`${head}${text.startsWith('-') ? `\\left(${text}\\right)` : text}`];   // numero intero: 2·1, 2·(−2)
  if (!bracket) return [`${head}${text}`];
  const single = `${head}\\left[${text}\\right]`;
  const pieces = segments(text);
  if (pieces.length < 2 || glyphCount(single) <= budget) return [single];
  const rows: string[] = [];
  let current = `${head}\\Bigl[`, used = glyphCount(head) + 1, started = false;
  for (const piece of pieces) {
    const g = glyphCount(piece);
    if (started && used + g > budget) { rows.push(current); current = piece; used = g; }
    else { current += piece; used += g; started = true; }
  }
  rows.push(`${current}\\Bigr]`);
  return rows.length === 1 ? [single] : rows;     // una riga sola: quadre normali, che si adattano al contenuto
}

/** «Moltiplico entrambi i membri per M»:  M·[primo membro] = M·[secondo membro]. Entra in una riga? Resta una riga (stessa scrittura di prima). */
export function wrapMultiplied(factor: string, left: string, right: string, leftBracket: boolean, rightBracket: boolean, budget = WRAP_GLYPHS): string {
  const L = multipliedRows(factor, left, leftBracket, budget), R = multipliedRows(factor, right, rightBracket, budget);
  const oneLine = `${L[0]}=${R[0]}`;
  if (L.length === 1 && R.length === 1 && glyphCount(oneLine) <= budget) return oneLine;
  const rows = [...L, ...R.map((r, i) => (i === 0 ? `=${r}` : r))];
  return wrapRows(rows);
}
