import assert from 'node:assert/strict';
import katex from 'katex';
import { buildEquation, parametricFunctionCertificate } from '../src/lib/equazioni';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';
const cases = [
  ['sqrt(a*x+b)=c','sqrt','a','b','c'],
  ['abs(a*x+b)=c','abs','a','b','c'],
  ['|a*x+b|=c','abs','a','b','c'],
  ['sin(a*x+b)=c','sin','a','b','c'],
  ['sen(a*x+b)=c','sin','a','b','c'],
  ['cos(a*x+b)=c','cos','a','b','c'],
  ['tan(a*x+b)=c','tan','a','b','c'],
  ['ln(a*x+b)=c','ln','a','b','c'],
  ['log2(a*x+b)=c','log2','a','b','c'],
  ['2^(a*x+b)=c','exp','a','b','c'],
  ['c=sin(a*x+b)','sin','a','b','c'],
  ['sqrt(2*a*x+3*b)=c/2','sqrt','2*a','3*b','(1/2)*c'],
] as const;
for (const [input,kind,A,B,C] of cases) {
 const cert=parametricFunctionCertificate(input);
 assert.equal(cert.kind,kind,input); assert.equal(cert.A,A,input); assert.equal(cert.B,B,input); assert.equal(cert.C,C,input);
 const ex=buildEquation(input); assert.match(ex.family,/funzione parametrica isolata/i,input);
 assert(ex.solutionRows?.some(r=>r.includes('A=0'))); assert(ex.solutionRows?.some(r=>r.includes('S=')));
 for(const step of ex.steps) { assert(step.kind==='choice'&&step.options?.includes(step.expected),step.title); }
 for(const tex of [...(ex.solutionRows||[]),...ex.steps.flatMap(s=>[s.operationLatex,s.progressLatex,s.formula])].filter(Boolean) as string[])
   katex.renderToString(tex,{throwOnError:true,strict:false});
 const html=buildEquationPdfHtml({student:{nome:'Test',cognome:'Esempio',classe:'1A',data:'01/01/2026'},exercise:ex,answers:ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
 assert(!html.includes('pdf-verifica-titolo')&&!html.includes('katex-error'),input);
}
for(const input of ['sin(a*x^2+b)=c','sin(a*x+b)=x','sqrt(a*x+b)=c/d','sin(a*x+b)=c','2^(a*x+b)=c']) {
 if(input==='sin(a*x+b)=c'||input==='2^(a*x+b)=c')assert.throws(()=>buildEquation(input,'complex'),input);
 else assert.throws(()=>buildEquation(input),input);
}
assert(!/funzione parametrica/i.test(buildEquation('sin(x)=1/2').family),'Il percorso numerico resta invariato');
console.log(`PASS ${cases.length} funzioni parametriche isolate, coefficienti nulli, condizioni e PDF.`);

