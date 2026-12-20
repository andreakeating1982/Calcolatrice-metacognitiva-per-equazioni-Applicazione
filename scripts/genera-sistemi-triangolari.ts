import {writeFileSync} from 'node:fs';
import katex from 'katex';
import {buildEquation,triangularSystemCertificate} from '../src/lib/equazioni';
const records=[] as any[];
for(const n of [3,4,5,6,7,8])for(const m of [-1,0,1])for(const c of [-1,0,1]){
 const line=`y=(${m})*x+(${c})`,other=`(x^${n}+y-1)/(x-1)=0`,input=`${other}; ${line}`;
 const ex=buildEquation(input);if(!ex.solutionRows)throw Error(`Manca soluzione: ${input}`);
 for(const r of ex.solutionRows)katex.renderToString(r,{throwOnError:true,strict:false});
 records.push({input,certificate:triangularSystemCertificate(input)});
}
for(const input of ['x^3/(y-x)=0; y=x','y^3+x=1; y=x','(x^4-1)/(x-1)=0; y=2*x']){
 const ex=buildEquation(input);if(!ex.solutionRows)throw Error(input);
 records.push({input,certificate:triangularSystemCertificate(input)});
}
const path='/home/user/widget-equazioni-check/triangolari.json';writeFileSync(path,JSON.stringify(records));
console.log(`Generati ${records.length} sistemi triangolari con grado fino a 8: ${path}`);

