"""Controllo indipendente: aritmetica simbolica esatta SymPy, dati sintetici."""
import json, random, subprocess
from pathlib import Path
import sympy as sp

subprocess.run(['pnpm','exec','tsx','scripts/genera-ampliamento-indipendente.ts'],check=True,timeout=180)
rows=json.loads(Path('/tmp/widget-ampliamento-indipendente.json').read_text())
x,a,b,c,y,z=sp.symbols('x a b c y z',real=True)
symbols={'x':x,'a':a,'b':b,'c':c,'y':y,'z':z,'sqrt':sp.sqrt,'i':sp.I}
def expr(s):return sp.sympify(s.replace('^','**'),locals=symbols)
rng=random.Random(791632)
param_checks=undefined=unique=all_real=none=0
for row in rows['params']:
    lhs,rhs=map(expr,row['input'].split('=')); cert=row['certificate']
    A,B=expr(cert['coefficient']),expr(cert['constant'])
    actual_restrictions=[expr(v) for v in cert['restrictions']]
    expected_restrictions=[expr(v) for v in row['restrictions']]
    samples=[{a:sp.Integer(u),b:sp.Integer(v),c:sp.Integer(w),y:sp.Integer(q),z:sp.Integer(r)}
             for u,v,w,q,r in [(0,0,0,0,0),(1,0,0,1,-1),(-1,2,1,-1,2)]]
    samples += [{p:sp.Integer(rng.randint(-3,3)) for p in (a,b,c,y,z)} for _ in range(30)]
    for values in samples:
        allowed=all(sp.simplify(v.subs(values))!=0 for v in expected_restrictions)
        allowed_cert=all(sp.simplify(v.subs(values))!=0 for v in actual_restrictions)
        assert allowed==allowed_cert,(row,values,allowed,allowed_cert)
        if not allowed:
            undefined+=1;continue
        aa,bb=sp.simplify(A.subs(values)),sp.simplify(B.subs(values))
        difference=sp.cancel((lhs-rhs).subs(values))
        if aa!=0:
            root=sp.cancel(-bb/aa)
            assert sp.simplify(difference.subs(x,root))==0,(row,values,root,difference)
            assert sp.simplify(difference.subs(x,root+1))!=0,(row,values,root,difference)
            unique+=1
        elif bb==0:
            assert all(sp.simplify(difference.subs(x,k))==0 for k in (-2,0,3)),(row,values,difference)
            all_real+=1
        else:
            assert all(sp.simplify(difference.subs(x,k))!=0 for k in (-2,0,3)),(row,values,difference)
            none+=1
        param_checks+=1
assert unique and all_real and none and undefined,(unique,all_real,none,undefined)
complex_checks=0
xc=sp.Symbol('xc')  # non imporre l'ipotesi di realità alle radici in ℂ
for row in rows['complex']:
    answers=[expr(v) for v in row['answers']]
    assert len(answers)==2 and sp.simplify(answers[0]-answers[1])!=0,row
    p=row['a']*xc**2+row['b']*xc+row['c']
    expected=sp.solve(p,xc)
    assert all(sp.simplify(p.subs(xc,v))==0 for v in answers),row
    assert all(any(sp.simplify(v-w)==0 for w in expected) for v in answers),(row,expected)
    complex_checks+=1
composition_checks=0
for row in rows['compositions']:
    actual=[sp.simplify(expr(v)) for v in row['answers']]
    expected=[sp.simplify(expr(v)) for v in row['expected']]
    assert len(actual)==len(expected) and set(actual)==set(expected),(row,actual,expected)
    inner=row['a']*x+row['b'];t=sp.Integer(row['t'])
    equation={
      'doppia-radice':lambda:sp.sqrt(sp.sqrt(inner))-t,
      'radice-assoluto':lambda:sp.sqrt(sp.Abs(inner))-t,
      'radice-log':lambda:sp.sqrt(sp.log(inner,2))-t,
      'esponenziale-radice':lambda:2**sp.sqrt(inner)-2**t,
      'assoluto-radice':lambda:sp.Abs(sp.sqrt(inner)-1)-t,
    }[row['kind']]()
    for value in actual:
        assert sp.simplify(equation.subs(x,value))==0,(row,value,equation)
    composition_checks+=1
print(f'PASS SymPy: {len(rows["params"])} equazioni parametriche, {param_checks} assegnazioni esatte ({unique} con x unica, {all_real} identità, {none} impossibili), {undefined} domini esclusi.')
print(f'PASS SymPy: {complex_checks} quadratiche complesse e {composition_checks} composizioni con tutti i risultati confrontati e sostituiti.')

