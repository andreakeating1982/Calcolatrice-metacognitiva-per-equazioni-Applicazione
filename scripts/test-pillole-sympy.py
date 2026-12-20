"""Controllo indipendente esatto con SymPy dei passaggi visualizzati.
Dati esclusivamente sintetici. Eseguire dalla radice del progetto.
"""
import json
import subprocess
from pathlib import Path
import sympy as sp
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application, convert_xor

subprocess.run(['pnpm','exec','tsx','scripts/test-pillole-equazioni.ts'], check=True)
rows=json.loads(Path('/tmp/widget-pillole-equazioni-sympy.json').read_text())
x,y,z=sp.symbols('x y z')
TRANS=standard_transformations+(implicit_multiplication_application,convert_xor)

def latex_to_plain(source):
    s=source.replace('\\left','').replace('\\right','').replace('\\cdot','*').replace('\\div','/')
    pos=0
    def group():
        nonlocal pos
        if pos>=len(s) or s[pos]!='{': raise ValueError('gruppo mancante: '+s)
        pos+=1; out=seq('}')
        if pos>=len(s) or s[pos]!='}': raise ValueError('gruppo non chiuso: '+s)
        pos+=1
        return out
    def seq(stop=None):
        nonlocal pos
        out=''
        while pos<len(s) and (stop is None or s[pos]!=stop):
            if s.startswith('\\dfrac',pos) or s.startswith('\\frac',pos):
                pos+=6 if s.startswith('\\dfrac',pos) else 5
                a,b=group(),group();out+=f'(({a})/({b}))'
            elif s[pos]=='{':
                out+='('+group()+')'
            elif s[pos]=='\\':
                raise ValueError('comando inatteso: '+s[pos:])
            else:
                out+=s[pos];pos+=1
        return out
    return seq()

def parse(s):
    return parse_expr(s,local_dict={'x':x,'y':y,'z':z},transformations=TRANS,evaluate=True)

def eqdiff(text,latex=False):
    text=latex_to_plain(text) if latex else text
    parts=text.split('=')
    if len(parts)!=2: raise ValueError('non è un’equazione: '+text)
    return sp.cancel(parse(parts[0])-parse(parts[1]))

def system(text,latex=False):
    if latex:
        prefix,suffix='\\begin{cases}','\\end{cases}'
        if not text.startswith(prefix) or not text.endswith(suffix): raise ValueError('non è un sistema: '+text)
        text=text[len(prefix):-len(suffix)]
        parts=text.split('\\\\')
    else: parts=text.split(';')
    return [eqdiff(p,latex) for p in parts]

def same_proportional(a,b):
    a,b=sp.cancel(a),sp.cancel(b)
    if a==0 or b==0: return a==b
    ratio=sp.cancel(a/b)
    return not ratio.free_symbols and ratio!=0

def rref(eqs):
    a,b=sp.linear_eq_to_matrix(eqs,[x,y,z])
    return a.row_join(b).rref()[0]

counts={}
for i,row in enumerate(rows,1):
    cat=row['category']; counts[cat]=counts.get(cat,0)+1
    try:
        if cat=='single':
            assert sp.cancel(eqdiff(row['original'])-eqdiff(row['latex'],True))==0
        elif cat=='prepare-system':
            before=system(row['original']);after=system(row['latex'],True)
            assert len(before)==len(after) and all(sp.cancel(a-b)==0 for a,b in zip(before,after))
        elif cat=='gauss':
            assert rref(system(row['original']))==rref(system(row['latex'],True))
        elif cat=='elimination':
            f,g=system(row['original']); got=eqdiff(row['latex'],True)
            if row['title'].startswith('Elimino y²'):
                a=sp.Poly(f,y).coeff_monomial(y**2);d=sp.Poly(g,y).coeff_monomial(y**2)
                target=sp.expand(a*g-d*f)
            else: target=sp.resultant(f,g,y)
            assert same_proportional(got,target),f'ottenuto {got}, riferimento {target}'
        else: raise ValueError('categoria ignota: '+cat)
    except Exception as error:
        raise AssertionError(f'Riga {i}, {cat}, {row["original"]}, {row["title"]}: {row["latex"]}: {error}') from error
print(f'PASS SymPy indipendente: {len(rows)} righe esatte; '+', '.join(f'{key}={value}' for key,value in sorted(counts.items())))

