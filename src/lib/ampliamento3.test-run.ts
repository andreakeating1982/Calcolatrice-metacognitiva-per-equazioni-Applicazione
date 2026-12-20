import assert from 'node:assert/strict';
import {buildEquation,numericAnswer,q,qText,add,sub,mul,div} from './equazioni';

function same(input:string,want:string[]) {
 const e=buildEquation(input);
 assert.equal(e.answers.length,want.length,`${input}: ottenuto ${e.answers}, atteso ${want}`);
 for(const value of want) assert.ok(e.answers.some(a=>numericAnswer(a,value)==='correct'),`${input}: manca ${value} in ${e.answers}`);
 for(const step of e.steps) {
  if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct',`${input} ${step.title}`);
  else assert.ok(step.options?.includes(step.expected),`${input} scelta non disponibile: ${step.title}`);
 }
 return e;
}
function distinct(a:string[]) {return a.filter((v,i)=>a.findIndex(u=>numericAnswer(u,v)==='correct')===i);}
for(const [input,want] of [
 ['sqrt(x+3)=sqrt(2*x)',['3']],
 ['sqrt(x-1)=sqrt(2*x+1)',[]],
 ['sqrt(x^2-1)=sqrt(3)',['2','-2']],
 ['sqrt(x^2-4)=sqrt(2*x)',['1+sqrt(5)']],
 ['|x-1|=|2*x+1|',['-2','0']],
 ['|x^2-1|=|x+1|',['2','-1','0']],
 ['2^(x^2-1)=8',['2','-2']],
 ['4^(x^2-1)=8^2',['2','-2']],
 ['log2(x^2-3)=1',['sqrt(5)','-sqrt(5)']],
 ['log2(x^2-3)=log2(x+1)',['(1/2)+(1/2)*sqrt(17)']],
 ['log4(x)=1/2',['2']],
 ['log8(x)=2/3',['4']],
 ['log16(x)=-1/2',['1/4']],
 ['(x^3-x)/(x-1)=0',['0','-1']],
 ['1/(x^3-x)=0',[]],
] as [string,string[]][]) {same(input,want);console.log('PASS',input);}
for(const input of ['|x-1|=|x-1|','|x+1|=|-x-1|'])assert.equal(buildEquation(input).note,'Tutti i numeri reali',input);
// Questi casi erano rifiutati nella prima versione; ora hanno un percorso
// di isolamento esatto. Verifico l'esito, non soltanto che non lancino errori.
assert.equal(buildEquation('sqrt(x^3+1)=sqrt(x)').note,'Nessuna soluzione reale');
assert.match(buildEquation('log4(x)=1/17').solutionLatex||'',/sqrt\[17\]/);
assert.match(buildEquation('log2(x^3)=1').solutionLatex||'',/operatorname\{radice\}/);
assert.match(buildEquation('2^(x^3)=8').solutionLatex||'',/operatorname\{radice\}/);
assert.match(buildEquation('sqrt(x)=sqrt(x)').solutionLatex||'',/x\\ge0/);
assert.equal(buildEquation('1/(x^3+x+1)=0').note,'Nessuna soluzione reale');
assert.equal(buildEquation('1/(x^7-1)=0').note,'Nessuna soluzione reale');
const domain=buildEquation('1/(x^3-x)=0');
assert.ok(domain.steps.some(s=>s.title.includes('ricerca degli zeri')));
assert.ok(domain.steps.some(s=>s.expected==='Li escludo dalle soluzioni'));
for(const input of ['log4(x)=1/2','log8(x)=2/3'])assert.match(buildEquation(input).steps.find(s=>s.title==='Calcolo la potenza')?.formula||'',/sqrt/);

let twoRoots=0;
for(let a=-3;a<=3;a++)for(let b=-2;b<=3;b++)for(let c=-3;c<=3;c++){
 const input=`sqrt(x+(${a}))=sqrt((${b})*x+(${c}))`;
 if(b===1&&a===c){assert.match(buildEquation(input).solutionLatex||'',/\\ge0/,input);continue;}
 const x=b===1?null:div(q(c-a),q(1-b));
 const expected=x&&add(x,q(a)).n>=0n?[qText(x)]:[];
 same(input,expected);twoRoots++;
}
let doubleAbs=0;
for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(let c=-2;c<=2;c++)for(let d=-2;d<=2;d++){
 const input=`|(${a})*x+(${b})|=|(${c})*x+(${d})|`;
 if((a===c&&b===d)||(a===-c&&b===-d)){assert.equal(buildEquation(input).note,'Tutti i numeri reali',input);continue;}
 const expected:string[]=[];if(a!==c)expected.push(qText(div(q(d-b),q(a-c))));if(a!==-c)expected.push(qText(div(q(-d-b),q(a+c))));
 same(input,distinct(expected));doubleAbs++;
}
let expo=0,logs=0;
for(let s=-5;s<=5;s++)for(let n=-3;n<=5;n++){
 const t=n-s, input=`2^(x^2+(${s}))=2^(${n})`;
 const expected=t<0?[]:t===0?['0']:[`sqrt(${t})`,`-sqrt(${t})`];same(input,expected);expo++;
 const pow=n>=0?q(2n**BigInt(n)):q(1n,2n**BigInt(-n)),v=sub(pow,q(s));
 const logInput=`log2(x^2+(${s}))=(${n})`;
 const logExpected=v.n<0n?[]:v.n===0n?['0']:[`sqrt(${qText(v)})`,`-sqrt(${qText(v)})`];same(logInput,logExpected);logs++;
}
let logPair=0;
for(let r1=-3;r1<=3;r1++)for(let r2=-3;r2<=3;r2++)for(let c=-3;c<=3;c++){
 const a=r1+r2,k=r1*r2+c,input=`log2(x^2+(${k}))=log2((${a})*x+(${c}))`;
 const expected=distinct([r1,r2].filter(x=>a*x+c>0).map(String));same(input,expected);logPair++;
}
let rational=0;
for(let r1=-2;r1<=2;r1++)for(let r2=-2;r2<=2;r2++)for(let r3=-2;r3<=2;r3++)for(let pole=-2;pole<=2;pole++){
 const input=`((x-(${r1}))*(x-(${r2}))*(x-(${r3})))/(x-(${pole}))=0`;
 const expected=distinct([r1,r2,r3].filter(x=>x!==pole).map(String));same(input,expected);rational++;
}
let denom=0;
for(let r1=-2;r1<=2;r1++)for(let r2=-2;r2<=2;r2++)for(let r3=-2;r3<=2;r3++){
 const input=`1/((x-(${r1}))*(x-(${r2}))*(x-(${r3})))=0`;same(input,[]);denom++;
}
console.log(`PASS ampliamento: ${twoRoots} due radicali, ${doubleAbs} due valori assoluti, ${expo} esponenziali, ${logs+logPair} logaritmi, ${rational+denom} fratte; identità e rifiuti inclusi.`);

