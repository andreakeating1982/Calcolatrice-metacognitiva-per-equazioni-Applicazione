/* PDF di un esercizio SENZA box (per esempio «nessuna soluzione reale»).
 *
 * Il quaderno contiene soltanto le pillole già confermate: senza box non ci sarebbe alcun passaggio e lo studente non potrebbe
 * ricopiare perché non ci sono soluzioni. In quel solo caso il PDF riporta le FORMULE della conclusione (mai i testi),
 * nello stesso ordine della pagina, senza ripetere ciò che è già scritto sopra. Gli esercizi con box non cambiano.
 * Dati sintetici: nessun servizio, nessun database. */
import assert from 'node:assert/strict';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';
import { MAX_RECOMMENDED_BOXES } from '../src/lib/numericExercise';

type Dom = 'real' | 'complex';
const student = { nome: 'Test', cognome: 'Fittizio', data: '17/12/2026', classe: '3A' };

/** Righe del PDF: formula TeX di ogni .pdf-riga, con l'indicazione se è una riga di conclusione o una pillola. */
function pdfRows(eq: string, dom: Dom = 'real') {
  const exercise = buildNumericalEquation(eq, dom);
  const answers = exercise.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
  const html = buildEquationPdfHtml({ student, exercise, answers }, 'http://localhost/');
  const rows = [...html.matchAll(/<div class="pdf-riga([^"]*)"([^>]*)>([\s\S]*?)<\/div>(?=<div class="pdf-(?:riga|risultato|condizioni)|<section|<\/body>)/g)];
  const tex = (inner: string) => [...inner.matchAll(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/g)].map(m => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  const items = rows.map(m => ({ first: /pdf-prima-riga/.test(m[1]), conclusion: /data-pdf-conclusione/.test(m[2]), box: /data-pdf-box/.test(m[2]), tex: tex(m[3]).join('') }));
  return { exercise, html, items };
}
const compact = (t: string) => t.replace(/\s+/g, '');

// 1) Sistema senza soluzioni reali: equazione iniziale + tre formule di conclusione + risultato.
{
  const { exercise, html, items } = pdfRows('y=x^2; y=-1');
  assert.equal(exercise.steps.length, 0, 'nessun box');
  assert.deepEqual(items.map(i => i.conclusion), [false, true, true, true], 'una riga iniziale e tre di conclusione');
  assert.deepEqual(items.slice(1).map(i => compact(i.tex)), ['y=-1', '-1=x^{2}', 'x^{2}=-1<0'], 'derivazione completa da ricopiare');
  assert(/RISULTATO FINALE/.test(html) && /Nessuna soluzione reale/.test(html), 'resta il risultato finale');
  assert(!/pdf-guida|Dalla seconda equazione|Scrivo l’equazione/.test(html), 'nel PDF compaiono solo formule, non i testi delle guide');
}

// 2) Senza box ma con l'equazione già scritta nella conclusione: nessuna riga doppia.
{
  const { items } = pdfRows('x^2=-4');
  assert.deepEqual(items.map(i => i.conclusion), [false, true], 'x² = −4 non si ripete');
  assert.equal(compact(items[1].tex), 'x^{2}=-4<0');
}
{
  const { items } = pdfRows('x^2=-4; y=x');
  assert.deepEqual(items.slice(1).map(i => compact(i.tex)), ['y=x', 'x^{2}=-4', 'x^{2}=-4<0'], 'le formule del sistema già mostrato non si ripetono, quelle nuove sì');
}

// 3) Con almeno un box il PDF NON cambia: solo equazione iniziale e pillole, nessuna riga di conclusione.
for (const [eq, dom] of [['x^2-5*x+6=0', 'real'], ['2*x+5*y=1; 3*x+2*y=7', 'real'], ['y=x^2; y=-1', 'complex'], ['2*x+y+z=7; x+3*y+2*z=13; 3*x+2*y+z=10', 'real']] as Array<[string, Dom]>) {
  const { exercise, items } = pdfRows(eq, dom);
  assert(exercise.steps.length > 0 && exercise.steps.length <= MAX_RECOMMENDED_BOXES + 2, `${eq}: ha dei box`);
  assert(!items.some(i => i.conclusion), `${eq}: nessuna riga di conclusione quando ci sono box`);
  assert.equal(items.filter(i => i.box).length, exercise.steps.length, `${eq}: una riga per ogni pillola`);
  assert.equal(items.length, exercise.steps.length + 1, `${eq}: equazione iniziale e pillole, nient'altro`);
}

// 4) Le righe lunghe vanno a capo SOLO sul telefono: nel PDF A4 tornano righe intere, con le quadre normali.
{
  const tex = (html: string) => [...html.matchAll(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/g)].map(m => compact(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')));
  for (const eq of ['2*x+5*y=1; 3*x+2*y=7', '2*x+y+z=7; x+3*y+2*z=13; 3*x+2*y+z=10', 'x/2+y/3=2; x-y=1']) {
    const exercise = buildNumericalEquation(eq, 'real');
    const answers = exercise.steps.map(s => ({ value: s.expected, attempts: 1, revealed: false }));
    const phone = buildEquationPills(exercise, answers).flatMap(p => [pillLatex(p), ...(p.displayLines || [])]);
    assert(phone.some(l => /\\begin\{alignedat\}\{1\}/.test(l)), `${eq}: sul telefono almeno una riga lunga va a capo`);
    const html = buildEquationPdfHtml({ student, exercise, answers }, 'http://localhost/');
    assert(!/alignedat/.test(html) && !tex(html).some(t => /Bigl|Bigr/.test(t)), `${eq}: nel PDF nessun a capo forzato`);
  }
  const html = buildEquationPdfHtml({ student, exercise: buildNumericalEquation('2*x+5*y=1; 3*x+2*y=7', 'real'), answers: buildNumericalEquation('2*x+5*y=1; 3*x+2*y=7', 'real').steps.map(s => ({ value: s.expected, attempts: 1, revealed: false })) }, 'http://localhost/');
  const all = tex(html).join('¦');
  assert(all.includes('2\\cdot\\left[2x+5\\cdot(\\frac{7-3x}{2})\\right]=2\\cdot1'), 'PDF: la riga «entrambi i membri per 2» è intera, con le quadre');
  assert(all.includes('(2\\cdot2)x+5\\cdot(7-3x)=2'), 'PDF: la riga con i denominatori semplificati è intera');
}

console.log('PASS PDF: senza box la conclusione riporta le sole formule; con i box il PDF resta identico; le righe a capo del telefono nel PDF tornano intere.');
