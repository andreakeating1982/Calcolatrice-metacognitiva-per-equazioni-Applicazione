/* Genera casi sintetici per il controllo esatto indipendente in SymPy. */
import {writeFileSync} from 'node:fs';
import {buildEquation} from '../src/lib/equazioni';
let seed=87231;
function pick(min:number,max:number){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return min+((seed>>>8)%(max-min+1))}
const inputs:{input:string,domain:'real'|'complex'}[]=[];
for(let i=0;i<240;i++){
 const a=pick(1,3)*(pick(0,1)?1:-1),b=pick(-4,4),c=pick(1,3)*(pick(0,1)?1:-1);
 const d=pick(-4,4),e=pick(1,4)*(pick(0,1)?1:-1),f=pick(-4,4),den=pick(2,7);
 inputs.push({input:`(${a}*x+(${b}))*(${c}*x+(${d}))=(${e}*x+(${f}))/${den}`,domain:'real'});
}
for(const input of [
 '(x^2-1)/2=(5*x-5)/4', 'x/2+1/3=x/3+2/5', '(2*x+4)/6=3/9',
 '(a*x+b)/2=(a+2)/3','(a+1)*x=2','a*(x+1)=b',
 '(x+1)/2+y/3=2;x-y=1','(2*x-y)/3=1;x+2*y=4','x/2+y/3=1;x-y=0',
])inputs.push({input,domain:'real'});
for(const input of ['x*i*i+y=0;x-y=1','x*i^2+y=0;x-y=1','(x+i)^2+y=1;x-y=0'])inputs.push({input,domain:'complex'});
const rows=[];
for(const item of inputs){
 const exercise=buildEquation(item.input,item.domain),i=exercise.steps.findLastIndex(s=>/Preparazione.*scrivo la forma normale/i.test(s.title));
 if(i<0)throw Error(`Manca la forma normale preparata: ${item.input}`);
 rows.push({...item,normal:exercise.steps[i].progressLatex,numbers:exercise.steps.slice(0,i).filter(s=>s.kind==='number').map(s=>({operation:s.operationLatex,expected:s.expected,title:s.title}))});
}
writeFileSync('/tmp/widget-forma-normale-indipendente.json',JSON.stringify(rows));
console.log(`Generati ${rows.length} casi sintetici per il confronto SymPy.`);

