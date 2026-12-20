"""Confronto indipendente e deterministico con SymPy; nessun dato utente."""
import json, random, subprocess
from pathlib import Path
import sympy as sp

random.seed(3901440)
x=sp.symbols('x')
cases=[]
for _ in range(120):
    degree=random.randint(3,9)
    coeff=[sp.Rational(random.randint(-6,6),random.randint(1,5)) for _ in range(degree)]
    coeff.append(sp.Rational(random.choice([-3,-2,-1,1,2,3]),random.randint(1,4)))
    cases.append(coeff)
for _ in range(30):
    factors=[random.randint(-4,4) for _ in range(random.randint(3,7))]
    expr=sp.prod(x-r for r in factors)*(x*x+random.randint(1,3))
    p=sp.Poly(expr,x)
    cases.append(list(reversed(p.all_coeffs())))
serialized=[[[str(c.p),str(c.q)] for c in row] for row in cases]
Path('/tmp/sturm-casi-simbolici.json').write_text(json.dumps(serialized))
subprocess.run(['pnpm','exec','tsx','scripts/genera-risultati-sturm.ts'],check=True,timeout=150)
results=json.loads(Path('/tmp/sturm-risultati-simbolici.json').read_text())
assert len(results)==len(cases)
for i,(coeff,got) in enumerate(zip(cases,results)):
    assert 'error' not in got,(i,coeff,got)
    p=sp.Poly(sum(c*x**j for j,c in enumerate(coeff)),x)
    expected=len(p.intervals()) # una voce per ogni radice reale distinta
    assert got['total']==expected,(i,p,got['total'],expected)
    for rawleft,rawright in got['intervals']:
        left=sp.Rational(*map(int,rawleft));right=sp.Rational(*map(int,rawright))
        assert left<right and p.eval(left)!=0 and p.eval(right)!=0,(i,p,left,right)
        assert p.count_roots(left,right)==1,(i,p,left,right,p.count_roots(left,right))
print(f'PASS: {len(cases)} polinomi razionali verificati indipendentemente con SymPy, compresi zeri multipli e controllo di ogni intervallo.')

