/* Equazioni con una frazione che, senza questa regola, non avrebbero NESSUN box: x/7 = −1, x/2 = 0, x/6 = 1, (1/10)x = −1.
 *
 * Scelta dell'utente del 17/12/2026: un'equazione senza alcun box non serve allo studente (non c'è nulla da calcolare), quindi si aggiunge
 * UN solo box «Moltiplico per M» sul secondo membro, con il suo segno:  7·(−1) = −7,  2·0 = 0,  6·1 = 6.
 * Il box compare SOLO quando in tutto l'esercizio non c'è nessun altro conto: x/2 = x/3 + 1 ha già la somma delle frazioni e non ne riceve uno in più.
 * Questa è l'unica eccezione alla regola «nessun box banale» (vedi test-nessun-box-senza-calcolo.ts).
 * Con coefficiente NEGATIVO (−(3/4)x = −1, −3x/2 = 1) l'equazione a coefficienti interi (−3x = −4) ha già il suo box «Isolo la x»
 * con la regola dei segni (scelta del 17/12/2026, vedi test-isolo-x-segno.ts): lì il box «Moltiplico per M» non si aggiunge.
 *
 *   tsx scripts/test-un-box-termine-noto.ts */
import assert from 'node:assert/strict';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { stepHasNestedFraction } from '../src/lib/numericLateClearing';

const nospace = (s: string) => s.replace(/\s+/g, '');
/** Notazione scritta dall'interfaccia: puntino, barra frazionaria e meno matematico. */
const ui = (s: string) => s.replace(/\*/g, '·').replace(/\//g, '⁄').replace(/-/g, '−');

type Case = { eq: string; M: number; label: string; op: string; expected: string; prompt: RegExp; answer: string; stateBefore: string; stateAfter: string };
const cases: Case[] = [
  { eq: 'x/7=-1', M: 7, label: 'termine noto', op: '7\\cdot (-1)', expected: '-7', prompt: /termine noto −1 per 7: calcolo 7 · \(−1\)\./, answer: '-7', stateBefore: 'x=(7\\cdot (-1))', stateAfter: 'x=-7' },
  { eq: 'x/4=-1', M: 4, label: 'termine noto', op: '4\\cdot (-1)', expected: '-4', prompt: /termine noto −1 per 4: calcolo 4 · \(−1\)\./, answer: '-4', stateBefore: 'x=(4\\cdot (-1))', stateAfter: 'x=-4' },
  { eq: '(1/10)*x=-1', M: 10, label: 'termine noto', op: '10\\cdot (-1)', expected: '-10', prompt: /termine noto −1 per 10: calcolo 10 · \(−1\)\./, answer: '-10', stateBefore: 'x=(10\\cdot (-1))', stateAfter: 'x=-10' },
  { eq: 'x/2=0', M: 2, label: 'secondo membro', op: '2\\cdot 0', expected: '0', prompt: /anche il secondo membro, che è 0: calcolo 2 · 0\./, answer: '0', stateBefore: 'x=(2\\cdot 0)', stateAfter: 'x=0' },
  { eq: 'x/6=1', M: 6, label: 'termine noto', op: '6\\cdot 1', expected: '6', prompt: /termine noto 1 per 6: calcolo 6 · 1\./, answer: '6', stateBefore: 'x=(6\\cdot 1)', stateAfter: 'x=6' },
];

let checked = 0;
for (const c of cases) {
  for (const text of [c.eq, ui(c.eq)]) {
    const ex = buildNumericalEquation(text, 'real');
    const where = `[${text}]`;
    assert.equal(ex.steps.length, 1, `${where} deve avere esattamente 1 box, non ${ex.steps.length}`);
    const step = ex.steps[0];
    assert.equal(step.title, `Preparazione · Moltiplico per ${c.M} · ${c.label}`, `${where} titolo del box`);
    assert.equal(step.kind, 'number', `${where} il box chiede un numero`);
    assert.equal(step.operationLatex, c.op, `${where} operazione del box`);
    assert.equal(step.expected, c.expected, `${where} risultato atteso`);
    assert.match(step.prompt, c.prompt, `${where} istruzione del box`);
    assert.equal(step.noSegment, true, `${where} il conto non va spezzato in sotto-passi`);
    assert.deepEqual(ex.answers, [c.answer], `${where} soluzione dell'equazione`);
    assert(!ex.steps.some(stepHasNestedFraction), `${where} niente frazioni dentro altre frazioni`);

    // guide prima del box: «moltiplico entrambi i membri per M» e poi l'equazione con il prodotto tra parentesi
    const guides = step.guideBefore || [];
    assert.equal(guides.length, 2, `${where} servono le due guide (moltiplico per M, denominatore si semplifica)`);
    assert.equal(guides[0].text, `Moltiplico entrambi i membri per ${c.M}.`, `${where} prima guida`);
    assert.match(guides[1].text, /Il denominatore si semplifica: i prodotti da calcolare sono tra parentesi\./, `${where} seconda guida`);
    assert.equal(nospace(guides[1].latex), nospace(c.stateBefore), `${where} equazione con il prodotto da calcolare`);

    // la pillola dopo la risposta: l'equazione senza il prodotto, con il risultato al suo posto
    const pill = pillLatex(buildEquationPills(ex, [{ value: step.expected }])[0]);
    assert(nospace(pill).includes(nospace(c.stateBefore)), `${where} la pillola mostra il prodotto tra parentesi: ${pill}`);
    assert(nospace(pill).endsWith(`${c.stateAfter}\\end{gathered}`), `${where} la pillola finisce con ${c.stateAfter}: ${pill}`);
    checked++;
  }
}

// Casi che NON devono cambiare: hanno già un conto (o sono già risolti), nessun box «Moltiplico per M» in più.
const noForced = (eq: string, boxes: number, firstTitle?: RegExp) => {
  const ex = buildNumericalEquation(eq, 'real');
  assert.equal(ex.steps.length, boxes, `[${eq}] ci si aspettano ${boxes} box, non ${ex.steps.length}`);
  if (firstTitle && boxes) assert.match(ex.steps[0].title, firstTitle, `[${eq}] primo box`);
  return ex;
};
// somma di due frazioni: il conto c'è già, la moltiplicazione finale per 6 (6·1) resta senza box
{ const ex = noForced('x/2=x/3+1', 1, /somma o differenza fra due frazioni/); assert(!ex.steps.some(s => /Moltiplico per/.test(s.title)), 'x/2 = x/3 + 1: nessun box «Moltiplico per» in più'); }
// termine noto diverso da 0 e ±1: il conto vero c'è già (5·7)
{ const ex = noForced('x/5=7', 1, /Isolo la x/); assert.equal(ex.steps[0].expected, '35'); }
{ const ex = noForced('3*x/4=6', 2, /Moltiplico per 4 · termine noto/); assert.equal(ex.steps[0].expected, '24'); assert.equal(ex.steps[1].expected, '8'); }
// già risolte: restano senza box (non c'è nulla da calcolare)
noForced('x=6/5', 0);
noForced('x=-5/2', 0);
// con il solo cambio di segno (−x = 3/4) c'è il box «Isolo la x» (scelta del 17/12/2026, vedi test-isolo-x-unitario.ts): mai il box «Moltiplico per M»
{ const ex = noForced('-x=3/4', 1, /^3 · Isolo la x$/); assert(!ex.steps.some(s => /Moltiplico per/.test(s.title)), '-x = 3/4: nessun box «Moltiplico per»'); }

// Griglia: ogni equazione di primo grado con una frazione sul coefficiente della x ha almeno 1 box, nessuna frazione annidata, soluzione esatta.
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const exact = (p: number, q: number) => { const g = gcd(p, q) || 1; let n = p / g, d = q / g; if (d < 0) { n = -n; d = -d; } return d === 1 ? String(n) : `${n}/${d}`; };
let grid = 0;
for (const d of [2, 3, 4, 5, 6, 7, 8, 9, 10]) {
  for (const n of [1, 2, 3, 4, 5]) {
    if (gcd(n, d) !== 1) continue;
    for (const sg of [1, -1]) {
      for (const c of [-3, -2, -1, 0, 1, 2, 3]) {
        const left = [`${sg < 0 ? '-' : ''}${n === 1 ? `x/${d}` : `${n}*x/${d}`}`, `${sg < 0 ? '-' : ''}(${n}/${d})*x`];
        for (const lhs of left) {
          for (const text of [`${lhs}=${c}`, ui(`${lhs}=${c}`)]) {
            const ex = buildNumericalEquation(text, 'real');
            assert(ex.steps.length >= 1, `[${text}] senza alcun box: lo studente non avrebbe nulla da calcolare`);
            assert(ex.steps.length <= 3, `[${text}] troppi box: ${ex.steps.length}`);
            assert(!ex.steps.some(stepHasNestedFraction), `[${text}] frazione dentro un'altra frazione`);
            assert.deepEqual(ex.answers, [exact(c * d * sg, n)], `[${text}] soluzione`);
            grid++;
          }
        }
      }
    }
  }
}
assert(grid > 1500, `griglia troppo piccola: ${grid}`);

console.log(`PASS un box «Moltiplico per M» sul secondo membro quando non c'è altro conto: ${checked} esercizi (5 forme × 2 notazioni), guide e pillola, casi invariati, ${grid} equazioni della griglia con almeno 1 box e senza frazioni annidate.`);
