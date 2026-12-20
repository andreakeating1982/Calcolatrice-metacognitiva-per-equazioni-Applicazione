import assert from 'node:assert/strict';
import {buildEquation} from '../src/lib/equazioni';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';
const student={nome:'Test',cognome:'Rossi',classe:'3A',data:'14/11/2026'};
for(const [input,domain] of [
 ['a*x+b=0','real'],['x+y=3','real'],['x/(a-1)=2','real'],
 ['x^2+2*x+5=0','complex'],['sqrt(abs(x-1))=2','real'],['sqrt(log2(x))=2','real'],
] as const){
 const exercise=buildEquation(input,domain);
 const answers=exercise.steps.map(step=>({value:step.expected,attempts:1,revealed:false}));
 const html=buildEquationPdfHtml({exercise,answers,student},'https://example.test/');
 const heading=html.indexOf('class="pdf-verifica-titolo">VERIFICA');
 assert(heading>0&&heading<html.indexOf('RISULTATO FINALE'),input);
 const groups=exercise.steps.reduce((n,s,i)=>n+(/verifica/i.test(s.title)&&(i===0||!/verifica/i.test(exercise.steps[i-1].title))?1:0),0);
 assert.equal((html.match(/class="pdf-verifica-titolo">VERIFICA/g)||[]).length,Math.max(1,groups),`${input}: verifiche nella posizione originale`);
 assert(!html.includes('katex-error'),input);
 if(input==='x^2+2*x+5=0')for(const coefficient of ['a=1','b=2','c=5'])
  assert(html.includes(`${coefficient}</annotation>`),`Il PDF deve riportare anche ${coefficient}`);
 if(exercise.steps.some(s=>/verifica/i.test(s.title))){
  assert(!html.includes('Verifica finale non riportata'),input);
  assert(html.slice(heading).includes('class="pdf-riga"'),input);
 }
 const partial=buildEquationPdfHtml({exercise,answers:answers.slice(0,1),student},'https://example.test/');
 assert(!partial.includes('RISULTATO FINALE'),input);
 console.log(`PASS PDF ${domain}: ${input}, ${answers.length} box.`);
}
console.log('PASS PDF ampliamento: verifica, formule, casi e risultato corretti.');

