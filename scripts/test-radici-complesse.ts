/* Radici quadrate complesse riconducibili a radicali quadratici esatti. */
import assert from 'node:assert/strict';
import {complexAnswer} from '../src/lib/equazioni';
const equal:[string,string][]=[
 ['sqrt(i)','sqrt(2)*(1+i)/2'],
 ['sqrt(-i)','sqrt(2)*(1-i)/2'],
 ['sqrt(3+4*i)','2+i'],
 ['sqrt(-3+4*i)','1+2*i'],
 ['sqrt(-3-4*i)','1-2*i'],
 ['sqrt(8+6*i)','3+i'],
 ['sqrt(-8+6*i)','1+3*i'],
 ['sqrt(-4)','2*i'],
];
for(const [a,b] of equal){assert.equal(complexAnswer(a,b),'correct',`${a} = ${b}`);assert.equal(complexAnswer(b,a),'correct',`${b} = ${a}`);}
assert.equal(complexAnswer('sqrt(i)','i'),'wrong');
assert.equal(complexAnswer('sqrt(2+2*i)','sqrt(2+2*i)'),'unverifiable');
console.log(`PASS ${equal.length} radici gaussiane, confronto esatto e rifiuto delle annidate non verificabili.`);

