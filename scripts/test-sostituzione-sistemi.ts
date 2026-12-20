/** Sistemi in due incognite: il percorso guidato privilegia il metodo di SOSTITUZIONE.
 *  - la prima pillola mostra «ricavo l'incognita» e l'equazione sostituita (nel PDF compaiono le stesse righe);
 *  - ogni box è un calcolo numerico (nessuna scelta multipla, nessuna verifica finale, nessuna trascrizione);
 *  - le soluzioni coincidono con quelle del motore certificato di base;
 *  - il percorso resta entro i 15 box consigliati;
 *  - l'eliminazione resta solo dove non si può ricavare un'incognita al primo grado. */
import assert from 'node:assert/strict';
import { buildNumericalEquation, MAX_RECOMMENDED_BOXES } from '../src/lib/numericExercise';
import { buildEquation } from '../src/lib/equazioni';
import { buildEquationPills, pillLatex } from '../src/lib/equationProgress';

type Dom = 'real' | 'complex';
const norm = (a: string[]) => [...a].sort();
/** Una riga lunga va a capo ai segni + − = fuori dalle parentesi (ambiente alignedat{1}) per entrare nel box del telefono:
 *  qui si confronta la stessa formula senza i ritorni a capo, con le quadre «grandi» riportate alle normali. */
const flat = (line: string) => line
  .replace(/\\begin\{alignedat\}\{1\}|\\end\{alignedat\}/g, '').replace(/\\\\/g, '').replace(/&/g, '')
  .replace(/\\Bigl\[/g, '\\left[').replace(/\\Bigr\]/g, '\\right]').replace(/\s+/g, '');

// 1) Sistemi che DEVONO usare la sostituzione.
const substitution: Array<[string, Dom, string[]?]> = [
  ['x+y=5; x-y=1', 'real', ['3;2']],
  ['2*x+3*y=7; x-y=1', 'real', ['2;1']],
  ['3*x+2*y=12; 2*x-y=1', 'real', ['2;3']],
  ['2*x+5*y=1; 3*x+2*y=7', 'real', ['3;-1']],
  ['x=3*y; x+y=8', 'real', ['6;2']],
  ['y=2*x-1; 3*x+y=9', 'real', ['2;3']],
  ['x/2+y/3=2; x-y=1', 'real'],
  ['2*(x+1)-y=3; x+y=4', 'real'],
  ['x*y=6; x+y=5', 'real', ['3;2', '2;3']],
  ['x^2+y=3; x-y=1', 'real'],
  ['x^2+y^2=25; x-y=1', 'real'],
  ['x^2+y^2=25; x+y=7', 'real'],
  ['y=x^2; y=x+2', 'real'],
  ['x^2+y=0; x-y=1', 'complex'],
  ['x+y=3; x-y=1', 'complex', ['2;1']],
  ['2*x+y=7; x-y=-1', 'complex', ['2;3']],
  ['x+y=3; x+y=5', 'real', []],            // impossibile
  ['x+y=3; 2*x+2*y=6', 'real'],            // indeterminato
  ['x^2+y^2=1; x+y=2', 'real', []],        // nessuna soluzione reale
];

for (const [eq, dom, expected] of substitution) {
  const ex = buildNumericalEquation(eq, dom);
  const base = buildEquation(eq, dom);
  assert(ex.steps.every(s => s.kind !== 'choice'), `${eq}: nessuna scelta multipla`);
  assert(ex.steps.every(s => typeof s.expected === 'string' && s.expected.length > 0), `${eq}: ogni box ha una risposta attesa`);
  assert(ex.steps.length <= MAX_RECOMMENDED_BOXES, `${eq}: ${ex.steps.length} box (> ${MAX_RECOMMENDED_BOXES})`);
  assert(!ex.steps.some(s => /verific/i.test(s.title)), `${eq}: nessuna verifica finale`);
  assert.deepEqual(norm(ex.answers), norm(base.answers), `${eq}: le soluzioni devono coincidere con il motore certificato`);
  if (expected) assert.deepEqual(norm(ex.answers), norm(expected), `${eq}: soluzioni attese`);
  assert(ex.steps.length > 0, `${eq}: almeno un box`);
  assert(/^Equazione in [xy]/.test(ex.steps[0].title), `${eq}: il primo box deve appartenere all'equazione ottenuta per sostituzione («${ex.steps[0].title}»)`);
  assert(!ex.steps.some(s => /^(Risultante|Eliminazione)/.test(s.title)), `${eq}: niente eliminazione quando la sostituzione è possibile`);
  // La prima pillola contiene «ricavo l'incognita» (x = …) e l'equazione sostituita: finiscono anche nel PDF.
  const pills = buildEquationPills(ex, [{ value: ex.steps[0].expected }]);
  const first = (pills[0].displayLines || []).join(' ¦ ');
  assert(/(^|¦ )\s*(\\begin\{cases\}\s*)?[xy]\s*=/.test(first), `${eq}: la prima pillola deve mostrare l'incognita ricavata («${first}»)`);
  assert(first.includes('\\begin{cases}'), `${eq}: la prima pillola riporta entrambe le equazioni del sistema in una graffa («${first}»)`);
}

// 2) Il box di ritorno non è mai una pura trascrizione (x = y): lì il valore è già noto.
{
  const ex = buildNumericalEquation('x^2+y^2=-1; x-y=0', 'complex');
  assert(!ex.steps.some(s => /^Calcolo di x/.test(s.title)), 'x = y: nessun box di sola trascrizione');
}

// 3) Dove nessuna incognita si ricava al primo grado resta l'eliminazione (limite dichiarato).
{
  const ex = buildNumericalEquation('x^2+y^2=25; x*y=12', 'real');
  assert(ex.steps.some(s => /^(Risultante|Eliminazione)/.test(s.title)), 'x²+y²=25; xy=12: resta il percorso di eliminazione (risultante)');
  assert(ex.steps.every(s => s.kind !== 'choice'));
}

// 4) Sistemi già risolti: nessun box, nessun errore fuorviante.
{
  const ex = buildNumericalEquation('x=5; y=-2', 'real');
  assert.deepEqual(ex.answers, ['5;-2']);
  assert.equal(ex.steps.length, 0);
}

console.log(`Sostituzione nei sistemi: ${substitution.length} sistemi verificati`);

// Quaderno e PDF: il conto per trovare l'altra incognita si legge per intero, senza righe che rifanno tutto da capo.
{
  const compact = flat;
  const pillsOf = (eq: string) => { const e = buildNumericalEquation(eq, 'real'); return buildEquationPills(e, e.steps.map(s => ({ value: s.expected }))).map(p => compact(pillLatex(p))); };
  const simple = pillsOf('x+y=5; x-y=1');
  assert.equal(simple[simple.length - 1], '\\begin{cases}x=3y=5-3=2\\end{cases}', 'ultimo box: la graffa riporta ENTRAMBE le equazioni (x = 3 e il conto «y=5-3=2» per intero)');
  const frac = pillsOf('2*x+5*y=1; 3*x+2*y=7');
  const back = frac.slice(-3);
  assert(back[0].includes('y=\\frac{7-3\\cdot3}{2}') && back[0].includes('(7)+(-9)'), 'conto spezzato: la prima pillola apre con il valore inserito');
  assert.equal(back[2], '\\begin{cases}x=3y=-1\\end{cases}', 'ultimo sottopassaggio: x = 3 e y = −1, sempre entrambe le equazioni');
}
console.log('Sostituzione nei sistemi: righe del quaderno/PDF verificate');

// 5) Frazioni: si moltiplicano entrambi i membri per il denominatore comune. Nessuna frazione dentro un'altra frazione
//    in nessuna riga del quaderno/PDF, tutti i box restano calcoli numerici e il percorso resta breve.
{
  const nested = /\\d?frac\{(?:[^{}]|\{[^{}]*\})*\\d?frac/;
  const withDenominators = [
    '2*x+5*y=1; 3*x+2*y=7', '2*x+3*y=7; 4*x-5*y=3', '3*x+4*y=2; 5*x-2*y=1', '5*x+2*y=3; 3*x-4*y=7',
    'x/2+y/3=2; x-y=1', 'x/3+y/2=1; x/4-y=2', '(x+1)/2-(y-1)/3=1; x+y=4', 'x/2-y/5=1; 2*x+y=3',
  ];
  for (const eq of withDenominators) {
    for (const text of [eq, eq.replace(/\*/g, '·')]) {                    // l'app conserva l'equazione con il puntino «·»
      const ex = buildNumericalEquation(text, 'real'), base = buildEquation(eq, 'real');
      assert.deepEqual(norm(ex.answers), norm(base.answers), `${text}: soluzioni certificate`);
      assert(ex.steps.length <= MAX_RECOMMENDED_BOXES, `${text}: ${ex.steps.length} box`);
      assert(ex.steps.every(s => s.kind !== 'choice' && !/verific/i.test(s.title)), `${text}: solo calcoli numerici, nessuna verifica`);
      const pills = buildEquationPills(ex, ex.steps.map(s => ({ value: s.expected })));
      for (const [i, pill] of pills.entries()) for (const line of [pillLatex(pill), ...(pill.displayLines || [])]) {
        assert(!nested.test(line), `${text}, pillola ${i + 1}: frazione dentro una frazione («${line}»)`);
      }
    }
  }
  // sistema con una sola frazione dovuta alla sostituzione: un box per 2·2, poi equazione a coefficienti interi
  {
    const ex = buildNumericalEquation('2*x+5*y=1; 3*x+2*y=7', 'real');
    assert(/Moltiplico per 2/.test(ex.steps[0].title) && ex.steps[0].expected === '4', 'primo box: 2·2 = 4');
    const pills = buildEquationPills(ex, [{ value: '4' }]);
    const lines = (pills[0].displayLines || []).map(flat);
    assert((pills[0].displayLines || []).some(l => /\\begin\{alignedat\}\{1\}/.test(l)), 'su telefono le righe lunghe vanno a capo (alignedat)');
    assert(lines.some(l => l === '\\begin{cases}y=\\frac{7-3x}{2}2\\cdot\\left[2x+5\\cdot(\\frac{7-3x}{2})\\right]=2\\cdot1\\end{cases}'), 'riga «entrambi i membri per 2» con parentesi quadre esterne, accanto a y = (7−3x)/2');
    assert(lines.some(l => l === '\\begin{cases}y=\\frac{7-3x}{2}(2\\cdot2)x+5\\cdot(7-3x)=2\\end{cases}'), 'riga con i denominatori semplificati, accanto a y = (7−3x)/2');
    assert(lines.some(l => l === '\\begin{cases}y=\\frac{7-3x}{2}4x+5\\cdot(7-3x)=2\\end{cases}'), 'riga con il prodotto calcolato, accanto a y = (7−3x)/2');
    assert(ex.steps.some(s => /Isolo la x/.test(s.title)), 'resta il box che isola la x');
  }
  // m.c.m. tra due denominatori: un box per ogni prodotto o divisione che richiede un conto
  {
    const ex = buildNumericalEquation('x/2+y/3=2; x-y=1', 'real');
    const mult = ex.steps.filter(s => /Moltiplico per 6/.test(s.title));
    assert.deepEqual(mult.map(s => s.expected), ['3', '2', '12'], '6:2, 6:3 e 6·2');
    assert.deepEqual(norm(ex.answers), ['14/5;9/5']);
    // il valore frazionario trovato per y compare nel quaderno prima di essere usato per x
    const pills = buildEquationPills(ex, ex.steps.map(s => ({ value: s.expected })));
    const last = (pills[pills.length - 1].displayLines || []).map(flat);
    assert(last.length === 1 && last[0] === '\\begin{cases}y=\\frac{9}{5}x=\\frac{14}{5}\\end{cases}', 'il quaderno scrive y = 9/5 e x = 14/5 nella stessa graffa');
  }
  console.log(`Sostituzione nei sistemi: ${withDenominators.length} sistemi con denominatori senza frazioni annidate (anche con «·»)`);
}

// 6) planClearing: casi diretti (testo in notazione da tastiera, anche con i simboli tipografici dell'app).
{
  const { planClearing } = await import('../src/lib/numericClearing');
  const cases: Array<[string, string, string | null, number]> = [
    ['2*x+5*((7-3*x)/2)=1', 'x', '4*x+5*(7-3*x)=2', 1],
    ['(y+1)/2+y/3=2', 'y', '3*(y+1)+2*y=12', 3],
    ['x*((5-x)/2)=6', 'x', 'x*(5-x)=12', 1],
    ['((1-3*y)/2)^2+y^2=25', 'y', '(1-3*y)^2+4*y^2=100', 1],
    ['(x+1)/2-(x-1)/3=1', 'x', '3*(x+1)-2*(x-1)=6', 2],
    ['2·x+5·((7−3·x)/2)=1', 'x', '4*x+5*(7-3*x)=2', 1],     // simboli tipografici
    ['2*x+3=7', 'x', null, 0],                               // niente denominatori: nessuna moltiplicazione
  ];
  for (const [text, v, cleared, boxes] of cases) {
    const plan = planClearing(text, v, `Equazione in ${v}`);
    if (cleared === null) { assert.equal(plan, null, `${text}: nessuna moltiplicazione`); continue; }
    assert(plan, `${text}: moltiplicazione prevista`);
    assert.equal(plan.clearedText, cleared, `${text}: equazione senza denominatori`);
    assert.equal(plan.steps.length, boxes, `${text}: numero di box`);
    assert(!plan.clearedText.includes('/'), `${text}: nessun denominatore residuo`);
  }
  console.log(`Moltiplicazione per il denominatore comune: ${cases.length} casi diretti verificati`);
}
