"""Confronto indipendente esatto dei fattori vietati; nessun dato personale."""
import json,random,subprocess
from pathlib import Path
import sympy as sp
random.seed(13112026)
x=sp.symbols('x')
def polynomial(degree):
    coeff=[random.randint(-3,3) for _ in range(degree)]+[random.choice([-3,-2,-1,1,2,3])]
    return sp.Poly(sum(c*x**i for i,c in enumerate(coeff)),x,domain=sp.QQ)
def serial(p): return [[str(c.p),str(c.q)] for c in reversed(p.all_coeffs())]
cases=[]
for _ in range(120):
    shared=polynomial(random.randint(1,3))
    p=shared**random.randint(1,3)*polynomial(random.randint(1,4))
    if p.degree()>16: continue
    ds=[shared**random.randint(1,2)*polynomial(random.randint(1,3)),polynomial(random.randint(1,3))]
    cases.append((p,ds))
Path('/tmp/fratte-casi-simbolici.json').write_text(json.dumps([{'p':serial(p),'d':[serial(d) for d in ds]} for p,ds in cases]))
subprocess.run(['pnpm','exec','tsx','scripts/genera-risultati-fratte.ts'],check=True,timeout=120)
results=json.loads(Path('/tmp/fratte-risultati-simbolici.json').read_text())
assert len(results)==len(cases)
for i,((p,ds),actual) in enumerate(zip(cases,results)):
    allowed=p.sqf_part()
    for d in ds:
        common=sp.gcd(allowed,d)
        allowed=allowed.exquo(common)
    coeff=[sp.Rational(int(n),int(d)) for n,d in actual['coefficients']]
    obtained=sp.Poly(sum(c*x**j for j,c in enumerate(coeff)),x,domain=sp.QQ).sqf_part()
    assert obtained.monic()==allowed.monic(),(i,p,ds,obtained,allowed)
    expected=int(allowed.count_roots(-sp.oo,sp.oo)) if allowed.degree()>0 else 0
    assert actual['total']==expected,(i,actual['total'],expected)
print(f'PASS: {len(cases)} fratte sintetiche confrontate con SymPy; fattori vietati, molteplicità e numero di radici reali.')

