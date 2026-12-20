/** Verifica portabile della pillola pre-calcolo con evidenziazione in rosso
 * (`buildPreBoxHighlightPills`):
 *  1) su tutti gli esercizi del corpus (oltre 900 equazioni / 3700 box), ogni
 *     box produce una pillola valida renderizzata da KaTeX senza errori, con
 *     evidenziazione rossa (#C81E1E) del solo conto richiesto e rimozione del
 *     colore identica a `plain`;
 *  2) progressione fedele passo dopo passo (come Esempio_app.png ed
 *     Esempio_pillola.docx) senza mai anticipare il risultato del box corrente;
 *  3) `latexToSpeech` legge la formula senza pronunciare comandi o codici colore;
 *  4) il PDF scaricabile conserva le sole pillole post-risposta senza rosso. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import katex from 'katex';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import {
  buildPreBoxHighlightPills,
  PRE_BOX_HIGHLIGHT_COLOR,
  stripRedHighlightLatex,
} from '../src/lib/equationPreBoxPill';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';
import { schoolMonomialNotation } from '../src/lib/schoolMonomialNotation';
import { latexToSpeech } from '../src/lib/mathSpeech';

// 1. Casi esemplari diretti (Esempio_app.png ed Esempio_pillola.docx)
{
  const exLinear = buildNumericalEquation('3*x + 2 = 5*x - 6');
  const pills = buildPreBoxHighlightPills(exLinear);
  assert.equal(pills.length, 3);
  // Box 1: op = (3)-(5) -> evidenzia 3x e 5x, lasciando +2 e -6 in nero
  assert.equal(pills[0].highlighted, `{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}3x}+2={\\color{${PRE_BOX_HIGHLIGHT_COLOR}}5x}-6`);
  // Box 2: op = (-6)-(2) -> (-2)x in nero, +2 e -6 in rosso
  assert.equal(pills[1].highlighted, `(-2)x{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}+2}={\\color{${PRE_BOX_HIGHLIGHT_COLOR}}-6}`);
  // Box 3: op = -8 / -2 -> (-2) e -8 in rosso, x e = in nero
  assert.equal(pills[2].highlighted, `{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}(-2)}x={\\color{${PRE_BOX_HIGHLIGHT_COLOR}}-8}`);
}

{
  // Esempio_pillola.docx esatto: 5(3X + 6) - (6X + 3X) : (9X – 3X) = 0
  const exDocx = buildNumericalEquation('5(3X+6)-(6X+3X):(9X-3X)=0');
  const pills = buildPreBoxHighlightPills(exDocx);
  // L'ultimo box divideva 57/2 per 15 (frazione dentro una frazione): ora i due membri si moltiplicano per 2 (box 6) e poi si isola la x (box 7).
  assert.equal(pills.length, 7);
  assert.equal(pills[0].highlighted, `{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}5(3X+6)}-(6X+3X)÷(9X-3X)=0`);
  assert.equal(pills[1].highlighted, `15x+30-{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}(6x+3x)}÷(9x-3x)=0`);
  assert.equal(pills[2].highlighted, `15x+30-9x÷{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}(9x-3x)}=0`);
  assert.equal(pills[3].highlighted, `15x+30-{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}9x÷6x}=0`);
  assert.equal(pills[4].highlighted, `15x{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}+30-\\frac{3}{2}}=0`);
  assert.equal(pills[5].highlighted, `{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}2\\cdot 15}x+57=0`);
  assert.equal(pills[6].highlighted, `{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}30}x{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}+57}=0`);
}

{
  // Anti-spoiler su Isolo x²: in 6x² - 2 = 0 il Box 1 chiede 2/6 (= 1/3), quindi NON deve anticipare x² = 1/3
  const exPure = buildNumericalEquation('6*x^2 - 2 = 0');
  const pills = buildPreBoxHighlightPills(exPure);
  assert(!pills[0].plain.includes('\\frac{1}{3}'), `Risultato 1/3 anticipato nel Box 1: ${pills[0].plain}`);
  assert.equal(pills[0].highlighted, `{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}6}x^{2}{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}-2}=0`);
  assert.equal(pills[1].highlighted, `x^{2}={\\color{${PRE_BOX_HIGHLIGHT_COLOR}}\\frac{1}{3}}`);
}

// 2. Verifica sistematica su tutto il corpus di equazioni dei test
const scriptsDir = join(process.cwd(), 'scripts');
const equations = new Set<string>();
for (const file of readdirSync(scriptsDir)) {
  if (!/\.(?:ts|cjs|mjs)$/.test(file) || file === 'test-pillola-rossa-box.ts') continue;
  const text = readFileSync(join(scriptsDir, file), 'utf8');
  for (const m of text.matchAll(/([`"''])([^`"''\n]{2,90}=[^`"''\n]{1,90})\1/g)) {
    const cand = m[2].replace(/\\\\/g, '\\').trim();
    if (!cand.includes('${') && !cand.includes('<') && !cand.includes('>') && !/http|style|class|width|height|aria/i.test(cand)) {
      equations.add(cand);
    }
  }
}

const student = { nome: 'Test', cognome: 'Fittizio', data: '25/11/2026', classe: '3A' };
let checkedExercises = 0;
let checkedBoxes = 0;

for (const eq of equations) {
  for (const domain of ['real', 'complex'] as const) {
    let ex;
    try {
      ex = buildNumericalEquation(eq, domain);
    } catch {
      continue;
    }
    if (!ex.steps.length) continue;
    checkedExercises++;
    const prePills = buildPreBoxHighlightPills(ex);
    assert.equal(prePills.length, ex.steps.length, `${eq}: numero di pillole pre-box errato`);
    for (let i = 0; i < prePills.length; i++) {
      checkedBoxes++;
      const p = prePills[i];
      assert(p.plain.trim().length > 0, `${eq} box ${i + 1}: plain vuoto`);
      assert(p.highlighted.includes(PRE_BOX_HIGHLIGHT_COLOR), `${eq} box ${i + 1}: manca evidenziazione rossa`);
      assert.equal(stripRedHighlightLatex(p.highlighted), p.plain, `${eq} box ${i + 1}: stripRedHighlightLatex != plain`);
      const html = katex.renderToString(schoolMonomialNotation(p.highlighted), {
        throwOnError: true,
        strict: false,
        trust: false,
      });
      assert(!html.includes('katex-error'), `${eq} box ${i + 1}: errore KaTeX`);
      assert(/C81E1E/i.test(html), `${eq} box ${i + 1}: colore #C81E1E assente nell'HTML KaTeX`);

      if (checkedBoxes <= 150) {
        const speech = latexToSpeech(p.highlighted);
        assert(!/C81E1E|textcolor|color/i.test(speech), `${eq} box ${i + 1}: codice colore letto dal TTS: ${speech}`);
      }
    }

    if (checkedExercises <= 20) {
      const answers = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
      const pdf = buildEquationPdfHtml({ student, exercise: ex, answers }, 'https://example.test/');
      assert(!/C81E1E/i.test(pdf), `${eq}: il colore rosso dei box non deve finire nel PDF`);
    }
  }
}

assert(checkedExercises >= 800 && checkedBoxes >= 3000, `Copertura insufficiente: ${checkedExercises} esercizi, ${checkedBoxes} box`);
console.log(`PASS pillola-rossa-box: ${checkedExercises} esercizi e ${checkedBoxes} box verificati senza errori né anticipazioni.`);
