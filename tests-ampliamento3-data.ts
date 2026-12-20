import {buildEquation} from './src/lib/equazioni';
// Dataset di collaudo UI: il controllo matematico indipendente è in ampliamento3.test-run.ts.
const inputs=[
 'sqrt(x+3)=sqrt(2*x)',
 'sqrt(x-1)=sqrt(2*x+1)',
 '|x-1|=|2*x+1|',
 '|x+1|=|-x-1|',
 '2^(x^2-1)=8',
 'log4(x)=1/2',
 'log2(x^2-3)=log2(x+1)',
 '(x^3-x)/(x-1)=0',
 '1/(x^3-x)=0',
 '1/(x^4+1)=0',
];
console.log(JSON.stringify(inputs.map(input=>buildEquation(input))));

