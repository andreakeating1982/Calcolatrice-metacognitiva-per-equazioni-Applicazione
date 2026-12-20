/* Prove deterministiche del contratto pubblico, senza dati di studenti. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,complexAnswer,numericAnswer,systemCertificate} from '../src/lib/equazioni';
import {monomialAnswer} from '../src/lib/monomialAnswer';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import {equationToLatex} from '../src/lib/equationNotationLatex';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';

type Domain='real'|'complex';
type Case={input:string,domain:Domain,pairs?:[string,string][],symbolic?:boolean,note?:string};
const examples:Case[]=[
 {input:'x+y=3; x-y=1',domain:'real',pairs:[['2','1']]},
 {input:'x^2+y^2=5; x-y=1',domain:'real',pairs:[['2','1'],['-1','-2']]},
 {input:'x^2+y^2=5; x^2-y^2=3',domain:'real',pairs:[['2','1'],['2','-1'],['-2','1'],['-2','-1']]},
 {input:'x^2+y^2=1; y=x',domain:'real',pairs:[['sqrt(2)/2','sqrt(2)/2'],['-sqrt(2)/2','-sqrt(2)/2']]},
 {input:'y^2=1; x=0',domain:'real',pairs:[['0','1'],['0','-1']]},
 {input:'x^2+y^2=1; x^2=1',domain:'real',pairs:[['1','0'],['-1','0']]},
 {input:'x*y=1; x=1',domain:'real',pairs:[['1','1']]},
 {input:'x*y=1; x=0',domain:'real',pairs:[],note:'Nessuna soluzione reale'},
 {input:'x^2+y^2=1; x+y=4',domain:'real',pairs:[],note:'Nessuna soluzione reale'},
 {input:'x^2=-1; y^2=-4',domain:'complex',pairs:[['i','2*i'],['i','-2*i'],['-i','2*i'],['-i','-2*i']]},
 {input:'x^2+y^2=1; x+y=4',domain:'complex',pairs:[['2+sqrt(14)*i/2','2-sqrt(14)*i/2'],['2-sqrt(14)*i/2','2+sqrt(14)*i/2']]},
 {input:'x^2+y^2=0; x+y=0',domain:'complex',pairs:[['0','0']]},
 {input:'x*y=0; x=0',domain:'real',symbolic:true},
 {input:'x*y=1; x*y=1',domain:'real',symbolic:true},
 {input:'x*y=0; x*(y+1)=0',domain:'complex',symbolic:true},
 {input:'x^2+y^2=1; x^2+y^2=1',domain:'real',symbolic:true},
 {input:'x^2=1; x^2=1',domain:'real',symbolic:true},
 {input:'0=0; 0=0',domain:'complex',symbolic:true},
 {input:'0=1; x=2',domain:'real',symbolic:true},
];
const match=(a:string,b:string,d:Domain)=>(d==='real'?numericAnswer(a,b):complexAnswer(a,b))==='correct';
for(const test of examples){
 const exercise=buildEquation(test.input,test.domain);
 assert.match(exercise.family,/sistema/i,test.input);
 if(test.pairs){
  assert.equal(exercise.answers.length,test.pairs.length,`${test.input}: ${exercise.answers}`);
  for(const expected of test.pairs)assert(exercise.answers.some(s=>{
   const pair=s.split(';');return pair.length===2&&match(pair[0],expected[0],test.domain)&&match(pair[1],expected[1],test.domain);
  }),`${test.input}: manca (${expected})`);
 }
 if(test.symbolic)assert(exercise.solutionLatex,`${test.input}: atteso insieme simbolico`);
 if(test.note)assert.equal(exercise.note,test.note,test.input);
 const allFormulas=[equationToLatex(test.input),exercise.solutionLatex,...exercise.steps.flatMap(s=>[s.formula,s.operationLatex,s.progressLatex])].filter(Boolean) as string[];
 for(const latex of allFormulas)katex.renderToString(latex,{throwOnError:true,strict:false});
 for(const s of exercise.steps){
  if(s.kind==='choice')assert(s.options?.includes(s.expected),`${test.input} ${s.title}`);
  else assert.equal((s.kind==='polynomial'?polynomialAnswer:s.kind==='monomial'?monomialAnswer:s.kind==='complex'?complexAnswer:numericAnswer)(s.expected,s.expected),'correct',`${test.input} ${s.title}: ${s.expected}`);
 }
 const pdf=buildEquationPdfHtml({student:{nome:'Test',cognome:'Esempio',classe:'1A',data:'01/01/2026'},exercise,answers:exercise.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
 assert(!pdf.includes('pdf-verifica-titolo'),`PDF ${test.input}: verifica finale non richiesta`);
 assert(pdf.includes('RISULTATO FINALE'),`PDF ${test.input}`);
 assert(!pdf.includes('katex-error'),`PDF ${test.input}`);
 assert(equationToLatex(test.input).includes('\\begin{cases}'),test.input);
}
const exception=buildEquation('x^2+y^2=5; x^2-y^2=3');
assert(exception.steps.find(s=>s.title==='Elimino y')?.expected.includes('termine restante'));
for(const step of exception.steps.filter(s=>/Coppia .* · y/.test(s.title))){
 assert(step.operationLatex?.includes('y^{2}'),`Ramo nullo: ${step.operationLatex}`);
 assert(!step.operationLatex?.includes('22^{2}'),`Segni e moltiplicazione: ${step.operationLatex}`);
}
for(const input of ['x=1;','sqrt(x)=1; y=0','x^2+y^2+z=1; z=0','x=1; y=2; z=3; x+y=3; z=3'])assert.throws(()=>buildEquation(input),input);
for(const input of ['x+y=2','(x)^(-1/99)=2'])assert(!/Sistema/.test(buildEquation(input).family),input);
const symbolicCheck=buildEquation('x*y=0; x=0').steps.find(s=>s.title==='Verifica');
assert(symbolicCheck?.progressLatex?.includes('F e G'),'Anche il percorso simbolico richiede una verifica documentata.');
const lineare=buildEquation('x+y=3; x-y=1');
assert(lineare.steps.filter(s=>/Coppia .* · x/.test(s.title)).every(s=>!s.formula),'Niente formula quadratica per un’equazione lineare.');
const quadratica=buildEquation('x^2+y^2=5; x-y=1');
assert(quadratica.steps.some(s=>/Coppia .* · x/.test(s.title)&&s.formula?.includes('B^{2}-4AC')),'Promemoria disponibile quando serve.');
const cert=systemCertificate('x^2+y^2=5; x-y=1');assert.deepEqual(cert.R,['-4','-2','2']);
console.log(`PASS ${examples.length} sistemi, reali e complessi, con rami nulli e infiniti, formule KaTeX, PDF senza verifica finale e rifiuti sicuri.`);

