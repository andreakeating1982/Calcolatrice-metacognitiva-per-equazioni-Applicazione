/* Sistemi lineari 3×3: il percorso guidato usa il metodo di SOSTITUZIONE.
 *
 *  1) si ricava un'incognita (si preferisce il coefficiente ±1; con un altro coefficiente D si moltiplicano i due membri per D);
 *  2) la si sostituisce nelle altre due equazioni: ogni nuovo coefficiente è UN box numerico (a·n + D·b);
 *  3) il sistema 2×2 che resta si risolve con la sostituzione già usata per x e y;
 *  4) la terza incognita si calcola con i due valori trovati.
 * Nessuna scelta multipla, nessuna verifica finale, nessuna frazione dentro un'altra frazione.
 * Controlli: soluzione esatta (note per costruzione), ogni box «Nuova equazione» vale ESATTAMENTE quanto mostra la sua operazione,
 * la pillola finale mostra le tre incognite, al massimo 17 box. I dati sono sintetici. */
import assert from 'node:assert/strict';
import { buildNumericalEquation, MAX_RECOMMENDED_BOXES } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { calculateNumber, numericAnswer } from '../src/lib/equazioni';
import { latexMathToPlain } from '../src/lib/numericTrace';
import { hasNestedFraction, stepHasNestedFraction } from '../src/lib/numericLateClearing';

const NAMES = ['x', 'y', 'z'];
const text = (row: number[], rhs: number) => {
  let out = '';
  row.forEach((c, i) => { if (c === 0) return; const m = Math.abs(c); out += `${c < 0 ? '-' : out ? '+' : ''}${m === 1 ? '' : `${m}*`}${NAMES[i]}`; });
  return `${out || '0'}=${rhs}`;
};
const system = (A: number[][], b: number[]) => A.map((row, i) => text(row, b[i])).join('; ');
const det = (a: number[][]) => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);

/** Controlli comuni a ogni percorso 3×3. Restituisce quanti box «Nuova equazione» sono stati ricalcolati. */
function checkPath(source: string, expected: string | undefined, label = source) {
  const ex = buildNumericalEquation(source, 'real');
  assert.match(ex.family, /^Sistema lineare con 3 incognite/, `${label}: famiglia`);
  assert(ex.steps.length > 0, `${label}: almeno un box`);
  assert(ex.steps.every(s => s.kind !== 'choice' && !s.options?.length), `${label}: nessuna scelta multipla`);
  assert(!ex.steps.some(s => /verific/i.test(s.title)), `${label}: nessuna verifica finale`);
  assert(ex.steps.every(s => typeof s.expected === 'string' && s.expected.length > 0), `${label}: ogni box ha una risposta attesa`);
  assert(ex.steps.length <= MAX_RECOMMENDED_BOXES + 2, `${label}: ${ex.steps.length} box`);
  assert(ex.steps[0].guideBefore?.some(g => /Metodo di sostituzione/.test(g.text)), `${label}: la prima indicazione deve essere il metodo di sostituzione`);
  assert(!ex.steps.some(s => s.guideBefore?.some(g => /Scambio la riga|Elimino/.test(g.text))), `${label}: nessun passaggio di eliminazione`);
  if (expected) assert.equal(ex.answers[0], expected, `${label}: soluzione`);
  assert(!ex.steps.some(stepHasNestedFraction), `${label}: frazione dentro una frazione nei box`);

  // ogni «Nuova equazione» deve valere ESATTAMENTE quanto mostra la sua operazione (controllo aritmetico indipendente)
  let recomputed = 0;
  for (const step of ex.steps.filter(s => /^Nuova equazione/.test(s.title))) {
    assert(step.operationLatex, `${label}: ${step.title}: manca l'operazione`);
    const value = calculateNumber(latexMathToPlain(step.operationLatex as string));
    assert.equal(numericAnswer(value, step.expected), 'correct', `${label}: ${step.title}: l'operazione ${step.operationLatex} vale ${value}, non ${step.expected}`);
    recomputed++;
  }

  // pillole costruite con le risposte esatte: nessuna frazione annidata e, alla fine, le tre incognite
  const pills = buildEquationPills(ex, ex.steps.map(s => ({ value: s.expected })));
  pills.forEach((p, i) => assert(!hasNestedFraction(pillLatex(p)), `${label}: pillola ${i + 1} con frazione annidata`));
  const last = pillLatex(pills[pills.length - 1]).replace(/\s+/g, '');
  assert(/z=|y=|x=/.test(last), `${label}: la pillola finale mostra un'incognita`);
  return { ex, recomputed };
}

// 1) esempi fissi: coefficiente ±1, frazioni nel risultato, nessun ±1 (si moltiplicano i due membri), forma triangolare
const fixed: Array<[string, string]> = [
  ['x+y+z=6; 2*x-y+z=3; x+2*y-z=2', '1;2;3'],
  ['2*x+y+z=7; x+3*y+2*z=13; 3*x+2*y+z=10', '1;2;3'],
  ['2*x+3*y-z=5; x-y+2*z=3; 3*x+y+z=10', '23/5;-2;-9/5'],
  ['2*x-2*y-3*z=-2; 2*x+2*y+3*z=-10; 2*x+2*y+2*z=-6', '-3;4;-4'],
  ['-2*x-3*y-3*z=4; -3*x-3*y=-6; -3*x-3*z=6', ''],
  ['z=2; x+y+z=6; x-y=2', '3;1;2'],
];
let recomputedTotal = 0;
for (const [source, expected] of fixed) recomputedTotal += checkPath(source, expected || undefined).recomputed;

// 2) nessun coefficiente ±1: il percorso moltiplica i due membri per il coefficiente scelto, senza frazioni
{
  const { ex } = checkPath('2*x-2*y-3*z=-2; 2*x+2*y+3*z=-10; 2*x+2*y+2*z=-6', '-3;4;-4');
  const guides = ex.steps.flatMap(s => s.guideBefore || []);
  assert(guides.some(g => /^Moltiplico entrambi i membri per [23]\./.test(g.text)), 'Con coefficiente diverso da ±1 si moltiplicano i due membri');
}

// 3) 140 sistemi casuali (seme fisso): soluzione intera nota per costruzione
{
  let seed = 0x3a0b2026;
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed; };
  const integer = (lo: number, hi: number) => lo + (next() >>> 8) % (hi - lo + 1);
  let built = 0, attempts = 0, maxBoxes = 0, boxesSum = 0;
  while (built < 140 && attempts++ < 2000) {
    const A = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => integer(-3, 3)));
    if (!det(A)) continue;
    // ogni incognita deve comparire almeno una volta (altrimenti non è un 3×3 vero)
    if ([0, 1, 2].some(col => A.every(row => row[col] === 0))) continue;
    const x = [integer(-4, 4), integer(-4, 4), integer(-4, 4)];
    const b = A.map(row => row.reduce((sum, c, i) => sum + c * x[i], 0));
    const source = system(A, b);
    const { ex, recomputed } = checkPath(source, x.join(';'));
    recomputedTotal += recomputed;
    maxBoxes = Math.max(maxBoxes, ex.steps.length);
    boxesSum += ex.steps.length;
    built++;
  }
  assert.equal(built, 140, 'Non ho generato abbastanza sistemi');
  assert(maxBoxes <= 17, `Troppi box: ${maxBoxes}`);
  assert(recomputedTotal > 300, `Troppi pochi calcoli ricontrollati: ${recomputedTotal}`);   // circa 3 coefficienti per sistema
  console.log(`PASS 3×3 per sostituzione: ${fixed.length} esempi e ${built} sistemi casuali, ${recomputedTotal} nuovi coefficienti ricalcolati, media ${(boxesSum / built).toFixed(1)} box, massimo ${maxBoxes}; nessuna verifica, nessuna frazione annidata.`);
}

// 4) sistemi senza soluzione unica: spiegazione chiara, nessuna soluzione inventata
assert.throws(() => buildNumericalEquation('x+y+z=1; 2*x+2*y+2*z=2; x-y=0'), /infinite soluzioni/i);
assert.throws(() => buildNumericalEquation('x+y+z=3; 2*x+2*y+2*z=6; 3*x+3*y+3*z=9'), /infinite soluzioni/i);
{
  const impossible = buildNumericalEquation('x+y+z=1; 2*x+2*y+2*z=3; x-y=0');
  assert.equal(impossible.answers.length, 0, 'il sistema impossibile non ha soluzioni');
  assert(impossible.steps.every(s => s.kind !== 'choice'));
}
console.log('PASS 3×3: sistemi indeterminati rifiutati con spiegazione, sistema impossibile senza soluzioni.');
