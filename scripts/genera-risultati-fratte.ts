/* Bridge per il confronto indipendente con SymPy, solo dati fittizi. */
import {readFileSync,writeFileSync} from 'node:fs';
import {removeForbiddenPolynomialFactors,isolateRealPolynomialRoots} from '../src/lib/algebraicRoots';
type Rat=[string,string];
const input=JSON.parse(readFileSync('/tmp/fratte-casi-simbolici.json','utf8')) as {p:Rat[],d:Rat[][]}[];
const cv=(v:Rat)=>({n:BigInt(v[0]),d:BigInt(v[1])});
const out=input.map(({p,d})=>{const result=removeForbiddenPolynomialFactors(p.map(cv),d.map(x=>x.map(cv)));return {coefficients:result.coefficients.map(v=>[String(v.n),String(v.d)]),total:isolateRealPolynomialRoots(result.coefficients).total}});
writeFileSync('/tmp/fratte-risultati-simbolici.json',JSON.stringify(out));

