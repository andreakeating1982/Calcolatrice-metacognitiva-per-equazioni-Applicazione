"""Confronto con un risolutore indipendente a tratti usando Fraction esatte."""
from fractions import Fraction
import json,random,subprocess
from pathlib import Path
rng=random.Random(131126)
cases=[]
while len(cases)<240:
    u,v=sorted(rng.sample(range(-4,5),2))
    a,b=rng.choice([-3,-2,-1,1,2,3]),rng.choice([-3,-2,-1,1,2,3])
    c,d=rng.randint(-3,3),rng.randint(-5,5)
    breaks=[None,Fraction(u),Fraction(v),None]
    expected=set(); infinite=False
    for left,right in zip(breaks,breaks[1:]):
        probe=(right-1 if left is None else left+1 if right is None else (left+right)/2)
        sa=1 if probe>=u else -1; sb=1 if probe>=v else -1
        slope=a*sa+b*sb-c; constant=-a*sa*u-b*sb*v-d
        if slope==0:
            if constant==0:infinite=True
            continue
        value=Fraction(-constant,slope)
        if (left is None or value>=left) and (right is None or value<=right):expected.add(value)
    if infinite:continue
    expr=f'({a})*|x-({u})|+({b})*|x-({v})|=({c})*x+({d})'
    cases.append((expr,expected))
Path('/tmp/casi-assoluti-indipendenti.json').write_text(json.dumps([v[0] for v in cases]))
subprocess.run(['pnpm','exec','tsx','scripts/genera-casi-assoluti.ts'],check=True,timeout=180)
rows=json.loads(Path('/tmp/risultati-assoluti-indipendenti.json').read_text())
assert len(rows)==len(cases)
for (expr,expected),row in zip(cases,rows):
    assert 'error' not in row,(expr,row)
    assert 'per casi' in row['family'],(expr,row)
    actual={Fraction(answer) for answer in row['answers']}
    assert actual==expected,(expr,actual,expected,row)
    if not expected:assert row['note']=='Nessuna soluzione reale',(expr,row)
print(f'PASS: {len(cases)} equazioni con due valori assoluti confrontate con un risolutore indipendente a tratti e frazioni esatte.')

