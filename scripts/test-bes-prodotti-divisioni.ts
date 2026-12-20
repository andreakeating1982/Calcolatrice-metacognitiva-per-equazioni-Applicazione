/* Copertura della revisione BES: nessun prodotto di polinomi è svolto
 * prima della risposta, le divisioni effettive sono guidate, i denominatori
 * originali non perdono le condizioni di esistenza. Solo dati sintetici. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {numericAnswer} from '../src/lib/equazioni';
import {monomialAnswer} from '../src/lib/monomialAnswer';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';
import katex from 'katex';
const data:{original:string;latex:string;title:string}[]=[];
let products=0,divisions=0,mono=0;
const nonzero=[-2,-1,1,2];
for(const a of nonzero)for(const b of nonzero)for(const c of [1,2])for(const d of [-1,1]){
 const input=`((${a})*x+(${b}))*((${c})*x+(${d}))=0`;
 const ex=buildNumericalEquation(input),steps=ex.steps.filter(s=>/prodotto tra polinomi · termine/i.test(s.title));
 assert.equal(steps.length,2,`${input}: due binomi devono richiedere due box in totale`);
 for(const s of steps){
  assert.equal(s.kind,'polynomial');assert.equal(polynomialAnswer(s.expected,s.expected),'correct');
  assert(s.equationProgressLatex);katex.renderToString(s.equationProgressLatex!,{throwOnError:true,strict:false});
  data.push({original:input,latex:s.equationProgressLatex!,title:s.title});products++;
 }
}
for(const a of nonzero)for(const b of nonzero)for(const c of [1,2])for(const d of [-1,1]){
 const A=a*c,B=a*d+b*c,C=b*d;
 // Non inserire operazioni 0*x artificiose nella sorgente del dividendo.
 const numerator=`(${A})*x^2${B?`+(${B})*x`:''}+(${C})`;
 const input=`(${numerator})/((${c})*x+(${d}))=0`;
 const ex=buildNumericalEquation(input),steps=ex.steps.filter(s=>/divisione tra polinomi/i.test(s.title));
 const quotients=steps.filter(s=>/· quoziente/i.test(s.title)),remainders=steps.filter(s=>/· resto/i.test(s.title));
 assert(steps.length>2&&quotients.length>=2&&remainders.length===quotients.length,`${input}: divisione non interamente guidata (${steps.length})`);
 assert(!steps.some(s=>/· prodotto/i.test(s.title)&&['(1)\\cdot','(-1)\\cdot'].some(prefix=>s.operationLatex?.startsWith(prefix))),`${input}: non chiedere una moltiplicazione per ±1`);
 assert(ex.steps[0].guideBefore?.some(g=>/condizion/i.test(g.text)),`${input}: condizioni mancanti`);
 for(const s of steps){
  const checker=s.kind==='polynomial'?polynomialAnswer:monomialAnswer;
  assert.equal(checker(s.expected,s.expected),'correct',`${input}: risultato non verificabile ${s.expected}`);
  assert(s.equationProgressLatex);katex.renderToString(s.equationProgressLatex!,{throwOnError:true,strict:false});
  data.push({original:input,latex:s.equationProgressLatex!,title:s.title});divisions++;
 }
}
for(const [input,expected] of [
 ['(6*x)/2+1=0','3x'],['(6*x)/(2*x)=3','3'],['(6*x^2+9*x)/(3*x)=0','2x+3'],
 ['(2*x-3)*5*x=0','10x^2-15x'],['3*x*2*x=0','6x^2'],
] as const){
 const ex=buildNumericalEquation(input),boxes=ex.steps.filter(s=>/Preparazione · (?:divisione|prodotto) (?:di )?(?:monomi|monomio e polinomio|polinomio per monomio)/i.test(s.title));
 assert.equal(boxes.length,1,`${input}: monomi devono avere un solo box`);
 const box=boxes[0],checker=box.kind==='polynomial'?polynomialAnswer:monomialAnswer;
 assert.equal(checker(expected,box.expected),'correct',`${input}: monomio o polinomio incompleto`);
 assert(box.equationProgressLatex);data.push({original:input,latex:box.equationProgressLatex!,title:box.title});mono++;
}
const photo='(2*x^2+3)/(3*x-1)+(2*x+1)/(3*x)=0',photoEx=buildNumericalEquation(photo);
const pairs=photoEx.steps.filter(s=>/prodotto tra polinomi · termine/i.test(s.title));
assert.equal(pairs.length,2,'Foto 6: la moltiplicazione tra due binomi richiede due box');
assert.deepEqual(pairs.map(s=>s.expected),['6x^2-2x','6x^2+x-1']);
const p1=pairs[0].equationProgressLatex!;
assert(p1.includes('6x')&&p1.includes('-2x')&&p1.includes('3x-1'));
assert(!p1.includes('6x^{2}+x-1'),`Foto 6: risultato anticipato ${p1}`);
const unitQuotient=buildNumericalEquation('(x^2-1)/(x-1)=0');
assert(!unitQuotient.steps.some(s=>/divisione tra polinomi · prodotto 2/i.test(s.title)),'Moltiplicare per 1 è un box inutile');
const rational=buildNumericalEquation('(x^2-1)/(x-1)=2');
assert.equal(rational.note,'Nessuna soluzione reale');
assert(rational.finalGuide?.some(g=>/esclu/i.test(g.text)&&g.latex?.includes('x=1')),'La soluzione esclusa deve restare motivata dalle C.E.');
const rationalPills=buildEquationPills(rational);
assert(pillLatex(rationalPills[rationalPills.length-1]).includes('x=1\\quad\\text{escluso}'),'L’ultima pillola deve mostrare il candidato escluso, senza un altro box');
const forbidden=buildNumericalEquation('(x^2-x)/x=-1');
assert.equal(forbidden.note,'Nessuna soluzione reale');
assert(forbidden.finalGuide?.some(g=>g.latex?.includes('x=0')),'Lo zero al denominatore non deve essere accettato');
const remainder=buildNumericalEquation('(x^2+1):(x+1)=0');
assert(remainder.steps.filter(s=>/divisione tra polinomi/i.test(s.title)).length>=3,'La divisione esplicita con resto va guidata');
const proper=buildNumericalEquation('(x^2+1)/(x+1)=0');
assert(!proper.steps.some(s=>/divisione tra polinomi/i.test(s.title)),'Non forzare una lunga divisione con resto nella frazione se non serve');
const ex=buildNumericalEquation('(x^2+3*x+2)/(x+1)=0'),pills=buildEquationPills(ex),answers=ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}));
for(const pill of pills)katex.renderToString(pillLatex(pill),{throwOnError:true,strict:false});
const pdf=buildEquationPdfHtml({student:{nome:'Prova',cognome:'Sintetica',classe:'1A',data:'18/11/2026'},exercise:ex,answers},'https://example.test/');
assert(!/pdf-verifica|>VERIFICA</i.test(pdf));assert(pdf.includes('RISULTATO FINALE'));
assert(ex.answers.some(a=>numericAnswer(a,'-2')==='correct'));
writeFileSync(join(tmpdir(),'widget-bes-prodotti-divisioni-18nov.json'),JSON.stringify(data));
console.log(`PASS BES: ${products} prodotti tra polinomi, ${divisions} box di divisione, ${mono} monomi/polinomi in un box; dominio, anticipo, PDF e resto.`);

