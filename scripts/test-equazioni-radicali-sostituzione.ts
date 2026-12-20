/** Verifica l'equazione della foto allegata (sqrt(x)+2)/(x^(-1)+1)=sqrt(x)
 * e le classi irrazionali estese:
 * 1. Sostituzione t = ᵏ√(A(x)) per equazioni irrazionali e fratte con esponenti
 *    negativi o frazionari e radicali nudi senza parentesi (√x).
 * 2. Singolo radicale in frazione con denominatori polinomiali in x.
 * 3. Combinazione lineare di due radici quadrate uguale a costante razionale.
 * Controlla: passi esclusivamente calcolati (nessuna domanda a scelta),
 * accettazione della lettera t nei box monomiali e polinomiali, assenza di
 * verifiche finali ridondanti, pillole progressive KaTeX e generazione PDF. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import katex from 'katex';
import { numericAnswer, type SolutionDomain } from '../src/lib/equazioni';
import { monomialAnswer } from '../src/lib/monomialAnswer';
import { polynomialAnswer } from '../src/lib/polynomialAnswer';
import { fractionSumAnswer } from '../src/lib/fractionSumAnswer';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';
import { normalizeKeyboardNotation } from '../src/lib/keyboardNotation';
import { normalizePhotoTranscription } from '../src/lib/photoTranscription';

const renderTex = (tex: string, context: string) => {
  assert.doesNotThrow(() => katex.renderToString(tex, { throwOnError: true, displayMode: true }), `KaTeX invalido (${context}): ${tex}`);
};

// 1. Tutte le notazioni d'ingresso per l'equazione della foto allegata
const photoInputs = [
  '(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)',
  '(√(x)+2)⁄(x^-1+1)=√(x)',
  '(√x+2)⁄(x^-1+1)=√x',
  normalizeKeyboardNotation('\\frac{\\sqrt{x}+2}{x^{-1}+1}=\\sqrt{x}'),
  normalizeKeyboardNotation(normalizePhotoTranscription('\\frac{\\sqrt{x}+2}{x^{-1}+1} = \\sqrt{x}')),
  '((x)^(1/2)+2)/(x^(-1)+1)=(x)^(1/2)',
  'sqrt(x)=(sqrt(x)+2)/(x^(-1)+1)',
];

for (const input of photoInputs) {
  const ex = buildNumericalEquation(input, 'real');
  assert.deepEqual(ex.answers, ['1/4'], `Soluzione errata per ${input}: ${JSON.stringify(ex.answers)}`);
  assert.equal(ex.note, undefined);
  assert(ex.steps.every(s => s.kind !== 'choice'), `Nessuna scelta multipla ammessa per ${input}`);
  assert(!ex.steps.some(s => /^Verifica\b/i.test(s.title)), `Nessuna verifica finale ammessa per ${input}`);

  // Verifica validatori su ogni singolo box
  for (const step of ex.steps) {
    if (step.kind === 'monomial') {
      assert.equal(monomialAnswer(step.expected, step.expected), 'correct', `Monomio atteso non accettato: ${step.expected}`);
    } else if (step.kind === 'polynomial') {
      assert.equal(polynomialAnswer(step.expected, step.expected), 'correct', `Polinomio atteso non accettato: ${step.expected}`);
    } else if (step.kind === 'fraction') {
      assert.equal(fractionSumAnswer(step.expected, step.expected), 'correct', `Frazione attesa non accettata: ${step.expected}`);
    } else {
      assert.equal(numericAnswer(step.expected, step.expected), 'correct', `Numero atteso non accettato: ${step.expected}`);
    }
    if (step.operationLatex) renderTex(step.operationLatex, `op ${input}`);
    if (step.formula) renderTex(step.formula, `formulaCheck ${input}`);
    for (const g of step.guideBefore || []) if (g.latex) renderTex(g.latex, `guide ${input}`);
  }

  const answers = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const pills = buildEquationPills(ex, answers).map(pillLatex);
  assert.equal(pills.length, ex.steps.length);
  pills.forEach((p, idx) => renderTex(p, `pill#${idx + 1} ${input}`));
  assert(pills[0].includes('t=\\sqrt{x}\\ge0') && pills[0].includes('t\\ne 0'), `Prima pillola deve mostrare C.E., sostituzione e t!=0: ${pills[0]}`);
  assert(pills.some(p => /t(?:_\{2\})?=(?:[^=]+=)?\\d?frac\{1\}\{2\}/.test(p)), `Deve comparire il valore intermedio t=1/2 nelle pillole: ${JSON.stringify(pills)}`);
  assert(/x=\\left\(\\d?frac\{1\}\{2\}\\right\)\^\{2\}=\\d?frac\{1\}\{4\}/.test(pills[pills.length - 1]), `Ultima pillola deve concludere con x=(1/2)^2=1/4: ${pills[pills.length - 1]}`);

  const pdf = buildEquationPdfHtml({
    student: { nome: '', cognome: '', data: '2026-11-19', classe: '' },
    exercise: ex,
    answers,
  }, 'https://example.test/');
  assert(!pdf.includes('katex-error'), `katex-error nel PDF per ${input}`);
  assert(pdf.includes('katex'));
  assert(!pdf.includes('NaN') && !pdf.includes('undefined'));
}

// Monomio nullo in variabile ausiliaria t: accetta sia 0 sia 0t
assert.equal(monomialAnswer('0', '0'), 'correct');
assert.equal(monomialAnswer('0t', '0'), 'correct');
assert.equal(monomialAnswer('t^3', 't^3'), 'correct');
assert.equal(polynomialAnswer('t^3+2t^2', 't^3+2t^2'), 'correct');
assert.equal(polynomialAnswer('2t^2+t^3', 't^3+2t^2'), 'correct');

// 2. Campione sistematico delle famiglie irrazionali estese per SymPy
const cases: { input: string; sympyExpr: string; expected: string[] }[] = [
  // Foto e varianti con sostituzione radicale + esponenti negativi/frazionari
  { input: '(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)', sympyExpr: '(sqrt(x)+2)/(x**(-1)+1) - sqrt(x)', expected: ['1/4'] },
  { input: '(sqrt(x)-2)/(x^(-1)+1)=sqrt(x)', sympyExpr: '(sqrt(x)-2)/(x**(-1)+1) - sqrt(x)', expected: [] },
  { input: '(sqrt(x+1)+2)/((x+1)^(-1)+1)=sqrt(x+1)', sympyExpr: '(sqrt(x+1)+2)/((x+1)**(-1)+1) - sqrt(x+1)', expected: ['-3/4'] },
  { input: '(sqrt(x)+1)/(sqrt(x)-1)=3', sympyExpr: '(sqrt(x)+1)/(sqrt(x)-1) - 3', expected: ['4'] },
  { input: 'sqrt(x)+2/sqrt(x)=3', sympyExpr: 'sqrt(x)+2/sqrt(x) - 3', expected: ['4', '1'] },
  { input: 'x-3*sqrt(x)+2=0', sympyExpr: 'x - 3*sqrt(x) + 2', expected: ['4', '1'] },
  { input: 'sqrt(x)+root4(x)-6=0', sympyExpr: 'sqrt(x) + root(x, 4) - 6', expected: ['16'] },
  { input: 'x^(1/3)+x^(-1/3)=5/2', sympyExpr: 'real_root(x, 3) + 1/real_root(x, 3) - Rational(5, 2)', expected: ['8', '1/8'] },
  { input: '(x-1)^(1/3)-(x-1)^(-1/3)=0', sympyExpr: 'real_root(x-1, 3) - 1/real_root(x-1, 3)', expected: ['2', '0'] },
  { input: '(2*sqrt(x)+3)/(x^(-1)+2)=sqrt(x)', sympyExpr: '(2*sqrt(x)+3)/(x**(-1)+2) - sqrt(x)', expected: ['1/9'] },
  // Radicali nudi senza parentesi
  { input: '√x=3', sympyExpr: 'sqrt(x) - 3', expected: ['9'] },
  { input: '√x+2=5', sympyExpr: 'sqrt(x) + 2 - 5', expected: ['9'] },
  // Singolo radicale in equazione fratta con denominatori in x
  { input: '(sqrt(x^2+3)-1)/x=1', sympyExpr: '(sqrt(x**2+3)-1)/x - 1', expected: ['1'] },
  { input: '(sqrt(x+5)-2)/(x-1)=1', sympyExpr: '(sqrt(x+5)-2)/(x-1) - 1', expected: ['-1/2+(1/2)*sqrt(17)'] },
  { input: '(sqrt(2*x+1)+1)/(x+1)=1', sympyExpr: '(sqrt(2*x+1)+1)/(x+1) - 1', expected: ['1+sqrt(2)'] },
  // Combinazione lineare di due radici quadrate
  { input: 'sqrt(x+1)+sqrt(x-2)=3', sympyExpr: 'sqrt(x+1)+sqrt(x-2) - 3', expected: ['3'] },
  { input: 'sqrt(x+4)-sqrt(x-1)=1', sympyExpr: 'sqrt(x+4)-sqrt(x-1) - 1', expected: ['5'] },
  { input: 'sqrt(x+1)+sqrt(x+2)=0', sympyExpr: 'sqrt(x+1)+sqrt(x+2)', expected: [] },
  { input: 'sqrt(x-2)+sqrt(2*x-4)=0', sympyExpr: 'sqrt(x-2)+sqrt(2*x-4)', expected: ['2'] },
  { input: 'sqrt(2*x+3)-sqrt(x+1)=1', sympyExpr: 'sqrt(2*x+3)-sqrt(x+1) - 1', expected: ['3', '-1'] },
  { input: 'sqrt(x+5)+sqrt(x)=5', sympyExpr: 'sqrt(x+5)+sqrt(x) - 5', expected: ['4'] },
];

const exported: { input: string; sympyExpr: string; domain: SolutionDomain; answers: string[]; family: string }[] = [];
for (const c of cases) {
  const ex = buildNumericalEquation(c.input, 'real');
  const sortedGot = [...ex.answers].sort();
  const sortedExp = [...c.expected].sort();
  assert.deepEqual(sortedGot, sortedExp, `Risposte errate per ${c.input}: attese ${JSON.stringify(c.expected)}, ottenute ${JSON.stringify(ex.answers)}`);
  assert(ex.steps.length >= 1, `Nessun passo per ${c.input}`);
  assert(ex.steps.every(s => s.kind !== 'choice'), `Domanda a scelta rimasta in ${c.input}`);
  assert(!ex.steps.some(s => /^Verifica\b/i.test(s.title)), `Verifica ridondante in ${c.input}`);

  const answers = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const pills = buildEquationPills(ex, answers).map(pillLatex);
  pills.forEach((p, idx) => renderTex(p, `pill#${idx + 1} ${c.input}`));

  exported.push({ input: c.input, sympyExpr: c.sympyExpr, domain: 'real', answers: ex.answers, family: ex.family });
}

// Griglia parametrica sintetica (sqrt(x)+k)/(x^(-1)+m)=sqrt(x) per k in {-3,-2,-1,1,2,3}, m in {1,2,3}
for (const k of [-3, -2, -1, 1, 2, 3]) {
  for (const m of [1, 2, 3]) {
    const sign = k >= 0 ? `+${k}` : `${k}`;
    const input = `(sqrt(x)${sign})/(x^(-1)+${m})=sqrt(x)`;
    const ex = buildNumericalEquation(input, 'real');
    assert(ex.steps.every(s => s.kind !== 'choice'), `Scelta rimasta per ${input}`);
    const pills = buildEquationPills(ex, ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }))).map(pillLatex);
    pills.forEach((p, idx) => renderTex(p, `grid pill#${idx + 1} ${input}`));
    exported.push({
      input,
      sympyExpr: `(sqrt(x)${sign})/(x**(-1)+${m}) - sqrt(x)`,
      domain: 'real',
      answers: ex.answers,
      family: ex.family,
    });
  }
}

const outPath = join(tmpdir(), 'widget-radicali-sympy.json');
writeFileSync(outPath, JSON.stringify({ cases: exported }, null, 2));
console.log(`test-equazioni-radicali-sostituzione: ok (${photoInputs.length} varianti foto, ${exported.length} casi esportati in ${outPath})`);
