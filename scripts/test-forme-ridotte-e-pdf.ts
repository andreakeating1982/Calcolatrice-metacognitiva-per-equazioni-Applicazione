/** Collaudo portabile delle forme ridotte, del raccoglimento e delle formule
 * numeriche di delta e radici nel PDF e nelle pillole blu.
 * Solo dati sintetici; nessun accesso a rete o database. */
import { hasNestedFraction } from '../src/lib/numericLateClearing';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import katex from 'katex';
import { buildEquation, complexAnswer, numericAnswer, type SolutionDomain } from '../src/lib/equazioni';
import { polynomialAnswer } from '../src/lib/polynomialAnswer';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { buildEquationPdfHtml, type PdfAnswer } from '../src/lib/equationPdf';

const student = { nome: 'Prova', cognome: 'Fittizio', data: '19/11/2026', classe: '3A' };

function renderAll(ex: ReturnType<typeof buildNumericalEquation>) {
  const answers: PdfAnswer[] = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const pills = buildEquationPills(ex, answers).map(pillLatex);
  for (const p of pills) katex.renderToString(p, { throwOnError: true, strict: false });
  const html = buildEquationPdfHtml({ student, exercise: ex, answers }, 'https://example.test/');
  assert(!html.includes('katex-error'), `${ex.original}: katex-error nel PDF`);
  const annotations = [...html.matchAll(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/g)]
    .map(m => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
  return { pills, html, annotations };
}

// 1. Equazione esatta del PDF e delle foto allegate:
// (x^2*(x^2-1))/3 - (x^2+2)/2 = (x^2-6)/6 -> 1/3 x^4 - x^2 = 0
const uploaded = buildNumericalEquation('(x^2*(x^2-1))/3-(x^2+2)/2=(x^2-6)/6');
assert.equal(uploaded.family, 'Equazione scomponibile per raccoglimento');
assert(!uploaded.steps.some(s => /(?:^|·\s*)Coefficiente c$/i.test(s.title) || /Individuo il termine noto/i.test(s.prompt)),
  'Non chiedere di individuare il termine noto quando non esiste');
assert(!uploaded.steps.some(s => /Calcolo il delta/i.test(s.title)),
  'Non usare il delta standard su equazione non standard');
assert(!uploaded.steps.some(s => /\\sqrt\{0\}/.test(s.operationLatex || '')),
  'Non chiedere √0 (box inutile)');
assert(uploaded.steps.some(s => s.title === 'Raccoglimento a fattor comune' && s.kind === 'polynomial'),
  'Manca il raccoglimento di x²');
assert.equal(uploaded.answers.length, 3);
for (const want of ['0', 'sqrt(3)', '-sqrt(3)']) {
  assert(uploaded.answers.some(got => numericAnswer(got, want) === 'correct'), `Manca la radice ${want}`);
}
const uploadedPdf = renderAll(uploaded);
// 1/3 x^4 - x^2 = 0: i due membri si moltiplicano per 3, poi si raccoglie x² e si isola x² = 3 (niente 1 : (1/3))
assert(uploadedPdf.pills.some(p => p.includes('3\\cdot \\left[\\dfrac{1}{3}x^{4}-x^{2}\\right]=3\\cdot 0') && p.includes('x^{4}-3x^{2}=0')),
  'La pillola/PDF deve riportare la moltiplicazione dei due membri per 3');
assert(uploadedPdf.pills.some(p => p.includes('x^{2}\\left(x^{2}-3\\right)=0') && p.includes('x_{1}=0')),
  'La pillola/PDF del raccoglimento deve riportare il prodotto e x₁ = 0');
assert(!uploadedPdf.pills.some(p => hasNestedFraction(p)), 'Nessuna frazione dentro un’altra frazione nelle pillole/PDF');
assert(uploaded.steps.some(s => (s.guideBefore || []).some(g => g.latex === 'x^{2}=3')),
  'La guida deve riportare l’isolamento numerico x² = 3');
assert(uploadedPdf.pills.some(p => p === 'x_{2}=\\sqrt{3}') && uploadedPdf.pills.some(p => p === 'x_{3}=-\\sqrt{3}'),
  'Mancano x₂ e x₃ coerenti nel PDF');

// 2. Equazioni di secondo grado spurie (c = 0): solo a, b e raccoglimento di x.
const spurie: { input: string; domain?: SolutionDomain; roots: string[] }[] = [
  { input: '(1/3)*x^2-x=0', roots: ['0', '3'] },
  { input: '2*x^2-5*x=0', roots: ['0', '5/2'] },
  { input: '10*x^2-15*x=0', roots: ['0', '3/2'] },
  { input: 'x^2-5*x=0', roots: ['0', '5'] },
  { input: '-x^2+4*x=0', roots: ['0', '4'] },
  { input: '(2x-3)*5x=0', roots: ['0', '3/2'] },
  { input: '3*x^2+6*x=0', domain: 'complex', roots: ['0', '-2'] },
];
for (const c of spurie) {
  const ex = buildNumericalEquation(c.input, c.domain || 'real');
  assert.match(ex.family, /spuria/i, `${c.input}: famiglia non spuria (${ex.family})`);
  assert(!ex.steps.some(s => /Coefficiente c/i.test(s.title) || /Individuo il termine noto/i.test(s.prompt)), `${c.input}: chiesto c=0`);
  assert(!ex.steps.some(s => /Calcolo il delta|Calcolo b²|Calcolo 4ac/i.test(s.title)), `${c.input}: usato il delta`);
  assert(!ex.steps.some(s => /\\dfrac\{[^}]+\}\{1\}|\\frac\{[^}]+\}\{1\}/.test(s.operationLatex || '')), `${c.input}: divisione per 1`);
  const cmp = c.domain === 'complex' ? complexAnswer : numericAnswer;
  assert.equal(ex.answers.length, 2, c.input);
  for (const r of c.roots) assert(ex.answers.some(a => cmp(a, r) === 'correct'), `${c.input}: manca ${r}`);
  const { pills } = renderAll(ex);
  assert(pills.some(p => p.includes('x_{1}=0') && p.includes('x_{2}=')), `${c.input}: manca x₁=0 / x₂ nel PDF`);
}

// 3. Equazioni di secondo grado pure (b = 0) e binomie: niente b=0, niente delta.
const pureBinomie: { input: string; domain?: SolutionDomain; roots?: string[]; note?: string }[] = [
  { input: 'x^2-34=0', roots: ['sqrt(34)', '-sqrt(34)'] },
  { input: 'x^2-4=0', roots: ['2', '-2'] },
  { input: '2*x^2-8=0', roots: ['2', '-2'] },
  { input: '(1/3)*x^2-1=0', roots: ['sqrt(3)', '-sqrt(3)'] },
  { input: 'x^2+1=0', note: 'Nessuna soluzione reale' },
  { input: '2*x^2+8=0', note: 'Nessuna soluzione reale' },
  { input: 'x^2+1=0', domain: 'complex', roots: ['i', '-i'] },
  { input: 'x^2+4=0', domain: 'complex', roots: ['2*i', '-2*i'] },
  { input: '2*x^3-16=0', roots: ['2'] },
  { input: 'x^3+8=0', roots: ['-2'] },
  { input: 'x^4-16=0', roots: ['2', '-2'] },
  { input: 'x^4-9=0', roots: ['sqrt(3)', '-sqrt(3)'] },
  { input: 'x^4+16=0', note: 'Nessuna soluzione reale' },
];
for (const c of pureBinomie) {
  const ex = buildNumericalEquation(c.input, c.domain || 'real');
  assert.match(ex.family, /pura|binomia/i, `${c.input}: famiglia inattesa (${ex.family})`);
  assert(!ex.steps.some(s => /Coefficiente [abc]|Calcolo il delta/i.test(s.title)), `${c.input}: formula standard su pura/binomia`);
  if (c.note) assert.equal(ex.note, c.note, c.input);
  if (c.roots) {
    const cmp = c.domain === 'complex' ? complexAnswer : numericAnswer;
    assert.equal(ex.answers.length, c.roots.length, c.input);
    for (const r of c.roots) assert(ex.answers.some(a => cmp(a, r) === 'correct'), `${c.input}: manca ${r}`);
  }
  renderAll(ex);
}

// 4. Equazioni monomie (b = 0, c = 0): zero box superflui e niente √0.
for (const input of ['x^2=0', '3*x^2=0', '-1/3*x^4=0', '5*x^3=0', '(x+1)^2-2*x-1=0']) {
  for (const domain of ['real', 'complex'] as SolutionDomain[]) {
    if (domain === 'complex' && /x\^[34]/.test(input)) continue;
    const ex = buildNumericalEquation(input, domain);
    assert.match(ex.family, /monomia/i, `${input} (${domain})`);
    assert.deepEqual(ex.answers, ['0'], `${input} (${domain})`);
    assert(!ex.steps.some(s => /Coefficiente|Calcolo il delta/i.test(s.title) || /\\sqrt\{0\}/.test(s.operationLatex || '')), `${input}: box superfluo`);
    renderAll(ex);
  }
}

// 5. PDF delle equazioni complete: formula numerica del delta + formula risolutiva numerica sempre presenti!
type PdfFormulaCheck = { input: string; domain?: SolutionDomain };
const completeCases: PdfFormulaCheck[] = [
  { input: '2*x^2-5*x+2=0' },
  { input: '(x^2-1)/2=(5*x-5)/4' },
  { input: '12*x^2+10*x-1=0' },
  { input: 'x^2-2*x+1=0' },
  { input: 'x^2+x+4=0' },
  { input: 'x^2+2*x+5=0', domain: 'complex' },
  { input: 'x^4-5*x^2+4=0' },
  { input: 'x^4-5*x^2+6=0' },
  { input: 'x^3-5*x^2+6*x=0' },
];
const exportedForSympy: {
  input: string;
  domain: SolutionDomain;
  family: string;
  answers: string[];
  deltaPills: string[];
  rootPills: string[];
}[] = [];

for (const c of completeCases) {
  const domain = c.domain || 'real';
  const ex = buildNumericalEquation(c.input, domain);
  const { pills, annotations } = renderAll(ex);
  const deltaIndices = ex.steps.flatMap((s, i) => /Calcolo il delta$/i.test(s.title) ? [i] : []);
  assert.equal(deltaIndices.length, 1, `${c.input}: manca il box del delta`);
  const deltaPill = pills[deltaIndices[0]];
  // Deve contenere \Delta = <formula numerica b² - 4ac> = <valore>
  assert.match(deltaPill, /^\\Delta=.*\^\{2\}-4\\cdot.*=[^=]+$/, `${c.input}: formula numerica del delta assente in ${deltaPill}`);
  assert(annotations.includes(deltaPill), `${c.input}: formula numerica del delta assente nel PDF`);

  const rootIndices = ex.steps.flatMap((s, i) => /Calcolo [xt][₁₂₃123](?: complessa)?$/i.test(s.title) ? [i] : []);
  if (c.input !== 'x^2+x+4=0') {
    assert(rootIndices.length >= 1, `${c.input}: mancano i box della formula risolutiva`);
    for (const idx of rootIndices) {
      const rp = pills[idx];
      // Deve contenere x_i (o t_i) = \dfrac{... \sqrt{...}}{2 \cdot ...} = risultato
      assert.match(rp, /^[xt]_\{[123]\}=\\dfrac\{.*\\sqrt\{.*\}\}\{2.*\}=[^=]+$/, `${c.input}: formula risolutiva numerica assente in ${rp}`);
      assert(annotations.includes(rp), `${c.input}: formula risolutiva assente nel PDF`);
    }
  }
  // Per le biquadratiche, anche il ritorno alla x è presente nel PDF e mai √0
  if (c.input.startsWith('x^4')) {
    const backIndices = ex.steps.flatMap((s, i) => /Ritorno alla x · soluzione/i.test(s.title) ? [i] : []);
    assert.equal(backIndices.length, 4, `${c.input}: ritorno alla x incompleto`);
    for (const idx of backIndices) {
      assert(!pills[idx].includes('\\sqrt{0}'), `${c.input}: √0 nel ritorno alla x`);
      assert.match(pills[idx], /^x_\{\d+\}=.*\\sqrt\{/, `${c.input}: formula radice di x mancante in ${pills[idx]}`);
      assert(annotations.includes(pills[idx]), `${c.input}: ritorno alla x assente nel PDF`);
    }
  }
  exportedForSympy.push({
    input: c.input,
    domain,
    family: ex.family,
    answers: ex.answers,
    deltaPills: deltaIndices.map(i => pills[i]),
    rootPills: rootIndices.map(i => pills[i]),
  });
}

// 6. Griglia sintetica sistematica di equazioni complete e incomplete per SymPy
const grid: { input: string; domain: SolutionDomain; answers: string[]; family: string }[] = [];
for (const a of [-2, -1, 1, 2, 3]) {
  for (const b of [-3, -1, 0, 1, 3]) {
    for (const c of [-4, -1, 0, 1, 4]) {
      for (const domain of ['real', 'complex'] as SolutionDomain[]) {
        const terms = [`(${a})*x^2`, b ? `(${b})*x` : '', c ? `(${c})` : ''].filter(Boolean).join('+');
        const input = `${terms}=0`;
        const ex = buildNumericalEquation(input, domain);
        if (b === 0 || c === 0) {
          assert(!ex.steps.some(s => /Calcolo il delta|Coefficiente c/i.test(s.title)), `${input}: formula standard usata su incompleta`);
        } else {
          const { pills } = renderAll(ex);
          const di = ex.steps.findIndex(s => /Calcolo il delta$/i.test(s.title));
          assert(di >= 0 && pills[di].includes('^') && (pills[di].match(/=/g) || []).length === 2, `${input}: delta senza formula numerica`);
        }
        grid.push({ input, domain, answers: ex.answers, family: ex.family });
      }
    }
  }
}
for (const input of [
  'x^3-4*x=0', 'x^3+x=0', '2*x^3-5*x^2=0', 'x^3-2*x^2=0',
  'x^4-9*x^2=0', '(1/3)*x^4-x^2=0', 'x^6-5*x^4+4*x^2=0',
  '2*x^3-54=0', '3*x^4-48=0', 'x^5+32=0',
]) {
  const ex = buildNumericalEquation(input, 'real');
  assert(!ex.steps.some(s => /Scomposizione \d+ · prova/i.test(s.title)), `${input}: usato Ruffini invece di raccoglimento/binomia`);
  assert(!ex.steps.some(s => /\\sqrt\{0\}/.test(s.operationLatex || '')), `${input}: √0 inutile`);
  renderAll(ex);
  grid.push({ input, domain: 'real', answers: ex.answers, family: ex.family });
}

// Sostituzione esponenziale con raccoglimento in t (es. 2^(3x)-4*2^x=0 -> t(t^2-4)=0)
const expFact = buildNumericalEquation('2^(3*x)-4*2^x=0');
const expPolyStep = expFact.steps.find(s => s.kind === 'polynomial');
assert(expPolyStep && polynomialAnswer(expPolyStep.expected, 't^2-4') === 'correct',
  'Il raccoglimento nella variabile ausiliaria t deve usare t e accettare t^2-4');
renderAll(expFact);

// Anche buildEquation diretto riporta le formule complete nel PDF
const directHtml = buildEquationPdfHtml({
  student,
  exercise: buildEquation('x^2-5*x+6=0'),
  answers: buildEquation('x^2-5*x+6=0').steps.map(s => ({ value: s.expected, attempts: 1, revealed: false })),
}, 'https://example.test/');
assert(directHtml.includes('\\Delta=(-5)^{2}-4\\cdot(1)\\cdot(6)=1'), 'buildEquation diretto senza formula numerica del delta');
assert(directHtml.includes('x_{1}=\\dfrac{5+\\sqrt{1}}{2\\cdot(1)}=3'), 'buildEquation diretto senza formula numerica di x₁');

const outPath = process.env.FORME_RIDOTTE_OUTPUT || join(tmpdir(), 'widget-forme-ridotte-sympy.json');
writeFileSync(outPath, JSON.stringify({ completeCases: exportedForSympy, grid }));
console.log(`PASS forme ridotte, raccoglimento e formule PDF: ${grid.length} equazioni in griglia + ${completeCases.length} PDF completi verificati.`);
