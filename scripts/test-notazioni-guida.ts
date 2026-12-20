/* Regressione della guida dell'utente: digitazione reale simulata carattere
 * per carattere, resa e controllo numerico esatto. Dati non personali. */
import assert from 'node:assert/strict';
import { normalizeKeyboardDisplayLive, normalizeKeyboardDisplayNotation, normalizeKeyboardNotation, normalizeKeyboardLive } from '../src/lib/keyboardNotation';
import { equationToLatex } from '../src/components/EquationMath';
import { numericAnswer, buildEquation } from '../src/lib/equazioni';

function digita(s:string):string {
 let value='';
 for (const ch of s) value=normalizeKeyboardDisplayLive(value+ch,value.length+1).value;
 return value;
}
const table:[string,string][]=[
 ['2+3','2+3'],['5-2','5-2'],['2*3','2·3'],['6/2','6⁄2'],['(3)/(4)','(3)⁄(4)'],
 ['(25)^(1/2)','√(25)'],['(25)^(0.5)','√(25)'],['(27)^(1/3)','∛(27)'],
 ['(16)^(1/4)','∜(16)'],['(27)^(-1/3)','⁻³√(27)'],['(8/27)^(1/3)','∛(8⁄27)'],
 ['(x)^(1/n)','ⁿ√(x)'],['x^2','x^2'],['x^(-1)','x^(-1)'],
 ['0.75','0,75'],['1.25','1,25'],['0.3333...',String.raw`0,\overline{3}`],
 ['0.1666...',String.raw`0,1\overline{6}`],['0.4666...',String.raw`0,4\overline{6}`],
 ['0.2333...',String.raw`0,2\overline{3}`],['[x+1]','[x+1]'],['{x+1}','{x+1}'],
];
for(const [input, expected] of table){
 assert.equal(digita(input),expected,`digitazione ${input}`);
 assert.equal(normalizeKeyboardDisplayNotation(input),expected,`incolla ${input}`);
}
assert.equal(digita('((4)^(1/2))^(1/3)'),'∛(√(4))');
assert.equal(normalizeKeyboardNotation('{x+[2]}'),'{x+[2]}');
assert.equal(normalizeKeyboardNotation(String.raw`\frac{3}{4}`),'3⁄4');
assert.equal(normalizeKeyboardNotation(String.raw`\frac{x+1}{x-1}`),'(x+1)⁄(x-1)');
assert.equal(normalizeKeyboardNotation(String.raw`\frac{(x)+(1)}{x}`),'((x)+(1))⁄x');
assert.equal(normalizeKeyboardNotation(String.raw`\sqrt{1+3}`),'√(1+3)');
assert.equal(numericAnswer(String.raw`\sqrt{1+3}`,'2'),'correct');
assert.equal(numericAnswer(String.raw`\frac{1+2}{3+3}`,'1/2'),'correct');
assert.match(equationToLatex('{x+1}'),/\\\{x\+1\\\}/);
assert.equal(equationToLatex('(25)^(1/2)'),String.raw`\sqrt{25}`);
assert.equal(equationToLatex('(27)^(-1/3)'),String.raw`\sqrt[-3]{27}`);
assert.equal(equationToLatex('(x)^(1/n)'),String.raw`\sqrt[n]{x}`);
assert.equal(equationToLatex('0.1666...'),String.raw`0{,}1\overline{6}`);
assert.deepEqual(normalizeKeyboardLive('3*4',2),{value:'3·4',caret:2});
const editing='2+(25)^(1⁄2)+3=4';
const edited=normalizeKeyboardDisplayLive(editing,editing.indexOf(')+3')+1);
assert.deepEqual(edited,{value:'2+√(25)+3=4',caret:'2+√(25)'.length});
for(const [input,expected] of [
 ['(25)^(1/2)','5'],['(25)^(0.5)','5'],['(27)^(1/3)','3'],['(16)^(1/4)','2'],
 ['(27)^(-1/3)','1/3'],['(8/27)^(1/3)','2/3'],['0.75','3/4'],['1.25','5/4'],
 ['0.3333...','1/3'],['0.1666...','1/6'],['0.4666...','7/15'],['0.2333...','7/30'],
 ['∛(-8)','-2'],['(16)^(3/4)','8'],['2*(3+4)','14'],['(1/3)^(-2)','9'],
]){
 assert.equal(numericAnswer(input,expected),'correct',`valore ${input}`);
 assert.equal(numericAnswer(digita(input),expected),'correct',`valore digitato ${input}`);
}
assert.equal(numericAnswer('0.333','1/3'),'wrong','un decimale limitato non diventa periodico');
for(const value of ['2+','2testo','1/0','(-16)^(1/4)']) assert.equal(numericAnswer(value,'2'),'unverifiable',`rifiuto ${value}`);
const linear=buildEquation('x+0.3333...=1');
assert.deepEqual(linear.answers,['2/3']);
const rooted=buildEquation(digita('(x)^(1/2)=3'));
assert.deepEqual(rooted.answers,['9']);
console.log(`PASS: ${table.length} notazioni da guida, sia digitate sia incollate; valori e periodici verificati esattamente, nessuna approssimazione.`);

