/* Campione sintetico di sistemi quadratici con tutte le coppie note.
 * x²+y²=a²+b² e x−y=a−b hanno coppie (a,b) e (−b,−a). */
import assert from 'node:assert/strict';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {numericAnswer} from '../src/lib/equazioni';
let tested=0,boxes=0;
for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
 if(a===0&&b===0)continue;
 const source=`x^2+y^2=${a*a+b*b};x-y=${a-b}`;
 const ex=buildNumericalEquation(source);
 const expected=[[a,b],[-b,-a]].filter((v,i,all)=>all.findIndex(w=>v[0]===w[0]&&v[1]===w[1])===i);
 assert.equal(ex.answers.length,expected.length,source);
 for(const pair of expected)assert(ex.answers.some(answer=>{
  const parts=answer.split(';');return parts.length===2&&parts.every((v,i)=>numericAnswer(v,String(pair[i]))==='correct');
 }),`${source}: manca ${pair}; trovate ${ex.answers}`);
 assert(ex.steps.every(s=>s.kind!=='choice'&&!s.options?.length),source);
 assert(!ex.steps.some(s=>/verifica/i.test(s.title)),`${source}: verifiche finali superflue`);
 boxes+=ex.steps.length;tested++;
}
console.log(`PASS ${tested} sistemi quadratici sintetici con tutte le coppie note, ${boxes} box numerici, senza verifiche finali o quiz.`);

