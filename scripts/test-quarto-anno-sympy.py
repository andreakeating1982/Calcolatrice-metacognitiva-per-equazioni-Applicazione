"""Verifica indipendente con SymPy su tutti i percorsi del 4° anno e complessi
esportati da scripts/test-quarto-anno.ts (/tmp/widget-quarto-anno-sympy.json)."""

import json
import re
import sympy as sp

x = sp.Symbol("x", real=True)
xc = sp.Symbol("x")
k_sym = sp.Symbol("k", integer=True)


def expand_fn_powers(expr: str) -> str:
    cur = expr.replace("π", "pi")
    for _ in range(8):
        m = re.search(r"\b(sin|sen|cos|tan|tg|ln|log\d*)\s*\^\s*(\d+)\s*\(", cur)
        if not m:
            break
        fn, exp = m.group(1), m.group(2)
        open_p = m.end() - 1
        depth = 0
        close_p = -1
        for idx in range(open_p, len(cur)):
            if cur[idx] == "(":
                depth += 1
            elif cur[idx] == ")":
                depth -= 1
                if depth == 0:
                    close_p = idx
                    break
        assert close_p > open_p, f"Parentesi non bilanciate in {expr}"
        inner = cur[open_p + 1 : close_p]
        cur = cur[: m.start()] + f"(({fn}({inner}))**({exp}))" + cur[close_p + 1 :]
    return cur


def parse_plain_side(side: str, domain: str):
    s = expand_fn_powers(side.strip())
    s = s.replace("^", "**")
    s = re.sub(r"\bsen\s*\(", "sin(", s)
    s = re.sub(r"\btg\s*\(", "tan(", s)
    # z usato come incognita complessa equivalente a x quando x non compare
    s = re.sub(r"\bz\b", "x", s)

    # Raccogliamo argomenti dei logaritmi e delle tangenti prima di semplificare
    log_args = []
    tan_args = []

    # logB(...) -> log(..., B), log(...) -> log(..., 10), ln(...) -> log(...)
    while True:
        m = re.search(r"\b(ln|log(\d*))\(", s)
        if not m:
            break
        is_ln = m.group(1) == "ln"
        base_digits = m.group(2)
        open_p = m.end() - 1
        depth = 0
        close_p = -1
        for idx in range(open_p, len(s)):
            if s[idx] == "(":
                depth += 1
            elif s[idx] == ")":
                depth -= 1
                if depth == 0:
                    close_p = idx
                    break
        inner = s[open_p + 1 : close_p]
        log_args.append(inner)
        if is_ln:
            repl = f"sp_ln({inner})"
        else:
            b = base_digits if base_digits else "10"
            repl = f"(sp_ln({inner})/sp_ln(sp_int({b})))"
        s = s[: m.start()] + repl + s[close_p + 1 :]

    # Estrazione argomenti di tan(...)
    pos = 0
    while True:
        m = re.search(r"\btan\(", s[pos:])
        if not m:
            break
        open_p = pos + m.end() - 1
        depth = 0
        close_p = -1
        for idx in range(open_p, len(s)):
            if s[idx] == "(":
                depth += 1
            elif s[idx] == ")":
                depth -= 1
                if depth == 0:
                    close_p = idx
                    break
        tan_args.append(s[open_p + 1 : close_p])
        pos = open_p + 1

    var = xc if domain == "complex" else x
    s_exact = re.sub(r"(?<![A-Za-z0-9_])(\d+)(?![A-Za-z0-9_])", r"sp_int(\1)", s)
    ns = {
        "x": var,
        "e": sp.E,
        "i": sp.I,
        "pi": sp.pi,
        "sqrt": sp.sqrt,
        "sin": sp.sin,
        "cos": sp.cos,
        "tan": sp.tan,
        "sp_ln": sp.log,
        "conj": sp.conjugate,
        "sp_int": sp.Integer,
    }
    expr_sym = sp.sympify(s_exact, locals=ns)
    parsed_logs = [sp.sympify(re.sub(r"(?<![A-Za-z0-9_])(\d+)(?![A-Za-z0-9_])", r"sp_int(\1)", a), locals=ns) for a in log_args]
    parsed_tans = [sp.sympify(re.sub(r"(?<![A-Za-z0-9_])(\d+)(?![A-Za-z0-9_])", r"sp_int(\1)", a), locals=ns) for a in tan_args]
    return expr_sym, parsed_logs, parsed_tans


def latex_rhs_to_sympy(tex: str) -> sp.Expr:
    t = tex.strip()
    t = t.replace(r"\!", "").replace(r"\left", "").replace(r"\right", "")
    t = t.replace(r"\mathrm{i}", "(I)").replace(r"\mathrm{e}", "(E)")
    t = t.replace(r"\pi", "(pi)")
    # \sqrt[k]{A} e \sqrt{A} e \dfrac / \frac
    if "=" in t:
        t = t.split("=")[-1]
    for _ in range(12):
        prev = t
        t = re.sub(r"\^\{([^{}]+)\}", r"**(\1)", t)
        t = re.sub(r"\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}", r"((\1)/(\2))", t)
        t = re.sub(r"\\sqrt\[(\d+)\]\{([^{}]+)\}", r"real_root((\2), \1)", t)
        t = re.sub(r"\\sqrt\{([^{}]+)\}", r"sqrt(\1)", t)
        t = re.sub(r"\\ln\(([^()]+)\)", r"log(\1)", t)
        t = re.sub(r"\\log_\{(\d+)\}\(([^()]+)\)", r"(log(\2)/log(\1))", t)
        t = re.sub(r"\\operatorname\{atan2\}\(([^()]+)\)", r"atan2(\1)", t)
        t = re.sub(r"\\arcsin\(([^()]+)\)", r"asin(\1)", t)
        t = re.sub(r"\\arccos\(([^()]+)\)", r"acos(\1)", t)
        t = re.sub(r"\\arctan\(([^()]+)\)", r"atan(\1)", t)
        if t == prev:
            break
    t = t.replace("^", "**")
    t = t.replace(r"\cos", "cos").replace(r"\sin", "sin").replace(r"\tan", "tan")
    t = t.replace(r"\cdot", "*")
    # Inserimento moltiplicazioni implicite: numero o ) seguito da ( o k o pi o sqrt o cos o sin o I o log
    t = re.sub(r"(\d|\))\s*(?=\(|k\b|pi\b|sqrt\b|real_root\b|cos\b|sin\b|I\b|E\b|log\b)", r"\1*", t)
    t = re.sub(r"\bk\s*(?=\(|pi\b)", "k*", t)
    t = re.sub(r"(?<![A-Za-z0-9_])(\d+)(?![A-Za-z0-9_])", r"sp_int(\1)", t)
    ns = {
        "k": k_sym,
        "pi": sp.pi,
        "I": sp.I,
        "E": sp.E,
        "sqrt": sp.sqrt,
        "real_root": lambda a, k: (a) ** sp.Rational(1, int(k)),
        "cos": sp.cos,
        "sin": sp.sin,
        "tan": sp.tan,
        "asin": sp.asin,
        "acos": sp.acos,
        "atan": sp.atan,
        "atan2": sp.atan2,
        "log": sp.log,
        "sp_int": sp.Integer,
    }
    return sp.sympify(t, locals=ns)


def extract_latex_branches(sol_latex: str):
    clean = re.sub(r",\s*\\qquad\s*k\\in\\mathbb\{Z\}\s*$", "", sol_latex.strip())
    clean = re.sub(r"^\\begin\{gathered\}|\\end\{gathered\}$", "", clean).strip()
    raw_parts = re.split(r"\\\\\\text\{oppure\}\\\\|\\\\", clean)
    branches = []
    for p in raw_parts:
        p = p.strip()
        if not p or p == r"\text{oppure}" or r"\mathbb{Z}" in p:
            continue
        m = re.match(r"^[xz](?:_\{\d+\})?\s*=\s*(.+)$", p)
        assert m, f"Formato ramo non riconosciuto: {p} in {sol_latex}"
        branches.append(latex_rhs_to_sympy(m.group(1)))
    return branches


def check_candidate(eq_input: str, domain: str, lhs: sp.Expr, rhs: sp.Expr, logs, tans, cand: sp.Expr):
    var = xc if domain == "complex" else x
    for la in logs:
        val = sp.N(la.subs(var, cand), 30)
        assert sp.im(val) == 0 and sp.re(val) > 0, f"{eq_input}: argomento log non positivo per {cand} -> {val}"
    for ta in tans:
        cval = sp.simplify(sp.cos(ta.subs(var, cand)))
        assert cval != 0, f"{eq_input}: cos(arg)=0 vietato per tangente in {cand}"
    diff = sp.simplify(lhs.subs(var, cand) - rhs.subs(var, cand))
    if diff != 0:
        cand_n = sp.N(cand, 50)
        eval_d = sp.N(lhs.subs(var, cand_n) - rhs.subs(var, cand_n), 45)
        assert not eval_d.free_symbols, f"{eq_input}: simboli liberi rimasti in {cand} -> {eval_d} (free={eval_d.free_symbols})"
        num_err = abs(complex(eval_d))
        assert num_err < 1e-25, f"{eq_input}: residuo non nullo per {cand}: {diff} (|err|={num_err})"


def main():
    with open("/tmp/widget-quarto-anno-sympy.json", "r", encoding="utf-8") as fh:
        items = json.load(fh)

    verified_eqs = 0
    verified_points = 0

    for item in items:
        eq_str = item["input"]
        domain = item["domain"]
        lhs_s, rhs_s = eq_str.split("=")
        lhs, logs_l, tans_l = parse_plain_side(lhs_s, domain)
        rhs, logs_r, tans_r = parse_plain_side(rhs_s, domain)
        logs = logs_l + logs_r
        tans = tans_l + tans_r
        var = xc if domain == "complex" else x

        if item["note"] and "Nessuna soluzione" in item["note"]:
            if not logs and not tans and domain == "real" and "sin" not in eq_str and "cos" not in eq_str:
                sol = sp.solveset(sp.Eq(lhs, rhs), x, domain=sp.S.Reals)
                assert sol == sp.EmptySet, f"{eq_str}: SymPy trova soluzioni reali {sol}"
            verified_eqs += 1
            continue

        if item["answers"]:
            for ans_str in item["answers"]:
                cand, _, _ = parse_plain_side(ans_str, domain)
                check_candidate(eq_str, domain, lhs, rhs, logs, tans, cand)
                verified_points += 1

        if item["solutionRows"]:
            seen = []
            for row in item["solutionRows"]:
                m = re.match(r"^x_\{\d+\}\s*=\s*(.+)$", row.strip())
                assert m, f"Riga De Moivre non riconosciuta: {row}"
                cand = latex_rhs_to_sympy(m.group(1))
                check_candidate(eq_str, domain, lhs, rhs, logs, tans, cand)
                c_num = complex(sp.N(cand, 30))
                assert all(abs(c_num - prev) > 1e-9 for prev in seen), f"{eq_str}: radici duplicate De Moivre"
                seen.append(c_num)
                verified_points += 1

        if item["solutionLatex"] and not item["solutionRows"]:
            branches = extract_latex_branches(item["solutionLatex"])
            assert len(branches) >= 1, f"{eq_str}: nessun ramo estratto"
            for br in branches:
                if k_sym in br.free_symbols:
                    for kv in (-2, -1, 0, 1, 2):
                        cand = sp.simplify(br.subs(k_sym, kv))
                        check_candidate(eq_str, domain, lhs, rhs, logs, tans, cand)
                        verified_points += 1
                else:
                    check_candidate(eq_str, domain, lhs, rhs, logs, tans, br)
                    verified_points += 1

        verified_eqs += 1

    print(f"PASS SymPy 4° anno + complessi: {verified_eqs} equazioni e {verified_points} punti/radici verificati indipendentemente.")


if __name__ == "__main__":
    main()
