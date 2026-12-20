/* Collaudo della UI a soli calcoli con esempi sintetici e certi.
 * Crea anche un elenco di operazioni da confrontare con SymPy, separatamente
 * dal verificatore dell'app. Non contiene dati personali. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import katex from 'katex';
import {buildNumericalEquation, reducedAnswer} from '../src/lib/numericExercise';
import {latexMathToPlain} from '../src/lib/numericTrace';
import {numericAnswer,complexAnswer,calculateNumber,calculateComplexNumber} from '../src/lib/equazioni';
import {monomialAnswer} from '../src/lib/monomialAnswer';
import {polynomialAnswer} from '../src/lib/polynomialAnswer';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';

type Case={input:string;domain?:'real'|'complex';solutions?:string[];note?:string;minimum?:number};
const cases:Case[]=[
 {input:'(x^2-1)/2=(5*x-5)/4',solutions:['1','3/2'],minimum:25},
 {input:'(2x-3)*5x=0',solutions:['0','3/2'],minimum:15},
 {input:'(x+2)*(-3)=6',solutions:['-4']},
 {input:'0*(x+2)+3=0',note:'Nessuna soluzione reale'},
 {input:'x^2-5*x+6=0',solutions:['2','3'],minimum:15},
 {input:'x^2-2=0',solutions:['sqrt(2)','-sqrt(2)'],minimum:15},
 {input:'x^2+1=0',note:'Nessuna soluzione reale'},
 {input:'x^2+1=0',domain:'complex',solutions:['i','-i'],minimum:15},
 {input:'x+2=2*x+1',solutions:['1']},
 {input:'2*x=2*x+1',note:'Nessuna soluzione reale'},
 {input:'2*x=2*x',note:'Tutti i numeri reali'},
 {input:'x^4-5*x^2+4=0',solutions:['1','-1','2','-2'],minimum:20},
 {input:'(x+1)*(x-2)=0',solutions:['-1','2']},
 {input:'x^3-6*x^2+11*x-6=0',solutions:['1','2','3'],minimum:25},
 {input:'(x+1)/(x-1)=2',solutions:['3']},
 {input:'(x-1)/(x-1)=x',note:'Nessuna soluzione reale'},
 {input:'sqrt(x+1)=2',solutions:['3']},
 {input:'sqrt(x+1)=x-1',solutions:['3'],minimum:15},
 {input:'(x)^(1/3)=2',solutions:['8']},
 {input:'|x+1|=3',solutions:['-4','2']},
 {input:'2^x=4',solutions:['2']},
 {input:'log2(x)=2',solutions:['4']},
 {input:'sin(x)=0'},
 {input:'x+2*y=0;x-y=-1',solutions:['-2/3;1/3'],minimum:10},
 {input:'x^2+y^2=5;x-y=1',solutions:['2;1','-1;-2'],minimum:30},
 {input:'x^2+y^2=5;x^2-y^2=3',solutions:['2;1','2;-1','-2;1','-2;-1'],minimum:50},
 {input:'x^2+y^2+z^2=3;y=x;z=x',solutions:['1;1;1','-1;-1;-1'],minimum:30},
 {input:'x+y+z=3;x-y=1;z=0',solutions:['2;1;0'],minimum:20},
 {input:'z=2;x+y+z=6;x-y=2',solutions:['3;1;2'],minimum:15},
 {input:'2*x+y+z=4;x+3*y+z=5;x+y+4*z=6',solutions:['1;1;1'],minimum:15},
];
for(let a=1;a<=4;a++)for(let b=-4;b<=4;b++)cases.push({input:`${a}*x+(${b})=0`,solutions:[`${-b}/${a}`]});
for(let r1=-3;r1<=3;r1++)for(let r2=r1;r2<=3;r2++){
 const sum=r1+r2,product=r1*r2;
 cases.push({input:`x^2-(${sum})*x+(${product})=0`,solutions:r1===r2?[String(r1)]:[String(r1),String(r2)]});
}
const operations:{id:string;expression:string;expected:string;kind:string}[]=[];
let total=0;
const student={nome:'Prova',cognome:'Sintetica',classe:'1A',data:'17/11/2026'};
for(const c of cases){
 const ex=buildNumericalEquation(c.input,c.domain||'real');
 assert(ex.steps.length>0||ex.answers.length>0||!!ex.note||!!ex.solutionRows?.length,`${c.input}: risultato e percorso assenti`);
 assert(!ex.steps.some(s=>/verifica/i.test(s.title)),`${c.input}: verifica finale non richiesta`);
 if(c.note)assert.equal(ex.note,c.note,c.input);
 if(c.solutions){
  assert.equal(ex.answers.length,c.solutions.length,`${c.input}: numero di soluzioni`);
  const matches=(a:string,b:string)=>{
   const aa=a.split(';'),bb=b.split(';');
   return aa.length===bb.length&&aa.every((v,i)=>(c.domain==='complex'?complexAnswer:numericAnswer)(v,bb[i])==='correct');
  };
  for(const target of c.solutions)assert(ex.answers.some(got=>matches(got,target)),`${c.input}: manca ${target}; trovate ${ex.answers}`);
 }
 for(const [index,step] of ex.steps.entries()){
  total++;
  assert(step.kind==='number'||step.kind==='complex'||step.kind==='monomial'||step.kind==='polynomial',`${c.input}: quiz in ${step.title}`);
  assert(!step.options?.length,`${c.input}: opzioni residue`);
  assert(!/tra quelli proposti|tra quelle proposte|scegli (?:una|fra)|risposte multiple/i.test(step.prompt),`${c.input}: istruzione da quiz`);
  const checker=step.kind==='polynomial'?polynomialAnswer:step.kind==='monomial'?monomialAnswer:step.kind==='complex'?complexAnswer:numericAnswer;
  assert.equal(checker(step.expected,step.expected),'correct',`${c.input}: atteso non verificabile ${step.title}`);
  for(const latex of [step.operationLatex,step.progressLatex,step.formula,...(step.guideBefore||[]).map(g=>g.latex)].filter(Boolean) as string[]){
   try{katex.renderToString(latex,{throwOnError:true,strict:false});}catch(err){throw Error(`${c.input}, box ${index+1} ${step.title}: LaTeX ${latex}: ${String(err)}`);}
  }
  if(step.operationLatex&&step.kind!=='monomial'&&step.kind!=='polynomial'){
   let plain:string|null=null;
   try{plain=latexMathToPlain(step.operationLatex);}catch{/* operazione simbolica, condizione o lettura coefficiente */}
   if(plain){
    try{
     const calculated=(step.kind==='complex'?calculateComplexNumber:calculateNumber)(plain);
     assert.equal(checker(calculated,step.expected),'correct',`${c.input}, box ${index+1}: ${plain} non corrisponde a ${step.expected}`);
     operations.push({id:`${c.input} #${index+1}: ${step.title}`,expression:plain,expected:step.expected,kind:step.kind});
    }catch(error){
     // Le righe come √4 possono essere presentate come formula di contesto
     // per un coefficiente diverso: falliscono soltanto se sono espressioni
     // puramente numeriche effettivamente interpretabili dal motore.
     if(error instanceof assert.AssertionError)throw error;
    }
   }
  }
 }
}
assert(operations.length>100,`Campione insufficiente di operazioni numeriche: ${operations.length}`);
assert(reducedAnswer('3/4')&&!reducedAnswer('6/8')&&reducedAnswer('0,75'));
// Gli angoli notevoli come sin(x)=1/2 ora hanno il percorso numerico di 4° liceo;
// un valore non notevole come sin(x)=1/3 resta giustamente fuori dal solo calcolo numerico.
for(const input of ['a*x+b=0','a*x^2+b*x+c=0','sin(x)=1/3'])
 assert.throws(()=>buildNumericalEquation(input),/calcoli numerici|percorso/i,`${input}: un caso non disponibile non deve produrre una soluzione parziale`);
assert.throws(()=>buildNumericalEquation('x+y+z=3;2*x+2*y+2*z=6'),/infinite soluzioni/i);
const frac=buildNumericalEquation('(x-1)/(x-1)=x');
assert(frac.answers.length===0&&frac.finalGuide?.some(g=>/esclud/i.test(g.text)),'Il denominatore nullo deve escludere il candidato');
const radical=buildNumericalEquation('sqrt(x+1)=x-1');
assert(radical.answers.length===1&&radical.finalGuide?.some(g=>g.latex?.includes('x=0')&&/esclud|esclus/i.test(g.text)),'Il candidato estraneo va segnalato senza verifica finale');
for(const input of ['sin(x)=0','cos(x)=0','tan(2*x+1)=1']){
 const trig=buildNumericalEquation(input);
 assert(!trig.steps.some(s=>/verifica/i.test(s.title)),`${input}: verifiche finali non richieste`);
 assert(trig.solutionLatex||trig.solutionRows?.length,`${input}: mancano le soluzioni periodiche`);
}
const ex=buildNumericalEquation('(x^2-1)/2=(5*x-5)/4');
const answers=ex.steps.map(s=>({value:s.expected,attempts:1,revealed:false}));
const part=buildEquationPdfHtml({student,exercise:ex,answers:answers.slice(0,1)},'https://example.test/');
assert(!part.includes('RISULTATO FINALE')&&!part.includes('\\frac{3}{4}=0'),'Il PDF parziale anticipa la forma normale');
const firstRoot=ex.steps.findIndex(s=>/^Calcolo x[₁1]$/.test(s.title));
assert(firstRoot>0,'Il primo risultato della formula manca');
const beforeRoot=buildEquationPdfHtml({student,exercise:ex,answers:answers.slice(0,firstRoot)},'https://example.test/');
assert(!beforeRoot.includes('<annotation encoding="application/x-tex">x_{1}=\\frac{3}{2}</annotation>'),'Il PDF parziale anticipa la soluzione non confermata');
const full=buildEquationPdfHtml({student,exercise:ex,answers},'https://example.test/');
assert(!full.includes('pdf-verifica-titolo')&&full.includes('RISULTATO FINALE'),'Il PDF non deve contenere la verifica finale');
assert(full.includes('font-weight:700')&&full.includes('color:#8B4513'));
assert(!full.includes('katex-error'));
const output=process.env.CALCOLI_TEST_OUTPUT||join(tmpdir(),'widget-equazioni-calcoli-sympy.json');
writeFileSync(output,JSON.stringify(operations));
console.log(`PASS ${cases.length} percorsi, ${total} box senza quiz e ${operations.length} operazioni numeriche esportate; PDF, candidati, soluzioni e limiti.`);

