"""Verifica indipendente esatta delle trasformazioni delle frazioni.
Dati sintetici, nessun database. Confronto simbolico SymPy, non campioni
numerici; eseguire dalla radice: python3 scripts/test-unita-denominatori-sympy.py
"""
import ast
import json
import subprocess
from pathlib import Path

import sympy as sp
from sympy.parsing.sympy_parser import (
    convert_xor, implicit_multiplication_application, parse_expr,
    standard_transformations,
)

subprocess.run(['pnpm', 'exec', 'tsx', 'scripts/test-unita-denominatori.ts'], check=True, timeout=180)
rows = json.loads(Path('/tmp/widget-equazioni-unita-sympy.json').read_text())
symbols = {name: sp.Symbol(name, real=True) for name in 'xyzab'}
transformations = standard_transformations + (implicit_multiplication_application, convert_xor)


def numeric_integer(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, int):
        return node.value
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        return -numeric_integer(node.operand)
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.UAdd):
        return numeric_integer(node.operand)
    raise ValueError(f'Esponente inatteso: {ast.dump(node)}')


def rational_pair(node):
    """P(n)/Q(n), senza cancellazioni: preserva i fattori originali."""
    if isinstance(node, ast.Constant) and isinstance(node.value, int):
        return sp.Integer(node.value), sp.Integer(1)
    if isinstance(node, ast.Name) and node.id in symbols:
        return symbols[node.id], sp.Integer(1)
    if isinstance(node, ast.UnaryOp):
        num, den = rational_pair(node.operand)
        if isinstance(node.op, ast.USub):
            return -num, den
        if isinstance(node.op, ast.UAdd):
            return num, den
    if isinstance(node, ast.BinOp):
        an, ad = rational_pair(node.left)
        if isinstance(node.op, ast.Pow):
            exponent = numeric_integer(node.right)
            return (an**exponent, ad**exponent) if exponent >= 0 else (ad**(-exponent), an**(-exponent))
        bn, bd = rational_pair(node.right)
        if isinstance(node.op, ast.Add): return an*bd+bn*ad, ad*bd
        if isinstance(node.op, ast.Sub): return an*bd-bn*ad, ad*bd
        if isinstance(node.op, ast.Mult): return an*bn, ad*bd
        if isinstance(node.op, ast.Div): return an*bd, ad*bn
    raise ValueError(f'Espressione non prevista: {ast.dump(node)}')


def latex_plain(text):
    text = text.replace(r'\left', '').replace(r'\right', '').replace(r'\cdot', '*').replace(r'\div', '/')
    pos = 0

    def group():
        nonlocal pos
        if pos >= len(text) or text[pos] != '{': raise ValueError('Manca un gruppo: ' + text)
        pos += 1
        result = sequence('}')
        if pos >= len(text) or text[pos] != '}': raise ValueError('Gruppo non chiuso: ' + text)
        pos += 1
        return result

    def sequence(stop=None):
        nonlocal pos
        result = ''
        while pos < len(text) and (stop is None or text[pos] != stop):
            if text.startswith(r'\dfrac', pos) or text.startswith(r'\frac', pos):
                pos += 6 if text.startswith(r'\dfrac', pos) else 5
                a, b = group(), group()
                result += f'(({a})/({b}))'
            elif text[pos] == '{':
                result += '(' + group() + ')'
            elif text[pos] == '\\':
                raise ValueError('Comando LaTeX inatteso: ' + text[pos:])
            else:
                result += text[pos]
                pos += 1
        return result

    return sequence()


def read_equation(text):
    left, right = text.replace('^', '**').split('=')
    ln, ld = rational_pair(ast.parse(left, mode='eval').body)
    rn, rd = rational_pair(ast.parse(right, mode='eval').body)
    return sp.expand(ln*rd-rn*ld)


def read_cleared(latex):
    left, right = latex_plain(latex).split('=')
    left = parse_expr(left, local_dict=symbols, transformations=transformations)
    right = parse_expr(right, local_dict=symbols, transformations=transformations)
    return sp.expand(left-right)


for row in rows:
    expected = read_equation(row['input'])
    actual = read_cleared(row['cleared'])
    assert sp.expand(expected-actual) == 0, (row, expected, actual)

assert sp.ask(sp.Q.positive(symbols['x']**2+1)) is True
print(f'PASS SymPy indipendente: {len(rows)} trasformazioni equivalenti esattamente, inclusi segni, potenze e caso parametrico.')

