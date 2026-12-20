/* Regressioni per l'estensione. I dati sono sintetici; nessuna IA o DB. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';
function inspect(s:string){
 const ex=buildEquation(s);assert.ok(ex.steps.length,s);
 for(const step of ex.steps){
  assert.ok(step.operationLatex&&step.progressLatex,`${s}: contesto/progressione assente ${step.title}`);
  if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct',`${s}: ${step.title} ${step.expected}`);
  else assert.ok(step.options?.includes(step.expected),`${s}: ${step.title}`);
  for(const tex of [step.formula,step.operationLatex,step.solvedLeftLatex,step.progressLatex])if(tex){try{katex.renderToString(tex,{throwOnError:true,strict:false});}catch(e){throw Error(`${s} ${step.title} LATEX ${tex}: ${String(e)}`)}}
 }
 if(ex.solutionLatex)katex.renderToString(ex.solutionLatex,{throwOnError:true,strict:false});
 return ex;
}
function roots(s:string,expected:string[]){const ex=inspect(s);assert.equal(ex.answers.length,expected.length,`${s}: ${ex.answers}, nota=${ex.note}`);for(const v of expected)assert.ok(ex.answers.some(r=>numericAnswer(v,r)==='correct'),`${s}: manca ${v}`);}
for(const [s,expected] of [
 ['2^x+1=9',['3']],['2^(x)+1=9',['3']],['2^x-3=5',['3']],
 ['3+2*sqrt(x+1)=7',['3']],['-2*sqrt(x)=-4',['4']],
 ['2*sqrt(x)=x',['0','4']],['2*sqrt(x)=-4',[]],
 ['2*|x-1|+3=9',['4','-2']],['3=2*abs(x-1)-3',['4','-2']],
 ['log2(x)+1=3',['4']],['2*log2(x)=log2(x)+3',['8']],
 ['0*log2(x)+2*log2(x)=0',['1']],
 ['-3*sin(x)+2=5',[]],['2^(2*x)+1=0',[]],
] as [string,string[]][])roots(s,expected);
for(const s of ['0*sqrt(x)=0','x*sqrt(x)=0','1/log2(x)=0','sin(x)=x','0*log2(x)=0',
 'sqrt(x)+y=1','sin(x)+cos(x)+y=0','sin(x)+Y=1','2^x+y=3'])assert.throws(()=>buildEquation(s),s);
for(const [s,expected] of [
 ['4^x-5*2^x+4=0',['0','2']],
 ['2^(2*x)-5*2^x+6=0',['1','\\ln']],
 ['2^(-x)+2^x=5/2',['-1','1']],
 ['2^(2*x)+3*2^x+2=0',[]],
 ['2^(2*x)-2*2^x+1=0',['0']],
 ['1/(2^x-1)=2^x/(2^x-1)',[]],
 ['(2^x-1)/(2^x-1)=1',['\\ne0']],
] as [string,string[]][]) {
 const ex=inspect(s);assert.match(ex.family,/sostituzione/,s);
 if(expected.length===0)assert.equal(ex.note,'Nessuna soluzione reale',s);
 else for(const fragment of expected)assert.ok((ex.solutionLatex||'').includes(fragment),`${s}: manca ${fragment} in ${ex.solutionLatex}`);
}
console.log('PASS: 14 equazioni con funzioni non isolate, 7 esponenziali per sostituzione, casi esclusi e LaTeX di ogni box.');

