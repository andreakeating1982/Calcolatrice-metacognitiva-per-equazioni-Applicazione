/* Un prodotto di monomi semplici è un solo box; confronti esatti senza IA.
 * Scrive anche operazioni e pillole per un controllo indipendente SymPy.
 * Esempi sintetici: non contengono dati personali o sessioni reali. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import katex from 'katex';
import {monomialAnswer} from '../src/lib/monomialAnswer';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import {canCheckInkMonomial,normalizeHandwritingEquation} from '../src/lib/handwritingInk';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {buildEquation} from '../src/lib/equazioni';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {equationToLatex} from '../src/lib/equationNotationLatex';

for (const [target,accepted,rejected] of [
 ['(6)*x^2',['6x^2','6*x^2','6X²','x^2*6','(6)*x^2'],['6','6x','-6x^2','6x*x','3x*2x','2*3*x^2']],
 ['(-6)*x^2',['-6x^2','(-6)*x²','x²*(-6)'],['6x²','-6x','-3x*2x']],
 ['(1)*x^2',['x^2','x²','1*x^2'],['x','1','x*x','0']],
 ['(-3/2)*x^3',['-1,5x^3','(-3/2)*x^3','-3*x^3/2'],['3/2*x^3','-1,5x^2']],
 ['(2)*i*x',['2ix','2*i*x','2xi'],['2x','-2ix','i*i*x']],
] as [string,string[],string[]][]) {
 for(const actual of accepted)assert.equal(monomialAnswer(actual,target),'correct',`${actual} uguale a ${target}`);
 for(const actual of rejected)assert.equal(monomialAnswer(actual,target),'wrong',`${actual} non è ${target}`);
}
for(const value of ['?', 'x+1','3=3','sqrt(x)','6/0','6a'])
 assert.equal(monomialAnswer(value,'6x^2'),'unverifiable',`${value}: scrittura incerta`);
assert(canCheckInkMonomial('6x²')&&!canCheckInkMonomial('6?')&&!canCheckInkMonomial('x+1'));

const first=buildNumericalEquation('(3*x+1)*(2*x-2)=3');
const s=first.steps[0];
assert.equal(s.kind,'polynomial');
assert.equal(polynomialAnswer('6x^2-6x',s.expected),'correct');
assert.match(s.operationLatex||'',/3.*x.*2.*x/);
assert(!/6x\^\{2\}/.test(s.operationLatex||''),'Il risultato non deve essere mostrato prima della risposta');
assert(!JSON.stringify(s.guideBefore||[]).includes('6x^2-6x'),'Una guida non deve anticipare il risultato');
const pill=pillLatex(buildEquationPills(first)[0]);
assert(pill.includes('6x^{2}-6x')&&pill.includes('=3')&&!pill.includes('6\\cdot x'),'Dopo la risposta la pillola mostra l’equazione aggiornata senza puntino nel monomio');
assert(!first.steps.slice(0,2).some(v=>/potenze di x/.test(v.title)),'Non separare la potenza dalla moltiplicazione');
for(const input of ['(3*x+1)*(x-2)=3','(x+1)^2=4','(1/2*x+1)*(2*x+2)=3','(-3*x+1)*(2*x+2)=1']){
 const ex=buildNumericalEquation(input);
 assert.equal(ex.steps[0].kind,'polynomial',`${input}: primo gruppo polinomiale mancante`);
 assert.equal(ex.steps.filter(step=>/prodotto tra polinomi · termine/i.test(step.title)).length,2,`${input}: più di due box per i binomi`);
}
const simple=buildNumericalEquation('(3*x)*(2*x)+1=3');
assert.equal(simple.steps[0].kind,'monomial','Prodotto di due monomi in un solo box');
assert.equal(monomialAnswer('6x^2',simple.steps[0].expected),'correct');
const copied=buildEquation('x*y=1;x=1');
assert(!copied.steps.some(step=>step.kind==='monomial'&&/^Preparazione equazione 1/.test(step.title)),'Non chiedere di copiare x·y come un nuovo prodotto');
const multiple=buildNumericalEquation('(3*x+1)*(2*x-2)+(4*x+1)*(5*x-2)=3');
assert.equal(multiple.steps[0].kind,'polynomial');
assert.equal(multiple.steps[1].kind,'polynomial');
const terms=multiple.steps.filter(step=>/prodotto tra polinomi · termine/i.test(step.title));
assert.equal(terms.length,4,'Ciascuno dei due prodotti tra binomi richiede due box');
assert(!terms[0].equationProgressLatex?.includes('20x^{2}'),'Il secondo prodotto resta da svolgere nella prima pillola');
assert(terms[2].equationProgressLatex?.includes('20x^{2}'),'Il secondo prodotto appare solo dopo la sua risposta');

const fraction=normalizeHandwritingEquation('(3X+2)/(3X-1)=0');
assert.equal(fraction,'(3x+2)/(3x-1)=0');
assert.equal(equationToLatex(fraction),String.raw`\frac{3x+2}{3x-1}=0`);
assert.equal(equationToLatex(normalizeHandwritingEquation(String.raw`\frac{3x+2}{3x-1}=0`)),String.raw`\frac{3x+2}{3x-1}=0`);
assert.equal(normalizeHandwritingEquation('3*X+2=0'),'3·x+2=0');
for(const [written,expected] of [['x²=4','x^{2}=4'],['x¹²=1','x^{12}=1'],['x⁻²=1','x^{-2}=1'],['(x+1)²=4','(x+1)^{2}=4'],['¹³√(x)=2',String.raw`\sqrt[13]{x}=2`]]){
 const actual=equationToLatex(normalizeHandwritingEquation(written));
 assert.equal(actual,expected,`Notazione scritta a mano: ${written}`);
 katex.renderToString(actual,{throwOnError:true,strict:false});
}
const fractionExercise=buildNumericalEquation(fraction);
assert(fractionExercise.steps.length>0 && fractionExercise.answers.includes('-2/3'),'L’equazione di esempio deve restare elaborabile dopo la trascrizione');
assert(fractionExercise.steps.some(v=>/condizion/i.test(v.title)||v.guideBefore?.some(g=>/condizion/i.test(g.text))),'Conservare la condizione sul denominatore');

const rows:{original:string;title:string;operation:string;expected:string;snapshot:string}[]=[];
let total=0;
for(const a of [-3,-2,-1,1,2,3])for(const c of [-3,-2,-1,1,2,3])for(const d of [-2,-1,1,2]){
 const input=`(${a}*x)*(${c}*x)+(${d})=3`;
 const ex=buildNumericalEquation(input);let found=0;
 for(const step of ex.steps){
  if(step.kind!=='monomial')continue;
  assert(step.operationLatex&&step.equationProgressLatex);
  assert.equal(monomialAnswer(step.expected,step.expected),'correct');
  katex.renderToString(step.operationLatex,{throwOnError:true,strict:false});
  katex.renderToString(step.equationProgressLatex,{throwOnError:true,strict:false});
  rows.push({original:input,title:step.title,operation:step.operationLatex,expected:step.expected,snapshot:step.equationProgressLatex});
  found++;total++;
 }
 assert(found>0,`${input}: prodotto di monomi mancante`);
}
const file=process.env.MONOMI_TEST_OUTPUT||join(tmpdir(),'widget-equazioni-monomi-sympy.json');
writeFileSync(file,JSON.stringify(rows));
console.log(`PASS ${total} prodotti semplici, segni e coefficienti unitari, verifica esatta, pillole e notazione della frazione richiesta.`);

