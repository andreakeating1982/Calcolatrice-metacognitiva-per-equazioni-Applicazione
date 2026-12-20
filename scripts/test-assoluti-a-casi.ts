/* Valori assoluti per casi con attese indipendenti, dati sintetici. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';
const finite:[string,string[]][]=[
 ['|x-1|+|x+1|=4',['-2','2']],
 ['|x|+|x-2|=4',['-1','3']],
 ['|x|+|x-1|=2*x',['1/2']],
 ['(|x|)^2=4',['-2','2']],
 ['|x|*|x-1|=0',['0','1']],
 ['|x|+|x-2|=1',[]],
 ['|x|+|x-1|+|x+1|=5',['-5/3','5/3']],
];
for(const [s,expected] of finite){
 const ex=buildEquation(s);assert.match(ex.family,/valori assoluti per casi/,s);
 assert.equal(ex.answers.length,expected.length,`${s}: ${ex.answers} / ${ex.solutionLatex}`);
 for(const v of expected)assert.ok(ex.answers.some(r=>numericAnswer(r,v)==='correct'),`${s}: manca ${v}`);
 for(const step of ex.steps){assert.ok(step.operationLatex&&step.progressLatex,`${s}: ${step.title}`);if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct');else assert.ok(step.options?.includes(step.expected));for(const tex of [step.operationLatex,step.progressLatex,step.formula])if(tex)katex.renderToString(tex,{throwOnError:true,strict:false});}
}
for(const s of ['|x-1|+|x+1|=2','|x|+|x-2|=2','(|x|)^2=x^2','0*|x|=0']){
 const ex=buildEquation(s);assert.match(ex.family,/per casi/,s);assert.match(ex.solutionLatex||'',/mathbb\{R\}/,s);katex.renderToString(ex.solutionLatex!,{throwOnError:true,strict:false});
}
for(const s of ['|x|/x=1','|x|+sqrt(x)=1','|x|+|x-1|+|x-2|+|x-3|=5'])assert.throws(()=>buildEquation(s),s);
console.log(`PASS: ${finite.length} equazioni con più valori assoluti, 4 insiemi con intervalli/identità e rifiuti sicuri.`);

