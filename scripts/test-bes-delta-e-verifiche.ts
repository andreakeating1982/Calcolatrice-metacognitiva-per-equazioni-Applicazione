/* Regressioni indipendenti per la revisione BES del 18 novembre.
 * Sono utilizzati esclusivamente dati sintetici; l'analisi esterna SymPy
 * viene eseguita da scripts/test-bes-sympy.py dopo la generazione del JSON. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {numericAnswer,complexAnswer,calculateNumber,calculateComplexNumber} from '../src/lib/equazioni';
import {latexMathToPlain} from '../src/lib/numericTrace';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import katex from 'katex';

type Case={input:string;domain?:'real'|'complex';answers?:string[];note?:string};
const cases:Case[]=[
 {input:'x^2-5*x+6=0',answers:['3','2']},
 {input:'[(3*x-1)+2*x]-(-15*x^2+6*x)/2=0',answers:['(-2+sqrt(34))/15','(-2-sqrt(34))/15']},
 {input:'x^2-34=0',answers:['sqrt(34)','-sqrt(34)']},
 {input:'x^2-2*x+1=0',answers:['1']},
 {input:'x^2+1=0',note:'Nessuna soluzione reale'},
 {input:'x^2+1=0',domain:'complex',answers:['i','-i']},
 {input:'x^4-5*x^2+4=0',answers:['1','-1','2','-2']},
 {input:'(x-1)/(x-1)=x',note:'Nessuna soluzione reale'},
 {input:'sqrt(x+1)=x-1',answers:['3']},
 {input:'x+y=5;x-y=1',answers:['3;2']},
];
for(let a=1;a<=3;a++)for(let b=-4;b<=4;b++)for(let c=-3;c<=3;c++)
 cases.push({input:`(${a})*x^2+(${b})*x+(${c})=0`});
const rows:{id:string;expression:string;expected:string;kind:string}[]=[];
let boxes=0;
for(const c of cases){
 const ex=buildNumericalEquation(c.input,c.domain||'real');
 if(c.note)assert.equal(ex.note,c.note,c.input);
 if(c.answers){
  const same=(x:string,y:string)=>{const a=x.split(';'),b=y.split(';');return a.length===b.length&&a.every((v,i)=>(c.domain==='complex'?complexAnswer:numericAnswer)(v,b[i])==='correct');};
  assert.equal(ex.answers.length,c.answers.length,c.input);
  for(const want of c.answers)assert(ex.answers.some(got=>same(got,want)),`${c.input}: manca ${want}`);
 }
 assert(ex.steps.every(s=>!/verifica|controllo candidato|controllo della radice/i.test(s.title)),`${c.input}: presente una verifica finale`);
 for(const s of ex.steps){
  boxes++;
  assert(!/^Calcolo −b$|^Radice del delta$|^Calcolo 2a$|^Numeratore [xt]/i.test(s.title),`${c.input}: box formula superfluo ${s.title}`);
  for(const latex of [s.operationLatex,s.progressLatex,s.formula].filter(Boolean) as string[])katex.renderToString(latex,{throwOnError:true,strict:false});
  if(s.noSegment&&s.operationLatex&&s.kind!=='monomial'&&s.kind!=='polynomial'){
   const expression=latexMathToPlain(s.operationLatex),calculate=s.kind==='complex'?calculateComplexNumber:calculateNumber,check=s.kind==='complex'?complexAnswer:numericAnswer;
   assert.equal(check(calculate(expression),s.expected),'correct',`${c.input}: ${s.title} non equivalente`);
   rows.push({id:`${c.input}|${s.title}`,expression,expected:s.expected,kind:s.kind});
  }
 }
 if(/^Equazione di secondo grado(?: nei numeri complessi)?$/.test(ex.family)){
  const delta=ex.steps.filter(s=>/Calcolo il delta$/i.test(s.title));
  const roots=ex.steps.filter(s=>/Calcolo [xt][₁₂12](?: complessa)?$/i.test(s.title));
  assert.equal(delta.length,1,`${c.input}: il delta deve richiedere un solo box`);
  assert(roots.length<=2,`${c.input}: troppe formule risolutive`);
  assert(!ex.steps.some(s=>/^Calcolo b²$|^Calcolo 4ac$/i.test(s.title)),`${c.input}: delta frammentato`);
 }
 const pills=buildEquationPills(ex);
 assert.equal(pills.length,ex.steps.length,c.input);
 for(const pill of pills)katex.renderToString(pillLatex(pill),{throwOnError:true,strict:false});
 if(cases.indexOf(c)<10){
  const answers=ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}));
  const pdf=buildEquationPdfHtml({student:{nome:'Prova',cognome:'Sintetica',classe:'1A',data:'18/11/2026'},exercise:ex,answers},'https://example.test/');
  assert(!/VERIFICA FINALE|pdf-verifica|>VERIFICA</i.test(pdf),`${c.input}: verifica nel PDF`);
  assert(pdf.includes('RISULTATO FINALE'),`${c.input}: PDF senza risultato`);
 }
}
writeFileSync(join(tmpdir(),'widget-bes-calcoli-18nov.json'),JSON.stringify(rows));
console.log(`PASS BES: ${cases.length} equazioni e sistemi, ${boxes} box, ${rows.length} formule intere, massimo due formule e nessuna verifica; PDF e C.E. mantenute dal motore.`);

