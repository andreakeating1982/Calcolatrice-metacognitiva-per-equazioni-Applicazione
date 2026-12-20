/* Collaudo del PDF vettoriale che viene inviato per email: genera il PDF per un campione ampio di equazioni
 * (guidato e libero), controlla che il testo estratto non contenga residui LaTeX e che il file sia un PDF valido.
 * Con PDF_OUT_DIR=/percorso salva anche i file per l'ispezione visiva. */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { applyFreeAnswer } from '../src/lib/freeBranch';
import { buildEquationPdfBytes, type EquationPdfFontBuffers } from '../src/lib/equationPdfDoc';
import type { SolutionDomain } from '../src/lib/equazioni';

const read = (path: string) => new Uint8Array(readFileSync(path));
const fonts: EquationPdfFontBuffers = {
  regular: read('public/fonts/OpenDyslexic-Regular.ttf'),
  bold: read('public/fonts/OpenDyslexic-Bold.ttf'),
  mathRegular: read('public/katex/fonts/KaTeX_Main-Regular.ttf'),
  mathBold: read('public/katex/fonts/KaTeX_Main-Bold.ttf'),
  mathItalic: read('public/katex/fonts/KaTeX_Math-Italic.ttf'),
  mathBoldItalic: read('public/katex/fonts/KaTeX_Math-BoldItalic.ttf'),
  ams: read('public/katex/fonts/KaTeX_AMS-Regular.ttf'),
};

const student = { nome: 'Marco', cognome: 'Rossi', classe: '3A', data: '17/12/2026' };
const corpus: Array<[string, SolutionDomain]> = [
  ['2*x+1=5', 'real'], ['3*(x+2)=2*(x-1)+7', 'real'], ['(x+1)/2-(x-1)/3=1', 'real'], ['0*x=3', 'real'], ['2*x+3=2*x+3', 'real'],
  ['x^2-5*x+6=0', 'real'], ['2*x^2+3*x-2=0', 'real'], ['x^2+9=0', 'real'], ['x^2+9=0', 'complex'], ['x^2-x-1=0', 'real'], ['x^2+2*x+5=0', 'complex'], ['16*x^2+24*x-17=0', 'real'], ['x^2-9=0', 'real'], ['x^2-3*x=0', 'real'],
  ['x^4-5*x^2+4=0', 'real'], ['x^3-6*x^2+11*x-6=0', 'real'], ['2*x^3-3*x^2-3*x+2=0', 'real'], ['x^3=8', 'real'], ['x^3=8', 'complex'], ['x^4+16=0', 'complex'], ['x^5-32=0', 'real'],
  ['1/x=2', 'real'], ['(x+1)/(x-2)=3', 'real'], ['1/(x-1)+1/(x+1)=1', 'real'],
  ['sqrt(x)=3', 'real'], ['|x-2|=3', 'real'], ['2^x=8', 'real'], ['sin(x)=1/2', 'real'], ['log(x)=2', 'real'],
  ['x+y=5;x-y=1', 'real'], ['2*x+y=7;x-y=-1', 'real'],
  // 19/12/2026: la graffa del sistema in ogni passaggio (frazioni, tre incognite, riduzione, risultante)
  ['x/2+y/3=2;x-y=1', 'real'], ['x^2+y^2=25;x-y=1', 'real'], ['2*x+y+z=7;x+3*y+2*z=13;3*x+2*y+z=10', 'real'],
  ['x^2+y^2=5;x^2-y^2=3', 'real'], ['x^2+y^2=25;x*y=12', 'real'], ['x^2+y^2+z^2=3;y=x;z=x', 'real'],
];
/** Righe che nel PDF di un sistema devono comparire (testo estratto con pdftotext, spazi liberi). */
const systemMust: Record<string, RegExp[]> = {
  'x+y=5;x-y=1': [/y\s*=\s*5\s*−\s*x/, /x\s*−\s*\(\s*5\s*−\s*x\s*\)\s*=\s*1/, /2x\s*−\s*5\s*=\s*1/, /x\s*=\s*3/, /y\s*=\s*5\s*−\s*3\s*=\s*2/],
};

const outDir = process.env.PDF_OUT_DIR;
if (outDir) mkdirSync(outDir, { recursive: true });
const BAD = /\\|\bdfrac\b|\bfrac\b|\bsqrt\b|\bmathbb\b|\bbegin\b|\bcases\b|\bleft\b|\bright\b|\bundefined\b|\[object|NaN/;

let ok = 0;
let failures: string[] = [];
async function check(label: string, bytes: Uint8Array, mustContain: RegExp[] = []) {
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString('latin1'), '%PDF-', `${label}: intestazione PDF`);
  const file = join(outDir ?? '/tmp', `pdf-test-${label.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
  writeFileSync(file, bytes);
  const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
  const bad = text.match(BAD);
  // 19/12/2026: nei blocchi allineati dei sistemi (graffa con righe lunghe o frazioni) il separatore «&» non deve finire nel PDF
  if (text.includes('&')) failures.push(`${label}: compare un «&» letterale nel testo estratto`);
  if (bad) failures.push(`${label}: residuo «${bad[0]}» nel testo estratto`);
  for (const re of mustContain) if (!re.test(text)) failures.push(`${label}: manca ${re}`);
  if (/verifica/i.test(text)) failures.push(`${label}: compare una verifica finale`);
  if (/primo colpo|risposte giuste|\b\d+ su \d+\b/i.test(text)) failures.push(`${label}: compare ancora il conteggio dei tentativi`);
  ok++;
}

for (const [eq, dom] of corpus) {
  let exercise;
  try { exercise = buildNumericalEquation(eq, dom); } catch (e) { failures.push(`${eq}: non costruibile (${(e as Error).message})`); continue; }
  const answers = exercise.steps.map(step => ({ value: step.expected, attempts: 1, revealed: false }));
  try {
    const bytes = await buildEquationPdfBytes({ student, exercise, answers }, fonts);
    await check(`${eq}-${dom}`, bytes, [/Rossi Marco/, /Classe 3A/, /RISULTATO FINALE/, ...(systemMust[eq] ?? [])]);
  } catch (e) { failures.push(`${eq}: errore PDF ${(e as Error).message}`); }
}

// Svolgimento libero: risultato sbagliato nel primo box e riferimento esatto
{
  const base = buildNumericalEquation('2*x^2+3*x-2=0', 'real');
  const outcome = applyFreeAnswer({ ...base, allowWrongAnswers: true, initialStepsCount: base.steps.length }, [], 0, '36', 'real');
  const ex = outcome.exercise;
  const answers = ex.steps.map(step => ({ value: step.expected, attempts: 1, revealed: false }));
  const bytes = await buildEquationPdfBytes({ student, exercise: ex, answers, reference: base }, fonts);
  await check('libero-errato', bytes, [/senza feedback immediato/i, /RISULTATO FINALE OTTENUTO DAI CALCOLI INSERITI/, /SOLUZIONE MATEMATICA DI RIFERIMENTO/]);
}

// Con errori e soluzioni consultate: l'intestazione NON conta più i tentativi (richiesta del 18/12/2026)
{
  const ex = buildNumericalEquation('x^2-5*x+6=0', 'real');
  const answers = ex.steps.map((step, i) => ({ value: step.expected, attempts: i % 3 === 0 ? 1 : 3, revealed: i % 4 === 1 }));
  const bytes = await buildEquationPdfBytes({ student, exercise: ex, answers }, fonts);
  await check('con-errori', bytes, [/Rossi Marco/, /Classe 3A/, /RISULTATO FINALE/]);
}

// Modalità senza feedback immediato: l'intestazione indica la modalità e i box svolti, mai i tentativi
{
  const ex = buildNumericalEquation('2*x+3=7', 'real');
  const answers = ex.steps.map(step => ({ value: step.expected, attempts: 2, revealed: false }));
  const bytes = await buildEquationPdfBytes({ student, exercise: { ...ex, allowWrongAnswers: true }, answers }, fonts);
  await check('modalita-libera', bytes, [/Modalità senza feedback immediato/, /Box svolti: \d+/, /RISULTATO FINALE/]);
}

// Solo alcuni box svolti: nessun risultato finale
{
  const ex = buildNumericalEquation('x^2-5*x+6=0', 'real');
  const answers = ex.steps.slice(0, 2).map(step => ({ value: step.expected, attempts: 1, revealed: false }));
  const bytes = await buildEquationPdfBytes({ student, exercise: ex, answers }, fonts);
  await check('parziale', bytes);
}

console.log(`PDF generati e controllati: ${ok}`);
if (failures.length) {
  console.error('FALLIMENTI:\n - ' + failures.join('\n - '));
  process.exit(1);
}
console.log('TUTTI I PDF SONO PULITI (nessun residuo LaTeX, nessuna verifica finale)');
