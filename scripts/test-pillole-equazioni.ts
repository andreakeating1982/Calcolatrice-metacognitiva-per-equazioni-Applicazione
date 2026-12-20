/* Le pillole sono solo presentazione: test sintetici, nessun dato personale.
 * Genera anche formule da confrontare indipendentemente con SymPy. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import katex from 'katex';
import {buildNumericalEquation, PROGRESS_PILL_VERSION} from '../src/lib/numericExercise';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {equationToLatex} from '../src/lib/equationNotationLatex';

type Sample={input:string;domain?:'real'|'complex'};
const cases:Sample[]=[
 {input:'(x^2-1)/2=(5*x-5)/4'}, {input:'x/2+1/3=x/3+2/5'},
 {input:'(x+1)^2=4'}, {input:'(2*x-1)*(3*x+4)=7'},
 {input:'x*x*x+x=2'}, {input:'x^2+1=0',domain:'complex'},
 {input:'x^4-5*x^2+4=0'}, {input:'(x+1)/(x-1)=2'},
 {input:'sqrt(x+1)=2'}, {input:'sqrt((x+1)^2)=2'},
 {input:'sqrt((x+1)^2)=sqrt((x-1)^2)'}, {input:'sqrt((x+1)^2)+x+10=12'},
 {input:'sqrt((x+1)^2)=(2+2)*2'}, {input:'(x+1)/((x-1)^2)=2'},
 {input:'log2((x+1)^2)=2'}, {input:'sin(2*(x+1))=0'},
 {input:'2^(x+1)=8'}, {input:'|x+1|=3'},
 {input:'x/2+y/3=1;x-y=0'}, {input:'x+2*y=0;x-y=-1'},
 {input:'x^2+y^2=5;x-y=1'}, {input:'x^2+y^2=5;x^2-y^2=3'},
 {input:'x^2+y^2+z^2=3;y=x;z=x'},
 {input:'2*x+y+z=4;x+3*y+z=5;x+y+4*z=6'},
 {input:'x+y+z=3;x-y=1;z=0'}, {input:'x=1;y=2;z=3;x+y+z=6'},
 {input:'x+y=3;x-y=1;2*x=4'}, {input:'2*x=2*x'}, {input:'2*x=2*x+1'},
 {input:'(2x-3)*5x=0'}, {input:'2x*(x+3)+4*(x-2)=7'},
 {input:'(2x+x+1)*3x=0'}, {input:'0*(x+2)+3=0'},
];
for(let a=1;a<=3;a++)for(let b=-3;b<=3;b++)for(let c=1;c<=2;c++){
 const den=(Math.abs(a+b+c)%4)+2,d=(a-b)%5,e=(b+c)%4;
 cases.push({input:`(${a}*x+(${b}))*(${c}*x+(${d}))=(${e}*x+1)/${den}`});
}
for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)if(a||b)
 cases.push({input:`x^2+y^2=${a*a+b*b};x-y=${a-b}`});
const snapshots:{original:string;title:string;latex:string;category:string}[]=[];
let boxes=0,checked=0,skipped=0;
for(const sample of cases){
 let ex;
 try{ex=buildNumericalEquation(sample.input,sample.domain||'real');}
 catch(error){if(checked<29)throw error;skipped++;continue;}
 const pills=buildEquationPills(ex);
 assert.equal(ex.progressPillVersion,PROGRESS_PILL_VERSION);
 assert.equal(pills.length,ex.steps.length,`${sample.input}: una pillola per box`);
 for(const [index,step] of ex.steps.entries()){
  const pill=pills[index],latex=pillLatex(pill);boxes++;
  assert(pill.equation.includes('=')&&!/[?]/.test(pill.equation),`${sample.input} #${index+1}: equazione intera mancante: ${pill.equation}`);
  assert(!/@@CALCOLO@@|QPPILL/.test(latex),`${sample.input} #${index+1}: segnaposto visibile`);
  if(sample.input.includes(';')){
   assert(pill.equation.startsWith('\\begin{cases}')&&pill.equation.endsWith('\\end{cases}'),`${sample.input} #${index+1}: sistema incompleto`);
   const rows=pill.equation.slice('\\begin{cases}'.length,-'\\end{cases}'.length).split('\\\\');
   // 3 incognite per sostituzione: dopo le «Nuove equazioni» (o subito, se non servono calcoli per i nuovi coefficienti)
   // il sistema si riduce davvero a due equazioni in due incognite. Con l'eliminazione le righe restano sempre tutte.
   const total=sample.input.split(';').length;
   const bySubstitution=/^Sistema lineare con 3 incognite$/.test(ex.family)&&ex.steps.some(s=>/^(?:Nuova equazione \d|Equazione in [xyz] ·|Calcolo di [xyz]$)/.test(s.title));
   const reduced=bySubstitution&&!/^Nuova equazione \d/.test(step.title);
   assert.equal(rows.length,reduced?total-1:total,`${sample.input} #${index+1}: righe mancanti`);
  }
  try{katex.renderToString(latex,{throwOnError:true,strict:false});}
  catch(error){throw Error(`${sample.input} #${index+1}, ${step.title}: ${latex}: ${String(error)}`);}
  const snap=step.equationProgressLatex;
  if(!snap)continue;
  if(!sample.input.includes(';')&&/^Preparazione\s*·/.test(step.title))
   snapshots.push({original:sample.input,title:step.title,latex:snap,category:'single'});
  else if(sample.input.includes(';')&&/^Preparazione equazione/.test(step.title))
   snapshots.push({original:sample.input,title:step.title,latex:snap,category:'prepare-system'});
  else if(sample.input.includes(';')&&/^Riga \d+/.test(step.title))
   snapshots.push({original:sample.input,title:step.title,latex:snap,category:'gauss'});
  else if(/^(?:Eliminazione|Elimino y²|Risultante)\s*·/.test(step.title))
   snapshots.push({original:sample.input,title:step.title,latex:snap,category:'elimination'});
 }
 checked++;
}
assert(checked>=80,`Copertura insufficiente: ${checked}`);
const frac=buildNumericalEquation('(x^2-1)/2=(5*x-5)/4'),fp=buildEquationPills(frac);
const divides=frac.steps.filter(s=>/divisione di monomio e polinomio/i.test(s.title));
assert.equal(divides.length,2,'Ogni divisione per monomio è in un unico box');
assert(fp[0].equation.includes('x^{2}')&&fp[0].equation.includes('5x-5'),'La seconda divisione non viene anticipata');
assert(!frac.steps.some(step=>/^Coefficiente [abc]$/.test(step.title)),'I coefficienti non generano box passivi');
const delta=frac.steps.findIndex(s=>s.title==='Calcolo il delta');
assert(delta>=0&&fp[delta].equation.includes('x^{2}'),'Il delta resta associato alla forma normale');
assert(pillLatex(fp[delta]).startsWith('\\Delta=')&&!pillLatex(fp[delta]).includes('x^{2}'),'Delta intero, senza ripetizione');
const roots=frac.steps.flatMap((s,i)=>/^Calcolo x[₁₂]$/.test(s.title)?[i]:[]);
assert.equal(roots.length,2);for(const i of roots)assert(pillLatex(fp[i]).startsWith('x_{'),'Soluzione non nella pillola');
const nested=buildNumericalEquation('x^2+y^2=5;x-y=1'),np=buildEquationPills(nested);
assert(!nested.steps.some(s=>/Coefficiente [abc]$/i.test(s.title)),'Nessun box passivo nel sistema quadratico');
const nestedDelta=nested.steps.findIndex(s=>/^Equazione in [xy] · Calcolo il delta$/.test(s.title));
assert(nestedDelta>=0&&pillLatex(np[nestedDelta]).includes('\\Delta=')&&pillLatex(np[nestedDelta]).includes('\\begin{cases}'),'Delta del sistema in un solo box, sotto la graffa con entrambe le equazioni (19 dicembre)');
const threeSubst=buildNumericalEquation('2*x+y+z=4;x+3*y+z=5;x+y+4*z=6'),gp=buildEquationPills(threeSubst);
assert(threeSubst.steps.some(s=>/^Nuova equazione \d/.test(s.title)),'Il sistema 3×3 si risolve per sostituzione');
assert(gp.slice(0,6).every(p=>p.equation.split('\\\\').length===3),'Le nuove equazioni mantengono il sistema completo (3 righe)');
assert(gp.slice(6).every(p=>p.equation.startsWith('\\begin{cases}')&&p.equation.split('\\\\').length===2),'Poi resta il sistema ridotto a 2 equazioni');
const domain=buildNumericalEquation('sqrt(x+1)=2'),domainPills=buildEquationPills(domain);
assert(pillLatex(domainPills[0]).includes('C.E.')&&pillLatex(domainPills[0]).includes('x+1=4'),'Le condizioni del radicale restano leggibili');
const radical=buildNumericalEquation('sqrt((x+1)^2)=2'),rp=buildEquationPills(radical);
assert(rp[0].equation.includes('\\sqrt{')&&rp[1].equation.includes('\\sqrt{'),'Il risultato resta nel radicando');
const log=buildNumericalEquation('log2((x+1)^2)=2'),lp=buildEquationPills(log);
assert(lp[0].equation.includes('\\log_{2}'),'Il risultato resta nel logaritmo');
const masked=buildNumericalEquation('sqrt((x+1)^2)+x+10=12'),mp=buildEquationPills(masked);
assert(mp[0].equation.endsWith('+x+10=12')&&!mp[0].equation.includes('y'),'Sostituzioni limitate all’argomento corretto');
const excluded=buildNumericalEquation('sqrt(x+1)=x-1'),ep=buildEquationPills(excluded);
assert(pillLatex(ep[ep.length-1]).includes('x=0\\quad\\text{da escludere}'),'Il candidato estraneo va chiarito nell’ultima pillola');
assert(!excluded.steps.some(s=>/verifica/i.test(s.title)),'Nessuna verifica finale');
const output=process.env.PILLOLE_TEST_OUTPUT||join(tmpdir(),'widget-pillole-equazioni-sympy.json');
writeFileSync(output,JSON.stringify(snapshots));
console.log(`PASS ${checked} percorsi, ${boxes} pillole KaTeX complete, ${snapshots.length} righe esportate per controllo indipendente${skipped?`; ${skipped} casi fuori percorso` : ''}.`);

