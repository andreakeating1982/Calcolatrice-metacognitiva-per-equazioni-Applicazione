"""Confronto indipendente esatto, con SymPy, dei nuovi percorsi.

Controlla polinomi, condizioni originali, casi parametrici, rami di
eliminazione e rango/pivot. I campioni sono una regressione, non una prova
universale e non sono usati dall'app per decidere una soluzione.
"""
import itertools, json
from pathlib import Path
import sympy as s

records=json.loads(Path('/home/user/widget-equazioni-check/nuovi-simbolici.json').read_text())
x,y,z,a,b,c=s.symbols('x y z a b c', real=True)
ns={'x':x,'y':y,'z':z,'a':a,'b':b,'c':c,'sqrt':s.sqrt,'i':s.I}
variables={'x':x,'y':y,'z':z}
def expr(text): return s.sympify(text,locals=ns)
def raw(text): return s.sympify(text,locals=ns,evaluate=False)
def zer(v): return s.simplify(v)==0
def source_parts(text):
    equations=[]; guards=[]
    for line in text.split(';'):
        left,right=line.split('=');L=raw(left);R=raw(right)
        equations.append(s.together(L-R))
        for tree in [L,R]:
            for node in s.preorder_traversal(tree):
                if node.is_Pow and node.exp.is_number and node.exp<=0:
                    guards.append(node.base)
    return equations,guards

def allowed(guards,assignment):
    for d in guards:
        v=d.subs(assignment,simultaneous=True)
        if v.has(s.zoo,s.nan) or zer(v): return False
    return True

def ordinary(equations,assignment):
    return all(zer(v.subs(assignment,simultaneous=True)) for v in equations)

def reconstructed(coef,vs):
    p=expr(coef['constant'])+sum(expr(c)*variables[v] for c,v in zip(coef['linear'],vs))
    if 'xx' in coef: p+=expr(coef['xx'])*x*x+expr(coef['xy'])*x*y+expr(coef['yy'])*y*y
    return s.expand(p)

n_param=n_conditions=n_conic=n_rank=n_formula=0
param_values=[-1,0,1]
for rec in records:
    cert=rec['certificate'];equations,source_guards=source_parts(rec['input'])
    guards=[expr(v) for v in cert['restrictions']]
    if rec['kind']=='param':
        A,B,C=map(expr,(cert['A'],cert['B'],cert['C']));k=cert['k']
        candidate=s.expand(A*x**(2*k)+B*x**k+C)
        # Verifico anche i casi degeneri e parametri nulli.
        for av,bv in itertools.product(param_values,repeat=2):
            values=[s.Integer(-2),s.Integer(-1),s.Integer(0),s.Integer(1),s.Integer(2)]
            if rec['domain']=='complex': values.append(s.I)
            coeff={a:av,b:bv,c:av-bv};aa=A.subs(coeff);bb=B.subs(coeff);cc=C.subs(coeff);delta=s.expand(bb*bb-4*aa*cc)
            for xv in values:
                sub={**coeff,x:xv}
                original_ok=allowed(source_guards,sub);returned_ok=allowed(guards,sub)
                assert original_ok==returned_ok,(rec['input'],sub,source_guards,guards)
                n_conditions+=1
                if not original_ok:continue
                truth=ordinary(equations,sub)
                actual=zer(candidate.subs(sub,simultaneous=True));assert truth==actual,(rec['input'],sub,candidate)
                T=xv**k
                if not zer(aa):
                    valid_disc=rec['domain']=='complex' or delta>=0
                    predicted=valid_disc and zer((2*aa*T+bb)**2-delta)
                elif not zer(bb): predicted=zer(bb*T+cc)
                else: predicted=zer(cc)
                # Per k pari un valore T negativo non ha controimmagini reali;
                # il campione usa x reale e la condizione è automaticamente verificata.
                assert truth==predicted,(rec['input'],sub,aa,bb,cc,delta,truth,predicted)
                n_param+=1
        continue
    vs=cert['variables'];fs=[expr(v) for v in cert['numerators']];cf=cert['coefficients']
    for p,co in zip(fs,cf):
        assert zer(s.expand(p-reconstructed(co,vs))),(rec['input'],p,co)
        n_formula+=1
    if max(cert['degrees'])<=1:
        A=s.Matrix([[expr(v) for v in co['linear']] for co in cf]);B=s.Matrix([-expr(co['constant']) for co in cf]);
        for av,bv in itertools.product(param_values,repeat=2):
            coeff={a:av,b:bv};AA=A.subs(coeff);BB=B.subs(coeff);r=AA.rank();rho=AA.row_join(BB).rank()
            pivot=None
            if rho==r and r>0:
                for I in itertools.combinations(range(AA.rows),r):
                    for J in itertools.combinations(range(AA.cols),r):
                        if not zer(AA.extract(I,J).det()):pivot=(I,J);break
                    if pivot:break
                assert pivot is not None
            combos=list(itertools.product([-1,0,1],repeat=len(vs)))
            if len(vs)==3: combos=combos[::3] # campione di terne, incluse più possibilità
            for vals in combos:
                sub={**coeff,**{variables[v]:value for v,value in zip(vs,vals)}}
                original_ok=allowed(source_guards,sub);returned_ok=allowed(guards,sub)
                assert original_ok==returned_ok,(rec['input'],sub,source_guards,guards);n_conditions+=1
                if not original_ok:continue
                truth=ordinary(equations,sub)
                if rho>r: predicted=False
                elif r==0: predicted=True
                else:
                    I,J=pivot;free=[j for j in range(len(vs)) if j not in J]
                    right=BB.extract(I,[0])
                    if free:right-=AA.extract(I,free)*s.Matrix([vals[j] for j in free])
                    solved=AA.extract(I,J).inv()*right
                    predicted=all(zer(solved[idx]-vals[j]) for idx,j in enumerate(J))
                assert truth==predicted,(rec['input'],sub,r,rho,pivot,truth,predicted)
                n_rank+=1
        continue
    assert vs==['x','y']
    # Coefficienti effettivamente esposti e usati dalle formule del widget.
    f,g=cf[:2]
    def abc(q):
        return expr(q['yy']),expr(q['linear'][1])+expr(q['xy'])*x,expr(q['constant'])+expr(q['linear'][0])*x+expr(q['xx'])*x*x
    AA,BB,CC=abc(f);DD,EE,HH=abc(g)
    for av,bv in itertools.product(param_values,repeat=2):
        coeff={a:av,b:bv};
        values=[s.Integer(-1),s.Integer(0),s.Integer(1)]
        if rec['domain']=='complex': values.append(s.I)
        for xv,yv in itertools.product(values,repeat=2):
            sub={**coeff,x:xv,y:yv}
            original_ok=allowed(source_guards,sub);returned_ok=allowed(guards,sub)
            assert original_ok==returned_ok,(rec['input'],sub,source_guards,guards);n_conditions+=1
            if not original_ok:continue
            actual=ordinary(equations,sub)
            a1,b1,c1,d1,e1,h1=[s.expand(v.subs(sub,simultaneous=True)) for v in (AA,BB,CC,DD,EE,HH)]
            def quadratic(A,B,C,D,E,H):
                L=A*E-D*B;K=A*H-D*C;R=A*K*K-B*K*L+C*L*L
                if not zer(L):return zer(R) and zer(L*yv+K)
                if not zer(K):return False
                delta=B*B-4*A*C
                if rec['domain']=='real' and delta<0:return False
                return zer((2*A*yv+B)**2-delta)
            if not zer(a1):predicted=quadratic(a1,b1,c1,d1,e1,h1)
            elif not zer(d1):predicted=quadratic(d1,e1,h1,a1,b1,c1)
            elif not zer(b1):predicted=zer(b1*h1-e1*c1) and zer(b1*yv+c1)
            elif not zer(c1):predicted=False
            elif not zer(e1):predicted=zer(e1*yv+h1)
            else:predicted=zer(h1)
            predicted=predicted and all(zer(p.subs(sub,simultaneous=True)) for p in fs[2:])
            assert actual==predicted,(rec['input'],sub,actual,predicted,(a1,b1,c1,d1,e1,h1))
            n_conic+=1
print(f'PASS {len(records)} percorsi simbolici; {n_conditions} condizioni originali confrontate.')
print(f'PASS {n_param} assegnazioni parametriche, {n_conic} verifiche dei rami quadratici, {n_rank} verifiche di rango e pivot.')
print(f'PASS ricostruzione esatta di {n_formula} polinomi dei sistemi.')

