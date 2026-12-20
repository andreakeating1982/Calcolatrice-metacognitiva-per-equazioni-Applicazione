import {buildEquation,numericAnswer} from './equazioni';
import assert from 'node:assert/strict';
for(const [s,sol] of [['2*x+1=5',['2']],['x^2-4=0',['2','-2']],['x^4-5*x^2+4=0',['2','-2','1','-1']],['x^2-2=0',['sqrt(2)','-sqrt(2)']],['x^4-5*x^2+6=0',['sqrt(3)','-sqrt(3)','sqrt(2)','-sqrt(2)']],['x^6-9*x^3+8=0',['2','1']]] as [string,string[]][]) {const e=buildEquation(s); assert.deepEqual(e.answers,sol, s); for(const step of e.steps.filter(s=>s.kind==='number'))assert.equal(numericAnswer(step.expected,step.expected),'correct'); console.log('OK',s,e.steps.length);}
assert.equal(buildEquation('0*x=0').note,'Tutti i numeri reali');assert.equal(buildEquation('0*x=1').note,'Nessuna soluzione reale');assert.equal(buildEquation('x^2+1=0').note,'Nessuna soluzione reale');
assert.equal(numericAnswer('sqrt(8)/2','sqrt(2)'),'correct');assert.equal(numericAnswer('4/2','2'),'correct');assert.equal(numericAnswer('sqrt(3)','sqrt(2)'),'wrong');
assert.match(buildEquation('x^3+x+1=0').family,/isolamento esatto/);
for (const s of ['x*(x+1)=3*x=0','sin(x)=x']) {assert.throws(()=>buildEquation(s));console.log('NON SUPPORTATO',s);}
console.log('Tutti i controlli superati.');



// Confronto con radici intere note, anche con a negativo; prova di completezza
// indipendente dalla sostituzione delle sole radici prodotte.
for (const a of [-3,-1,1,2,4]) for (let u=-4;u<=4;u++) for(let v=-4;v<=4;v++) {
  const b=-a*(u+v), c=a*u*v;
  const e=buildEquation(`${a}*x^2+(${b})*x+(${c})=0`);
  const expected=[...new Set([String(u),String(v)])].sort();
  assert.deepEqual([...e.answers].sort(),expected,`${a},${u},${v}`);
}
const fractional=buildEquation('4*x^2-8*x-1=0');
assert.deepEqual(fractional.answers,['1+(1/2)*sqrt(5)','1-(1/2)*sqrt(5)']);
for(const s of fractional.steps.filter(x=>x.kind==='number')) assert.equal(numericAnswer(s.expected,s.expected),'correct');
assert.equal(numericAnswer('1-0,5*sqrt(5)','1-(1/2)*sqrt(5)'),'correct');
console.log('Controlli supplementari: 405 quadratiche a radici intere e radicali frazionari.');

