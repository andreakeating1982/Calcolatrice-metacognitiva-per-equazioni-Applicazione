/* Regressioni mirate su contratti, casi singolari, notazione e PDF. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,nonlinearParametricCertificate,extendedSystemCertificate,triangularSystemCertificate} from '../src/lib/equazioni';
import {equationToLatex} from '../src/lib/equationNotationLatex';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';

const q=nonlinearParametricCertificate('a*x^2+b*x+c=0');
assert.deepEqual([q.k,q.A,q.B,q.C],[1,'a','b','c']);
const q4=nonlinearParametricCertificate('a*x^4+b*x^2+c=0');
assert.deepEqual([q4.k,q4.A,q4.B,q4.C],[2,'a','b','c']);
assert.deepEqual(nonlinearParametricCertificate('(x^2-1)/(x-a)=0').restrictions,['-a+x']);
assert.deepEqual(nonlinearParametricCertificate('(x-a)^0=x').restrictions,['-a+x']);
const sys=extendedSystemCertificate('a*x+b*y=1; x-y=2');
assert.deepEqual(sys.variables,['x','y']);assert.deepEqual(sys.parameters,['a','b']);
assert.deepEqual(sys.coefficients.map(v=>v.linear),[['a','b'],['1','-1']]);
const conic=extendedSystemCertificate('x^2+a*y^2=1; x-y=0');
assert.equal(conic.coefficients[0].yy,'a');assert.equal(conic.coefficients[0].xx,'1');
assert.deepEqual(extendedSystemCertificate('x/(x-1)=2; y=0').restrictions,['x-1']);
assert.deepEqual(triangularSystemCertificate('x^3/(y-x)=0; y=x').restrictions,['0']);
assert.deepEqual(triangularSystemCertificate('x^3+y=2; y=x'),{y:'x',polynomial:'x^3+x-2',restrictions:[]});
const samples:[string,'real'|'complex'][]=[
 ['a*x^2+b*x+c=0','real'],['a*x^2+b*x+c=0','complex'],
 ['a*x^4+b*x^2+c=0','real'],['a*x^3+b=0','real'],['(x^2-1)/(x-a)=0','real'],
 ['a*x+b*y=1; x-y=2','real'],['x+y+z=3; x-y=1; z=0','real'],
 ['x/(x-1)=2; y=0','real'],['t*y^2+x^2=1; x-y=0','real'],
 ['a*y^2+x^2=1; b*y^2+x*y=2','complex'],['x*y=1; x^2+y=2; x-y=0','real'],
 ['x^3+x+1=0; y=x','real'],['x^3/(y-x)=0; y=x','real'],
];
for(const [input,domain] of samples){
 const ex=buildEquation(input,domain);assert(ex.solutionRows?.length&&ex.solutionLatex,input);
 for(const latex of [ex.solutionLatex,...ex.solutionRows,...ex.steps.flatMap(s=>[s.operationLatex,s.progressLatex,s.formula])].filter(Boolean) as string[])
  katex.renderToString(latex,{throwOnError:true,strict:false});
 for(const s of ex.steps){assert(s.operationLatex&&s.progressLatex,`${input}: ${s.title}`);if(s.kind==='choice')assert(s.options?.includes(s.expected));}
 const data={student:{nome:'Test',cognome:'Esempio',data:'01/01/2026',classe:'1A'},exercise:ex,
  answers:ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))};
 const pdf=buildEquationPdfHtml(data,'https://example.test');
 assert(!pdf.includes('pdf-verifica-titolo'),input);assert(!pdf.includes('katex-error'),input);
 assert.equal((pdf.match(/class="pdf-risultato-formula"/g)||[]).length,ex.solutionRows.length,input);
 const partial=buildEquationPdfHtml({...data,answers:[]},'https://example.test');assert(!partial.includes('RISULTATO FINALE'));
}
const branches=buildEquation('a*x^2+b*x+c=0').solutionLatex!;
for(const item of ['A\\ne0','A=0','B\\ne0','C\\ne0','\\Delta<0'])assert(branches.includes(item),item);
const rankLetter=buildEquation('r*x+y=1; x-y=0');
assert(rankLetter.solutionLatex?.includes('Parametri reali: }r'));
assert(rankLetter.solutionLatex?.includes('\\kappa=\\operatorname{rank}'));
const general=buildEquation('t*y^2+x^2=1; x-y=0');
assert(general.solutionLatex!.includes('Parametri reali: }t'));assert(general.solutionLatex!.includes('B(T)'));
assert(general.steps.find(s=>s.title==='Verifica')?.progressLatex?.includes('A\\ne0,\\ L=K=0'));
assert(buildEquation('x^3/(y-x)=0; y=x').solutionLatex?.includes('\\mathcal{D}=\\varnothing'));
const three=equationToLatex('x+y+z=3; x-y=1; z=0');assert(three.includes('\\begin{cases}')&&three.includes('z=0'));
for(const input of ['a*x^3+b*x^2+c=0','a*x^9+b=0','sqrt(x)+a=0',
 'x^2+y^2+z=1; z=0','x=1; y=2; z=3; x+y=3; z=3',
 'a*x^3=1; y=0','x^3+y^3=1; x^2+y^2=0'])assert.throws(()=>buildEquation(input),input);
console.log(`PASS ${samples.length} percorsi: casi degeneri, condizioni, parametri, sistemi e PDF suddivisi.`);

