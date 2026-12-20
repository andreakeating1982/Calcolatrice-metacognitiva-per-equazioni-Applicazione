"""Confronta indipendentemente i box raggruppati con algebra esatta.

Ogni operazione deve coincidere con la risposta prevista; ogni pillola deve
essere equivalente all'equazione originaria. Nessun dato personale o DB.
Richiede SymPy separatamente; la suite TypeScript esporta dati sintetici.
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

subprocess.run(['pnpm', 'exec', 'tsx', 'scripts/test-prodotti-limite-box.ts'], check=True, timeout=240)
path = Path(os.environ.get('PRODOTTI_LIMITE_OUTPUT', str(Path(tempfile.gettempdir()) / 'widget-equazioni-prodotti-maxbox-sympy.json')))
rows = json.loads(path.read_text())
x, y, z = sp.symbols('x y z')
transform = standard_transformations + (implicit_multiplication_application, convert_xor)


def latex_to_plain(source):
    source = source.replace('\\left', '').replace('\\right', '').replace('\\cdot', '*').replace('\\times', '*')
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
    return parse_expr(text.lower().replace('−', '-'), local_dict={'x': x, 'y': y, 'z': z}, transformations=transform, evaluate=True)


def difference(text):
    parts = text.split('=')
    if len(parts) != 2:
        raise ValueError('Non è una singola equazione: ' + text)
    return sp.expand(parse(parts[0]) - parse(parts[1]))

for index, row in enumerate(rows, 1):
    try:
        operation = parse(latex_to_plain(row['operation']))
        answer = parse(row['expected'])
        assert sp.expand(operation - answer) == 0, f"risposta non equivalente: {row['operation']} != {row['expected']}"
        assert sp.expand(difference(row['original']) - difference(latex_to_plain(row['snapshot']))) == 0, f"pillola non equivalente: {row['snapshot']}"
    except Exception as error:
        raise AssertionError(f"Riga {index}, {row['original']}: {error}") from error

print(f'PASS SymPy: {len(rows)} box raggruppati con risultato e pillola equivalenti in aritmetica esatta.')

