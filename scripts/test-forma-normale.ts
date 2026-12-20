/* Collaudo dei passaggi prima della forma normale, con soli dati sintetici.
 * Nessuna risposta è rivelata fino alla verifica del box corrispondente. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer,complexAnswer} from '../src/lib/equazioni';
import {monomialAnswer} from '../src/lib/monomialAnswer';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';

const student={nome:'Test',cognome:'Fittizio',classe:'3A',data:'01/01/2026'};
function validate(input:string,domain:'real'|'complex'='real'){
 const exercise=buildEquation(input,domain);
 for(const step of exercise.steps){
  assert(step.operationLatex&&step.progressLatex,`${input}: contesto mancante ${step.title}`);
  for(const tex of [step.operationLatex,step.progressLatex,step.formula].filter(Boolean) as string[])
   katex.renderToString(tex,{throwOnError:true,strict:false});
  if(step.kind==='choice'){
   assert(step.options?.includes(step.expected),`${input}: risposta assente in ${step.title}`);
   assert.equal(new Set(step.options).size,step.options?.length,`${input}: opzioni duplicate in ${step.title}`);
  }else assert.equal((step.kind==='polynomial'?polynomialAnswer:step.kind==='monomial'?monomialAnswer:step.kind==='complex'?complexAnswer:numericAnswer)(step.expected,step.expected),'correct',`${input}: ${step.title}`);
 }
 return exercise;
}
const input='(x^2-1)/2=(5*x-5)/4',ex=validate(input);
const find=(re:RegExp)=>ex.steps.findIndex(s=>re.test(s.title));
const separated=find(/divisione di monomio e polinomio/i),fraction=find(/somma o differenza fra due frazioni/i);
const standard=find(/scrivo la forma normale/i),coefficient=find(/^Coefficiente a$/);
assert(separated>=0&&fraction>separated&&standard>fraction&&coefficient>standard);
assert.equal(ex.steps.filter(s=>/divisione di monomio e polinomio/i.test(s.title)).length,2);
assert.equal(ex.steps.filter(s=>s.fractionSum).length,1,'Il termine noto frazionario richiede un solo box');
assert.equal(ex.steps[fraction].expected,'3/4');
assert.match(ex.steps[fraction].operationLatex!,/2\\cdot 1/);
assert.match(ex.steps[fraction].operationLatex!,/1\\cdot 5/);
assert(!ex.steps.some(s=>/minimo comune multiplo|denominatore 2|riduco termine noto/i.test(s.title)),'Non richiedere box separati per m.c.m. e riduzione');
assert.match(ex.steps[separated].progressLatex!,/\\frac\{1\}\{2\}.*x\^\{2\}/);
assert.match(ex.steps[standard].progressLatex!,/\\frac\{3\}\{4\}=0/);
for(const s of ex.steps.slice(0,standard)){
 assert.notEqual(s.operationLatex,ex.steps[standard].progressLatex,'Forma normale mostrata prima della domanda');
 assert.notEqual(s.progressLatex,ex.steps[standard].progressLatex,'Forma normale mostrata prima della domanda');
}
assert.deepEqual([...ex.answers].sort(),['1','3/2']);
const partial=buildEquationPdfHtml({student,exercise:ex,answers:ex.steps.slice(0,fraction).map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
assert(!partial.includes('pdf-risultato-titolo">RISULTATO FINALE</div>'));
assert(!partial.includes('\\frac{3}{4}=0'),'Forma normale presente nel PDF prima che lo studente la raggiunga');
const complete=buildEquationPdfHtml({student,exercise:ex,answers:ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
assert(!complete.includes('pdf-verifica-titolo')&&complete.includes('pdf-risultato-titolo">RISULTATO FINALE</div>'));
const fractionAnswers=ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}));
const fractionPill=pillLatex(buildEquationPills(ex,fractionAnswers)[fraction]);
assert(fractionPill.includes('\\frac{3}{4}')&&complete.includes(`${fractionPill}</annotation>`),'Manca nel PDF la progressione confermata della frazione');
const plain=validate('x^2-5*x+6=0');assert.equal(plain.steps[0].title,'Coefficiente a','Non creare preparazione inutile su forma già normale');
const factored=validate('(x+1)*(x-2)=0');assert.equal(factored.steps.filter(s=>/prodotto tra polinomi · termine/i.test(s.title)).length,2,'Il prodotto tra binomi resta a carico dello studente in due box');
for(const form of ['(x+1)^2=4','(x+1)*(x-2)=3','x/2+1/3=x/3+2/5']){
 const e=validate(form);assert(e.steps.some(s=>/scrivo la forma normale/i.test(s.title)),form);
}
// Qui la forma normale si ottiene proprio con il box monomiale: non serve
// aggiungere un secondo box di sola copiatura.
const singleProduct=validate('x*x+1=0');
assert.equal(singleProduct.steps[0].kind,'monomial');
assert.equal(singleProduct.steps[0].equationProgressLatex,'x^{2}+1=0');
const productZero=validate('0*(x+2)+3=0');
assert.equal(productZero.steps[0].kind,'polynomial');
assert.equal(productZero.steps[0].expected,'0');
assert.equal(productZero.steps[0].equationProgressLatex,'0+3=0');
assert.equal(productZero.note,'Nessuna soluzione reale');
const system=validate('x/2+y/3=1;x-y=0');assert(!system.steps.some(s=>/minimo comune multiplo/i.test(s.title)),'Non fare un m.c.m. tra termini non simili');
assert(system.steps.some(s=>/Preparazione equazione 1.*forma normale/i.test(s.title)));
assert(!system.steps.some(s=>/Preparazione equazione 2/i.test(s.title)),'La seconda riga è già normale');
const parameter=validate('(a*x+b)/(a+1)=2');
assert.match(parameter.steps[0].title,/Condizioni di esistenza preliminari/);
assert.match(parameter.steps[0].progressLatex!,/a\+1.*\\ne0/);
assert.match(parameter.steps[1].progressLatex!,/a\+1/);
assert(parameter.steps.findIndex(s=>/termini separati/i.test(s.title))<parameter.steps.findIndex(s=>/scrivo la forma normale/i.test(s.title)));
const rational=validate('((x+1)*(x+2))/(x-1)=2');
assert.match(rational.steps[0].title,/Condizioni di esistenza/);
assert.equal(rational.steps.filter(s=>/Equazione ottenuta.*prodotto tra polinomi · termine/i.test(s.title)).length,2);
const expandedDenominator=validate('1/(2*(x+1))=1');
assert.match(expandedDenominator.steps[0].title,/denominatore originale/i);
assert(expandedDenominator.steps.findIndex(s=>/Condizioni di esistenza/i.test(s.title))>expandedDenominator.steps.findIndex(s=>/scrivo l’espressione/i.test(s.title)));
const cx=validate('(x+i)^2+y=1;x-y=0','complex');
const imaginary=cx.steps.findIndex(s=>/unità immaginaria/i.test(s.title)),cxform=cx.steps.findIndex(s=>/scrivo la forma normale/i.test(s.title));
assert(imaginary>=0&&cxform>imaginary);assert.equal(cx.steps[imaginary].expected,'-1');
assert.match(cx.steps[cxform].progressLatex!,/y-2=0/);
for(const form of ['sqrt((x+1)^2)=2','sin(2*(x+1))=0','log2((x+1)^2)=2','sqrt(|2*(x+1)|)=2']){
 const e=validate(form);assert.match(e.steps[0].title,/argomento/i,form);
 assert(!e.steps[0].operationLatex?.includes('=0'),`${form}: argomento mostrato come falsa equazione`);
 assert(e.steps.some(s=>/scrivo l’espressione/i.test(s.title))||
  e.steps.some(s=>s.kind==='polynomial'&&/argomento/i.test(s.title)&&!!s.equationProgressLatex),
  `${form}: l'argomento completo deve essere stato preparato`);
}
console.log('PASS forma normale: foto, frazioni in un box, termini separati, progressione e PDF parziale/completo; polinomi, sistemi, C.E. parametriche, complessi e argomenti di funzioni.');

