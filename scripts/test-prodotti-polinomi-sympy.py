"""Controllo indipendente di prodotti e pillole con SymPy. Dati fittizi.
Per ogni box confronta la risposta con l'operazione e l'intera equazione
aggiornata con l'originale, usando algebra simbolica esatta.
"""
import json
import subprocess
from pathlib import Path
import sympy as sp
from sympy.parsing.sympy_parser import (
    parse_expr, standard_transformations, implicit_multiplication_application, convert_xor,
)

subprocess.run(['pnpm','exec','tsx','scripts/test-prodotti-polinomi-un-box.ts'],check=True)
rows=json.loads(Path('/tmp/widget-equazioni-prodotti-polinomi-sympy.json').read_text())
x,y,z=sp.symbols('x y z')
trans=standard_transformations+(implicit_multiplication_application,convert_xor)

def latex_to_plain(source):
    source=source.replace('\\left','').replace('\\right','').replace('\\cdot','*').replace('\\times','*').replace('\\div','/')
    pos=0
    def group():
        nonlocal pos
        if pos>=len(source) or source[pos]!='{': raise ValueError('Gruppo mancante: '+source)
        pos+=1; result=sequence('}')
        if pos>=len(source) or source[pos]!='}': raise ValueError('Gruppo non chiuso: '+source)
        pos+=1
        return result
    def sequence(stop=None):
        nonlocal pos
        out=''
        while pos<len(source) and (stop is None or source[pos]!=stop):
            if source.startswith('\\dfrac',pos) or source.startswith('\\frac',pos):
                pos+=6 if source.startswith('\\dfrac',pos) else 5
                num,den=group(),group();out+=f'(({num})/({den}))'
            elif source[pos]=='{': out+='('+group()+')'
            elif source[pos]=='\\': raise ValueError('Comando inatteso: '+source[pos:])
            else: out+=source[pos];pos+=1
        return out
    return sequence()

def parse(text):
    return parse_expr(text.lower().replace('−','-'),local_dict={'x':x,'y':y,'z':z},
                      transformations=trans,evaluate=True)

def difference(text):
    parts=text.split('=')
    if len(parts)!=2: raise ValueError('Non è un’equazione: '+text)
    return sp.cancel(parse(parts[0])-parse(parts[1]))

for index,row in enumerate(rows,1):
    try:
        operation=parse(latex_to_plain(row['operation']))
        answer=parse(row['expected'])
        assert sp.expand(operation-answer)==0, f"risposta: {row['operation']} ≠ {row['expected']}"
        before=difference(row['original'])
        after=difference(latex_to_plain(row['snapshot']))
        assert sp.cancel(before-after)==0, f"pillola non equivalente: {row['snapshot']}"
    except Exception as error:
        raise AssertionError(f"Riga {index}: {row['original']}: {error}") from error
print(f'PASS SymPy indipendente: {len(rows)} prodotti esatti e pillole complete equivalenti alle equazioni originarie.')

