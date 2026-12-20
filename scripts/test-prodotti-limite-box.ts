/* La moltiplicazione tra due polinomi deve occupare al massimo max(m,n)
 * box, usando il numero di monomi scritti. Solo dati fittizi; il file JSON
 * delle formule serve per un confronto simbolico indipendente con SymPy. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import katex from 'katex';
import {add,div,mul,neg,parse,q,qText} from '../src/lib/equazioni';
import {guidedProducts} from '../src/lib/guidedProducts';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';
import { unwrapLatex } from '../src/lib/latexWrap';

const tools={parse,q,add,neg,mul,div,qText};
type Row={original:string;operation:string;expected:string;snapshot:string};
const rows:Row[]=[];
let cases=0,boxCount=0;
function check(input:string,maximum:number) {
 const result=guidedProducts(input,tools);
 assert(result,`${input}: prodotto non riconosciuto`);
 assert(result.steps.length>0&&result.steps.length<=maximum,`${input}: ${result.steps.length} box supera il massimo ${maximum}`);
 for(const step of result.steps){
  assert.equal(step.kind,'polynomial',`${input}: risultato del gruppo non è polinomiale`);
  assert.equal(polynomialAnswer(step.expected,step.expected),'correct',`${input}: risultato non verificabile ${step.expected}`);
  assert.equal(polynomialAnswer(`${step.expected}+999`,step.expected),'wrong',`${input}: accettato un risultato errato`);
  assert(step.noSegment&&step.operationLatex&&step.equationProgressLatex,`${input}: mancano calcolo, pillola o protezione dalla segmentazione`);
  katex.renderToString(step.operationLatex,{throwOnError:true,strict:false});
  katex.renderToString(step.equationProgressLatex,{throwOnError:true,strict:false});
  if(!input.includes(';'))rows.push({original:input,operation:step.operationLatex,expected:step.expected,snapshot:step.equationProgressLatex});
  boxCount++;
 }
 cases++;
 return result;
}

const cubic='(2X+4)*(5X^2+2X-1)=0',quadratic='(2X+4)*(5X-2)=0';
const a=check(cubic,3),b=check(quadratic,2);
assert.equal(a.steps.length,3);assert.equal(b.steps.length,2);
assert.deepEqual(a.steps.map(s=>s.expected),['10x^3+20x^2','10x^3+24x^2+8x','10x^3+24x^2+6x-4']);
assert.deepEqual(b.steps.map(s=>s.expected),['10x^2-4x','10x^2+16x-8']);
assert(!a.steps[0].operationLatex!.includes('10x^{3}'),'Il primo risultato non deve essere mostrato nell’operazione');
assert(!a.steps[0].equationProgressLatex!.includes('24x^{2}'),'Il secondo risultato non va anticipato nella prima pillola');
assert(!a.steps[1].equationProgressLatex!.includes('6x-4'),'Il risultato finale non va anticipato');
assert(a.steps[1].operationLatex!.includes('10x^{3}+20x^{2}'),'Il calcolo successivo riparte dal risultato confermato');
assert(a.steps[2].operationLatex!.includes('24x^{2}+8x'),'L’ultimo box riparte dal secondo risultato confermato');
assert(!/\\cdot\s*\(?-?1\)?/.test(a.steps[2].operationLatex!),'Non chiedere una moltiplicazione inutile per -1');

for(const [input,limit] of [
 ['(5x^2+2x-1)*(2x+4)=0',3], ['(3x^2-2x+1)*(x^2+x-4)=0',3],
 ['(x^3+x^2-x+1)*(2x-5)=0',4], ['(2x-5)*(x^3+x^2-x+1)=0',4],
 ['(x+1)^2=4',2], ['(x^2+2x+1)^2=0',3],
 ['(1+x)*(x+2)=0',2], ['(x-x+1)*(x+2)=0',3],
 ['(x-x+1+2)*(x+2)=0',4], ['(x-x-1+1+1)*(x+2)=0',5],
 ['(1+1)*(x+2)=0',2], ['(1+1+1)*(x+2)=0',3], ['(1+1)*(1-1+1)=0',3],
 ['(x-x)*(x+2)=0',2], ['(x+1)*(0+0)=0',2],
 ['((1/2)*x+1)*((3/2)*x-2)=0',2], ['-(2x-1)*(3x+2)=4',2],
 ['(2x+y)*(x-3y)=0',2], ['(2x+x+1)*(x+2)=0',3],
 ['2+(2x-1)*(3x+2)=7',2], ['3=(2x-1)*(3x+2)',2],
] as [string,number][])check(input,limit);
const cancellation=guidedProducts('(x-x+1)*(x+2)=0',tools)!;
assert(!cancellation.steps.some(s=>s.operationLatex==='(x+2)'),'Non aggiungere un box per ricopiare il polinomio');
for(const input of ['(x-x+1+2)*(x+2)=0','(x-x-1+1+1)*(x+2)=0']){
 const guided=guidedProducts(input,tools)!;
 assert(!guided.steps.some(s=>/^\(x\+2\)$/.test(s.operationLatex||'')),`${input}: box di sola copiatura`);
}
const merged=guidedProducts('(x-x-1+1+1)*(x+2)=0',tools)!;
assert(merged.steps.length<5,'Accorpare i termini se altrimenti rimane un box di sola copiatura');
const firstUnit=guidedProducts('(1+x)*(x+2)=0',tools)!;
assert.match(firstUnit.steps[0].operationLatex!,/x.*\\cdot/,'Non iniziare ricopiando 1·P');
const allUnit=guidedProducts('(1+1)*(x+2)=0',tools)!;
assert.match(allUnit.steps[0].operationLatex!,/x.*\\cdot/,'Distribuire l’altro fattore quando tutti i monomi sono unitari');
const onlyUnit=guidedProducts('(1+1)*(1-1+1)=0',tools)!;
assert.equal(onlyUnit.steps.length,1,'Se i fattori hanno solo unità non chiedere di ricopiare un polinomio');
assert.equal(onlyUnit.steps[0].expected,'2');
const multi=guidedProducts('(x+1)*(x-2)+(2x+1)*(x-3)=0',tools)!;
assert.equal(multi.steps.length,4,'Due prodotti distinti tra binomi richiedono due box ciascuno');
assert(!multi.steps[0].equationProgressLatex!.includes('2x^{2}'),'Il secondo prodotto non va anticipato');
const chain=guidedProducts('(x+1)*(x+2)*(x+3)=0',tools)!;
assert.equal(chain.steps.length,5,'Due prodotti successivi richiedono 2 e poi 3 box');
const system=guidedProducts('(x+1)*(y+2)=0;x-y=1',tools)!;
assert.equal(system.steps.length,2);assert(system.steps.every(s=>s.equationProgressLatex?.startsWith('\\begin{cases}')));

// Genera fattori con 2–8 monomi scritti, cambiando coefficienti e segni.
// Il motore esatto controlla ogni box; SymPy controlla indipendentemente
// risultato dell'operazione e equivalenza dell'equazione intera.
function polynomial(count:number,seed:number):string {
 const values=[-3,1,2,-1,3,-2,4,1];
 return Array.from({length:count},(_,i)=>{
  const coefficient=values[(i+seed)%values.length],degree=count-i-1;
  return `(${coefficient})${degree?`*x${degree>1?`^${degree}`:''}`:''}`;
 }).join('+');
}
for(let m=2;m<=8;m++)for(let n=2;n<=8;n++)for(let seed=0;seed<3;seed++){
 const input=`(${polynomial(m,seed)})*(${polynomial(n,seed+3)})=0`;
 const result=check(input,Math.max(m,n));
 assert.equal(result.steps.length,Math.max(m,n),`${m}×${n}: ogni gruppo non nullo dev'essere svolto`);
}

// I due esempi devono restare validi nell'intera app, senza box aggiunti
// per raccogliere termini che appartengono alla stessa moltiplicazione.
const student={nome:'Test',cognome:'Fittizio',classe:'2A',data:'18/11/2026'};
for(const [input,count] of [[cubic,3],[quadratic,2]] as const){
 const exercise=buildNumericalEquation(input),pills=buildEquationPills(exercise).map(pillLatex);
 const products=exercise.steps.filter(s=>/prodotto tra polinomi · termine/i.test(s.title));
 assert.equal(products.length,count);assert(exercise.steps.slice(0,count).every(s=>products.includes(s)));
 assert(!/raccolgo termine/i.test(exercise.steps[count]?.title||''),'Non aggiungere un box per completare il prodotto già svolto');
 assert(!exercise.steps.some(s=>/verifica/i.test(s.title)),'Nessuna verifica finale');
 for(let answered=0;answered<=count;answered++){
  const answers=exercise.steps.slice(0,answered).map(s=>({value:s.expected,attempts:1,revealed:false}));
  const html=buildEquationPdfHtml({student,exercise,answers},'https://example.test/');
  assert.equal((html.match(/data-pdf-box=/g)||[]).length,answered,`${input}: numero di righe PDF parziale inatteso`);
  for(let i=0;i<answered;i++){
   const math=katex.renderToString(unwrapLatex(pills[i]),{displayMode:true,throwOnError:false,strict:false,trust:false});
   assert(html.includes(`<div class="pdf-riga" data-pdf-box="${i+1}">${math}</div>`),`${input}: pillola e PDF differiscono al box ${i+1}`);
  }
  if(answered<count)assert(!html.includes(pills[count-1]),`${input}: prodotto finale anticipato nel PDF parziale`);
  assert(!html.includes('pdf-verifica-titolo'));
 }
}
// Le moltiplicazioni con un monomio continuano a richiedere un solo box.
for(const input of ['(2x-3)*5x=0','3x*2x=0']){
 const ex=buildNumericalEquation(input);
 const groups=ex.steps.filter(s=>/^Preparazione · prodotto /i.test(s.title));
 assert.equal(groups.length,1,`${input}: prodotto semplice frammentato`);
}
const path=process.env.PRODOTTI_LIMITE_OUTPUT||join(tmpdir(),'widget-equazioni-prodotti-maxbox-sympy.json');
writeFileSync(path,JSON.stringify(rows));
console.log(`PASS limite box: ${cases} prodotti, ${boxCount} box, esempi 3/2, segni, frazioni, quadrati, cancellazioni, sistemi, più prodotti e PDF parziali.`);

