#!/usr/bin/env python3
"""Confronto indipendente dei box numerici (soli dati sintetici, nessuna IA)."""
import json
import re
import os
import tempfile
from pathlib import Path
import sympy as s

path=Path(os.environ.get('CALCOLI_TEST_OUTPUT', str(Path(tempfile.gettempdir()) / 'widget-equazioni-calcoli-sympy.json')))
items=json.loads(path.read_text(encoding='utf-8'))
names={'sqrt':s.sqrt,'i':s.I}
for k in range(1,100):
    names[f'root{k}']=(lambda n: (lambda x:s.real_root(x,n) if n%2 else s.root(x,n)))(k)

def parse(expr):
    text=expr.replace('^','**').replace('−','-').replace(' ','')
    # La presentazione scolastica scrive (2)i o 2i senza il punto, anche
    # nelle operazioni complesse. SymPy richiede *: normalizziamo la sola
    # moltiplicazione implicita prima della i, senza modificare i valori.
    text=re.sub(r'(?<=[\d)])(?=i(?:\b|$))','*',text)
    # Una formula complessa può riportare anche i√4: occorre separare
    # la lettera i dal nome della funzione, senza alterare il valore.
    text=re.sub(r'(?<![A-Za-z])i(?=sqrt\()', 'i*', text)
    # È un confronto sui soli campioni sintetici generati dallo script TS.
    if not re.fullmatch(r'[0-9a-zA-Z_+*/().-]+',text):
        raise ValueError(f'carattere non ammesso: {text}')
    return s.sympify(text,locals=names,rational=True)

failures=[]
for item in items:
    try:
        operation=parse(item['expression'])
        expected=parse(item['expected'])
        difference=s.simplify(operation-expected)
        if difference!=0:
            failures.append(f"{item['id']}: {item['expression']} = {operation} ma atteso {expected}; differenza {difference}")
    except Exception as exc:
        failures.append(f"{item['id']}: impossibile confrontare {item['expression']} = {item['expected']}: {exc}")
if failures:
    print('\n'.join(failures[:30]))
    raise SystemExit(f"FAIL: {len(failures)} di {len(items)} operazioni non coincidono con SymPy")
print(f"PASS confronto indipendente SymPy: {len(items)} singole operazioni esatte coincidono.")

