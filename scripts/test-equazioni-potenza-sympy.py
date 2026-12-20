#!/usr/bin/env python3
"""Verifica indipendente con SymPy su tutte le equazioni esportate da
scripts/test-equazioni-potenza-sostituzione.ts (/tmp/widget-potenza-sympy.json).
Confronta l'insieme esatto delle soluzioni reali (inclusi i domini dei
denominatori originali) con le risposte restituite dal motore."""

import json
import re
import sys
import sympy as sp

x = sp.Symbol("x", real=True)


def parse_expr(s: str) -> sp.Expr:
    # Converte rootK(...) -> (...)**(1/K) con radice reale principale su positivi
    t = s.strip()
    t = t.replace("^", "**")

    def repl_root(match: re.Match) -> str:
        k = int(match.group(1))
        return f"real_root(({match.group(2)}), {k})"

    # Sostituzione bilanciata di rootK(...) e sqrt(...)
    while True:
        m = re.search(r"\broot(\d+)\(", t)
        if not m:
            break
        k = int(m.group(1))
        start_paren = m.end() - 1
        depth = 0
        end_paren = -1
        for idx in range(start_paren, len(t)):
            if t[idx] == "(":
                depth += 1
            elif t[idx] == ")":
                depth -= 1
                if depth == 0:
                    end_paren = idx
                    break
        assert end_paren > start_paren, f"Parentesi non bilanciate in {s}"
        inner = t[start_paren + 1 : end_paren]
        t = t[: m.start()] + f"real_root(({inner}), {k})" + t[end_paren + 1 :]

    ns = {
        "x": x,
        "sqrt": sp.sqrt,
        "real_root": sp.real_root,
        "Rational": sp.Rational,
    }
    # Converte letterali interi in sp.Integer per evitare float in 4/3 ecc.
    t_exact = re.sub(r"(?<![A-Za-z0-9_])(\d+)(?![A-Za-z0-9_])", r"sp_int(\1)", t)
    ns["sp_int"] = sp.Integer
    return sp.sympify(t_exact, locals=ns)


def collect_denominators(expr_str: str):
    """Raccoglie i denominatori espliciti e le potenze negative nell'equazione."""
    # Usiamo SymPy senza semplificare prima di estrarre i denominatori dei sotto-nodi
    raw = expr_str.replace("^", "**")
    raw = re.sub(r"(?<![A-Za-z0-9_])(\d+)(?![A-Za-z0-9_])", r"Integer(\1)", raw)
    tree = sp.sympify(raw, locals={"x": x, "Integer": sp.Integer}, evaluate=False)
    dens = []
    for sub in sp.preorder_traversal(tree):
        if isinstance(sub, sp.Pow):
            base, exp = sub.args
            if exp.is_number and exp < 0:
                dens.append(sp.simplify(base))
    return dens


def main() -> None:
    with open("/tmp/widget-potenza-sympy.json", "r", encoding="utf-8") as fh:
        cases = json.load(fh)

    checked = 0
    for item in cases:
        eq_str = item["equation"]
        lhs_s, rhs_s = eq_str.split("=")
        dens = collect_denominators(lhs_s) + collect_denominators(rhs_s)
        lhs = parse_expr(lhs_s)
        rhs = parse_expr(rhs_s)
        diff = sp.together(lhs - rhs)
        num, den = sp.fraction(diff)
        dens.append(den)

        sol_set = sp.solveset(sp.Eq(sp.expand(num), 0), x, domain=sp.S.Reals)
        assert sol_set == sp.EmptySet or isinstance(sol_set, sp.FiniteSet), f"Solveset non finito per {eq_str}: {sol_set}"

        valid_sympy = []
        for cand in sol_set:
            forbidden = False
            for d in dens:
                val = sp.simplify(d.subs(x, cand))
                if val == 0:
                    forbidden = True
                    break
            if not forbidden:
                # Verifica anche sostituzione diretta in lhs - rhs
                residual = sp.simplify(lhs.subs(x, cand) - rhs.subs(x, cand))
                assert residual == 0, f"Residuo non nullo in SymPy per {eq_str} in {cand}: {residual}"
                valid_sympy.append(sp.simplify(cand))

        sol_latex = item.get("solutionLatex") or ""
        if not item["answers"] and "isolamento esatto" in item["family"].lower() and "radice" in sol_latex:
            # Verifica intervalli razionali disgiunti di Sturm: \operatorname{radice}_{(a,b)}
            raw_intervals = re.findall(r"\\operatorname\{radice\}_\{\(\s*([^,]+)\s*,\s*([^)]+?)\s*\)\}", sol_latex)

            def tex_rat(s_tex: str) -> sp.Rational:
                s_clean = s_tex.strip()
                m_frac = re.match(r"^(-?)\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}$", s_clean)
                if m_frac:
                    sgn = -1 if m_frac.group(1) == "-" else 1
                    return sp.Rational(sgn * int(m_frac.group(2)), int(m_frac.group(3)))
                return sp.Rational(s_clean)

            intervals = [(tex_rat(lo), tex_rat(hi)) for lo, hi in raw_intervals]
            assert len(intervals) == len(valid_sympy), (
                f"Conteggio intervalli di Sturm diverso per {eq_str}: "
                f"intervalli={intervals} vs sympy={valid_sympy}"
            )
            for lo, hi in intervals:
                contained = [r_sym for r_sym in valid_sympy if lo < r_sym.evalf(50) < hi]
                assert len(contained) == 1, f"Intervallo ({lo}, {hi}) non isola una radice unica per {eq_str}: {contained}"
        else:
            app_roots = [sp.simplify(parse_expr(ans)) for ans in item["answers"]]

            assert len(app_roots) == len(valid_sympy), (
                f"Conteggio radici diverso per {eq_str}: "
                f"app={app_roots} vs sympy={valid_sympy}"
            )
            for r_app in app_roots:
                matched = any(
                    sp.simplify(r_app - r_sym) == 0 or abs(complex(r_app.evalf(50) - r_sym.evalf(50))) < 1e-40
                    for r_sym in valid_sympy
                )
                assert matched, f"Radice {r_app} non trovata in SymPy {valid_sympy} per {eq_str}"
                for d in dens:
                    assert sp.simplify(d.subs(x, r_app)) != 0, f"Radice {r_app} annulla denominatore in {eq_str}"
                res = sp.simplify(lhs.subs(x, r_app) - rhs.subs(x, r_app))
                if res != 0:
                    assert abs(complex(res.evalf(50))) < 1e-40, f"Radice {r_app} non verifica {eq_str}: {res}"

        checked += 1

    print(f"PASS SymPy indipendente: {checked}/{len(cases)} equazioni verificate con corrispondenza esatta su R.")


if __name__ == "__main__":
    main()
