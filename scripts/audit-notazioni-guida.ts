/* Confronto riproducibile della guida allegata con input e motore.
 * Le stringhe sono esempi matematici fittizi: nessun dato di studenti. */
import { normalizeKeyboardDisplayLive, normalizeKeyboardNotation } from '../src/lib/keyboardNotation';
import { equationToLatex } from '../src/components/EquationMath';
import { numericAnswer, buildEquation } from '../src/lib/equazioni';

function digita(s: string): string {
  let value = '';
  for (const ch of s) value = normalizeKeyboardDisplayLive(value + ch, value.length + 1).value;
  return value;
}
const notazioni = [
  '2+3', '5-2', '2*3', '6/2', '(3)/(4)', '(25)^(1/2)', '(25)^(0.5)',
  '(27)^(1/3)', '(16)^(1/4)', '(27)^(-1/3)', '(8/27)^(1/3)',
  '(x)^(1/n)', 'x^2', 'x^(-1)', '0.75', '1.25', '0.3333...',
  '0.1666...', '0.4666...', '0.2333...', '[x+1]', '{x+1}',
];
for (const input of notazioni) {
  const typed = digita(input), pasted = normalizeKeyboardDisplayLive(input,input.length).value;
  console.log(JSON.stringify({ input, typed, pasted, saved: normalizeKeyboardNotation(typed), latex: equationToLatex(typed) }));
}
console.log('\n--- Verifica esatta delle risposte ---');
for (const [input, expected] of [
  ['(25)^(1/2)','5'], ['(25)^(0.5)','5'], ['(27)^(1/3)','3'], ['(16)^(1/4)','2'],
  ['(27)^(-1/3)','1/3'], ['(8/27)^(1/3)','2/3'], ['0.75','3/4'], ['1.25','5/4'],
  ['0.3333...','1/3'], ['0.1666...','1/6'], ['0.4666...','7/15'], ['0.2333...','7/30'],
]) console.log(JSON.stringify({input, expected, result:numericAnswer(input,expected), typedResult:numericAnswer(digita(input),expected)}));
console.log('\n--- Verifica costruzione ---');
for (const input of ['(x)^(1/2)=3','(x)^(1/3)=3','(x)^(1/4)=2','(x)^(-1/3)=1/3','x+0.3333...=1','x^3-x-1=0','2^x=3']) {
 try {const result = buildEquation(normalizeKeyboardNotation(digita(input)));console.log(JSON.stringify({input,result:result.family,answers:result.answers,note:result.note}));}
 catch(e){console.log(JSON.stringify({input,error:e instanceof Error?e.message:String(e)}));}
}

