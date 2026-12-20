/* Renderizzazione PDF per famiglie rappresentative; dati interamente sintetici. */
import assert from 'node:assert/strict';
import {buildEquation} from '../src/lib/equazioni';
import {buildEquationPdfHtml, type PdfAnswer} from '../src/lib/equationPdf';

const samples = [
  'x^2-5*x+6=0','x^4-5*x^2+4=0','(x+1)/(x-1)=2','|x+1|=3','sin(x)=0',
  '(x^2-2)*(x^2+x-1)=0','sqrt(x)=x^2','|x^3-x|=|x^2-1|','log2(x^3)=3','x^3-x-1=0',
  '((x^3+x+1)*(x^2-2))/(x^3+x+1)=0','(x)^(1/3)=3','2^x=3','2^(x)=2^(3-x)',
  'log2(x)=1/2','tan(x)=2','|x|=x','3+2*sqrt(x+1)=7','sqrt(x^3+1)=sqrt(x^2)',
  '|x-1|+|x+1|=4','|x|^3+|x|=1','8^x+2^x=1','8^x-3*4^x+1=0',
  '2*sin(2*x+1)+3*cos(2*x+1)=1',
];
for (const original of samples) {
  const exercise=buildEquation(original);
  const answers:PdfAnswer[]=exercise.steps.map(step=>({value:step.expected,attempts:1,revealed:false}));
  const html=buildEquationPdfHtml({exercise,answers,student:{nome:'Test',cognome:'Rossi',data:'14/11/2026',classe:'3A'}},'https://example.test/');
  assert(html.includes('RISULTATO FINALE'),`${original}: manca il risultato finale`);
  assert(!/primo colpo/i.test(html) && !html.includes(`>${answers.length} su ${answers.length}</strong>`),`${original}: il PDF non deve più contare i tentativi`);
  assert(!html.includes('katex-error'),`${original}: una formula non è renderizzata`);
  assert(!html.includes('BOX 1') && !html.includes('RISPOSTA:'),`${original}: contiene schede dell'interfaccia`);
  const count=(html.match(/class="pdf-riga(?: pdf-prima-riga)?"/g)||[]).length;
  assert(count>1,`${original}: non ci sono righe di svolgimento`);
  if(exercise.steps.some(s=>/condizion[ei] di esistenza/i.test(s.title))) assert(html.includes('CONDIZIONI DI ESISTENZA (C.E.)'),`${original}: manca la condizione di esistenza`);
  console.log(`PASS ${original}: ${exercise.steps.length} box, ${count} righe e risultato finale.`);
}
console.log(`PASS PDF: ${samples.length} esempi rappresentativi, senza promettere copertura universale.`);

