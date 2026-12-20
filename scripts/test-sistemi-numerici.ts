/* Sistemi numerici sintetici 3x3: controllo riga per riga senza scelte multiple.
 * Il metodo preferito è la SOSTITUZIONE (src/lib/numericThreeSubstitution.ts); l'eliminazione resta come ripiego e viene provata
 * direttamente (scambio di righe). Il confronto indipendente delle soluzioni è in test-sistemi-numerici-sympy.py. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';
import {prepareNumericLinearSystem} from '../src/lib/numericLinearSystems';
import {stepHasNestedFraction} from '../src/lib/numericLateClearing';
let seed=0x160b2026;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
const integer=(lo:number,hi:number)=>lo+random()%(hi-lo+1);
const det=(a:number[][])=>a[0][0]*(a[1][1]*a[2][2]-a[1][2]*a[2][1])-a[0][1]*(a[1][0]*a[2][2]-a[1][2]*a[2][0])+a[0][2]*(a[1][0]*a[2][1]-a[1][1]*a[2][0]);
const outputs:{A:number[][];b:number[];answers:string;source:string}[]=[];
let attempts=0,maxBoxes=0,bySubstitution=0;
while(outputs.length<55&&attempts++<300){
 const A=Array.from({length:3},()=>Array.from({length:3},()=>integer(-3,3)));
 if(!det(A))continue;
 const x=Array.from({length:3},()=>integer(-3,3));
 const b=A.map(row=>row.reduce((sum,c,i)=>sum+c*x[i],0));
 const source=A.map((row,j)=>row.map((c,i)=>`(${c})*${['x','y','z'][i]}`).join('+')+`=${b[j]}`).join(';');
 const ex=buildNumericalEquation(source);
 assert(ex.steps.every(s=>s.kind!=='choice'&&!s.options?.length),source);
 assert.equal(ex.answers.length,1,source);
 const answers=ex.answers[0].split(';');assert.equal(answers.length,3,source);
 for(let i=0;i<3;i++)assert.equal(numericAnswer(answers[i],String(x[i])),'correct',`${source}: ${answers} invece di ${x}`);
 assert(!ex.steps.some(s=>/verifica/i.test(s.title)),`${source}: verifica finale non richiesta`);
 assert(!ex.steps.some(stepHasNestedFraction),`${source}: frazione dentro una frazione`);
 if(ex.steps[0]?.guideBefore?.some(g=>/Metodo di sostituzione/.test(g.text)))bySubstitution++;
 maxBoxes=Math.max(maxBoxes,ex.steps.length);
 outputs.push({A,b,answers:ex.answers[0],source});
}
assert.equal(outputs.length,55,'Non ho generato abbastanza sistemi');
assert.equal(bySubstitution,outputs.length,'Ogni 3×3 con tre incognite presenti deve essere guidato con la sostituzione');
assert(maxBoxes<=17,`Troppi box: ${maxBoxes}`);
// z=2 si ricava subito: il percorso usa la sostituzione, senza scambi di righe
const swapped=buildNumericalEquation('z=2;x+y+z=6;x-y=2');
assert.equal(swapped.answers[0],'3;1;2');
assert(swapped.steps[0].guideBefore?.some(g=>/Metodo di sostituzione/.test(g.text)),'Il 3×3 deve usare la sostituzione');
assert(!swapped.steps.some(s=>s.guideBefore?.some(g=>/Scambio la riga/.test(g.text))),'Con la sostituzione non servono scambi di righe');
// eliminazione di ripiego: lo scambio di righe resta spiegato
const eliminated=prepareNumericLinearSystem(buildEquation('z=2;x+y+z=6;x-y=2'));
assert(eliminated.steps.some(s=>s.guideBefore?.some(g=>/Scambio la riga/.test(g.text))),'Manca la spiegazione dello scambio di righe (eliminazione di ripiego)');
assert.equal(eliminated.answers[0],'3;1;2');
const impossible=buildNumericalEquation('x+y+z=1;2*x+2*y+2*z=3;x-y=0');
assert.equal(impossible.note,'Nessuna soluzione reale');
assert(impossible.steps.length>2&&impossible.steps.every(s=>s.kind!=='choice'));
assert.throws(()=>buildNumericalEquation('x+y+z=1;2*x+2*y+2*z=2;x-y=0'),/infinite soluzioni/i);
writeFileSync(process.env.SISTEMI_TEST_OUTPUT||join(tmpdir(),'widget-equazioni-sistemi-sympy.json'),JSON.stringify(outputs));
console.log(`PASS ${outputs.length} sistemi lineari numerici 3×3 (tutti per sostituzione, nessuna frazione annidata), eliminazione di ripiego con scambio di righe, risultato impossibile e rifiuto dei sistemi con infinite soluzioni; massimo ${maxBoxes} box.`);

