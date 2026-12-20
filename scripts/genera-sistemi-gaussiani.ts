/* Campione deterministico di coniche e rette in ℚ(i), dati sintetici. */
import {writeFileSync} from 'node:fs';
import {buildEquation} from '../src/lib/equazioni';
let seed=18831114;const rand=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};
const integer=()=>rand(3)-1;
const gaussian=(a:number,b:number)=>`((${a})+(${b})*i)`;
const terms=['','*x','*y','*x^2','*x*y','*y^2'];
const records=[];
for(let j=0;j<160;j++){
 const coefficients=Array.from({length:6},()=>[integer(),integer()]);
 const f=coefficients.map(([a,b],i)=>`${gaussian(a,b)}${terms[i]}`).join('+');
 const g=[gaussian(integer(),integer()),`${gaussian(integer(),integer())}*x`,'(1+i)*y'].join('+');
 const input=`${f}=0;${g}=0`;
 try{const ex=buildEquation(input,'complex');
  records.push({input,answers:ex.answers,note:ex.note||'',solutionLatex:ex.solutionLatex||'',steps:ex.steps.map(s=>({title:s.title,expected:s.expected,operationLatex:s.operationLatex||'',progressLatex:s.progressLatex||''}))});
 }catch(error){records.push({input,error:(error as Error).message});}
}
writeFileSync('/tmp/widget-sistemi-gaussiani.json',JSON.stringify(records));
console.log(`Generati ${records.length} sistemi in ℚ(i).`);

