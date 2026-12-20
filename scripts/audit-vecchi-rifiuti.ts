/* Inventario delle vecchie attese: non modifica file né database. */
import {buildEquation} from '../src/lib/equazioni';
const items=['x^3+x+1=0','x*(x+1)=3*x=0','|x|=x','2^x+1=8','2^(x)+1=8','sqrt(x^2)=x','1/(x^3+x+1)=0','1/(x-x)=1','2^(x)=3','(-2)^x=1','x^0=1','0^0=1','(x-1)^0/(x+1)=1','log2(x)=log2(x)','log2(x)=log3(x)','log1(x)=1','log2(x)+1=3','log2(x)=1/2','sqrt(x)=sqrt(x)','sqrt(x^3+1)=sqrt(x)','log4(x)=1/17','log2(x^3)=1','2^(x^3)=8','1/(x^7-1)=0','x^7-x^2+1=0','sqrt(x^3+1)=x','|x^3+1|=1','|x^2|=x^2','2^x=3^x','sin(x)=1/2','sin(x^2)=0','sin(x)+1=0','cos(x)=sin(x)','tan(x)=2','(x^2-2)*(x^2+x-1)=1'];
for(const s of items){try{const e=buildEquation(s);console.log('OK\t'+s+'\t'+e.family+'\t'+(e.note||e.solutionLatex||e.answers))}catch(err){console.log('NO\t'+s+'\t'+(err instanceof Error?err.message:String(err)))}}

