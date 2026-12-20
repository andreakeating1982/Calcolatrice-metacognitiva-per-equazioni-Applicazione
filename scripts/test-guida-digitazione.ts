/* Verifica la guida di digitazione della versione corrente: i comandi sono
 * effettivamente digitabili, convertiti e verificabili dal motore locale. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import katex from 'katex';
import {normalizeKeyboardDisplayLive,normalizeKeyboardDisplayNotation,normalizeKeyboardNotation} from '../src/lib/keyboardNotation';
import {equationToLatex} from '../src/lib/equationNotationLatex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';
import {buildNumericalEquation} from '../src/lib/numericExercise';

const root=new URL('../',import.meta.url);
const pdf=readFileSync(new URL('public/guida-notazioni-matematiche.pdf',root));
const html=readFileSync(new URL('docs/guida-notazioni-matematiche.html',root),'utf8');
const generator=readFileSync(new URL('scripts/genera-guida-notazioni-pdf.sh',root),'utf8');
const ui=readFileSync(new URL('src/components/EquationInput.tsx',root),'utf8');
assert.equal(pdf.subarray(0,5).toString(),'%PDF-');assert(pdf.length>10000);
assert(html.includes('<html lang="it">')&&html.includes('scope="col"'));
assert(generator.includes('--pdf-variant pdf/ua-1'));
assert(ui.includes('href="/guida-notazioni-matematiche.pdf"'));
function digita(input:string){let v='';for(const c of input)v=normalizeKeyboardDisplayLive(v+c,v.length+1).value;return v;}
const samples:[string,'real'|'complex'][]=[
 ['x+2*y=0;x-y=-1','real'],['x+y+z=3;x-y=1;z=0','real'],
 ['a*x^2+b*x+c=0','real'],['(a*x+b)*(x-c)*(x-1)=0','real'],
 ['x^2-5*x+6=0','real'],['(x+1)/(x-1)=0','real'],['x^(-1)=2','real'],
 ['(x)^(1/99)=2','real'],['(x)^(-1/99)=2','real'],['sqrt(x)=2','real'],
 ['abs(x-2)=1','real'],['|x-2|=1','real'],['sin(x)=0','real'],['sen(x)=0','real'],
 ['cos(x)=1','real'],['tan(x)=1','real'],['tg(x)=1','real'],['ln(x)=0','real'],
 ['log2(x)=1','real'],['log10(x)=1','real'],['2^(x+1)=8','real'],['x^2+1=0','complex'],
];
for(const [input,domain] of samples){
 const typed=digita(input),pasted=normalizeKeyboardDisplayNotation(input);
 assert.equal(typed,pasted,`digitazione/incolla: ${input}`);
 const normalized=normalizeKeyboardNotation(typed);
 const exercise=buildEquation(normalized,domain);
 assert(exercise.steps.length>0,`motore di base: percorso assente: ${input}`);
 if(input.includes('a*x'))assert.throws(()=>buildNumericalEquation(normalized,domain),/parametri letterali/i,`Il limite dei parametri non è dichiarato: ${input}`);
 else {
  const current=buildNumericalEquation(normalized,domain);
  assert(current.steps.length>0||current.answers.length>0||current.note||current.solutionRows?.length,`percorso corrente assente: ${input}`);
 }
 katex.renderToString(equationToLatex(typed),{throwOnError:true,strict:false});
}
for(const [input,expected] of [
 ['2+3','5'],['5-2','3'],['2*3','6'],['6:2','3'],['6/2','3'],['(3)/(4)','3/4'],
 ['(25)^(1/2)','5'],['(25)^(0.5)','5'],['(27)^(1/3)','3'],['(16)^(1/4)','2'],
 ['(27)^(-1/3)','1/3'],['(8/27)^(1/3)','2/3'],['0.75','3/4'],['1.25','5/4'],
 ['0.3333...','1/3'],['0,3per','1/3'],['0.1666...','1/6'],['0,1_6per','1/6'],
 ['0.4666...','7/15'],['0.2333...','7/30'],
])assert.equal(numericAnswer(digita(input),expected),'correct',`esempio numerico: ${input}`);
assert.equal(numericAnswer('0,333','1/3'),'wrong');
for(const required of ['IL PUNTO E VIRGOLA NEI SISTEMI','x+2*y=0; x-y=-1','x+y+z=3; x-y=1; z=0','a*x^2+b*x+c=0','il percorso guidato con parametri non è ancora disponibile','(x)^(-1/99)=2','TIPOLOGIE SUPPORTATE E LIMITI'])assert(html.includes(required),required);
assert(equationToLatex('x+2y=0;x-y=-1').includes(String.raw`\begin{cases}`));
console.log(`PASS guida digitazione: ${samples.length} notazioni, percorso numerico e limite dei parametri, periodici, indici negativi e comandi verificati.`);

