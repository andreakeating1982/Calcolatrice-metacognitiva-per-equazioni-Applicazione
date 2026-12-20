/* Dati sintetici per confronto indipendente con SymPy. Non usa IA né DB. */
import {writeFileSync} from 'node:fs';
import {buildEquation,parametricCertificate,numericAnswer} from '../src/lib/equazioni';

type ParamCase={input:string;restrictions:string[];certificate:ReturnType<typeof parametricCertificate>};
type ComplexCase={a:number;b:number;c:number;input:string;answers:string[]};
type CompositionCase={kind:string;a:number;b:number;t:number;input:string;answers:string[];expected:string[]};
const params:ParamCase[]=[],complex:ComplexCase[]=[],compositions:CompositionCase[]=[];
for(let k=-2;k<=2;k++)for(let m=-2;m<=2;m++){
 const paramInputs:[string,string[]][]=[
  [`(a+(${k}))*x+(b+(${m}))=c`,[]],
  [`((a+(${k}))*x+b)/(a-(${m}))=c`,[`a-(${m})`]],
  [`((a+(${k}))*x+b)/(a-(${m}))=(c*x+1)/(b+3)`,[`a-(${m})`,'b+3']],
  [`(a*x+b)/(a-(${k}))=(a*x+b)/(a-(${k}))`,[`a-(${k})`]],
 ];
 for(const [input,restrictions] of paramInputs){
  const exercise=buildEquation(input);if(!exercise.solutionLatex)throw Error(`Senza soluzione parametrica: ${input}`);
  params.push({input,restrictions,certificate:parametricCertificate(input)});
 }
}
for(const input of ['x+y=3','2*x+3*y-z=7','(a*x+b)/a=1','a*x-a*x+b=0','x+(1/a)^0=0']){
 const restrictions=input.includes('/a')?['a']:[];
 params.push({input,restrictions,certificate:parametricCertificate(input)});
}
for(let a=-3;a<=3;a++)if(a)for(let b=-4;b<=4;b++)for(let c=-3;c<=3;c++){
 if(b*b-4*a*c>=0)continue;
 const input=`(${a})*x^2+(${b})*x+(${c})=0`,exercise=buildEquation(input,'complex');
 complex.push({a,b,c,input,answers:exercise.answers});
}
for(const a of [-2,-1,1,2])for(const b of [-2,0,2])for(const t of [0,1,2]){
 const inner=`(${a})*x+(${b})`;
 const examples:[string,string,string[]][]=[
  ['doppia-radice',`sqrt(sqrt(${inner}))=${t}`,[`(${t**4-b})/(${a})`]],
  ['radice-assoluto',`sqrt(abs(${inner}))=${t}`,t===0?[`(${-b})/(${a})`]:[`(${t*t-b})/(${a})`,`(${-t*t-b})/(${a})`]],
  ['radice-log',`sqrt(log2(${inner}))=${t}`,[`(${2**(t*t)-b})/(${a})`]],
  ['esponenziale-radice',`2^(sqrt(${inner}))=${2**t}`,[`(${t*t-b})/(${a})`]],
  ['assoluto-radice',`abs(sqrt(${inner})-1)=${t}`,[1+t,1-t].filter(x=>x>=0).map(x=>`(${x*x-b})/(${a})`)],
 ];
 for(const [kind,input,expectedRaw] of examples){
  const expected=expectedRaw.filter((v,i)=>expectedRaw.findIndex(w=>numericAnswer(v,w)==='correct')===i);
  const exercise=buildEquation(input);
  compositions.push({kind,a,b,t,input,answers:exercise.answers,expected});
 }
}
writeFileSync('/tmp/widget-ampliamento-indipendente.json',JSON.stringify({params,complex,compositions}));
console.log(`Preparati ${params.length} casi parametrici, ${complex.length} quadratiche complesse, ${compositions.length} composizioni.`);

