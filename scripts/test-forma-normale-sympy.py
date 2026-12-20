"""Confronto indipendente esatto: polinomi e singoli conti con SymPy.
Tutti gli esempi sono generati artificialmente; nessun dato personale.
Eseguire: python3 scripts/test-forma-normale-sympy.py"""
import json, re, subprocess
from pathlib import Path
import sympy as s
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application

subprocess.run(['pnpm','exec','tsx','scripts/genera-forma-normale-indipendente.ts'],check=True,timeout=180)
rows=json.loads(Path('/tmp/widget-forma-normale-indipendente.json').read_text())
variables={name:s.Symbol(name) for name in 'xyzabc'}
variables['i']=s.I
transformations=standard_transformations+(implicit_multiplication_application,)

def parse(s0):
    return parse_expr(s0.replace('^','**'),local_dict=variables,transformations=transformations,evaluate=True)

def convert_latex(text):
    text=text.replace(r'\left','').replace(r'\right','').replace(r'\cdot','*').replace(r'\div','/')
    pattern=re.compile(r'\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}')
    for _ in range(8):
        new=pattern.sub(lambda m:f'(({m.group(1)})/({m.group(2)}))',text)
        if new==text: break
        text=new
    text=re.sub(r'\^\{([^{}]+)\}',r'^(\1)',text)
    assert '\\' not in text,(text,'comando non gestito')
    return parse(text)

def equation_expr(text,latex=False):
    left,right=text.split('=')
    p=convert_latex if latex else parse
    return s.expand(p(left)-p(right))

numbers=0
for row in rows:
    origin=row['input'].split(';')
    normal=row['normal']
    if len(origin)>1:
        assert normal.startswith(r'\begin{cases}') and normal.endswith(r'\end{cases}'),row
        normal=normal[len(r'\begin{cases}'):-len(r'\end{cases}')]
        rewritten=normal.split('\\\\')
    else: rewritten=[normal]
    assert len(origin)==len(rewritten),row
    for original,standard in zip(origin,rewritten):
        actual=equation_expr(standard,True); expected=equation_expr(original)
        assert s.simplify(actual-expected)==0,(row,original,standard,expected,actual)
    for step in row['numbers']:
        op=step['operation']
        if r'\operatorname{mcm}' in op:
            values=[int(n) for n in re.findall(r'-?\d+',op)]
            actual=s.ilcm(*values) if len(values)>1 else values[0]
        else: actual=convert_latex(op)
        assert s.simplify(actual-parse(step['expected']))==0,(row['input'],step,actual)
        numbers+=1
print(f'PASS SymPy: equivalenza esatta di {len(rows)} equazioni/sistemi e correttezza di {numbers} singoli calcoli preparatori.')

