/* Equazioni singole con coefficienti frazionari: nessuna frazione dentro un'altra frazione.
 *
 * Quando l'equazione ridotta ha coefficienti frazionari il box finale divideva frazioni per frazioni:
 *     x = −(−7/6) / (1/6)      oppure      x = (−1/3 + √(19/9)) / (2·1/2).
 * Come sul quaderno, ora si moltiplicano ENTRAMBI I MEMBRI per il denominatore comune e il resto del percorso usa soli numeri interi.
 * Si verifica, su equazioni di primo, secondo e grado superiore, che:
 *   1) in nessun box e in nessuna pillola resta una frazione annidata (né al numeratore né al denominatore);
 *   2) le soluzioni sono IDENTICHE a quelle del percorso precedente (algoritmo indipendente);
 *   3) i box di preparazione già approvati (somme di frazioni in un solo box) restano al loro posto;
 *   4) la modalità «senza feedback immediato» resta disponibile e regge anche una risposta sbagliata nel box di moltiplicazione;
 *   5) nessuna verifica finale e nessun box senza calcolo.
 * Solo dati sintetici. */
import assert from 'node:assert/strict';
import { buildEquation, numericAnswer } from '../src/lib/equazioni';
import { buildNumericalEquation, toNumericExercise } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { hasNestedFraction, stepHasNestedFraction } from '../src/lib/numericLateClearing';
import { applyFreeAnswer, freeModeSupported, freeResultLatex } from '../src/lib/freeBranch';

const equations = [
  // primo grado
  'x/2+x/3=5', 'x/2+1/3=0', '3*x/4-9=0', '2*x/3=4', '(x+1)/2-(x-1)/3=2', '(2*x-1)/3=x/2+1', 'x/4-(x-2)/6=1',
  '3/4*x-1/2=x/3+1', '(3*x-2)/5-(x+1)/2=0', '1/2*x+1/3*x=5/6', '2/3*x-1/4=1/2', '5*x/6=10/9', 'x/3-x/5=2',
  '(x-3)/4=(2*x+1)/6', '3*(x/2-1)=x/3+4', '1/2*(x-1/3)=1/4', 'x/2=3/4', '2*x/5=6', 'x/6+1/2=x/3', '(x+1)/3+(x-2)/4=1',
  '(x-1)/2+(x+2)/3=(x+3)/4', '5(3X+6)-(6X+3X):(9X-3X)=0', '2(3x-2x)-7+5x:10x*15x-2=0',
  // secondo grado e grado superiore
  'x^2/2+x/3-1=0', 'x^2/4-3*x/2+1=0', '1/2*x^2-2*x+3/2=0', 'x^2/3-x/2=1', 'x^2+x/2-3/2=0', '2*x^2/3-x/3-1=0',
  '(x^2-1)/2=(5*x-5)/4', 'x^2/2=8', 'x^2/3=x/2', 'x/2+x^2/3=5/6', '2*x^2/5-3*x/10+1/20=0', 'x^2-x/2=0', 'x^2/4+x/2+1/4=0',
  'x^4/4-5*x^2/4+1=0', 'x^3/2-x/2=0', 'x^3/3-x^2/2=0', 'x^3/8-1=0', 'x^4/16-1=0', '(x^2*(x^2-1))/3-(x^2+2)/2=(x^2-6)/6',
  // frazione algebrica per un polinomio (17/12/2026): i coefficienti frazionari nascono nel prodotto e dopo di esso non resta alcun conto (x² = −1):
  // si moltiplica subito, dall'equazione scritta, e si lavora con numeri interi — (x+1)/2·(x+1) = x → 2·[…] = 2·x → (x+1)(x+1) = 2x
  '(x+1)/2*(x+1)=x', '(x+1)/3*(x+2)=x', '(x+1)/5*(2*x+3)=x', '(3*x+1)/4*(x+1)=x', '(x+3)/4*(x+1)=x', '(x+3)/5*(x+2)=x',
  '(x+1)/2*(x-3)=x', '(x-1)/3*(x+2)=x', '(2*x-1)/2*x/2=1', '(x+1)/2*(x+1)/3=1', '(2*x-1)/2*(2*x+3)/3=0',
  // radici con frazioni dentro: 2x/3 + 1 sotto radice, x/3 al secondo membro
  'sqrt(2*x/3+1)=x/3', 'sqrt(x/2+1)=x/2', 'sqrt(x/2+1)=x/3+1', 'sqrt(x/2-1)=x/4',
];

/** Equazioni dove la frazione nasce già nei box di preparazione (prodotto di una frazione per un polinomio, radicali con frazioni):
 *  la preparazione a coefficienti frazionari viene SOSTITUITA dal percorso a numeri interi, quindi i suoi box possono diminuire. */
const replacesPreparation = new Set([
  '(x+1)/2*(x+1)=x', '(x+1)/3*(x+2)=x', '(x+1)/5*(2*x+3)=x', '(3*x+1)/4*(x+1)=x', '(x+3)/4*(x+1)=x', '(x+3)/5*(x+2)=x',
  '(x+1)/2*(x-3)=x', '(x-1)/3*(x+2)=x', '(2*x-1)/2*x/2=1', '(x+1)/2*(x+1)/3=1', '(2*x-1)/2*(2*x+3)/3=0',
  'sqrt(2*x/3+1)=x/3', 'sqrt(x/2+1)=x/2', 'sqrt(x/2+1)=x/3+1', 'sqrt(x/2-1)=x/4',
]);

const sameAnswers = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.some(y => {
  const p = x.split(';'), q = y.split(';');
  return p.length === q.length && p.every((v, i) => numericAnswer(v, q[i]) === 'correct');
}));

let changed = 0, kept = 0, freeChecked = 0;
for (const eq of equations) {
  const label = `«${eq}»`;
  const exercise = buildNumericalEquation(eq, 'real');
  const previous = toNumericExercise(buildEquation(eq, 'real'));
  const answers = exercise.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));

  // 1) nessuna frazione annidata, né nei box né nelle pillole
  const offending = exercise.steps.findIndex(stepHasNestedFraction);
  assert.equal(offending, -1, `${label}: frazione annidata nel box ${offending + 1}`);
  const pills = buildEquationPills(exercise, answers).map(pillLatex);
  pills.forEach((p, i) => assert(!hasNestedFraction(p), `${label}: frazione annidata nella pillola ${i + 1}: ${p.slice(0, 120)}`));

  // 2) stesse soluzioni del percorso precedente
  assert(sameAnswers(exercise.answers, previous.answers), `${label}: soluzioni cambiate (${exercise.answers} contro ${previous.answers})`);

  // 3) i box di preparazione già approvati restano; la moltiplicazione per il denominatore comune si aggiunge dove ci sono
  //    denominatori e solo lì (il motore di base, da solo, usa la regola del fattore capovolto nelle equazioni lineari)
  const wasNested = previous.steps.some(stepHasNestedFraction);
  const clearedNow = exercise.steps.some(s => (s.guideBefore || []).some(g => /^Moltiplico entrambi i membri per \d+/.test(g.text)));
  const prepBefore = previous.steps.filter(s => /^Preparazione\s*·/i.test(s.title) && !/Moltiplico per/i.test(s.title)).length;
  const prepNow = exercise.steps.filter(s => /^Preparazione\s*·/i.test(s.title) && !/Moltiplico per/i.test(s.title)).length;
  assert(prepNow >= prepBefore || !clearedNow || replacesPreparation.has(eq), `${label}: box di preparazione spariti (${prepBefore} → ${prepNow})`);
  assert(clearedNow || !wasNested, `${label}: frazione annidata nel percorso di base e nessuna moltiplicazione per il denominatore comune`);
  if (clearedNow) {
    changed++;
    const guides = exercise.steps.flatMap(s => s.guideBefore || []);
    assert(guides.some(g => /^Moltiplico entrambi i membri per \d+/.test(g.text)), `${label}: manca la guida «Moltiplico entrambi i membri per…»`);
    assert(exercise.steps.length <= previous.steps.length + 4, `${label}: percorso troppo più lungo (${previous.steps.length} → ${exercise.steps.length})`);
  } else {
    kept++;
    assert.deepEqual(exercise.steps.map(s => s.title), previous.steps.map(s => s.title), `${label}: nessun denominatore da eliminare, il percorso non va toccato`);
  }

  // 5) nessuna verifica e nessun box «solo da ricopiare»
  assert(!exercise.steps.some(s => /verifica/i.test(s.title)), `${label}: riappare una verifica`);
  assert(!exercise.steps.some(s => s.kind === 'choice'), `${label}: box a scelta multipla`);

  // 4) modalità libera: ancora disponibile; risposta sbagliata nel box di moltiplicazione o nell'ultimo box
  if (freeModeSupported(previous)) {
    assert(freeModeSupported(exercise), `${label}: la modalità libera non è più disponibile`);
    const targets = new Set<number>([exercise.steps.findIndex(s => /Moltiplico per/i.test(s.title)), exercise.steps.length - 1].filter(i => i >= 0));
    for (const wrongAt of [-1, ...targets]) {
      let current = exercise;
      const given: { value: string }[] = [];
      for (let i = 0; i < current.steps.length; i++) {
        assert(i < 40, `${label}: percorso libero troppo lungo`);
        const value = i === wrongAt ? '7' : current.steps[i].expected;
        const out = applyFreeAnswer(current, given, i, value, 'real');
        given.push({ value });
        current = out.exercise;
      }
      assert.equal(given.length, current.steps.length, `${label}: tutte le caselle devono essere svolte (errore al box ${wrongAt + 1})`);
      if (wrongAt === -1) assert.equal(sameAnswers(current.answers, exercise.answers), true, `${label}: senza errori il risultato non deve cambiare`);
      assert.doesNotThrow(() => freeResultLatex(current, given), `${label}: risultato finale non calcolabile (errore al box ${wrongAt + 1})`);
      freeChecked++;
    }
  }
}

// esempi puntuali del percorso didattico
{
  const ex = buildNumericalEquation('(x+1)/2-(x-1)/3=2', 'real');
  assert.equal(ex.steps.length, 5, 'stesso numero di box di prima');
  assert(ex.steps[4].guideBefore?.some(g => g.text === 'Moltiplico entrambi i membri per 6.'), 'il box finale spiega la moltiplicazione per 6');
  assert.equal(ex.steps[4].expected, '7');
  const last = buildEquationPills(ex, ex.steps.map(s => ({ value: s.expected }))).map(pillLatex)[4];
  assert(last.includes('6\\cdot \\left[\\frac{1}{6}x-\\frac{7}{6}\\right]=6\\cdot 0') && last.includes('x-7=0') && last.endsWith('=7') || last.includes('x=7'), `pillola finale inattesa: ${last}`);
}
{
  const ex = buildNumericalEquation('x/2+1/3=0', 'real');
  assert.deepEqual(ex.steps.map(s => s.expected), ['3', '2', '-2/3'], 'prima 6:2=3 e 6:3=2, poi si isola la x');
}
{
  const ex = buildNumericalEquation('x^2/2+x/3-1=0', 'real');
  assert.deepEqual(ex.steps.slice(0, 3).map(s => s.expected), ['3', '2', '76'], 'si moltiplica per 6 e il delta è 2² − 4·3·(−6) = 76');
  assert.equal(ex.steps[2].operationLatex, '\\left(2\\right)^{2}-4\\cdot\\left(3\\right)\\cdot\\left(-6\\right)', 'il delta lavora con numeri interi: a=3, b=2, c=−6');
}
{
  const ex = buildNumericalEquation('x^3/2-x/2=0', 'real');
  assert(ex.answers.length === 3 && ['0', '1', '-1'].every(r => ex.answers.some(a => numericAnswer(a, r) === 'correct')), 'radici 0, 1, −1');
}
// un'equazione senza frazioni non cambia
assert.deepEqual(buildNumericalEquation('2*x+3=11', 'real').steps.map(s => s.title), toNumericExercise(buildEquation('2*x+3=11', 'real')).steps.map(s => s.title));

console.log(`PASS frazioni annidate: ${equations.length} equazioni (${changed} con la moltiplicazione per il denominatore comune, ${kept} senza denominatori da eliminare), ${freeChecked} percorsi in modalità libera, soluzioni identiche, nessuna verifica.`);
