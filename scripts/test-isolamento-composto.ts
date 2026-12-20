/* Casi sintetici: isolamento esatto in sostituzioni esponenziali e casi di segno. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';

const examples:[string,RegExp,number][]=[
 ['8^x+2^x=1',/esponenziale.*isolamento esatto/i,1],
 ['8^x+2^x=-1',/esponenziale.*isolamento esatto/i,0],
 ['8^x-3*4^x+1=0',/esponenziale.*isolamento esatto/i,2],
 ['(8^x+2^x-1)/(8^x+2^x-1)=0',/esponenziale.*isolamento esatto/i,0],
 ['|x|^3+|x|=1',/valori assoluti per casi/i,2],
 ['|x|^3+|x|=-1',/valori assoluti per casi/i,0],
 ['|x|^3+|x|=0',/valori assoluti per casi/i,1],
];
for(const [input,family,count] of examples){
 const ex=buildEquation(input);assert.match(ex.family,family,input);
 if(count===0)assert.equal(ex.note,'Nessuna soluzione reale',`${input}: ${ex.solutionLatex}`);
 else if(ex.solutionLatex){
  const isolated=(ex.solutionLatex.match(/operatorname\{radice\}/g)||[]).length;
  assert.equal(isolated,count,`${input}: ${ex.solutionLatex}`);
 } else assert.equal(ex.answers.length,count,`${input}: ${ex.answers}`);
 for(const step of ex.steps){
  assert.ok(step.operationLatex&&step.progressLatex,`${input}: ${step.title}`);
  if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct',`${input}: ${step.title}`);
  else assert.ok(step.options?.includes(step.expected),`${input}: ${step.title}`);
  for(const tex of [step.operationLatex,step.solvedLeftLatex,step.progressLatex,step.formula])
   if(tex)katex.renderToString(tex,{throwOnError:true,strict:false});
 }
 if(ex.solutionLatex)katex.renderToString(ex.solutionLatex,{throwOnError:true,strict:false});
 console.log(`PASS ${input}: ${count} soluzioni; ${ex.steps.length} box`);
}

