import assert from 'node:assert/strict';
import {buildEquation,numericAnswer,q,div,neg,qText} from './equazioni';
const cases=[
 {input:'sin(x)=0',n:['1','0','0','0','1'],angle:'0',period:'π',tex:'x=k\\pi'},
 {input:'cos(2*x+1)=0',n:['2','1','-1/2','1/4','1/2'],angle:'π/2',period:'π',tex:'-\\frac{1}{2}+\\frac{1}{4}\\pi+\\frac{1}{2}k\\pi'},
 {input:'tan(-2*x+1)=1',n:['-2','1','1/2','-1/8','1/2'],angle:'π/4',period:'π',tex:'\\frac{1}{2}-\\frac{1}{8}\\pi+\\frac{1}{2}k\\pi'},
 {input:'sen(x)=-1',n:['1','0','0','-1/2','2'],angle:'−π/2',period:'2π',tex:'-\\frac{1}{2}\\pi+2k\\pi'},
 {input:'tg(x)=-1',n:['1','0','0','-1/4','1'],angle:'−π/4',period:'π',tex:'-\\frac{1}{4}\\pi+k\\pi'},
];
for(const c of cases){const e=buildEquation(c.input);const nums=e.steps.filter(s=>s.kind==='number');assert.deepEqual(nums.map(s=>s.expected),c.n,c.input);assert(e.steps.some(s=>s.expected===c.angle));assert(e.steps.some(s=>s.expected===c.period));assert(e.solutionLatex?.includes(c.tex),e.solutionLatex);console.log('OK',c.input,e.solutionLatex);}
assert.throws(()=>buildEquation('sin(x^2)=0'));
assert.match(buildEquation('sin(x)+1=0').solutionLatex||'',/-\\frac\{1\}\{2\}\\pi/);
assert.match(buildEquation('cos(x)=sin(x)').family,/seno e coseno/);
for(const s of ['sin(x)=1/2','tan(x)=2'])assert.match(buildEquation(s).family,/funzioni inverse/);
// Per ogni funzione e valore notevole, l'angolo noto e il periodo sono
// codificati separatamente; si controlla che isolando x si conservino
// coefficienti esatti e che il periodo sia positivo anche con a negativo.
const table: [string,number,number,number][]=[['sin',-1,-1,2],['sin',0,0,1],['sin',1,1,2],['cos',-1,2,2],['cos',0,1,1],['cos',1,0,2],['tan',-1,-1,1],['tan',0,0,1],['tan',1,1,1]];
let count=0;
for(const [fn,value,twiceAngle,period] of table)for(const a of [-3,-1,1,2,3])for(const b of [-2,-1,0,1,2]){
 const angle=fn==='tan'&&value!==0?q(twiceAngle,4):q(twiceAngle,2);
 const e=buildEquation(`${fn}((${a})*x+(${b}))=(${value})`),n=e.steps.filter(s=>s.kind==='number');
 const positive=div(q(period),q(Math.abs(a)));const expected=[q(a),q(b),div(neg(q(b)),q(a)),div(angle,q(a)),positive];
 assert.equal(n.length,5);for(let i=0;i<5;i++)assert.equal(numericAnswer(n[i].expected,qText(expected[i])),'correct',`${fn} ${value} ${a} ${b} passo ${i}`);count++;
}
console.log('PASS',count,'casi trigonometrici con coefficienti esatti.');

