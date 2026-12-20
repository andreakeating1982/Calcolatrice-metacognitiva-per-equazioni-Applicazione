import {buildEquation} from '../src/lib/equazioni';
for(const input of ['(x^2-2)*(x^2+x-1)=0','(x^2-2)(x^2-3)(x^2+1)=0','sqrt(x)=x^2','sqrt(x^3+1)=sqrt(x^2+1)','|x^3-x|=|x^2-1|','2^(x^3)=256','log2(x^3)=3','1/(x^3-x)=0','x^6-5*x^4+4*x^2=0','|x^6-5*x^4+4*x^2|=|x^6-13*x^4+36*x^2|','|x^5-x|=|x^3-x|']){
 try {const e=buildEquation(input); console.log(e.steps.length,input,e.family);} catch(e){console.log('RIFIUTATA',input,(e as Error).message);}
}

