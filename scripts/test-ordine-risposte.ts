import assert from 'node:assert/strict';
import {orderChoiceOptions,initialChoiceOffset} from '../src/lib/choiceOrdering';
import {buildEquation} from '../src/lib/equazioni';
for(const length of [2,3,4,6])for(let offset=0;offset<6;offset++){
 const original=Array.from({length},(_,i)=>`Opzione ${i}`),expected='Opzione 0';
 const positions:number[]=[];
 for(let ordinal=0;ordinal<length*2;ordinal++){
  const out=orderChoiceOptions(original,expected,ordinal,offset);
  assert.equal(out.indexOf(expected),(offset+ordinal)%length);
  assert.deepEqual([...out].sort(),[...original].sort());
  assert.deepEqual(original,Array.from({length},(_,i)=>`Opzione ${i}`));
  assert.deepEqual(out,orderChoiceOptions(original,expected,ordinal,offset));
  positions.push(out.indexOf(expected));
 }
 assert.equal(new Set(positions.slice(0,length)).size,length);
}
assert.deepEqual(orderChoiceOptions(['una','due'],'non disponibile',0,0),['una','due']);
assert.deepEqual(orderChoiceOptions(undefined,'a',0,0),[]);
assert.equal(initialChoiceOffset('x+1=2'),initialChoiceOffset('x+1=2'));
const cases=['x+2y=0;x-y=-1','x^2+1=0','a*x+b=0','(x+1)*(x-2)=0','sqrt(x)=2','sin(x)=0','x^3+x=2'];
let count=0;
for(const input of cases){
 const exercise=buildEquation(input),seen=new Map<number,number>(),seed=initialChoiceOffset(input);
 for(const step of exercise.steps){
  if(step.kind!=='choice')continue;
  const options=step.options??[],ordinal=seen.get(options.length)??0;seen.set(options.length,ordinal+1);
  assert(options.length>=2,`${input}, ${step.title}: scelta senza opzioni`);
  assert.equal(options.filter(x=>x===step.expected).length,1,`${input}, ${step.title}: risposta assente o duplicata`);
  const ordered=orderChoiceOptions(options,step.expected,ordinal,seed);
  assert.equal(ordered.indexOf(step.expected),(ordinal+seed)%options.length);
  count++;
 }
}
assert(count>12);
console.log(`PASS ordine risposte: cicli 2/3/4/6, stabilità, immutabilità e ${count} domande reali con risposta invariata.`);

