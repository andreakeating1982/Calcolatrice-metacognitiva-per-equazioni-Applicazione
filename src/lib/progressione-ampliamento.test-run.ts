import assert from 'node:assert/strict';
import katex from 'katex';
import { buildEquation, numericAnswer } from './equazioni';

/** Converte solo il sottoinsieme aritmetico LaTeX usato nei box numerici.
 * Serve al collaudo: non viene usato per verificare la risposta dell'alunno. */
function latexToNumber(input:string):string {
 const slash=String.fromCharCode(92);
 const s=input.replaceAll(slash+'left','').replaceAll(slash+'right','');let i=0;
 function group():string {
  assert.equal(s[i],'{',`Gruppo mancante: ${s}`);i++;let out='';
  while(i<s.length&&s[i]!=='}')out+=piece();
  assert.equal(s[i],'}',`Gruppo incompleto: ${s}`);i++;return out;
 }
 function piece():string {
  if(s.startsWith(slash+'dfrac',i)||s.startsWith(slash+'frac',i)){
   i+=s.startsWith(slash+'dfrac',i)?6:5;const a=group(),b=group();return `((${a})/(${b}))`;
  }
  if(s.startsWith(slash+'sqrt',i)){i+=5;return `sqrt(${group()})`;}
  if(s.startsWith(slash+'cdot',i)){i+=5;return '*';}
  if(s[i]==='^'&&s[i+1]==='{'){i++;return `^(${group()})`;}
  const c=s[i++];if(!'0123456789x()+-*/^. ,|'.includes(c))throw Error(`Simbolo LaTeX inatteso ${c}: ${s}`);return c;
 }
 let result='';while(i<s.length)result+=piece();return result;
}
function assertNumberOperation(latex:string, expected:string, label:string) {
 const expression=latexToNumber(latex);
 const inside=expression.startsWith('|')&&expression.endsWith('|')?expression.slice(1,-1):null;
 let verdict=inside===null?numericAnswer(expression,expected):
  numericAnswer(inside,expected)==='correct'?'correct':numericAnswer(`-(${inside})`,expected);
 // Le risposte non accettano potenze frazionarie come input, quindi confronto
 // in modo esatto val^denominatore = base^numeratore per questa operazione.
 if(verdict==='unverifiable'){
  const header=latex.match(/^\((\d+)\)\^\{(-?)(.+)\}$/),slash=String.fromCharCode(92);
  if(header&&header[3].startsWith(slash+'frac{')){
   const digits=header[3].slice((slash+'frac').length).replaceAll('{',' ').replaceAll('}',' ').trim().split(/\s+/);
   if(digits.length===2&&digits.every(v=>/^\d+$/.test(v)))
    verdict=numericAnswer(`(${expected})^(${digits[1]})`,`(${header[1]})^(${header[2]}${digits[0]})`);
  }
 }
 assert.equal(verdict,'correct',`${label}: ${latex} non corrisponde a ${expected}`);
}
function inspectSteps(input:string) {
 const ex=buildEquation(input);
 for(const s of ex.steps){
  assert(s.operationLatex,`${input}, ${s.title}: operazione mancante`);
  assert(s.progressLatex,`${input}, ${s.title}: progressione mancante`);
  assert.doesNotThrow(()=>katex.renderToString(s.operationLatex!,{throwOnError:true}),`${input}, ${s.title}: operazione LaTeX`);
  assert.doesNotThrow(()=>katex.renderToString(s.progressLatex!,{throwOnError:true}),`${input}, ${s.title}: progressione LaTeX`);
  if(s.kind==='number'&&s.operationLatex===s.solvedLeftLatex)assertNumberOperation(s.operationLatex!,s.expected,`${input}: ${s.title}`);
 }
 return ex;
}

function roots(input:string, expected:string[]) {
 const exercise=buildEquation(input);
 assert.equal(exercise.answers.length, expected.length, `${input}: ${exercise.answers.join(',')}`);
 for(const value of expected) assert(exercise.answers.some(a=>numericAnswer(a,value)==='correct'),`${input}: manca ${value}`);
 for(const step of exercise.steps) {
  if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct',`${input}: ${step.title}`);
  else assert(step.options?.includes(step.expected),`${input}: scelta ${step.title}`);
 }
 return exercise;
}
const tests:[string,string[]][]=[
 ['(x^2-2)*(x^2+x-1)=0',['sqrt(2)','-sqrt(2)','(-1+sqrt(5))/2','(-1-sqrt(5))/2']],
 ['(x^2-2)(x^2-3)(x^2+1)=0',['sqrt(2)','-sqrt(2)','sqrt(3)','-sqrt(3)']],
 ['(x^2+x-1)^2*(x^2+1)=0',['(-1+sqrt(5))/2','(-1-sqrt(5))/2']],
 ['0=(x^2-2)*(x^2+1)',['sqrt(2)','-sqrt(2)']],
 ['sqrt(x)=x^2',['0','1']],
 ['sqrt(x^2+1)=x^2-1',['sqrt(3)','-sqrt(3)']],
 ['sqrt(x^3+1)=sqrt(x^2+1)',['0','1']],
 ['|x^3-x|=0',['0','1','-1']],
 ['|x^3-x|=|x^2-1|',['1','-1']],
 ['2^(x^3)=256',['2']],
 ['log2(x^3)=3',['2']],
];
for(const [input,want] of tests){const e=roots(input,want);console.log('PASS',input, e.family);}
assert.match(buildEquation('(x^2-2)*(x^2+x-1)=1').family,/isolamento esatto/);
const line=roots('2*x+3=7',['2']);
assert.equal(line.steps[0].operationLatex,'(2)-(0)');
assert.equal(numericAnswer(line.steps[0].operationLatex!,line.steps[0].expected),'correct');
assert.equal(line.steps[0].progressLatex,'(2)x+(3)=7');
assert.equal(line.steps[1].operationLatex,'(7)-(3)');
assert.equal(numericAnswer(line.steps[1].operationLatex!,line.steps[1].expected),'correct');
assert.equal(line.steps[1].progressLatex,'(2)x=4');
assert.equal(line.steps[2].progressLatex,'x=2');
assertNumberOperation(line.steps[2].operationLatex!,line.steps[2].expected,'Isolo la x');
const quad=roots('x^2-5*x+6=0',['2','3']);
for(const name of ['Calcolo b²','Calcolo 4ac','Calcolo il delta','Calcolo x₁','Calcolo x₂']) {
 const s=quad.steps.find(x=>x.title===name)!;assert(s.operationLatex && s.progressLatex,name);
 assertNumberOperation(s.operationLatex,s.expected,name);
}
assert.match(quad.steps.find(s=>s.title==='Calcolo b²')!.progressLatex!,/^\\Delta=/);
for(const input of [
 '2*x+3=7','x^2-5*x+6=0','x^2+1=0','x^4+2*x^2-3=0',
 'x^3+2*x^2+x+2=0','(x^2-2)*(x^2+x-1)=0',
 '1/(x-1)=1','1/(x^2+1)=0','(x-1)/(x-1)=1',
 'sqrt(x+3)=x-3','sqrt(x^3+1)=sqrt(x^2+1)',
 '|x+1|=3','|x^3-x|=|x^2-1|','|x|=|-x|',
 '2^x=0','2^(x+1)=8','2^x=(1/4)^(x-3)',
 'log4(x)=1/2','log8(x)=2/3','log16(x)=-1/2','log2(x^2-3)=log2(x+1)',
 'sin(2*x+1)=0','tan(-3*x+2)=1',
])inspectSteps(input);
console.log('PASS: operazioni numeriche esatte, KaTeX e pillole esplicite in tutte le famiglie testate.');

// Attese indipendenti costruite dalle identità algebriche dei prodotti.
let products=0;
for(let p=1;p<=12;p++)for(let q=1;q<=12;q++)if(p!==q){
 roots(`(x^2-(${p}))*(x^2-(${q}))=0`,[`sqrt(${p})`,`-sqrt(${p})`,`sqrt(${q})`,`-sqrt(${q})`]);products++;
}
let radicals=0,absolutes=0,powers=0,logs=0;
for(let c=-5;c<=5;c++){
 const expected:string[]=[];if(c>=0)expected.push('0');if(c>=-1)expected.push('1');
 roots(`sqrt(x^3+(${c}))=sqrt(x^2+(${c}))`,expected);radicals++;
}
for(let a=0;a<=8;a++){
 const candidates=[String(a),String(-a),'1','-1'];
 const expected=candidates.filter((v,i)=>candidates.indexOf(v)===i);
 roots(`|x^3-(${a*a})*x|=|x^2-(${a*a})|`,expected);absolutes++;
}
for(let n=-3;n<=3;n++){
 const power=n**3,number=power<0?`1/${2**(-power)}`:String(2**power);
 roots(`2^(x^3)=${number}`,[String(n)]);powers++;
 const solution=n<0?`1/${2**(-n)}`:String(2**n);
 roots(`log2(x^3)=${3*n}`,[solution]);logs++;
}
console.log(`PASS nuove tipologie: ${products} prodotti con radicali, ${radicals} coppie di radici, ${absolutes} valori assoluti, ${powers} esponenziali e ${logs} logaritmi con argomenti di grado superiore.`);

