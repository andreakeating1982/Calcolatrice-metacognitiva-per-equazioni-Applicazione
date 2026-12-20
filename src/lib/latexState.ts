/* Conversione di uno STATO (equazione scritta in LaTeX) nella notazione da tastiera che il motore sa leggere.
 * Modulo a sé: lo usano sia il ramo libero (freeBranch) sia l'eliminazione dei denominatori, senza cicli di import. */

/** Conversione di uno STATO (equazione in LaTeX) nella notazione che il motore sa leggere. */
export function latexStateToPlain(input: string): string {
  let pos = 0;
  const group = (): string => {
    if (input[pos] !== '{') throw new Error('Gruppo LaTeX mancante');
    pos++;
    let out = '';
    while (pos < input.length && input[pos] !== '}') out += item();
    if (input[pos] !== '}') throw new Error('Gruppo LaTeX incompleto');
    pos++;
    return out;
  };
  const item = (): string => {
    const rest = input.slice(pos);
    if (rest.startsWith('\\left')) { pos += 5; return ''; }
    if (rest.startsWith('\\right')) { pos += 6; return ''; }
    if (rest.startsWith('\\cdot')) { pos += 5; return '*'; }
    if (rest.startsWith('\\times')) { pos += 6; return '*'; }
    if (rest.startsWith('\\div')) { pos += 4; return '/'; }
    if (rest.startsWith('\\mathrm{i}')) { pos += 10; return 'i'; }
    if (rest.startsWith('\\,') || rest.startsWith('\\;') || rest.startsWith('\\!')) { pos += 2; return ''; }
    if (rest.startsWith('{,}')) { pos += 3; return '.'; }
    const frac = rest.startsWith('\\dfrac') ? 6 : rest.startsWith('\\frac') ? 5 : 0;
    if (frac) { pos += frac; const a = group(); const b = group(); return `((${a})/(${b}))`; }
    if (rest.startsWith('\\sqrt')) {
      pos += 5;
      let index = '2';
      if (input[pos] === '[') { const end = input.indexOf(']', pos); if (end < 0) throw new Error('Indice mancante'); index = input.slice(pos + 1, end); pos = end + 1; }
      const a = group();
      return `${index === '2' ? 'sqrt' : `root${index}`}(${a})`;
    }
    if (input[pos] === '^') {
      pos++;
      if (input[pos] === '{') { const g = group(); return /^\d+$/.test(g) ? `^${g}` : `^(${g})`; }
      return '^';
    }
    if (input[pos] === '{') return `(${group()})`;
    if (input[pos] === '\\') throw new Error('Comando LaTeX non riconosciuto');
    return input[pos++];
  };
  let out = '';
  while (pos < input.length) out += item();
  return out;
}
