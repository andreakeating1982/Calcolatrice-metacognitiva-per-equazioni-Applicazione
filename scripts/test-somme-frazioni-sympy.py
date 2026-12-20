"""Confronto indipendente e ESATTO per i nuovi box frazionari.
Legge soltanto esempi sintetici generati dal test TypeScript; non usa dati o IA.
"""
import json
import os
import subprocess
import tempfile
from pathlib import Path

import sympy as sp
from sympy.parsing.sympy_parser import (
    convert_xor, implicit_multiplication_application, parse_expr,
    standard_transformations,
)

subprocess.run(['pnpm', 'exec', 'tsx', 'scripts/test-somme-frazioni.ts'], check=True, timeout=240)
path = Path(os.environ.get('FRAZIONI_OUTPUT', str(Path(tempfile.gettempdir()) / 'widget-somme-frazioni-sympy.json')))
rows = json.loads(path.read_text())
x, y, z = sp.symbols('x y z')
transform = standard_transformations + (implicit_multiplication_application, convert_xor)


def latex_to_plain(source):
    source = (source.replace('\\left', '').replace('\\right', '')
              .replace('\\cdot', '*').replace('\\times', '*').replace('\\,', '*'))
    position = 0

    def group():
        nonlocal position
        if position >= len(source) or source[position] != '{':
            raise ValueError('Gruppo mancante: ' + source)
        position += 1
        result = sequence('}')
        if position >= len(source) or source[position] != '}':
            raise ValueError('Gruppo non chiuso: ' + source)
        position += 1
        return result

    def sequence(stop=None):
        nonlocal position
        result = ''
        while position < len(source) and (stop is None or source[position] != stop):
            if source.startswith('\\dfrac', position) or source.startswith('\\frac', position):
                position += 6 if source.startswith('\\dfrac', position) else 5
                numerator, denominator = group(), group()
                result += f'(({numerator})/({denominator}))'
            elif source[position] == '{':
                result += '(' + group() + ')'
            elif source[position] == '\\':
                raise ValueError('Comando non previsto: ' + source[position:])
            else:
                result += source[position]
                position += 1
        return result

    return sequence()


def parse(text):
    return parse_expr(text.lower().replace('−', '-'), local_dict={'x': x, 'y': y, 'z': z},
                      transformations=transform, evaluate=True)


def difference(text):
    parts = text.split('=')
    if len(parts) != 2:
        raise ValueError('Non è una singola equazione: ' + text)
    return sp.expand(parse(parts[0]) - parse(parts[1]))


for index, row in enumerate(rows, 1):
    try:
        operation = parse(latex_to_plain(row['operation']))
        answer = parse(row['expected'])
        assert sp.expand(operation - answer) == 0, f"box non equivalente: {row['operation']} != {row['expected']}"
        original, snapshot = difference(row['original']), difference(latex_to_plain(row['snapshot']))
        assert sp.simplify(original - snapshot) == 0, f"pillola non equivalente: {row['snapshot']}"
    except Exception as error:
        raise AssertionError(f"Riga {index}, {row['original']}: {error}") from error

print(f'PASS SymPy: {len(rows)} box frazionari e pillole equivalenti in aritmetica esatta.')

