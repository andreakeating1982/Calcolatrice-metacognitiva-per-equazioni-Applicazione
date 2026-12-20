/* Il quaderno deve usare esattamente la stessa sequenza delle pillole blu.
 * Dati sintetici; nessun servizio esterno o dato degli studenti. */
import assert from 'node:assert/strict';
import katex from 'katex';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills,pillLatex } from '../src/lib/equationProgress';
import { buildEquationPdfHtml,type PdfAnswer } from '../src/lib/equationPdf';
import { unwrapLatex } from '../src/lib/latexWrap';

const student={nome:'Prova',cognome:'Fittizio',data:'17/11/2026',classe:'2A'};
const cases=[
 '(3*x+1)*(2*x-2)=3', '(3*x+1)*(x-2)=3', '(2x+4)*(5x^2+2x-1)=0', '(2x+4)*(5x-2)=0',
 '(2x-3)*5x=0', '2x*(x+3)+4*(x-2)=7', '(2x+x+1)*3x=0', '0*(x+2)+3=0',
 'x+2/4+3/2=0', 'x+2/4=3/2',
 '(x^2-1)/2=(5*x-5)/4', '(2*x^2+3)/(3*x-1)+(2*x+1)/(3*x)=0', '2*x+3=7', '(x+1)/(x-1)=2',
 'sqrt(x+1)=2', 'sqrt((x+1)^2)=2', '|x+1|=3', '2^(x+1)=8',
 'x/2+y/3=1;x-y=0', 'x^2+y^2=5;x-y=1',
 '2*x+y+z=4;x+3*y+z=5;x+y+4*z=6', 'x^2+y^2+z^2=3;y=x;z=x',
];
let documents=0,rows=0;
for(const original of cases){
 const ex=buildNumericalEquation(original);
 const all:PdfAnswer[]=ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}));
 assert(!ex.steps.some(s=>/verifica/i.test(s.title)),`${original}: verifica finale non richiesta`);
 const prefix=new Set([0,1,Math.floor(ex.steps.length/2),ex.steps.length]);
 for(const count of [...prefix].filter(n=>n>=0&&n<=all.length)){
  // La UI usa le risposte effettive per conservare la forma scelta dallo
  // studente: il confronto deve usare le stesse risposte, anche nel PDF parziale.
  const answers=all.slice(0,count),pills=buildEquationPills(ex,answers).map(pillLatex);
  const html=buildEquationPdfHtml({student,exercise:ex,answers},'https://example.test/');documents++;
  const observed=[...html.matchAll(/<div class="pdf-riga" data-pdf-box="(\d+)">/g)].map(m=>Number(m[1]));
  assert.deepEqual(observed,Array.from({length:count},(_,i)=>i+1),`${original}: ordine PDF non identico ai box`);
  assert.equal((html.match(/<div class="pdf-riga pdf-prima-riga">/g)||[]).length,1,`${original}: riga iniziale duplicata`);
  assert.equal((html.match(/class="pdf-riga(?: pdf-prima-riga)?"/g)||[]).length,count+1,`${original}: formule estranee alle pillole`);
  for(let i=0;i<count;i++){
   // sul telefono le righe lunghe vanno a capo (alignedat); nel quaderno A4 tornano righe intere: stessa formula, stesso ordine
   const rendered=katex.renderToString(unwrapLatex(pills[i]),{displayMode:true,throwOnError:false,strict:false,trust:false});
   assert(html.includes(`<div class="pdf-riga" data-pdf-box="${i+1}">${rendered}</div>`),`${original}: box ${i+1} diverso dalla pillola visibile`);rows++;
  }
  assert(!html.includes('katex-error'),`${original}: errore KaTeX`);
  assert(!html.includes('BOX 1')&&!html.includes('RISPOSTA:'),`${original}: schede o risposte verdi nel quaderno`);
  assert(html.includes('text-align:center')&&html.includes('margin-left:2cm'),`${original}: righe e margini non centrati`);
  if(count<all.length)assert(!html.includes('class="pdf-risultato-titolo">RISULTATO FINALE'),`${original}: risultato anticipato`);
  else {
   assert(html.includes('class="pdf-risultato-titolo">RISULTATO FINALE'),`${original}: risultato finale mancante`);
   assert(!html.includes('class="pdf-verifica-titolo">VERIFICA</div>'),`${original}: verifica finale non richiesta`);
  }
  const incomplete=ex.steps.slice(0,count);
  if(!incomplete.some(s=>/verifica/i.test(s.title))&&count<all.length)
   assert(!html.includes('class="pdf-verifica-titolo">VERIFICA</div>'),`${original}: verifica anticipata`);
 }
}
const rational=buildNumericalEquation('(x+1)/(x-1)=2');
assert(pillLatex(buildEquationPills(rational)[0]).includes('x\\ne 1'),'La C.E. deve restare nella pillola e nel PDF');
const radical=buildNumericalEquation('sqrt(x+1)=2');
assert(pillLatex(buildEquationPills(radical)[0]).includes('C.E.'),'Le condizioni nella guida restano presenti nella pillola');
const unsafe=buildNumericalEquation('2*x+3=7');
const html=buildEquationPdfHtml({student:{...student,nome:'<script>alert(1)</script>'},exercise:unsafe,answers:[]},'https://example.test/');
assert(!html.includes('<script>')&&html.includes('&lt;script&gt;'),'Dati dello studente non protetti');
console.log(`PASS PDF fedele: ${cases.length} percorsi, ${documents} documenti completi/parziali e ${rows} pillole identiche, ordinate e senza righe verdi aggiunte.`);

