"""Controllo indipendente delle trasformazioni BES con aritmetica esatta SymPy.
Lancia prima i due test TypeScript; dati esclusivamente sintetici.
"""
import json
import re
import subprocess
import tempfile
from pathlib import Path
import sympy as sp
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application, convert_xor

subprocess.run(['pnpm','exec','tsx','scripts/test-bes-prodotti-divisioni.ts'],check=True)
subprocess.run(['pnpm','exec','tsx','scripts/test-bes-delta-e-verifiche.ts'],check=True)
rows=json.loads((Path(tempfile.gettempdir())/'widget-bes-prodotti-divisioni-18nov.json').read_text())
formulas=json.loads((Path(tempfile.gettempdir())/'widget-bes-calcoli-18nov.json').read_text())
x,y,z=sp.symbols('x y z')
TRANS=standard_transformations+(implicit_multiplication_application,convert_xor)

def latex_to_plain(source):
    s=source.replace('\\left','').replace('\\right','').replace('\\cdot','*').replace('\\div','/')
    pos=0
    def group():
        nonlocal pos
        if pos>=len(s) or s[pos]!='{': raise ValueError('gruppo mancante: '+s)
        pos+=1;out=seq('}')
        if pos>=len(s) or s[pos]!='}': raise ValueError('gruppo non chiuso: '+s)
        pos+=1;return out
    def seq(stop=None):
        nonlocal pos
        out=''
        while pos<len(s) and (stop is None or s[pos]!=stop):
            if s.startswith('\\dfrac',pos) or s.startswith('\\frac',pos):
                pos+=6 if s.startswith('\\dfrac',pos) else 5
                a,b=group(),group();out+=f'(({a})/({b}))'
            elif s[pos]=='{': out+='('+group()+')'
            elif s[pos]=='\\': raise ValueError('comando inatteso: '+s[pos:])
            else: out+=s[pos];pos+=1
        return out
    return seq()

def parse(text):
    text=re.sub(r'i(?=sqrt\s*\()',r'i*',text)
    return parse_expr(text,local_dict={'x':x,'y':y,'z':z,'sqrt':sp.sqrt,'i':sp.I},transformations=TRANS,evaluate=True)

def difference(text,latex=False):
    text=latex_to_plain(text) if latex else text.replace(':','/')
    parts=text.split('=')
    if len(parts)!=2:raise ValueError('non è una sola equazione: '+text)
    return sp.cancel(parse(parts[0])-parse(parts[1]))

for i,row in enumerate(rows,1):
    try:
        delta=sp.cancel(difference(row['original'])-difference(row['latex'],True))
        assert delta==0, f'differenza non nulla: {delta}'
    except Exception as error:
        raise AssertionError(f'Passaggio {i}, {row["original"]}, {row["title"]}: {row["latex"]}: {error}') from error
for i,row in enumerate(formulas,1):
    try:
        assert sp.simplify(parse(row['expression'])-parse(row['expected']))==0
    except Exception as error:
        raise AssertionError(f'Formula {i}, {row["id"]}: {row["expression"]} != {row["expected"]}: {error}') from error
# I candidati apparentemente ottenuti dopo una cancellazione non devono
# eliminare i vincoli dell'espressione iniziale.
assert sp.cancel((x*x-1)/(x-1)-(x+1))==0
assert (x-1).subs(x,1)==0 and (x+1-2).subs(x,1)==0
assert (x).subs(x,0)==0 and (x-1+1).subs(x,0)==0
print(f'PASS SymPy indipendente: {len(rows)} pillole razionali equivalenti e {len(formulas)} formule esatte; candidati vietati preservati.')

