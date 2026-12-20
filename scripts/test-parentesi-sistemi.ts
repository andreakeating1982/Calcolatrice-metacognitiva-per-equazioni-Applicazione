/* Regressione della leggibilità: si semplifica il LaTeX GENERATO, non la
 * trascrizione dello studente. I confronti sono esatti e indipendenti dalla
 * grafia; si conservano parentesi necessarie per somme e potenze negative. */
import assert from 'node:assert/strict';
import katex from 'katex';
import { buildEquation, numericAnswer, systemCertificate } from '../src/lib/equazioni';

const original = buildEquation('x+2y=0;x-y=-1');
assert.equal(original.steps.find(s=>s.title==='Elimino la potenza di y')?.progressLatex,'2y+x=0');
assert.equal(original.steps.find(s=>s.title==='Coppia 1 · y')?.operationLatex,String.raw`2y-\frac{2}{3}=0`);
const negative = buildEquation('x^2+y^2=5;x^2-y^2=3');
const negatives = negative.steps.filter(s=>/Coppia .* · y/.test(s.title)&&s.operationLatex?.includes('-2'));
assert(negatives.length>0);
for(const step of negatives)assert.match(step.operationLatex!,/\\left\(-2\\right\)\^\{2\}/,'La base negativa al quadrato deve conservare le parentesi');

// Costruiamo un atteso separato direttamente dai coefficienti del certificato.
const polynomial = (coeff:string[],x:string) => coeff.map((v,i)=>`(${v})*(${x})^${i}`).join('+') || '0';
const twoVariables = (coeff:string[],x:string,y:string) => [
 `(${coeff[0]})`,`(${coeff[1]})*(${x})`,`(${coeff[2]})*(${y})`,
 `(${coeff[3]})*(${x})^2`,`(${coeff[4]})*(${x})*(${y})`,`(${coeff[5]})*(${y})^2`,
].join('+');
let comparisons=0;
for(const input of [
 'x+2y=0;x-y=-1', 'x+y=3;x-y=1', 'x+y=1/3;x-y=1',
 '-x+2y=-1;x-y=1', 'x^2+y^2=5;x-y=1', 'x^2+y^2=5;x^2-y^2=3',
 'x*y+y=2;x=1', 'x*y+y=0;x+2=0', 'x*y-y=0;x=2',
 'x^2+y^2=1;x^2-y^2=0',
]){
 const exercise=buildEquation(input),certificate=systemCertificate(input);
 for(let i=0;i<exercise.steps.length;i++){
  const step=exercise.steps[i];
  if(!/Coppia .* · y/.test(step.title))continue;
  const x=exercise.steps[i-1].expected, latex=step.operationLatex!;
  assert(latex.endsWith('=0'),`${input}: ${latex}`);
  katex.renderToString(latex,{throwOnError:true,strict:false});
  const l=polynomial(certificate.L,x), k=polynomial(certificate.K,x);
  const zero=numericAnswer(l,'0')==='correct';
  for(const y of ['-2','0','1/3']){
   // Se L=0, la pagina usa F (o G se F è indipendente da y), non Ly+K.
   const b=`(${certificate.f[2]})+(${certificate.f[4]})*(${x})`;
   const expected=zero
    ? twoVariables(certificate.kind==='quadratic'||numericAnswer(b,'0')!=='correct'?certificate.f:certificate.g,x,y)
    : `(${l})*(${y})+(${k})`;
   const shown=latex.slice(0,-2).replace(/y/g,`(${y})`);
   assert.equal(numericAnswer(shown,expected),'correct',`${input}: ${latex}, x=${x}, y=${y}, atteso=${expected}`);
   comparisons++;
  }
 }
}
const grouped=buildEquation('x*y+y=0;x+2=0').steps.find(s=>/Coppia .* · y/.test(s.title));
assert(grouped?.operationLatex?.includes(String.raw`\left(-2+1\right)y`),'Una somma usata come coefficiente resta fra parentesi');
console.log(`PASS parentesi: esempio richiesto, segni e potenze, coefficienti composti e ${comparisons} confronti esatti.`);

