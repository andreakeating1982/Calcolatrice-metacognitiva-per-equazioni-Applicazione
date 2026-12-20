/* Equazioni con coefficiente ±1 e termine noto FRAZIONARIO: −x = 3/4, −x = −6/5, 3/4 = −x, 0 = −x + 3/4, −1·x = 1/2.
 *
 * Scelta dell'utente del 17/12/2026: «il box per −x = 3/4 e simili».
 * Con il termine noto frazionario l'equazione passa dalla «Preparazione»: il passo «Isolo la x» diventava «frazione divisa per −1»,
 * il motore lo scartava come banale e l'esercizio restava SENZA ALCUN BOX (le forme gemelle con numeri interi, −x = 5, avevano il box).
 * Ora, se non resta nessun altro box, si rimette il box «Isolo la x» con l'equazione scritta com'è; come per (3/4)x = −1 e −3x/4 = 1
 * la moltiplicazione per il denominatore sta nella pillola e il box lavora con numeri interi (−x = 3/4 → −4x = 3).
 *
 * Cosa deve valere:
 *  1) −x = c, c = −x, 0 = −x + c, −1·x = c (c frazione non intera, denominatori da 2 a 6, in due notazioni): esattamente 1 box «Isolo la x»,
 *     risultato esatto, niente frazioni annidate né nel box né nella pillola, risposta con il segno perso respinta;
 *  2) le forme già risolte (x = 3/4, 3/4 = x, 1·x = 3/4, x + 0 = 3/4) restano senza box: non c'è nulla da calcolare;
 *  3) dove c'è già un box (−x = 1/2 + 1/4, −x = 2 + 3, −x = 5) non cambia nulla e non se ne aggiunge un altro;
 *  4) il doppio segno scritto di fretta (x/2 + −1 = 0, (3/4)x + −1 = 0) ha lo stesso percorso della grafia con la parentesi;
 *  5) numeri complessi: stessa forma, stesso box.
 *
 *   tsx scripts/test-isolo-x-unitario.ts */
import assert from 'node:assert/strict';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { stepHasNestedFraction } from '../src/lib/numericLateClearing';
import { numericAnswer } from '../src/lib/equazioni';

const nospace = (s: string) => s.replace(/\s+/g, '');
/** Notazione scritta dall'interfaccia: puntino, barra frazionaria e meno matematico. */
const ui = (s: string) => s.replace(/\*/g, '·').replace(/\//g, '⁄').replace(/-/g, '−');
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** Il valore p/q come lo scrive il motore: «-3/4», «3/4». */
const exact = (p: number, q: number) => `${p}/${q}`;
/** Lo stesso valore come lo scrive la pillola: -\frac{3}{4}, \frac{6}{5}. */
const latexOf = (p: number, q: number) => `${p < 0 ? '-' : ''}\\frac{${Math.abs(p)}}{${q}}`;
const pillOf = (ex: ReturnType<typeof buildNumericalEquation>) => nospace(pillLatex(buildEquationPills(ex, ex.steps.map(s => ({ value: s.expected })))[0]));

const PROMPT_DIVIDE = /^Divido entrambi i membri per il coefficiente della x e scrivo il valore di x\.$/;
const PROMPT_CARRY = /^Porto il termine noto a destra cambiandolo di segno e isolo la x\.$/;

// 1) griglia: c = p/q ridotta e non intera
let checked = 0;
const shapes: { name: string; text: (p: number, q: number) => string; root: (p: number, q: number) => [number, number]; op: (p: number, q: number) => RegExp; prompt: RegExp }[] = [
  { name: '-x=c', text: (p, q) => `-x=${p}/${q}`, root: (p, q) => [-p, q], op: (p, q) => new RegExp(`^-${q}x=${p}$`), prompt: PROMPT_DIVIDE },
  { name: '-1*x=c', text: (p, q) => `-1*x=${p}/${q}`, root: (p, q) => [-p, q], op: (p, q) => new RegExp(`^-${q}x=${p}$`), prompt: PROMPT_DIVIDE },
  { name: 'c=-x', text: (p, q) => `${p}/${q}=-x`, root: (p, q) => [-p, q], op: (p, q) => new RegExp(`^${p}=-${q}x$`), prompt: PROMPT_CARRY },
  { name: '0=-x+c', text: (p, q) => `0=-x+(${p}/${q})`, root: (p, q) => [p, q], op: (_p, q) => new RegExp(`^0=-${q}x[+-]\\d+$`), prompt: PROMPT_CARRY },
];
for (const shape of shapes) {
  for (let q = 2; q <= 6; q++) {
    for (let p = -9; p <= 9; p++) {
      if (p === 0 || gcd(p, q) !== 1) continue;
      for (const text of [shape.text(p, q), ui(shape.text(p, q))]) {
        const where = `[${text}]`;
        const ex = buildNumericalEquation(text, 'real');
        assert.equal(ex.steps.length, 1, `${where} deve avere esattamente 1 box, non ${ex.steps.length}`);
        const step = ex.steps[0];
        assert.equal(step.title, '3 · Isolo la x', `${where} titolo del box`);
        assert.equal(step.kind, 'number', `${where} il box chiede un numero`);
        const [rp, rq] = shape.root(p, q);
        assert.equal(step.expected, exact(rp, rq), `${where} risultato atteso`);
        assert.deepEqual(ex.answers, [exact(rp, rq)], `${where} soluzione dell'esercizio`);
        const op = nospace(step.operationLatex || '');
        assert(!/frac/.test(op), `${where} il box non deve mostrare frazioni: ${op}`);
        assert(shape.op(p, q).test(op), `${where} equazione mostrata nel box (${op}) diversa da quella attesa ${shape.op(p, q)}`);
        assert(shape.prompt.test(step.prompt), `${where} istruzione del box: ${step.prompt}`);
        assert(!stepHasNestedFraction(step), `${where} frazione annidata nel box`);
        // la pillola: moltiplicazione per il denominatore, equazione ridotta, formula con i segni e risultato esatto
        const pill = pillOf(ex);
        assert(pill.startsWith('\\begin{gathered}'), `${where} la pillola deve avere più righe: ${pill}`);
        assert(new RegExp(`${q}\\\\cdot`).test(pill) && /\\left\[/.test(pill), `${where} la pillola deve mostrare la moltiplicazione per ${q}: ${pill}`);
        assert(pill.endsWith(`=${latexOf(rp, rq)}\\end{gathered}`), `${where} la pillola deve finire con il risultato esatto ${latexOf(rp, rq)}: ${pill}`);
        // il segno perso non viene accettato
        assert.equal(numericAnswer(exact(-rp, rq), step.expected), 'wrong', `${where} il segno perso non deve essere accettato`);
        assert.equal(numericAnswer(exact(rp, rq), step.expected), 'correct', `${where} la risposta giusta deve essere accettata`);
        checked++;
      }
    }
  }
}

// 1b) i gemelli con numeri interi non cambiano: stesso box con l'equazione scritta com'è
for (const [text, op, root] of [['-x=5', '-x=5', '-5'], ['5=-x', '5=-x', '-5'], ['0=-x+5', '0=-x+5', '5'], ['-1*x=5', '-x=5', '-5']] as const) {
  const ex = buildNumericalEquation(text, 'real');
  assert.equal(ex.steps.length, 1, `[${text}] 1 box`);
  assert.equal(nospace(ex.steps[0].operationLatex || ''), op, `[${text}] equazione nel box`);
  assert.equal(ex.steps[0].expected, root, `[${text}] risultato`);
  assert.match(ex.steps[0].prompt, PROMPT_CARRY, `[${text}] istruzione di sempre`);
  checked++;
}

// 2) già risolte: nessun box
for (const text of ['x=3/4', '3/4=x', '1*x=3/4', 'x+0=3/4', 'x=-6/5', '-6/5=x', ui('x=3/4')]) {
  const ex = buildNumericalEquation(text, 'real');
  assert.equal(ex.steps.length, 0, `[${text}] è già risolta: nessun box, non ${ex.steps.length}`);
  assert.equal(ex.answers.length, 1, `[${text}] una soluzione`);
  checked++;
}

// 3) dove c'è già un box non cambia nulla e non se ne aggiunge un altro
const keep: [string, number, RegExp][] = [
  ['-x=1/2+1/4', 1, /Preparazione · somma o differenza fra due frazioni/],
  ['-x=2+3', 1, /Preparazione · raccolgo termine noto/],
  ['-x=-5', 1, /^3 · Isolo la x$/],
  ['-x+1/2=0', 1, /^3 · Isolo la x$/],
  ['-3*x=3/4', 2, /Moltiplico per 4/],
  ['x/7=-1', 1, /Moltiplico per 7/],
];
for (const [text, boxes, first] of keep) {
  const ex = buildNumericalEquation(text, 'real');
  assert.equal(ex.steps.length, boxes, `[${text}] ci si aspettano ${boxes} box, non ${ex.steps.length}`);
  assert.match(ex.steps[0].title, first, `[${text}] primo box`);
  checked++;
}

// 4) doppio segno scritto di fretta: stesso percorso della grafia con la parentesi
const signature = (text: string) => buildNumericalEquation(text, 'real').steps.map(s => `${s.title}|${s.expected}|${nospace(s.operationLatex || '')}`).join(' ; ');
for (const [fast, careful] of [['x/2+-1=0', 'x/2+(-1)=0'], ['(1/2)*x+-1=0', '(1/2)*x+(-1)=0'], ['(3/4)*x+-1=0', '(3/4)*x+(-1)=0'], ['(-3/4)*x+-1=0', '(-3/4)*x+(-1)=0'], ['x/2-+1=0', 'x/2-1=0']] as const) {
  const ex = buildNumericalEquation(fast, 'real');
  assert.equal(ex.steps.length, 1, `[${fast}] 1 box, non ${ex.steps.length}`);
  assert.equal(signature(fast), signature(careful), `[${fast}] stesso percorso di ${careful}`);
  assert(!stepHasNestedFraction(ex.steps[0]), `[${fast}] frazione annidata`);
  checked++;
}

// 5) numeri complessi: stessa forma, stesso box
for (const [text, root] of [['-x=3/4', '-3/4'], ['3/4=-x', '-3/4'], ['0=-x+3/4', '3/4']] as const) {
  const ex = buildNumericalEquation(text, 'complex');
  assert.equal(ex.steps.length, 1, `[${text} · ℂ] 1 box, non ${ex.steps.length}`);
  assert.equal(ex.steps[0].expected, root, `[${text} · ℂ] risultato`);
  checked++;
}

console.log(`PASS box «Isolo la x» per coefficiente ±1 e termine noto frazionario: ${checked} esercizi (−x = c, c = −x, 0 = −x + c, −1·x = c in due notazioni, gemelli interi, già risolte, doppio segno, ℂ).`);
