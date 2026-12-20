/* Notazione da tastiera: la conversione è soltanto visiva e non deve
 * cambiare il risultato esatto o i formati già accettati. Dati sintetici. */
import assert from 'node:assert/strict';
import {keyboardAnswerNotation} from '../src/lib/keyboardAnswer';
import {numericAnswer,complexAnswer} from '../src/lib/equazioni';
import {monomialAnswer} from '../src/lib/monomialAnswer';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
const examples:[string,string][]=[
 ['sqrt(34)','(34)^(1/2)'],['-sqrt(34)','-(34)^(1/2)'],
 ['1+(1/2)*sqrt(34)','1+(1/2)*(34)^(1/2)'],
 ['root3(27)','(27)^(1/3)'],['root-3(27)','(27)^(-1/3)'],
 ['sqrt(8/27)','(8/27)^(1/2)'],['sqrt(sqrt(16))','((16)^(1/2))^(1/2)'],
 ['-2/3','-2/3'],['2*x^2+3*x-1','2*x^2+3*x-1'],['(1/2)*sqrt(34)*i','(1/2)*(34)^(1/2)*i'],
];
for(const [original,expected] of examples)assert.equal(keyboardAnswerNotation(original),expected);
for(const [original] of examples.slice(0,7))assert.equal(numericAnswer(keyboardAnswerNotation(original),original),'correct',original);
assert.equal(complexAnswer(keyboardAnswerNotation('(1/2)*sqrt(34)*i'),'(1/2)*sqrt(34)*i'),'correct');
assert.equal(monomialAnswer(keyboardAnswerNotation('6*x^2'),'6x^2'),'correct');
assert.equal(polynomialAnswer(keyboardAnswerNotation('2*x^2+3*x-1'),'2x^2+3x-1'),'correct');
assert.equal(numericAnswer('sqrt(34)','(34)^(1/2)'),'correct','Il formato storico deve restare valido');
console.log(`PASS notazione soluzioni: ${examples.length} formati, radici, frazioni, segni, complessi e monomi.`);

