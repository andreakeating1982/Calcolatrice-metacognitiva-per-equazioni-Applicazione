import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';
import {equationToLatex} from '../src/lib/equationNotationLatex';

// Candidati noti e controllati indipendentemente con aritmetica intera esatta.
let checked=0;
for(let n=1;n<=99;n++)for(const negative of [false,true]){
 const exponent=negative?`-1/${n}`:`1/${n}`;
 for(const base of [-1n,0n,1n,2n]){
  if(negative&&base===0n)continue;
  const even=n%2===0, allowed=!(even&&base<0n);
  const notation=`(x)^(${exponent})=${base}`;
  const result=buildEquation(notation);
  const want=allowed ? (negative ? (base===1n?'1':base===-1n?'-1':`1/${base**BigInt(n)}`) : `${base**BigInt(n)}`) : null;
  assert.equal(result.answers.length, want===null?0:1,`${notation}: ${JSON.stringify(result.answers)}`);
  if(want!==null)assert.equal(numericAnswer(result.answers[0],want),'correct',`${notation} -> ${result.answers[0]} vs ${want}`);
  for(const s of result.steps){
   if(s.kind==='number')assert.equal(numericAnswer(s.expected,s.expected),'correct',`${notation}, ${s.title}: ${s.expected}`);
   else if(s.kind==='choice')assert(s.options?.includes(s.expected),`${notation}, ${s.title}`);
   for(const math of [s.operationLatex,s.progressLatex,s.formula])if(math)katex.renderToString(math,{throwOnError:true,strict:false});
  }
  katex.renderToString(equationToLatex(notation),{throwOnError:true,strict:false});
  checked++;
 }
}
for(const n of [9,16,33,98,99]){
 const positive=`(x+2)^(1/${n})=(2*x+1)^(1/${n})`;
 const negative=`(x+2)^(-1/${n})=(2*x+1)^(-1/${n})`;
 for(const input of [positive,negative]){
  const result=buildEquation(input);assert.equal(result.answers.length,1,input);
  assert.equal(numericAnswer(result.answers[0],'1'),'correct',input);
 }
}
assert.equal(numericAnswer('(8)^(1/99)','(8)^(1/99)'),'unverifiable'); // non potenza perfetta
assert.equal(numericAnswer(`(${2n**99n})^(1/99)`,'2'),'correct');
assert.equal(numericAnswer('(-1)^(1/99)','-1'),'correct');
assert.equal(numericAnswer('(0)^(-1/99)','1'),'unverifiable');
for(const input of ['(x)^(1/100)=1','(x)^(-1/100)=1','⁰√(x)=2'])assert.throws(()=>buildEquation(input),input);
console.log(`PASS ${checked} casi di radicali ±1…±99; parità, zero, reciprocità, notazione e controlli esatti.`);

