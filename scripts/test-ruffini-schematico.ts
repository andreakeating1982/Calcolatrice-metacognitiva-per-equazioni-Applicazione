/** Verifica portabile dello schema grafico progressivo della regola di Ruffini:
 * 1) Polinomi di grado 3–5 (reali e complessi, termini mancanti, radici frazionarie,
 *    moltiplicazioni non banali divise in prodotto + somma in colonna, turni multipli).
 * 2) Anti-spoiler rigoroso: prima della conferma del box il risultato atteso e le
 *    colonne future non compaiono mai nello schema SVG attivo; productsAfter/bottomAfter
 *    esistono soltanto sull'ultimo box del turno.
 * 3) Struttura grafica fedele allo schema scolastico (due linee verticali, una linea
 *    orizzontale, etichette «radice» e «termine noto!» nel primo box, freccia di
 *    abbassamento, freccia ricurva con «×», segnaposto «?»).
 * 4) PDF: include lo schema di Ruffini completato solo per i turni confermati, senza
 *    mai includere il colore rosso #C81E1E dei box attivi. */
import assert from 'node:assert/strict';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { renderRuffiniSvgHtml, ruffiniAriaLabel, ruffiniCaptions } from '../src/lib/ruffiniSchema';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';

const student = { nome: 'Test', cognome: 'Ruffini', data: '30/11/2026', classe: '3A' };

const cases: { eq: string; domain: 'real' | 'complex'; expectRounds: number; expectProductSplit?: boolean }[] = [
  // Equazione esatta dell'immagine allegata dall'utente: 3x^3 + 7x^2 - 2x - 8 = 0 (radice +1)
  { eq: '3x^3+7x^2-2x-8=0', domain: 'real', expectRounds: 1 },
  // Radice +2 -> moltiplicazione non banale (2)*(-2) separata in prodotto + somma
  { eq: 'x^3-4x^2-4x+16=0', domain: 'real', expectRounds: 1, expectProductSplit: true },
  // Grado 4 con due turni di Ruffini e colonna banale saltata
  { eq: 'x^4-x^3-7x^2+x+6=0', domain: 'real', expectRounds: 2 },
  // Radice frazionaria (-1/2) o (3/2)
  { eq: '2x^3-3x^2-8x-3=0', domain: 'real', expectRounds: 1 },
  // Complessi con fattore quadratico a Δ < 0 e moltiplicazione (3)*(-2) separata
  { eq: 'x^3-5x^2+11x-15=0', domain: 'complex', expectRounds: 1, expectProductSplit: true },
  // Termine mancante x^2 -> coefficiente 0 esplicito nello schema
  { eq: 'x^3-2x-4=0', domain: 'complex', expectRounds: 1, expectProductSplit: true },
];

for (const c of cases) {
  const ex = buildNumericalEquation(c.eq, c.domain);
  const ruffiniSteps = ex.steps.filter(s => s.ruffini);
  assert(ruffiniSteps.length >= 1, `${c.eq} [${c.domain}]: attesi box con schema Ruffini`);

  const rounds = new Map<string, typeof ruffiniSteps>();
  for (const s of ruffiniSteps) {
    const key = s.ruffini!.roundKey;
    if (!rounds.has(key)) rounds.set(key, []);
    rounds.get(key)!.push(s);
  }
  assert.equal(rounds.size, c.expectRounds, `${c.eq}: attesi ${c.expectRounds} turni di Ruffini, trovati ${rounds.size}`);

  if (c.expectProductSplit) {
    assert(ruffiniSteps.some(s => s.ruffini!.phase === 'product'), `${c.eq}: atteso almeno un box in fase 'product'`);
    assert(ruffiniSteps.some(s => s.ruffini!.phase === 'sum'), `${c.eq}: atteso almeno un box in fase 'sum'`);
  }

  for (const [key, list] of rounds) {
    list.forEach((step, idx) => {
      const rf = step.ruffini!;
      assert.equal(rf.isFirstInRound, idx === 0, `${c.eq} ${key}: isFirstInRound errato su idx ${idx}`);
      assert.equal(rf.isLastInRound, idx === list.length - 1, `${c.eq} ${key}: isLastInRound errato su idx ${idx}`);

      // Anti-spoiler: cella target e colonne future devono essere null prima della conferma
      assert.equal(rf.bottomBefore[rf.col], null, `${c.eq}: bottomBefore[col] non deve anticipare il risultato`);
      if (rf.phase === 'product' || rf.phase === 'combined') {
        assert.equal(rf.productsBefore[rf.col], null, `${c.eq}: productsBefore[col] non deve anticipare il prodotto`);
      } else {
        assert(rf.productsBefore[rf.col] !== null, `${c.eq}: in fase 'sum' il prodotto della colonna deve essere già visibile`);
      }
      for (let future = rf.col + 1; future < rf.coeffs.length; future++) {
        assert.equal(rf.productsBefore[future], null, `${c.eq}: colonna futura ${future} anticipata in productsBefore`);
        assert.equal(rf.bottomBefore[future], null, `${c.eq}: colonna futura ${future} anticipata in bottomBefore`);
      }

      if (!rf.isLastInRound) {
        assert.equal(rf.productsAfter, undefined, `${c.eq}: productsAfter non deve stare sui box intermedi`);
        assert.equal(rf.bottomAfter, undefined, `${c.eq}: bottomAfter non deve stare sui box intermedi`);
      } else {
        assert(rf.productsAfter && rf.bottomAfter, `${c.eq}: productsAfter/bottomAfter mancanti sul box finale del turno`);
        assert.equal(rf.bottomAfter[rf.bottomAfter.length - 1], '0', `${c.eq}: il resto finale dello schema deve essere 0`);
      }

      // Verifica SVG attivo
      const activeSvg = renderRuffiniSvgHtml(rf, 'active');
      assert(activeSvg.startsWith('<svg ') && activeSvg.endsWith('</svg>'), `${c.eq}: SVG attivo malformato`);
      assert((activeSvg.match(/class="ruffini-grid-line"/g) || []).length === 3, `${c.eq}: servono 2 linee verticali + 1 orizzontale`);
      assert(activeSvg.includes('>?<'), `${c.eq}: manca il segnaposto "?" nello schema attivo`);
      assert(activeSvg.includes('#C81E1E'), `${c.eq}: mancano le frecce/evidenziazioni rosse nello schema attivo`);
      if (rf.isFirstInRound) {
        assert(activeSvg.includes('>radice<'), `${c.eq}: manca l'etichetta "radice" sul primo box del turno`);
        assert(activeSvg.includes('>termine noto!<'), `${c.eq}: manca l'etichetta "termine noto!" sul primo box del turno`);
      }
      if (rf.phase === 'product' || rf.phase === 'combined') {
        assert(activeSvg.includes('>×<'), `${c.eq}: manca il simbolo "×" sulla freccia ricurva`);
      }
      assert(ruffiniCaptions(rf).length >= 1, `${c.eq}: didascalia Ruffini vuota`);
      assert(ruffiniAriaLabel(rf, 'active').includes('Schema della regola di Ruffini'), `${c.eq}: aria-label mancante`);

      // Verifica SVG completato (pillola blu) e PDF
      if (rf.isLastInRound) {
        const doneSvg = renderRuffiniSvgHtml(rf, 'completed');
        assert(!doneSvg.includes('>?<'), `${c.eq}: lo schema completato non deve contenere "?"`);
        assert(!doneSvg.includes('#C81E1E'), `${c.eq}: lo schema nella pillola blu non deve contenere rosso`);
        const pdfSvg = renderRuffiniSvgHtml(rf, 'pdf');
        assert(!pdfSvg.includes('#C81E1E'), `${c.eq}: lo schema PDF non deve contenere rosso #C81E1E`);
        assert(pdfSvg.includes('class="ruffini-rem-box"'), `${c.eq}: riquadro del resto 0 assente nel PDF`);
      }
    });
  }

  // Verifica PDF parziale vs completo
  const fullAnswers = ex.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const fullPdf = buildEquationPdfHtml({ student, exercise: ex, answers: fullAnswers }, 'https://example.test/');
  const pdfRuffiniCount = (fullPdf.match(/data-pdf-ruffini="true"/g) || []).length;
  assert.equal(pdfRuffiniCount, c.expectRounds, `${c.eq}: attesi ${c.expectRounds} schemi Ruffini nel PDF completo, trovati ${pdfRuffiniCount}`);
  assert(!/C81E1E/i.test(fullPdf), `${c.eq}: il PDF non deve contenere il colore rosso #C81E1E`);

  // PDF fermato prima del completamento del primo turno: 0 schemi Ruffini nel PDF parziale
  const firstLastIdx = ex.steps.findIndex(s => s.ruffini?.isLastInRound);
  const partialPdf = buildEquationPdfHtml(
    { student, exercise: ex, answers: fullAnswers.slice(0, firstLastIdx) },
    'https://example.test/',
  );
  assert(!partialPdf.includes('data-pdf-ruffini="true"'), `${c.eq}: il PDF parziale non deve anticipare lo schema Ruffini completo`);
}

// Verifica puntuale dei coefficienti sull'equazione dell'immagine (3x^3 + 7x^2 - 2x - 8 = 0)
{
  const imgEx = buildNumericalEquation('3x^3+7x^2-2x-8=0', 'real');
  const rfSteps = imgEx.steps.filter(s => s.ruffini);
  assert.equal(rfSteps.length, 2);
  assert.deepEqual(rfSteps[0].ruffini!.coeffs, ['+3', '+7', '-2', '-8']);
  assert.equal(rfSteps[0].ruffini!.root, '+1');
  assert.deepEqual(rfSteps[0].ruffini!.bottomBefore, ['+3', null, null, null]);
  assert.deepEqual(rfSteps[1].ruffini!.productsBefore, [null, '+3', null, null]);
  assert.deepEqual(rfSteps[1].ruffini!.bottomBefore, ['+3', '+10', null, null]);
  assert.deepEqual(rfSteps[1].ruffini!.productsAfter, [null, '+3', '+10', '+8']);
  assert.deepEqual(rfSteps[1].ruffini!.bottomAfter, ['+3', '+10', '+8', '0']);
}

// Verifica puntuale del termine mancante x^2 in x^3 - 2x - 4 = 0
{
  const missEx = buildNumericalEquation('x^3-2x-4=0', 'complex');
  const rfSteps = missEx.steps.filter(s => s.ruffini);
  assert.deepEqual(rfSteps[0].ruffini!.coeffs, ['+1', '0', '-2', '-4']);
  assert.equal(rfSteps[0].ruffini!.root, '+2');
}

console.log(`PASS ruffini-schematico: ${cases.length} equazioni polinomiali (reali e complesse), schemi attivi, pillole blu e PDF verificati senza anticipazioni.`);
