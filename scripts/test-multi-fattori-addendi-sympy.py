"""Verifica indipendente con SymPy delle operazioni e pillole raggruppate.

Il JSON viene creato dallo script TypeScript su soli esempi sintetici.
Nessuna approssimazione numerica, dato personale o chiamata IA.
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

subprocess.run(['pnpm', 'exec', 'tsx', 'scripts/test-multi-fattori-addendi.ts'], check=True, timeout=240)
path = Path(os.environ.get('MULTI_GROUP_OUTPUT', str(Path(tempfile.gettempdir()) / 'widget-equazioni-multi-gruppi-sympy.json')))
rows = json.loads(path.read_text(encoding='utf-8'))
x, y, z, t = sp.symbols('x y z t')
transform = standard_transformations + (implicit_multiplication_application, convert_xor)


def latex_to_plain(text):
    text = (text.replace('\\left', '').replace('\\right', '')
            .replace('\\cdot', '*').replace('\\times', '*')
            .replace('\\div', '/').replace('\\,', '*'))
    pos = 0

    def group():
        nonlocal pos
        if pos >= len(text) or text[pos] != '{':
            raise ValueError('Gruppo mancante: ' + text)
        pos += 1
        result = sequence('}')
        if pos >= len(text) or text[pos] != '}':
            raise ValueError('Gruppo non chiuso: ' + text)
        pos += 1
        return result

    def sequence(stop=None):
        nonlocal pos
        out = ''
        while pos < len(text) and (stop is None or text[pos] != stop):
            if text.startswith('\\dfrac', pos) or text.startswith('\\frac', pos):
                pos += 6 if text.startswith('\\dfrac', pos) else 5
                numerator, denominator = group(), group()
                out += f'(({numerator})/({denominator}))'
            elif text[pos] == '{':
                out += '(' + group() + ')'
            elif text[pos] == '\\':
                raise ValueError('Comando non previsto: ' + text[pos:])
            else:
                out += text[pos]
                pos += 1
        return out

    return sequence()


def parse(text):
    return parse_expr(text.replace('−', '-'), local_dict={'x': x, 'y': y, 'z': z, 't': t},
                      transformations=transform, evaluate=True)


def difference(text, latex=False):
    text = latex_to_plain(text) if latex else text
    parts = text.split('=')
    if len(parts) != 2:
        raise ValueError('Non è una singola equazione: ' + text)
    return sp.cancel(parse(parts[0]) - parse(parts[1]))


def same_proportional(a, b):
    a, b = sp.cancel(a), sp.cancel(b)
    if a == 0 or b == 0:
        return a == b
    ratio = sp.cancel(a / b)
    return not ratio.free_symbols and ratio != 0


counts = {'operations': 0, 'single_pills': 0, 'elimination_pills': 0}
for index, row in enumerate(rows, 1):
    try:
        visible = parse(latex_to_plain(row['operation']))
        expected = parse(row['expected'])
        assert sp.cancel(visible - expected) == 0, f"operazione {visible} ≠ {expected}"
        counts['operations'] += 1
        snapshot = row.get('snapshot')
        if snapshot and row['category'] == 'single':
            assert sp.cancel(difference(row['original']) - difference(snapshot, True)) == 0, 'pillola non equivalente'
            counts['single_pills'] += 1
        elif snapshot and row['category'] == 'elimination':
            first, second = row['original'].split(';')
            f, g = difference(first), difference(second)
            shown = difference(snapshot, True)
            if row['title'].startswith('Elimino y²'):
                a = sp.Poly(f, y).coeff_monomial(y**2)
                d = sp.Poly(g, y).coeff_monomial(y**2)
                target = sp.expand(a*g - d*f)
            else:
                target = sp.resultant(f, g, y)
            assert same_proportional(shown, target), 'coefficiente del risultante non equivalente'
            counts['elimination_pills'] += 1
    except Exception as error:
        raise AssertionError(f"Riga {index}, {row['original']}, {row['title']}: {row['operation']}: {error}") from error

assert counts['operations'] >= 180 and counts['single_pills'] >= 100 and counts['elimination_pills'] >= 5
print('PASS SymPy indipendente: ' + ', '.join(f'{key}={value}' for key, value in counts.items()))

