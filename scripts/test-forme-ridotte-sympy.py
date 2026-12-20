"""Verifica indipendente SymPy di forme ridotte, raccoglimenti e formule numeriche nel PDF."""
import json
import subprocess
from pathlib import Path
import sympy as sp
from sympy.parsing.sympy_parser import (
    parse_expr,
    standard_transformations,
    implicit_multiplication_application,
    convert_xor,
)

subprocess.run(['pnpm', 'exec', 'tsx', 'scripts/test-forme-ridotte-e-pdf.ts'], check=True)
data = json.loads(Path('/tmp/widget-forme-ridotte-sympy.json').read_text())
x = sp.Symbol('x')
TRANS = standard_transformations + (implicit_multiplication_application, convert_xor)

def parse_plain(s: str):
    return sp.simplify(parse_expr(s, local_dict={'x': x, 'i': sp.I, 'sqrt': sp.sqrt}, transformations=TRANS, evaluate=True))

def latex_expr_to_sympy(tex: str):
    s = (tex.replace('\\left', '').replace('\\right', '')
         .replace('\\cdot', '*').replace('\\mathrm{i}', 'I'))
    pos = 0
    def group():
        nonlocal pos
        assert s[pos] == '{', f'Attesa graffa in {s[pos:]}'
        pos += 1
        val = seq('}')
        assert s[pos] == '}', f'Graffa non chiusa in {s}'
        pos += 1
        return val
    def seq(stop=None):
        nonlocal pos
        out = ''
        while pos < len(s) and (stop is None or s[pos] != stop):
            if s.startswith('\\dfrac', pos) or s.startswith('\\frac', pos):
                pos += 6 if s.startswith('\\dfrac', pos) else 5
                a, b = group(), group()
                out += f'(({a})/({b}))'
            elif s.startswith('\\sqrt', pos):
                pos += 5
                idx = '2'
                if pos < len(s) and s[pos] == '[':
                    end = s.index(']', pos)
                    idx = s[pos+1:end]
                    pos = end + 1
                rad = group()
                out += f'(sqrt({rad}))' if idx == '2' else f'(({rad})**(1/({idx})))'
            elif s[pos] == '{':
                out += '(' + group() + ')'
            else:
                out += s[pos]
                pos += 1
        return out
    plain = seq()
    return sp.simplify(parse_expr(plain, local_dict={'I': sp.I, 'sqrt': sp.sqrt}, transformations=TRANS, evaluate=True))

# 1. Confronta tutte le soluzioni della griglia contro sp.solve indipendente
checked_roots = 0
for item in data['grid']:
    lhs, rhs = item['input'].split('=')
    poly = sp.expand(parse_plain(lhs) - parse_plain(rhs))
    all_roots = sp.solve(sp.Eq(poly, 0), x)
    if item['domain'] == 'real':
        expected = {sp.simplify(r) for r in all_roots if r.is_real}
    else:
        expected = {sp.simplify(r) for r in all_roots}
    got = {parse_plain(ans) for ans in item['answers']}
    assert len(got) == len(expected), f"{item['input']} ({item['domain']}): numero radici {got} != {expected}"
    for r in expected:
        assert any(sp.simplify(g - r) == 0 for g in got), f"{item['input']} ({item['domain']}): manca {r} in {got}"
    checked_roots += 1

# 2. Confronta le uguaglianze Δ = formula = valore e x_i = formula = valore nel PDF
checked_formulas = 0
for item in data['completeCases']:
    for dp in item['deltaPills']:
        parts = dp.split('=')
        assert len(parts) == 3 and parts[0] == '\\Delta', f'Formato delta errato: {dp}'
        f_val = latex_expr_to_sympy(parts[1])
        r_val = latex_expr_to_sympy(parts[2])
        assert sp.simplify(f_val - r_val) == 0, f"Delta non equivalente: {dp} -> {f_val} vs {r_val}"
        checked_formulas += 1
    for rp in item['rootPills']:
        parts = rp.split('=')
        assert len(parts) == 3, f'Formato formula risolutiva errato: {rp}'
        f_val = latex_expr_to_sympy(parts[1])
        r_val = latex_expr_to_sympy(parts[2])
        assert sp.simplify(f_val - r_val) == 0, f"Radice non equivalente: {rp} -> {f_val} vs {r_val}"
        checked_formulas += 1

print(f'PASS SymPy indipendente: {checked_roots} equazioni (complete, pure, spurie, monomie, binomie, raccoglimento) e {checked_formulas} formule numeriche PDF verificate.')
