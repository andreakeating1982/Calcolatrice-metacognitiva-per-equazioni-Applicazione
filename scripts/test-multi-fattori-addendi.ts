/* Raggruppamento dei conti richiesto il 23 novembre. Tutte le prove usano
 * dati sintetici. Le operazioni e le pillole esportate sono controllate
 * indipendentemente con SymPy in test-multi-fattori-addendi-sympy.py. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import katex from 'katex';
import {calculateNumber,numericAnswer,type Step} from '../src/lib/equazioni';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {segmentNumericStep,latexMathToPlain} from '../src/lib/numericTrace';
import {monomialAnswer} from '../src/lib/monomialAnswer';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import {fractionSumAnswer} from '../src/lib/fractionSumAnswer';
import {equationToLatex} from '../src/lib/equationNotationLatex';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';

type Exported={original:string;title:string;operation:string;expected:string;snapshot?:string;category:'numeric'|'single'|'elimination'};
const exported:Exported[]=[];
let numberOfBoxes=0;
const student={nome:'Prova',cognome:'Fittizio',classe:'3A',data:'23/11/2026'};
const render=(latex:string)=>katex.renderToString(latex,{throwOnError:true,strict:false});
function checker(step:Step,value:string){
 return step.fractionSum?fractionSumAnswer(value,step.expected):step.kind==='polynomial'?polynomialAnswer(value,step.expected):step.kind==='monomial'?monomialAnswer(value,step.expected):numericAnswer(value,step.expected);
}
function trace(expression:string):Step[]{
 const expected=calculateNumber(expression),latex=equationToLatex(expression);
 const step:Step={title:'Calcolo numerico',prompt:'Calcolo',kind:'number',expected,operationLatex:latex,solvedLeftLatex:latex};
 return segmentNumericStep(step);
}
function checkTrace(expression:string,count:number,expected:string[]){
 const steps=trace(expression);
 assert.equal(steps.length,count,`${expression}: numero di box`);
 assert.deepEqual(steps.map(s=>s.expected),expected,`${expression}: valori progressivi`);
 for(const step of steps){
  assert(step.operationLatex);
  let visible:string;
  try {visible=calculateNumber(latexMathToPlain(step.operationLatex));}
  catch(error){throw Error(`${expression}: formula non interpretabile ${step.operationLatex}: ${String(error)}`);}
  assert.equal(numericAnswer(visible,step.expected),'correct',`${expression}: operazione mostrata non equivalente`);
  render(step.operationLatex);numberOfBoxes++;
  exported.push({original:expression,title:step.title,operation:step.operationLatex,expected:step.expected,category:'numeric'});
 }
}
for(const [expression,answer] of [
 ['2*3*4','24'], ['24/3*2','16'], ['24/(3*2)','4'],
 ['48/(3/2)','32'], ['8/2/2','2'], ['(-3)*4*(-2)','24'],
 ['10-3+2-4','5'], ['10-(3-2)-4','5'], ['7+4-9+2','4'],
] as const)checkTrace(expression,1,[answer]);
checkTrace('2*3+4*5-6',3,['6','20','20']);
checkTrace('(2+3)*(4+5)',3,['5','9','45']);
checkTrace('(2^3)*4*5',2,['8','160']);
checkTrace('(1/3+2/5+1/2)*5',2,['37/30','37/6']);
checkTrace('1/2-(1/3+1/4)',1,['-1/12']);
assert(trace('(1/3+2/5+1/2)*5')[0].fractionSum,'Le tre frazioni devono essere nello stesso box');

function exercise(original:string){
 const ex=buildNumericalEquation(original);
 assert(ex.steps.every(s=>s.kind!=='choice'&&!/verifica/i.test(s.title)),`${original}: scelte o verifica finale`);
 for(const step of ex.steps){
  assert(step.operationLatex,`${original}: manca l'operazione`);
  assert.equal(checker(step,step.expected),'correct',`${original}: risultato atteso non accettato`);
  render(step.operationLatex);if(step.equationProgressLatex)render(step.equationProgressLatex);
  numberOfBoxes++;
  const elimination=/^(?:Eliminazione|Elimino y²|Risultante)\s*·/.test(step.title);
  exported.push({original,title:step.title,operation:step.operationLatex,expected:step.expected,
   ...(step.equationProgressLatex?{snapshot:step.equationProgressLatex}:{}),category:elimination?'elimination':original.includes(';')?'numeric':'single'});
 }
 return ex;
}
// I fattori dell'immagine sono 2·4·4 = 32 e 2·2·2 = 8; poi 32+8 = 40.
const photographed=exercise('x+2*4*4+2*2*2=0');
assert.deepEqual(photographed.steps.map(s=>s.expected),['32','8','40']);
assert.equal(photographed.steps.length,3);
for(const step of photographed.steps.slice(0,2)){
 assert(!/esponenti|letteral|monomio/i.test(step.prompt),'Un prodotto di soli numeri non deve nominare lettere o esponenti assenti');
 assert(/numerico/i.test(step.title),'Il titolo deve distinguere il prodotto numerico dai monomi letterali');
}
assert.notEqual(checker(photographed.steps[0],'2*4*4'),'correct','Non si deve accettare il prodotto senza calcolo');
assert(photographed.steps[0].operationLatex?.includes('2\\cdot 4\\cdot 4'));
assert(photographed.steps[1].operationLatex?.includes('2\\cdot 2\\cdot 2'));
assert(photographed.steps[0].equationProgressLatex?.includes('2\\cdot 2\\cdot 2'),'Il secondo prodotto deve rimanere non svolto');
assert(!photographed.steps[1].equationProgressLatex?.includes('40'),'La somma finale non va anticipata');
assert(photographed.steps[2].equationProgressLatex?.includes('40'));
assert.equal(checker(photographed.steps[0],'33'),'wrong');
const pills=buildEquationPills(photographed).map(pillLatex);
for(let done=0;done<=photographed.steps.length;done++){
 const answers=photographed.steps.slice(0,done).map(step=>({value:step.expected,attempts:1,revealed:false}));
 const pdf=buildEquationPdfHtml({student,exercise:photographed,answers},'https://example.test/');
 assert.equal((pdf.match(/data-pdf-box=/g)||[]).length,done,`PDF parziale: ${done} righe`);
 for(let i=0;i<done;i++)assert(pdf.includes(`${pills[i]}</annotation>`),`PDF diverso dalla pillola ${i+1}`);
 assert(!/pdf-verifica-titolo/.test(pdf));
}
for(const [original,value] of [
 ['x+24/3*2=0','16'], ['x+24/(3*2)=0','4'], ['x+48/(3/2)=0','32'],
 ['x+8/2/2=0','2'], ['x+2*4/2*3=0','12'], ['x+(-3)*4*(-2)=0','24'],
 ['x+2+3+4-5=0','4'], ['x+7-2+9-3=0','11'],
] as const){
 const ex=exercise(original);assert.equal(ex.steps.length,1,`${original}: un solo box`);
 assert.equal(checker(ex.steps[0],value),'correct',`${original}: risposta corretta rifiutata`);
 assert.equal(checker(ex.steps[0],'999'),'wrong',`${original}: risposta sbagliata accettata`);
}
assert.throws(()=>buildNumericalEquation('x+24/(3-3)=0'),/zero|denominat|division/i,'Non deve essere possibile dividere per zero');
// Anche catene sufficientemente lunghe da richiedere lo scorrimento locale
// devono restare un unico box e conservare tutti gli addendi/fattori.
for(const [original,expected] of [
 ['x+1+2+3+4+5+6+7+8+9+10+11+12=0','78'],
 ['x+2*3*4*5*6*7*8=0','40320'],
 ['x+1/2+1/3+1/4+1/5+1/6+1/7+1/8+1/9+1/10=0','4861/2520'],
] as const){
 const ex=exercise(original);
 assert.equal(ex.steps.length,1,`${original}: catena lunga frammentata`);
 assert.equal(checker(ex.steps[0],expected),'correct',`${original}: risultato non accettato`);
}
const literalProduct=buildNumericalEquation('2*x*3*x=12'),literalStep=literalProduct.steps[0];
assert.equal(literalStep.kind,'monomial');
assert(/letter|esponent/i.test(literalStep.prompt),'I monomi con lettere mantengono la guida specifica');
assert.equal(monomialAnswer('6x^2',literalStep.expected),'correct');
assert(literalStep.operationLatex&&literalStep.equationProgressLatex);
render(literalStep.operationLatex);render(literalStep.equationProgressLatex);numberOfBoxes++;
exported.push({original:literalProduct.original,title:literalStep.title,operation:literalStep.operationLatex,expected:literalStep.expected,snapshot:literalStep.equationProgressLatex,category:'single'});
const mono=exercise('2*x-3*x+4*x-5*x=2');
assert.equal(mono.steps.filter(s=>/raccolgo termine x/i.test(s.title)).length,1);
assert.equal(monomialAnswer('-2x',mono.steps[0].expected),'correct');
assert.equal(monomialAnswer('2x',mono.steps[0].expected),'wrong');
for(const [original,expected,answers] of [
 ['x+1/3+2/5+1/2=0','37/30',['(10+12+15)/30','37/30','74/60']],
 ['x+1/3=2/5+1/2','-17/30',['(10-12-15)/30','-17/30','-34/60']],
 ['x/2+x/3+x/4=1','(13/12)*x',['(6+4+3)/12*x','13*x/12','26*x/24']],
] as const){
 const ex=exercise(original),groups=ex.steps.filter(s=>s.fractionSum);
 assert.equal(groups.length,1,`${original}: tutti gli addendi in un box`);
 assert.equal(fractionSumAnswer(expected,groups[0].expected),'correct');
 for(const answer of answers)assert.equal(fractionSumAnswer(answer,groups[0].expected),'correct',`${original}: ${answer}`);
 assert.notEqual(fractionSumAnswer('1/3+2/5+1/2',groups[0].expected),'correct','La somma originaria non è ancora svolta');
 const answer=[{value:answers[0],attempts:1,revealed:false}],pill=pillLatex(buildEquationPills(ex,answer)[0]);
 const pdf=buildEquationPdfHtml({student,exercise:ex,answers:answer},'https://example.test/');
 assert(pdf.includes(`${pill}</annotation>`),'La frazione scelta deve restare nella pillola e nel PDF');
}
// Due incognite con x di primo grado: si risolve per SOSTITUZIONE (non più per risultante).
// Ogni conto con più termini occupa un solo box e nessun risultato viene anticipato.
const system='2*y^2+2*y+4*x=6;y^2+3*y+2*x=4',sys=exercise(system);
assert(sys.answers.some(value=>value==='9/8;1/2'));
assert(!sys.steps.some(s=>/^Risultante/.test(s.title)),'Con un\u2019incognita ricavabile si usa la sostituzione, non il risultante');
assert(/^Equazione in y/.test(sys.steps[0].title),'Il primo box appartiene all\u2019equazione ottenuta per sostituzione');
const backX=sys.steps.filter(s=>/^Calcolo di x/.test(s.title));
assert(backX.length>=1&&backX[backX.length-1].expected==='9/8','L\u2019ultimo box calcola x');
assert(backX.slice(0,-1).every(s=>s.expected!=='9/8'),'Il risultato non va anticipato');
// Il risultante resta dove nessuna incognita si ricava al primo grado: un prodotto = un solo box.
const resSys=exercise('x^2+y^2=25; x*y=12'),resProducts=resSys.steps.filter(s=>/^Risultante \u00b7 termine noto \u00b7 prodotto/.test(s.title));
assert(resProducts.length>=1&&resProducts.every(s=>(s.operationLatex?.match(/\\cdot/g)||[]).length===1),'Ogni prodotto del risultante occupa un solo box');

// Catene sintetiche con segni e divisioni: ogni intera catena richiede un
// box, anche quando un prodotto numerico precede una divisione.
const values=[-5,-3,-2,2,3,5];let synthetic=0;
for(let i=0;i<72;i++){
 const a=values[i%6],b=values[Math.floor(i/6)%6],c=values[Math.floor(i/36)%6],d=values[(i*11+3)%6];
 const expr=`(${a})*(${b})/(${c})*(${d})`,expected=calculateNumber(expr),original=`x+(${expr})=0`;
 const ex=exercise(original);
 assert.equal(ex.steps.length,1,`${original}: fattori ancora frammentati`);
 assert.equal(checker(ex.steps[0],expected),'correct',original);
 synthetic++;
}
for(let i=0;i<72;i++){
 const a=values[i%6],b=values[Math.floor(i/6)%6],c=values[Math.floor(i/36)%6],d=values[(i*11+3)%6];
 const original=`x+(${a})+(${b})-(${c})+(${d})=0`,expected=calculateNumber(`(${a})+(${b})-(${c})+(${d})`);
 const ex=exercise(original);
 assert.equal(ex.steps.length,1,`${original}: addendi ancora frammentati`);
 assert.equal(checker(ex.steps[0],expected),'correct',original);
 synthetic++;
}
const output=process.env.MULTI_GROUP_OUTPUT||join(tmpdir(),'widget-equazioni-multi-gruppi-sympy.json');
writeFileSync(output,JSON.stringify(exported));
console.log(`PASS raggruppamento: ${synthetic} catene sintetiche, foto (32+8=40), somme e divisioni, ${numberOfBoxes} box, risultante, frazioni equivalenti e PDF parziali.`);

