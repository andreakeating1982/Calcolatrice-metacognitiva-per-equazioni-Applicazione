/* Elabora soltanto i dati sintetici generati dal confronto indipendente. */
import {readFileSync,writeFileSync} from 'node:fs';
import {buildEquation} from '../src/lib/equazioni';
const inputs=JSON.parse(readFileSync('/tmp/casi-assoluti-indipendenti.json','utf8')) as string[];
const results=inputs.map(input=>{
 try{const ex=buildEquation(input);return {input,family:ex.family,answers:ex.answers,note:ex.note??null,solution:ex.solutionLatex??null};}
 catch(error){return {input,error:String(error)};}
});
writeFileSync('/tmp/risultati-assoluti-indipendenti.json',JSON.stringify(results));

