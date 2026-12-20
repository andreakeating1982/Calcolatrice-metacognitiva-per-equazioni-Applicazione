import json
import subprocess
from pathlib import Path
import sympy as sp

subprocess.run(['pnpm', 'exec', 'tsx', 'scripts/test-equazioni-radicali-sostituzione.ts'], check=True)
data = json.loads(Path('/tmp/widget-radicali-sympy.json').read_text())

x = sp.Symbol('x', real=True)


def parse_ans(ans_str: str) -> sp.Expr:
    s = ans_str.replace('^', '**')
    return sp.simplify(sp.sympify(s, locals={'sqrt': sp.sqrt, 'root': sp.root}))


def solve_real_equation(expr_str: str):
    expr = eval(
        expr_str,
        {
            'x': x,
            'sqrt': sp.sqrt,
            'root': sp.root,
            'real_root': sp.real_root,
            'Rational': sp.Rational,
        },
    )
    # Per casi con real_root dispari sostituiamo u^3 = argomento per trovare tutte le radici reali
    if 'real_root' in expr_str:
        u = sp.Symbol('u', real=True)
        if 'x-1' in expr_str:
            sub_expr = expr.subs(sp.real_root(x - 1, 3), u)
            u_sols = [r for r in sp.solve(sp.together(sub_expr), u) if r.is_real and r != 0]
            cand = [sp.simplify(r**3 + 1) for r in u_sols]
        else:
            sub_expr = expr.subs(sp.real_root(x, 3), u)
            u_sols = [r for r in sp.solve(sp.together(sub_expr), u) if r.is_real and r != 0]
            cand = [sp.simplify(r**3) for r in u_sols]
    else:
        sol_set = sp.solveset(expr, x, domain=sp.S.Reals)
        assert sol_set == sp.S.EmptySet or isinstance(sol_set, sp.FiniteSet), (
            f'Insieme non finito per {expr_str}: {sol_set}'
        )
        cand = [] if sol_set == sp.S.EmptySet else list(sol_set)

    # Verifica indipendente sostituendo ogni candidato nell'espressione originale
    verified = []
    for c in cand:
        val = expr.subs(x, c)
        if val.has(sp.zoo, sp.oo, -sp.oo, sp.nan):
            continue
        if not val.is_real:
            continue
        if sp.simplify(val) == 0:
            verified.append(sp.simplify(c))
    return verified


checked = 0
for item in data['cases']:
    expected_sympy = solve_real_equation(item['sympyExpr'])
    got_sympy = [parse_ans(a) for a in item['answers']]
    assert len(expected_sympy) == len(got_sympy), (
        f"Numero soluzioni diverso per {item['input']}: SymPy={expected_sympy}, app={item['answers']}"
    )
    unmatched = list(expected_sympy)
    for g in got_sympy:
        idx = next((i for i, e in enumerate(unmatched) if sp.simplify(g - e) == 0), None)
        assert idx is not None, (
            f"Soluzione {g} non confermata da SymPy per {item['input']}: SymPy={expected_sympy}"
        )
        unmatched.pop(idx)
    checked += 1

print(f'test-equazioni-radicali-sympy: ok ({checked} equazioni radicali/fratte certificate con SymPy)')
