/* Condizioni di dominio con radici isolate, casi esatti sintetici. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation} from '../src/lib/equazioni';
const examples:[string,number][]=[
 ['sqrt(x^3+1)=sqrt(x)',0],
 ['sqrt(x^3+1)=x',0],
 ['sqrt(x^3+1)=sqrt(x^2)',1],
 ['log2(x^3)=1',1],
 ['log2(x^3)=log2(x+2)',1],
 ['2^(x^3)=8',1],
 ['|x^3+1|=1',2],
 ['|x^3-2|=x',2],
];
for(const [input,count] of examples){
 const ex=buildEquation(input);assert.match(ex.family,/(isolamento|dominio esatto)/i,input);
 if(!count)assert.equal(ex.note,'Nessuna soluzione reale',input);
 else assert.equal((ex.solutionLatex?.match(/operatorname\{radice\}/g)||[]).length,count,`${input}: ${ex.solutionLatex}`);
 for(const st of ex.steps)for(const tex of [st.operationLatex,st.progressLatex,st.formula])if(tex)katex.renderToString(tex,{throwOnError:true,strict:false});
 if(ex.solutionLatex)katex.renderToString(ex.solutionLatex,{throwOnError:true,strict:false});
}
const log=buildEquation('log4(x)=1/17');assert.match(log.solutionLatex||'',/sqrt\[17\]/);
console.log(`PASS: ${examples.length} radici algebriche con dominio esatto, più logaritmo con esponente 1/17.`);

