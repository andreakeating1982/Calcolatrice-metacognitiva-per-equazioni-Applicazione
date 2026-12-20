/** Suite completa di verifica per i percorsi numerici guidati del 4° anno di
 * liceo scientifico (esponenziali con basi commensurabili e base e, logaritmiche
 * con proprietà/cambio base/sostituzione, goniometriche in radianti) + export
 * JSON per la verifica indipendente SymPy (scripts/test-quarto-anno-sympy.py). */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import katex from 'katex';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { complexAnswer, numericAnswer } from '../src/lib/equazioni';
import { monomialAnswer } from '../src/lib/monomialAnswer';
import { polynomialAnswer } from '../src/lib/polynomialAnswer';
import { normalizeKeyboardNotation } from '../src/lib/keyboardNotation';
import { isTrivialNumericStep } from '../src/lib/numericTrace';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';

const student = { nome: 'Prova', cognome: 'Sintetica', classe: '4A', data: '25/11/2026' };

type FourthYearCase = {
  input: string;
  domain?: 'real' | 'complex';
  expectedAnswers?: string[];
  expectNoReal?: boolean;
  expectSymbolic?: boolean;
  expectTrigRows?: number;
};

const cases: FourthYearCase[] = [
  // --- A. Esponenziali (basi commensurabili, base e, sostituzione, forma logaritmica esatta) ---
  { input: '2^x=8', expectedAnswers: ['3'] },
  { input: '2^(x+1)=8', expectedAnswers: ['2'] },
  { input: '4^x=8', expectedAnswers: ['3/2'] },
  { input: '8^(2*x-1)=4^(x+2)', expectedAnswers: ['7/4'] },
  { input: '(1/2)^x=4', expectedAnswers: ['-2'] },
  { input: '(2/3)^(x-1)=9/4', expectedAnswers: ['-1'] },
  { input: '2^(x^2-3)=2^(2*x)', expectedAnswers: ['3', '-1'] },
  { input: '3*2^x=24', expectedAnswers: ['3'] },
  { input: '2*3^(x-1)=18', expectedAnswers: ['3'] },
  { input: '4^x-5*2^x+4=0', expectSymbolic: true },
  { input: '9^x-4*3^x+3=0', expectSymbolic: true },
  { input: '2^(2*x+1)-5*2^x+2=0', expectSymbolic: true },
  { input: '2^(x+1)+2^x=12', expectSymbolic: true },
  { input: '2^(x+1)+2^(x-1)=10', expectSymbolic: true },
  { input: '3^(x+1)-3^x=18', expectSymbolic: true },
  { input: '(1/4)^x-3*(1/2)^x+2=0', expectSymbolic: true },
  { input: '2^x=-4', expectNoReal: true },
  { input: 'e^x=1', expectedAnswers: ['0'] },
  { input: 'e^(2*x-4)=1', expectedAnswers: ['2'] },
  { input: 'e^(2*x)-3*e^x+2=0', expectSymbolic: true },
  { input: 'e^(2*x)-e^x=0', expectedAnswers: ['0'] },
  { input: 'e^x+e^(-x)=2', expectedAnswers: ['0'] },
  { input: 'e^x-2*e^(-x)=1', expectSymbolic: true },
  { input: 'e^x=-2', expectNoReal: true },
  { input: '2^x=5', expectSymbolic: true },
  { input: '3^(x-1)=5', expectSymbolic: true },
  { input: 'e^(2*x+1)=7', expectSymbolic: true },

  // --- B. Logaritmiche (isolamento, proprietà, cambio di base, sostituzione, C.E.) ---
  { input: 'log2(x+1)=3', expectedAnswers: ['7'] },
  { input: 'log3(x^2-2*x)=1', expectedAnswers: ['3', '-1'] },
  { input: 'log2(x-1)+log2(x+1)=3', expectedAnswers: ['3'] },
  { input: 'log2(x+3)-log2(x-1)=2', expectedAnswers: ['7/3'] },
  { input: '1+log2(x-1)=log2(x+3)', expectedAnswers: ['5'] },
  { input: '2*log2(x)=log2(x+2)', expectedAnswers: ['2'] },
  { input: 'log2(x)+log4(x)=3', expectedAnswers: ['4'] },
  { input: 'log3(x+1)+log9(x+1)=3', expectedAnswers: ['8'] },
  { input: '(log2(x))^2-3*log2(x)+2=0', expectedAnswers: ['4', '2'] },
  { input: 'log2^2(x)-3*log2(x)+2=0', expectedAnswers: ['4', '2'] },
  { input: 'log(x-1)+log(x+2)=1', expectedAnswers: ['3'] },
  { input: 'ln(2*x-1)=0', expectedAnswers: ['1'] },
  { input: 'ln(x)+ln(x-1)=0', expectedAnswers: ['(1+sqrt(5))/2'] },
  { input: 'ln(x)+ln(x-1)=ln(2)', expectedAnswers: ['2'] },
  { input: '2*ln(x)=ln(4*x-3)', expectedAnswers: ['3', '1'] },
  { input: 'ln(x)=2', expectSymbolic: true },
  { input: 'ln(2*x-1)=3', expectSymbolic: true },
  { input: 'log2(x)=1/2', expectedAnswers: ['sqrt(2)'] },
  { input: '(ln(x))^2-ln(x)=0', expectSymbolic: true },
  { input: 'ln^2(x)-ln(x)=0', expectSymbolic: true },
  { input: 'log2(x)+log2(x-3)=log2(-2*x)', expectNoReal: true },

  // --- C. Goniometriche in radianti (elementari, fase con pi, sostituzione, pitagoriche, omogenee, angolo aggiunto, duplicazione, prodotto, confronto) ---
  { input: 'sin(x)=1/2', expectSymbolic: true },
  { input: 'sen(x)=1/2', expectSymbolic: true },
  { input: 'cos(x)=-1/2', expectSymbolic: true },
  { input: 'cos(x)=sqrt(2)/2', expectSymbolic: true },
  { input: 'tan(x)=1', expectSymbolic: true },
  { input: 'tg(x)=sqrt(3)', expectSymbolic: true },
  { input: 'tan(x)=-sqrt(3)/3', expectSymbolic: true },
  { input: 'sin(x)=2', expectNoReal: true },
  { input: '2*sin(x)-sqrt(3)=0', expectSymbolic: true },
  { input: '2*cos(2*x-1)+1=0', expectSymbolic: true },
  { input: 'sin(2*x+pi/3)=1/2', expectSymbolic: true },
  { input: 'cos(x-π/4)=sqrt(2)/2', expectSymbolic: true },
  { input: 'tan(x+pi/6)=1', expectSymbolic: true },
  { input: '2*(sin(x))^2-sin(x)-1=0', expectSymbolic: true },
  { input: 'sin^2(x)-1/4=0', expectSymbolic: true },
  { input: '2*sin^2(x+pi/4)-1=0', expectSymbolic: true },
  { input: '2*(cos(x))^2-3*cos(x)+1=0', expectSymbolic: true },
  { input: '(tan(x))^2-3=0', expectSymbolic: true },
  { input: '2*(cos(x))^2-sin(x)-1=0', expectSymbolic: true },
  { input: 'sen^2(x)+cos(x)-1=0', expectSymbolic: true },
  { input: 'sin(x)-sqrt(3)*cos(x)=0', expectSymbolic: true },
  { input: 'sin(x)+cos(x)=1', expectSymbolic: true },
  { input: 'sqrt(3)*sin(x)+cos(x)=1', expectSymbolic: true },
  { input: 'sqrt(3)*sin(x)+cos(x)=3', expectNoReal: true },
  { input: '(sin(x))^2-3*sin(x)*cos(x)+2*(cos(x))^2=0', expectSymbolic: true },
  { input: 'cos(2*x)+cos(x)=0', expectSymbolic: true },
  { input: '2*sin(x)*cos(x)=sqrt(3)/2', expectSymbolic: true },
  { input: 'sin(x)*(2*cos(x)-1)=0', expectSymbolic: true },
  { input: 'sin(2*x)=sin(x)', expectSymbolic: true },
  { input: 'sin(2*x+pi/6)=sin(x-pi/3)', expectSymbolic: true },
  { input: 'cos(2*x)=cos(x)', expectSymbolic: true },
  { input: 'cos(2*x)=sin(x)', expectSymbolic: true },
  { input: 'sin(2*x)-cos(x)=0', expectSymbolic: true },
  { input: 'sin(2*x)+sin(x)=0', expectSymbolic: true },
  { input: 'tan(2*x)=-tan(x)', expectSymbolic: true },

  // --- D. Complessi di 4° anno (coniugato, Q[i], binomi grado > 2, fratte in C) ---
  { input: 'x^2+2*conj(x)=0', domain: 'complex', expectedAnswers: ['0', '-2', '1 + sqrt(3)*i', '1 - sqrt(3)*i'] },
  { input: '2*z+conj(z)=6+i', domain: 'complex', expectedAnswers: ['2 + i'] },
  { input: 'x^3+8=0', domain: 'complex', expectedAnswers: ['-2', '1 + sqrt(3)*i', '1 - sqrt(3)*i'] },
  { input: 'x^4+4=0', domain: 'complex', expectedAnswers: ['1 + i', '-1 + i', '-1 - i', '1 - i'] },
  { input: '(x^3-1)/(x-1)=0', domain: 'complex', expectedAnswers: ['-1/2 + (sqrt(3)/2)*i', '-1/2 - (sqrt(3)/2)*i'] },
  { input: 'x^5-32=0', domain: 'complex', expectTrigRows: 5 },
  { input: '1/(x^3-1)+1/(x^3+1)=2/3', domain: 'complex', expectSymbolic: true },
];

const exportedForSympy: unknown[] = [];
let totalBoxes = 0;

for (const c of cases) {
  const domain = c.domain || 'real';
  const normInput = normalizeKeyboardNotation(c.input);
  let ex;
  try {
    ex = buildNumericalEquation(normInput, domain);
  } catch (err: any) {
    if (c.expectNoReal && /argomento del logaritmo deve essere positivo/i.test(err.message)) {
      continue;
    }
    throw new Error(`${c.input} [${domain}]: lancio inatteso -> ${err.message}`);
  }

  assert(!ex.steps.some(s => s.kind === 'choice'), `${c.input}: non deve contenere scelte multiple`);
  assert(!ex.steps.some(s => /verifica|controllo candidato|controllo della radice/i.test(s.title)), `${c.input}: non deve contenere verifiche finali`);

  totalBoxes += ex.steps.length;
  for (const [idx, step] of ex.steps.entries()) {
    assert(
      !isTrivialNumericStep({ ...step, formulaLabel: undefined }),
      `${c.input} box ${idx + 1} (${step.title}): box banale (${step.operationLatex} -> ${step.expected})`,
    );
    const checker = step.kind === 'polynomial'
      ? polynomialAnswer
      : step.kind === 'monomial'
        ? monomialAnswer
        : step.kind === 'complex'
          ? complexAnswer
          : numericAnswer;
    assert.equal(checker(step.expected, step.expected), 'correct', `${c.input} box ${idx + 1}: risposta non verificabile (${step.expected})`);
    for (const tex of [step.operationLatex, step.progressLatex, step.formula, ...(step.guideBefore || []).map(g => g.latex)].filter(Boolean) as string[]) {
      katex.renderToString(tex, { throwOnError: true, strict: false });
    }
  }

  if (c.expectNoReal) {
    assert.equal(ex.answers.length, 0, `${c.input}: non deve avere risposte finite`);
    assert.match(ex.note || '', /Nessuna soluzione/i, `${c.input}: attesa nota Nessuna soluzione`);
  }
  if (c.expectedAnswers) {
    const cmp = domain === 'complex' ? complexAnswer : numericAnswer;
    assert.equal(ex.answers.length, c.expectedAnswers.length, `${c.input}: attese ${c.expectedAnswers.length} soluzioni, trovate [${ex.answers.join(', ')}]`);
    for (const want of c.expectedAnswers) {
      assert(ex.answers.some(got => cmp(got, want) === 'correct'), `${c.input}: soluzione mancante ${want} in [${ex.answers.join(', ')}]`);
    }
  }
  if (c.expectSymbolic) {
    assert(ex.solutionLatex, `${c.input}: attesa solutionLatex simbolica`);
    katex.renderToString(ex.solutionLatex!, { throwOnError: true, strict: false });
  }
  if (c.expectTrigRows) {
    assert.equal(ex.solutionRows?.length, c.expectTrigRows, `${c.input}: attese ${c.expectTrigRows} righe De Moivre`);
    for (const row of ex.solutionRows!) katex.renderToString(row, { throwOnError: true, strict: false });
  }

  const pills = buildEquationPills(ex);
  assert.equal(pills.length, ex.steps.length, `${c.input}: pillole != box`);
  for (let i = 0; i < pills.length; i++) {
    katex.renderToString(pillLatex(pills[i], ex.steps[i].expected), { throwOnError: true, strict: false });
  }

  const pdfAnswers = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const html = buildEquationPdfHtml({ student, exercise: ex, answers: pdfAnswers }, 'https://example.test/');
  assert(html.includes('RISULTATO FINALE'), `${c.input}: PDF senza RISULTATO FINALE`);
  assert(!html.includes('katex-error'), `${c.input}: errore KaTeX nel PDF`);

  exportedForSympy.push({
    input: c.input,
    domain,
    answers: ex.answers,
    solutionLatex: ex.solutionLatex || null,
    solutionRows: ex.solutionRows || null,
    note: ex.note || null,
  });
}

writeFileSync('/tmp/widget-quarto-anno-sympy.json', JSON.stringify(exportedForSympy, null, 2));
console.log(`PASS 4° anno: ${cases.length} equazioni (${totalBoxes} box tutti con calcolo, 0 verifiche finali, pillole e PDF KaTeX validati); esportato /tmp/widget-quarto-anno-sympy.json.`);
