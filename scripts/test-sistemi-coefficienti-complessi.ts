/* Sistemi con coefficienti a+bi: prove esatte e risultati simbolici. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,complexAnswer} from '../src/lib/equazioni';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';

const cases:{input:string,pairs?:[string,string][],symbolic?:boolean,note?:string}[]=[
 {input:'x^2+y^2=1; y=i',pairs:[['sqrt(2)','i'],['-sqrt(2)','i']]},
 {input:'x^2+y^2=0; y=i',pairs:[['1','i'],['-1','i']]},
 {input:'x^2+y^2=1; x=i',pairs:[['i','sqrt(2)'],['i','-sqrt(2)']]},
 {input:'x+i*y=1; x-y=0',pairs:[['(1-i)/2','(1-i)/2']]},
 {input:'x^2+i*x=0; y=0',pairs:[['0','0'],['-i','0']]},
 {input:'x^2+y^2=0; y=i*x',symbolic:true},
 {input:'x^2+y^2=1; y=i*x',note:'Nessuna soluzione complessa'},
 {input:'x^2-i=0; y=0',pairs:[['sqrt(2)*(1+i)/2','0'],['-sqrt(2)*(1+i)/2','0']]},
 {input:'x^2+i*y=0; y=1',pairs:[['sqrt(2)*(1-i)/2','1'],['-sqrt(2)*(1-i)/2','1']]},
 {input:'x^2+i*x+i=0; y=0',symbolic:true},
 {input:'x^2+y^2=1; y=(1+i)*x',symbolic:true},
 {input:'x^2+i*y^2=1; x^2+y^2=0',symbolic:true},
 {input:'x*y+i*x^2=1; x*y+y^2=0',symbolic:true},
 // Coefficiente di y nullo solo in uno o tutti i punti: preservare anche
 // coppie isolate, famiglie infinite e sistemi incompatibili.
 {input:'y^2+x*y+i=0; y^2+2*x*y+i+x=0',symbolic:true},
 {input:'x*y=0; (x-1)*y+i*x=0',symbolic:true},
 {input:'x*y=0; 2*x*y+i*x=0',symbolic:true},
 {input:'x^2+i*y^2=1; x^2+i*y^2=2',symbolic:true},
 {input:'x^2+i*y^2=0; 2*x^2+2*i*y^2=0',symbolic:true},
];
for(const test of cases){
 const ex=buildEquation(test.input,'complex');assert.match(ex.family,/coefficienti complessi/i,test.input);
 if(test.pairs){assert.equal(ex.answers.length,test.pairs.length,test.input);
  for(const pair of test.pairs)assert(ex.answers.some(a=>{const [x,y]=a.split(';');return complexAnswer(x,pair[0])==='correct'&&complexAnswer(y,pair[1])==='correct';}),`${test.input}: manca ${pair}`);
 }
 if(test.note)assert.equal(ex.note,test.note,test.input);
 if(test.symbolic){assert(ex.solutionLatex,test.input);assert.equal(ex.answers.length,0,`${test.input}: attesa descrizione simbolica`);}
 for(const latex of [ex.solutionLatex,...ex.steps.flatMap(s=>[s.formula,s.operationLatex,s.progressLatex])].filter(Boolean) as string[])katex.renderToString(latex,{throwOnError:true,strict:false});
 for(const step of ex.steps){if(step.kind==='choice')assert(step.options?.includes(step.expected),test.input);else assert.equal(complexAnswer(step.expected,step.expected),'correct',`${test.input} ${step.title}`);}
 const pdf=buildEquationPdfHtml({student:{nome:'Test',cognome:'Esempio',classe:'3A',data:'01/01/2026'},exercise:ex,answers:ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
 assert(pdf.includes('pdf-verifica-titolo">VERIFICA</div>')&&!pdf.includes('katex-error'),test.input);
}
const general=buildEquation('x^2+i*y^2=1; x^2+y^2=0','complex');
assert(general.solutionLatex?.includes('S_{2}'),'Il caso con coefficiente nullo deve essere conservato.');
const generalCheck=general.steps.find(s=>s.title==='Verifica');
assert(generalCheck?.progressLatex?.includes('F=0\\Rightarrow G=0'),'Il PDF deve includere il certificato del ramo nullo.');
const reordered=buildEquation('x*y+i*x^2=1; x*y+y^2=0','complex').steps.find(s=>s.title==='Verifica')?.progressLatex;
assert(reordered?.includes('F(x,y)=\\left(1\\right)y^{2}'),'La verifica deve definire F dopo lo scambio delle equazioni.');
for(const input of ['x*y=0; (x-1)*y+i*x=0','x*y=0; 2*x*y+i*x=0']){
 const ex=buildEquation(input,'complex');
 assert(ex.solutionLatex?.includes('S_{2}')&&ex.solutionLatex.includes('S_{3}'),input+': rami singolari mancanti');
}
assert.throws(()=>buildEquation('x+i*y=1; x-y=0','real'));
assert.throws(()=>buildEquation('x^2+y^2=1; x+i*y=1; y=0','complex'));
console.log(`PASS ${cases.length} sistemi con coefficienti complessi, quadratica/lineare, ramificazioni e PDF.`);

