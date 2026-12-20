/* Test completo per equazioni fratte, binomie e trinomie riconducibili a
 * sostituzione di potenza t = x^k / t = (a·x + b)^k e radici reali esatte ᵏ√r:
 * - equazione della foto 1/(5-x^4)+1/(x^4-3)=2 in tutte le varianti di input;
 * - nessun box a scelta multipla, nessun box privo di calcolo effettivo,
 *   nessuna verifica finale ridondante;
 * - pillole blu progressive valide in KaTeX, con Sostituzione, C.E. e formule
 *   numeriche complete di Δ e t₁/t₂ fedelmente riportate nel PDF;
 * - accettazione di tutte le scritture equivalenti dello studente ((5)^(1/4),
 *   ∜(5), ∜5, rad4(5), \sqrt[4]{5}, riduzioni di indice come (4)^(1/4) = √2);
 * - sintesi vocale (TTS) priva di comandi LaTeX grezzi;
 * - esportazione JSON per verifica indipendente con SymPy. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import katex from 'katex';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';
import { numericAnswer } from '../src/lib/equazioni';
import { polynomialAnswer } from '../src/lib/polynomialAnswer';
import { monomialAnswer } from '../src/lib/monomialAnswer';
import { keyboardAnswerNotation } from '../src/lib/keyboardAnswer';
import { equationToLatex } from '../src/lib/equationNotationLatex';
import { latexToSpeech } from '../src/lib/mathSpeech';

// 1. Equivalenze di scrittura per radici di indice k >= 2
const equivalencePairs: [string, string][] = [
  ['(5)^(1/4)', 'root4(5)'],
  ['∜(5)', 'root4(5)'],
  ['∜5', 'root4(5)'],
  ['rad4(5)', 'root4(5)'],
  ['rad4 5', 'root4(5)'],
  [String.raw`\sqrt[4]{5}`, 'root4(5)'],
  ['-(5)^(1/4)', '-root4(5)'],
  ['-∜5', '-root4(5)'],
  ['∛6', 'root3(6)'],
  ['∛(6)', 'root3(6)'],
  ['∛(-6)', '-root3(6)'],
  [String.raw`\sqrt[5]{2}`, 'root5(2)'],
  ['⁵√2', 'root5(2)'],
  ['(2)^(1/5)', 'root5(2)'],
  ['(4)^(1/4)', 'sqrt(2)'],
  ['∜4', 'sqrt(2)'],
  ['(8)^(1/6)', 'sqrt(2)'],
  ['(9)^(1/4)', 'sqrt(3)'],
  ['(27)^(1/6)', 'sqrt(3)'],
  ['(17/2)^(1/4)', 'root4(17/2)'],
  ['(136)^(1/4)/2', 'root4(17/2)'],
  ['1+∜5', '1+root4(5)'],
  ['2-∜(5)', '2-root4(5)'],
];
for (const [studentInput, expected] of equivalencePairs) {
  assert.equal(
    numericAnswer(studentInput, expected),
    'correct',
    `Equivalenza attesa fallita: "${studentInput}" vs "${expected}"`,
  );
}
assert.equal(keyboardAnswerNotation('root4(5)'), '(5)^(1/4)');
assert.equal(keyboardAnswerNotation('-root4(17/2)'), '-(17/2)^(1/4)');
// Verifica resa KaTeX delle risposte rootK(...) in MOSTRA SOLUZIONE e riga verde
assert.equal(equationToLatex('root4(5)'), String.raw`\sqrt[4]{5}`);
assert.equal(equationToLatex('-root4(17/2)'), String.raw`-\sqrt[4]{\frac{17}{2}}`);
assert.equal(equationToLatex('root3(6)'), String.raw`\sqrt[3]{6}`);
assert.equal(equationToLatex('2+root5(3)'), String.raw`2+\sqrt[5]{3}`);

// 2. Varianti di input dell'equazione fotografata 1/(5-x^4)+1/(x^4-3)=2
const photoVariants = [
  '1/(5-x^4)+1/(x^4-3)=2',
  '1 / (5 - x^4) + 1 / (x^4 - 3) = 2',
  String.raw`\frac{1}{5-x^{4}}+\frac{1}{x^{4}-3}=2`,
  '1/(5-X^4)+1/(X^4-3)=2',
  '1/(x^4-3)+1/(5-x^4)=2',
  '1/(5-x^4)=2-1/(x^4-3)',
];
for (const variant of photoVariants) {
  const ex = buildNumericalEquation(variant, 'real');
  assert.equal(ex.answers.length, 2, `Variante foto "${variant}" deve avere 2 soluzioni reali`);
  assert(ex.answers.some(a => numericAnswer(a, 'sqrt(2)') === 'correct'), `Manca +√2 in ${variant}`);
  assert(ex.answers.some(a => numericAnswer(a, '-sqrt(2)') === 'correct'), `Manca -√2 in ${variant}`);
}

// Verifica dettagliata del percorso della foto
{
  const ex = buildNumericalEquation('1/(5-x^4)+1/(x^4-3)=2', 'real');
  assert.equal(ex.steps.length, 12, `Numero di box inatteso per la foto dopo il raggruppamento: ${ex.steps.length}`);
  const confirmed = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const pills = buildEquationPills(ex, confirmed).map(pillLatex);
  assert(pills[0].includes('t=x^{4}\\ge0'), 'La prima pillola deve dichiarare la sostituzione t = x⁴ ≥ 0');
  assert(pills[0].includes('t\\ne 5') || pills[1].includes('t\\ne 5'), 'Deve comparire C.E. t ≠ 5');
  assert(pills[1].includes('t\\ne 3'), 'Deve comparire C.E. t ≠ 3');
  assert(pills.some(p => p.includes('\\Delta=') && p.includes('=0')), 'Deve comparire la formula numerica di Δ = 0');
  assert(pills.some(p => p.includes('t_{1}=\\dfrac{') && p.includes('=4')), 'Deve comparire la formula numerica di t₁ = 4');
  assert(pills.some(p => p.includes('x^{2}=\\sqrt{4}=2')), 'Deve comparire il passo intermedio x² = √4 = 2');
  assert(pills.some(p => p.includes('x_{1}=\\sqrt{2}')), 'Deve comparire x₁ = √2');
  assert(pills.some(p => p.includes('x_{2}=-\\sqrt{2}')), 'Deve comparire x₂ = -√2');

  const html = buildEquationPdfHtml({
    exercise: ex,
    answers: confirmed,
    student: { cognome: 'Prova', nome: 'F.', classe: '3A', data: '23/11/2026' },
  }, 'https://example.test');
  const deltaIndex=ex.steps.findIndex(s=>/Calcolo il delta$/i.test(s.title));
  const t1Index=ex.steps.findIndex(s=>/Calcolo t₁$/i.test(s.title));
  assert(deltaIndex>=0&&t1Index>deltaIndex,'Devono esserci delta e t₁ nell’ordine corretto');
  assert(html.includes(`data-pdf-box="${deltaIndex+1}"`), 'Nel PDF deve comparire la riga del delta');
  assert(html.includes(`data-pdf-box="${t1Index+1}"`), 'Nel PDF deve comparire la riga di t₁');
  assert(html.includes('RISULTATO FINALE'), 'Nel PDF completo deve comparire RISULTATO FINALE');
  assert(html.includes('katex'), 'Nel PDF devono comparire le formule rese in KaTeX');
}

// 3. Matrice di 42 equazioni rappresentative della nuova copertura
const testEquations: { eq: string; maxSteps?: number; expectEmpty?: boolean }[] = [
  // Fratte riconducibili a t = x^k
  { eq: '1/(5-x^4)+1/(x^4-3)=2' },
  { eq: '1/(x^4-1)+1/(5-x^4)=4/3' },
  { eq: '(x^4+2)/(x^4-5)=3' },
  { eq: '2/(x^4+1)+1/(x^4-2)=1' }, // t = 2 ± √3 -> isolamento esatto di Sturm su 4 radici
  { eq: '2/(x^4+1)+3/(x^4-3)=1' }, // spuria in t: t(t-7)=0 -> x = 0, ±⁴√7
  { eq: '3/(x^4-4)-1/(x^4+2)=0', expectEmpty: true }, // t = -5 < 0
  { eq: '1/(x^3-2)+1/(4-x^3)=1', expectEmpty: true }, // Δ < 0 in t
  { eq: '1/(x^3-1)+1/(5-x^3)=1' }, // Δ = 0 -> t = 3 -> x = ∛3
  { eq: '(x^3+4)/(x^3-1)=2' },
  { eq: '1/(x^3+1)+1/(x^3-3)=0' },
  { eq: '2/(x^5-1)-1/(x^5+2)=0' },
  { eq: '1/(x^6-1)+1/(9-x^6)=1/2' },
  { eq: '(x^6+1)/(x^6-3)=2' },
  // Esclusione per C.E. in t o per segno t < 0 con k pari
  { eq: '(x^4-4)/(x^4-4)=2', expectEmpty: true },
  { eq: '(2*x^4+6)/(x^4+1)=1', expectEmpty: true }, // 2t+6 = t+1 -> t = -5 < 0
  { eq: '(2*x^3+6)/(x^3+1)=1' }, // k = 3 dispari -> t = -5 -> x = -∛5!
  { eq: 'x^4/(x^4+2)=0' }, // t = 0 -> x = 0
  { eq: '(x^4-9)/(x^2-3)=0', expectEmpty: false }, // ridotta con C.E. x^2 != 3 -> x^2 = -3 impossibile!
  // Esponenti negativi pari/dispari
  { eq: 'x^(-4)-5*x^(-2)+4=0' },
  { eq: '2*x^(-4)-3*x^(-2)+1=0' },
  { eq: 'x^(-3)+2=0' },
  // Binomie e trinomie con radici di indice k >= 3
  { eq: 'x^4-5=0' },
  { eq: '2*x^4-3=0' },
  { eq: 'x^4-4=0' },
  { eq: 'x^4+5=0', expectEmpty: true },
  { eq: 'x^3-5=0' },
  { eq: 'x^3+5=0' },
  { eq: 'x^5-7=0' },
  { eq: 'x^6-8=0' },
  { eq: 'x^6-7*x^3+6=0' },
  { eq: 'x^6+7*x^3-8=0' },
  { eq: 'x^4-5*x^2+6=0' },
  { eq: 'x^4-6*x^2+8=0' },
  { eq: 'x^4+x^2-6=0' },
  { eq: 'x^4+3*x^2+2=0', expectEmpty: true },
  { eq: 'x^8-5*x^4+4=0' },
  // Fratte miste non sostituibili all'inizio ma con radici di indice k >= 3
  { eq: '(x^4-5)/(x-1)=0' },
  { eq: '(x^3+2)/(x+1)=0' },
  { eq: '(x^4-16)/(x-2)=0' },
  // Sostituzioni affini t = (a*x + b)^k (senza esplosione di 26+ box!)
  { eq: '1/(5-(x-1)^4)+1/((x-1)^4-3)=2', maxSteps: 16 },
  { eq: '(x-2)^4-5=0', maxSteps: 6 },
  { eq: '(2*x-1)^4-16=0', maxSteps: 8 },
  { eq: '(x+3)^3+5=0', maxSteps: 5 },
  { eq: '((x-1)^4+2)/((x-1)^4-5)=3', maxSteps: 10 },
];

const exportedForSympy: {
  equation: string;
  family: string;
  answers: string[];
  solutionLatex: string | null;
  note: string | null;
  stepCount: number;
}[] = [];

let totalBoxes = 0;
for (const item of testEquations) {
  const ex = buildNumericalEquation(item.eq, 'real');
  if (item.expectEmpty) {
    assert.equal(ex.answers.length, 0, `Atteso insieme vuoto nei reali per ${item.eq}, ottenuto ${JSON.stringify(ex.answers)}`);
  }
  if (item.maxSteps !== undefined) {
    assert(
      ex.steps.length <= item.maxSteps,
      `Troppi box per ${item.eq}: ${ex.steps.length} > ${item.maxSteps}`,
    );
  }
  for (let i = 0; i < ex.steps.length; i++) {
    const step = ex.steps[i];
    totalBoxes++;
    assert.notEqual(step.kind, 'choice', `Box a scelta multipla vietato in ${item.eq} [${i + 1}]: ${step.title}`);
    assert(!/^Verifica\b/i.test(step.title), `Verifica finale vietata in ${item.eq} [${i + 1}]: ${step.title}`);
    const op = step.operationLatex || step.formula || '';
    assert(op.trim().length > 0, `Operazione vuota in ${item.eq} [${i + 1}]`);
    katex.renderToString(op, { throwOnError: true, displayMode: true });

    // Il valore atteso deve essere accettato dal validatore del box
    const verdict = step.kind === 'polynomial'
      ? polynomialAnswer(step.expected, step.expected)
      : step.kind === 'monomial'
        ? monomialAnswer(step.expected, step.expected)
        : numericAnswer(step.expected, step.expected);
    assert.equal(verdict, 'correct', `Risposta attesa non riconosciuta in ${item.eq} [${i + 1}]: ${step.expected}`);

    // TTS su operationLatex e guideBefore: nessun backslash o comando LaTeX grezzo
    const speechOp = latexToSpeech(op);
    assert(!speechOp.includes('\\'), `Backslash residuo in TTS per ${op}: ${speechOp}`);
    assert(!/\b(gathered|dfrac|frac|sqrt|cdot|left|right)\b/i.test(speechOp), `Comando LaTeX pronunciato per ${op}: ${speechOp}`);
    for (const g of step.guideBefore || []) {
      if (g.latex) {
        katex.renderToString(g.latex, { throwOnError: true, displayMode: true });
        const sg = latexToSpeech(g.latex);
        assert(!sg.includes('\\') && !/\b(gathered|dfrac|frac|sqrt|cdot)\b/i.test(sg), `Comando LaTeX in TTS guida ${g.latex}: ${sg}`);
      }
    }
  }

  const confirmed = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const pills = buildEquationPills(ex, confirmed);
  assert.equal(pills.length, ex.steps.length, `Numero pillole != numero step per ${item.eq}`);
  for (const pill of pills) {
    const tex = pillLatex(pill);
    katex.renderToString(tex, { throwOnError: true, displayMode: true });
    const sp = latexToSpeech(tex);
    assert(!sp.includes('\\') && !/\b(gathered|dfrac|frac|sqrt|cdot)\b/i.test(sp), `Comando LaTeX in TTS pillola ${tex}: ${sp}`);
  }

  exportedForSympy.push({
    equation: item.eq,
    family: ex.family,
    answers: ex.answers,
    solutionLatex: ex.solutionLatex ?? null,
    note: ex.note ?? null,
    stepCount: ex.steps.length,
  });
}

writeFileSync('/tmp/widget-potenza-sympy.json', JSON.stringify(exportedForSympy, null, 2));
console.log(
  `PASS sostituzione di potenza e radici di indice k: ${equivalencePairs.length} equivalenze, ` +
  `${photoVariants.length} varianti foto, ${testEquations.length} equazioni e ${totalBoxes} box verificati.`,
);
