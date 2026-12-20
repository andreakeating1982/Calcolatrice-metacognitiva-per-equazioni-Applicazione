/* Contratti della trascrizione dei box: nessun dato reale o chiamata IA. */
import assert from 'node:assert/strict';
import { normalizeInkValue, canCheckInkValue } from '../src/lib/handwritingInk';
import { handwritingPrompt } from '../src/lib/handwritingPrompt';
import { buildEquation, numericAnswer, complexAnswer } from '../src/lib/equazioni';

for (const [input,expected] of [['g','9'],['z','2'],['l','1'],['i','1'],['o','0'],['\\infty','8'],['-3','-3'],['1/2','1/2']]) {
  assert.equal(normalizeInkValue(input,false),expected);
}
for (const value of ['i','-i','1+2*i','(1-i)/2']) assert.equal(normalizeInkValue(value,true),value);
for (const value of ['0','-3','1/2','sqrt(2)','\\frac{3}{2}','1,5','2^3']) assert(canCheckInkValue(value,false),value);
for (const value of ['i','-i','1+2*i','(1-i)/2','sqrt(-4)']) assert(canCheckInkValue(value,true),value);
for (const value of ['', '?', '1?', '2=', '2+3=5', '1/0', 'ciao', 'x']) assert.equal(canCheckInkValue(value,false),false,value);
assert.equal(canCheckInkValue('i',false),false,'i non va interpretato come variabile nei reali');
assert.equal(numericAnswer('1/2','2/4'),'correct');
assert.equal(complexAnswer('i','1'),'wrong','La i complessa non deve diventare 1');
for (const bias of ['cifra','lettera'] as const) {
 const prompt=handwritingPrompt(bias);
 assert.match(prompt,/NON risolvere/i);assert.match(prompt,/NON calcolare/i);
 assert.match(prompt,/NON aggiungere un risultato/i);assert.match(prompt,/\?/);
}
assert.match(handwritingPrompt('lettera'),/lettera i/);
const e=buildEquation('2*x+3=7');
console.log(`PASS contratti: cifre, segni, frazioni, radici, complessi e rifiuti sicuri; ${e.steps.length} box.`);
console.log(`PRIMO BOX: ${e.steps[0].title}; tipo=${e.steps[0].kind}; valore sintetico=${e.steps[0].expected}`);

