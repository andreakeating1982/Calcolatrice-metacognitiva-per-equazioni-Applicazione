"""Confronto con SymPy dei segni alle radici, usando soli razionali esatti."""
import json,random,subprocess
from pathlib import Path
import sympy as s
random.seed(1440390)
x=s.symbols('x')
def coeff(p):
    pp=s.Poly(p,x,domain=s.QQ)
    return [[str(v.p),str(v.q)] for v in reversed(pp.all_coeffs())]
def random_poly(deg):
    cs=[random.randint(-5,5) for _ in range(deg)]+[random.choice([-3,-2,-1,1,2,3])]
    return s.Poly(sum(c*x**i for i,c in enumerate(cs)),x,domain=s.QQ)
cases=[]
# Radici razionali e irrazionali, anche con molteplicità e fattori comuni.
for _ in range(100):
    shared=random_poly(random.randint(1,3))
    p=shared**random.randint(1,2)*random_poly(random.randint(1,4))
    if p.degree()>10: continue
    conditions=[shared,random_poly(random.randint(1,4)),s.Poly(1,x),s.Poly(0,x)]
    cases.append((p,conditions))
cases.extend([
 (s.Poly(x*x-2,x),[s.Poly(x*x-2,x),s.Poly(x,x),s.Poly(10**6*x-1414213,x)]),
 (s.Poly(x**3-x-1,x),[s.Poly(x,x),s.Poly(x*x-2,x),s.Poly(x**3-x-1,x)]),
 (s.Poly((x-1)**2*(x+1)**3,x),[s.Poly(x-1,x),s.Poly(x+1,x),s.Poly(x,x)]),
])
Path('/tmp/casi-segni-algebrici.json').write_text(json.dumps([{'p':coeff(p),'conditions':[coeff(q) for q in qs]} for p,qs in cases]))
subprocess.run(['pnpm','exec','tsx','scripts/genera-segni-algebrici.ts'],check=True,timeout=120)
actual=json.loads(Path('/tmp/risultati-segni-algebrici.json').read_text())
checks=0
for idx,((p,qs),results) in enumerate(zip(cases,actual)):
    assert isinstance(results,list),(idx,results)
    assert len(results)==len(p.intervals()),(idx,p,len(results),p.intervals())
    for items in results:
      assert len(items)==len(qs)
      for q,result in zip(qs,items):
        left=s.Rational(*map(int,result['left']));right=s.Rational(*map(int,result['right']))
        assert left<right and p.eval(left)!=0 and p.eval(right)!=0 and p.count_roots(left,right)==1,(idx,p,left,right)
        if q.is_zero: wanted=0
        else:
          common=s.gcd(p,q)
          shared=common.degree()>0 and common.count_roots(left,right)>0
          if shared:wanted=0
          elif q.degree()==0:wanted=s.sign(q.LC())
          else:
            assert q.eval(left)!=0 and q.eval(right)!=0 and q.count_roots(left,right)==0,(idx,p,q,left,right)
            wanted=s.sign(q.eval(left))
        assert result['sign']==wanted,(idx,p,q,result,wanted)
        checks+=1
print(f'PASS: {len(cases)} polinomi, {checks} confronti esatti di segni e fattori comuni verificati con SymPy.')

