/* Sistemi in due incognite risolti con il metodo di SOSTITUZIONE, come sul quaderno:
 *  1) ricavo un'incognita da un'equazione in cui compare soltanto al primo grado
 *     (preferisco il coefficiente ±1, così non nascono frazioni);
 *  2) la sostituisco nell'altra equazione, che diventa un'equazione in una sola incognita;
 *  3) risolvo quell'equazione con lo stesso percorso numerico delle equazioni singole
 *     (parentesi, frazioni, quadrati di binomi, delta e formula risolutiva restano box guidati);
 *  4) con ogni valore trovato calcolo l'altra incognita.
 * Il certificato razionale esatto del sistema e le coppie del motore di base controllano il risultato:
 * se qualcosa non coincide si rinuncia (si torna al vecchio percorso), non si inventa nulla. */
import { buildEquation, calculateComplexNumber, calculateNumber, complexAnswer, complexNumberLatex, numberLatex, numericAnswer, add, div, mul, q, qText, sub, typedSystemCoefficients, type Exercise, type Q, type SolutionDomain, type Step, type StepGuidance } from './equazioni';
import { equationToLatex } from './equationNotationLatex';
import { segmentNumericStep } from './numericTrace';
import { planClearing } from './numericClearing';
import { wrapLongLatex } from './latexWrap';

type Adapter = (exercise: Exercise) => Exercise;
type Var = 'x' | 'y';
/** Posizioni dei coefficienti nel certificato: [1, x, y, x², xy, y²]. */
const I = { one: 0, x: 1, y: 2, xx: 3, xy: 4, yy: 5 } as const;
const zero = q(0);
const isZero = (a: Q) => a.n === 0n;

/** Ultimo motivo per cui si è rinunciato alla sostituzione (utile ai collaudi). */
export let lastSubstitutionNote = '';

function rational(text: string): Q {
  const m = /^([+-]?\d+)(?:\/(\d+))?$/.exec(text);
  if (!m) throw Error('Coefficiente non razionale.');
  return q(BigInt(m[1]), BigInt(m[2] || '1'));
}
const gcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
const lcm = (a: bigint, b: bigint) => (a / gcd(a, b)) * b;

/* ---------- polinomi in una variabile (indice = potenza) ---------- */
function trimPoly(p: Q[]): Q[] { const out = [...p]; while (out.length && isZero(out[out.length - 1])) out.pop(); return out; }
function polyAdd(a: Q[], b: Q[]): Q[] { const n = Math.max(a.length, b.length); return Array.from({ length: n }, (_, i) => add(a[i] || zero, b[i] || zero)); }
function polyMul(a: Q[], b: Q[]): Q[] {
  if (!a.length || !b.length) return [];
  const out: Q[] = Array.from({ length: a.length + b.length - 1 }, () => zero);
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] = add(out[i + j], mul(x, y)); }));
  return out;
}
const polyScale = (a: Q[], k: Q) => a.map(v => mul(v, k));

/** Sostituisce nell'equazione e (coefficienti [1,x,y,x²,xy,y²]) l'incognita u con il polinomio uPoly nell'altra incognita. */
function substituteInto(e: Q[], u: Var, uPoly: Q[]): Q[] {
  if (u === 'y') {
    const base = [e[I.one], e[I.x], e[I.xx]];
    return trimPoly(polyAdd(polyAdd(base, polyScale(uPoly, e[I.y])), polyAdd(polyScale(polyMul([zero, q(1)], uPoly), e[I.xy]), polyScale(polyMul(uPoly, uPoly), e[I.yy]))));
  }
  const base = [e[I.one], e[I.y], e[I.yy]];
  return trimPoly(polyAdd(polyAdd(base, polyScale(uPoly, e[I.x])), polyAdd(polyScale(polyMul([zero, q(1)], uPoly), e[I.xy]), polyScale(polyMul(uPoly, uPoly), e[I.xx]))));
}

/* ---------- scrittura delle espressioni ---------- */
/** Notazione da tastiera di un polinomio a coefficienti interi: 5-y, y+1, 2*x-1, x^2+x-4. */
function polyText(coeffs: Q[], v: string): string {
  const terms: { sign: 1 | -1; body: string; degree: number }[] = [];
  for (let k = coeffs.length - 1; k >= 0; k--) {
    const a = coeffs[k]; if (isZero(a)) continue;
    const mag = a.n < 0n ? -a.n : a.n, sign: 1 | -1 = a.n < 0n ? -1 : 1;
    const power = k === 0 ? '' : k === 1 ? v : `${v}^${k}`;
    const body = k === 0 ? String(mag) : mag === 1n ? power : `${mag}*${power}`;
    terms.push({ sign, body, degree: k });
  }
  if (!terms.length) return '0';
  // 5-y invece di -y+5 (solo per espressioni di primo grado, le più comuni nella sostituzione)
  if (terms[0].sign === -1 && coeffs.length <= 2) {
    const lead = terms.findIndex(t => t.sign === 1);
    if (lead > 0) terms.unshift(...terms.splice(lead, 1));
  }
  return terms.map((t, i) => `${t.sign === -1 ? '-' : i ? '+' : ''}${t.body}`).join('');
}
/** Stessa espressione per le frasi in italiano (note e guide in testo semplice). */
function polyHuman(coeffs: Q[], v: string): string {
  const sup = (k: number) => (k === 2 ? '²' : k === 3 ? '³' : k === 4 ? '⁴' : `^${k}`);
  const terms: { sign: 1 | -1; body: string }[] = [];
  for (let k = coeffs.length - 1; k >= 0; k--) {
    const a = coeffs[k]; if (isZero(a)) continue;
    const mag = a.n < 0n ? -a.n : a.n;
    const power = k === 0 ? '' : k === 1 ? v : `${v}${sup(k)}`;
    terms.push({ sign: a.n < 0n ? -1 : 1, body: k === 0 ? String(mag) : mag === 1n ? power : `${mag}${power}` });
  }
  if (!terms.length) return '0';
  if (terms[0].sign === -1 && coeffs.length <= 2) { const lead = terms.findIndex(t => t.sign === 1); if (lead > 0) terms.unshift(...terms.splice(lead, 1)); }
  return terms.map((t, i) => (i === 0 ? (t.sign === -1 ? '−' : '') : t.sign === -1 ? ' − ' : ' + ') + t.body).join('');
}

/** La formula ricavata come SOMMA DI FRAZIONI con il valore inserito: 7/2-(3/2)*(4/13). Serve quando il valore è una frazione e la formula
 *  ha un denominatore: (7-3·(4/13))/2 darebbe frazioni dentro frazioni. `value` può essere anche il nome dell'incognita (riga senza valore). */
function expandedExpr(uPoly: Q[], value: string): string {
  const wrapped = /^[a-z]$/.test(value) ? value : `(${value})`;
  const mag = (c: Q): Q => (c.n < 0n ? q(-c.n, c.d) : c);
  const frac = (c: Q) => (c.d === 1n ? `${c.n}` : `${c.n}/${c.d}`);
  const order = uPoly.length <= 2 ? [...uPoly.keys()] : [...uPoly.keys()].reverse();      // grado 1: prima il termine noto
  let out = '';
  for (const k of order) {
    const c = uPoly[k]; if (isZero(c)) continue;
    const m = mag(c), power = k === 1 ? wrapped : `${wrapped}^${k}`;
    const body = k === 0 ? frac(m) : m.n === 1n && m.d === 1n ? power : m.d === 1n ? `${m.n}*${power}` : `(${frac(m)})*${power}`;
    out += `${c.n < 0n ? '-' : out ? '+' : ''}${body}`;
  }
  return out || '0';
}

/** Equazione ridotta (termini con le incognite a sinistra, termine noto a destra) a partire dal certificato: 2*x-y=1. */
function reducedEquationText(e: Q[]): string {
  const monomials: [number, string][] = [[I.xx, 'x^2'], [I.xy, 'x*y'], [I.yy, 'y^2'], [I.x, 'x'], [I.y, 'y']];
  let left = '';
  for (const [k, mono] of monomials) {
    const a = e[k]; if (isZero(a)) continue;
    const mag = a.n < 0n ? q(-a.n, a.d) : a;
    const body = mag.n === 1n && mag.d === 1n ? mono : mag.d === 1n ? `${mag.n}*${mono}` : `(${qText(mag)})*${mono}`;
    left += `${a.n < 0n ? '-' : left ? '+' : ''}${body}`;
  }
  return `${left || '0'}=${qText(q(-e[I.one].n, e[I.one].d))}`;
}

/** Sostituisce l'incognita `name` (mai dentro il nome di una funzione) con `replacement`, aggiungendo il «·» implicito. */
export function replaceVar(text: string, name: string, replacement: string): string {
  const re = new RegExp(`(?<![A-Za-z])${name}(?![A-Za-z])`, 'g');
  const wrapped = /^[A-Za-z0-9]+$/.test(replacement) ? replacement : `(${replacement})`;
  return text.replace(re, (_m, offset: number) => {
    const before = text[offset - 1] ?? '', after = text[offset + 1] ?? '';
    return `${/[0-9)]/.test(before) ? '*' : ''}${wrapped}${/[0-9A-Za-z(]/.test(after) ? '*' : ''}`;
  });
}
const wrapValue = (value: string) => (/^\d+$/.test(value) ? value : `(${value})`);
/** Inserisce un VALORE numerico al posto dell'incognita come si scrive a mano: 1+1, -4+1, 5-(-2), 2*(-4)-1, (-3/2+(1/2)*sqrt(17))+1. */
export function insertValue(text: string, name: string, value: string): string {
  const re = new RegExp(`(?<![A-Za-z])${name}(?![A-Za-z])`, 'g');
  const plain = /^-?\d+(\/\d+)?$/.test(value);                 // intero o frazione semplice, anche negativi
  return text.replace(re, (_m, offset: number) => {
    if (/^\d+$/.test(value)) return value;
    const before = text.slice(0, offset).replace(/\s+$/, '').slice(-1), after = text[offset + name.length] ?? '';
    if (plain && (before === '' || before === '(') && !/[\^*/]/.test(after)) return value;   // a inizio espressione non servono parentesi
    return `(${value})`;
  });
}
/** Equazione scritta così com'è, senza parentesi né frazioni: si può «leggere» direttamente per ricavare l'incognita. */
const isSimpleText = (text: string) => !/[()/]/.test(text);

/* ---------- scelta di che cosa ricavare ---------- */
type Candidate = {
  eqIndex: 0 | 1; unknown: Var; other: Var;
  num: Q[]; den: bigint; uPoly: Q[]; P: Q[]; degP: number; cost: number;
};
function makeCandidate(eqs: Q[][], texts: string[], i: 0 | 1, u: Var): Candidate | null {
  const e = eqs[i], other: Var = u === 'x' ? 'y' : 'x';
  if (!isZero(e[I.xy])) return null;
  if (u === 'y') { if (!isZero(e[I.yy]) || isZero(e[I.y])) return null; }
  else if (!isZero(e[I.xx]) || isZero(e[I.x])) return null;
  const c = u === 'y' ? e[I.y] : e[I.x];
  const rest = u === 'y' ? [e[I.one], e[I.x], e[I.xx]] : [e[I.one], e[I.y], e[I.yy]];
  // u = -rest / c  →  numeratore intero N(v) e denominatore intero positivo D (senza ridurre: ogni divisione resta un calcolo dello studente)
  let s = 1n; for (const a of [c, ...rest]) s = lcm(s, a.d);
  const C = c.n * (s / c.d), R = rest.map(a => a.n * (s / a.d));
  const D = C < 0n ? -C : C, sign = C < 0n ? 1n : -1n;
  const num = trimPoly(R.map(r => q(sign * r)));
  const uPoly = num.map(n => div(n, q(D)));
  const P = substituteInto(eqs[1 - i as 0 | 1], u, uPoly), degP = P.length - 1;
  if (degP > 4) return null;
  const unit = D === 1n;
  const leadingUnit = unit && c.n * c.d > 0n;               // coefficiente +1 (niente cambio di segno)
  let cost = 0;
  cost += degP <= 0 ? 0 : degP * 20;                         // meno grado = meno fatica dopo la sostituzione
  const integral = uPoly.every(c => c.d === 1n);             // divisione esatta: nessuna frazione nei passaggi successivi
  cost += unit ? (leadingUnit ? 0 : 0.3) : 3 + 0.25 * Number(D) + (integral ? 0 : 1.2);   // frazioni solo se non c'è di meglio, con il divisore più piccolo
  cost += 0.2 * num.filter(n => !isZero(n)).length + 0.5 * Math.max(0, num.length - 2);
  cost += other === 'y' ? (degP >= 3 ? 5 : 0.1) : 0;         // l'equazione risolta in y richiede la rinomina delle lettere
  cost += isSimpleText(texts[i]) ? 0 : 0.4;                  // meglio ricavare da un'equazione già semplice
  cost += 0.01 * i;
  return { eqIndex: i, unknown: u, other, num, den: D, uPoly, P, degP, cost };
}

/* ---------- rinomina x → y nei passi dell'equazione risolta in y ---------- */
const toY = (s: string) => s.replace(/(?<![a-zA-Z\\])x(?=\^|_|[^a-zA-Z]|$)/g, 'y');
function renameStep(step: Step, map: (s: string) => string): Step {
  const out: Step = { ...step };
  const fields = ['title', 'prompt', 'formula', 'operationLatex', 'solvedLeftLatex', 'progressLatex', 'equationProgressLatex', 'equationCalculationTemplateLatex',
    'calculationTemplateLatex', 'pillDetailLatex', 'calculationProgressLatex', 'fractionProgressTemplateLatex', 'note'] as const;
  for (const f of fields) if (typeof out[f] === 'string') (out as Record<string, unknown>)[f] = map(out[f] as string);
  if (out.kind === 'polynomial' || out.kind === 'monomial') out.expected = map(out.expected);
  if (out.guideBefore) out.guideBefore = out.guideBefore.map(g => ({ ...g, ...(g.latex ? { latex: map(g.latex) } : {}), text: map(g.text) }));
  return out;
}
const renamed = (step: Step): Step => renameStep(step, toY);
/** Nell'equazione interna di un sistema la lettera «y» è la funzione scritta temporaneamente (y = |x|, y = √x): qui y è già la seconda incognita, quindi la funzione diventa «f». */
const tempToF = (s: string) => s.replace(/(?<![a-zA-Z\\])y(?![a-zA-Z])/g, 'f');

/** Sostituzione per i sistemi di due equazioni nelle sole incognite x e y. Restituisce null se il metodo non è applicabile. */
export function prepareSubstitutionSystem(source: Exercise, adapt: Adapter): Exercise | null {
  if (!/^Sistema polinomiale fino al secondo grado nei numeri (?:reali|complessi)$/i.test(source.family)) return null;
  lastSubstitutionNote = '';
  try { return buildBySubstitution(source, adapt); }
  catch (error) { lastSubstitutionNote = (error as Error).message; return null; }
}

type BackPair = { x: string; y: string; vValue: string; uValue: string; expr: string; expanded: boolean };
/** Un box per ogni valore trovato: scrivo il valore nella formula dell'incognita ricavata e calcolo (usato dalla sostituzione e dai sistemi delegati). */
function backSubstitutionSteps(a: { pairs: BackPair[]; u: Var; v: Var; exprText: string; uPoly: Q[]; complex: boolean; innerSteps: Step[] }): Step[] {
  const { pairs, u, v, exprText, uPoly, complex, innerSteps } = a;
  // ---- calcolo dell'altra incognita, uno per ogni valore trovato ----
  // Se la formula ricavata è soltanto l'altra incognita (x = y) il valore è già noto: un box sarebbe una pura trascrizione, quindi non lo creo.
  const transcription = exprText === v;
  return pairs.map((p, k) => {
    const op = equationToLatex(p.expr), val = equationToLatex(p.uValue);
    const compact = (t: string) => t.replace(/\s+/g, '');
    const same = compact(op) === compact(val);
    // con radicali o numeri complessi il calcolo resta in un solo box: spezzarlo darebbe passaggi senza senso come (1/2)·√17
    const noSegment = /sqrt|[0-9)]i\b|\bi\b/.test(p.uValue + p.vValue);
    const draft: Step = {
      title: pairs.length > 1 ? `Calcolo di ${u} · coppia ${k + 1}` : `Calcolo di ${u}`,
      prompt: `Sostituisco il valore di ${v} appena trovato nella formula di ${u} e calcolo.`,
      kind: (complex ? 'complex' : 'number') as 'complex' | 'number', expected: p.uValue,
      ...(noSegment ? { noSegment: true } : {}),
      operationLatex: op, solvedLeftLatex: u,
      progressLatex: same ? `${u}=${val}` : `${u}=${op}=${val}`,
      equationCalculationTemplateLatex: `${u}=@@CALCOLO@@`,
      equationProgressLatex: `${u}=${val}`,
      guideBefore: [{ text: `Uso la formula ricavata all’inizio e il valore di ${v} appena trovato.`, latex: equationToLatex(`${u}=${exprText}`) }],
    };
    // Se il valore di v non compare già come riga del quaderno (l'ultimo box dell'equazione, un'isolazione che si limita a ricopiare la
    // frazione, viene tolto perché sarebbe pura trascrizione), lo scrivo prima di usarlo: il quaderno non deve avere buchi.
    const plainValue = /^-?\d+(\/\d+)?$/.test(p.vValue);
    const valueLatex = equationToLatex(p.vValue), target = `=${valueLatex}`.replace(/\s+/g, '');
    // La pillola bianca riporta sempre ENTRAMBE le equazioni: accanto al calcolo di u resta scritto il valore già trovato di v.
    draft.systemKeepLatex = `${v}=${valueLatex}`;
    const alreadyShown = innerSteps.some(st => [st.progressLatex, st.equationProgressLatex].some(t => typeof t === 'string' && t.replace(/\s+/g, '').endsWith(target)));
    if (plainValue && !alreadyShown) draft.guideBefore = [{ text: `Il valore trovato è ${v} = ${p.vValue}.`, latex: `${v}=${valueLatex}`, inPill: true }, ...(draft.guideBefore || [])];
    if (p.expanded) draft.guideBefore = [...(draft.guideBefore || []), { text: `Scrivo la formula come somma di frazioni.`, latex: equationToLatex(`${u}=${expandedExpr(uPoly, v)}`), inPill: true }];
    // Quaderno e PDF devono mostrare il conto fatto:
    //  - un solo conto  → una riga sola «y=5-2=3»;
    //  - conto spezzato in più box → la prima pillola apre con la riga del valore inserito «y=(7-3·3)/2»,
    //    poi i risultati parziali e, nell'ultimo box, soltanto «y=-1» (niente riga lunga che rifà tutto da capo).
    const segmented = !noSegment && !same && segmentNumericStep(draft).length > 1;
    if (segmented) draft.guideBefore = [...(draft.guideBefore || []), { text: `Al posto di ${v} scrivo il valore appena trovato.`, latex: wrapLongLatex(equationToLatex(`${u}=${op}`)), inPill: true }];
    else if (!same) draft.equationProgressLatex = `${u}=${op}=${val}`;
    return draft;
  }).filter(() => !transcription);
}

function buildBySubstitution(source: Exercise, adapt: Adapter): Exercise {
  const complex = /complessi$/i.test(source.family), domain = complex ? 'complex' : 'real';
  const calc = complex ? calculateComplexNumber : calculateNumber, same = complex ? complexAnswer : numericAnswer;
  const texts = source.original.split(';').map(t => t.trim()).filter(Boolean);
  if (texts.length !== 2) throw Error('La sostituzione guidata riguarda due equazioni.');
  if (/[a-wzA-WZ]/.test(texts.join('').replace(/sqrt|abs/gi, ''))) throw Error('Sono ammesse soltanto le incognite x e y.');
  const cert = typedSystemCoefficients(source.original);                      // stesso ordine dei testi scritti
  const eqs = [cert.f.map(rational), cert.g.map(rational)];
  if (eqs.some(e => e.length !== 6)) throw Error('Certificato del sistema non riconosciuto.');
  const candidates = ([0, 1] as const).flatMap(i => (['x', 'y'] as const).map(u => makeCandidate(eqs, texts, i, u))).filter((c): c is Candidate => !!c);
  if (!candidates.length) throw Error('Nessuna incognita si ricava al primo grado: resta il metodo di eliminazione.');
  candidates.sort((a, b) => a.cost - b.cost);
  const best = candidates[0], { unknown: u, other: v, eqIndex: i } = best, j = 1 - i;

  const exprText = best.den === 1n ? polyText(best.num, v) : `(${polyText(best.num, v)})/${best.den}`;
  const innerShown = replaceVar(texts[j], u, exprText);                       // equazione nelle lettere originali
  // Frazioni dopo la sostituzione: si moltiplicano entrambi i membri per il denominatore comune (niente frazioni annidate).
  // Solo se l'equazione ridotta ha davvero coefficienti frazionari: le frazioni numeriche da sommare (2/4 + 3/2) restano
  // un'addizione di frazioni in un unico box, come per le equazioni singole.
  const needsClearing = best.P.some(c => c.d !== 1n);
  const clearing = needsClearing ? planClearing(innerShown, v, `Equazione in ${v}`) : null;
  const workShown = clearing ? clearing.clearedText : innerShown;
  const innerText = v === 'y' ? replaceVar(workShown, 'y', 'x') : workShown;    // il motore a una incognita lavora in x
  const nth = (k: number) => (k === 0 ? 'prima' : 'seconda');
  const degenerate = best.degP <= 0;
  const impossible = best.degP === 0;                                         // P = costante diversa da zero
  const indeterminate = best.degP < 0;                                        // P ≡ 0

  const inner = buildEquation(innerText, domain);
  if (/^Sistema/i.test(inner.family)) throw Error('Dopo la sostituzione resta ancora un sistema.');
  const adaptedInner = adapt(inner);
  let innerSteps = adaptedInner.steps.filter(s => !/verifica/i.test(s.title));
  innerSteps = innerSteps.map(s => ({ ...s, title: `Equazione in ${v} · ${s.title}` }));
  if (v === 'y') innerSteps = innerSteps.map(renamed);

  // ---- controllo esatto: le coppie ottenute devono coincidere con quelle del motore di base ----
  const pairs: { x: string; y: string; vValue: string; uValue: string; expr: string; expanded: boolean }[] = [];
  if (!degenerate) {
    for (const vValue of inner.answers) {
      let expr = insertValue(exprText, v, vValue);
      const uValue = calc(expr);
      // valore frazionario in una formula con denominatore: somma di frazioni (nessuna frazione dentro un'altra frazione)
      let expanded = false;
      if (!complex && best.den !== 1n && /^-?\d+\/\d+$/.test(vValue)) {
        const alt = expandedExpr(best.uPoly, vValue);
        if (calc(alt) === uValue) { expr = alt; expanded = true; }
      }
      pairs.push({ x: u === 'x' ? uValue : vValue, y: u === 'x' ? vValue : uValue, vValue, uValue, expr, expanded });
    }
  }
  const base = source.answers.map(a => a.split(';'));
  const detail = `scelta: ricavo ${u} dall'equazione ${i + 1} = ${exprText}; inner «${innerText}» risposte ${JSON.stringify(inner.answers)}; coppie ${JSON.stringify(pairs.map(p => [p.x, p.y]))}; base ${JSON.stringify(source.answers)}`;
  if (degenerate ? source.answers.length !== 0 || inner.answers.length !== 0 : base.length !== pairs.length) throw Error(`Le coppie trovate non coincidono con quelle certificate (${detail}).`);
  for (const p of pairs) {
    if (!base.some(b => same(p.x, b[0]) === 'correct' && same(p.y, b[1]) === 'correct')) throw Error('Una coppia non coincide con il certificato.');
  }
  // l'incognita ricavata, riscritta, deve verificare davvero l'equazione da cui nasce (prova su tre punti)
  for (const t of [2, -3, 5]) {
    const vv = String(t), uv = calculateNumber(replaceVar(exprText, v, wrapValue(vv)));
    const test = texts[i].split('=');
    if (test.length !== 2) throw Error('Equazione non valida.');
    const sub = (s: string) => replaceVar(replaceVar(s, u, wrapValue(uv)), v, wrapValue(vv));
    if (numericAnswer(calculateNumber(sub(test[0])), calculateNumber(sub(test[1]))) !== 'correct') throw Error('L’incognita ricavata non verifica l’equazione di partenza.');
  }

  // ---- guida iniziale (compare anche nella pillola e nel PDF) ----
  const guides: StepGuidance[] = [];
  if (!isSimpleText(texts[i])) guides.push({ text: `Riduco la ${nth(i)} equazione.`, latex: equationToLatex(reducedEquationText(eqs[i])) });
  guides.push({ text: `Metodo di sostituzione: dalla ${nth(i)} equazione ricavo ${u}.`, latex: equationToLatex(`${u}=${exprText}`), inPill: true });
  guides.push({ text: `Sostituisco ${u} nella ${nth(j)} equazione.`, latex: wrapLongLatex(equationToLatex(innerShown)), inPill: true });
  if (clearing) for (const g of clearing.guides) guides.push({ ...g, inPill: true });

  const back = backSubstitutionSteps({ pairs, u, v, exprText, uPoly: best.uPoly, complex, innerSteps });

  // La pillola bianca riporta sempre ENTRAMBE le equazioni: l'incognita ricavata («y=5-x») resta scritta in ogni box dell'equazione ridotta.
  const keepFormula = equationToLatex(`${u}=${exprText}`);
  const steps: Step[] = [...[...(clearing ? clearing.steps : []), ...innerSteps].map((s): Step => ({ ...s, systemKeepLatex: keepFormula })), ...back];
  if (!steps.length) {
    // Nessun conto da svolgere perché l'equazione che resta non ha soluzioni (per esempio x² = −1 nei numeri reali): come per le
    // equazioni singole l'esercizio non ha box e la spiegazione compare nel risultato finale. Le frasi d'introduzione sono scritte
    // in modo che keepInFinalGuide le conservi (qui spiegano perché non ci sono soluzioni).
    const explain = (adaptedInner.finalGuide ?? []).map(g => (v === 'y' ? { ...g, text: toY(g.text), ...(g.latex ? { latex: toY(g.latex) } : {}) } : g));
    if (degenerate || pairs.length || !explain.length) throw Error('Nessun calcolo da guidare.');
    const intro: StepGuidance[] = [
      { text: `Dalla ${nth(i)} equazione ricavo ${u}.`, latex: equationToLatex(`${u}=${exprText}`) },
      { text: `Scrivo l’equazione che resta nella sola incognita ${v}.`, latex: equationToLatex(innerShown.replace(/(^|=)\((-?\d+)\)(?=$|=|[+\-])/g, '$1$2')) },
    ];
    return { ...source, steps: [], finalGuide: [...intro, ...explain] };
  }
  steps[0] = { ...steps[0], guideBefore: [...guides, ...(steps[0].guideBefore || [])] };

  let result: Exercise = { ...source, steps };
  if (impossible) result = { ...result, note: complex ? 'Sistema impossibile: nessuna soluzione' : 'Sistema impossibile: nessuna soluzione reale', solutionLatex: undefined, solutionRows: undefined };
  if (indeterminate) result = { ...result, note: `Sistema indeterminato: infinite soluzioni, tutte le coppie con ${u} = ${best.den === 1n ? polyHuman(best.num, v) : `(${polyHuman(best.num, v)})/${best.den}`}`, solutionLatex: undefined, solutionRows: undefined };
  return result;
}


/* ====================================================================================================================
 * SISTEMI «DELEGATI»: la sostituzione si fa sul testo e l'equazione che resta, in UNA sola incognita, la guida il motore delle
 * equazioni singole. Serve alle forme che il motore dei sistemi non gestisce ma che hanno proprio questa struttura:
 *     x³ = y ; y = 8                      (potenze: ricavo y = 8, resta x³ = 8)
 *     y = x² ; y = x³                     (ricavo y = x², resta x² = x³)
 *     √x + y = 3 ; x − y = 1              (ricavo y = x − 1, resta √x + (x − 1) = 3: equazione irrazionale)
 *     |x| + y = 3 ; x − y = 1             (resta |x| + (x − 1) = 3: valore assoluto)
 *     x + i·y = 1 ; x − y = 2             (coefficienti complessi: ricavo y = x − 2, resta un'equazione di primo grado complessa)
 * Scelte di sicurezza:
 *  - l'incognita si ricava da un'equazione POLINOMIALE a coefficienti razionali in cui compare soltanto al primo grado con coefficiente ±1
 *    (si verifica provando valori esatti e interpolando: nessun parser su cui fare affidamento);
 *  - ogni coppia trovata viene controllata nelle DUE equazioni scritte dall'utente (esatta nei complessi, decimale nei reali);
 *  - se qualcosa non torna si rinuncia (resta il messaggio di prima): non si inventa nulla.
 * Parametri letterali, tre incognite e sistemi con infinite soluzioni non passano di qui: restano rifiutati con il loro messaggio. */
export const DELEGATED_SYSTEM_FAMILY = 'Sistema ridotto a una equazione in una incognita';

const sameQ = (a: Q, b: Q) => a.n === b.n && a.d === b.d;

/** Valore esatto di un'espressione in x e y con valori razionali al posto delle lettere; null se non è un razionale calcolabile (funzioni, divisioni per zero…). */
function exactValue(text: string, vals: Record<Var, string>): Q | null {
  const t = replaceVar(replaceVar(text, 'x', vals.x), 'y', vals.y);
  try { return rational(calculateNumber(t)); } catch { return null; }
}
/** Primo membro meno secondo membro, calcolato esattamente nei valori dati. */
function equationValue(eqText: string, vals: Record<Var, string>): Q | null {
  const parts = eqText.split('=');
  if (parts.length !== 2) return null;
  const l = exactValue(parts[0], vals), r = exactValue(parts[1], vals);
  return l && r ? sub(l, r) : null;
}
/** Polinomio (indice = potenza) che assume i valori dati in v = 0, 1, 2, … (differenze finite, aritmetica esatta). */
function interpolate(points: Q[]): Q[] {
  const n = points.length, dd = [...points], coef: Q[] = [dd[0]];
  for (let k = 1; k < n; k++) {
    for (let j = n - 1; j >= k; j--) dd[j] = div(sub(dd[j], dd[j - 1]), q(BigInt(k)));
    coef.push(dd[k]);
  }
  let result: Q[] = [], basis: Q[] = [q(1)];
  for (let k = 0; k < n; k++) {
    result = polyAdd(result, polyScale(basis, coef[k]));
    basis = polyMul(basis, [q(BigInt(-k)), q(1)]);
  }
  return trimPoly(result);
}

type Probe = { eqIndex: 0 | 1; unknown: Var; other: Var; num: Q[]; uPoly: Q[]; cost: number };
/** L'equazione i è polinomiale e di primo grado in u con coefficiente costante ±1? Allora u = (polinomio in v). Altrimenti null. */
function probeCandidate(texts: string[], i: 0 | 1, u: Var): Probe | null {
  const v: Var = u === 'x' ? 'y' : 'x';
  const val = (uu: number, vv: number) => equationValue(texts[i], { [u]: String(uu), [v]: String(vv) } as Record<Var, string>);
  const base = val(0, 0), one = val(1, 0);
  if (!base || !one) return null;
  const c = sub(one, base);
  if (isZero(c)) return null;
  // E(u, v) = c·u + R(v): lo si controlla su una griglia di punti (coefficiente costante, nessun prodotto u·v, nessuna potenza di u)
  for (const vv of [0, 1, -2, 3]) for (const uu of [1, -1, 2, 5]) {
    const e = val(uu, vv), r = val(0, vv);
    if (!e || !r || !isZero(sub(sub(e, r), mul(c, q(BigInt(uu)))))) return null;
  }
  const points: Q[] = [];
  for (let k = 0; k <= 5; k++) { const r = val(0, k); if (!r) return null; points.push(r); }
  const rest = interpolate(points);
  if (rest.length > 5) return null;                                           // grado al più 4
  for (const vv of [-1, -3, 6, 9]) {                                          // R(v) è davvero un polinomio (niente |v|, √v, 1/v…)
    const r = val(0, vv);
    if (!r) return null;
    let acc = zero; for (let k = rest.length - 1; k >= 0; k--) acc = add(mul(acc, q(BigInt(vv))), rest[k]);
    if (!sameQ(acc, r)) return null;
  }
  let s = 1n; for (const a of [c, ...rest]) s = lcm(s, a.d);
  const C = c.n * (s / c.d), R = rest.map(a => a.n * (s / a.d));
  const D = C < 0n ? -C : C, sign = C < 0n ? 1n : -1n;
  if (D !== 1n) return null;                                                  // solo coefficiente unitario: niente frazioni da gestire
  const num = trimPoly(R.map(r => q(sign * r)));
  const degree = Math.max(num.length - 1, 0);
  const cost = 10 * degree + (v === 'y' ? 0.5 : 0) + (isSimpleText(texts[i]) ? 0 : 0.4) + 0.01 * i;
  return { eqIndex: i, unknown: u, other: v, num, uPoly: num, cost };
}

type RealFn = (x: number, y: number) => number;
/** Espressione reale in x e y (+ − * / ^, parentesi, sqrt, abs, moltiplicazione implicita) trasformata in funzione: si analizza una volta e si valuta molte volte. Solo per controlli indipendenti. */
export function compileReal(text: string): RealFn {
  const s = text.replace(/\s+/g, '').replace(/[−–—]/g, '-').replace(/[·×⋅]/g, '*').replace(/[÷⁄∕]/g, '/');
  let pos = 0;
  const peek = () => s[pos] ?? '';
  const fail = (): never => { throw Error('Espressione non valutabile.'); };
  const atom = (): RealFn => {
    if (peek() === '(') { pos++; const f = expr(); if (peek() !== ')') fail(); pos++; return f; }
    const num = /^[0-9]+(?:\.[0-9]+)?/.exec(s.slice(pos));
    if (num) { pos += num[0].length; const n = Number(num[0]); return () => n; }
    // radice n-esima come la scrive il motore: root3(26), root5(3) — l'indice dispari accetta anche radicandi negativi
    const rootWord = /^root(\d+)\(/i.exec(s.slice(pos));
    if (rootWord) {
      const n = Number(rootWord[1]);
      if (!(n >= 2)) fail();
      pos += rootWord[0].length;
      const f = expr(); if (peek() !== ')') fail(); pos++;
      return (x, y) => { const r = f(x, y); return n % 2 === 1 ? Math.sign(r) * Math.pow(Math.abs(r), 1 / n) : Math.pow(r, 1 / n); };
    }
    const word = /^[a-z]+/i.exec(s.slice(pos));
    if (!word) return fail();
    pos += word[0].length;
    const name = word[0].toLowerCase();
    if (name === 'x') return (x) => x;
    if (name === 'y') return (_x, y) => y;
    if (name === 'sqrt' || name === 'abs') {
      if (peek() !== '(') fail();
      pos++; const f = expr(); if (peek() !== ')') fail(); pos++;
      return name === 'sqrt' ? (x, y) => Math.sqrt(f(x, y)) : (x, y) => Math.abs(f(x, y));
    }
    return fail();
  };
  const unary = (): RealFn => {
    if (peek() === '-') { pos++; const f = unary(); return (x, y) => -f(x, y); }
    if (peek() === '+') { pos++; return unary(); }
    const base = atom();
    if (peek() === '^') { pos++; const e = unary(); return (x, y) => Math.pow(base(x, y), e(x, y)); }
    return base;
  };
  const term = (): RealFn => {
    let f = unary();
    for (;;) {
      const c = peek();
      const a = f;
      if (c === '*') { pos++; const g = unary(); f = (x, y) => a(x, y) * g(x, y); }
      else if (c === '/') { pos++; const g = unary(); f = (x, y) => a(x, y) / g(x, y); }
      else if (c !== '' && /[0-9.(a-z]/i.test(c)) { const g = unary(); f = (x, y) => a(x, y) * g(x, y); }   // moltiplicazione implicita: 2x, 3(x+1)
      else return f;
    }
  };
  const expr = (): RealFn => {
    let f = term();
    while (peek() === '+' || peek() === '-') { const op = s[pos++]; const g = term(), a = f; f = op === '+' ? (x, y) => a(x, y) + g(x, y) : (x, y) => a(x, y) - g(x, y); }
    return f;
  };
  const fn = expr();
  if (pos !== s.length) fail();
  return fn;
}
/** Valore decimale di un'espressione reale in x e y. */
export const evaluateReal = (text: string, x: number, y: number): number => compileReal(text)(x, y);
const near = (a: number, b: number) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-8 * Math.max(1, Math.abs(a), Math.abs(b));

/** La coppia verifica entrambe le equazioni scritte dall'utente: calcolo esatto nei complessi, decimale nei reali (le radici annidate non sono verificabili in modo esatto). */
function pairSatisfies(texts: string[], pair: { x: string; y: string }, complex: boolean): boolean {
  if (complex) {
    const put = (t: string) => replaceVar(replaceVar(t, 'x', pair.x), 'y', pair.y);
    return texts.every(t => { const [l, r] = t.split('='); return complexAnswer(calculateComplexNumber(put(l)), calculateComplexNumber(put(r))) === 'correct'; });
  }
  const xv = evaluateReal(pair.x, 0, 0), yv = evaluateReal(pair.y, 0, 0);
  return texts.every(t => { const [l, r] = t.split('='); return near(evaluateReal(l, xv, yv), evaluateReal(r, xv, yv)); });
}
/** Controllo numerico INDIPENDENTE dal motore per i sistemi reali: la funzione residua g(v) = (altra equazione con u = u(v)) non deve avere radici reali che le coppie
 *  trovate non contengano, né essere nulla su un intero tratto (infinite soluzioni). Se qualcosa non torna si rinuncia: meglio il messaggio di prima di un risultato incompleto. */
function realResidualGuard(texts: string[], j: number, u: Var, num: Q[], vValues: number[]): void {
  const poly = num.map(a => Number(a.n) / Number(a.d));
  const uOf = (vv: number) => poly.reduceRight((acc, c) => acc * vv + c, 0);
  const [lt, rt] = texts[j].split('=');
  const L = compileReal(lt), R = compileReal(rt);
  const g = (vv: number) => { const uu = uOf(vv); return u === 'y' ? L(vv, uu) - R(vv, uu) : L(uu, vv) - R(uu, vv); };
  const matched = (r: number) => vValues.some(m => Math.abs(m - r) <= 1e-5 * Math.max(1, Math.abs(r)));
  const lo = -100, hi = 100, h = 0.01, n = Math.round((hi - lo) / h);
  const vals: number[] = new Array(n + 1);
  for (let k = 0; k <= n; k++) vals[k] = g(lo + k * h);
  let flat = 0;
  for (let k = 0; k <= n; k++) {
    const cur = vals[k];
    if (!Number.isFinite(cur)) { flat = 0; continue; }
    if (Math.abs(cur) < 1e-12) { if (++flat > 5) throw Error('L’equazione interna vale 0 su un intero tratto: infinite soluzioni.'); } else flat = 0;
    const prev = k > 0 ? vals[k - 1] : NaN, next = k < n ? vals[k + 1] : NaN;
    // cambio di segno tra due campioni consecutivi
    if (Number.isFinite(prev) && prev * cur < 0 && Math.abs(prev) > 1e-12 && Math.abs(cur) > 1e-12) {
      let a = lo + (k - 1) * h, b = lo + k * h;
      for (let it = 0; it < 80; it++) { const mid = (a + b) / 2; if (g(a) * g(mid) <= 0) b = mid; else a = mid; }
      const r = (a + b) / 2;
      if (Math.abs(g(r)) < 1e-6 && !matched(r)) throw Error(`L’equazione interna ha una radice reale (≈ ${r.toFixed(6)}) che il percorso non restituisce.`);
    }
    // minimo locale di |g| (radice doppia, il segno non cambia)
    if (Number.isFinite(prev) && Number.isFinite(next) && Math.abs(cur) < Math.abs(prev) && Math.abs(cur) <= Math.abs(next) && Math.abs(cur) < 1e-4) {
      let a = lo + (k - 1) * h, b = lo + (k + 1) * h;
      for (let it = 0; it < 100; it++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (Math.abs(g(m1)) < Math.abs(g(m2))) b = m2; else a = m1; }
      const r = (a + b) / 2;
      if (Math.abs(g(r)) < 1e-10 && !matched(r)) throw Error(`L’equazione interna ha una radice reale doppia (≈ ${r.toFixed(6)}) che il percorso non restituisce.`);
    }
  }
}
/** Nei complessi si guida soltanto il caso in cui l'equazione interna è di primo grado (una sola soluzione, verificabile in modo esatto). */
function innerIsLinearComplex(texts: string[], j: number, u: Var, v: Var, exprText: string): boolean {
  const [lt, rt] = texts[j].split('=');
  const at = (t: string, k: number) => replaceVar(replaceVar(t, u, exprText), v, String(k));
  const f = (k: number) => calculateComplexNumber(`(${at(lt, k)})-(${at(rt, k)})`);
  try {
    const f0 = f(0), f1 = f(1), f2 = f(2);
    const second = calculateComplexNumber(`(${f2})-2*(${f1})+(${f0})`), first = calculateComplexNumber(`(${f1})-(${f0})`);
    return complexAnswer(second, '0') === 'correct' && complexAnswer(first, '0') !== 'correct';
  } catch { return false; }
}
/** (x^2)=x^3 → x^2=x^3: tolgo le parentesi attorno a un blocco all'inizio di un membro. */
const tidyInner = (s: string) => s.replace(/(^|=)\(([^()=]*)\)(?=$|=|[+\-])/g, '$1$2');

type DelegatedBuild = (text: string, domain: SolutionDomain) => Exercise;
function buildDelegated(original: string, domain: SolutionDomain, build: DelegatedBuild): Exercise {
  const complex = domain === 'complex';
  const texts = original.split(';').map(t => t.trim()).filter(Boolean);
  if (texts.length !== 2 || texts.some(t => t.split('=').length !== 2)) throw Error('La sostituzione delegata riguarda due equazioni.');
  let stray = texts.join('').replace(/sqrt|abs/g, '').replace(/[xy]/g, '');
  if (complex) stray = stray.replace(/i/g, '');
  if (/[a-zA-Z]/.test(stray)) throw Error('Sono ammesse soltanto le incognite x e y.');
  const candidates = ([0, 1] as const).flatMap(i => (['y', 'x'] as const).map(u => probeCandidate(texts, i, u))).filter((c): c is Probe => !!c);
  if (!candidates.length) throw Error('Nessuna incognita si ricava con coefficiente 1 da un’equazione polinomiale.');
  candidates.sort((a, b) => a.cost - b.cost);
  const best = candidates[0], { unknown: u, other: v, eqIndex: i } = best, j = 1 - i;
  const exprText = polyText(best.num, v);
  const innerShown = tidyInner(replaceVar(texts[j], u, exprText));            // equazione nelle lettere originali
  const innerText = v === 'y' ? replaceVar(innerShown, 'y', 'x') : innerShown;   // il motore a una incognita lavora in x
  const inner = build(innerText, domain);
  if (/^Sistema/i.test(inner.family)) throw Error('Dopo la sostituzione resta ancora un sistema.');
  if (/^Tutti/i.test(inner.note ?? '')) throw Error('Dopo la sostituzione l’equazione è un’identità: infinite soluzioni.');
  let innerSteps = inner.steps.filter(s => !/verifica/i.test(s.title)).map(s => renameStep(s, tempToF)).map(s => ({ ...s, title: `Equazione in ${v} · ${s.title}` }));
  if (v === 'y') innerSteps = innerSteps.map(renamed);
  const fixText = (t: string) => (v === 'y' ? toY(tempToF(t)) : tempToF(t));
  const innerGuides: StepGuidance[] = (inner.finalGuide ?? []).map(g => ({ ...g, text: fixText(g.text), ...(g.latex ? { latex: fixText(g.latex) } : {}) }));

  const calc = complex ? calculateComplexNumber : calculateNumber;
  const pairs: BackPair[] = inner.answers.map(vValue => {
    const expr = insertValue(exprText, v, vValue), uValue = calc(expr);
    return { x: u === 'x' ? uValue : vValue, y: u === 'x' ? vValue : uValue, vValue, uValue, expr, expanded: false };
  });
  for (const p of pairs) if (!pairSatisfies(texts, p, complex)) throw Error('Una coppia trovata non verifica le equazioni di partenza.');
  // Nessuna risposta è accettabile soltanto se l'equazione interna lo dichiara (x⁴ = −16): un cubo senza radici razionali o un'identità su un intervallo, invece, restituiscono un elenco vuoto senza dirlo.
  if (!pairs.length && !/^Nessuna soluzione/i.test(inner.note ?? '')) throw Error('L’equazione interna non dichiara di non avere soluzioni: il risultato potrebbe essere incompleto.');
  if (complex) { if (!innerIsLinearComplex(texts, j, u, v, exprText)) throw Error('Nei complessi si guida solo l’equazione interna di primo grado.'); }
  else realResidualGuard(texts, j, u, best.num, pairs.map(p => evaluateReal(p.vValue, 0, 0)));

  const nth = (k: number) => (k === 0 ? 'prima' : 'seconda');
  const guides: StepGuidance[] = [
    { text: `Metodo di sostituzione: dalla ${nth(i)} equazione ricavo ${u}.`, latex: equationToLatex(`${u}=${exprText}`), inPill: true },
    { text: `Sostituisco ${u} nella ${nth(j)} equazione.`, latex: wrapLongLatex(equationToLatex(innerShown)), inPill: true },
  ];
  const keepFormula = equationToLatex(`${u}=${exprText}`);                    // l'incognita ricavata resta scritta accanto all'equazione ridotta
  const steps = [...innerSteps.map(s => ({ ...s, systemKeepLatex: keepFormula })), ...backSubstitutionSteps({ pairs, u, v, exprText, uPoly: best.uPoly, complex, innerSteps })];
  const latexOf = complex ? complexNumberLatex : numberLatex;
  const answerLatex = pairs.map(p => `\\left(${latexOf(p.x)},${latexOf(p.y)}\\right)`);
  const result: Exercise = {
    original, family: DELEGATED_SYSTEM_FAMILY, steps, answers: pairs.map(p => `${p.x};${p.y}`), answerLatex,
    ...(pairs.length
      ? { solutionLatex: `\\begin{gathered}${pairs.map(p => `(x,y)=\\left(${latexOf(p.x)},${latexOf(p.y)}\\right)`).join('\\\\')}\\end{gathered}` }
      : { note: inner.note }),
  };
  if (!steps.length) {
    // Nessun conto da svolgere perché l'equazione che resta non ha soluzioni (x⁴ = −16 nei reali): come per gli altri sistemi la spiegazione sta nel risultato.
    const explain = innerGuides;
    if (pairs.length || !explain.length) throw Error('Nessun calcolo da guidare.');
    const intro: StepGuidance[] = [
      { text: `Dalla ${nth(i)} equazione ricavo ${u}.`, latex: equationToLatex(`${u}=${exprText}`) },
      { text: `Scrivo l’equazione che resta nella sola incognita ${v}.`, latex: equationToLatex(innerShown) },
    ];
    return { ...result, finalGuide: [...intro, ...explain] };
  }
  steps[0] = { ...steps[0], guideBefore: [...guides, ...(steps[0].guideBefore || [])] };
  // le soluzioni estranee (√x = 4 − x) e le spiegazioni finali dell'equazione interna restano nel risultato: il ciclo di toNumericExercise tiene solo quelle che servono
  return innerGuides.length ? { ...result, finalGuide: innerGuides } : result;
}

/** Sistemi di due equazioni in x e y che il motore di base non guida ma si riducono per sostituzione a una equazione in una incognita.
 *  Restituisce un esercizio con soli box numerici (da passare a toNumericExercise) oppure null se non è applicabile in modo sicuro. */
export function prepareDelegatedSystem(original: string, domain: SolutionDomain, build: DelegatedBuild): Exercise | null {
  lastSubstitutionNote = '';
  try { return buildDelegated(original, domain, build); }
  catch (error) { lastSubstitutionNote = `delegata: ${(error as Error).message}`; return null; }
}
