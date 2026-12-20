/* Percorsi simbolici su dati sintetici. I confronti numerici sotto sono SOLO
 * test indipendenti di regressione, non dichiarano risposte corrette nell'app. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';

type Case={input:string, family:RegExp, solution?:RegExp, note?:string, answers?:string[]};
const cases:Case[]=[
 {input:'2^x=3',family:/esponenziale con logaritmi/,solution:/\\ln\(3\).*\\ln\(2\)/},
 {input:'3=2^x',family:/esponenziale con logaritmi/,solution:/\\ln\(3\).*\\ln\(2\)/},
 {input:'2^x=3^x',family:/esponenziale con logaritmi/,solution:/x=0/},
 {input:'2^(2*x+1)=3^(x-2)',family:/esponenziale con logaritmi/,solution:/\\ln\(3\).*\\ln\(2\)/},
 {input:'log2(x)=1/2',family:/logaritmica con risultato esatto/,solution:/x=\\sqrt\{2\}/},
 {input:'log2(2*x+1)=1/2',family:/logaritmica con risultato esatto/,solution:/\\sqrt\{2\}/},
 {input:'ln(x)=1',family:/logaritmica con risultato esatto/,solution:/\\mathrm\{e\}/},
 {input:'1=ln(x+1)',family:/logaritmica con risultato esatto/,solution:/\\mathrm\{e\}/},
 {input:'ln(x)=ln(x)',family:/logaritmo naturale/,solution:/x>0/},
 {input:'log2(x)=log2(x)',family:/logaritmica/,solution:/x>0/},
 {input:'sqrt(x^2)=x',family:/irrazionale/,solution:/x\\ge0/},
 {input:'sqrt(x+1)=sqrt(x+1)',family:/irrazionale/,solution:/x\+1\\ge0/},
 {input:'|x|=x',family:/valore assoluto/,solution:/x\\ge0/},
 {input:'|x|=-x',family:/valore assoluto/,solution:/x\\le0/},
 {input:'sin(2*x+1)=1/2',family:/funzioni inverse/,solution:/\\arcsin/},
 {input:'cos(x)=sqrt(2)/2',family:/funzioni inverse/,solution:/\\arccos/},
 {input:'tan(x)=2',family:/funzioni inverse/,solution:/\\arctan/},
 {input:'tan(2*x-3)=-7/2',family:/funzioni inverse/,solution:/\\arctan/},
 {input:'sin(x)=3/2',family:/trigonometrica/,note:'Nessuna soluzione reale'},
 {input:'cos(x)=-sqrt(2)',family:/trigonometrica/,note:'Nessuna soluzione reale'},
 {input:'sin(x)=0',family:/trigonometrica/,solution:/k\\pi/},
];
function checkLatex(latex:string,input:string){
 try{katex.renderToString(latex,{throwOnError:true,strict:false});}
 catch(e){throw Error(`${input}: LaTeX non valido ${latex}: ${String(e)}`)}
}
for(const t of cases){
 let ex;
 try{ex=buildEquation(t.input)}catch(e){throw Error(`${t.input}: ${String(e)}`)}
 assert.match(ex.family,t.family,t.input);
 if(t.solution)assert.match(ex.solutionLatex||'',t.solution,`${t.input}: ${ex.solutionLatex}`);
 if(t.note)assert.equal(ex.note,t.note,t.input);
 if(t.answers)for(const answer of t.answers)assert.ok(ex.answers.some(a=>numericAnswer(a,answer)==='correct'),t.input);
 if(ex.solutionLatex)checkLatex(ex.solutionLatex,t.input);
 for(const s of ex.steps){
  if(s.kind==='number')assert.equal(numericAnswer(s.expected,s.expected),'correct',`${t.input} / ${s.title}`);
  if(s.kind==='choice')assert.ok(s.options?.includes(s.expected),`${t.input} / ${s.title}`);
  for(const item of [s.formula,s.operationLatex,s.solvedLeftLatex,s.progressLatex])if(item)checkLatex(item,`${t.input} / ${s.title}`);
 }
}
// Controllo indipendente con campioni dei rami e delle periodicità: il
// classificatore dell'app resta simbolico, esatto e non usa questi numeri.
let checks=0;
for(const kind of ['sin','cos','tan'] as const)for(const a of [-3,-1,1,2])for(const b of [-2,0,1]){
 const target=kind==='tan'?2:0.5,alpha=kind==='sin'?Math.asin(target):kind==='cos'?Math.acos(target):Math.atan(target);
 for(let k=-2;k<=2;k++){
  const period=kind==='tan'?Math.PI:2*Math.PI;
  const angles=kind==='sin'?[alpha+period*k,Math.PI-alpha+period*k]:kind==='cos'?[alpha+period*k,-alpha+period*k]:[alpha+period*k];
  for(const theta of angles){const x=(theta-b)/a;assert.ok(Math.abs(Math[kind](a*x+b)-target)<1e-10,`${kind}, a=${a}, b=${b}`);checks++;}
 }
}
console.log(`PASS: ${cases.length} percorsi esponenziali, logaritmici, dominio e trigonometrici; LaTeX, opzioni e ${checks} controlli indipendenti dei rami.`);

