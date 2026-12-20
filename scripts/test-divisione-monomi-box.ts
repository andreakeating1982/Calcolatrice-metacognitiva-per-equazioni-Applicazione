/* Verifica divisioni con «:» / «÷» tra monomi e catene moltiplicazione/divisione:
 * - la pillola blu non trascrive mai «5x : 10x» in forma fratta (es. 5(x/10)x)
 * - l'utente svolge l'intera divisione (e l'eventuale catena) in un unico box
 *   con l'istruzione esplicita di invertire il divisore, semplificare e moltiplicare
 * - le C.E. del divisore letterale restano conservate
 * - tutte le forme equivalenti di risposta dello studente sono accettate. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeKeyboardNotation, toDisplayNotation } from '../src/lib/keyboardNotation';
import { equationToLatex } from '../src/lib/equationNotationLatex';
import { normalizePhotoTranscription, photoSystemRules } from '../src/lib/photoTranscription';
import { handwritingPrompt } from '../src/lib/handwritingPrompt';
import { spokenEquation } from '../src/lib/spokenEquation';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { buildPreBoxHighlightPills, PRE_BOX_HIGHLIGHT_COLOR } from '../src/lib/equationPreBoxPill';
import { monomialAnswer } from '../src/lib/monomialAnswer';

// 1. Caso esatto della foto allegata dall'utente: 2(3x - 2x) - 7 + 5x : 10x * 15x - 2 = 0
{
  const ex = buildNumericalEquation(normalizeKeyboardNotation('2(3x - 2x) - 7 + 5x : 10x * 15x - 2 = 0'));
  assert.deepEqual(ex.answers, ['18/19']);
  const ans = ex.steps.map(s => ({ value: s.expected }));
  const pre = buildPreBoxHighlightPills(ex, ans);
  const blue = buildEquationPills(ex, ans).map(pillLatex);

  // BOX 1: 2(3x-2x) -> 2x. La pillola blu NON deve trasformare 5x : 10x in frazione!
  assert.equal(ex.steps[0].expected, '2x');
  assert.equal(blue[0], '2x-7+5x÷10x\\cdot 15x-2=0');
  assert(!blue[0].includes('\\frac'), `La pillola blu del BOX 1 non deve trasformare 5x:10x in frazione: ${blue[0]}`);

  // BOX 2: unica divisione/prodotto 5x÷10x·15x -> (15/2)x con istruzione d'inversione
  assert.equal(ex.steps[1].operationLatex, '5x÷10x\\cdot 15x');
  assert.equal(ex.steps[1].expected, '(15/2)x');
  assert.match(ex.steps[1].prompt, /invertendo/i);
  assert.match(ex.steps[1].prompt, /semplifico e moltiplico/i);
  assert.equal(pre[1].highlighted, `2x-7+{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}5x÷10x\\cdot 15x}-2=0`);
  assert(blue[1].includes('\\text{C.E.: }\\left(10x\\right)\\ne0'), `Deve mantenere C.E. 10x != 0: ${blue[1]}`);
  assert(blue[1].includes('2x-7+\\frac{15}{2}x-2=0'), `Dopo il BOX 2 deve comparire 15/2 x: ${blue[1]}`);

  // Accettazione risposte equivalenti dello studente
  for (const ok of ['15/2x', '15/2 x', '(15/2)x', '7,5x', '15x/2']) {
    assert.equal(monomialAnswer(ok, ex.steps[1].expected), 'correct', `Deve accettare ${ok}`);
  }
}

// 2. Divisione semplice 5x : 10x senza fattori successivi
{
  const ex = buildNumericalEquation(normalizeKeyboardNotation('2(3x - 2x) - 7 + 5x : 10x - 2 = 0'));
  assert.deepEqual(ex.answers, ['17/4']);
  const ans = ex.steps.map(s => ({ value: s.expected }));
  const pre = buildPreBoxHighlightPills(ex, ans);
  const blue = buildEquationPills(ex, ans).map(pillLatex);

  assert.equal(blue[0], '2x-7+5x÷10x-2=0');
  assert(!blue[0].includes('\\frac'), '5x:10x deve restare con ÷ nella pillola blu del BOX 1');
  assert.equal(ex.steps[1].operationLatex, '5x÷10x');
  assert.equal(ex.steps[1].expected, '(1/2)');
  assert.match(ex.steps[1].prompt, /invertendo/i);
  assert.match(ex.steps[1].prompt, /semplifico e moltiplico/i);
  assert.equal(pre[1].highlighted, `2x-7+{\\color{${PRE_BOX_HIGHLIGHT_COLOR}}5x÷10x}-2=0`);
  assert(blue[1].includes('\\text{C.E.: }\\left(10x\\right)\\ne0'));
  assert(blue[1].includes('2x-7+\\frac{1}{2}-2=0'));
  for (const ok of ['1/2', '0,5', '0.5']) {
    assert.equal(monomialAnswer(ok, ex.steps[1].expected), 'correct', `Deve accettare ${ok}`);
  }
}

// 3. Divisioni con frazioni nei coefficienti, divisori numerici e polinomio:monomio
{
  const exFrac = buildNumericalEquation(normalizeKeyboardNotation('(5/3)x : (10/9)x + x = 2'));
  assert.deepEqual(exFrac.answers, ['1/2']);
  assert.equal(exFrac.steps[0].expected, '(3/2)');
  assert.match(exFrac.steps[0].prompt, /invertendo/i);

  const exDivFrac = buildNumericalEquation(normalizeKeyboardNotation('5x : (2/3) = 15'));
  assert.deepEqual(exDivFrac.answers, ['2']);
  assert.equal(exDivFrac.steps[0].expected, '(15/2)x');
  assert.match(exDivFrac.steps[0].prompt, /invertendo/i);

  const exPoly = buildNumericalEquation(normalizeKeyboardNotation('(6x^2 + 3x) : (3x) = 5'));
  assert.deepEqual(exPoly.answers, ['2']);
  assert.equal(exPoly.steps[0].expected, '2x+1');
  assert.match(exPoly.steps[0].prompt, /invertendo/i);
}

// 4. Le frazioni scritte con «/» davanti a x (es. 1/2x) restano invariate come (1/2)x
{
  const exHalf = buildNumericalEquation('1/2x + 3 = 5');
  assert.deepEqual(exHalf.answers, ['4']);
}

// 5. Trascrizione della seconda pagina (dettatura, foto, grafia, tastiera):
//    la divisione con «:» / «÷» / «diviso» non deve MAI diventare una frazione impilata (\frac)
{
  const aiSource = readFileSync(new URL('../src/lib/equationAI.server.ts', import.meta.url), 'utf8');
  assert.match(aiSource, /: per la divisione/i, 'transcriptionRules deve prescrivere : per la divisione');
  assert.match(aiSource, /NON trasformare MAI una divisione/i, 'transcriptionRules deve vietare di convertire la divisione in /');
  assert.match(photoSystemRules, /5x:10x/i, 'photoSystemRules deve preservare 5x:10x anche quando nella foto c’è : o ÷');
  assert.match(handwritingPrompt('equazione'), /NON trasformare MAI una divisione/i, 'handwritingPrompt deve vietare / per le divisioni');

  assert.equal(spokenEquation('cinque x diviso dieci x più due uguale tre'), '5x:10x+2=3');
  assert.equal(spokenEquation('cinque x fratto dieci x più due uguale tre'), '5x/10x+2=3');

  const rawPhoto = normalizePhotoTranscription('2(3x - 2x) - 7 + 5x : 10x * 15x - 2 = 0');
  assert.equal(rawPhoto, '2(3x-2x)-7+5x:10x*15x-2=0');
  assert.equal(toDisplayNotation(rawPhoto), '2(3x-2x)-7+5x÷10x·15x-2=0');

  const page2Latex = equationToLatex(rawPhoto);
  assert(!page2Latex.includes('\\frac'), `La seconda pagina non deve impilare 5x : 10x: ${page2Latex}`);
  assert(page2Latex.includes('5x÷10x'), `La seconda pagina deve mostrare 5x÷10x: ${page2Latex}`);

  const page2FromDisplay = equationToLatex(toDisplayNotation(rawPhoto));
  assert(!page2FromDisplay.includes('\\frac'), `La seconda pagina (display) non deve impilare 5x ÷ 10x: ${page2FromDisplay}`);
  assert(page2FromDisplay.includes('5x÷10x'), `La seconda pagina (display) deve mostrare 5x÷10x: ${page2FromDisplay}`);

  // Una vera frazione con «/» resta impilata, mentre «:» resta divisione
  const mixedLatex = equationToLatex('(5/3)x : (10/9)x + x = 2');
  assert(mixedLatex.includes('(\\frac{5}{3})x÷(\\frac{10}{9})x'), `Frazioni impilate + divisione in riga: ${mixedLatex}`);
}

console.log('OK: divisioni con «:» / «÷» preservate sulla seconda pagina, nelle pillole blu e svolte in un unico box con inversione, semplificazione e moltiplicazione.');
