/* Moltiplicazione per il DENOMINATORE COMUNE.
 * Dopo una sostituzione l'equazione può contenere frazioni, per esempio
 *     2x + 5·((7−3x)/2) = 1        oppure        (y+1)/2 + y/3 = 2.
 * Svolgerla così produce frazioni dentro altre frazioni (x = (−33/2)/(−11/2)), difficili per la discalculia.
 * Come sul quaderno, si moltiplicano entrambi i membri per il denominatore comune M: i denominatori si
 * semplificano e resta un'equazione a coefficienti interi.
 *
 *   2·2x + 5·(7−3x) = 2·1   →   4x + 5(7−3x) = 2
 *
 * Ogni prodotto che richiede un vero calcolo (2·2, 6:3, 6·2…) è un box numerico dello studente; i termini che
 * si limitano a «ricopiare» il numero M o a semplificare il denominatore non diventano box di sola trascrizione.
 * Il risultato è controllato in modo esatto (valori razionali in più punti): se qualcosa non torna si rinuncia
 * e resta il vecchio percorso. */
import { add, div, mul, neg, q, type Q, type Step } from './equazioni';
import { equationToLatex } from './equationNotationLatex';
import { glyphCount, wrapLongLatex, wrapMultiplied } from './latexWrap';

type Sum = { t: 'sum'; terms: { sign: 1 | -1; node: Node }[] };
type Node =
  | { t: 'num'; v: bigint }
  | { t: 'var'; name: string }
  | { t: 'pow'; base: Node; exp: number }
  | { t: 'grp'; e: Sum }
  | { t: 'prod'; f: Node[]; div: bigint[]; /** indice del fattore a cui segue ciascuna divisione: (2x−1)/3·(x+1)/2 si riscrive così, non (2x−1)(x+1)/3/2 */ divAt?: number[] }
  | Sum;

const gcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
const lcm = (a: bigint, b: bigint) => (a / gcd(a, b)) * b;

/* ---------- lettura del testo (notazione da tastiera) ---------- */
/** L'app conserva l'equazione con i simboli tipografici (·, ×, ÷, −): qui si legge la stessa cosa in notazione da tastiera. */
// «+-1» e «-+1» (doppio segno scritto di fretta) valgono «-1»: senza questa lettura (x/2+-1=0) la moltiplicazione per il denominatore non scatta e l'esercizio resta senza box
const keyboard = (text: string) => text.replace(/[·×⋅]/g, '*').replace(/[÷⁄∕]/g, '/').replace(/[−–—]/g, '-').replace(/\+\s*-|-\s*\+/g, '-');
function tokenize(src: string): string[] | null {
  const s = keyboard(src).replace(/\s+/g, '');
  const out: string[] = [];
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (/\d/.test(c)) { let j = i; while (j < s.length && /\d/.test(s[j])) j++; if (s[j] === '.' || s[j] === ',') return null; out.push(s.slice(i, j)); i = j; }
    else if (/[a-zA-Z]/.test(c) || '+-*/^()'.includes(c)) { out.push(c); i++; }
    else return null;
  }
  const withMul: string[] = [];
  for (let k = 0; k < out.length; k++) {
    const a = out[k], b = out[k + 1];
    withMul.push(a);
    if (b === undefined) continue;
    const endsOperand = /^\d+$/.test(a) || a === ')' || /^[a-zA-Z]$/.test(a);
    const startsOperand = /^[a-zA-Z]$/.test(b) || b === '(';
    if (endsOperand && startsOperand) withMul.push('*');            // 2x, 3(x+1), (x+1)(x-1)
  }
  return withMul;
}

function parseSum(tk: string[], v: string): Sum | null {
  let pos = 0;
  const peek = () => tk[pos], next = () => tk[pos++];
  const isInt = (s: string | undefined): s is string => !!s && /^\d+$/.test(s);
  function expr(): Sum | null {
    const terms: Sum['terms'] = [];
    let sign: 1 | -1 = 1;
    if (peek() === '+' || peek() === '-') sign = next() === '-' ? -1 : 1;
    for (;;) {
      const t = term(); if (!t) return null;
      terms.push({ sign: (sign * t.neg) as 1 | -1, node: t.node });
      if (peek() === '+' || peek() === '-') { sign = next() === '-' ? -1 : 1; continue; }
      return { t: 'sum', terms };
    }
  }
  function term(): { neg: 1 | -1; node: Node } | null {
    const f: Node[] = [], dv: bigint[] = [], dvAt: number[] = []; let ng: 1 | -1 = 1;
    const first = factor(); if (!first) return null; f.push(first);
    for (;;) {
      const p = peek();
      if (p === '*') {
        next();
        if (peek() === '-') { next(); ng = (-ng) as 1 | -1; } else if (peek() === '+') next();
        const x = factor(); if (!x) return null; f.push(x);
      } else if (p === '/') {
        next();
        const paren = peek() === '('; if (paren) next();
        const n = next(); if (!isInt(n) || BigInt(n) === 0n) return null;
        if (paren && next() !== ')') return null;
        dv.push(BigInt(n)); dvAt.push(f.length - 1);
      } else break;
    }
    return { neg: ng, node: f.length === 1 && !dv.length ? f[0] : { t: 'prod', f, div: dv, divAt: dvAt } };
  }
  function factor(): Node | null {
    const p = next();
    let base: Node;
    if (isInt(p)) base = { t: 'num', v: BigInt(p) };
    else if (p === v) base = { t: 'var', name: v };
    else if (p === '(') { const e = expr(); if (!e || next() !== ')') return null; base = { t: 'grp', e }; }
    else return null;
    if (peek() === '^') {
      next();
      const paren = peek() === '('; if (paren) next();
      const n = next(); if (!isInt(n)) return null;
      if (paren && next() !== ')') return null;
      const k = Number(n); if (k < 1 || k > 6) return null;
      base = { t: 'pow', base, exp: k };
    }
    return base;
  }
  const e = expr();
  return e && pos === tk.length ? e : null;
}

/* ---------- valore esatto (controllo) ---------- */
function ev(n: Node, x: Q): Q {
  switch (n.t) {
    case 'num': return q(n.v);
    case 'var': return x;
    case 'pow': { let r = q(1); const b = ev(n.base, x); for (let i = 0; i < n.exp; i++) r = mul(r, b); return r; }
    case 'grp': return evSum(n.e, x);
    case 'sum': return evSum(n, x);
    case 'prod': { let r = q(1); for (const f of n.f) r = mul(r, ev(f, x)); for (const d of n.div) r = div(r, q(d)); return r; }
  }
}
const evSum = (s: Sum, x: Q): Q => s.terms.reduce((acc, t) => add(acc, t.sign < 0 ? neg(ev(t.node, x)) : ev(t.node, x)), q(0));
const sameQ = (a: Q, b: Q) => a.n === b.n && a.d === b.d;

/* ---------- eliminazione dei denominatori ---------- */
/** k·c, fondendo k con un eventuale primo fattore numerico. */
function scale(c: Node, k: bigint): Node {
  if (k === 1n) return c;
  if (c.t === 'num') return { t: 'num', v: c.v * k };
  if (c.t === 'prod') { const [h, ...tl] = c.f; return h.t === 'num' ? { t: 'prod', f: [{ t: 'num', v: h.v * k }, ...tl], div: [] } : { t: 'prod', f: [{ t: 'num', v: k }, ...c.f], div: [] }; }
  return { t: 'prod', f: [{ t: 'num', v: k }, c], div: [] };
}
/** Parentesi superflue: (x), ((7−3x)), (x²) non servono. */
function mkGrp(s: Sum): Node {
  if (s.terms.length === 1 && s.terms[0].sign === 1) { const n = s.terms[0].node; if (n.t === 'grp' || n.t === 'num' || n.t === 'var' || n.t === 'pow') return n; }
  return { t: 'grp', e: s };
}
type Cleared = { c: Node; d: bigint };      // nodo originale = c / d, con c senza divisioni
function clrSum(s: Sum): { c: Sum; d: bigint } {
  const parts = s.terms.map(t => ({ sign: t.sign, ...clrNode(t.node) }));
  let d = 1n; for (const p of parts) d = lcm(d, p.d);
  return { c: { t: 'sum', terms: parts.map(p => ({ sign: p.sign, node: scale(p.c, d / p.d) })) }, d };
}
function clrNode(n: Node): Cleared {
  switch (n.t) {
    case 'num': case 'var': return { c: n, d: 1n };
    case 'pow': { const b = clrNode(n.base); return { c: { t: 'pow', base: b.c, exp: n.exp }, d: b.d ** BigInt(n.exp) }; }
    case 'grp': { const s = clrSum(n.e); return { c: mkGrp(s.c), d: s.d }; }
    case 'sum': { const s = clrSum(n); return { c: s.c, d: s.d }; }
    case 'prod': {
      let d = 1n; const f: Node[] = [];
      for (const x of n.f) { const r = clrNode(x); f.push(r.c); d *= r.d; }
      for (const k of n.div) d *= k;
      return { c: f.length === 1 ? f[0] : { t: 'prod', f, div: [] }, d };
    }
  }
}

/* ---------- scrittura ---------- */
function pr(n: Node): string {
  switch (n.t) {
    case 'num': return n.v.toString();
    case 'var': return n.name;
    case 'pow': return `${prBase(n.base)}^${n.exp}`;
    case 'grp': return `(${prSum(n.e)})`;
    case 'prod': return n.f.map(pr).join('*');
    case 'sum': return prSum(n);
  }
}
const prBase = (b: Node) => (b.t === 'num' || b.t === 'var' || b.t === 'grp' ? pr(b) : `(${pr(b)})`);
const prSum = (s: Sum) => s.terms.map((t, i) => `${t.sign < 0 ? '-' : i ? '+' : ''}${pr(t.node)}`).join('');

/** Come pr(), ma conserva le divisioni: serve alla riga «entrambi i membri moltiplicati per M». */
function prO(n: Node): string {
  switch (n.t) {
    case 'num': return n.v.toString();
    case 'var': return n.name;
    case 'pow': return `${n.base.t === 'num' || n.base.t === 'var' || n.base.t === 'grp' ? prO(n.base) : `(${prO(n.base)})`}^${n.exp}`;
    case 'grp': return `(${prSumO(n.e)})`;
    case 'prod': {
      // ogni divisione resta subito dopo il suo fattore: (2*x-1)/3*(x+1)/2, non (2*x-1)*(x+1)/3/2 (che si leggerebbe come una frazione dentro un'altra)
      const at = n.divAt;
      if (at && at.length === n.div.length) return n.f.map((x, i) => prO(x) + n.div.filter((_, k) => at[k] === i).map(d => `/${d}`).join('')).join('*');
      return n.f.map(prO).join('*') + n.div.map(d => `/${d}`).join('');
    }
    case 'sum': return prSumO(n);
  }
}
const prSumO = (s: Sum) => s.terms.map((t, i) => `${t.sign < 0 ? '-' : i ? '+' : ''}${prO(t.node)}`).join('');

type TermInfo = {
  side: 'L' | 'R'; sign: 1 | -1; a: bigint; rest: Node[]; d: bigint; m: bigint; coef: bigint;
  boxed: boolean; op?: string; order: number;
};
function termText(t: TermInfo, done: number): string {
  const pending = t.boxed && t.order >= done;
  const coefTxt = pending ? `(${t.op})` : String(t.coef);
  const rest = t.rest.map(pr);
  if (!rest.length) return coefTxt;
  if (!pending && t.coef === 1n) return rest.join('*');
  return [coefTxt, ...rest].join('*');
}
function stateText(infos: TermInfo[], done: number): string {
  const side = (s: 'L' | 'R') => infos.filter(t => t.side === s).map((t, i) => `${t.sign < 0 ? '-' : i ? '+' : ''}${termText(t, done)}`).join('') || '0';
  return `${side('L')}=${side('R')}`;
}

export type ClearingPlan = {
  /** Denominatore comune per cui si moltiplicano entrambi i membri. */
  M: bigint;
  /** Equazione senza denominatori, in notazione da tastiera. */
  clearedText: string;
  /** Guide mostrate prima del primo box (e nella pillola/PDF): «entrambi i membri per M», poi il denominatore semplificato. */
  guides: { text: string; latex: string }[];
  /** Box numerici dello studente (può non essercene nessuno). */
  steps: Step[];
};

/** Prepara la moltiplicazione per il denominatore comune di un'equazione in una sola incognita `v`. Null se non servono frazioni o se non è possibile farlo in modo sicuro. */
/** Divide una formula LaTeX nei due membri, sul primo «=» che non sta dentro graffe. */
function splitLatexEquation(latex: string): [string, string] | null {
  let depth = 0;
  for (let i = 0; i < latex.length; i++) {
    if (latex[i] === '{') depth++;
    else if (latex[i] === '}') depth--;
    else if (latex[i] === '=' && depth === 0) return [latex.slice(0, i).trim(), latex.slice(i + 1).trim()];
  }
  return null;
}

/** `shownLatex`: se l'equazione di partenza è già mostrata in LaTeX (la pillola), la riga della guida la riusa tale e quale. */
export function planClearing(shownText: string, v: string, titlePrefix: string, shownLatex?: string, options: { forceKnownTermBox?: boolean } = {}): ClearingPlan | null {
  shownText = keyboard(shownText);
  if (!shownText.includes('/')) return null;
  const sides = shownText.split('=');
  if (sides.length !== 2) return null;
  const parsed = sides.map(s => { const tk = tokenize(s); return tk ? parseSum(tk, v) : null; });
  if (!parsed[0] || !parsed[1]) return null;
  const [L, R] = parsed as [Sum, Sum];

  // un «0» scritto (di solito il secondo membro) non è un termine da moltiplicare: il lato resta vuoto e si riscrive 0
  const notZero = (t: Sum['terms'][number]) => !(t.node.t === 'num' && t.node.v === 0n);
  const raw = [
    ...L.terms.filter(notZero).map(t => ({ side: 'L' as const, sign: t.sign, ...clrNode(t.node) })),
    ...R.terms.filter(notZero).map(t => ({ side: 'R' as const, sign: t.sign, ...clrNode(t.node) })),
  ];
  let M = 1n; for (const r of raw) M = lcm(M, r.d);
  if (M === 1n || M > 10000n) return null;

  let order = 0;
  const infos: TermInfo[] = raw.map(r => {
    let a = 1n, rest: Node[];
    if (r.c.t === 'num') { a = r.c.v; rest = []; }
    else if (r.c.t === 'prod') { const [h, ...tl] = r.c.f; if (h.t === 'num') { a = h.v; rest = tl; } else rest = r.c.f; }
    else rest = [r.c];
    const m = M / r.d, coef = m * a;
    // box solo se il conto è vero: m ≠ 1 e il numero non si limita a ricopiare M
    const boxed = m !== 1n && (a !== 1n || r.d !== 1n);
    const op = !boxed ? undefined : r.d === 1n ? `${M}*${a}` : a === 1n ? `${M}/${r.d}` : `(${M}/${r.d})*${a}`;
    return { side: r.side, sign: r.sign, a, rest, d: r.d, m, coef, boxed, op, order: boxed ? order++ : -1 };
  });
  if (infos.some(t => t.a === 0n) || order > 8) return null;

  // Box del secondo membro, SOLO se lo chiede il chiamante perché in tutto l'esercizio non resterebbe alcun conto (x/7 = −1, x/2 = 0, x/6 = 1):
  // si moltiplica per M il secondo membro CON il suo segno, 7·(−1) = −7, 2·0 = 0, 6·1 = 6. Il segno entra nel conto (non resta fuori dal numero):
  // lo studente applica davvero la regola dei segni. Scelta dell'utente del 17/12/2026. Se c'è già un conto vero non si aggiunge nulla.
  if (options.forceKnownTermBox) {
    if (order !== 0) return null;
    const right = infos.filter(t => t.side === 'R');
    if (!right.length) {
      infos.push({ side: 'R', sign: 1, a: 0n, rest: [], d: 1n, m: M, coef: 0n, boxed: true, op: `${M}*0`, order: order++ });
    } else if (right.length === 1 && !right[0].rest.length && right[0].d === 1n && right[0].a === 1n) {
      const t = right[0];
      t.a = t.sign < 0 ? -1n : 1n;
      t.sign = 1;
      t.coef = t.m * t.a;
      t.boxed = true;
      t.op = t.a < 0n ? `${M}*(${t.a})` : `${M}*${t.a}`;
      t.order = order++;
    } else return null;
  }

  const clearedText = stateText(infos, order);
  if (clearedText.includes('/')) return null;

  // controllo esatto: M·(primo membro − secondo membro) deve coincidere con la nuova equazione, in più punti
  const ctk = clearedText.split('=').map(s => { const tk = tokenize(s); return tk ? parseSum(tk, v) : null; });
  if (!ctk[0] || !ctk[1]) return null;
  for (const x of [q(2), q(-3), q(5), q(1, 2), q(-7, 3)]) {
    const before = mul(q(M), add(evSum(L, x), neg(evSum(R, x))));
    const after = add(evSum(ctk[0], x), neg(evSum(ctk[1], x)));
    if (!sameQ(before, after)) return null;
  }

  const dens = [...new Set(raw.map(r => r.d).filter(d => d > 1n))].sort((a, b) => (a < b ? -1 : 1));
  // riga «moltiplico entrambi i membri per M», come si scrive sul quaderno: M·[primo membro] = M·[secondo membro].
  // Le parentesi esterne sono QUADRE (le tonde restano dentro): coppie di forma diversa si seguono meglio con la discalculia.
  const shown = shownLatex ? splitLatexEquation(shownLatex) : null;
  // Su telefono la riga lunga va a capo ai segni + − = fuori dalle parentesi (le quadre si aprono nella prima riga e si chiudono nell'ultima).
  const needsBracket = (side: Sum) => side.terms.length > 1 || /[+\-*/()^]/.test(prSumO(side));
  const lineALatex = shown
    ? wrapMultiplied(String(M), shown[0], shown[1], true, shown[1] !== '0')
    : wrapMultiplied(String(M), equationToLatex(prSumO(L)), equationToLatex(prSumO(R)), needsBracket(L), needsBracket(R));
  const guideA = {
    text: dens.length > 1 ? `Moltiplico entrambi i membri per ${M}, il m.c.m. tra ${dens.join(' e ')}.` : `Moltiplico entrambi i membri per ${M}.`,
    latex: lineALatex,
  };

  const steps: Step[] = [];
  let k = 0;
  for (const t of infos) {
    if (!t.boxed) continue;
    const label = !t.rest.length ? (t.a === 0n ? 'secondo membro' : 'termine noto')
      : t.rest.length === 1 && t.rest[0].t === 'var' ? `coefficiente di ${v}`
      : t.rest.length === 1 && t.rest[0].t === 'pow' && t.rest[0].base.t === 'var' ? `coefficiente di ${v}^${t.rest[0].exp}`
      : 'termine tra parentesi';
    const aShown = t.a < 0n ? `−${-t.a}` : `${t.a}`, aInProduct = t.a < 0n ? `(−${-t.a})` : `${t.a}`;
    const prompt = t.d === 1n
      ? (!t.rest.length
        ? (t.a === 0n ? `Moltiplico per ${M} anche il secondo membro, che è 0: calcolo ${M} · 0.` : `Moltiplico il termine noto ${aShown} per ${M}: calcolo ${M} · ${aInProduct}.`)
        : `Moltiplico per ${M} il coefficiente ${t.a}: calcolo ${M} · ${t.a}.`)
      : t.a === 1n
        ? `Il termine ha denominatore ${t.d}: divido ${M} per ${t.d} per trovare il numero per cui moltiplico.`
        : `Il termine ha denominatore ${t.d}: calcolo (${M} : ${t.d}) · ${t.a} per trovare il nuovo coefficiente.`;
    const opLatex = equationToLatex(t.op!);
    const beforeLatex = equationToLatex(stateText(infos, k)), afterLatex = equationToLatex(stateText(infos, k + 1));
    const needle = `(${opLatex})`, at = beforeLatex.indexOf(needle);
    if (at < 0) return null;                                                  // scrittura inattesa: meglio il vecchio percorso
    const template = `${beforeLatex.slice(0, at)}(@@CALCOLO@@)${beforeLatex.slice(at + needle.length)}`;
    steps.push({
      title: `${titlePrefix} · Moltiplico per ${M} · ${label}${order > 1 ? ` · ${k + 1} di ${order}` : ''}`,
      prompt, kind: 'number', expected: String(t.coef), noSegment: true,
      operationLatex: opLatex,
      // la riga va a capo solo se, con il calcolo vero al posto del segnaposto, non entra nel box
      equationCalculationTemplateLatex: wrapLongLatex(template, undefined, glyphCount(opLatex)),
      equationProgressLatex: wrapLongLatex(afterLatex),
      progressLatex: wrapLongLatex(afterLatex),
    } as Step);
    k++;
  }
  const guideB = order
    ? { text: `Il denominatore si semplifica: i prodotti da calcolare sono tra parentesi.`, latex: wrapLongLatex(equationToLatex(stateText(infos, 0))) }
    : { text: `Il denominatore si semplifica.`, latex: wrapLongLatex(equationToLatex(clearedText)) };
  return { M, clearedText, guides: [guideA, guideB], steps };
}
