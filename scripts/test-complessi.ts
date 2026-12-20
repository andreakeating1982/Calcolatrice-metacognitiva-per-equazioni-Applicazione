import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,complexAnswer,numericAnswer} from '../src/lib/equazioni';

const cases:[string,string[]][]=[
 ['x^2+1=0',['i','-i']],
 ['x^2+4=0',['2*i','-2*i']],
 ['x^2+2*x+5=0',['-1+2*i','-1-2*i']],
 ['2*x^2+2*x+1=0',['(-1+i)/2','(-1-i)/2']],
 ['x^2-2*x+3=0',['1+sqrt(2)*i','1-sqrt(2)*i']],
 ['-x^2+2*x-5=0',['1+2*i','1-2*i']],
];
for(const [input,answers] of cases){
 const ex=buildEquation(input,'complex');assert.equal(ex.answers.length,answers.length,input);
 for(const answer of answers)assert(ex.answers.some(a=>complexAnswer(a,answer)==='correct'),`${input}: ${answer}: ${ex.answers}`);
 for(const step of ex.steps){
  assert(step.operationLatex&&step.progressLatex,`${input}: ${step.title}`);
  if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct',step.title);
  else if(step.kind==='complex')assert.equal(complexAnswer(step.expected,step.expected),'correct',`${input}: ${step.title}`);
  else assert(step.options?.includes(step.expected),step.title);
  for(const tex of [step.formula,step.operationLatex,step.solvedLeftLatex,step.progressLatex])if(tex)katex.renderToString(tex,{throwOnError:true,strict:false});
 }
 for(const tex of ex.answerLatex)katex.renderToString(tex,{throwOnError:true,strict:false});
 console.log('PASS ℂ',input,ex.answers.join(', '));
}
for(const [input,expected] of [['i*i','-1'],['sqrt(-4)','2*i'],['1/(1+i)','(1-i)/2'],['(1+i)^2','2*i']] as [string,string][])
 assert.equal(complexAnswer(input,expected),'correct',input);
for(const input of ['i+1','-i','0'])assert.equal(complexAnswer(input,'i'),'wrong',input);
assert.equal(complexAnswer('sqrt(i)','i'),'wrong');
for(const input of ['sqrt(2+2*i)','1/0','0^0','x','1+'])assert.equal(complexAnswer(input,'i'),'unverifiable',input);
assert.equal(buildEquation('x^2+1=0').note,'Nessuna soluzione reale');
assert.equal(buildEquation('0*x=0','complex').note,'Tutti i numeri complessi');
assert.equal(buildEquation('0*x=1','complex').note,'Nessuna soluzione complessa');
// La parametrica lineare in ℂ è ora supportata con parametro reale;
// i gradi e le funzioni ancora non supportati devono continuare a essere rifiutati.
const parametricComplex=buildEquation('a*x=1','complex');
assert.match(parametricComplex.family,/parametrica.*complessi/i);
assert(parametricComplex.solutionLatex?.includes('A=0')&&parametricComplex.solutionLatex?.includes('B\\ne0'));
assert.match(buildEquation('x^4-1=0','complex').family,/binomio.*complessi/i);
for(const input of ['x^4+x+1=0','1/(x-1)=0','sqrt(x)=i'])assert.throws(()=>buildEquation(input,'complex'),input);
console.log('PASS complessi: aritmetica esatta, equivalenze, soluzioni e rifiuti sicuri.');

