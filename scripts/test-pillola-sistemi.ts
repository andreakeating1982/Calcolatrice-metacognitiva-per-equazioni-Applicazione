/* Collaudo del 19/12/2026 — SISTEMI: la pillola BIANCA riporta sempre TUTTE le equazioni del sistema.
 *
 * Richiesta dell'utente: «Quando bisogna risolvere un sistema (preferibilmente col metodo della sostituzione) nella pillola
 * bianca riporta sempre ENTRAMBI i membri del sistema (anche se i calcoli vengono svolti solo in uno dei due membri) in modo
 * che l'utente possa ricopiare sul quaderno tutto il contenuto della pillola bianca mettendovi sempre i due membri del sistema».
 *
 * Si controllano:
 *  1. i valori esatti del sistema più semplice (sostituzione, 4 box) e dei casi delicati: riduzione (riga che resta = prima
 *     equazione, poi x = valore; \left(−2\right)^{2} evidenziato DENTRO l'equazione), risultante con t = x², Ruffini (riga di
 *     lavoro = equazione vera e non P(1) = 4) e valore assoluto;
 *  2. su 14 sistemi di tutte le famiglie, reali e complessi: in OGNI box la pillola «prima» (semplice ed evidenziata) e quella
 *     «dopo» contengono un blocco \begin{cases} con TUTTE le equazioni (2 o 3);
 *  3. le equazioni singole non cambiano: nessuna graffa nelle loro pillole;
 *  4. il segnaposto resolveKeep della prima riga;
 *  5. il PDF dei sistemi si costruisce e (se c'è pdftotext) non contiene simboli spurii come «&».
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPills } from '../src/lib/equationProgress';
import { buildPreBoxHighlightPills } from '../src/lib/equationPreBoxPill';
import { KEEP_FIRST_ROW, resolveKeep } from '../src/lib/systemPill';
import { buildEquationPdfBytes, type EquationPdfFontBuffers } from '../src/lib/equationPdfDoc';

const R = String.raw;
let checks = 0;
const ok = (cond: unknown, message: string) => { assert.ok(cond, message); checks++; };
const eq = (actual: unknown, expected: unknown, message: string) => { assert.deepEqual(actual, expected, message); checks++; };

/* ── aiuti indipendenti dal codice dell'app ─────────────────────────────────────────────────────────────────────── */
const BEGIN = '\\begin{cases}', END = '\\end{cases}';

/** Righe di un blocco, separate da «\\» fuori da graffe e da ambienti annidati. */
function splitRows(body: string): string[] {
  const rows: string[] = [];
  let depth = 0, env = 0, start = 0;
  for (let k = 0; k < body.length; k++) {
    if (body.startsWith('\\begin{', k)) { env++; k += 5; continue; }   // poi «{nome}» si bilancia da sé
    if (body.startsWith('\\end{', k)) { env = Math.max(0, env - 1); k += 3; continue; }
    const c = body[k];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '\\' && body[k + 1] === '\\' && depth === 0 && env === 0) { rows.push(body.slice(start, k)); start = k + 2; k++; }
  }
  rows.push(body.slice(start));
  return rows.map(r => r.trim()).filter(Boolean);
}

/** Blocchi \begin{cases}…\end{cases} di primo livello con le loro righe. */
function casesBlocks(latex: string): string[][] {
  const out: string[][] = [];
  let i = 0;
  while ((i = latex.indexOf(BEGIN, i)) >= 0) {
    let depth = 1, j = i + BEGIN.length;
    while (depth > 0) {
      const nb = latex.indexOf(BEGIN, j), ne = latex.indexOf(END, j);
      if (ne < 0) { j = latex.length; break; }
      if (nb >= 0 && nb < ne) { depth++; j = nb + BEGIN.length; } else { depth--; j = ne + END.length; }
    }
    out.push(splitRows(latex.slice(i + BEGIN.length, Math.max(i + BEGIN.length, j - END.length))));
    i = j;
  }
  return out;
}
const hasFullSystem = (latex: string, n: number) => casesBlocks(latex).some(rows => rows.length >= n);
/** RIGOROSO: c'è almeno una graffa e OGNI graffa ha tutte le n equazioni (nessun blocco parziale, nemmeno il sistema ridotto di una guida). */
const everyBlockFull = (latexes: string[], n: number) => { const blocks = latexes.flatMap(casesBlocks); return blocks.length >= 1 && blocks.every(rows => rows.length >= n); };

type Domain = 'real' | 'complex';
const build = (equation: string, domain: Domain = 'real') => {
  const exercise = buildNumericalEquation(equation, domain);
  const post = buildEquationPills(exercise, exercise.steps.map(step => ({ value: step.expected })));
  const pre = buildPreBoxHighlightPills(exercise, []);
  return { exercise, post, pre };
};

/* ── 1. sistema più semplice (sostituzione): valori esatti ──────────────────────────────────────────────────────── */
{
  const { exercise, pre, post } = build('x+y=5; x-y=1');
  eq(exercise.steps.length, 4, 'x+y=5; x-y=1: 4 box');
  const golden = [
    { pre: R`\begin{cases}y=5-x\\x-(5-x)=1\end{cases}`, post: [R`\begin{cases}y=5-x\\x-(5-x)=1\end{cases}`, R`\begin{cases}y=5-x\\2\cdot x-5=1\end{cases}`] },
    { pre: R`\begin{cases}y=5-x\\2x-5=1\end{cases}`, post: [R`\begin{cases}y=5-x\\2\cdot x-6=0\end{cases}`] },
    { pre: R`\begin{cases}y=5-x\\2x-6=0\end{cases}`, post: [R`\begin{cases}y=5-x\\x=\dfrac{-\left(-6\right)}{2}=3\end{cases}`] },
    { pre: R`\begin{cases}x=3\\y=5-3\end{cases}`, post: [R`\begin{cases}x=3\\y=5-3=2\end{cases}`] },
  ];
  golden.forEach((g, i) => {
    eq(pre[i].plain, g.pre, `x+y=5; x-y=1, box ${i + 1}: pillola prima`);
    eq(post[i].displayLines, g.post, `x+y=5; x-y=1, box ${i + 1}: pillola dopo`);
  });
  // le righe che restano uguali: y = 5 − x nei primi tre box, poi il valore trovato x = 3
  ok(pre[3].highlighted.includes('\\color'), 'box 4: il conto di y è evidenziato in rosso dentro la pillola');
}

/* ── 1b. riduzione: la prima equazione resta; nella fase di y resta x = valore ─────────────────────────────────── */
{
  const { exercise, pre, post } = build('x^2+y^2=5; x^2-y^2=3');
  eq(exercise.steps.length, 13, 'x²+y²=5; x²−y²=3: 13 box');
  eq(pre[0].plain, R`\begin{cases}x^{2}+y^{2}-5=0\\x^{2}-y^{2}-3=0\end{cases}`, 'riduzione, box 1: entrambe le equazioni prima di rispondere');
  eq(post[0].displayLines, [R`\begin{cases}x^{2}+y^{2}-5=0\\-8+\left(1\cdot 1-\left(\left(-1\right)\cdot 1\right)\right)x^{2}=0\end{cases}`], 'riduzione, box 1: resta la prima equazione');
  eq(pre[5].plain, R`\begin{cases}x=2\\y^{2}+2^{2}-5=0\end{cases}`, 'riduzione, box 6: x = 2 resta scritto');
  eq(pre[9].plain, R`\begin{cases}x=-2\\y^{2}+\left(-2\right)^{2}-5=0\end{cases}`, 'riduzione, box 10 (x = −2): equazione di y del ramo giusto, non quella del ramo precedente');
  eq(pre[9].highlighted, R`\begin{cases}x=-2\\y^{2}+{\color{#C81E1E}\left(-2\right)^{2}}-5=0\end{cases}`, 'riduzione, box 10: (−2)² in rosso DENTRO l\'equazione');
  eq(post[9].displayLines, [R`\begin{cases}x=-2\\\left(1\right)y^{2}+\left(0\right)y+\left((-5)+(4)\right)=0\end{cases}`], 'riduzione, box 10: dopo la risposta');
}

/* ── 1c. risultante con t = x²: la riga di lavoro è l'equazione in t, non la definizione t = x² ────────────────── */
{
  const { exercise, pre, post } = build('x^2+y^2=25; x*y=12');
  eq(exercise.steps.length, 12, 'x²+y²=25; xy=12: 12 box');
  eq(pre[1].plain, R`\begin{gathered}\begin{cases}x^{2}+y^{2}-25=0\\t^{2}-25t+144=0\end{cases}\\\Delta=\left(-25\right)^{2}-4\cdot\left(1\right)\cdot\left(144\right)\end{gathered}`, 'risultante, box 2: prima');
  eq(post[1].displayLines, [R`\begin{cases}x^{2}+y^{2}-25=0\\t^{2}-25t+144=0\end{cases}`, R`\Delta=\left(-25\right)^{2}-4\cdot\left(1\right)\cdot\left(144\right)=49`], 'risultante, box 2: dopo (stessa equazione in t di prima, non «t = x²»)');
  for (let i = 1; i < 5; i++) ok(!post[i].displayLines.some(line => /^t=x\^\{2\}/.test(line) || line.includes('\\\\t=x^{2}')), `risultante, box ${i + 1}: la definizione t = x² non fa da equazione di lavoro`);
}

/* ── 1d. Ruffini: la riga di lavoro è x³+x²+x+1=0, non il valore di servizio P(1)=4 ───────────────────────────── */
{
  const { exercise, pre, post } = build('(x^4-1)/(x-1)=0; y=2*x');
  eq(exercise.steps.length, 14, 'Ruffini: 14 box');
  eq(pre[12].plain, R`\begin{gathered}\begin{cases}y=2x\\x^{3}+x^{2}+x+1=0\end{cases}\\P(1)=4\\(-1)^{3}+(-1)^{2}+(-1)+1\end{gathered}`, 'Ruffini, box 13: prima');
  eq(post[12].displayLines, [R`\begin{cases}y=2x\\((x^{3})+(x^{2})+(x)+(1))=0\end{cases}`, 'P(-1)=0'], 'Ruffini, box 13: dopo');
}

/* ── 1e. valore assoluto: le equazioni del sistema si vedono anche nel box «Funzione indicata con f» ──────────── */
{
  const { pre, post } = build('abs(x)+y=3; x-y=1');
  eq(pre[0].plain, R`\begin{gathered}\begin{cases}y=x-1\\|x|+(x-1)=3\end{cases}\\f=|x|\end{gathered}`, 'valore assoluto, box 1: prima');
  ok(post[0].displayLines.every(line => hasFullSystem(line, 2)), 'valore assoluto, box 1: ogni riga «dopo» è dentro la graffa');
}

/* ── 1f. tre incognite: il sistema ridotto in x e z (guida del box 7) porta con sé y = 7 − 2x − z, ma NON anticipa z = 8 − 5x ───── */
{
  const { exercise, pre, post } = build('2*x+y+z=7; x+3*y+2*z=13; 3*x+2*y+z=10');
  eq(exercise.steps.length, 11, 'tre incognite: 11 box');
  eq(post[6].displayLines, [
    R`\begin{cases}y=7-2x-z\\-5x-z=-8\\-x-z=-4\end{cases}`,
    R`\begin{cases}y=7-2x-z\\z=8-5x\\-x-(8-5x)=-4\end{cases}`,
    R`\begin{cases}y=7-2x-z\\z=8-5x\\4\cdot x-8=-4\end{cases}`,
  ], 'tre incognite, box 7: anche il sistema ridotto ha la riga y = 7 − 2x − z (3 righe), z = 8 − 5x compare solo dopo averla ricavata');
  eq(pre[6].plain, R`\begin{cases}y=7-2x-z\\z=8-5x\\-x-(8-5x)=-4\end{cases}`, 'tre incognite, box 7: prima della risposta');
}

/* ── 2. tutte le famiglie, reali e complessi: ogni box ha il sistema intero, prima e dopo ─────────────────────── */
const FAMILIES: { eq: string; domain: Domain; n: number; famiglia: string }[] = [
  { eq: 'x+y=5; x-y=1', domain: 'real', n: 2, famiglia: 'lineare 2×2' },
  { eq: '2*x+5*y=1; 3*x+2*y=7', domain: 'real', n: 2, famiglia: 'lineare 2×2 con coefficienti' },
  { eq: 'x/2+y/3=2; x-y=1', domain: 'real', n: 2, famiglia: 'lineare con frazioni' },
  { eq: 'x^2+y^2=25; x-y=1', domain: 'real', n: 2, famiglia: 'sostituzione quadratica' },
  { eq: 'x^2+y^2=5; x^2-y^2=3', domain: 'real', n: 2, famiglia: 'riduzione' },
  { eq: 'x^2+y^2=1; x^2-y^2=0', domain: 'real', n: 2, famiglia: 'riduzione (soluzione doppia)' },
  { eq: 'x^2+y^2=25; x*y=12', domain: 'real', n: 2, famiglia: 'risultante' },
  { eq: '(x^4-1)/(x-1)=0; y=2*x', domain: 'real', n: 2, famiglia: 'ridotto a una equazione in una incognita' },
  { eq: 'abs(x)+y=3; x-y=1', domain: 'real', n: 2, famiglia: 'valore assoluto' },
  { eq: 'sqrt(x)+y=3; x-y=1', domain: 'real', n: 2, famiglia: 'radice' },
  { eq: '2*x+y+z=7; x+3*y+2*z=13; 3*x+2*y+z=10', domain: 'real', n: 3, famiglia: 'lineare 3×3' },
  { eq: 'x^2+y^2+z^2=3; y=x; z=x', domain: 'real', n: 3, famiglia: 'triangolare reale' },
  { eq: 'x^2+1=0; y=x^2; z=x', domain: 'complex', n: 3, famiglia: 'triangolare complesso' },
  { eq: 'x+y=5; x-y=1', domain: 'complex', n: 2, famiglia: 'lineare 2×2 nei complessi' },
];
let boxes = 0;
for (const family of FAMILIES) {
  const { exercise, post, pre } = build(family.eq, family.domain);
  ok(exercise.steps.length >= 2, `${family.eq} (${family.domain}): almeno 2 box`);
  exercise.steps.forEach((step, i) => {
    const where = `${family.famiglia} «${family.eq}» (${family.domain}), box ${i + 1} «${step.title}»`;
    ok(everyBlockFull([pre[i].plain], family.n), `${where}: la pillola PRIMA ha le ${family.n} equazioni in ogni graffa — ${pre[i].plain}`);
    ok(everyBlockFull([pre[i].highlighted], family.n), `${where}: la pillola PRIMA evidenziata ha le ${family.n} equazioni in ogni graffa — ${pre[i].highlighted}`);
    ok(everyBlockFull(post[i].displayLines, family.n), `${where}: la pillola DOPO ha le ${family.n} equazioni in ogni graffa — ${post[i].displayLines.join(' || ')}`);
    boxes++;
  });
}

/* ── 3. le equazioni singole non cambiano: nessuna graffa ─────────────────────────────────────────────────────── */
for (const single of ['2*x+3=7', 'x^2-4=0', '(x+1)/2=3', 'x^4-25*x^2+144=0', 'abs(x-1)=2']) {
  const { post, pre } = build(single);
  post.forEach((pill, i) => {
    ok(!pill.displayLines.some(line => line.includes(BEGIN)), `«${single}», box ${i + 1}: nessuna graffa dopo`);
    ok(!pre[i].plain.includes(BEGIN), `«${single}», box ${i + 1}: nessuna graffa prima`);
  });
}

/* ── 4. segnaposto della prima riga ───────────────────────────────────────────────────────────────────────────── */
eq(resolveKeep(KEEP_FIRST_ROW, R`\begin{cases}a=1\\b=2\end{cases}`), 'a=1', 'resolveKeep: prima riga del sistema');
eq(resolveKeep('x=3', R`\begin{cases}a=1\\b=2\end{cases}`), 'x=3', 'resolveKeep: una riga esplicita non cambia');
eq(resolveKeep(KEEP_FIRST_ROW, 'x=1'), '', 'resolveKeep: senza sistema non compone nulla');

/* ── 5. PDF: i blocchi annidati si disegnano senza simboli spurii ────────────────────────────────────────────── */
{
  const read = (path: string) => new Uint8Array(readFileSync(path));
  const fonts: EquationPdfFontBuffers = {
    regular: read('public/fonts/OpenDyslexic-Regular.ttf'),
    bold: read('public/fonts/OpenDyslexic-Bold.ttf'),
    mathRegular: read('public/katex/fonts/KaTeX_Main-Regular.ttf'),
    mathBold: read('public/katex/fonts/KaTeX_Main-Bold.ttf'),
    mathItalic: read('public/katex/fonts/KaTeX_Math-Italic.ttf'),
    mathBoldItalic: read('public/katex/fonts/KaTeX_Math-BoldItalic.ttf'),
    ams: read('public/katex/fonts/KaTeX_AMS-Regular.ttf'),
  };
  const student = { nome: 'Prova', cognome: 'Fittizio', classe: '3A', data: '19/12/2026' };
  const dir = mkdtempSync(join(tmpdir(), 'pdf-sistemi-'));
  const hasPdftotext = !spawnSync('pdftotext', ['-v']).error;
  if (!hasPdftotext) console.log('  (pdftotext non disponibile: controllo del testo del PDF saltato, resta la costruzione)');
  for (const equation of ['x+y=5; x-y=1', 'x/2+y/3=2; x-y=1', 'x^2+y^2=5; x^2-y^2=3', '2*x+y+z=7; x+3*y+2*z=13; 3*x+2*y+z=10']) {
    const exercise = buildNumericalEquation(equation, 'real');
    const answers = exercise.steps.map(step => ({ value: step.expected, attempts: 1, revealed: false }));
    const bytes = await buildEquationPdfBytes({ student, exercise, answers }, fonts);
    ok(bytes.length > 4000, `PDF di «${equation}»: costruito (${bytes.length} byte)`);
    if (hasPdftotext) {
      const file = join(dir, 'sistema.pdf');
      writeFileSync(file, bytes);
      const text = spawnSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' }).stdout;
      ok(text.length > 100, `PDF di «${equation}»: ha del testo`);
      ok(!text.includes('&'), `PDF di «${equation}»: nessun «&» letterale (blocchi allineati dentro la graffa) — ${text.split('\n').filter(l => l.includes('&')).slice(0, 2).join(' | ')}`);
    }
  }
}

console.log(`OK pillola bianca dei sistemi: ${checks} controlli, ${FAMILIES.length} sistemi, ${boxes} box con tutte le equazioni prima e dopo la risposta.`);
