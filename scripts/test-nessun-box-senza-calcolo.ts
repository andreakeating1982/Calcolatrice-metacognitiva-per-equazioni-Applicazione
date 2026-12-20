/** Verifica l'invariante didattico globale:
 * «Ogni box deve contenere sempre un minimo calcolo da parte dell'utente:
 *  nessun box può mostrare già il risultato atteso in operationLatex, né
 *  un'espressione numerica priva di operazioni da svolgere, né un'uguaglianza
 *  banale come x=0 o t=0 con risposta 0.» */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { equationToLatex } from '../src/lib/equationNotationLatex';
import { isTrivialNumericStep } from '../src/lib/numericTrace';

function normMath(s: string): string {
  return (s || '')
    .replace(/\\dfrac/g, '\\frac')
    .replace(/\\left|\\right|\s+/g, '')
    .replace(/^\(([-+]?\d+)\)$/, '$1');
}

/* UNICA eccezione alla regola «nessun box banale», voluta dall'utente il 17/12/2026 (scripts/test-un-box-termine-noto.ts):
 * un'equazione con una frazione che altrimenti non avrebbe NESSUN box (x/7 = −1, x/2 = 0, x/6 = 1) ha UN solo box «Moltiplico per M» sul
 * secondo membro, con il suo segno: 7·(−1) = −7, 2·0 = 0, 6·1 = 6. Titolo, numero di box e forma dell'operazione sono fissati: ogni altro
 * box banale (per esempio un 6·1 aggiunto a x/2 = x/3 + 1, che ha già la somma delle frazioni) continua a far fallire la prova. */
const isKnownTermBox = (steps: { title: string }[], s: { title: string }, op: string) =>
  steps.length === 1 &&
  /^Preparazione · Moltiplico per \d+ · (?:termine noto|secondo membro)$/.test(s.title) &&
  /^\d+\\cdot(?:\(-1\)|0|1)$/.test(normMath(op));

// 1. Verifica puntuale sull'equazione della foto allegata dall'utente:
//    (sqrt(x)+2)/(x^(-1)+1) = sqrt(x)
const photoEx = buildNumericalEquation('(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)', 'real');
assert.deepEqual(photoEx.answers, ['1/4']);
assert.equal(photoEx.steps.length, 5, `Attesi esattamente 5 box di calcolo reale, ottenuti ${photoEx.steps.length}: ${photoEx.steps.map(s => s.title).join(' | ')}`);
assert(!photoEx.steps.some(s => /Condizioni di esistenza|Coefficiente [abc]/i.test(s.title)),
  'Nessun box senza calcolo (t=0 o lettura coefficienti sulla spuria) deve comparire');
const t2Step = photoEx.steps.find(s => /Calcolo t₂/i.test(s.title));
assert(t2Step, 'Deve esserci il box di calcolo della soluzione del fattore lineare in t');
assert.equal(t2Step.operationLatex, '2t-1=0', `Il box di t₂ deve mostrare il fattore da risolvere (2t-1=0), mai il risultato 1/2: ottenuto ${t2Step.operationLatex}`);
assert.equal(t2Step.expected, '1/2');

// 2. Raccolta sistematica di tutte le equazioni presenti negli script di test + griglia dedicata
const eqSet = new Set<string>([
  '(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)',
  'sqrt(x)=(sqrt(x)+2)/(x^(-1)+1)',
  '2*x-3=0', '2*x+3=0', 'x+4=0', '-x+4=0', '4*x-6=0', 'x=3',
  '2*x^2-x=0', '2*x^2+x=0', '2*x^2-5*x=0', 'x^2-5*x=0', '-x^2+4*x=0', '(2x-3)*5x=0',
  '2*x^3-x^2=0', '2*x^3-5*x^2=0', 'x^3-3*x^2=0',
  'x^2-34=0', 'x^2-2=0', 'x^2-4=0', '(1/3)*x^2-1=0', 'x^4-9=0', 'x^4-5*x^2+6=0',
  '1/x+1/2=1', '1/x^2+1/x=2', '(sqrt(x^2+3)-1)/x=1',
  'x*sqrt(x)=0', 'sqrt(x)+2/sqrt(x)=3', '(x-1)^(1/3)-(x-1)^(-1/3)=0',
]);

const scriptsDir = join(process.cwd(), 'scripts');
for (const file of readdirSync(scriptsDir)) {
  if (!/\.(ts|cjs|mjs)$/.test(file) || file === 'test-nessun-box-senza-calcolo.ts') continue;
  const txt = readFileSync(join(scriptsDir, file), 'utf8');
  for (const m of txt.matchAll(/(['"`])([^'"`\n]{3,110})\1/g)) {
    const cand = m[2].trim();
    if (!cand.includes('=')) continue;
    if (/^[0-9a-zA-Z=+\-*/^()\[\]{}.,;|\s√∛∜π]+$/.test(cand) && !cand.includes('==') && !cand.includes('=>') && !cand.includes('http')) {
      eqSet.add(cand);
    }
  }
}

// Equazioni lineari già risolte (x=3 o 3=x) hanno 0 box; quelle non risolte ne hanno almeno 1.
assert.equal(buildNumericalEquation('x=3', 'real').steps.length, 0);
assert.equal(buildNumericalEquation('3=x', 'real').steps.length, 0);
for (const lin of ['2*x-3=0', '2*x+3=0', 'x+4=0', '-x+4=0']) {
  const ex = buildNumericalEquation(lin, 'real');
  assert(ex.steps.length >= 1, `${lin}: non è già risolta, deve richiedere almeno 1 calcolo`);
}

// Una quadratica completa già in forma normale richiede 3 box di calcolo (delta, x₁, x₂), senza box passivi a/b/c.
const sampleQuad = buildNumericalEquation('x^2-5*x+6=0', 'real');
assert.deepEqual(sampleQuad.steps.map(s => s.title), ['Calcolo il delta', 'Calcolo x₁', 'Calcolo x₂']);

// Verifica puntuale della segnalazione utente (non_serve.png):
// in 2(3x-2x)-7+5x:10x*15x-2=0 l'ultimo passaggio era «Isolo la x» su 19/2 x - 9 = 0 (frazione dentro una frazione): ora i due
// membri si moltiplicano per 2 (BOX 5: 2·9) e si isola la x su 19x - 18 = 0 (BOX 6). Nessuno dei due deve mostrare il box
// ridondante «raccolgo i termini mantenendo i segni»; il BOX 6 non ha alcuna indicazione.
const divEx = buildNumericalEquation('2(3x-2x)-7+5x:10x*15x-2=0', 'real');
assert.equal(divEx.steps.length, 6);
for (const i of [4, 5]) assert(!(divEx.steps[i].guideBefore || []).some(g => /raccolgo i termini/i.test(g.text)), `BOX ${i + 1} non deve avere indicazioni ridondanti: ${JSON.stringify(divEx.steps[i].guideBefore)}`);
assert.equal(divEx.steps[4].expected, '18');
assert.equal((divEx.steps[5].guideBefore || []).length, 0, `BOX 6 non deve avere indicazioni: ${JSON.stringify(divEx.steps[5].guideBefore)}`);

// Verifica anti-spoiler su equazione pura con a ≠ 1 (es. 2(x^2-1)+2=8 e 6x^2-2=0):
// il box Isolo x² non deve anticipare x² = rhs nelle indicazioni.
for (const pureEq of ['6*x^2-2=0', '2*(x^2-1)+2=8']) {
  const pureEx = buildNumericalEquation(pureEq, 'real');
  const iso = pureEx.steps.find(s => /^Isolo x²$/i.test(s.title));
  assert(iso, `${pureEq}: manca Isolo x²`);
  assert.equal((iso.guideBefore || []).length, 0, `${pureEq}: Isolo x² non deve avere guide spoiler o ridondanti: ${JSON.stringify(iso.guideBefore)}`);
}

let checkedPairs = 0;
let checkedBoxes = 0;
for (const eq of eqSet) {
  for (const domain of ['real', 'complex'] as const) {
    let ex;
    try {
      ex = buildNumericalEquation(eq, domain);
    } catch {
      continue;
    }
    checkedPairs++;
    ex.steps.forEach((s, idx) => {
      checkedBoxes++;
      const op = s.operationLatex || '';
      const expTex = equationToLatex(s.expected);
      assert.notEqual(
        normMath(op),
        normMath(expTex),
        `[${eq} (${domain})] BOX ${idx + 1} "${s.title}" mostra già il risultato in operationLatex: op=${op}, expected=${s.expected}`,
      );
      assert(
        isKnownTermBox(ex.steps, s, op) || !isTrivialNumericStep({ ...s, noSegment: false, formulaLabel: undefined }),
        `[${eq} (${domain})] BOX ${idx + 1} "${s.title}" contiene un'espressione numerica banale senza calcoli: op=${op} -> ${s.expected}`,
      );
      assert(
        !(/^[+-]?[xyzt](?:\^\{?\d+\}?)?=0$/i.test(normMath(op)) && s.expected === '0'),
        `[${eq} (${domain})] BOX ${idx + 1} "${s.title}" chiede 0 a partire dall'uguaglianza immediata ${op}`,
      );
      assert(
        !/(?:^|·\s*)(?:Coefficiente\s+[abc]|Coefficiente\s+della\s+(?:x|funzione)|Coefficiente\s+del\s+(?:seno|coseno))$/i.test(s.title) &&
          !(/(?:^|·\s*)Termine\s+noto$/i.test(s.title) && (s.solvedLeftLatex === 'b' || s.solvedLeftLatex === 'c')),
        `[${eq} (${domain})] BOX ${idx + 1} "${s.title}" richiede solo la lettura passiva di un coefficiente già scritto`,
      );
      assert(
        !/^Individuo il (?:coefficiente|termine noto)/i.test(s.prompt),
        `[${eq} (${domain})] BOX ${idx + 1} "${s.title}" ha istruzione di sola individuazione passiva: ${s.prompt}`,
      );
      assert(
        !(normMath(op) === `${normMath(expTex)}=x` || normMath(op) === `x=${normMath(expTex)}`),
        `[${eq} (${domain})] BOX ${idx + 1} "${s.title}" mostra un'uguaglianza già risolta: ${op}`,
      );
      for (const g of s.guideBefore || []) {
        assert(
          !/Dopo i calcoli svolti, raccolgo i termini mantenendo i segni|Applico le propriet[aà] delle operazioni e mantengo separati i termini|^Gli esponenti$|Osservo la potenza complessa da risolvere|fattori originali del prodotto/i.test(g.text),
          `[${eq} (${domain})] BOX ${idx + 1} "${s.title}" contiene una guida inutile o ridondante: "${g.text}"`,
        );
        if (/Isolo\s+[xtz][²³⁴⁵⁶⁷⁸⁹¹⁰\d^]/i.test(s.title) && g.latex) {
          assert(
            !normMath(g.latex).endsWith(`=${normMath(expTex)}`),
            `[${eq} (${domain})] BOX ${idx + 1} "${s.title}" anticipa la risposta nella guida: ${g.latex}`,
          );
        }
      }
    });
    for (const fg of ex.finalGuide || []) {
      assert(
        !/Dopo i calcoli svolti, raccolgo i termini mantenendo i segni|Applico le propriet[aà] delle operazioni e mantengo separati i termini/i.test(fg.text),
        `[${eq} (${domain})] finalGuide contiene una guida ridondante: "${fg.text}"`,
      );
    }
  }
}

assert(checkedPairs >= 500, `Campione troppo piccolo: ${checkedPairs}`);
console.log(`PASS nessun box senza calcolo: ${checkedPairs} percorsi e ${checkedBoxes} box verificati (inclusa la foto con 5 box effettivi).`);
