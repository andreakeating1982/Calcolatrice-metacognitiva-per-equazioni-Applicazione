"""Verifica indipendente dei prodotti parametrici con SymPy.

Confronta condizioni originali, fattori ricostruiti e discussione dei casi
su valori reali e complessi esatti. È un campione, non prova universalità.
"""
import itertools,json,subprocess
from pathlib import Path
import sympy as s
subprocess.run(['pnpm','exec','tsx','scripts/genera-prodotti-parametrici.ts'],check=True,timeout=240)
records=json.loads(Path('/home/user/widget-equazioni-check/prodotti-parametrici.json').read_text())
x,a,b,c=s.symbols('x a b c',real=True); ns={'x':x,'a':a,'b':b,'c':c}
def parse(v):return s.sympify(v,locals=ns)
def raw(v):return s.sympify(v.replace(')(',')*('),locals=ns,evaluate=False)
def zero(v):return s.simplify(v)==0

def original(text):
    left,right=text.split('='); L,R=raw(left),raw(right); guards=[]
    for tree in (L,R):
        for node in s.preorder_traversal(tree):
            if node.is_Pow and node.exp.is_number and node.exp<=0: guards.append(node.base)
    return s.together(L-R),guards

def allowed(guards,assignment):
    for guard in guards:
        value=guard.subs(assignment,simultaneous=True)
        if value.has(s.zoo,s.nan) or zero(value): return False
    return True

assignments=[{a:0,b:0,c:0},{a:0,b:1,c:-1},{a:1,b:0,c:1},
 {a:-1,b:-1,c:0},{a:2,b:-1,c:1},{a:1,b:1,c:-1},{a:-1,b:2,c:1}]
checks=guards_checked=identities=0
for rec in records:
    cert=rec['certificate']; equation,source_guards=original(rec['input'])
    factors=list(map(parse,cert['factors']));guards=list(map(parse,cert['restrictions']))
    coefficients=[tuple(map(parse,(v['A'],v['B'],v['C']))) for v in cert['coefficients']]
    for factor,(A,B,C) in zip(factors,coefficients):
        assert zero(factor-(A*x*x+B*x+C)),(rec['input'],factor,A,B,C)
        identities+=1
    # Qualsiasi rapporto tra numeratore di partenza e prodotto dei fattori
    # deve essere un prodotto di costanti o ripetizioni già presenti; nel
    # controllo dei valori si valuta l'intera equazione originale, senza
    # assumere nulla su questo rapporto.
    values=[s.Integer(v) for v in (-2,-1,0,1,2)]
    if rec['domain']=='complex':values += [s.I,-s.I,1+s.I]
    for assignment in assignments:
        for xv in values:
            sub={**assignment,x:xv}
            expected_allowed=allowed(source_guards,sub);reported_allowed=allowed(guards,sub)
            assert expected_allowed==reported_allowed,(rec['input'],sub,source_guards,guards)
            guards_checked+=1
            if not expected_allowed:continue
            exact=zero(equation.subs(sub,simultaneous=True))
            predicted=False
            for A,B,C in coefficients:
                aa,bb,cc=[s.expand(q.subs(assignment,simultaneous=True)) for q in (A,B,C)]
                if not zero(aa):
                    delta=bb*bb-4*aa*cc
                    disc_ok=rec['domain']=='complex' or bool(delta>=0)
                    match=disc_ok and zero((2*aa*xv+bb)**2-delta)
                elif not zero(bb):match=zero(bb*xv+cc)
                else:match=zero(cc)
                predicted=predicted or match
            assert exact==predicted,(rec['input'],sub,exact,predicted,coefficients)
            checks+=1
print(f'PASS {len(records)} prodotti parametrici e {identities} fattori ricostruiti esattamente.')
print(f'PASS {guards_checked} confronti delle condizioni originali e {checks} verifiche delle soluzioni nei reali e nei complessi.')

