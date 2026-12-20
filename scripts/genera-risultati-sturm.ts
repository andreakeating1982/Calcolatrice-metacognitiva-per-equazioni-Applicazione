/* Consuma solo casi sintetici generati dal test indipendente SymPy. */
import {readFileSync,writeFileSync} from 'node:fs';
import {isolateRealPolynomialRoots} from '../src/lib/algebraicRoots';
const cases=JSON.parse(readFileSync('/tmp/sturm-casi-simbolici.json','utf8')) as [string,string][][];
const output=cases.map(coeffs=>{
 try {
  const got=isolateRealPolynomialRoots(coeffs.map(([n,d])=>({n:BigInt(n),d:BigInt(d)})));
  return {total:got.total,intervals:got.intervals.map(i=>[[String(i.left.n),String(i.left.d)],[String(i.right.n),String(i.right.d)]])};
 }catch(e){return {error:e instanceof Error?e.message:String(e)}}
});
writeFileSync('/tmp/sturm-risultati-simbolici.json',JSON.stringify(output));

