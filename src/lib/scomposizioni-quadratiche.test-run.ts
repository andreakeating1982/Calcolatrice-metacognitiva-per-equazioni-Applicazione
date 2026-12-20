import assert from 'node:assert/strict';
import {buildEquation,numericAnswer,q,qText,sub,mul,div} from './equazioni';
function check(input:string, expected:string[]) {
 const e=buildEquation(input);
 assert.equal(e.answers.length, expected.length, `${input}: ${e.answers}`);
 for(const root of expected)assert.ok(e.answers.some(a=>numericAnswer(a,root)==='correct'),`${input}: ${root} non in ${e.answers}`);
 for(const s of e.steps.filter(s=>s.kind==='number'))assert.equal(numericAnswer(s.expected,s.expected),'correct',`${input}: ${s.title}`);
 return e;
}
const examples:[string,string[]][]=[
 ['x^3-3*x^2+2*x=0',['0','1','2']],
 ['(x-1)*(x-2)*(x-3)=0',['1','2','3']],
 ['(2*x-1)*(3*x+2)*(x-3)=0',['1/2','-2/3','3']],
 ['(x-1)^2*(x+2)=0',['1','-2']],
 ['(x+2)*(x^2+1)=0',['-2']],
 ['(x-1)*(x^2-2)=0',['1','sqrt(2)','-sqrt(2)']],
 ['x^3*(x-1)*(x^2-2)=0',['0','1','sqrt(2)','-sqrt(2)']],
 ['x^5-x=0',['0','1','-1']],
 ['(x-1)*(x+1)*(x-2)*(x+2)*(x-3)=0',['1','-1','2','-2','3']],
 ['sqrt(x^2+3)=x+1',['1']],
 ['sqrt(x^2+1)=x-1',[]],
 ['sqrt(x^2+1)=-1',[]],
 ['|x^2-1|=3',['2','-2']],
 ['|x^2-1|=x+1',['2','-1','0']],
 ['|x^2+1|=-1',[]],
 ['|x^2+1|=x^2+2',[]],
 ['4^x=8^(x-1)',['3']],
 ['2^x=(1/4)^(x-3)',['2']],
 ['(1/2)^(2*x+1)=8^(x-2)',['1']],
];
for(const [s,expected] of examples){check(s,expected);console.log('PASS',s);}
const zeroDivision=buildEquation('x^3-3*x^2+2*x=0').steps.find(s=>s.title.includes('coefficiente di x²'));
assert.equal(zeroDivision?.formula,'P(x)=xQ(x)');
// Uso la forma sviluppata per esercitare davvero la divisione sintetica;
// la forma già fattorizzata ora segue direttamente il prodotto nullo.
const negativeDivision=buildEquation('x^3+2*x^2+x+2=0').steps.find(s=>s.formulaLabel==='DIVISIONE TRA POLINOMI');
assert.equal(negativeDivision?.formula,'P(x)=(x+2)Q(x)');
// Forme precedentemente escluse, ora verificate tramite isolamento e dominio.
assert.equal(buildEquation('sqrt(x^3+1)=x').note,'Nessuna soluzione reale');
assert.equal((buildEquation('|x^3+1|=1').solutionLatex?.match(/operatorname\{radice\}/g)||[]).length,2);
for(const input of ['x^3+x+1=0','x^7-x^2+1=0'])assert.match(buildEquation(input).family,/isolamento esatto/);
let count=0;
for(const a of [-2,-1,1,2])for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++)for(let w=-2;w<=2;w++){
 const roots=[...new Set([u,v,w])].map(String);
 check(`(${a})*(x-(${u}))*(x-(${v}))*(x-(${w}))=0`,roots);count++;
}
// sqrt(x²+k)=x+b: l'unico candidato è (k-b²)/(2b),
// accettato soltanto se x+b >= 0; la condizione è determinata indipendentemente.
let radicali=0;
for(const b of [-3,-2,-1,1,2,3])for(let k=-5;k<=8;k++){
 const r=div(sub(q(k),mul(q(b),q(b))),q(2*b));
 // Non si usa approssimazione per il segno di x+b.
 const rhs=sub(r,q(-b));
 check(`sqrt(x^2+(${k}))=x+(${b})`,rhs.n>=0n?[qText(r)]:[]);radicali++;
}
let assoluti=0;
for(let s=-4;s<=5;s++)for(let t=-3;t<=5;t++){
 const roots:string[]=[];
 if(t>=0)for(const v of [s+t,s-t])if(v>=0){for(const root of (v===0?['0']:[`sqrt(${v})`,`-sqrt(${v})`]))if(!roots.some(r=>numericAnswer(r,root)==='correct'))roots.push(root);}
 check(`|x^2-(${s})|=(${t})`,roots);assoluti++;
}
function powerOfTwo(n:number):string {return n>0?String(2**n):`(1/${2**(-n)})`;}
let esponenziali=0;
for(const p of [-4,-3,-2,-1,1,2,3,4])for(const r of [-4,-3,-2,-1,1,2,3,4])if(p!==r){
 for(const a of [-2,-1,1,2])for(const c of [-2,-1,1,2])for(const b of [0,1]){
  const d=1,coefficient=p*a-r*c,constant=r*d-p*b;
  const input=`${powerOfTwo(p)}^(${a}*x+(${b}))=${powerOfTwo(r)}^(${c}*x+(${d}))`;
  const ex=buildEquation(input);
  if(coefficient===0)assert.equal(ex.note,constant===0?'Tutti i numeri reali':'Nessuna soluzione reale',input);
  else check(input,[qText(q(constant,coefficient))]);
  esponenziali++;
 }
}
console.log(`Superati ${count} prodotti cubici, ${radicali} radicandi quadratici, ${assoluti} valori assoluti quadratici e ${esponenziali} esponenziali con basi diverse, più esempi e rifiuti.`);

