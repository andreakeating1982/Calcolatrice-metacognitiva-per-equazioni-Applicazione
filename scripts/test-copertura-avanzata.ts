/* Casi fittizi: i risultati attesi sono confrontati con frazioni esatte. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';

const roots:[string,string[]][]=[
 ['(x)^(1/3)=3',['27']],['(x)^(1/3)=-2',['-8']],['(x)^(1/4)=2',['16']],
 ['(x)^(1/4)=-2',[]],['(x)^(-1/3)=1/3',['27']],['(x)^(-1/3)=-1/2',['-8']],
 ['(x)^(-1/4)=1/2',['16']],['(x)^(-1/4)=-1/2',[]],
 ['(x)^(1/3)=(2*x-1)^(1/3)',['1']],['(x)^(1/4)=(2*x+1)^(1/4)',[]],
 ['(x+1)^(1/3)=2',['7']],['(x-1)^(-1/3)=1/2',['9']],
];
for(const [input,expected] of roots){
 const ex=buildEquation(input);assert.equal(ex.answers.length,expected.length,`${input}: ${ex.answers}`);
 for(const a of expected)assert.ok(ex.answers.some(actual=>numericAnswer(actual,a)==='correct'),`${input} manca ${a}`);
 for(const step of ex.steps){
  if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct',`${input} ${step.title}`);
  for(const latex of [step.operationLatex,step.formula,step.progressLatex].filter(Boolean) as string[]){
   try{katex.renderToString(latex,{throwOnError:true,strict:false});}catch(e){throw new Error(`${input} (${step.title}): LaTeX non valido ${latex}: ${String(e)}`)}
  }
 }
}
for(const input of ['(x^3)^(1/3)=x','(x^4)^(1/4)=x','(x)^(1/4)=(x)^(1/4)']){
 const ex=buildEquation(input);assert.ok(ex.solutionLatex,`${input}: insieme di soluzioni`);katex.renderToString(ex.solutionLatex!,{throwOnError:true,strict:false});
}
for(const [input,number] of [['x^3-x-1=0',1],['x^4+x+1=0',0],['x^5-x+1=0',1]] as [string,number][]){
 const ex=buildEquation(input);assert.match(ex.family,/isolamento esatto/,input);
 const count=ex.steps.find(s=>s.title==='Numero di radici');assert.equal(Number(count?.expected),number,input);
 if(number)assert.ok(ex.solutionLatex,input);else assert.equal(ex.note,'Nessuna soluzione reale');
 if(ex.solutionLatex)katex.renderToString(ex.solutionLatex,{throwOnError:true,strict:false});
 for(const step of ex.steps)for(const latex of [step.operationLatex,step.formula,step.progressLatex].filter(Boolean) as string[])katex.renderToString(latex,{throwOnError:true,strict:false});
}
console.log(`PASS: ${roots.length} radici di indice positivo/negativo, dominio, identità, polinomi generali e LaTeX.`);

