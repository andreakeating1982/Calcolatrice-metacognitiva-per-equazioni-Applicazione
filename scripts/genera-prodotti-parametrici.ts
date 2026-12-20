/* Campione riproducibile per un confronto indipendente, non dati reali. */
import {writeFileSync} from 'node:fs';
import katex from 'katex';
import {buildEquation,factoredParametricCertificate} from '../src/lib/equazioni';
const records:any[]=[];
function add(input:string,domain:'real'|'complex'){
 const exercise=buildEquation(input,domain);
 if(!/fattorizzata/i.test(exercise.family)||!exercise.solutionRows)throw Error(`Percorso errato: ${input}`);
 for(const row of exercise.solutionRows)katex.renderToString(row,{throwOnError:true,strict:false});
 records.push({input,domain,certificate:factoredParametricCertificate(input)});
}
for(const p of [-2,-1,1,2])for(const q of [-1,0,1])for(const v of [-1,0,1]){
 const first=`(${p}*a*x+${q}*b)`,second=`(x-c)`,third=`(x-(${v}))`;
 const denominator=(v===-1)?`/(x-c)`:(v===1)?`/(a-1)`:'';
 const input=`${first}*${second}*${third}${denominator}=0`;
 add(input,'real');if(q===0)add(input,'complex');
 const quadratic=`(${p}*a*x^2+b*x+(${q}))`;
 add(`${quadratic}*${second}*${third}=0`,'real');
 if(v===0)add(`${quadratic}*${second}*${third}=0`,'complex');
}
for(const input of ['(a*x+b)^3=0','a*(x-a)^2*(x-b)=0','(a*x+b)(x-c)(x-1)=0',
 '((a*x+b)*(x-c)*(x-1))/(x-c)=0','0=(a*x+b)*(x-c)*(x-1)',
 '((a*x+b)*(x-c)*(x-1))/(a+1)=0']){
 add(input,'real');add(input,'complex');
}
const path='/home/user/widget-equazioni-check/prodotti-parametrici.json';writeFileSync(path,JSON.stringify(records,null,2));
console.log(`Generati ${records.length} prodotti parametrici in ℝ/ℂ: ${path}`);

