import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';
const cases:[string,string[]][]=[
 ['sqrt(sqrt(x))=2',['16']],
 ['sqrt(abs(x))=2',['4','-4']],
 ['sqrt(|x-1|)=2',['5','-3']],
 ['abs(sqrt(x)-1)=2',['9']],
 ['sqrt(log2(x))=2',['16']],
 ['sqrt(2+log2(x))=2',['4']],
 ['log2(sqrt(x+1))=2',['15']],
 ['ln(sqrt(x+1))=0',['0']],
 ['2^(sqrt(x))=4',['4']],
 ['4^(sqrt(x))=2',['1/4']],
 ['2^(abs(x))=4',['2','-2']],
 ['sqrt(sqrt(x^2))=2',['4','-4']],
 ['sqrt(abs(x))=-1',[]],
 ['2^(sqrt(x))=-1',[]],
 ['sqrt(log2(x))=0',['1']],
 ['abs(sqrt(x))=0',['0']],
];
for(const [input,expected] of cases){
 const ex=buildEquation(input);assert.match(ex.family,/composizione/i,input);
 assert.equal(ex.answers.length,expected.length,`${input}: ${ex.answers}`);
 for(const root of expected)assert(ex.answers.some(x=>numericAnswer(x,root)==='correct'),`${input}: manca ${root}`);
 if(!expected.length)assert.equal(ex.note,'Nessuna soluzione reale',input);
 for(const step of ex.steps){
  assert(step.operationLatex&&step.progressLatex,`${input}: ${step.title}`);
  if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct');
  else assert(step.options?.includes(step.expected),`${input}: ${step.title}`);
  for(const latex of [step.operationLatex,step.progressLatex,step.formula])if(latex)try{katex.renderToString(latex,{throwOnError:true,strict:false});}catch(e){throw Error(`${input}: ${step.title}: ${latex} ${e}`)}
 }
 console.log('PASS composizione',input,JSON.stringify(ex.answers));
}
for(const input of ['sqrt(log2(x))=1/2','ln(sqrt(x))=1','2^(sqrt(x))=3','sqrt(sqrt(x^3))=2','sin(sqrt(x))=0'])
 assert.throws(()=>buildEquation(input),input);
console.log('PASS composizioni: rami, condizioni, inverse esatte, rifiuti e formule.');

