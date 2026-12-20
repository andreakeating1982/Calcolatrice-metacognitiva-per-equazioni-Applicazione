import assert from 'node:assert/strict';
import katex from 'katex';
import { buildEquation, complexBinomialCertificate } from '../src/lib/equazioni';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';
const cases = [
 ['x^3-1=0',3,'1','-1'],
 ['x^4-1=0',4,'1','-1'],
 ['a*x^5+b=0',5,'a','b'],
 ['2*x^8-3=0',8,'2','-3'],
 ['(a*x^4+b)/(x-1)=0',4,'a','b'],
] as const;
for(const [input,n,A,B] of cases){
 const c=complexBinomialCertificate(input);assert.equal(c.degree,n,input);assert.equal(c.A,A,input);assert.equal(c.B,B,input);
 const ex=buildEquation(input,'complex');assert.match(ex.family,/binomio.*complessi/i,input);
 assert(ex.solutionRows?.some(s=>s.includes('A=0')&&s.includes('B=0')),'Identità mancante');
 assert(ex.solutionRows?.some(s=>s.includes('A=0')&&s.includes('B\\ne0')),'Impossibilità mancante');
 assert(ex.solutionRows?.some(s=>s.includes(`k=0,\\ldots,${n-1}`)),'Radici incomplete');
 for(const tex of [...(ex.solutionRows||[]),...ex.steps.flatMap(s=>[s.operationLatex,s.progressLatex,s.formula])].filter(Boolean) as string[])
   katex.renderToString(tex,{throwOnError:true,strict:false});
 for(const s of ex.steps)assert(s.options?.includes(s.expected),s.title);
 const html=buildEquationPdfHtml({student:{nome:'Test',cognome:'Esempio',classe:'1A',data:'01/01/2026'},exercise:ex,answers:ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
 assert(!html.includes('pdf-verifica-titolo')&&!html.includes('katex-error'),input);
}
assert(complexBinomialCertificate(cases[4][0]).restrictions.some(s=>s.includes('x')&&s.includes('-1')),'Denominatore originale perso');
for(const input of ['x^4+x+1=0','x^3+i=0','x^9-1=0'])assert.throws(()=>buildEquation(input,'complex'),input);
console.log(`PASS ${cases.length} binomi complessi di grado 3–8, coefficienti nulli, parametri e PDF.`);

