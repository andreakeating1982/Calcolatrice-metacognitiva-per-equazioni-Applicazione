/* Pillola bianca dei SISTEMI (19/12/2026).
 *
 * Quando si risolve un sistema (di norma per SOSTITUZIONE) la pillola bianca di OGNI box riporta SEMPRE tutte le
 * equazioni del sistema, anche se il conto si svolge in una sola di esse. Così lo studente ricopia sul quaderno il
 * contenuto della pillola così com'è, con le due equazioni sempre scritte:
 *
 *      ⎧ y = 5 − x          ← riga che RESTA UGUALE (l'incognita ricavata o il valore già trovato)
 *      ⎩ 2x − 5 = 1         ← riga su cui si lavora in questo box
 *
 * La o le righe che restano uguali stanno in Step.systemKeepLatex (più righe separate da «\\»).
 * Questo modulo non dipende da nessun altro modulo dell'app: lo usano sia le pillole «dopo la risposta»
 * (equationProgress.ts, anche per il PDF) sia quelle «prima della risposta» con il conto in rosso (equationPreBoxPill.ts). */

/** Divide un contenuto LaTeX sui «\\» di primo livello: gli ambienti annidati (cases, alignedat…) e le graffe restano interi. */
export function splitTopLevel(content: string): string[] {
  const rows: string[] = [];
  let depth = 0, env = 0, start = 0;
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    if (c === '\\') {
      if (content.startsWith('\\begin{', i)) { env++; i += 5; continue; }        // poi la graffa col nome dell'ambiente si conta da sé
      if (content.startsWith('\\end{', i)) { env = Math.max(0, env - 1); i += 3; continue; }
      if (content[i + 1] === '\\' && depth === 0 && env === 0) { rows.push(content.slice(start, i)); start = i + 2; }
      i++;                                   // salta il carattere protetto: \{ \} \\ \,
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
  }
  rows.push(content.slice(start));
  return rows.map(row => row.trim()).filter(Boolean);
}

/** Righe di primo livello di un blocco \begin{gathered}…\end{gathered}; qualunque altro testo è una riga sola. */
export function topLevelRows(latex: string): string[] {
  const text = latex.trim();
  const match = /^\\begin\{gathered\}([\s\S]*)\\end\{gathered\}$/.exec(text);
  return match ? splitTopLevel(match[1]) : [text];
}

/** Riunisce le righe in una sola formula: una riga resta com'è, più righe diventano un blocco gathered. */
export const joinPillRows = (rows: string[]): string => (rows.length > 1 ? `\\begin{gathered}${rows.join('\\\\')}\\end{gathered}` : rows[0] ?? '');

/** Il sistema con la graffa: le righe che restano uguali, poi la riga di lavoro. */
export const systemBlock = (keep: string, row: string): string => `\\begin{cases}${keep}\\\\${row}\\end{cases}`;

const isSystemRow = (row: string): boolean => /^\s*\\begin\{cases\}/.test(row);
const withoutText = (s: string): string => s.replace(/\\(?:text|operatorname|mathrm)\{[^{}]*\}/g, '');
const norm = (s: string): string => s.replace(/\\(?:left|right)\b/g, '').replace(/\\[,;!]|\\q?quad/g, '').replace(/\\[dt]frac/g, '\\frac').replace(/\s+/g, '');

/** Riga «di servizio»: non è un'equazione del sistema ma un calcolo accanto ad essa (Δ, radici x₁ e x₂, coefficienti a, b, c, note). */
export function isAuxiliaryRow(plain: string): boolean {
  const s = plain.trim();
  if (!s.includes('=')) return true;
  if (/^\\(?:Delta|theta)\b/.test(s)) return true;
  if (/\\text\{|\\operatorname\{|\\q?quad/.test(s)) return true;
  if (/^[xyzt]_(?:\{[^}]+\}|\d+)\s*=/.test(s)) return true;           // x₁ = …, y₂ = …
  if (/^[a-df-su-w]\s*=/.test(s)) return true;                          // a = 2, b = …, c = … (i soli coefficienti)
  if (/^[PQTNV]\s*[(=]/.test(s)) return true;                           // P(x) = …
  if (/[<>]|\\(?:neq|ne|geq?|leq?|in|notin|Rightarrow)\b/.test(withoutText(s))) return true;
  return false;
}

/** Un sistema che arriva già scritto con la graffa (guida: per esempio il sistema ridotto in x e z dei sistemi a tre incognite) riceve
 *  le righe che restano uguali dei box precedenti (y = 7 − 2x − z), così la graffa ha SEMPRE tutte le equazioni.
 *  Non riceve invece le righe che la stessa pillola ricava più avanti (z = 8 − 5x): sarebbe anticiparle. */
function completeSystemRow(row: string, plain: string, keepRows: string[], later: Set<string>): string {
  const shown = /^(\s*\\begin\{cases\})([\s\S]*)(\\end\{cases\}\s*)$/.exec(row);
  const bare = /^\s*\\begin\{cases\}([\s\S]*)\\end\{cases\}\s*$/.exec(plain);
  if (!shown || !bare) return row;
  const have = new Set(splitTopLevel(bare[1]).map(norm));
  const missing = keepRows.filter(k => !have.has(norm(k)) && !later.has(norm(k)));
  return missing.length ? `${shown[1]}${missing.join('\\\\')}\\\\${shown[2]}${shown[3]}` : row;
}

export type ComposeInput = {
  /** Riga o righe (separate da «\\») che restano uguali. */
  keep: string;
  /** Righe da mostrare (con l'eventuale colore rosso del conto). */
  rows: string[];
  /** Le stesse righe senza colore, per riconoscerne il tipo (stessa lunghezza di rows). */
  plainRows?: string[];
  /** Equazione su cui si lavora, da usare quando il box mostra soltanto righe di servizio (Δ, radici). */
  working?: string;
};

/**
 * Trasforma le righe di una pillola in blocchi «sistema»:
 *  - ogni riga-equazione diventa  { righe che restano uguali ; riga di lavoro };
 *  - una riga identica a una di quelle che restano uguali non si ripete;
 *  - le righe di servizio (Δ, x₁, y₂…) restano sotto il sistema a cui si riferiscono;
 *  - se il box mostra solo righe di servizio, il sistema è scritto con l'equazione su cui si lavora.
 * Restituisce null quando non si può comporre il sistema in modo sicuro: chi chiama lascia allora la pillola com'era.
 */
export function composeSystemRows({ keep, rows, plainRows, working }: ComposeInput): string[] | null {
  const keepRows = splitTopLevel(keep);
  if (!keepRows.length) return null;
  const keepKeys = new Set(keepRows.map(norm));
  const plain = plainRows && plainRows.length === rows.length ? plainRows : rows;
  const out: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i], p = plain[i];
    if (!row.trim()) continue;
    if (keepKeys.has(norm(p))) continue;                                 // già scritta nella graffa
    if (isSystemRow(p)) { out.push(completeSystemRow(row, p, keepRows, new Set(plain.slice(i + 1).map(norm)))); continue; }   // è già un sistema: gli si aggiungono le righe che restano uguali
    if (isAuxiliaryRow(p)) {
      if (!out.length) {
        if (!working?.trim()) return null;
        out.push(systemBlock(keep, working.trim()));
      }
      out.push(row);
      continue;
    }
    out.push(systemBlock(keep, row));
  }
  if (!out.length) return working?.trim() ? [systemBlock(keep, working.trim())] : null;
  return out;
}

/** Pillola «prima della risposta»: sistema completo con il conto da svolgere in rosso (plain = stessa formula senza colore). */
export function composeSystemHighlight(keep: string, plain: string, highlighted: string, fallbackWorking?: string | string[]): { plain: string; highlighted: string } | null {
  const plainRows = topLevelRows(plain), shownRows = topLevelRows(highlighted);
  if (plainRows.length !== shownRows.length) return null;
  const keepKeys = new Set(splitTopLevel(keep).map(norm));
  // Se il box mostra solo righe di servizio (prove di Ruffini P(1)=…, funzione f=|x|…), il sistema si scrive con l'equazione corrente.
  // Candidati alla riga di lavoro: un'equazione vera (non di servizio, non un sistema) e diversa dalla riga che resta uguale.
  const usable = (row: string) => !!row && row.includes('=') && !row.includes('\\begin') && !isAuxiliaryRow(row) && !keepKeys.has(norm(row));
  const fallback = ([] as string[]).concat(fallbackWorking ?? []).find(usable);
  const working = plainRows.find(row => usable(row) && !isSystemRow(row)) ?? fallback;
  const a = composeSystemRows({ keep, rows: plainRows, working });
  const b = composeSystemRows({ keep, rows: shownRows, plainRows, working });
  if (!a || !b || a.length !== b.length) return null;
  return { plain: joinPillRows(a), highlighted: joinPillRows(b) };
}

/** «x^{2}=\dfrac{3}{3}=1» → «x^{2}=1»: l'equazione di lavoro dopo un passaggio scritto come catena di uguaglianze (null se non lo è).
 *  Le righe di servizio (Δ, x₁, P(−1)…) non sono equazioni di lavoro. */
export function chainedEquation(line: string): string | null {
  const text = line.trim();
  if (!text || text.includes('\\begin') || isAuxiliaryRow(text)) return null;
  const parts: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    else if (ch === '}' || ch === ')' || ch === ']') depth--;
    else if (ch === '=' && depth === 0) { parts.push(text.slice(start, i).trim()); start = i + 1; }
  }
  parts.push(text.slice(start).trim());
  if (parts.length !== 3 || parts.some(part => !part)) return null;
  return /[a-zA-Z]/.test(parts[0]) ? `${parts[0]}=${parts[2]}` : null;
}

/** Segnaposto di Step.systemKeepLatex: «la PRIMA equazione del sistema attivo». Serve ai sistemi risolti per riduzione o risultante:
 *  la prima equazione resta scritta accanto a quella ricavata. Si risolve con resolveKeep, quando il sistema attivo è noto. */
export const KEEP_FIRST_ROW = '@@RIGA1@@';

/** Sostituisce il segnaposto con la prima riga del sistema (blocco \\begin{cases}…); se il sistema non è un blocco cases restituisce '' (nessuna composizione). */
export function resolveKeep(keep: string, systemLatex: string): string {
  if (!keep.includes(KEEP_FIRST_ROW)) return keep;
  const match = /^\\begin\{cases\}([\s\S]*)\\end\{cases\}$/.exec((systemLatex || '').trim());
  const first = match ? splitTopLevel(match[1])[0] : '';
  return first ? keep.split(KEEP_FIRST_ROW).join(first) : '';
}
