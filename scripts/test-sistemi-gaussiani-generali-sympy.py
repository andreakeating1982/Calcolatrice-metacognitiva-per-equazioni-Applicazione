"""Risultanti e rami, due coniche gaussiane: controllo indipendente esatto."""
import json, subprocess
from pathlib import Path
import sympy as s
subprocess.run(['pnpm','exec','tsx','scripts/genera-sistemi-gaussiani-generali.ts'],check=True,timeout=180)
records=json.loads(Path('/tmp/widget-sistemi-gaussiani-generali.json').read_text());x,y=s.symbols('x y');I=s.I

def C(v): return s.sympify(v,locals={'i':I,'sqrt':s.sqrt})
def poly(v): return sum(C(q)*x**i for i,q in enumerate(v))
def zero(v): return s.simplify(v)==0
monomials=[1,x,y,x*x,x*y,y*y];checks=0
for row in records:
 assert 'error' not in row,(row['input'],row.get('error'))
 cert=row['certificate'];f=list(map(C,cert['f']));g=list(map(C,cert['g']))
 F=s.expand(sum(c*m for c,m in zip(f,monomials)));G=s.expand(sum(c*m for c,m in zip(g,monomials)))
 b=f[2]+f[4]*x;c=f[0]+f[1]*x+f[3]*x*x;e=g[2]+g[4]*x;h=g[0]+g[1]*x+g[3]*x*x
 a,d=f[5],g[5];L=poly(cert['L']);K=poly(cert['K']);R=poly(cert['R'])
 assert cert['kind']=='quadratic' and not zero(a)
 assert zero(L-(a*e-d*b)) and zero(K-(a*h-d*c)),row
 assert zero(R-(a*K*K-b*K*L+c*L*L)),row
 if G!=0:
  deg=s.Poly(G,y).degree()
  assert zero(R-a**(3-deg)*s.resultant(F,G,y)),row
 assert row['solutionLatex'] and '\\sqrt' in row['solutionLatex'] and not row['answers'],row
 for tx in [s.Integer(-1),s.Integer(0),s.Integer(1),I,1+I]:
  lv=s.expand(L.subs(x,tx));kv=s.expand(K.subs(x,tx));rv=s.expand(R.subs(x,tx))
  for sy in [s.Integer(-1),s.Integer(0),s.Integer(1),I,1+I]:
   actual=zero(F.subs({x:tx,y:sy})) and zero(G.subs({x:tx,y:sy}))
   if not zero(lv): predicted=zero(rv) and zero(lv*sy+kv)
   elif not zero(kv): predicted=False
   else: predicted=zero(F.subs({x:tx,y:sy}))
   assert actual==predicted,(row['input'],tx,sy,actual,predicted)
   checks+=1
print(f'PASS {len(records)} sistemi complessi di due coniche: risultanti esatti e {checks} controlli dei due rami.')

