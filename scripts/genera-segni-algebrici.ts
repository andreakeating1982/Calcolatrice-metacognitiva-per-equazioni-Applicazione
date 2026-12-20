/* Bridge dati fittizi per il confronto esatto indipendente con SymPy. */
import {readFileSync,writeFileSync} from 'node:fs';
import {isolateRealPolynomialRoots,polynomialSignAtIsolatedRoot} from '../src/lib/algebraicRoots';
type R=[string,string];
const input=JSON.parse(readFileSync('/tmp/casi-segni-algebrici.json','utf8')) as {p:R[],conditions:R[][]}[];
const convert=(r:R)=>({n:BigInt(r[0]),d:BigInt(r[1])});
const pair=(r:{n:bigint;d:bigint})=>[String(r.n),String(r.d)];
const result=input.map(({p,conditions})=>{
 try{const poly=p.map(convert);return isolateRealPolynomialRoots(poly).intervals.map(start=>conditions.map(c=>{
  const v=polynomialSignAtIsolatedRoot(poly,c.map(convert),start);
  return {sign:v.sign,left:pair(v.interval.left),right:pair(v.interval.right)};
 }))}catch(e){return {error:String(e)}}
});
writeFileSync('/tmp/risultati-segni-algebrici.json',JSON.stringify(result));

