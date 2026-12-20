/* Niente frazioni dentro altre frazioni nelle equazioni singole.
 *
 * Quando l'equazione ridotta ha coefficienti frazionari, il box finale (isolo la x, delta, formula risolutiva…) divide
 * frazioni per frazioni:   x = −(−7/6) / (1/6)   oppure   x = (−1/3 + √(19/9)) / (2·1/2).
 * Come sul quaderno, si moltiplicano ENTRAMBI I MEMBRI per il denominatore comune M: i denominatori spariscono e il resto
 * del percorso lavora soltanto con numeri interi.
 *
 *   1/6·x − 7/6 = 0   →   6·[1/6·x − 7/6] = 6·0   →   x − 7 = 0   →   x = 7
 *
 * Cosa NON cambia: i box «Preparazione · …» (somme di frazioni in un solo box ecc.) restano com'erano. La moltiplicazione
 * si inserisce subito dopo l'ultimo box di preparazione, cioè nel punto in cui l'equazione ha già la forma ridotta; se
 * l'equazione è già in forma ridotta (secondo grado, biquadratica…) si parte dall'equazione scritta dallo studente.
 *
 * Quando si interviene: se nel resto del percorso compare una frazione (annidata o no) e l'equazione ha davvero dei denominatori
 * da eliminare (lo decide planClearing: senza denominatori restituisce null). Così le equazioni lineari con coefficiente frazionario
 * seguono la stessa tecnica di tutte le altre (moltiplico entrambi i membri per il denominatore comune) e non la regola del
 * «fattore capovolto», che nel motore di base resta solo come ripiego per radici, valori assoluti, esponenziali e funzioni goniometriche.
 * Caso particolare delle equazioni di primo grado: con il termine noto ±1 il box «Isolo la x» diventa x = 1·(3/2), senza alcun
 * calcolo, e viene scartato come banale; il percorso resterebbe vuoto (2x/3 = 1) o senza l'ultimo box (x/2 + x/3 = 1). Anche lì si
 * moltiplicano i due membri per il denominatore comune, e il box «Isolo la x» dell'equazione a coefficienti interi (2x = 3) resta.
 * Se in tutto l'esercizio non resta alcun conto (x/7 = −1, x/2 = 0, x/6 = 1) l'esercizio non può restare vuoto: per scelta dell'utente
 * (17/12/2026) si aggiunge UN solo box «Moltiplico per M» sul secondo membro, con il suo segno: 7·(−1) = −7, 2·0 = 0, 6·1 = 6
 * (planClearing con forceKnownTermBox). Se c'è già un altro conto (x/2 = x/3 + 1: la somma delle frazioni) non si aggiunge nulla.
 * Con coefficiente NEGATIVO (−(3/4)x = −1, −3x/2 = 1) l'equazione ridotta (−3x = −4) ha già il suo box «Isolo la x» con la regola dei segni
 * (scelta del 17/12/2026, equazioni.ts: signOnlyQuotient): il percorso non è vuoto e il box «Moltiplico per M» non si aggiunge; la moltiplicazione
 * per il denominatore sta nella pillola, come per (3/4)x = −1.
 * Sicurezza: il nuovo percorso deve dare le stesse soluzioni di quello vecchio (controllo esatto). In ogni dubbio si restituisce
 * null e resta il percorso di prima. */
import { numericAnswer, type Exercise, type Step } from './equazioni';
import { buildEquationPills, pillLatex } from './equationProgress';
import { latexStateToPlain } from './latexState';
import { planClearing } from './numericClearing';

/** Una frazione è annidata se il numeratore O il denominatore di un \frac/\dfrac/\tfrac ne contiene un'altra. */
export function hasNestedFraction(latex: string | undefined): boolean {
  if (!latex || !/\\[dt]?frac/.test(latex)) return false;
  const group = (open: number): [string, number] | null => {
    let depth = 0;
    for (let i = open; i < latex.length; i++) {
      if (latex[i] === '{') depth++;
      else if (latex[i] === '}') { depth--; if (depth === 0) return [latex.slice(open + 1, i), i + 1]; }
    }
    return null;
  };
  const re = /\\[dt]?frac\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(latex))) {
    const num = group(m.index + m[0].length - 1);
    if (!num) continue;
    const den = latex[num[1]] === '{' ? group(num[1]) : null;
    if (/\\[dt]?frac\{/.test(num[0]) || (den && /\\[dt]?frac\{/.test(den[0]))) return true;
  }
  return false;
}

const FRACTION = /\\[dt]?frac/;
const LATEX_FIELDS = ['operationLatex', 'progressLatex', 'equationProgressLatex', 'calculationProgressLatex', 'solvedLeftLatex', 'pillDetailLatex'] as const;
/** Il box mostra o richiede una frazione annidata (operazione, riga della pillola o guida). */
export function stepHasNestedFraction(step: Step): boolean {
  return LATEX_FIELDS.some(f => hasNestedFraction(step[f])) || (step.guideBefore || []).some(g => hasNestedFraction(g.latex));
}

/** Il box mostra una frazione in un'operazione, in una riga della pillola o in una guida. */
const stepHasFraction = (step: Step) => LATEX_FIELDS.some(f => FRACTION.test(step[f] || '')) || (step.guideBefore || []).some(g => FRACTION.test(g.latex || ''));

const PREP_TITLE = /^Preparazione\s*·/i;
/** L'operazione che lo studente calcola contiene una lettera (frazione algebrica come (x+1)/2·(x+1)); una catena numerica come 8/2/2 non ne ha. */
const operationHasLetter = (step: Step) => /[a-z]/i.test((step.operationLatex || '').replace(/\\[a-zA-Z]+/g, ''));
/** I box iniziali «Preparazione · …». */
const preparationSteps = (steps: Step[]) => {
  let n = 0;
  while (n < steps.length && PREP_TITLE.test(steps[n].title.replace(/\s+/g, ' ').trim())) n++;
  return steps.slice(0, n);
};
const ISOLATE_TITLE = /^3\s*·\s*Isolo la x/i;
type Build = (text: string) => Exercise;

/** Un tentativo: `fromWritten` = si parte sempre dall'equazione scritta (la preparazione con i coefficienti frazionari viene sostituita). */
function clearFrom(base: Exercise, original: string, build: Build, hints: { fractionalIsolation?: boolean }, fromWritten: boolean): Exercise | null {
  // un percorso senza box è possibile solo se l'unico box (isolo la x, coefficiente frazionario) è stato scartato perché privo di calcoli
  const fractionalIsolation = hints.fractionalIsolation === true;
  if (original.includes(';') || (!base.steps.length && !fractionalIsolation)) return null;
  let prefix = 0;
  while (prefix < base.steps.length && PREP_TITLE.test(base.steps[prefix].title.replace(/\s+/g, ' ').trim())) prefix++;
  let head = base.steps.slice(0, prefix), rest = base.steps.slice(prefix);
  // Una catena NUMERICA nella preparazione (x + 8/2/2 = 0: un solo box per tutti i fattori, scelta dell'utente) resta com'era sempre stata.
  if (!fromWritten && head.some(stepHasNestedFraction) && !head.some(operationHasLetter)) return null;
  if (base.steps.some(s => s.kind === 'choice')) return null;
  // Le frazioni annidate nascono GIÀ nei box di preparazione (prodotto di frazioni algebriche: (x+1)/2·(x+1)/3 = 1 → ½ x² + ½ x + ½, tutto fratto 3): non ha senso
  // moltiplicare per il denominatore comune dopo di loro. Si moltiplica SUBITO, partendo dall'equazione scritta (6·[…] = 6·1 → (x+1)(x+1) = 6),
  // e la preparazione con i coefficienti frazionari viene sostituita dal percorso a numeri interi (scelta del 17/12/2026, famiglia dei prodotti di frazioni).
  if (fromWritten || head.some(stepHasNestedFraction)) { prefix = 0; head = []; rest = base.steps; }  // qui la frazione annidata è algebrica

  // equazione da cui si parte: quella scritta dallo studente, oppure lo stato mostrato dopo l'ultimo box di preparazione
  let stateText = original, stateLatex: string | undefined;
  if (prefix > 0) {
    try {
      const pills = buildEquationPills(base, base.steps.map(s => ({ value: s.expected })));
      stateLatex = pillLatex(pills[prefix - 1]);
      stateText = latexStateToPlain(stateLatex);
    } catch { return null; }
    if ((stateText.match(/=/g) || []).length !== 1) return null;
  }
  // il box «Isolo la x» è stato scartato (x = 1·3/2) ma il coefficiente della x è frazionario
  // (il coefficiente è frazionario: lo segnala il motore di base; planClearing legge anche la notazione dell'interfaccia, 2·x⁄3, e dà null senza denominatori)
  const isolationDropped = fractionalIsolation && !rest.some(s => ISOLATE_TITLE.test(s.title.replace(/\s+/g, ' ').trim()));
  if (!rest.some(stepHasFraction) && !isolationDropped) return null;
  const plan = planClearing(stateText, 'x', 'Preparazione', stateLatex);
  if (!plan) return null;

  let cleared: Exercise;
  try { cleared = build(plan.clearedText); } catch { return null; }
  if (cleared.steps.some(s => s.kind === 'choice' || stepHasNestedFraction(s))) return null;
  // stesse soluzioni del percorso precedente (controllo esatto)
  if (cleared.answers.length !== base.answers.length) return null;
  for (const a of base.answers) {
    const parts = a.split(';');
    if (!cleared.answers.some(b => { const q = b.split(';'); return q.length === parts.length && parts.every((p, i) => numericAnswer(p, q[i]) === 'correct'); })) return null;
  }

  let clearing = plan.steps.map(s => ({ ...s }));
  let guides = plan.guides;
  const tail = cleared.steps.map(s => { const { sourceIndex: _ignored, ...own } = s; return own as Step; });
  // nessun conto in tutto l'esercizio (x/7 = −1: 7·1 ricopia soltanto il 7, ma 7·(−1) è un conto con il segno): un solo box sul secondo membro
  if (!clearing.length && !tail.length) {
    if (!isolationDropped || prefix > 0 || base.steps.length) return null;
    const forced = planClearing(stateText, 'x', 'Preparazione', stateLatex, { forceKnownTermBox: true });
    if (!forced || forced.steps.length !== 1 || forced.clearedText !== plan.clearedText) return null;
    clearing = forced.steps.map(s => ({ ...s }));
    guides = forced.guides;
  }
  const after = [...clearing, ...tail];
  if (!after.length) return null;
  after[0] = { ...after[0], guideBefore: [...guides.map(g => ({ ...g, inPill: true })), ...(after[0].guideBefore || [])] };

  const finalGuide = [...(cleared.finalGuide || [])];
  return {
    ...cleared,
    original: base.original,
    family: base.family,
    steps: [...head, ...after],
    ...(finalGuide.length ? { finalGuide } : { finalGuide: undefined }),
  };
}

/** Restituisce il percorso senza frazioni annidate, oppure null se non serve o non si può farlo in modo sicuro. */
export function clearNestedFractions(base: Exercise, original: string, build: Build, hints: { fractionalIsolation?: boolean } = {}): Exercise | null {
  const late = clearFrom(base, original, build, hints, false);
  if (late) return late;
  // Frazione algebrica per un polinomio ((x+1)/2·(x+1) = x): i coefficienti frazionari nascono nei box di preparazione e, moltiplicando per il
  // denominatore comune DOPO di loro, non resta nessun conto (x² = −1 non ha box): il percorso tardivo non esiste. Si riparte allora dall'equazione
  // scritta (2·[…] = 2·x → (x+1)(x+1) = 2x), come per i prodotti di frazioni. Restano validi tutti i controlli esatti di clearFrom: stesse
  // soluzioni del percorso precedente, nessuna frazione annidata, nessun box a scelta.
  if (!base.steps.some(stepHasNestedFraction) || !preparationSteps(base.steps).some(operationHasLetter)) return null;
  return clearFrom(base, original, build, hints, true);
}
