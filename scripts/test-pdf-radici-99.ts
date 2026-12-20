import assert from 'node:assert/strict';
import {buildEquation} from '../src/lib/equazioni';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';
for(const input of ['(x)^(1/99)=2','(x)^(-1/99)=2','(x)^(-1/98)=-1']){
 const exercise=buildEquation(input);
 assert(exercise.steps.some(s=>/^Verifica candidato/.test(s.title)),input);
 const pdf=buildEquationPdfHtml({student:{nome:'Test',cognome:'Esempio',classe:'3A',data:'01/01/2026'},exercise,answers:exercise.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
 assert(pdf.includes('pdf-verifica-titolo">VERIFICA</div>'),input);
 assert(!pdf.includes('Verifica finale non riportata'),input);
 assert(pdf.includes('ammesso')||pdf.includes('da escludere'),input);
 assert(!pdf.includes('katex-error'),input);
}
console.log('PASS PDF radicali ±99: titolo VERIFICA, sostituzione esatta e condizioni.');

