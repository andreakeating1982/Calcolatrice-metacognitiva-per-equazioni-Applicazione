/* Verifica della successione di Sturm su polinomi indipendenti e radici multiple. */
import assert from 'node:assert/strict';
import {isolateRealPolynomialRoots,type Rational} from '../src/lib/algebraicRoots';
const q=(n:number,d=1):Rational=>({n:BigInt(n),d:BigInt(d)});
const compare=(a:Rational,b:Rational)=>a.n*b.d-b.n*a.d;
const contains=(i:{left:Rational;right:Rational},x:Rational)=>compare(i.left,x)<0n&&compare(x,i.right)<0n;
const cases:{coeffs:number[];count:number;roots?:number[];label:string}[]=[
 {coeffs:[-1,-1,0,1],count:1,label:'x³-x-1'},
 {coeffs:[0,-1,0,1],count:3,roots:[-1,0,1],label:'x³-x'},
 {coeffs:[1,0,0,0,1],count:0,label:'x⁴+1'},
 {coeffs:[1,-4,6,-4,1],count:1,roots:[1],label:'(x-1)⁴'},
 {coeffs:[4,0,-4,0,1],count:2,label:'(x²-2)²'},
 {coeffs:[9,0,-10,0,1],count:4,roots:[-3,-1,1,3],label:'(x²-1)(x²-9)'},
 {coeffs:[-6,11,-6,1],count:3,roots:[1,2,3],label:'tre zeri razionali'},
];
for(const c of cases){
 const result=isolateRealPolynomialRoots(c.coeffs.map(n=>q(n)));
 assert.equal(result.total,c.count,c.label);assert.equal(result.intervals.length,c.count,c.label);
 for(const root of c.roots??[])assert.equal(result.intervals.filter(i=>contains(i,q(root))).length,1,`${c.label}: ${root}`);
 for(const i of result.intervals){assert.equal(i.variationsLeft-i.variationsRight,1,c.label);assert.ok(compare(i.left,i.right)<0n,c.label);}
 for(let j=1;j<result.intervals.length;j++)assert.ok(compare(result.intervals[j-1].right,result.intervals[j].left)<=0n,c.label);
}
function multiply(a:number[],b:number[]):number[]{const c=Array(a.length+b.length-1).fill(0);a.forEach((x,i)=>b.forEach((y,j)=>c[i+j]+=x*y));return c;}
for(const roots of [[-3,-2,-1,0,1,2,3],[1,1,1,2,2,3],[-2,-2,0,0,3,3],[0,0,0],[4,-5,1,-2]]){
 let p=[1];for(const root of roots)p=multiply(p,[-root,1]);
 const got=isolateRealPolynomialRoots(p.map(n=>q(n)));const unique=[...new Set(roots)];
 assert.equal(got.total,unique.length,`${roots}`);for(const root of unique)assert.equal(got.intervals.filter(i=>contains(i,q(root))).length,1,`${roots}: ${root}`);
}
assert.throws(()=>isolateRealPolynomialRoots([q(0)]));
console.log('PASS successione di Sturm esatta: zeri distinti, multipli, nessuno e intervalli disgiunti.');

