/* Regressione: evitare le potenze dell'unità introdotte artificialmente
 * durante l'eliminazione dei denominatori. Soli dati sintetici; nessuna IA
 * o database. Le potenze delle lettere e le condizioni originali restano. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildEquation} from '../src/lib/equazioni';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {buildEquationPdfHtml,type PdfAnswer} from '../src/lib/equationPdf';
import { unwrapLatex } from '../src/lib/latexWrap';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import katex from 'katex';

const input='(2*x^2+3)/(3*x-1)+(2*x+1)/(3*x)=0';
const exercise=buildNumericalEquation(input);
const guides=exercise.steps.flatMap(s=>s.guideBefore||[]);
const clear=guides.find(g=>/moltiplic.*entrambi.*denominatori/i.test(g.text));
const condition=guides.find(g=>/condizioni.*esistenza/i.test(g.text));
assert(clear?.latex,'Trasformazione dopo i denominatori mancante');
assert.equal(clear.latex,String.raw`(2x^{2}+3)\cdot 3x+(2x+1)\cdot (3x-1)=0`,
 'La preparazione non deve introdurre 1² o chiedere prodotti per 1²');
assert(condition?.latex?.includes('3x-1')&&condition.latex.includes('3x'),
 'Non devono andare perse le condizioni di esistenza originali');
assert.equal(exercise.steps[0].kind,'polynomial','Il monomio per polinomio richiede un unico box');
assert.equal(polynomialAnswer(exercise.steps[0].expected,'6x^3+9x'),'correct');
const pills=buildEquationPills(exercise).map(pillLatex);
assert(pills[0].includes('6x^{3}+9x')&&pills[0].includes('(3x-1)'),
 'La pillola deve aggiornare il prodotto confermato senza anticipare gli altri');
const all:PdfAnswer[]=exercise.steps.map(s=>({value:s.expected,attempts:1,revealed:false}));
const student={nome:'Test',cognome:'Fittizio',classe:'3A',data:'18/11/2026'};
for(const count of [0,1,all.length]){
 const html=buildEquationPdfHtml({student,exercise,answers:all.slice(0,count)},'https://example.test');
 const found=[...html.matchAll(/<div class="pdf-riga" data-pdf-box="(\d+)">/g)].map(m=>Number(m[1]));
 assert.deepEqual(found,Array.from({length:count},(_,i)=>i+1),'Ordine PDF diverso dai box confermati');
 for(let i=0;i<count;i++){
  const rendered=katex.renderToString(unwrapLatex(pills[i]),{displayMode:true,throwOnError:false,strict:false,trust:false});
  assert(html.includes(`<div class="pdf-riga" data-pdf-box="${i+1}">${rendered}</div>`),`Pillola PDF ${i+1} diversa`);
 }
 assert(!html.includes('katex-error'),'Formula PDF non valida');
 if(count<all.length)assert(!html.includes('class="pdf-risultato-titolo">RISULTATO FINALE'),'Il PDF parziale anticipa il risultato');
}
// Campioni con potenze letterali, denominatori elevati, segni e più membri.
// Il quadrato di -1 viene conservato: NON è il fattore unitario artificiale.
const examples=[input,
 '(x^2+1)/(x-1)=1', '(x^2-1)/(x-1)=0',
 '(x^2+1)/(x-1)+1/(x+1)=0', '1/(x^2+1)=1',
 '(1^2*x^2+1)/(x-1)=0', '(x^2+1)/(x-1)+1/(x+1)=2',
 '(x^3+1)/(x-2)=0', '(x^4-1)/(x-2)=0', '(x^6+1)/(x-1)=0',
 '1/(x-1)^2=1', '((x+1)/(x-2))^2=4',
 '(x^2+1)/(x-1)=-1', '(((-1)^2)*x^2+1)/(x-1)=1',
 '((x-1)^2)/(x-1)=0',
];
for(const a of [1,2])for(const b of [-3,3])for(const c of [1,2,3])for(const d of [-1,1])
 examples.push(`(${a}*x^2+(${b}))/(${c}*x+(${d}))+(2*x+1)/(3*x)=0`);
const exported:{input:string;cleared:string}[]=[];
for(const original of examples){
 const result=buildNumericalEquation(original);
 const actual=[...result.steps.flatMap(s=>s.guideBefore||[]),...(result.finalGuide||[])].find(g=>/moltiplic.*entrambi.*denominatori/i.test(g.text));
 if(!actual?.latex){
  // Se la divisione si svolge esattamente, il nuovo percorso la guida
  // direttamente invece di cancellare i denominatori: il vecchio passaggio
  // non è più necessario. Si controllano comunque dominio e notazione.
  assert(result.steps.some(s=>/divisione tra polinomi/i.test(s.title)),`${original}: nessuna trasformazione guidata`);
  assert(result.steps.some(s=>s.guideBefore?.some(g=>/condizioni.*esistenza/i.test(g.text))),`${original}: C.E. perdute`);
  for(const s of result.steps){
   for(const latex of [s.operationLatex,s.equationProgressLatex].filter(Boolean) as string[]){
    assert(!/(?<![-\d])1\^\{[2-9]\}/.test(latex),`${original}: unità artificiale in ${latex}`);
    katex.renderToString(latex,{throwOnError:true,strict:false});
   }
  }
  continue;
 }
 assert(!/(?<![-\d])1\^\{[2-9]\}/.test(actual.latex),`${original}: unità elevata introdotta in ${actual.latex}`);
 katex.renderToString(actual.latex,{throwOnError:true,strict:false});
 // Nel caso x²+1 il denominatore è sempre positivo nei reali; il percorso
 // non ha condizioni di esclusione esplicite. Gli altri casi le conservano.
 if(original!=='1/(x^2+1)=1')
  assert(result.steps.some(s=>/condizion/i.test(s.title)||s.guideBefore?.some(g=>/condizioni.*esistenza/i.test(g.text))),
   `${original}: le condizioni originali non sono presenti`);
 exported.push({input:original,cleared:actual.latex});
}
const get=(original:string)=>exported.find(r=>r.input===original)!.cleared;
assert.equal(get('1/(x-1)^2=1'),String.raw`1=(x-1)^{2}`,'La potenza del denominatore è necessaria');
assert.equal(get('((x+1)/(x-2))^2=4'),String.raw`(x+1)^{2}=4\cdot (x-2)^{2}`,'I quadrati dei binomi sono necessari');
assert.match(get('(((-1)^2)*x^2+1)/(x-1)=1'),/\(-1\)\^\{2\}/,'Non cancellare il quadrato della base negativa');
assert.match(get('(x^2+1)/(x-1)=-1'),/-1\\cdot \(x-1\)/,'Il segno meno va conservato');
const excluded=buildNumericalEquation('(x^2-1)/(x-1)=0');
assert.deepEqual(excluded.answers,['-1'],'La radice x=1 deve rimanere esclusa');
assert(excluded.steps.some(s=>s.guideBefore?.some(g=>/condizioni.*esistenza/i.test(g.text)&&g.latex?.includes('x-1'))),'La C.E. originale deve restare leggibile');
const disallowed=buildNumericalEquation('(x^2-1)/(x-1)=2');
assert.deepEqual(disallowed.answers,[],'La radice x=1 non è ammessa');
assert(disallowed.finalGuide?.some(g=>g.latex?.includes('x=1')),'Il candidato non ammesso deve rimanere escluso e dichiarato');
const cancelled=buildNumericalEquation('((x-1)^2)/(x-1)=0');
assert.equal(cancelled.answers.length,0,'Una radice annullata dal denominatore non deve essere accettata');
// Il medesimo generatore di bozze è usato anche dal percorso simbolico.
const symbolic=buildEquation('(a*x^2+b)/(x-1)=1');
const symbolicClear=symbolic.steps.find(s=>/elimino i denominatori/i.test(s.title))?.progressLatex;
assert(symbolicClear&&!/(?<![-\d])1\^\{[2-9]\}/.test(symbolicClear),'Unità artificiale nella guida simbolica');
assert(symbolic.steps.some(s=>/condizioni di esistenza/i.test(s.title)),'C.E. simboliche mancanti');
exported.push({input:'(a*x^2+b)/(x-1)=1',cleared:symbolicClear});
writeFileSync(process.env.UNITA_TEST_OUTPUT||join(tmpdir(),'widget-equazioni-unita-sympy.json'),JSON.stringify(exported));
console.log(`PASS regressione 1²: ${exported.length} trasformazioni fratte e simboliche, C.E., potenze e segni necessari; prodotto intero e PDF fedele.`);

