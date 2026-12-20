/* Prova autonoma: radicando affine e secondo membro frazionario in Q. */
import assert from 'node:assert/strict';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';
import {normalizeKeyboardDisplayLive} from '../src/lib/keyboardNotation';
function abs(x:bigint){return x<0n?-x:x;}
function gcd(a:bigint,b:bigint){a=abs(a);b=abs(b);while(b){const r=a%b;a=b;b=r;}return a||1n;}
function rational(n:bigint,d:bigint){if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return [n/g,d/g] as const;}
const targets:[[bigint,bigint],string][]=[
 [[-3n,1n],'-3'],[[-1n,1n],'-1'],[[-1n,3n],'-1/3'],[[0n,1n],'0'],
 [[1n,3n],'1/3'],[[1n,1n],'1'],[[3n,2n],'3/2'],
];
let count=0;
for(let index=1;index<=99;index++)for(const negative of [false,true])for(const [[num,den],shown] of targets){
 const source=`(2*x+1)^(${negative?'-':''}1/${index})=(${shown})`;
 // Soluzione indipendente: 2x+1=b^n, oppure 2x+1=b^(−n).
 const invalid=(index%2===0&&num<0n)||(negative&&num===0n);
 const got=buildEquation(source);
 assert.equal(got.answers.length,invalid?0:1,source+' '+JSON.stringify(got.answers));
 if(!invalid){
  let a=num**BigInt(index),b=den**BigInt(index);
  if(negative)[a,b]=[b,a];
  const [n,d]=rational(a-b,2n*b);
  assert.equal(numericAnswer(got.answers[0],`${n}/${d}`),'correct',source+' -> '+got.answers[0]+` anziché ${n}/${d}`);
 }
 // Simula esattamente onChange e cursore: non solo copia/incolla.
 let live='',caret=0;
 for(const ch of source){const updated=normalizeKeyboardDisplayLive(live.slice(0,caret)+ch+live.slice(caret),caret+1);live=updated.value;caret=updated.caret;}
 const typed=buildEquation(live);
 assert.deepEqual(typed.answers,got.answers,`Digitazione ${source} -> ${live}`);
 count++;
}
console.log(`PASS ${count} equazioni affini con indici ±1…±99, frazioni, dominio e digitazione progressiva.`);

