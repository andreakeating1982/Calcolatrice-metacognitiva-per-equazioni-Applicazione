/* Sistemi lineari 3×3 risolti con il metodo di SOSTITUZIONE, come sul quaderno:
 *  1) ricavo un'incognita da un'equazione; si preferisce un coefficiente ±1 (così non nascono frazioni):  x = 6 − y − z
 *     (con coefficiente D diverso da ±1:  x = (6 − y − z)/D  e le altre equazioni si moltiplicano per D)
 *  2) la sostituisco nelle altre due equazioni: ogni nuovo coefficiente è UN box di calcolo (a·n + D·b), uno alla volta;
 *     restano due equazioni in due incognite con coefficienti interi
 *  3) il sistema 2×2 si risolve con lo stesso percorso di sostituzione già usato per i sistemi in x e y
 *  4) con i due valori trovati si calcola la terza incognita.
 * Nessuna verifica finale. Il risultato è confrontato con la vecchia eliminazione (algoritmo indipendente): se qualcosa non
 * coincide, o se il sistema non ha una soluzione sola, o se ogni scelta lascia frazioni dentro frazioni, si restituisce null e
 * resta il percorso precedente. */
import { buildEquation, calculateNumber, numericAnswer, extendedSystemCertificate, add, mul, div, neg, q, qLatex, type Exercise, type Q, type Step, type StepGuidance } from './equazioni';
import { equationToLatex } from './equationNotationLatex';
import { segmentNumericStep } from './numericTrace';
import { glyphCount, isMultiTerm, wrapLongLatex, wrapMultiplied } from './latexWrap';
import { prepareNumericLinearSystem } from './numericLinearSystems';
import { insertValue, prepareSubstitutionSystem, replaceVar } from './numericSubstitution';

type Adapter = (exercise: Exercise) => Exercise;
const NAMES = ['x', 'y', 'z'] as const;
const ORDINAL = ['prima', 'seconda', 'terza'];

/** Ultimo motivo per cui si è rinunciato alla sostituzione 3×3 (utile ai collaudi). */
export let lastThreeSubstitutionNote = '';

function rational(text: string): Q {
  const m = /^([+-]?\d+)(?:\/(\d+))?$/.exec(calculateNumber(text));
  if (!m) throw Error('Coefficiente non razionale.');
  return q(BigInt(m[1]), BigInt(m[2] || '1'));
}
const isPlainNumber = (expr: string) => /^-?\d+$/.test(expr);
const parenNeg = (n: bigint) => (n < 0n ? `(${n})` : String(n));

/** Matrice 3×4 di interi [a, b, c | termine noto], oppure null. */
function readIntegerSystem(source: Exercise): bigint[][] | null {
  const c = extendedSystemCertificate(source.original);
  if (c.parameters.length || c.restrictions.length || c.degrees.some(d => d > 1)) return null;
  if (c.variables.join(',') !== 'x,y,z' || c.coefficients.length !== 3) return null;
  const rows: bigint[][] = [];
  for (const row of c.coefficients) {
    const vals = [...row.linear.map(rational), neg(rational(row.constant))];
    if (vals.some(v => v.d !== 1n)) return null;
    rows.push(vals.map(v => v.n));
  }
  return rows;
}

/** Testo da tastiera di c0 + Σ coefficiente·incognita:  6-y-z,  -y+2*z,  y-z. */
function linText(c0: bigint, terms: [bigint, string][]): string {
  let out = c0 !== 0n ? String(c0) : '';
  for (const [c, name] of terms) {
    if (c === 0n) continue;
    const mag = c < 0n ? -c : c;
    out += `${c < 0n ? '-' : out ? '+' : ''}${mag === 1n ? '' : `${mag}*`}${name}`;
  }
  return out || '0';
}
const rowText = (row: bigint[]) => `${linText(0n, [[row[0], 'x'], [row[1], 'y'], [row[2], 'z']])}=${row[3]}`;

/** Scelte possibili dell'incognita da ricavare, dalla più semplice: coefficiente ±1, presente in meno equazioni, equazione corta, numeri piccoli. */
function listPivots(M: bigint[][]): { r: number; u: number }[] {
  const found: { r: number; u: number; cost: number }[] = [];
  for (let r = 0; r < 3; r++) for (let u = 0; u < 3; u++) {
    const c = M[r][u];
    if (c === 0n) continue;
    const others = [0, 1, 2].filter(j => j !== r);
    const containing = others.filter(j => M[j][u] !== 0n).length;
    const terms = [0, 1, 2].filter(k => k !== u && M[r][k] !== 0n).length;
    const size = others.reduce((sum, j) => sum + [0, 1, 2].reduce((t, k) => t + Number(M[j][k] < 0n ? -M[j][k] : M[j][k]), 0), 0);
    const big = c === 1n || c === -1n ? 0 : 6 + 0.5 * Number(c < 0n ? -c : c);
    found.push({ r, u, cost: big + 4 * containing + 0.4 * terms + (c === -1n ? 0.3 : 0) + 0.01 * size + 0.01 * r + 0.001 * u });
  }
  return found.sort((a, b) => a.cost - b.cost).map(({ r, u }) => ({ r, u }));
}

/** Prodotto di fattori scritto da tastiera, senza i fattori 1 e con le parentesi sui negativi:  2*(-1),  3,  -1. */
function productText(factors: bigint[]): string {
  const fs = factors.filter(f => f !== 1n);
  return fs.length === 0 ? '1' : fs.length === 1 ? String(fs[0]) : fs.map(parenNeg).join('*');
}
/** Nuovo coefficiente:  a·n + D·b  (a = coefficiente di u nell'altra equazione, n = coefficiente nella formula di u, b = coefficiente già presente, D = denominatore). */
function coefExpr(a: bigint, n: bigint, b: bigint, D: bigint): { expr: string; value: bigint } {
  const first = a !== 0n && n !== 0n, second = b !== 0n;
  const parts: string[] = [];
  if (first) parts.push(productText([a, n]));
  if (second) parts.push(productText([D, b]));
  let expr = parts[0] ?? '0';
  for (const part of parts.slice(1)) expr += part.startsWith('-') ? part : `+${part}`;
  return { expr, value: (first ? a * n : 0n) + (second ? D * b : 0n) };
}
/** Nuovo termine noto:  D·e − a·n0. */
function rhsExpr(e: bigint, a: bigint, n0: bigint, D: bigint): { expr: string; value: bigint } {
  const left = e !== 0n, right = a !== 0n && n0 !== 0n;
  let expr = left ? productText([D, e]) : '0';
  if (right) { const t = productText([a, n0]); expr += `-${t.startsWith('-') ? `(${t})` : t}`; }
  return { expr, value: (left ? D * e : 0n) - (right ? a * n0 : 0n) };
}

type Component = { name: string; label: string; expr: string; value: bigint; boxed: boolean; order: number };

/** Equazione 'c1·v + c2·w = rhs' con i valori già calcolati e le operazioni ancora da svolgere tra parentesi. */
function stageLatex(comps: Component[], done: number, marker?: number): string {
  const terms: string[] = [];
  for (const c of comps.slice(0, 2)) {
    if (c.boxed && c.order >= done) {
      terms.push(`${terms.length ? '+' : ''}\\left(${c.order === marker ? '@@CALCOLO@@' : equationToLatex(c.expr)}\\right)${c.name}`);
      continue;
    }
    if (c.value === 0n) continue;
    const mag = c.value < 0n ? -c.value : c.value;
    terms.push(`${c.value < 0n ? '-' : terms.length ? '+' : ''}${mag === 1n ? '' : String(mag)}${c.name}`);
  }
  const rhs = comps[2];
  const right = rhs.boxed && rhs.order >= done ? `\\left(${rhs.order === marker ? '@@CALCOLO@@' : equationToLatex(rhs.expr)}\\right)` : String(rhs.value);
  // su telefono la riga lunga va a capo ai segni, mai dentro un calcolo; il segnaposto pesa quanto il calcolo che lo sostituirà
  const marked = comps.find(c => c.boxed && c.order === marker);
  return wrapLongLatex(`${terms.join('') || '0'}=${right}`, undefined, marked ? glyphCount(equationToLatex(marked.expr)) : undefined);
}

/** Rinomina le incognite x,y del sistema 2×2 con quelle vere (in un solo passaggio, senza toccare parole e comandi LaTeX). */
function renameText(text: string, map: Record<string, string>): string {
  return text.replace(/(?<![A-Za-z\\])([xy])(?![A-Za-z])/g, (_m, ch: string) => map[ch]);
}
function renameStep(step: Step, map: Record<string, string>): Step {
  const out: Step = { ...step };
  const fields = ['title', 'prompt', 'formula', 'operationLatex', 'solvedLeftLatex', 'progressLatex', 'equationProgressLatex', 'equationCalculationTemplateLatex',
    'calculationTemplateLatex', 'pillDetailLatex', 'calculationProgressLatex', 'fractionProgressTemplateLatex', 'note', 'systemKeepLatex'] as const;
  for (const f of fields) if (typeof out[f] === 'string') (out as Record<string, unknown>)[f] = renameText(out[f] as string, map);
  if (out.kind === 'polynomial' || out.kind === 'monomial') out.expected = renameText(out.expected, map);
  if (out.guideBefore) out.guideBefore = out.guideBefore.map(g => ({ ...g, text: renameText(g.text, map), ...(g.latex ? { latex: renameText(g.latex, map) } : {}) }));
  return out;
}

export function prepareThreeSubstitution(source: Exercise, adapt: Adapter): Exercise | null {
  lastThreeSubstitutionNote = '';
  if (!/^Sistema lineare con 3 incognit/i.test(source.family)) return null;
  try { return build(source, adapt); }
  catch (error) { lastThreeSubstitutionNote = (error as Error).message; return null; }
}

function build(source: Exercise, adapt: Adapter): Exercise {
  const M = readIntegerSystem(source);
  if (!M) throw Error('Servono tre equazioni lineari a coefficienti interi nelle incognite x, y, z.');
  const pivots = listPivots(M);
  if (!pivots.length) throw Error('Nessuna incognita ha coefficiente ±1: resta il metodo di eliminazione.');
  // riferimento indipendente: la vecchia eliminazione deve dare la stessa terna
  const reference = prepareNumericLinearSystem(source);
  if (reference.answers.length !== 1) throw Error('Il sistema non ha una sola soluzione.');
  const refValues = reference.answers[0].split(';');
  // si provano tutte le scelte e si tiene il percorso più corto (a parità, la più semplice)
  let best: { exercise: Exercise; boxes: number } | null = null;
  const failures = new Set<string>();
  for (const pivot of pivots) {
    try {
      const exercise = buildWithPivot(source, adapt, M, pivot, refValues);
      const boxes = exercise.steps.reduce((n, s) => n + (s.noSegment ? 1 : segmentNumericStep(s).length), 0);
      if (!best || boxes < best.boxes) best = { exercise, boxes };
    } catch (error) { failures.add((error as Error).message); }
  }
  if (!best) throw Error([...failures].join(' | ') || 'La sostituzione non è applicabile.');
  return best.exercise;
}

function buildWithPivot(source: Exercise, adapt: Adapter, M: bigint[][], pivot: { r: number; u: number }, refValues: string[]): Exercise {
  const { r, u } = pivot, uName = NAMES[u];
  const rest = [0, 1, 2].filter(k => k !== u), vName = NAMES[rest[0]], wName = NAMES[rest[1]];
  const c = M[r][u], sgn = c < 0n ? -1n : 1n, D = c < 0n ? -c : c;      // u = (n0 + nv·v + nw·w) / D
  const n0 = sgn * M[r][3], nv = -sgn * M[r][rest[0]], nw = -sgn * M[r][rest[1]];
  const numerator = linText(n0, [[nv, vName], [nw, wName]]);
  const exprText = D === 1n ? numerator : /^-?[^+\-]*$/.test(numerator) ? `${numerator}/${D}` : `(${numerator})/${D}`;

  // ---- guide iniziali e riduzione delle altre due equazioni ----
  const guides: StepGuidance[] = [];
  const typed = source.original.split(';').map(t => t.trim()).filter(Boolean);
  const reducedRows = M.map(rowText);
  const alreadyOrdered = typed.every((t, i) => t.replace(/\s+/g, '').replace(/\*/g, '') === reducedRows[i].replace(/\*/g, ''));
  if (!alreadyOrdered) guides.push({ text: 'Scrivo le equazioni in forma ordinata.', latex: `\\begin{cases}${reducedRows.map(equationToLatex).join('\\\\')}\\end{cases}`, inPill: true });
  guides.push({ text: `Metodo di sostituzione: dalla ${ORDINAL[r]} equazione ricavo ${uName}.`, latex: equationToLatex(`${uName}=${exprText}`), inPill: true });

  const steps: Step[] = [];
  const reduced: { a: bigint; b: bigint; rhs: bigint }[] = [];
  let pending = [...guides], serial = 0;
  // La pillola bianca riporta sempre TUTTE le equazioni: l'incognita ricavata e le altre equazioni (già ridotte oppure ancora da ridurre).
  const isoRow = equationToLatex(`${uName}=${exprText}`);
  const doneRows: Record<number, string> = {};
  for (const j of [0, 1, 2].filter(k => k !== r)) {
    const a = M[j][u], b = M[j][rest[0]], d = M[j][rest[1]], e = M[j][3];
    if (a === 0n) { reduced.push({ a: b, b: d, rhs: e }); doneRows[j] = equationToLatex(reducedRows[j]); continue; }       // l'equazione non contiene u: resta com'è
    const keepRows = [isoRow, ...[0, 1, 2].filter(k => k !== r && k !== j).map(k => doneRows[k] ?? equationToLatex(reducedRows[k]))].join('\\\\');
    serial++;
    const cv = coefExpr(a, nv, b, D), cw = coefExpr(a, nw, d, D), cr = rhsExpr(e, a, n0, D);
    let order = 0;
    const comps: Component[] = [
      { name: vName, label: `coefficiente di ${vName}`, ...cv, boxed: !isPlainNumber(cv.expr), order: -1 },
      { name: wName, label: `coefficiente di ${wName}`, ...cw, boxed: !isPlainNumber(cw.expr), order: -1 },
      { name: '', label: 'termine noto', ...cr, boxed: !isPlainNumber(cr.expr), order: -1 },
    ];
    for (const comp of comps) {
      if (comp.boxed) comp.order = order++;
      if (calculateNumber(comp.expr) !== String(comp.value)) throw Error('Calcolo del nuovo coefficiente non coerente.');
    }
    const substituted = replaceVar(reducedRows[j], uName, exprText);
    pending.push({ text: `Sostituisco ${uName} nella ${ORDINAL[j]} equazione.`, latex: wrapLongLatex(equationToLatex(substituted)), inPill: true });
    if (D !== 1n) {                                                  // x = (…)/D: si moltiplicano i due membri per D, così scompare il denominatore
      const [left, right] = substituted.split('=');
      pending.push({ text: `Moltiplico entrambi i membri per ${D}.`, latex: wrapMultiplied(String(D), equationToLatex(left), equationToLatex(right), isMultiTerm(equationToLatex(left)), isMultiTerm(equationToLatex(right))), inPill: true });
    }
    if (order) pending.push({ text: 'Calcolo i nuovi coefficienti: le operazioni da svolgere sono tra parentesi.', latex: stageLatex(comps, 0), inPill: true });
    for (const comp of comps) {
      if (!comp.boxed) continue;
      const opLatex = equationToLatex(comp.expr), before = stageLatex(comps, comp.order, comp.order);
      if (!before.includes('@@CALCOLO@@')) throw Error('Scrittura della sagoma inattesa.');
      const after = stageLatex(comps, comp.order + 1);
      steps.push({
        title: `Nuova equazione ${serial} · ${comp.label}${order > 1 ? ` · ${comp.order + 1} di ${order}` : ''}`,
        prompt: comp.name
          ? `Nella nuova equazione calcolo il coefficiente di ${comp.name}: svolgo le operazioni indicate.`
          : 'Nella nuova equazione calcolo il termine noto, a destra dell’uguale: svolgo le operazioni indicate.',
        kind: 'number', expected: String(comp.value), noSegment: true,
        operationLatex: opLatex, solvedLeftLatex: opLatex,
        equationCalculationTemplateLatex: before, equationProgressLatex: after, progressLatex: after, systemKeepLatex: keepRows,
        ...(pending.length ? { guideBefore: pending.splice(0) } : {}),
      } as Step);
    }
    reduced.push({ a: cv.value, b: cw.value, rhs: cr.value });
    doneRows[j] = equationToLatex(`${linText(0n, [[cv.value, vName], [cw.value, wName]])}=${cr.value}`);
    if (cv.value === 0n && cw.value === 0n) throw Error('Una equazione si annulla: il sistema non ha una soluzione sola.');
  }

  // ---- sistema 2×2 → motore della sostituzione (incognite x,y rinominate in v,w) ----
  const eqText2 = (e: { a: bigint; b: bigint; rhs: bigint }) => `${linText(0n, [[e.a, 'x'], [e.b, 'y']])}=${e.rhs}`;
  const system2 = `${eqText2(reduced[0])}; ${eqText2(reduced[1])}`;
  const base2 = buildEquation(system2, 'real');
  const numeric2 = prepareSubstitutionSystem(base2, adapt);
  if (!numeric2 || numeric2.note || base2.answers.length !== 1) throw Error('Il sistema ridotto non si risolve con la sostituzione.');
  const [vStar, wStar] = base2.answers[0].split(';');
  const map: Record<string, string> = { x: vName, y: wName };
  const inner = numeric2.steps.map(s => renameStep(s, map)).map(s => (s.systemKeepLatex ? { ...s, systemKeepLatex: `${isoRow}\\\\${s.systemKeepLatex}` } : s));
  const systemLatex = `\\begin{cases}${reduced.map(e => equationToLatex(renameText(eqText2(e), map))).join('\\\\')}\\end{cases}`;
  pending.push({ text: `Ora ho due equazioni nelle incognite ${vName} e ${wName}.`, latex: systemLatex, inPill: true });
  if (!inner.length) throw Error('Nessun calcolo nel sistema ridotto.');
  inner[0] = { ...inner[0], guideBefore: [...pending.splice(0), ...(inner[0].guideBefore || [])] };

  // ---- terza incognita ----
  const vQ = rational(vStar), wQ = rational(wStar);
  const uQ = div(add(add(q(n0), mul(q(nv), vQ)), mul(q(nw), wQ)), q(D));      // u = (n0 + nv·v + nw·w) / D
  const opText = insertValue(insertValue(exprText, vName, vStar), wName, wStar);
  const uText = calculateNumber(opText);
  const values: Q[] = [q(0), q(0), q(0)];
  values[rest[0]] = vQ; values[rest[1]] = wQ; values[u] = uQ;
  const qText = (v: Q) => (v.d === 1n ? String(v.n) : `${v.n}/${v.d}`);
  for (let i = 0; i < 3; i++) {
    if (numericAnswer(qText(values[i]), refValues[i]) !== 'correct') throw Error('La terna trovata non coincide con quella dell’eliminazione.');
  }
  const uExpected = qText(values[u]);
  if (numericAnswer(uText, uExpected) !== 'correct') throw Error('Calcolo della terza incognita non coerente.');

  const back: Step[] = [];
  const bare = exprText === vName || exprText === wName;                         // u = v: valore già noto, sarebbe pura trascrizione
  if (!bare) {
    const op = equationToLatex(opText);
    const val = equationToLatex(uExpected);
    const compact = (t: string) => t.replace(/\s+/g, '');
    const same = compact(op) === compact(val);
    const draft: Step = {
      title: `Calcolo di ${uName}`,
      prompt: `Sostituisco i valori di ${vName} e ${wName} appena trovati nella formula di ${uName} e calcolo.`,
      kind: 'number', expected: uExpected,
      operationLatex: op, solvedLeftLatex: uName,
      progressLatex: same ? `${uName}=${val}` : `${uName}=${op}=${val}`,
      equationCalculationTemplateLatex: `${uName}=@@CALCOLO@@`,
      equationProgressLatex: `${uName}=${val}`,
      guideBefore: [{ text: `Uso la formula ricavata all’inizio e i valori di ${vName} e ${wName} appena trovati.`, latex: equationToLatex(`${uName}=${exprText}`), inPill: true }],
    };
    draft.systemKeepLatex = [equationToLatex(`${vName}=${vStar}`), equationToLatex(`${wName}=${wStar}`)].join('\\\\');
    const segmented = !same && segmentNumericStep(draft).length > 1;
    if (segmented) draft.guideBefore = [...(draft.guideBefore || []), { text: `Al posto di ${vName} e ${wName} scrivo i valori trovati.`, latex: wrapLongLatex(equationToLatex(`${uName}=${op}`)), inPill: true }];
    else if (!same) draft.equationProgressLatex = `${uName}=${op}=${val}`;
    draft.progressLatex = wrapLongLatex(draft.progressLatex as string);
    if (draft.equationProgressLatex) draft.equationProgressLatex = wrapLongLatex(draft.equationProgressLatex);
    back.push(draft);
  }

  const all = [...steps, ...inner, ...back];
  const tuple = values.map(qText).join(';');
  const tupleLatex = values.map(qLatex).join(',');
  const { solutionRows: _rows, solutionLatex: _latex, note: _note, ...keep } = source;
  return {
    ...keep, steps: all, answers: [tuple], answerLatex: [`\\left(${tupleLatex}\\right)`],
    solutionRows: NAMES.map((name, i) => `${name}=${qLatex(values[i])}`),
  };
}

