/* Verifiche indipendenti: somme lineari di seno/coseno, dati sintetici. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,numericAnswer} from '../src/lib/equazioni';
const examples=['cos(x)=sin(x)','sin(x)+cos(x)=1','sin(x)-cos(x)=0','2*sin(2*x+1)+3*cos(2*x+1)=1','sin(x)+cos(x)=2','2*sin(x)-2*sin(x)+cos(x)-cos(x)=0'];
for(const input of examples){
 const ex=buildEquation(input);assert.match(ex.family,/seno e coseno/,input);
 if(input==='sin(x)+cos(x)=2')assert.equal(ex.note,'Nessuna soluzione reale');
 else if(input.endsWith('cos(x)=0')&&input.startsWith('2*sin'))assert.equal(ex.note,'Tutti i numeri reali');
 else assert.match(ex.solutionLatex||'',/atan2/);
 for(const step of ex.steps){if(step.kind==='number')assert.equal(numericAnswer(step.expected,step.expected),'correct');else assert.ok(step.options?.includes(step.expected));
  for(const tex of [step.operationLatex,step.formula,step.progressLatex])if(tex)katex.renderToString(tex,{throwOnError:true,strict:false});}
 if(ex.solutionLatex)katex.renderToString(ex.solutionLatex,{throwOnError:true,strict:false});
}
for(const s of ['sin(x)+cos(2*x)=1','sin(x)*cos(x)=0','sin(x)+cos(x)=x','1/(sin(x)+cos(x))=1'])assert.throws(()=>buildEquation(s),s);
let cases=0,checks=0;
for(const a of [-3,-2,-1,0,1,2,3])for(const b of [-3,-2,-1,0,1,2,3])if(a||b)for(const c of [-3,-2,-1,0,1,2,3]){
 const input=`(${a})*sin(2*x+1)+(${b})*cos(2*x+1)=(${c})`;
 const ex=buildEquation(input);cases++;
 if(c*c>a*a+b*b){assert.equal(ex.note,'Nessuna soluzione reale',input);continue;}
 assert.match(ex.solutionLatex||'',/atan2/,input);
 const phase=`\\operatorname{atan2}\\!\\left(${b},${a}\\right)`;
 assert.equal((ex.solutionLatex||'').split(phase).length-1,2,`${input}: quadrante o coefficienti della fase errati`);
 assert.ok((ex.solutionLatex||'').includes(`${phase}-(1)+2k\\pi}{2}`),`${input}: traslazione o coefficiente di x errati`);
 // Campioni indipendenti: non vengono usati dal motore per decidere nulla.
 const phi=Math.atan2(b,a),alpha=Math.asin(c/Math.hypot(a,b));
 for(const angle of [alpha,Math.PI-alpha])for(const k of [-2,-1,0,1,2]){
  const x=(angle-phi-1+2*k*Math.PI)/2;
  assert.ok(Math.abs(a*Math.sin(2*x+1)+b*Math.cos(2*x+1)-c)<1e-10,input);checks++;
 }
}
console.log(`PASS: ${cases} combinazioni lineari, ${checks} controlli indipendenti di entrambe le famiglie e casi non supportati.`);

