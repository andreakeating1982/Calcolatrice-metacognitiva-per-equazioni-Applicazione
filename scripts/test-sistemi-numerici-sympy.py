#!/usr/bin/env python3
"""Confronto matriciale indipendente su soli dati sintetici."""
import json, os, tempfile
from pathlib import Path
import sympy as s
path=Path(os.environ.get('SISTEMI_TEST_OUTPUT',str(Path(tempfile.gettempdir())/'widget-equazioni-sistemi-sympy.json')))
items=json.loads(path.read_text())
for item in items:
    A=s.Matrix(item['A']); b=s.Matrix(item['b'])
    if A.det()==0:
        raise AssertionError(f"Matrice singolare imprevista: {item['source']}")
    actual=A.inv()*b
    got=s.Matrix([s.Rational(v) for v in item['answers'].split(';')])
    if actual != got:
        raise AssertionError(f"{item['source']}: SymPy={actual}, app={got}")
print(f'PASS confronto indipendente SymPy: {len(items)} sistemi 3×3 a coefficienti interi.')

