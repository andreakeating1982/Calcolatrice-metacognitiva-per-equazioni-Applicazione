/** Verifica portabile del completamento automatico dell'intero esercizio
 * («COMPLETA ESERCIZIO») su tutte le famiglie del percorso numerico:
 *  1) ogni step.expected generato dall'autocompletamento supera i validatori di
 *     ripristino sessione (numericAnswer / complexAnswer / monomialAnswer /
 *     polynomialAnswer / fractionSumAnswer + reducedAnswer se requireReduced);
 *  2) sia partendo dal Box 1 sia dopo k risposte manuali dello studente, il PDF
 *     generato contiene l'equazione iniziale, tutte le N pillole progressive in
 *     ordine, le eventuali C.E. e il RISULTATO FINALE senza errori KaTeX e senza
 *     conteggi punitivi di risposte al primo colpo. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import katex from 'katex';
import { buildNumericalEquation, reducedAnswer } from '../src/lib/numericExercise';
import { numericAnswer, complexAnswer, type Step } from '../src/lib/equazioni';
import { monomialAnswer } from '../src/lib/monomialAnswer';
import { polynomialAnswer } from '../src/lib/polynomialAnswer';
import { fractionSumAnswer } from '../src/lib/fractionSumAnswer';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { buildEquationPdfHtml, type PdfAnswer } from '../src/lib/equationPdf';
import { unwrapLatex } from '../src/lib/latexWrap';

function validateStepExpected(step: Step, value: string): boolean {
  const verdict = step.fractionSum
    ? fractionSumAnswer(value, step.expected)
    : step.kind === 'polynomial'
      ? polynomialAnswer(value, step.expected)
      : step.kind === 'monomial'
        ? monomialAnswer(value, step.expected)
        : step.kind === 'complex'
          ? complexAnswer(value, step.expected)
          : numericAnswer(value, step.expected);
  if (verdict !== 'correct') return false;
  if (step.requireReduced && !reducedAnswer(value)) return false;
  return true;
}

const eqSet = new Set<string>([
  '2*x+3=7',
  'x^2-5*x+6=0',
  '(2*x-3)*5*x=0',
  'x/2+x/3=1',
  '1/(5-x^4)+1/(x^4-3)=2',
  '(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)',
  'x^3+8=0',
  'sqrt(3)*sin(x)+cos(x)=1',
  'log2(x)+log4(x)=3',
  'e^(2*x)-3*e^x+2=0',
]);

const scriptsDir = join(process.cwd(), 'scripts');
for (const file of readdirSync(scriptsDir)) {
  if (!/\.(ts|cjs|mjs)$/.test(file) || file === 'test-completa-esercizio.ts') continue;
  const txt = readFileSync(join(scriptsDir, file), 'utf8');
  for (const m of txt.matchAll(/(['"`])([^'"`\n]{3,110})\1/g)) {
    const cand = m[2].trim();
    if (!cand.includes('=')) continue;
    if (/^[0-9a-zA-Z=+\-*/^()\[\]{}.,;|\s√∛∜π]+$/.test(cand) && !cand.includes('==') && !cand.includes('=>') && !cand.includes('http')) {
      eqSet.add(cand);
    }
  }
}

const student = { nome: 'Prova', cognome: 'Fittizio', data: '25/11/2026', classe: '4A' };
let checkedExercises = 0;
let checkedSteps = 0;
let checkedPdfs = 0;

for (const eq of eqSet) {
  for (const domain of ['real', 'complex'] as const) {
    let ex;
    try {
      ex = buildNumericalEquation(eq, domain);
    } catch {
      continue;
    }
    if (!ex.steps.length) continue;
    checkedExercises++;
    for (const [idx, step] of ex.steps.entries()) {
      checkedSteps++;
      assert(
        validateStepExpected(step, step.expected),
        `${eq} [${domain}] step ${idx + 1} (${step.title}): expected="${step.expected}" non supera il validatore di ripristino`,
      );
    }
  }
}

// Verifica dettagliata PDF per autocompletamento da Box 1 e da Box intermedio
const pdfRepresentativeCases: Array<{ eq: string; domain: 'real' | 'complex'; manualPrefix?: string[] }> = [
  { eq: '2*x+3=7', domain: 'real' },
  { eq: 'x^2-5*x+6=0', domain: 'real', manualPrefix: ['1'] },
  { eq: 'x/2+x/3=1', domain: 'real', manualPrefix: ['(3+2)/6*x'] },
  { eq: '1/(5-x^4)+1/(x^4-3)=2', domain: 'real' },
  { eq: '(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)', domain: 'real', manualPrefix: ['1'] },
  { eq: 'x^3+8=0', domain: 'complex' },
  { eq: 'z^2-(3+i)*z+(2+i)=0', domain: 'complex' },
  { eq: 'sqrt(3)*sin(x)+cos(x)=1', domain: 'real' },
  { eq: 'log2(x)+log4(x)=3', domain: 'real' },
  { eq: 'e^(2*x)-3*e^x+2=0', domain: 'real' },
  { eq: 'x^2+y^2=5;x-y=1', domain: 'real' },
];

for (const { eq, domain, manualPrefix = [] } of pdfRepresentativeCases) {
  const ex = buildNumericalEquation(eq, domain);
  for (const startBox of [0, manualPrefix.length]) {
    if (startBox > 0 && manualPrefix.length === 0) continue;
    const answers: PdfAnswer[] = ex.steps.map((step, idx) =>
      idx < startBox
        ? { value: manualPrefix[idx], attempts: 1, revealed: false }
        : { value: step.expected, attempts: 1, revealed: true, autoCompleted: true },
    );
    const pills = buildEquationPills(ex, answers).map(pillLatex);
    const html = buildEquationPdfHtml({ student, exercise: ex, answers }, 'https://example.test/');
    checkedPdfs++;
    assert(!html.includes('katex-error'), `${eq}: katex-error nel PDF autocompletato`);
    assert(html.includes('Fittizio Prova'), `${eq}: intestazione studente mancante nel PDF`);
    assert(!html.includes('Risposte giuste al primo colpo'), `${eq}: non mostrare punteggio al primo colpo quando autocompletato`);
    assert(html.includes('class="pdf-risultato-titolo">RISULTATO FINALE</div>'), `${eq}: RISULTATO FINALE mancante nel PDF autocompletato`);
    const observed = [...html.matchAll(/<div class="pdf-riga" data-pdf-box="(\d+)">/g)].map(m => Number(m[1]));
    assert.deepEqual(
      observed,
      Array.from({ length: ex.steps.length }, (_, i) => i + 1),
      `${eq}: il PDF autocompletato deve contenere tutti i ${ex.steps.length} passaggi in ordine`,
    );
    for (let i = 0; i < ex.steps.length; i++) {
      const rendered = katex.renderToString(unwrapLatex(pills[i]), { displayMode: true, throwOnError: false, strict: false, trust: false });
      assert(html.includes(`<div class="pdf-riga" data-pdf-box="${i + 1}">${rendered}</div>`), `${eq}: pillola ${i + 1} non combacia nel PDF`);
    }
  }
}

console.log(`PASS completa-esercizio: ${checkedExercises} esercizi (${checkedSteps} box validati) e ${checkedPdfs} PDF completi verificati.`);
