/* Equazioni a·x = b con coefficiente intero NEGATIVO e quoziente già irriducibile: −3x = −4, −3x = 4, −5x = 2, −9x = −8.
 *
 * Scelta dell'utente del 17/12/2026: «il box «Isolo la x» anche per −3x = −4 e simili».
 * Per il motore il solo cambio di segno non è un calcolo (4/3 è già una frazione irriducibile), quindi questi esercizi restavano con 0 box
 * e lo studente non aveva nulla da svolgere; con il coefficiente positivo (3x = 4, 3x = −4) il box c'era già. Ora c'è sempre UN box «Isolo la x»:
 * lo studente applica la regola dei segni (−4 : (−3) = 4/3).
 *
 * Cosa deve valere:
 *  1) a intero da −9 a −2, b da −12 a 12: sempre ALMENO un box; se il quoziente è irriducibile (nulla da ridurre) il box mostra l'equazione e chiede x
 *     («Divido entrambi i membri…»), altrimenti resta il box con il quoziente (6 : (−4) = −3/2) come prima;
 *  2) con il termine noto dalla stessa parte della x (−7x + 1 = 0) il testo resta quello di sempre («Porto il termine noto a destra…»);
 *  3) con coefficienti frazionari (−(3/4)x = −1) la moltiplicazione per il denominatore sta nella pillola e il box è quello dell'equazione ridotta (−3x = −4);
 *  4) niente box in più dove c'era già un conto (−3x + 1 = 5, −3x + 2 = 5) e nessun cambiamento per i coefficienti positivi;
 *  5) soluzione esatta, nessuna frazione dentro un'altra frazione, risposta con il segno sbagliato respinta.
 *
 *   tsx scripts/test-isolo-x-segno.ts */
import assert from 'node:assert/strict';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { stepHasNestedFraction } from '../src/lib/numericLateClearing';
import { numericAnswer } from '../src/lib/equazioni';

const nospace = (s: string) => s.replace(/\s+/g, '');
/** Notazione scritta dall'interfaccia: puntino, barra frazionaria e meno matematico. */
const ui = (s: string) => s.replace(/\*/g, '·').replace(/\//g, '⁄').replace(/-/g, '−');
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** p/q ridotto ai minimi termini, segno al numeratore: «4/3», «−4/3» scritto «-4/3», «-3». */
const exact = (p: number, q: number) => { const g = gcd(p, q) || 1; let n = p / g, d = q / g; if (d < 0) { n = -n; d = -d; } return d === 1 ? String(n) : `${n}/${d}`; };
/** Lo stesso valore scritto come lo scrive la pillola: -\frac{3}{2}, 4, \frac{4}{3}. */
const latexOf = (p: number, q: number) => { const g = gcd(p, q) || 1; let n = p / g, d = q / g; if (d < 0) { n = -n; d = -d; } return d === 1 ? String(n) : `${n < 0 ? '-' : ''}\\frac{${Math.abs(n)}}{${d}}`; };

const PROMPT_DIVIDE_BOTH = /^Divido entrambi i membri per il coefficiente della x e scrivo il valore di x\.$/;
const PROMPT_CARRY = /^Porto il termine noto a destra cambiandolo di segno e isolo la x\.$/;
const PROMPT_QUOTIENT = /^Divido il termine noto per il coefficiente della x\.$/;
const pillOf = (ex: ReturnType<typeof buildNumericalEquation>, i = 0) => nospace(pillLatex(buildEquationPills(ex, ex.steps.map(s => ({ value: s.expected })))[i]));

// 1) griglia a·x = b con a negativo
let signOnly = 0, reducible = 0, checked = 0;
for (let a = -9; a <= -2; a++) {
  for (let b = -12; b <= 12; b++) {
    for (const text of [`${a}*x=${b}`, ui(`${a}*x=${b}`)]) {
      const ex = buildNumericalEquation(text, 'real');
      const where = `[${text}]`;
      assert.equal(ex.steps.length, 1, `${where} deve avere esattamente 1 box, non ${ex.steps.length}`);
      const step = ex.steps[0];
      assert.equal(step.title, '3 · Isolo la x', `${where} titolo del box`);
      assert.equal(step.kind, 'number', `${where} il box chiede un numero`);
      assert.equal(step.expected, exact(b, a), `${where} risultato atteso`);
      assert.deepEqual(ex.answers, [exact(b, a)], `${where} soluzione dell'equazione`);
      assert(!ex.steps.some(stepHasNestedFraction), `${where} frazione dentro un'altra frazione`);
      assert.equal(nospace(pillOf(ex)), b === 0 ? `x=\\dfrac{0}{${a}}=0` : `x=\\dfrac{${b}-0}{${a}}=${latexOf(b, a)}`, `${where} pillola: la formula con i segni e poi il risultato`);
      if (b !== 0 && gcd(a, b) === 1) {
        // niente da ridurre: resta la regola dei segni → il box mostra l'equazione e chiede x
        assert.equal(nospace(step.operationLatex || ''), `${a}x=${b}`, `${where} il box mostra l'equazione`);
        assert.match(step.prompt, PROMPT_DIVIDE_BOTH, `${where} istruzione del box`);
        // il segno sbagliato non passa
        const wrong = exact(-b, a);
        assert.equal(numericAnswer(wrong, step.expected), 'wrong', `${where} la risposta ${wrong} (segno perso) non deve essere accettata`);
        signOnly++;
      } else {
        // c'è davvero un quoziente da calcolare o da ridurre: il box di sempre
        assert.equal(nospace(step.operationLatex || ''), `\\dfrac{${b}}{${a}}`, `${where} il box mostra il quoziente`);
        assert.match(step.prompt, PROMPT_QUOTIENT, `${where} istruzione del box`);
        reducible++;
      }
      checked++;
    }
  }
}
assert(signOnly > 150 && reducible > 100, `griglia troppo piccola: ${signOnly} con regola dei segni, ${reducible} da ridurre`);

// 2) x a destra, coefficiente positivo: −7 = 2x
for (const [text, op, root] of [['-7=2*x', '-7=2x', '-7/2'], ['-3=5*x', '-3=5x', '-3/5']] as const) {
  const ex = buildNumericalEquation(text, 'real');
  assert.equal(ex.steps.length, 1, `[${text}] 1 box`);
  assert.equal(nospace(ex.steps[0].operationLatex || ''), op, `[${text}] equazione nel box`);
  assert.equal(ex.steps[0].expected, root, `[${text}] risultato`);
  assert.match(ex.steps[0].prompt, PROMPT_DIVIDE_BOTH, `[${text}] istruzione`);
}

// 3) termine noto dalla stessa parte della x: va portato dall'altra parte, il testo di sempre lo dice
for (const [text, op, root] of [['-7*x+1=0', '-7x+1=0', '1/7'], ['1-2*x=0', '-2x+1=0', '1/2'], ['-3*x-4=0', '-3x-4=0', '-4/3'], ['0=3*x+4', '0=3x+4', '-4/3']] as const) {
  const ex = buildNumericalEquation(text, 'real');
  assert.equal(ex.steps.length, 1, `[${text}] 1 box`);
  assert.equal(nospace(ex.steps[0].operationLatex || ''), op, `[${text}] equazione nel box`);
  assert.equal(ex.steps[0].expected, root, `[${text}] risultato`);
  assert.match(ex.steps[0].prompt, PROMPT_CARRY, `[${text}] istruzione: porto il termine noto`);
}

// 4) coefficienti frazionari: la moltiplicazione per il denominatore comune sta nella pillola, il box è quello dell'equazione ridotta
const fractional: [string, string, string, string][] = [
  ['-(3/4)*x=-1', '-3x=-4', '4/3', '4\\cdot\\left[-(\\frac{3}{4})x\\right]'],
  ['-(3/4)*x=1', '-3x=4', '-4/3', '4\\cdot\\left[-(\\frac{3}{4})x\\right]'],
  ['-3*x/4=1', '-3x=4', '-4/3', '4\\cdot\\left[\\frac{-3x}{4}\\right]'],
  ['-5*x/2=-1', '-5x=-2', '2/5', '2\\cdot\\left['],
];
for (const [eq, op, root, multiplication] of fractional) {
  for (const text of [eq, ui(eq)]) {
    const ex = buildNumericalEquation(text, 'real');
    const where = `[${text}]`;
    assert.equal(ex.steps.length, 1, `${where} 1 box, non ${ex.steps.length}: ${ex.steps.map(s => s.title).join(' ; ')}`);
    const step = ex.steps[0];
    assert.equal(step.title, '3 · Isolo la x', `${where} il box è «Isolo la x» dell'equazione ridotta`);
    assert(!ex.steps.some(s => /Moltiplico per/.test(s.title)), `${where} nessun box «Moltiplico per M» aggiunto: c'è già il conto con i segni`);
    assert.equal(nospace(step.operationLatex || ''), op, `${where} equazione ridotta nel box`);
    assert.equal(step.expected, root, `${where} risultato`);
    assert.deepEqual(ex.answers, [root], `${where} soluzione`);
    const guides = step.guideBefore || [];
    assert.equal(guides.length, 2, `${where} servono le due guide (moltiplico per il denominatore, il denominatore si semplifica)`);
    assert(guides.every(g => g.inPill), `${where} le guide stanno nella pillola`);
    assert(pillOf(ex).includes(multiplication), `${where} la pillola mostra la moltiplicazione di entrambi i membri (${multiplication}): ${pillOf(ex)}`);
    assert(nospace(pillOf(ex)).endsWith(`${op}\\\\x=\\dfrac{${op.split('=')[1]}-0}{${op.split('x')[0]}}=${latexOf(Number(op.split('=')[1]), Number(op.split('x')[0]))}\\end{gathered}`), `${where} la pillola finisce con la formula e il risultato: ${pillOf(ex)}`);
    assert(!ex.steps.some(stepHasNestedFraction), `${where} frazione annidata`);
  }
}
// −2x = 9/2: il coefficiente cambia con la moltiplicazione (2·2) e poi resta la regola dei segni su −4x = 9
{
  const ex = buildNumericalEquation('-2*x=9/2', 'real');
  assert.equal(ex.steps.length, 2, `[-2x=9/2] 2 box: ${ex.steps.map(s => s.title).join(' ; ')}`);
  assert.match(ex.steps[0].title, /Moltiplico per 2 · coefficiente di x/);
  assert.equal(ex.steps[0].expected, '4');
  assert.equal(ex.steps[1].title, '3 · Isolo la x');
  assert.equal(nospace(ex.steps[1].operationLatex || ''), '-4x=9');
  assert.equal(ex.steps[1].expected, '-9/4');
  assert(!ex.steps.some(stepHasNestedFraction), '[-2x=9/2] frazione annidata');
}

// 5) dove c'era già un conto non si aggiunge nulla; il coefficiente positivo non cambia
const unchanged: [string, number, RegExp, RegExp | null][] = [
  ['3*x=4', 1, /^3 · Isolo la x$/, PROMPT_CARRY],
  ['3*x=-4', 1, /^3 · Isolo la x$/, PROMPT_CARRY],
  ['-x=3', 1, /^3 · Isolo la x$/, PROMPT_CARRY],
  ['4=-3*x', 1, /^3 · Isolo la x$/, PROMPT_CARRY],
  ['-2*x=6', 1, /^3 · Isolo la x$/, PROMPT_QUOTIENT],
  ['-4*x=6', 1, /^3 · Isolo la x$/, PROMPT_QUOTIENT],
  ['-3*x=0', 1, /^3 · Isolo la x$/, PROMPT_QUOTIENT],
  ['-3*x+1=5', 1, /Termini noti/, null],
  ['-3*x+2=5', 2, /Termini noti/, null],
  ['x=-9/2', 0, /./, null],
];
for (const [text, boxes, firstTitle, prompt] of unchanged) {
  const ex = buildNumericalEquation(text, 'real');
  assert.equal(ex.steps.length, boxes, `[${text}] ci si aspettano ${boxes} box, non ${ex.steps.length}: ${ex.steps.map(s => s.title).join(' ; ')}`);
  if (boxes) assert.match(ex.steps[0].title, firstTitle, `[${text}] primo box`);
  if (prompt && boxes) assert.match(ex.steps[0].prompt, prompt, `[${text}] istruzione invariata`);
}
// −3x + 1 = 5 non riceve il box dei segni: il conto c'è già (5 − 1)
assert(!buildNumericalEquation('-3*x+1=5', 'real').steps.some(s => /Isolo la x/.test(s.title)), '[-3x+1=5] nessun box «Isolo la x» in più');

// 6) numeri complessi: stessa forma, stesso box
{
  const ex = buildNumericalEquation('-3*x=-4', 'complex');
  assert.equal(ex.steps.length, 1, '[-3x=-4 complessi] 1 box');
  assert.equal(ex.steps[0].expected, '4/3');
}

console.log(`PASS box «Isolo la x» con la regola dei segni: ${checked} esercizi (${signOnly} con regola dei segni, ${reducible} con quoziente da ridurre), termine noto da portare, coefficienti frazionari, casi invariati e numeri complessi.`);
