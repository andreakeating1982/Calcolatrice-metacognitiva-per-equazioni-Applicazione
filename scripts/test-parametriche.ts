import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,parametricCertificate,numericAnswer} from '../src/lib/equazioni';

for(const input of [
 'a*x+b=0','(a+1)*x=2','(a-1)*x=a-1','x+y=3','2*x+3*y-z=7',
 '(a+b)*x=(a-b)','x/(a-1)=2','(a*x+a)/a=1','a*x-a*x+b=0',
 '(a*x+b)/(a+1)=2','a*x-a*x+a-a=0','a*x=a*x+2','x+(1/a)^0=0',
]){
 const ex=buildEquation(input);assert.match(ex.family,/parametri|lettere/i,input);
 assert(ex.solutionLatex,input);katex.renderToString(ex.solutionLatex!,{throwOnError:true,strict:false});
 const cert=parametricCertificate(input);
 for(const step of ex.steps){
  assert(step.operationLatex&&step.progressLatex,`${input} ${step.title}`);
  if(step.kind==='choice')assert(step.options?.includes(step.expected),`${input} ${step.title}`);
  else assert.equal(numericAnswer(step.expected,step.expected),'correct',`${input} ${step.title}: risposta esatta non verificabile`);
  for(const x of [step.operationLatex,step.progressLatex,step.formula])if(x)katex.renderToString(x,{throwOnError:true,strict:false});
 }
 console.log('PASS parametri',input,JSON.stringify(cert),ex.solutionLatex);
}
assert.match(buildEquation('a*x+b=0').solutionLatex!,/a\\ne0/);
assert.match(buildEquation('a*x+b=0').solutionLatex!,/a=0/);
assert.match(buildEquation('a*x=0').solutionLatex!,/x\\in\\mathbb\{R\}/);
assert.match(buildEquation('x/(a-1)=2').solutionLatex!,/C.E./);
assert.deepEqual(parametricCertificate('x+(1/a)^0=0').restrictions,['a'],'Le C.E. restano anche con una potenza zero');
for(const input of ['x/(a-a)=1','sqrt(x)+y=1','sin(x)+y=1','x=e','a*x=1=2'])
 assert.throws(()=>buildEquation(input),input);
console.log('PASS parametri: condizioni, casi degeneri, lettere libere, grafica LaTeX e rifiuti sicuri.');

