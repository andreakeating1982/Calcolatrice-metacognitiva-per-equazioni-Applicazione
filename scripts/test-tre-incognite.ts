import assert from 'node:assert/strict';
import katex from 'katex';
import { buildEquation, threeVariableSystemCertificate } from '../src/lib/equazioni';
import { buildEquationPdfHtml } from '../src/lib/equationPdf';
const examples = [
  {text:'x^2+y^2+z^2=3; y=x; z=x', domain:'real' as const, ys:'x', zs:'x', reduced:'3*x^2-3'},
  {text:'z=1; x^3+y+z=3; y=x', domain:'real' as const, ys:'x', zs:'1', reduced:'x^3+x-2'},
  {text:'x^2+1=0; y=x^2; z=x', domain:'complex' as const, ys:'x^2', zs:'x', reduced:'x^2+1'},
  {text:'1/(x-1)+y+z=2; y=x; z=x', domain:'real' as const, ys:'x', zs:'x', reduced:'2*x^2-4*x+3'},
  {text:'y=x^2; z=x; y-x^2=0', domain:'real' as const, ys:'x^2', zs:'x', reduced:'0'},
];
for (const c of examples) {
  const cert = threeVariableSystemCertificate(c.text);
  assert.equal(cert.y,c.ys,c.text); assert.equal(cert.z,c.zs,c.text); assert.equal(cert.polynomial,c.reduced,c.text);
  const ex = buildEquation(c.text,c.domain); assert.match(ex.family,/sistema triangolare non lineare in tre incognite/i,c.text);
  assert(ex.steps.length>=4); assert(ex.solutionRows?.some(r=>r.includes('S=')));
  for (const latex of [...(ex.solutionRows||[]),...ex.steps.flatMap(s=>[s.operationLatex,s.progressLatex,s.formula])].filter(Boolean) as string[])
    katex.renderToString(latex,{throwOnError:true,strict:false});
  for (const step of ex.steps.filter(s=>s.kind==='choice')) assert(step.options?.includes(step.expected),step.title);
  const html=buildEquationPdfHtml({student:{nome:'Test',cognome:'Esempio',classe:'1A',data:'01/01/2026'},exercise:ex,answers:ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
  assert(!html.includes('pdf-verifica-titolo')&&!html.includes('katex-error'),c.text);
}
const restricted = threeVariableSystemCertificate(examples[3].text);
assert(restricted.restrictions.some(x=>x.includes('x')&&x.includes('-1')),'Vincolo originale perduto');
for (const input of [
  'x^2+y^2+z^2=1; y+z=0; x=0',
  'x^2+y^2+z^2=a; y=x; z=x',
  'x^2+y^2+z^2=1; y=x; z=x; x=0',
]) assert.throws(()=>buildEquation(input), input);
console.log(`PASS ${examples.length} sistemi triangolari non lineari in tre incognite, casi degeneri, complessi e PDF.`);

