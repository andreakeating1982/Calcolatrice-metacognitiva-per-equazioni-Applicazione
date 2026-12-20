/* Test completo dei binomi complessi di grado > 2 e delle equazioni complesse
 * del 4° anno di liceo scientifico nel percorso a soli calcoli numerici. */
import assert from 'node:assert/strict';
import katex from 'katex';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { complexAnswer, numericAnswer } from '../src/lib/equazioni';
import { monomialAnswer } from '../src/lib/monomialAnswer';
import { polynomialAnswer } from '../src/lib/polynomialAnswer';
import { isTrivialNumericStep } from '../src/lib/numericTrace';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';

const student = { nome: 'Prova', cognome: 'Sintetica', classe: '4A', data: '23/11/2026' };

type ComplexCase = {
  input: string;
  expectedAnswers?: string[];
  expectTrigRows?: number;
  note?: string;
};

const cases: ComplexCase[] = [
  // Binomi complessi con tutte le radici algebriche esatte in ComplexField
  { input: 'x^3 - 1 = 0', expectedAnswers: ['1', '-1/2 + (sqrt(3)/2)*i', '-1/2 - (sqrt(3)/2)*i'] },
  { input: 'x^3 + 8 = 0', expectedAnswers: ['-2', '1 + sqrt(3)*i', '1 - sqrt(3)*i'] },
  { input: 'x^3 - 8*i = 0', expectedAnswers: ['-2*i', 'sqrt(3) + i', '-sqrt(3) + i'] },
  { input: 'x^4 - 1 = 0', expectedAnswers: ['1', 'i', '-1', '-i'] },
  { input: 'x^4 + 4 = 0', expectedAnswers: ['1 + i', '-1 + i', '-1 - i', '1 - i'] },
  { input: 'x^4 + 1 = 0', expectedAnswers: ['sqrt(2)/2 + (sqrt(2)/2)*i', '-sqrt(2)/2 + (sqrt(2)/2)*i', '-sqrt(2)/2 - (sqrt(2)/2)*i', 'sqrt(2)/2 - (sqrt(2)/2)*i'] },
  { input: 'x^6 - 64 = 0', expectedAnswers: ['2', '1 + sqrt(3)*i', '-1 + sqrt(3)*i', '-2', '-1 - sqrt(3)*i', '1 - sqrt(3)*i'] },
  // Binomi traslati (anche con traslazione complessa!)
  { input: '(x - 1)^3 + 8 = 0', expectedAnswers: ['-1', '2 + sqrt(3)*i', '2 - sqrt(3)*i'] },
  { input: '(x - i)^4 - 16 = 0', expectedAnswers: ['2 + i', '3*i', '-2 + i', '-i'] },
  // Binomio di grado 8 con radici esatte di indice 8 verificate algebricamente
  {
    input: '2*x^8 - 3 = 0',
    expectedAnswers: [
      '(3/2)^(1/8)',
      '(3/2)^(1/8)*(sqrt(2)/2) + (3/2)^(1/8)*(sqrt(2)/2)*i',
      '(3/2)^(1/8)*i',
      '-(3/2)^(1/8)*(sqrt(2)/2) + (3/2)^(1/8)*(sqrt(2)/2)*i',
      '-(3/2)^(1/8)',
      '-(3/2)^(1/8)*(sqrt(2)/2) - (3/2)^(1/8)*(sqrt(2)/2)*i',
      '-(3/2)^(1/8)*i',
      '(3/2)^(1/8)*(sqrt(2)/2) - (3/2)^(1/8)*(sqrt(2)/2)*i',
    ],
  },
  // Binomi con forma trigonometrica di De Moivre (angoli non riducibili a radicali singoli)
  { input: 'x^5 - 32 = 0', expectTrigRows: 5 },
  { input: '2*x^5 - 3 = 0', expectTrigRows: 5 },
  { input: 'x^7 + 1 = 0', expectTrigRows: 7 },
  // Binomi fratti in C con esclusione di radici vietate dalle C.E.
  { input: '(x^3 - 1)/(x - 1) = 0', expectedAnswers: ['-1/2 + (sqrt(3)/2)*i', '-1/2 - (sqrt(3)/2)*i'] },
  { input: '(x^4 - 16)/(x - 2*i) = 0', expectedAnswers: ['2', '-2', '-2*i'] },
  // Primo e secondo grado a coefficienti complessi in Q[i]
  { input: '(2 + i)*x - (5 + 5*i) = 0', expectedAnswers: ['3 + i'] },
  { input: 'z^2 - (3 + i)*z + (2 + i) = 0', expectedAnswers: ['1', '2 + i'] },
  { input: 'x^2 - 2*i*x - 5 = 0', expectedAnswers: ['2 + i', '-2 + i'] },
  { input: 'x^2 - 2*i = 0', expectedAnswers: ['1 + i', '-1 - i'] },
  // Biquadratiche / trinomie e fratte con sostituzione in C
  { input: 'x^4 + 5*x^2 + 4 = 0', expectedAnswers: ['i', '-i', '2*i', '-2*i'] },
  { input: '1/(5 - x^4) + 1/(x^4 - 3) = 2', expectedAnswers: ['sqrt(2)', '-sqrt(2)', 'sqrt(2)*i', '-sqrt(2)*i'] },
  // Polinomiali scomponibili in C (raccoglimento / Ruffini / fattori)
  { input: 'x^3 - 2*x^2 + x - 2 = 0', expectedAnswers: ['2', 'i', '-i'] },
  { input: 'x^5 + x^3 = 0', expectedAnswers: ['0', 'i', '-i'] },
  { input: '(x^2 + 1)*(x^3 - 8) = 0', expectedAnswers: ['i', '-i', '2', '-1 + sqrt(3)*i', '-1 - sqrt(3)*i'] },
];

for (const c of cases) {
  const ex = buildNumericalEquation(c.input, 'complex');
  assert(ex.steps.length > 0, `${c.input}: deve avere almeno un box di calcolo`);
  assert(!ex.steps.some(s => s.kind === 'choice'), `${c.input}: non deve contenere scelte multiple`);
  assert(!ex.steps.some(s => /verifica/i.test(s.title)), `${c.input}: non deve contenere verifiche finali`);

  for (const [idx, step] of ex.steps.entries()) {
    assert(
      !isTrivialNumericStep({ ...step, formulaLabel: undefined }),
      `${c.input} box ${idx + 1} (${step.title}): box banale senza calcolo (${step.operationLatex} -> ${step.expected})`,
    );
    const checker = step.kind === 'polynomial'
      ? polynomialAnswer
      : step.kind === 'monomial'
        ? monomialAnswer
        : step.kind === 'complex'
          ? complexAnswer
          : numericAnswer;
    assert.equal(checker(step.expected, step.expected), 'correct', `${c.input} box ${idx + 1}: risposta attesa non verificabile (${step.expected})`);
    for (const tex of [step.operationLatex, step.progressLatex, step.formula, ...(step.guideBefore || []).map(g => g.latex)].filter(Boolean) as string[]) {
      katex.renderToString(tex, { throwOnError: true, strict: false });
    }
  }

  if (c.expectedAnswers) {
    assert.equal(ex.answers.length, c.expectedAnswers.length, `${c.input}: attese ${c.expectedAnswers.length} soluzioni, trovate ${ex.answers.join(', ')}`);
    for (const target of c.expectedAnswers) {
      assert(
        ex.answers.some(got => complexAnswer(got, target) === 'correct'),
        `${c.input}: soluzione mancante ${target} in [${ex.answers.join(', ')}]`,
      );
    }
  }
  if (c.expectTrigRows) {
    assert.equal(ex.solutionRows?.length, c.expectTrigRows, `${c.input}: attese ${c.expectTrigRows} righe De Moivre`);
    for (const row of ex.solutionRows!) {
      katex.renderToString(row, { throwOnError: true, strict: false });
    }
  }

  // Verifica pillole blu e generazione PDF completo senza errori KaTeX
  const pills = buildEquationPills(ex);
  assert.equal(pills.length, ex.steps.length, `${c.input}: numero di pillole diverso dai box`);
  for (let i = 0; i < pills.length; i++) {
    katex.renderToString(pillLatex(pills[i], ex.steps[i].expected), { throwOnError: true, strict: false });
  }
  const pdfAnswers = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const html = buildEquationPdfHtml({ student, exercise: ex, answers: pdfAnswers }, 'https://example.test/');
  assert(html.includes('RISULTATO FINALE'), `${c.input}: PDF privo di RISULTATO FINALE`);
}

console.log(`PASS: ${cases.length} equazioni complesse di grado superiore, binomi, fratte e Q[i] verificate con box non banali, pillole e PDF.`);
