/* PDF sullo svolgimento effettivo: nessun dato reale e nessuna chiamata IA. */
import assert from 'node:assert/strict';
import { buildEquation } from '../src/lib/equazioni';
import { buildEquationPdfHtml, type PdfAnswer, type PdfStudent } from '../src/lib/equationPdf';

const student: PdfStudent = { nome: 'Test', cognome: 'Rossi', classe: '3A', data: '14/11/2026' };
const completeAnswers = (steps: ReturnType<typeof buildEquation>['steps']): PdfAnswer[] =>
  steps.map((step, i) => ({ value: step.expected, attempts: i === 1 ? 2 : 1, revealed: i === 0 }));
const htmlFor = (input: string) => {
  const exercise = buildEquation(input);
  const answers = completeAnswers(exercise.steps);
  return { exercise, answers, html: buildEquationPdfHtml({ student, exercise, answers }, 'https://example.test/') };
};

const linear = htmlFor('2*x+3=7');
// 18/12/2026: i tentativi non servono più: l'intestazione del PDF NON conta le risposte al primo colpo (neppure con un errore e una soluzione consultata).
assert(!/primo colpo/i.test(linear.html) && !linear.html.includes('pdf-primo-colpo') && !/>\d+ su \d+</.test(linear.html), 'Il PDF non deve più contare i tentativi');
const freeHtml = buildEquationPdfHtml({ student, exercise: { ...linear.exercise, allowWrongAnswers: true }, answers: linear.answers }, 'https://example.test/');
assert(freeHtml.includes('Modalità senza feedback immediato · Box svolti: <strong>5</strong>') && freeHtml.includes('class="pdf-modalita"'), 'La modalità libera resta indicata nell\'intestazione');
assert(linear.html.indexOf('Rossi Test') < linear.html.indexOf('Classe 3A'));
assert(linear.html.indexOf('Classe 3A') < linear.html.indexOf('14/11/2026'));
assert(linear.html.includes('RISULTATO FINALE'));
assert(!linear.html.includes('pdf-verifica-titolo')&&!linear.html.includes('7=7</annotation>'),'Nel PDF non ci sono verifiche finali');
assert(!linear.html.includes('BOX 1') && !linear.html.includes('RISPOSTA:'), 'Il PDF non deve stampare i box della UI');
assert(linear.html.includes('katex/katex.min.css') && !linear.html.includes('cdn.jsdelivr'), 'KaTeX deve essere auto-ospitato');
assert(linear.html.includes('margin-left:2cm') && linear.html.includes('margin-top:1.8cm') && linear.html.includes('margin-bottom:2.2cm'));
assert(!linear.html.includes('katex-error'), 'Un passaggio non è stato convertito da KaTeX');

const partial = buildEquationPdfHtml({student, exercise:linear.exercise, answers:linear.answers.slice(0, 1)}, 'https://example.test/');
assert(!partial.includes('RISULTATO FINALE') && !partial.includes('Risposte giuste al primo colpo'));
assert(!partial.includes('x=2</annotation>'), 'Il PDF parziale non deve rivelare il risultato');
assert(!partial.includes('class="pdf-verifica-titolo">VERIFICA'), 'Il PDF parziale non deve anticipare la verifica');
const noFinalCheck = htmlFor('x^2+1=0');
assert(!noFinalCheck.html.includes('pdf-verifica-titolo')&&!noFinalCheck.html.includes('Verifica finale non riportata'),'Non inserire verifiche finali né avvisi superflui');

const quadratic = htmlFor('x^2-5*x+6=0');
for (const value of ['a=1', 'b=-5', 'c=6']) assert(quadratic.html.includes(value), `Manca il calcolo ${value}`);
assert(!quadratic.html.includes('katex-error'));

const fractional = htmlFor('(x+1)/(x-1)=2');
assert(fractional.html.includes('CONDIZIONI DI ESISTENZA (C.E.)'));
assert(fractional.html.includes('x\\ne 1'), 'La condizione di esistenza va mantenuta');

const exponential = htmlFor('8^x+2^x=1');
const definition = exponential.html.indexOf('t=\\left(2\\right)^{x}');
const condition = exponential.html.indexOf('CONDIZIONI DI ESISTENZA (C.E.)');
assert(definition >= 0 && condition > definition, 'La condizione su t va dopo la definizione di t');
assert(!exponential.html.includes('katex-error'));

const unsafe = buildEquationPdfHtml({student:{...student,nome:'<script>alert(1)</script>'},exercise:linear.exercise,answers:linear.answers}, 'https://example.test/');
assert(!unsafe.includes('<script>') && unsafe.includes('&lt;script&gt;'), 'I dati studente devono essere escapati');
console.log('PASS PDF: righe progressive, dati e punteggio, C.E. ordinate, formule locali, nessuna soluzione nel PDF parziale, escape HTML.');

