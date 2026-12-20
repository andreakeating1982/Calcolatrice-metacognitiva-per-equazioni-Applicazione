/* Sistemi «delegati»: potenze, radici, valori assoluti e coefficienti complessi (richiesta del 17/12/2026: «le 11 forme di sistemi ancora rifiutate»).
 *
 * Il motore dei sistemi non gestiva forme come
 *     x³ = y ; y = 8            y = x² ; y = x³            √x + y = 3 ; x − y = 1
 *     |x| + y = 3 ; x − y = 1   x + i·y = 1 ; x − y = 2    (1 + i)·x + y = 2 ; x − y = 1
 * Ora si risolve per SOSTITUZIONE: si ricava un'incognita da un'equazione polinomiale in cui compare al primo grado con coefficiente ±1,
 * si sostituisce nell'altra e l'equazione che resta, in una sola incognita, la guida il motore delle equazioni singole.
 *
 * Cosa deve valere:
 *  1) le forme sopra si costruiscono con il numero di box e le soluzioni esatti; ogni box chiede un calcolo, nessuna scelta, nessuna verifica,
 *     nessuna frazione annidata (box e pillole); la prima pillola mostra «ricavo l'incognita» e l'equazione sostituita;
 *  2) restano RIFIUTATI, con il loro messaggio: i parametri letterali e le infinite soluzioni in tre incognite (servono passaggi simbolici);
 *  3) su una griglia di sistemi: ogni coppia soddisfa ENTRAMBE le equazioni scritte (valutatore decimale indipendente) e nessuna soluzione
 *     reale manca (scansione numerica indipendente dal motore); se il motore non può esserne certo rifiuta, non restituisce un elenco incompleto.
 *
 *   tsx scripts/test-sistemi-delegati.ts */
import assert from 'node:assert/strict';
import { buildNumericalEquation, MAX_RECOMMENDED_BOXES } from '../src/lib/numericExercise';
import { compileReal, DELEGATED_SYSTEM_FAMILY } from '../src/lib/numericSubstitution';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { hasNestedFraction, stepHasNestedFraction } from '../src/lib/numericLateClearing';
import { complexAnswer, numericAnswer } from '../src/lib/equazioni';

type Dom = 'real' | 'complex';
type Built = ReturnType<typeof buildNumericalEquation>;

const sameAnswers = (a: string[], b: string[], dom: Dom) => a.length === b.length && a.every(x => b.some(y => {
  const p = x.split(';'), q = y.split(';');
  return p.length === q.length && p.every((v, i) => (dom === 'complex' ? complexAnswer(v, q[i]) : numericAnswer(v, q[i])) === 'correct');
}));

/** Regole comuni a ogni percorso costruito. */
function checkRules(eq: string, ex: Built): void {
  assert(ex.steps.length <= MAX_RECOMMENDED_BOXES, `${eq}: ${ex.steps.length} box (oltre i ${MAX_RECOMMENDED_BOXES} consigliati)`);
  ex.steps.forEach((s, i) => {
    assert.notEqual(s.kind, 'choice', `${eq}: box ${i + 1} a scelta multipla`);
    assert(!/verific/i.test(s.title), `${eq}: box ${i + 1} è una verifica («${s.title}»)`);
    assert(typeof s.expected === 'string' && s.expected.length > 0, `${eq}: box ${i + 1} senza risposta attesa`);
    assert((s.operationLatex || '').length > 0, `${eq}: box ${i + 1} senza il calcolo da svolgere`);
    assert(!stepHasNestedFraction(s), `${eq}: frazione annidata nel box ${i + 1}`);
  });
  if (!ex.steps.length) return;
  const pills = buildEquationPills(ex, ex.steps.map(s => ({ value: s.expected })));
  assert.equal(pills.length, ex.steps.length, `${eq}: una pillola per ogni box`);
  pills.forEach((p, i) => [pillLatex(p), ...(p.displayLines || [])].forEach(line => assert(!hasNestedFraction(line), `${eq}: frazione annidata nella pillola ${i + 1}: ${line.slice(0, 120)}`)));
}

// 1) le forme richieste
const forms: Array<{ eq: string; dom: Dom; boxes: number; answers: string[] }> = [
  { eq: 'x^3=y; y=8', dom: 'real', boxes: 1, answers: ['2;8'] },
  { eq: 'x^3=y; y=26', dom: 'real', boxes: 1, answers: ['root3(26);26'] },
  { eq: 'x^3=y; y=-27', dom: 'real', boxes: 1, answers: ['-3;-27'] },
  { eq: 'x^4=y; y=-16', dom: 'real', boxes: 0, answers: [] },
  { eq: 'y=x^2; y=x^3', dom: 'real', boxes: 2, answers: ['0;0', '1;1'] },
  { eq: 'abs(x)+y=3; x-y=1', dom: 'real', boxes: 5, answers: ['2;1'] },
  { eq: 'sqrt(x)+y=3; x-y=1', dom: 'real', boxes: 8, answers: ['9/2-(1/2)*sqrt(17);7/2-(1/2)*sqrt(17)'] },
  { eq: 'x+i*y=1; x-y=2', dom: 'complex', boxes: 2, answers: ['(3/2)+(1/2)*i;(-1/2)+(1/2)*i'] },
  { eq: '(1+i)*x+y=2; x-y=1', dom: 'complex', boxes: 4, answers: ['(6/5)-(3/5)*i;(1/5)-(3/5)*i'] },
  // frazione algebrica: la sostituzione y = x lascia 1/(x−1) + x = 3, con la condizione di esistenza x ≠ 1 come primo box
  { eq: '1/(x-1)+y=3; y=x', dom: 'real', boxes: 7, answers: ['2;2'] },
  { eq: '1/(x-1)+y=2; y=x', dom: 'real', boxes: 6, answers: [] },
];
for (const f of forms) {
  const ex = buildNumericalEquation(f.eq, f.dom);
  assert.equal(ex.family, DELEGATED_SYSTEM_FAMILY, `${f.eq}: famiglia`);
  assert.equal(ex.steps.length, f.boxes, `${f.eq}: numero di box`);
  assert(sameAnswers(ex.answers, f.answers, f.dom), `${f.eq}: soluzioni ${JSON.stringify(ex.answers)} invece di ${JSON.stringify(f.answers)}`);
  checkRules(f.eq, ex);
  if (!f.answers.length) assert.match(ex.note || '', /Nessuna soluzione reale/, `${f.eq}: nota «Nessuna soluzione reale»`);
  if (f.boxes > 0) {
    const guides = (ex.steps[0].guideBefore || []).map(g => g.text);
    assert(guides.some(t => /^Metodo di sostituzione: dalla (prima|seconda) equazione ricavo [xy]\.$/.test(t)), `${f.eq}: manca «Metodo di sostituzione… ricavo»: ${guides.join(' | ')}`);
    assert(guides.some(t => /^Sostituisco [xy] nella (prima|seconda) equazione\.$/.test(t)), `${f.eq}: manca «Sostituisco… nella … equazione»: ${guides.join(' | ')}`);
    const first = (buildEquationPills(ex, [{ value: ex.steps[0].expected }])[0].displayLines || []).join(' ¦ ');
    assert(/(^|¦ )\s*(\\begin\{cases\}\s*)?[xy]\s*=/.test(first), `${f.eq}: la prima pillola deve mostrare l'incognita ricavata («${first}»)`);
    assert(first.includes('\\begin{cases}'), `${f.eq}: la prima pillola riporta entrambe le equazioni del sistema in una graffa («${first}»)`);
  } else {
    // nessuna soluzione reale: la spiegazione sta nel risultato, senza box da svolgere
    assert.match(ex.note || '', /Nessuna soluzione reale/, `${f.eq}: nota «Nessuna soluzione reale»`);
    assert((ex.finalGuide || []).some(g => /esponente pari/.test(g.text)), `${f.eq}: spiegazione dell'esponente pari`);
  }
}
{
  // il valore ricavato per y non dipende da x (y = 8): nessun box di sola trascrizione
  const ex = buildNumericalEquation('x^3=y; y=8', 'real');
  assert(!ex.steps.some(s => /^Calcolo di y/.test(s.title)), 'x³=y; y=8: y = 8 è già noto, nessun box di trascrizione');
  // il sistema complesso si risolve per sostituzione: y = x − 2 e poi il calcolo di y
  const cx = buildNumericalEquation('x+i*y=1; x-y=2', 'complex');
  assert(/^Calcolo di y/.test(cx.steps[cx.steps.length - 1].title), 'sistema complesso: l\'ultimo box calcola y');
}
console.log(`Sistemi delegati: ${forms.length} forme verificate (box, soluzioni, guide della sostituzione, nessuna frazione annidata)`);

// 2) restano rifiutati, con il loro messaggio
const refused: Array<[string, RegExp]> = [
  ['a*x+y=3; x-y=1', /parametri letterali/],
  ['x+y=a; x-y=1', /parametri letterali/],
  ['a*x+y+z=3; x-y=1; z=0', /parametri letterali/],
  ['x+y+z=3; 2*x+2*y+2*z=6; x-y=0', /infinite soluzioni/],
];
for (const [eq, re] of refused) assert.throws(() => buildNumericalEquation(eq, 'real'), re, `${eq}: deve restare rifiutato`);
console.log(`Sistemi delegati: ${refused.length} forme restano rifiutate di proposito (parametri letterali, infinite soluzioni in tre incognite)`);

// 3) griglia di sistemi con controllo indipendente
/** Soluzioni reali mancanti: si ricava numericamente l'incognita u da un'equazione lineare in u con coefficiente ±1 e si cercano gli zeri dell'altra su [−40, 40]. */
function missingSolutions(texts: string[], sols: Array<[number, number]>): string[] {
  const fns = texts.map(t => { const [l, r] = t.split('='); return [compileReal(l), compileReal(r)] as const; });
  const E = (i: number, x: number, y: number) => fns[i][0](x, y) - fns[i][1](x, y);
  for (const i of [0, 1] as const) for (const u of ['y', 'x'] as const) {
    const at = (uu: number, vv: number) => (u === 'y' ? E(i, vv, uu) : E(i, uu, vv));
    const c = at(1, 1) - at(0, 1);
    if (!Number.isFinite(c) || Math.abs(Math.abs(c) - 1) > 1e-9) continue;
    let linear = true;
    for (const vv of [-2, 0.5, 3]) {
      const a0 = at(0, vv), a1 = at(1, vv), a2 = at(2, vv);
      if (![a0, a1, a2].every(Number.isFinite) || Math.abs(a1 - a0 - c) > 1e-9 || Math.abs(a2 - a0 - 2 * c) > 1e-9) linear = false;
    }
    if (!linear) continue;
    const j = 1 - i;
    const g = (vv: number) => { const uu = -at(0, vv) / c; return u === 'y' ? E(j, vv, uu) : E(j, uu, vv); };
    const mine = sols.map(s => (u === 'y' ? s[0] : s[1]));
    const missing: string[] = [];
    let prev = g(-40), pv = -40;
    for (let vv = -40 + 0.004; vv <= 40; vv += 0.004) {
      const cur = g(vv);
      if (Number.isFinite(prev) && Number.isFinite(cur) && prev * cur < 0 && Math.abs(prev) > 1e-9 && Math.abs(cur) > 1e-9 && Math.abs(prev) < 50 && Math.abs(cur) < 50) {
        let lo = pv, hi = vv;
        for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (g(lo) * g(mid) <= 0) hi = mid; else lo = mid; }
        const r = (lo + hi) / 2;
        if (Math.abs(g(r)) < 1e-6 && !mine.some(m => Math.abs(m - r) < 1e-4)) missing.push(`${u === 'y' ? 'x' : 'y'}≈${r.toFixed(6)}`);
      }
      prev = cur; pv = vv;
    }
    return missing;
  }
  return [];
}

const sgn = (n: number) => (n < 0 ? `-${-n}` : `${n}`);
const plus = (n: number) => (n < 0 ? `-${-n}` : `+${n}`);
const grid: Array<{ family: string; dom: Dom; list: string[]; mustBuild: boolean }> = [];
{
  const power: string[] = [];
  for (let k = -27; k <= 27; k += 1) power.push(`x^3=y; y=${k}`);
  for (const n of [2, 4, 5]) for (let k = -6; k <= 17; k += 1) power.push(`x^${n}=y; y=${k}`);
  const cubic: string[] = [];
  for (const a of [-3, -1, 2, 3]) for (const b of [-6, 0, 2]) { cubic.push(`y=x^3; y=${a}*x${plus(b)}`); cubic.push(`y=x^3-x; y=${b}`); }
  for (const a of [-3, -2, -1, 1, 2, 3]) cubic.push(`y=x^2; y=${a}*x^3`);
  const root: string[] = [];
  for (let a = -4; a <= 6; a += 2) for (let b = -4; b <= 4; b += 2) { root.push(`sqrt(x)+y=${a}; x-y=${b}`); root.push(`sqrt(x)-y=${a}; x+y=${b}`); root.push(`sqrt(x+2)+y=${a}; x-y=${b}`); }
  const absolute: string[] = [];
  for (let a = -3; a <= 6; a += 1) for (let b = -4; b <= 4; b += 2) { absolute.push(`abs(x)+y=${a}; x-y=${b}`); absolute.push(`abs(x)-y=${a}; x+y=${b}`); absolute.push(`abs(x-1)+y=${a}; x+y=${b}`); }
  const complexList: string[] = [];
  for (let a = -3; a <= 3; a += 1) for (let b = -3; b <= 3; b += 2) { complexList.push(`x+i*y=${a}; x-y=${b}`); complexList.push(`(${sgn(a)}+i)*x+y=2; x-y=${b}`); complexList.push(`x-y=${b}; x*i+y=${a}`); }
  // frazioni algebriche: equazione fratta in una incognita dopo la sostituzione (radici sul polo escluse, soluzioni mancanti cercate a parte)
  const fracOne: string[] = [], fracTwo: string[] = [];
  for (const k of [1, 2, -1]) for (const a of [-1, 1, 2]) for (const c of [-2, 0, 1, 3, 4]) {
    fracOne.push(`${k}/(x${plus(-a)})+y=${c}; y=x`);
    for (const b of [-1, 0, 2]) fracOne.push(`${k}/(x${plus(-a)})+y=${c}; x-y=${b}`);
    fracOne.push(`${k}/(y${plus(-a)})+x=${c}; x=y${plus(a)}`);
  }
  for (const a of [-2, 1, 2]) for (const c of [-2, 1, 3]) for (const b of [-2, 1, 3]) { fracOne.push(`(x+1)/(x${plus(-a)})+y=${c}; x-y=${b}`); fracOne.push(`x/(x${plus(-a)})-y=${c}; x+y=${b}`); }
  for (const a of [-1, 1, 2]) for (const a2 of [-1, 2]) for (const c of [-2, 1, 3]) for (const b of [-1, 1, 3]) fracTwo.push(`1/(x${plus(-a)})+1/(y${plus(-a2)})=${c}; x+y=${b}`);
  grid.push({ family: 'frazioni algebriche', dom: 'real', list: fracOne, mustBuild: true });
  grid.push({ family: 'frazioni algebriche in x e y', dom: 'real', list: fracTwo, mustBuild: false });
  grid.push({ family: 'potenze', dom: 'real', list: power, mustBuild: false });
  grid.push({ family: 'cubiche', dom: 'real', list: cubic, mustBuild: false });
  grid.push({ family: 'radici', dom: 'real', list: root, mustBuild: true });
  grid.push({ family: 'valori assoluti', dom: 'real', list: absolute, mustBuild: false });
  grid.push({ family: 'complessi', dom: 'complex', list: complexList, mustBuild: true });
}
let total = 0, built = 0;
for (const { family, dom, list, mustBuild } of grid) {
  let familyBuilt = 0;
  for (const eq of list) {
    total++;
    let ex: Built;
    try { ex = buildNumericalEquation(eq, dom); } catch { assert(!mustBuild, `${family}: «${eq}» deve costruirsi`); continue; }
    built++; familyBuilt++;
    checkRules(eq, ex);
    if (dom !== 'real') continue;
    // (1) ogni coppia soddisfa le due equazioni scritte
    const texts = eq.split(';').map(t => t.trim());
    const fns = texts.map(t => { const [l, r] = t.split('='); return [compileReal(l), compileReal(r)] as const; });
    const sols: Array<[number, number]> = ex.answers.map(a => { const [xs, ys] = a.split(';'); return [compileReal(xs)(0, 0), compileReal(ys)(0, 0)]; });
    for (const [x, y] of sols) for (const [l, r] of fns) {
      const d = Math.abs(l(x, y) - r(x, y));
      assert(d <= 1e-7 * Math.max(1, Math.abs(x), Math.abs(y)), `${eq}: la coppia (${x}, ${y}) non soddisfa un'equazione (scarto ${d})`);
    }
    // (2) nessuna soluzione reale manca
    const missing = missingSolutions(texts, sols);
    assert.deepEqual(missing, [], `${eq}: soluzioni reali mancanti ${missing.join(', ')}`);
  }
  assert(familyBuilt > 0, `${family}: nessun sistema costruito`);
}
console.log(`Sistemi delegati: ${total} sistemi in griglia (${built} guidati, ${total - built} rifiutati perché non verificabili), coppie verificate nelle due equazioni, nessuna soluzione reale mancante`);
