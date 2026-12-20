/* Sistemi di due coniche con coefficienti gaussiani, esclusivamente sintetici. */
import {writeFileSync} from 'node:fs';
import {buildEquation,gaussianSystemCertificate} from '../src/lib/equazioni';
let seed=21112026;const rand=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};
const integer=()=>rand(3)-1;
const gaussian=(a:number,b:number)=>`((${a})+(${b})*i)`;
const terms=['','*x','*y','*x^2','*x*y','*y^2'];
const records=[];
for(let j=0;j<160;j++){
 const f=Array.from({length:6},()=>[integer(),integer()]),g=Array.from({length:6},()=>[integer(),integer()]);
 f[5]=[0,1];g[3]=[1,0];
 const poly=(coeff:number[][])=>coeff.map(([a,b],i)=>`${gaussian(a,b)}${terms[i]}`).join('+');
 const input=`${poly(f)}=0;${poly(g)}=0`;
 try{const ex=buildEquation(input,'complex'),certificate=gaussianSystemCertificate(input);
  records.push({input,certificate,answers:ex.answers,solutionLatex:ex.solutionLatex||'',note:ex.note||''});
 }catch(error){records.push({input,error:(error as Error).message});}
}
writeFileSync('/tmp/widget-sistemi-gaussiani-generali.json',JSON.stringify(records));
console.log(`Generati ${records.length} sistemi generali in ℚ(i).`);

