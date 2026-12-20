"""Controllo autonomo della sostituzione nei sistemi triangolari."""
import itertools,json,subprocess
from pathlib import Path
import sympy as s
subprocess.run(['pnpm','exec','tsx','scripts/genera-sistemi-triangolari.ts'],check=True,timeout=240)
records=json.loads(Path('/home/user/widget-equazioni-check/triangolari.json').read_text())
x,y=s.symbols('x y');ns={'x':x,'y':y}
def p(t):return s.sympify(t,locals=ns)
def z(v):return s.simplify(v)==0
def source(text):
    eq=[];guards=[]
    for line in text.split(';'):
        l,r=line.split('=');ll=s.sympify(l,locals=ns,evaluate=False);rr=s.sympify(r,locals=ns,evaluate=False)
        eq.append(s.together(ll-rr))
        for tree in (ll,rr):
            for node in s.preorder_traversal(tree):
                if node.is_Pow and node.exp.is_number and node.exp<=0:guards.append(node.base)
    return eq,guards
count=ce=0
for rec in records:
    equations,guards=source(rec['input']);cert=rec['certificate'];Y=p(cert['y']);P=p(cert['polynomial']);D=[p(q) for q in cert['restrictions']]
    for xv,yv in itertools.product([-2,-1,0,1,2],repeat=2):
        sub={x:xv,y:yv};allowed=all(not z(t.subs(sub,simultaneous=True)) for t in guards)
        direct=allowed and all(z(t.subs(sub,simultaneous=True)) for t in equations)
        predicted=z(yv-Y.subs(x,xv)) and all(not z(t.subs(x,xv)) for t in D) and z(P.subs(x,xv))
        assert direct==predicted,(rec['input'],sub,direct,predicted,cert)
        if z(yv-Y.subs(x,xv)):
            assert allowed==all(not z(t.subs(x,xv)) for t in D),(rec['input'],sub,guards,D);ce+=1
        count+=1
print(f'PASS {len(records)} sistemi triangolari: {count} coppie esatte e {ce} confronti delle condizioni originali.')

