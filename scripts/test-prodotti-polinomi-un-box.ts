/* Un solo box per i prodotti verificabili monomio × polinomio e monomio ×
 * monomio. Solo dati sintetici; nessun servizio o database. Esporta i passaggi
 * per il confronto indipendente SymPy, senza usare il validatore dell'app. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import katex from 'katex';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import {monomialAnswer} from '../src/lib/monomialAnswer';
import {canCheckInkPolynomial} from '../src/lib/handwritingInk';
import {handwritingPrompt} from '../src/lib/handwritingPrompt';

type Row={original:string;operation:string;expected:string;snapshot:string};
const rows:Row[]=[];
function checkLatex(tex:string){katex.renderToString(tex,{throwOnError:true,strict:false});}
function firstProduct(input:string,expected:string,kind:'polynomial'|'monomial'='polynomial') {
 const ex=buildNumericalEquation(input),step=ex.steps[0],pill=pillLatex(buildEquationPills(ex)[0]);
 assert.equal(step.kind,kind,`${input}: prodotto non unificato nel primo box`);
 assert.equal((kind==='polynomial'?polynomialAnswer:monomialAnswer)(step.expected,expected),'correct',`${input}: risultato inatteso`);
 assert(step.operationLatex&&step.equationProgressLatex,`${input}: formula o progressione mancante`);
 assert(pill.includes('='),`${input}: equazione intera mancante nella pillola`);
 assert(!/\d\\(?:cdot|times)\s*[xyz]/i.test(pill),`${input}: puntino nel monomio ${pill}`);
 assert(!JSON.stringify(step.guideBefore||[]).includes(expected),`${input}: anticipazione nella guida`);
 checkLatex(step.operationLatex);checkLatex(pill);
 rows.push({original:input,operation:step.operationLatex,expected:step.expected,snapshot:pill});
 return {ex,step,pill};
}

const main=firstProduct('(2X - 3) * 5X = 0','10x^2-15x');
assert.equal(main.pill,'10x^{2}-15x=0');
assert.match(main.step.prompt,/ogni termine del polinomio/i);
assert.match(main.step.prompt,/sommo gli esponenti/i);
assert.match(main.step.prompt,/scrivo il polinomio/i);
assert(!/sommo.*coefficienti|monomio risultante/i.test(main.step.prompt),'Istruzioni matematicamente errate');
assert.equal(main.ex.steps.filter(s=>s.kind==='polynomial').length,1);
for(const value of ['10x²-15x','-15x+10x^2','10X^2−15X','(10*x^2-15*x)'])
 assert.equal(polynomialAnswer(value,main.step.expected),'correct',`Risposta valida ${value}`);
for(const value of ['10x²+15x','10x²-15','10x-15x²','(2x-3)*5x','2x*5x-15x','10x²-5x-10x'])
 assert.equal(polynomialAnswer(value,main.step.expected),'wrong',`Risposta errata o da completare ${value}`);
for(const value of ['?', '10x/0', '10a^2-15x','x=1'])
 assert.equal(polynomialAnswer(value,main.step.expected),'unverifiable',`Trascrizione incerta ${value}`);
assert(canCheckInkPolynomial('10x²-15x')&&!canCheckInkPolynomial('10x²-?'));
assert.match(handwritingPrompt('polinomio'),/tutti i termini/i);
assert(!handwritingPrompt('polinomio').includes('10x'),'Il prompt di trascrizione non deve contenere la risposta');

for(const [input,expected] of [
 ['5x*(2x-3)=0','10x^2-15x'], ['2x(3x-1)=0','6x^2-2x'],
 ['(2x+x+1)*3x=0','9x^2+3x'], ['3x*(x+x+1)=0','6x^2+3x'],
 ['(x-x+1)*(-2x)=0','-2x'],
 ['x(x+1)=0','x^2+x'], ['(-2x)*(3x+4)=0','-6x^2-8x'],
 ['(x-3)*(-2x)=0','-2x^2+6x'], ['(x/2+3)*2x=4','x^2+6x'],
 ['(2x-3)*(1/2x)=0','x^2-(3/2)x'], ['(1/2x-2)*3x=0','(3/2)x^2-6x'],
 ['-(2x-3)*5x=0','-10x^2+15x'], ['(x+2)*(-3)=6','-3x-6'],
 ['(2x-3)*5x+7=8','10x^2-15x'], ['3+(2x-3)*5x=2x','10x^2-15x'],
 ['3x*2x+4=10','6x^2'], ['x*x=0','x^2'],
] as [string,string][]) firstProduct(input,expected,/^3x\*2x|^x\*x/.test(input)?'monomial':'polynomial');

// Una prima pillola non deve risolvere, né cancellare, il secondo prodotto.
const multiple=buildNumericalEquation('2x*(x+3)+4*(x-2)=7'),mp=buildEquationPills(multiple).map(pillLatex);
assert.equal(multiple.steps[0].kind,'polynomial');assert.equal(multiple.steps[1].kind,'polynomial');
assert(mp[0].includes('2x^{2}+6x')&&mp[0].includes('(x-2)')&&!mp[0].includes('4x-8'),mp[0]);
assert(mp[1].includes('2x^{2}+6x')&&mp[1].includes('4x-8')&&mp[1].endsWith('=7'),mp[1]);
const linear=buildNumericalEquation('(x+2)*(-3)=6'),lp=buildEquationPills(linear).map(pillLatex);
assert.equal(lp[0],'-3x-6=6');
assert.equal(linear.steps[1].expected,'-12');assert.equal(lp[1],'-3x-12=0');
const zero=buildNumericalEquation('(2x-3)*0=0'),zp=buildEquationPills(zero).map(pillLatex);
assert.equal(zero.steps[0].expected,'0');assert.equal(zp[0],'0=0');
const rational=buildNumericalEquation('(x+1)/(x-1)=2');
const product=rational.steps.findIndex(s=>s.kind==='polynomial');
assert(product>0&&/2.*x-1/.test(rational.steps[product].operationLatex||''));
assert.equal(pillLatex(buildEquationPills(rational)[product]),'x+1=2x-2');
assert(rational.steps.some(s=>/condizion/i.test(s.title)||s.guideBefore?.some(g=>/condizion/i.test(g.text))));
const root=buildNumericalEquation('sqrt(2*(x+1))=2');
assert.equal(root.steps[0].kind,'polynomial');
assert.equal(pillLatex(buildEquationPills(root)[0]),String.raw`\sqrt{2x+2}=2`);

let generated=0;
for(const a of [-3,-2,-1,1,2,3])for(const b of [-3,-2,-1,1,2,3])for(const c of [-3,-2,-1,1,2,3]){
 const input=`(${a}*x+(${b}))*(${c}*x)=0`;
 const result=firstProduct(input,`${a*c}x^2+(${b*c})x`);
 assert.equal(result.ex.steps.filter(s=>s.kind==='polynomial').length,1,`${input}: più box per lo stesso prodotto`);
 generated++;
}
const file=process.env.PRODOTTI_TEST_OUTPUT||join(tmpdir(),'widget-equazioni-prodotti-polinomi-sympy.json');
writeFileSync(file,JSON.stringify(rows));
console.log(`PASS ${generated} prodotti di monomio e polinomio a coefficienti interi, ${rows.length} espressioni esportate, risposte equivalenti/errate, segni, frazioni, nessuna anticipazione, fratte, radicali e prodotto nullo.`);

