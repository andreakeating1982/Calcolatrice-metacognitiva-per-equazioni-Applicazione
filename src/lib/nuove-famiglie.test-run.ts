import assert from 'node:assert/strict';
import {buildEquation,numericAnswer,q,sub,mul,div,qText} from './equazioni';
const examples:[string,string[]][]=[
 ['(x+1)/(x-1)=2',['3']],['1/x=1',['1']],['(x-1)/(x-1)=0',[]],
 ['1/(x^2-1)=1',['sqrt(2)','-sqrt(2)']],['1/(x^2+1)=0',[]],
 ['1/(x-1)+1/(x+1)=0',['0']],['sqrt(x+3)=x-3',['6']],['sqrt(x)=-1',[]],
 ['sqrt(2*x+3)=1',['-1']],['sqrt(x+1)=x',['1/2+(1/2)*sqrt(5)']],['sqrt(1-x)=-x',['-1/2-(1/2)*sqrt(5)']],['|x+1|=3',['2','-4']],['abs(x+1)=3',['2','-4']],
 ['|x|=-1',[]],['2^(x+1)=8',['2']],['2^(x)=2^(3-x)',['3/2']],
 ['4^x=2^(x+2)',['2']],['2^x=(1/4)^(x-3)',['2']],
 ['2^(x/2)=1',['0']],['2^x=0',[]],['2^(x)=1/4',['-2']],['(1/2)^(x)=8',['-3']],
 ['log2(x)=3',['8']],['log2(x+1)=3',['7']],['log2(x)=log2(2*x-1)',['1']],['log2(x)=log2(2*x)',[]],['log10(x+1)=-1',['-9/10']],
];
for(const [input,expected] of examples){
 const e=buildEquation(input);assert.equal(e.answers.length,expected.length,input);
 for(const v of expected)assert.ok(e.answers.some(a=>numericAnswer(v,a)==='correct'),`${input}: manca ${v} in ${e.answers}`);
 for(const s of e.steps.filter(s=>s.kind==='number'))assert.equal(numericAnswer(s.expected,s.expected),'correct',`${input}: ${s.title} ${s.expected}`);
 console.log('OK',input, '→',e.note||e.answers.join(', '));
}
for(const input of ['(x-1)/(x-1)=1','1/(1/(x-1))=x-1','0/(x-1)=0']){
 const e=buildEquation(input);assert.match(e.note||'',/tranne/);assert.match(e.note||'',/1/);console.log('OK identità con dominio',input,e.note);
}
for(const input of ['1/(x-x)=1','(-2)^x=1','x^0=1','0^0=1','(x-1)^0/(x+1)=1','log2(x)=log3(x)','log1(x)=1']){
 assert.throws(()=>buildEquation(input),input);console.log('RIFIUTO CORRETTO',input);
}
// Le funzioni non isolate ora hanno percorsi propri, con attese esatte.
for(const input of ['2^x+1=8','2^(x)+1=8'])assert.match(buildEquation(input).solutionLatex||'',/\\ln\(7\)/);
assert.equal(buildEquation('log2(x)+1=3').answers[0],'4');
// Quando il denominatore è quadratico, i due box specificano il segno
// della formula risolutiva: anche con coefficiente principale negativo.
for (const [input, expected] of [
  ['1/(x^2-1)=1', ['1','-1']],
  ['1/(-x^2+1)=1', ['-1','1']],
] as [string,string[]][]) {
  const domain=buildEquation(input).steps.filter(s=>s.title.startsWith('Condizioni di esistenza'));
  assert.equal(domain.length,2,input);
  domain.forEach((step,i)=>{assert.equal(numericAnswer(step.expected,expected[i]),'correct',input);assert.match(step.prompt,i===0?/segno più/:/segno meno/);assert.match(step.formula||'',/\\Delta=b\^\{2\}-4ac/);assert.match(step.formula||'',/\\frac/);});
}
// Attese indipendenti: (a*x+b)/(c*x+d)=k, comprese identità e radici escluse.
let fratte=0;
for(const a of [-2,-1,0,1,2])for(const b of [-1,0,1])for(const c of [-2,-1,1,2])for(const d of [-1,0,1])for(const k of [-1,0,1]){
 const e=buildEquation(`((${a})*x+(${b}))/((${c})*x+(${d}))=(${k})`);
 const coeff=sub(q(a),mul(q(k),q(c))),known=sub(mul(q(k),q(d)),q(b));
 if(coeff.n===0n){if(known.n===0n)assert.match(e.note||'',/tranne/);else assert.equal(e.note,'Nessuna soluzione reale');}
 else {const r=div(known,coeff),pole=div(q(-d),q(c));if(r.n===pole.n&&r.d===pole.d)assert.equal(e.answers.length,0);else {assert.equal(e.answers.length,1);assert.equal(numericAnswer(e.answers[0],qText(r)),'correct');}}fratte++;
}
let valori=0;
for(const a of [-3,-1,1,2,3])for(const b of [-2,-1,0,1,2])for(const c of [-2,0,1,3]){
 const e=buildEquation(`|(${a})*x+(${b})|=(${c})`);
 const expected=c<0?[]:[qText(div(q(c-b),q(a))),qText(div(q(-c-b),q(a)))].filter((v,i,arr)=>arr.indexOf(v)===i);
 assert.equal(e.answers.length,expected.length);for(const x of expected)assert.ok(e.answers.some(y=>numericAnswer(x,y)==='correct'));valori++;
}
console.log(`Nuove famiglie: ${fratte} casi fratti e ${valori} casi con valore assoluto, più esempi e rifiuti, tutti superati.`);

