"""Verifica indipendente con SymPy: radici positive e intervalli esatti."""
import json, re, subprocess
from pathlib import Path
import sympy as sp

subprocess.run(['pnpm','exec','tsx','scripts/genera-casi-composti.ts'],check=True,timeout=180)
rows=json.loads(Path('/tmp/risultati-equazioni-composte.json').read_text())
t=sp.symbols('t')
pattern=re.compile(r'\\operatorname\{radice\}_\{\((.*?),(.*?)\)\}\\!\\left\((.*?)=0\\right\)')
def endpoint(text):
    match=re.fullmatch(r'(-?)\\frac\{(\d+)\}\{(\d+)\}',text)
    if match:
        sign=-1 if match.group(1) else 1
        return sign*sp.Rational(int(match.group(2)),int(match.group(3)))
    return sp.Rational(int(text))
checks=0
for row in rows:
    assert 'error' not in row,(row['input'],row.get('error'))
    a,b=row['a'],row['b']
    poly=sp.Poly(t**3+a*t+b,t,domain=sp.QQ)
    expected=int(poly.count_roots(0,sp.oo))
    if row['kind']=='absolute':expected*=2
    sol=row['solution'] or ''
    roots=pattern.findall(sol)
    if row['note']=='Nessuna soluzione reale':
        actual=0
    elif row['kind']=='exponential':
        actual=len(re.findall(r'x_\{\d+\}=',sol))
    elif row['answers']:
        actual=len(row['answers'])
        for answer in row['answers']:
            value=sp.sympify(answer)
            assert sp.simplify(sp.Abs(value)**3+a*sp.Abs(value)+b)==0,(row['input'],answer)
    else:
        actual=len(roots)
    assert actual==expected,(row['input'],actual,expected,row)
    for left,right,_ in roots:
        left,right=endpoint(left),endpoint(right)
        assert left<right,(row['input'],left,right)
        if row['kind']=='exponential':
            assert left>0,(row['input'],left,right)
            branch=poly
        else:
            assert left>0 or right<0,(row['input'],left,right)
            branch=poly if left>0 else sp.Poly(-t**3-a*t+b,t,domain=sp.QQ)
        assert branch.eval(left)!=0 and branch.eval(right)!=0,(row['input'],left,right)
        assert branch.count_roots(left,right)==1,(row['input'],left,right,branch)
        checks+=1
print(f'PASS: {len(rows)} equazioni composte confrontate con SymPy; {checks} intervalli e tutti i conteggi di radici verificati esattamente.')

