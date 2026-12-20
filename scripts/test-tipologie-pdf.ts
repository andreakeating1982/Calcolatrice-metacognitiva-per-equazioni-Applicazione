import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root = new URL('../',import.meta.url);
const pdf=readFileSync(new URL('public/tipologie-supportate-e-limiti.pdf',root));
const source=readFileSync(new URL('docs/tipologie-supportate.html',root),'utf8');
const page=readFileSync(new URL('src/components/EquationInput.tsx',root),'utf8');
assert.equal(pdf.subarray(0,5).toString(),'%PDF-','File PDF assente o non valido');
assert(pdf.length>10000,'PDF insolitamente piccolo');
for(const term of ['TIPOLOGIE SUPPORTATE','SISTEMI DI EQUAZIONI','NON ANCORA SUPPORTATE','sin(a*x+b)=c','x^2+y^2+z^2=3; y=x; z=x',"target-counter(attr(href), page)"])assert(source.includes(term),term);
for(const id of ['inizio','reali','parametri','sistemi','complessi','limiti'])assert(source.includes(`href="#${id}"`) && source.includes(`id="${id}"`),`Destinazione dell’indice non trovata: ${id}`);
assert(page.includes('href="/tipologie-supportate-e-limiti.pdf"')&&page.includes('download='),'Download non collegato');
assert(!page.includes('<details className="clone-scope">'),'La vecchia tendina non deve rimanere');
console.log('PASS guida PDF: sorgente, firma PDF, argomenti e collegamento di download.');

