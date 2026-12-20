"""Verifica indipendente di sistemi con coefficienti gaussiani (dati fittizi)."""
import json, subprocess
from pathlib import Path
import sympy as s

subprocess.run(['pnpm','exec','tsx','scripts/genera-sistemi-gaussiani.ts'],check=True,timeout=180)
rows=json.loads(Path('/tmp/widget-sistemi-gaussiani.json').read_text())
x,y=s.symbols('x y'); I=s.I

def expr(text): return s.sympify(text.replace('^','**'),locals={'x':x,'y':y,'i':I,'sqrt':s.sqrt})
def zero(value): return s.simplify(value)==0

def difference(eq):
 a,b=eq.split('=');return s.expand(expr(a)-expr(b))

explicit=symbolic=infinite=pairs=0
for r in rows:
 assert 'error' not in r,(r['input'],r.get('error'))
 first,second=r['input'].split(';');F,G=difference(first),difference(second)
 # La seconda è lineare con coefficiente di y uguale a 1+i.
 gy=s.diff(G,y);assert not zero(gy)
 yexpr=s.simplify(-(G.subs(y,0))/gy)
 assert zero(G.subs(y,yexpr))
 P=s.Poly(s.expand(F.subs(y,yexpr)),x)
 # Il discriminante del box è verificato con aritmetica simbolica indipendente.
 if not P.is_zero and P.degree()==2:
  a,b,c=P.all_coeffs();expected=s.expand(b*b-4*a*c)
  step=next(v for v in r['steps'] if v['title']=='Discriminante')
  assert zero(expr(step['expected'])-expected),(r['input'],step['expected'],expected)
 # Si verifica ogni coppia esplicita e la sua unicità.
 computed=[]
 for raw in r['answers']:
  xx,yy=map(expr,raw.split(';'))
  assert zero(F.subs({x:xx,y:yy})) and zero(G.subs({x:xx,y:yy})),(r['input'],raw,F,G)
  assert not any(zero(xx-px) and zero(yy-py) for px,py in computed),(r['input'],raw)
  computed.append((xx,yy));pairs+=1
 if P.is_zero:
  assert not computed and '\\mathbb{C}' in r['solutionLatex'],r
  infinite+=1;continue
 if P.degree()==0:
  assert not computed and r['note']=='Nessuna soluzione complessa',r
  continue
 # In ℂ una quadratica ha due radici distinte se Δ≠0, una se Δ=0.
 degree=P.degree()
 assert degree<=2,r
 expected_count=1 if degree==1 or zero(s.discriminant(P.as_expr(),x)) else 2
 if computed:
  assert len(computed)==expected_count,(r['input'],computed,P.as_expr())
  explicit+=1
 else:
  assert not r['note'] and '\\sqrt' in r['solutionLatex'] and '\\pm' in r['solutionLatex'],r
  symbolic+=1
print(f'PASS {len(rows)} sistemi gaussiani: sostituzione, discriminante e completezza per {explicit} casi espliciti; {pairs} coppie esatte, {symbolic} formule simboliche, {infinite} famiglie infinite.')

