/* Verifica dei percorsi fratti generali, con dati fittizi. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation} from '../src/lib/equazioni';
const cases:[string,number|null][]=[
 ['1/(x^3+x+1)=0',0],
 ['(x^3+x+1)/(x^3+x+1)=0',0],
 ['(x^3+x+1)^2/(x^3+x+1)=0',0],
 ['((x^3+x+1)*(x^2-2))/(x^3+x+1)=0',2],
 ['((x^3+x+1)^2*(x^2-2))/(x^3+x+1)=0',2],
 ['(x^8-1)/(x^7-1)=0',1],
 ['(x^3+x+1)/(x^3+x+1)=1',null],
];
for(const [input,count] of cases){
 const ex=buildEquation(input);
 assert.match(ex.family,/fratta.*(?:isolamento|dominio esatto)/i,input);
 assert.ok(ex.steps.some(s=>/Condizioni di esistenza/.test(s.title)),input);
 if(count===null){assert.match(ex.solutionLatex||'',/\\ne0/,input)}
 else {
  const step=ex.steps.find(s=>s.title==='Numero di radici');
  assert.equal(Number(step?.expected),count,input);
  if(count===0)assert.equal(ex.note,'Nessuna soluzione reale',input);
  else assert.match(ex.solutionLatex||'',/radice/,input);
 }
 for(const s of ex.steps){if(s.kind==='choice')assert.ok(s.options?.includes(s.expected));
  for(const tex of [s.formula,s.operationLatex,s.solvedLeftLatex,s.progressLatex])if(tex)katex.renderToString(tex,{throwOnError:true,strict:false});}
 if(ex.solutionLatex)katex.renderToString(ex.solutionLatex,{throwOnError:true,strict:false});
}
console.log(`PASS: ${cases.length} fratte generali, condizioni originali, fattori vietati e molteplicità.`);

