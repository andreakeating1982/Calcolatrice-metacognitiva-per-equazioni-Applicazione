/* Collaudo della modalità «senza feedback immediato»: simula uno studente che sbaglia un box
 * e verifica che i box successivi siano ricalcolati dal suo risultato. */
import assert from 'node:assert/strict';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { buildPreBoxHighlightPills } from '../src/lib/equationPreBoxPill';
import { applyFreeAnswer, freeModeSupported, freeResultLatex, latexStateToPlain, replaceUniqueToken, stepVerdict } from '../src/lib/freeBranch';
import type { SolutionDomain } from '../src/lib/equazioni';

type Scenario = { eq: string; domain?: SolutionDomain; wrong: Record<number, string>; final?: string; boxesAfter?: number; note?: RegExp; verbose?: boolean };

const scenarios: Scenario[] = [
  { eq: '3*x-5=2*x+4', wrong: {}, final: 'x=9' },
  { eq: '3*x-5=2*x+4', wrong: { 0: '2' }, final: 'x=\\frac{9}{2}' },
  { eq: '3*x-5=2*x+4', wrong: { 1: '10' }, final: 'x=10' },
  { eq: '2*x+1=5', wrong: { 0: '6' }, final: 'x=3' },
  { eq: '2*x^2+3*x-2=0', wrong: {}, final: 'x_{1}=\\frac{1}{2}\\qquad x_{2}=-2' },
  // il delta sbagliato usa un'equazione di appoggio con termine noto −27/8: non deve comparire alcuna moltiplicazione per 8 (restano 3 box)
  { eq: '2*x^2+3*x-2=0', wrong: { 0: '36' }, final: 'x_{1}=\\frac{3}{4}\\qquad x_{2}=-\\frac{9}{4}', boxesAfter: 3 },
  { eq: '2*x^2+3*x-2=0', wrong: { 0: '36', 1: '1' }, final: 'x_{1}=1\\qquad x_{2}=-\\frac{9}{4}', boxesAfter: 3 },
  { eq: '2*x^2+3*x-2=0', wrong: { 0: '-4' }, note: /nessuna soluzione reale/i, final: '' },
  { eq: '2*x^2+3*x-2=0', domain: 'complex', wrong: { 0: '-4' } },
  { eq: '2*x^2+3*x-2=0', wrong: { 0: '26' } },
  { eq: 'x^2-5*x+6=0', wrong: { 0: '4' } },
  { eq: 'x^2-9=0', wrong: { 0: '4' }, final: 'x_{1}=4\\qquad x_{2}=-3' },
  { eq: '2*x^2=8', wrong: { 0: '9' }, final: 'x_{1}=3\\qquad x_{2}=-3' },
  { eq: '2*(x-3)+5=x+4', wrong: { 0: '2x-5' } },
  { eq: '3*(x+2)=2*(x-1)+7', wrong: { 0: '3x+5' } },
  { eq: '(x+1)^2=9', wrong: { 2: '-7' } },
  { eq: '(x-1)*(x+2)=0', wrong: { 1: 'x^2+x-3' } },
  { eq: 'x/2+1/3=5/6', wrong: { 0: '-1/3' } },
  { eq: '(x+1)/2-(x-1)/3=1', wrong: { 3: '-1/3' } },
  { eq: 'x*(x-3)=10', wrong: { 1: '50' } },
];

let failures = 0;
for (const sc of scenarios) {
  const domain: SolutionDomain = sc.domain ?? 'real';
  const label = `${sc.eq} [${domain}] sbagli=${JSON.stringify(sc.wrong)}`;
  try {
    let exercise = buildNumericalEquation(sc.eq, domain);
    assert(freeModeSupported(exercise), 'modalità libera non supportata');
    const initial = exercise.steps.length;
    const answers: { value: string }[] = [];
    const log: string[] = [];
    const modes: string[] = [];
    for (let i = 0; i < exercise.steps.length; i++) {
      assert(i < 40, 'percorso troppo lungo');
      const step = exercise.steps[i];
      const value = sc.wrong[i] ?? step.expected;
      const out = applyFreeAnswer(exercise, answers, i, value, domain);
      modes.push(out.mode);
      answers.push({ value });
      exercise = out.exercise;
      log.push(`#${i + 1} ${step.title.replace(/\s+/g, ' ').slice(0, 34)} → ${value} (${out.mode}; box ora ${exercise.steps.length})`);
    }
    assert.equal(answers.length, exercise.steps.length, 'tutte le caselle devono essere svolte');
    const pills = buildEquationPills(exercise, answers).map(pillLatex);
    const pre = buildPreBoxHighlightPills(exercise, answers);
    assert.equal(pills.length, exercise.steps.length);
    const final = freeResultLatex(exercise, answers);
    if (sc.final !== undefined) assert.equal(final, sc.final, `risultato finale: ${final}`);
    if (sc.note) assert(sc.note.test(exercise.note || ''), `nota attesa: ${exercise.note}`);
    if (sc.boxesAfter !== undefined) assert.equal(exercise.steps.length, sc.boxesAfter, `box dopo l'errore: ${exercise.steps.map(s => s.title).join(' | ')}`);
    for (const [k] of Object.entries(sc.wrong)) {
      assert.notEqual(modes[Number(k)], 'fallback', `fallback inatteso al box ${Number(k) + 1}`);
    }
    // i valori scritti dall'utente devono restare nelle caselle già svolte
    for (const [k, v] of Object.entries(sc.wrong)) assert.equal(exercise.steps[Number(k)].expected, v);
    console.log(`PASS ${label} | box ${initial}→${exercise.steps.length} | finale: ${final || exercise.note || '(nessuno)'}`);
    if (process.env.VERBOSE) {
      log.forEach(l => console.log('    ' + l));
      pre.forEach((p, i) => console.log(`    PRE${i + 1}: ${(p?.plain || '').replace(/\s+/g, ' ').slice(0, 100)}`));
      pills.forEach((p, i) => console.log(`    POST${i + 1}: ${p.slice(0, 100)}`));
    }
  } catch (e) {
    failures++;
    console.log(`FAIL ${label}\n     ${(e as Error).message.split('\n').slice(0, 4).join('\n     ')}`);
  }
}

// unità: sostituzione del gettone e conversione degli stati
assert.equal(replaceUniqueToken('x^{2}+2x-8=0', '-8', '7'), 'x^{2}+2x+7=0');
assert.equal(replaceUniqueToken('x^{2}+2x-8=0', '-8', '-3'), 'x^{2}+2x-3=0');
assert.equal(replaceUniqueToken('x+1=0', '1', '-3'), 'x-3=0');
assert.equal(replaceUniqueToken('(1)x+(-5)=4', '1', '2'), '(2)x+(-5)=4');
assert.equal(replaceUniqueToken('x^{2}+2x+1=9', '2', '5'), null, 'esponente e coefficiente: ambiguo');
assert.equal(replaceUniqueToken('x+1=1', '1', '2'), null, 'doppia occorrenza: ambiguo');
assert.equal(latexStateToPlain('\\dfrac{1}{2}x-\\frac{1}{3}=0'), '((1)/(2))x-((1)/(3))=0');
assert.equal(latexStateToPlain('x^{2}+2x-(x+2)=0'), 'x^2+2x-(x+2)=0');
assert.equal(stepVerdict(buildNumericalEquation('2*x+1=5', 'real').steps[0], '4'), 'correct');
console.log(failures ? `\n${failures} SCENARI FALLITI` : '\nTUTTI GLI SCENARI SUPERATI');
process.exit(failures ? 1 : 0);
