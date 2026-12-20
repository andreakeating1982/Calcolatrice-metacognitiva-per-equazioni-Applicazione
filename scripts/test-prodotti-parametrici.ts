/* Contratti e casi limite dei prodotti parametrici; niente dati di studenti. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,factoredParametricCertificate} from '../src/lib/equazioni';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';

const cases:[string,'real'|'complex'][]=[
 ['(a*x+b)*(x-c)*(x-1)=0','real'],
 ['0=(a*x+b)*(x-c)*(x-1)','complex'],
 ['((a*x+b)*(x-c)*(x-1))/(x-c)=0','real'],
 ['(a*x^2+b)*(x-c)*(x+1)=0','real'],
 ['(a*x^2+b)*(x-c)*(x+1)=0','complex'],
 ['(a*x+b)^3=0','real'],
 ['a*(x-a)^2*(x-b)=0','real'],
 ['(a*x+b)(x-c)(x-1)=0','real'],
 ['-((a*x+b)*(x-c)*(x-1))=0','real'],
 ['((a*x+b)*(x-c)*(x-1))/(a+1)=0','real'],
];
for(const [input,domain] of cases){
 const c=factoredParametricCertificate(input),ex=buildEquation(input,domain);
 assert.match(ex.family,/parametrica fattorizzata/i,input);
 assert(ex.solutionRows&&ex.solutionRows.length>=6,input);
 assert(ex.steps.every(s=>s.kind==='choice'&&s.options?.includes(s.expected)),input);
 assert(ex.steps.some(s=>s.title==='Verifica'),input);
 for(const tex of [ex.solutionLatex,...ex.solutionRows,...ex.steps.flatMap(s=>[s.operationLatex,s.progressLatex,s.formula])].filter(Boolean) as string[])
  katex.renderToString(tex,{throwOnError:true,strict:false});
 for(const [i,factor] of c.coefficients.entries()){
  assert(ex.solutionLatex?.includes(`A_{${i+1}}=`),`${input}: coefficiente A ${i}`);
  assert(factor.A!==undefined&&factor.B!==undefined&&factor.C!==undefined,input);
 }
 const data={student:{nome:'Test',cognome:'Esempio',data:'01/01/2026',classe:'1A'},exercise:ex,
  answers:ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))};
 const pdf=buildEquationPdfHtml(data,'https://example.test');
 assert(!pdf.includes('pdf-verifica-titolo'),input);
 assert.equal((pdf.match(/class="pdf-risultato-formula"/g)||[]).length,ex.solutionRows.length,input);
 assert(!pdf.includes('katex-error'),input);
 console.log('PASS',domain,input,`${c.factors.length} fattori`,JSON.stringify(c.restrictions));
}
assert(factoredParametricCertificate('((a*x+b)*(x-c)*(x-1))/(x-c)=0').restrictions.includes('-c+x'));
assert.equal(factoredParametricCertificate('(a*x+b)^3=0').factors.length,1);
assert(factoredParametricCertificate('a*(x-a)^2*(x-b)=0').factors.includes('a'));
for(const input of ['(a*x+b)*(x-c)*(x-1)=1','a*x^3+b*x^2+c=0','(a*x^3+b)*(x-1)=0','(a*x+b)*(x-c)/(x-x)=0'])
 assert.throws(()=>buildEquation(input),input);
console.log('PASS prodotti: fattori quadratici/lineari, casi degeneri, domini originali, ℝ/ℂ e PDF.');

