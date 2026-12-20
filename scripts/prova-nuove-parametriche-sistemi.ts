import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation,nonlinearParametricCertificate,extendedSystemCertificate,triangularSystemCertificate} from '../src/lib/equazioni';
const samples:[string,'real'|'complex'][]=[
 ['a*x^2+b*x+c=0','real'],['a*x^2+b*x+c=0','complex'],
 ['a*x^4+b*x^2+c=0','real'],['a*x^3+b=0','real'],
 ['x/a=1/(x-1)','real'],['(x^2-1)/(x-a)=0','real'],
 ['a*x+b*y=1; x-y=2','real'],['x+y+z=3; x-y=1; z=0','real'],
 ['x/(x-1)=2; y=0','real'],['x^2+a*y^2=1; x-y=0','real'],
 ['x^2+a*y^2=1; x-y=0','complex'],['a*x^2+y^2=1; x+y=2; x-y=0','real'],
 ['x*y=1; x^2+y=2; x-y=0','real'],
 ['x^3=1; y=0','real'],['x^3+y=2; y=x','real'],['x^3+x+1=0; y=x','real'],
 ['x^3/(x-1)=0; y=x','real'],['x^3/(y-x)=0; y=x','real'],
];
for(const [input,domain] of samples){
 try{
  const ex=buildEquation(input,domain);assert(ex.solutionLatex);
  for(const latex of [ex.solutionLatex,...ex.steps.flatMap(s=>[s.operationLatex,s.progressLatex,s.formula])].filter(Boolean) as string[])
   katex.renderToString(latex,{throwOnError:true,strict:false});
  for(const step of ex.steps)if(step.kind==='choice')assert(step.options?.includes(step.expected));
  console.log('PASS',domain,input,ex.family,'steps',ex.steps.length,'formula length',ex.solutionLatex.length);
  if(input.includes(';'))console.log('  CERT',JSON.stringify(/triangolare/i.test(ex.family)?triangularSystemCertificate(input):extendedSystemCertificate(input)));
  else console.log('  CERT',JSON.stringify(nonlinearParametricCertificate(input)));
 }catch(err){console.error('FAIL',domain,input,err);process.exitCode=1;}
}

