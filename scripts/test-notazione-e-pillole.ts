/* Notazione scolastica e progressione nelle formule: soli dati sintetici. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {schoolMonomialNotation} from '../src/lib/schoolMonomialNotation';
import {equationToLatex} from '../src/lib/equationNotationLatex';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
const cases:[string,string][]=[
 [String.raw`3\cdot x+2\cdot x=0`,String.raw`3x+2x=0`],
 [String.raw`\frac{3}{2}\cdot x^{2}-5\cdot y`,String.raw`\frac{3}{2}x^{2}-5y`],
 [String.raw`\frac{3+2}{6}\cdot x`,String.raw`\frac{3+2}{6}x`],
 [String.raw`5\cdot \frac{x}{6}`,String.raw`\frac{5x}{6}`],
 [String.raw`-2\cdot \frac{x^{2}}{12}`,String.raw`\frac{-2x^{2}}{12}`],
 [String.raw`\frac{x+1}{6}\cdot x`,String.raw`\frac{x+1}{6}\cdot x`],
 [String.raw`1.5\cdot \frac{x}{6}`,String.raw`1.5\cdot \frac{x}{6}`],
 [String.raw`\left(3\right)\cdot x`,String.raw`\left(3\right)x`],
 [String.raw`(\frac{3}{2})\cdot x^{2}`,String.raw`(\frac{3}{2})x^{2}`],
 [String.raw`\left(-\dfrac{3}{2}\right)\cdot x`,String.raw`\left(-\dfrac{3}{2}\right)x`],
 [String.raw`\left(3x\right)\cdot\left(2x\right)`,String.raw`\left(3x\right)\cdot\left(2x\right)`],
 [String.raw`\left(\left(2\right)\cdot\left(4\right)\right)\cdot x`,String.raw`\left(\left(2\right)\cdot\left(4\right)\right)x`],
 [String.raw`\left(x+1\right)\cdot x`,String.raw`\left(x+1\right)\cdot x`],
 [String.raw`(3x-1)\cdot 2\cdot x=0`,String.raw`(3x-1)\cdot 2x=0`],
 [String.raw`2\cdot 3+4\cdot\left(5\right)`,String.raw`2\cdot 3+4\cdot\left(5\right)`],
 [String.raw`2\cdot\sqrt{3}+4\cdot\pi`,String.raw`2\cdot\sqrt{3}+4\cdot\pi`],
];
for(const [input,expected] of cases){
 const output=schoolMonomialNotation(input);assert.equal(output,expected,input);
 assert.equal(schoolMonomialNotation(output),output,'Formattazione idempotente');
 katex.renderToString(output,{throwOnError:true,strict:false});
}
assert.equal(equationToLatex('(3*x-1)*2*x=0'),String.raw`(3x-1)\cdot 2x=0`);
const ex=buildNumericalEquation('(3*x+2)*(x-1)=5'),pills=buildEquationPills(ex);
const roots=ex.steps.flatMap((s,i)=>/^Calcolo x[₁₂]$/.test(s.title)?[i]:[]);
assert.equal(roots.length,2,'La formula risolutiva richiede al massimo due box');
for(const i of roots){
 assert(ex.steps[i].operationLatex?.includes('\\sqrt'),`Formula non completa: ${ex.steps[i].title}`);
 assert(pillLatex(pills[i]).startsWith('x_{'),`Risultato non nella pillola: ${pillLatex(pills[i])}`);
 katex.renderToString(pillLatex(pills[i]),{throwOnError:true,strict:false});
}
assert(!ex.steps.some(s=>/Numeratore|Calcolo −b|Radice del delta/.test(s.title)),'I sotto-calcoli superflui non devono apparire');
console.log('PASS notazione senza puntino nel monomio, prodotti distinti e progressione completa nelle formule delle radici.');

