/* Dataset sintetico deterministico per un controllo indipendente con SymPy. */
import {writeFileSync} from 'node:fs';
import {buildEquation,systemCertificate} from '../src/lib/equazioni';
let seed=20261114;
function rand(n:number):number{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;}
function coeff():number{return rand(5)-2;}
function polynomial(c:number[]):string{
 const vars=['','x','y','x^2','x*y','y^2'];
 return c.map((n,i)=>n===0?'':`${n<0?'-':'+'}${Math.abs(n)}${vars[i]?`*${vars[i]}`:''}`).join('').replace(/^\+/,'')||'0';
}
const records:unknown[]=[];let errors=0;
for(let i=0;i<360;i++){
 let f=Array.from({length:6},coeff),g=Array.from({length:6},coeff);
 // Una retta permette a SymPy di controllare anche la completezza esplicita.
 if(i<250){g[3]=g[4]=g[5]=0;if(!g[1]&&!g[2])g[1]=1;}
 if(i>=320&&i<340)g=f.map(n=>2*n); // rette/curve comuni e casi infiniti
 if(i>=340){f[2]=f[4]=f[5]=0;g[2]=g[4]=g[5]=0;}
 const input=`${polynomial(f)}=0;${polynomial(g)}=0`;
 for(const domain of ['real','complex'] as const){try{
  const result=buildEquation(input,domain),certificate=systemCertificate(input);
  records.push({input,domain,source:i<250?'lineare-quadratica':'generale',certificate,answers:result.answers,solutionLatex:result.solutionLatex||'',note:result.note||''});
 }catch(e){errors++;records.push({input,domain,error:(e as Error).message});}}
}
writeFileSync('/tmp/widget-sistemi-indipendenti.json',JSON.stringify(records));
console.log(`Generati ${records.length} casi, ${errors} rifiuti espliciti; dati fittizi.`);

