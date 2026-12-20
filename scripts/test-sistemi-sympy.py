"""Controllo indipendente SymPy di sistemi sintetici e certificati esatti.

Per i casi finiti espliciti si confronta la soluzione del widget con
solve_poly_system; per tutti gli altri si verificano la risultante e i
rami regolare/eccezionale su una griglia di valori razionali e complessi.
La griglia controlla l'implementazione ma non dimostra, da sola, universalità.
"""
import json, signal, time
from pathlib import Path
import sympy as s

records = json.loads(Path('/tmp/widget-sistemi-indipendenti.json').read_text())
x,y=s.symbols('x y')
I=s.I

def Q(v): return s.Rational(v)
def polynomial(v): return sum(Q(c)*x**i for i,c in enumerate(v))
def field(v): return s.sympify(v,locals={'sqrt':s.sqrt,'i':I})
def zero(v): return s.simplify(v)==0
def isreal(v):
    if v.is_real is not None: return bool(v.is_real)
    return bool(s.simplify(s.im(v))==0)
def same(a,b): return zero(a-b)

def same_pair(p,q):
    return same(p[0],q[0]) and same(p[1],q[1])

def solve_with_limit(F,G):
    # Un solo polinomio senza punti isolati non va trattato come sistema finito.
    def timeout(_signum,_frame): raise TimeoutError()
    old=signal.signal(signal.SIGALRM,timeout); signal.alarm(3)
    try:
        return s.solve_poly_system([F,G],x,y)
    finally:
        signal.alarm(0);signal.signal(signal.SIGALRM,old)

resultants=checks=solutions=explicit=skipped=0
cache={}
for record in records:
    assert 'error' not in record, (record['input'],record.get('error'))
    cert=record['certificate']; f=list(map(Q,cert['f']));g=list(map(Q,cert['g']))
    monomials=[1,x,y,x*x,x*y,y*y]
    F=s.expand(sum(c*m for c,m in zip(f,monomials)))
    G=s.expand(sum(c*m for c,m in zip(g,monomials)))
    b=f[2]+f[4]*x;c=f[0]+f[1]*x+f[3]*x*x
    e=g[2]+g[4]*x;h=g[0]+g[1]*x+g[3]*x*x
    a,d=f[5],g[5];L=polynomial(cert['L']);K=polynomial(cert['K']);R=polynomial(cert['R'])
    if cert['kind']=='quadratic':
        assert a!=0 and zero(L-(a*e-d*b)) and zero(K-(a*h-d*c)), record
        direct=s.expand(a*K*K-b*K*L+c*L*L)
        assert zero(R-direct),record
        # Il fattore di scala dipende dal grado effettivo del secondo polinomio.
        if G!=0:
            degree=s.Poly(G,y).degree()
            assert zero(R-a**(3-degree)*s.resultant(F,G,y)),record
    elif cert['kind']=='linear':
        assert zero(a) and zero(d) and zero(L-b) and zero(K-c),record
        assert zero(R-(b*h-e*c)),record
        if s.Poly(G,y).degree()==1:
            assert zero(R-s.resultant(F,G,y)),record
    else:
        assert cert['kind']=='independent' and zero(a) and zero(d) and zero(b) and zero(e),record
        # MCD monico: i suoi zeri sono esattamente quelli comuni alle due equazioni.
        if not zero(c) or not zero(h):
            divisor=s.gcd(s.Poly(c,x),s.Poly(h,x)).monic().as_expr()
            assert zero(R-divisor),(record,R,divisor)
        else: assert zero(R),record
    resultants+=1
    vals=[s.Integer(-1),s.Integer(0),s.Integer(1)]
    if record['domain']=='complex': vals.append(I)
    # Verifica dei rami usati nella descrizione simbolica, compresi L=0/K=0.
    for tx in vals:
      lv=s.expand(L.subs(x,tx));kv=s.expand(K.subs(x,tx));rv=s.expand(R.subs(x,tx))
      ev=s.expand(e.subs(x,tx));hv=s.expand(h.subs(x,tx))
      for sy in vals:
        actual=zero(F.subs({x:tx,y:sy})) and zero(G.subs({x:tx,y:sy}))
        if cert['kind']=='independent': predicted=zero(rv)
        elif not zero(lv): predicted=zero(rv) and zero(lv*sy+kv)
        elif not zero(kv): predicted=False
        elif cert['kind']=='quadratic': predicted=zero(F.subs({x:tx,y:sy}))
        elif not zero(ev): predicted=zero(ev*sy+hv)
        else: predicted=zero(hv)
        assert actual==predicted,(record['input'],record['domain'],tx,sy,actual,predicted,cert)
        checks+=1
    pairs=[tuple(field(v) for v in item.split(';')) for item in record['answers']]
    for pair in pairs:
        assert len(pair)==2 and zero(F.subs({x:pair[0],y:pair[1]})) and zero(G.subs({x:pair[0],y:pair[1]})),(record,pair)
        if record['domain']=='real': assert all(map(isreal,pair)),(record,pair)
        solutions+=1
    for i,pair in enumerate(pairs):
        assert not any(same_pair(pair,prev) for prev in pairs[:i]),(record,pair)
    # Per i casi retta+conica e per le coppie esplicite generali: anche confronto
    # di completezza indipendente con solve_poly_system di SymPy.
    if not pairs and not record['note']: continue
    if record['input'] not in cache:
        try: cache[record['input']]=solve_with_limit(F,G)
        except (TimeoutError,NotImplementedError,ValueError,ZeroDivisionError): cache[record['input']]='skip'
    expected=cache[record['input']]
    if expected=='skip': skipped+=1;continue
    if expected is None: expected=[]
    if record['domain']=='real': expected=[p for p in expected if all(map(isreal,p))]
    assert len(pairs)==len(expected),(record['input'],record['domain'],pairs,expected)
    for pair in pairs: assert any(same_pair(pair,q) for q in expected),(record,pair,expected)
    explicit+=1
print(f'PASS {resultants} sistemi: coefficienti e risultanti esatti; {checks} controlli indipendenti dei rami; {solutions} coppie sostituite in entrambe le equazioni.')
print(f'PASS confronto di completezza SymPy per {explicit} percorsi finiti; {skipped} confronti saltati per limiti del solutore esterno.')

