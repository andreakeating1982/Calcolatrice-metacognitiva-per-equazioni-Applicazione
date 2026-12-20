/* Genera dati sintetici per il confronto indipendente con SymPy. */
import {writeFileSync} from 'node:fs';
import {buildEquation} from '../src/lib/equazioni';
const out:unknown[]=[];
for(let a=-3;a<=3;a++)for(const b of [-3,-2,-1,1,2,3]){
 for(const kind of ['exponential','absolute'] as const){
  const input=kind==='exponential'?`8^x+(${a})*2^x+(${b})=0`:`|x|^3+(${a})*|x|+(${b})=0`;
  try{
   const ex=buildEquation(input);
   out.push({kind,a,b,input,family:ex.family,note:ex.note??null,answers:ex.answers,answerLatex:ex.answerLatex,solution:ex.solutionLatex??null});
  }catch(error){out.push({kind,a,b,input,error:String(error)});}
 }
}
writeFileSync('/tmp/risultati-equazioni-composte.json',JSON.stringify(out));

