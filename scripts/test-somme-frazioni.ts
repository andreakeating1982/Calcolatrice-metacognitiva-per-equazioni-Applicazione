/* Regressioni della revisione BES: un box per ogni coppia di frazioni.
 * Dati sintetici; il confronto indipendente usa scripts/test-somme-frazioni-sympy.py. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import katex from 'katex';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {calculateNumber,numericAnswer,type Exercise,type Step} from '../src/lib/equazioni';
import {fractionSumAnswer} from '../src/lib/fractionSumAnswer';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';
import {equationToLatex} from '../src/lib/equationNotationLatex';
import {segmentNumericStep} from '../src/lib/numericTrace';

const student={nome:'Test',cognome:'Fittizio',classe:'1A',data:'19/11/2026'};
const box=(ex:Exercise)=>ex.steps.filter(s=>s.fractionSum);
const rows:{original:string;operation:string;expected:string;snapshot:string;kind:string}[]=[];
const tex=(value:string)=>katex.renderToString(value,{throwOnError:true,strict:false});
function exercise(input:string):Exercise {
 const ex=buildNumericalEquation(input);
 assert(!ex.steps.some(s=>s.kind==='choice'||/verifica/i.test(s.title)),`${input}: quiz o verifica finale`);
 const pills=buildEquationPills(ex);
 for(const [i,s] of ex.steps.entries()){
  if(s.operationLatex)tex(s.operationLatex);
  if(s.equationProgressLatex)tex(s.equationProgressLatex);
  tex(pillLatex(pills[i]));
  if(s.fractionSum){
   assert(s.noSegment&&!s.requireReduced,`${input}: box frammentabile o riduzione obbligatoria`);
   assert.match(s.prompt,/m\.c\.m\./i);assert.match(s.prompt,/semplificazione è facoltativa/i);
   assert(s.operationLatex&&s.equationProgressLatex,`${input}: mancano operazione e progressione`);
   assert.equal(fractionSumAnswer(s.expected,s.expected),'correct',`${input}: atteso non accettato`);
   rows.push({original:input,operation:s.operationLatex,expected:s.expected,snapshot:s.equationProgressLatex,kind:s.kind});
  }
 }
 return ex;
}
const sample=exercise('x+2/4+3/2=0');
assert.equal(box(sample).length,1);assert.equal(sample.steps.length,1);
const s=box(sample)[0];assert.equal(s.expected,'2');
assert.match(s.operationLatex!,/\\dfrac\{\\left\(1\\cdot 2\\right\)\+\\left\(2\\cdot 3\\right\)\}\{4\}/);
for(const answer of ['(2+6)/4','8/4','2'])assert.equal(fractionSumAnswer(answer,s.expected),'correct',answer);
for(const answer of ['(2+5)/4','7/4','3'])assert.equal(fractionSumAnswer(answer,s.expected),'wrong',answer);
for(const answer of ['2/4+3/2','(1*2+2*3)/4'])assert.equal(fractionSumAnswer(answer,s.expected),'incomplete',answer);
assert.equal(fractionSumAnswer('2/0',s.expected),'unverifiable');
for(const value of ['(2+6)/4','8/4','2']){
 const answer=[{value,attempts:1,revealed:false}],pill=pillLatex(buildEquationPills(sample,answer)[0]);
 const output=buildEquationPdfHtml({student,exercise:sample,answers:answer},'https://example.test/');
 assert(output.includes(`${pill}</annotation>`),`PDF non uguale alla pillola: ${value}`);
 if(value==='(2+6)/4'){assert(pill.includes('2+6')&&!pill.includes('=2'),'Somma anticipata');}
 if(value==='8/4')assert(pill.includes('8')&&pill.includes('4'),'Frazione non ridotta non riportata');
}
const emptyPdf=buildEquationPdfHtml({student,exercise:sample,answers:[]},'https://example.test/');
assert(!emptyPdf.includes('data-pdf-box="1"'),'Pillola non confermata nel PDF');
const three=exercise('x+1/3+2/5+1/2=0');
assert.equal(box(three).length,1,'Tutte le tre frazioni vanno calcolate in un solo box');
assert.equal(box(three)[0].expected,'37/30');
for(const answer of ['(10+12+15)/30','37/30','74/60'])assert.equal(fractionSumAnswer(answer,box(three)[0].expected),'correct',answer);
assert.equal(fractionSumAnswer('11/15',box(three)[0].expected),'wrong','Una somma parziale non va accettata');
const cross=exercise('x+2/4=3/2');assert.equal(box(cross).length,1);
assert.equal(box(cross)[0].expected,'-1');assert.equal(fractionSumAnswer('(2-6)/4','-1'),'correct');
const mono=exercise('x/2+x/3=1');assert.equal(box(mono).length,1);assert.equal(box(mono)[0].kind,'monomial');
for(const value of ['(3+2)/6*x','(3*x+2*x)/6','5*x/6'])assert.equal(fractionSumAnswer(value,box(mono)[0].expected),'correct',value);
for(const value of ['5/6','(3+2)/6'])assert.equal(fractionSumAnswer(value,box(mono)[0].expected),'wrong',value);
for(const input of ['x-2/4+3/2=0','x-2/4-3/2=0','x+2/(-4)+3/2=0','x+(-2/4)-(-3/2)=0','(2/4+3/2)*x=4','x/2=x/3+1','x+2/4=3/2','2/4+3/2=x']){
 const ex=exercise(input);assert(box(ex).length>=1,`${input}: somma non raggruppata`);
 assert(!ex.steps.some(step=>/minimo comune multiplo|denominatore \d|riduco termine/i.test(step.title)),`${input}: passaggi frazionari superflui`);
}
for(const [input,answer] of [['(x+1)/(x-1)=2/4+3/2','3'],['(x+2/4+3/2)/(x-1)=2','4']] as const){
 const ex=exercise(input);assert.equal(box(ex).length,1,`${input}: frazioni da ripetere`);
 assert(ex.steps.some(step=>/condizioni di esistenza/i.test(step.title)&&step.expected==='1'),`${input}: condizione x≠1 assente`);
 assert(ex.answers.some(value=>numericAnswer(value,answer)==='correct'),`${input}: soluzione errata`);
 assert(!ex.steps.some(step=>/^Equazione ottenuta.*prodotto di monomi$/i.test(step.title)),`${input}: ripete i prodotti già svolti`);
}
const identity=exercise('(x-1)/(x-1)+2/4+3/2=3');
assert.match(identity.note||'',/tranne.*1/i);assert.equal(box(identity).length,1,'Identità: frazioni da ripetere');
const system=buildNumericalEquation('x+y=2/4+3/2;x-y=0');
assert.equal(box(system).length,1);
// Con x = y il sistema si risolve per sostituzione: dopo la somma resta una sola equazione in y (non più il sistema).
assert(/^y\+y=/.test(box(system)[0].equationProgressLatex!),'Dopo la somma resta l\u2019equazione ottenuta per sostituzione');
assert(pillLatex(buildEquationPills(system,[{value:'(2+6)/4'}])[0]).startsWith('\\begin{gathered}\\begin{cases}x=y\\\\y+y='),'La pillola mostra l\u2019incognita ricavata nella graffa, accanto all\u2019equazione (19 dicembre: sempre tutte le equazioni del sistema)');
assert(pillLatex(buildEquationPills(system,[{value:'(2+6)/4'}])[0]).includes('2+6'));
for(const input of ['2/4+3/2','2/4-3/2','1/3+2/5+1/2','(2/4+3/2)*5']){
 const expected=calculateNumber(input),op=equationToLatex(input);
 const step:Step={title:'Calcolo numerico',prompt:'Calcolo',kind:'number',expected,operationLatex:op,solvedLeftLatex:op,progressLatex:equationToLatex(expected)};
 const parts=segmentNumericStep(step);
 assert.equal(parts.filter(p=>p.fractionSum).length,1,`Traccia ${input}: un solo box per tutti gli addendi frazionari`);
 for(const part of parts.filter(p=>p.fractionSum)){assert.equal(fractionSumAnswer(part.expected,part.expected),'correct');tex(part.operationLatex!);}
}
let samples=0;
for(const a of [-5,-2,-1,1,2,5])for(const b of [-3,-1,1,2,4])for(const d of [2,3,4,6])for(const e of [2,3,5]){
 if(samples>=360)break;
 const sign=(samples%2)?'-':'+';
 const input=samples%3===0?`x+(${a})/${d}=(${b})/${e}`:`x+(${a})/${d}${sign}(${b})/${e}=0`;
 const ex=exercise(input);assert.equal(box(ex).length,1,`${input}: la coppia richiede un solo box`);
 const operation=box(ex)[0];assert.equal(numericAnswer(operation.expected,operation.expected),'correct');samples++;
}
// Testiamo anche ciò che compare DOPO l'effettiva risposta dell'alunno,
// non soltanto lo snapshot pre-calcolato con la frazione già ridotta.
const dynamicCases:[string,string[]][]=[
 ['x+2/4+3/2=0',['(2+6)/4','8/4','2','(4+12)/8']],
 ['x+2/4-3/2=0',['(2-6)/4','-4/4','-1']],
 ['x-2/4+3/2=0',['(-2+6)/4','4/4','1']],
 ['x-2/4-3/2=0',['(-2-6)/4','-8/4','-2']],
 ['x+2/4=3/2',['(2-6)/4','-4/4','-1']],
 ['x/2+x/3=1',['(3+2)/6*x','5*x/6','(6*x+4*x)/12']],
 ['x/2-x/3=1',['(3-2)/6*x','x/6','2*x/12']],
 ['(x+2/4+3/2)/(x-1)=2',['(2+6)/4','8/4','2']],
 ['-(2/4+3/2)*x=0',['(2+6)/4','8/4','2']],
 ['(2/4+3/2)*(x+1)=0',['(2+6)/4','8/4','2']],
 ['x+(2/4+3/2)/(x-1)=2',['(2+6)/4','8/4','2']],
 ['x+1/3+2/5+1/2=0',['(10+12+15)/30','37/30','74/60']],
];
let dynamic=0;
for(const [original,values] of dynamicCases){
 const ex=buildNumericalEquation(original),i=ex.steps.findIndex(step=>step.fractionSum);
 assert(i>=0,`${original}: box frazionario assente`);
 const step=ex.steps[i];assert(step.operationLatex);
 for(const value of values){
  assert.equal(fractionSumAnswer(value,step.expected),'correct',`${original}: ${value}`);
  const answers=ex.steps.slice(0,i).map(part=>({value:part.expected})).concat([{value}]);
  const pill=pillLatex(buildEquationPills(ex,answers)[i]);tex(pill);
  assert(!pill.includes('@@FRACTION_RESULT@@'),`${original}: segnaposto non sostituito`);
  rows.push({original,operation:step.operationLatex,expected:step.expected,snapshot:pill,kind:step.kind});dynamic++;
 }
}
const grouped=buildNumericalEquation('x+1/3+2/5+1/2=0');
assert.equal(grouped.steps.length,1);
const groupedAnswer={value:'(10+12+15)/30'};
assert.equal(fractionSumAnswer(groupedAnswer.value,grouped.steps[0].expected),'correct');
const groupedPill=pillLatex(buildEquationPills(grouped,[groupedAnswer])[0]);
assert(groupedPill.includes('10+12+15'),'La risposta non semplificata di tutti gli addendi non è conservata');
rows.push({original:grouped.original,operation:grouped.steps[0].operationLatex!,expected:grouped.steps[0].expected,snapshot:groupedPill,kind:grouped.steps[0].kind});dynamic++;
const filename=join(tmpdir(),'widget-somme-frazioni-sympy.json');writeFileSync(filename,JSON.stringify(rows));
console.log(`PASS somme frazionarie: esempio, forme equivalenti, segni, ${samples} casi sintetici, ${dynamic} pillole dinamiche, variabili, sistemi, traccia numerica e PDF; ${rows.length} box esportati per confronto indipendente.`);

