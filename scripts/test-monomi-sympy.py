"""Verifica matematica indipendente dei monomi e dell'equazione aggiornata.
Legge le righe sintetiche prodotte da test-monomi-unificati.ts, senza DB.
"""
import json
import subprocess
from pathlib import Path
import sympy as sp
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application, convert_xor

subprocess.run(['pnpm', 'exec', 'tsx', 'scripts/test-monomi-unificati.ts'], check=True)
rows = json.loads(Path('/tmp/widget-equazioni-monomi-sympy.json').read_text())
x = sp.Symbol('x')
transform = standard_transformations + (implicit_multiplication_application, convert_xor)

def plain(latex):
    value = latex.replace('\\left', '').replace('\\right', '').replace('\\cdot', '*')
    return value.replace('{', '(').replace('}', ')')

def parse(value):
    return parse_expr(value, local_dict={'x': x}, transformations=transform, evaluate=True)

def difference(equation):
    left, right = equation.split('=')
    return sp.expand(parse(left) - parse(right))

for row in rows:
    try:
        assert sp.expand(parse(plain(row['operation'])) - parse(row['expected'])) == 0
        assert sp.expand(difference(row['original']) - difference(plain(row['snapshot']))) == 0
    except Exception as error:
        raise AssertionError(f"{row['original']} | {row['operation']} | {row['expected']} | {row['snapshot']}") from error
print(f'PASS SymPy indipendente: {len(rows)} prodotti corretti e pillole equivalenti alle equazioni originali.')

