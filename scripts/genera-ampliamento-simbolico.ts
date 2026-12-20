/* Generazione deterministica di casi sintetici per confronto indipendente. */
import {writeFileSync} from 'node:fs';
import katex from 'katex';
import {buildEquation,nonlinearParametricCertificate,extendedSystemCertificate} from '../src/lib/equazioni';
let seed=731829;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed;};
const small=()=>Number(rnd()%5)-2;
const records:any[]=[];
function check(input:string,kind:'param'|'system',domain:'real'|'complex'='real'){
 const exercise=buildEquation(input,domain);if(!exercise.solutionLatex)throw Error(`Manca il risultato: ${input}`);
 for(const latex of [exercise.solutionLatex,...exercise.steps.flatMap(s=>[s.operationLatex,s.progressLatex,s.formula])].filter(Boolean) as string[])
  katex.renderToString(latex,{throwOnError:true,strict:false});
 for(const step of exercise.steps)if(step.kind==='choice'&&!step.options?.includes(step.expected))throw Error(`Scelta errata: ${input}`);
 const certificate=kind==='param'?nonlinearParametricCertificate(input):extendedSystemCertificate(input);
 records.push({input,kind,domain,certificate,family:exercise.family});
}
for(const k of [1,2,3,4])for(let j=0;j<32;j++){
 const A=`a+(${small()})`,B=`b+(${small()})`,C=`a-b+(${small()})`;
 const expr=`(${A})*x^${2*k}+(${B})*x^${k}+(${C})`;
 const den=j%4===0?'(x-a)':j%4===1?'(a+1)':j%4===2?'((x-a)*(a+1))':'1';
 check(`(${expr})/(${den})=0`,'param',k===1&&j%3===0?'complex':'real');
}
for(let j=0;j<96;j++){
 const F=`(a+(${small()}))*y^2+(b+(${small()}))*x*y+(${small()})*y+(a+(${small()}))*x^2+(${small()})*x+(${small()})`;
 const G=`(b+(${small()}))*y^2+(a+(${small()}))*x*y+(${small()})*y+(b+(${small()}))*x^2+(${small()})*x+(${small()})`;
 const df=j%4===0?'(x-a)':'1',dg=j%4===1?'(b+1)':'1',extra=j%4===2?`; x-y=${small()}`:'';
 check(`(${F})/(${df})=0; (${G})/(${dg})=0${extra}`,'system',j%3===0?'complex':'real');
}
for(let j=0;j<60;j++){
 const n=2+j%2,m=2+j%3,vars=['x','y','z'].slice(0,n);
 const eqs=Array.from({length:m},(_,row)=>vars.map((v,col)=>`(${(row+col)%2?'a':'b'}+(${small()}))*${v}`).join('+')+`=${small()}`);
 if(j%4===0)eqs[0]=`(${eqs[0].split('=')[0]})/(a+1)=${eqs[0].split('=')[1]}`;
 check(eqs.join('; '),'system',j%3===0?'complex':'real');
}
for(const input of ['(x-a)/(x-a)=1; y=0','x/(x-a)=1; y=0',
 'a*x^2/(x-a)=0','(x-a)^0=x','a*x^4+b*x^2+c=0'])
 check(input,input.includes(';')?'system':'param');
const output='/home/user/widget-equazioni-check/nuovi-simbolici.json';
writeFileSync(output,JSON.stringify(records));console.log(`Generati ${records.length} percorsi con formule KaTeX: ${output}`);

