/* Modalità «senza feedback immediato» (risposte libere).
 *
 * L'utente può scrivere in ogni box un risultato anche sbagliato: l'app non lo
 * giudica e apre i box successivi PARTENDO DAL RISULTATO SCRITTO. Il motore
 * esatto non viene modificato: dal risultato dell'utente si ricava lo «stato»
 * che l'utente ha realmente ottenuto (equazione aggiornata, oppure un
 * discriminante sbagliato) e si fa ripartire il motore da quello stato. I box
 * già svolti vengono riscritti con i valori dell'utente, così pillole, PDF e
 * riepilogo mostrano sempre e solo il suo percorso.
 *
 * Famiglie con prosecuzione sui risultati dell'utente: equazioni di primo e di
 * secondo grado (anche dopo i box di preparazione). Per le altre famiglie il
 * percorso resta guidato (l'interfaccia lo segnala prima di iniziare). */
import { buildNumericalEquation } from './numericExercise';
import { buildEquationPills, pillLatex } from './equationProgress';
import { equationToLatex } from './equationNotationLatex';
import { calculateNumber, complexAnswer, numericAnswer, type Exercise, type SolutionDomain, type Step } from './equazioni';
import { monomialAnswer } from './monomialAnswer';
import { polynomialAnswer } from './polynomialAnswer';
import { fractionSumAnswer } from './fractionSumAnswer';
import { latexStateToPlain } from './latexState';
export { latexStateToPlain } from './latexState';

export type FreeVerdict = 'correct' | 'wrong' | 'unverifiable' | 'incomplete';
export type FreeAnswer = { value: string };
export type FreeOutcome = {
  exercise: Exercise;
  /** same = risposta equivalente; branched = box successivi ricalcolati; terminal = nessun box dipende da questo; fallback = percorso originale. */
  mode: 'same' | 'branched' | 'terminal' | 'fallback';
};

/** Stesso controllo del percorso guidato, ma usato solo per capire se due valori coincidono. */
export function stepVerdict(step: Step, value: string): FreeVerdict {
  const verdict = step.fractionSum ? fractionSumAnswer(value, step.expected)
    : step.kind === 'polynomial' ? polynomialAnswer(value, step.expected)
    : step.kind === 'monomial' ? monomialAnswer(value, step.expected)
    : step.kind === 'complex' ? complexAnswer(value, step.expected)
    : numericAnswer(value, step.expected);
  return verdict as FreeVerdict;
}

/** In modalità libera si accetta ogni scrittura che il motore sa leggere. */
export function canAcceptFree(step: Step, value: string): boolean {
  if (!value.trim() || step.kind === 'choice') return false;
  return stepVerdict(step, value) !== 'unverifiable';
}

const SUPPORTED_FAMILY = /^Equazione di (?:primo|secondo) grado/i;
const STATE_TITLE = /^(?:\d+\s*·\s*)?(?:Termini con la x|Termini noti)$|^Preparazione\s*·/i;
const DELTA_TITLE = /^Calcolo il delta$/i;
const ISOLATE_SQUARE_TITLE = /^Isolo x²$/i;
const SOLUTION_TITLE = /^(?:(?:\d+\s*·\s*)?Isolo la x|Calcolo x(?:[₁₂12])(?:\s+complessa)?)$/i;

function cleanTitle(step: Step): string { return step.title.replace(/\s+/g, ' ').trim(); }

/** Tutte le caselle dell'esercizio sono di un tipo per cui si sa proseguire sui risultati dell'utente. */
export function freeModeSupported(exercise: Exercise): boolean {
  if (!SUPPORTED_FAMILY.test(exercise.family)) return false;
  if (!exercise.steps.length) return false;
  return exercise.steps.every(step => {
    if (step.kind === 'choice' || step.ruffini) return false;
    const title = cleanTitle(step);
    return STATE_TITLE.test(title) || DELTA_TITLE.test(title) || ISOLATE_SQUARE_TITLE.test(title) || SOLUTION_TITLE.test(title);
  });
}

/** Indice della soluzione prodotta da un box finale (x₁ → 0, x₂ → 1, «Isolo la x» → 0). */
function solutionIndex(step: Step): number | null {
  const title = cleanTitle(step);
  if (!SOLUTION_TITLE.test(title)) return null;
  if (/Calcolo x(?:₂|2)/i.test(title)) return 1;
  return 0;
}

const isWord = (c: string) => /[0-9A-Za-z]/.test(c);

/** Posizioni in cui il risultato atteso compare nello stato come valore a sé stante. */
function findTokenIndexes(text: string, token: string): number[] {
  const hits: number[] = [];
  if (!token) return hits;
  for (let from = 0; from <= text.length;) {
    const i = text.indexOf(token, from);
    if (i < 0) break;
    from = i + 1;
    const before = text[i - 1] ?? '';
    const after = text[i + token.length] ?? '';
    const head = token[0];
    const tail = token[token.length - 1];
    if ((isWord(head) || head === '.') && (isWord(before) || before === '.')) continue;
    if (isWord(tail) && (isWord(after) || after === '.')) continue;
    if (!token.startsWith('-') && before === '-') continue; // sarebbe il valore opposto
    if (before === '\\') continue; // comando LaTeX
    if (before === '^' || (before === '{' && text[i - 2] === '^')) continue; // esponente
    if (before === '{' && after === '}') continue; // argomento di frazione, radice o esponente
    hits.push(i);
  }
  return hits;
}

/** Sostituisce il risultato atteso con quello dell'utente solo se è individuabile senza ambiguità. */
export function replaceUniqueToken(text: string, expectedToken: string, userToken: string): string | null {
  const hits = findTokenIndexes(text, expectedToken);
  if (hits.length !== 1) return null;
  const i = hits[0];
  const before = text[i - 1] ?? '';
  let replacement = userToken;
  let start = i;
  if (expectedToken.startsWith('-') && /[0-9A-Za-z})]/.test(before) && !replacement.startsWith('-')) replacement = `+${replacement}`;
  if (!expectedToken.startsWith('-') && before === '+' && replacement.startsWith('-')) start = i - 1;
  return text.slice(0, start) + replacement + text.slice(i + expectedToken.length);
}

function normalizedValue(value: string): string { return value.trim().replace(/−/g, '-').replace(/\s+/g, ''); }

const OVERRIDE_FIELDS = ['pillDetailLatex', 'calculationProgressLatex', 'calculationTemplateLatex', 'fractionProgressTemplateLatex', 'equationCalculationTemplateLatex'] as const;

/** Il box viene riscritto con il valore dell'utente: da qui in poi è «ciò che l'utente ha fatto». */
function rewriteStep(step: Step, value: string, progress: string): Step {
  const next: Step = { ...step, expected: value.trim(), progressLatex: progress, fractionSum: undefined, requireReduced: undefined };
  for (const field of OVERRIDE_FIELDS) delete next[field];
  if (step.equationProgressLatex) next.equationProgressLatex = progress;
  return next;
}

function withFinalFromUser(exercise: Exercise, steps: Step[], index: number, value: string): Partial<Exercise> {
  const j = solutionIndex(exercise.steps[index]);
  if (j === null) return {};
  const answers = [...exercise.answers];
  const answerLatex = [...exercise.answerLatex];
  if (j < answers.length) { answers[j] = value.trim(); answerLatex[j] = equationToLatex(value); }
  return { answers, answerLatex, solutionLatex: undefined, solutionRows: undefined, note: undefined };
}

/** Operandi (a, b, c) letti dall'operazione del box del delta. */
function deltaOperands(operationLatex: string): { b: string; a: string; c: string } | null {
  const m = /^\\left\((.+?)\\right\)\^\{2\}-4\\cdot\\left\((.+?)\\right\)\\cdot\\left\((.+?)\\right\)$/.exec(operationLatex.trim());
  if (!m) return null;
  try { return { b: latexStateToPlain(m[1]), a: latexStateToPlain(m[2]), c: latexStateToPlain(m[3]) }; } catch { return null; }
}

function fallbackOutcome(exercise: Exercise, index: number, value: string): FreeOutcome {
  const step = exercise.steps[index];
  const progress = `${step.solvedLeftLatex || '\\text{Risultato}'}=${equationToLatex(value)}`;
  const steps = exercise.steps.map((s, i) => (i === index ? rewriteStep(s, value, progress) : s));
  return { exercise: { ...exercise, steps, ...withFinalFromUser(exercise, steps, index, value), freeFallbackFrom: exercise.freeFallbackFrom ?? index }, mode: 'fallback' };
}

/** Dopo la conferma (senza feedback) di `value` nel box `index`, restituisce l'esercizio aggiornato. */
export function applyFreeAnswer(exercise: Exercise, prior: FreeAnswer[], index: number, value: string, domain: SolutionDomain): FreeOutcome {
  const step = exercise.steps[index];
  if (!step || stepVerdict(step, value) === 'correct') return { exercise, mode: 'same' };
  const title = cleanTitle(step);
  const pills = buildEquationPills(exercise, prior).map(pillLatex);
  const post = pills[index] ?? '';
  const expectedToken = equationToLatex(step.expected);
  const userToken = equationToLatex(value);
  const history = exercise.steps.slice(0, index);
  const initialStepsCount = exercise.initialStepsCount ?? exercise.steps.length;

  // 1) Box finali di una soluzione (x₁, x₂, «Isolo la x»): nessun altro box ne dipende.
  if (SOLUTION_TITLE.test(title)) {
    const suffix = `=${expectedToken}`;
    const progress = post.endsWith(suffix) ? `${post.slice(0, post.length - suffix.length)}=${userToken}` : `${step.solvedLeftLatex || '\\text{Risultato}'}=${userToken}`;
    const steps = exercise.steps.map((s, i) => (i === index ? rewriteStep(s, value, progress) : s));
    return { exercise: { ...exercise, steps, initialStepsCount, ...withFinalFromUser(exercise, steps, index, value) }, mode: 'terminal' };
  }

  // 2) Delta sbagliato: i box x₁ e x₂ usano il delta dell'utente (equazione di riferimento con lo stesso a, b e delta).
  if (DELTA_TITLE.test(title)) {
    const operands = deltaOperands(step.operationLatex || '');
    const delta = normalizedValue(value);
    if (!operands || !delta) return fallbackOutcome(exercise, index, value);
    try {
      // Costante c' tale che b² − 4ac' = delta dell'utente, già calcolata: il motore non deve aprire box per ottenerla.
      const constant = calculateNumber(`((${operands.b})^2-(${delta}))/(4*(${operands.a}))`);
      const synthetic = `(${operands.a})*x^2+(${operands.b})*x+(${constant})=0`;
      // equazione di appoggio mai vista dallo studente (termine noto frazionario): niente moltiplicazione per il denominatore comune
      const branch = buildNumericalEquation(synthetic, domain, { keepFractions: true });
      const progress = `${step.solvedLeftLatex || '\\Delta'}=${userToken}`;
      const rewritten = rewriteStep(step, value, progress);
      const tail = branch.steps.filter(s => !DELTA_TITLE.test(cleanTitle(s)));
      return {
        exercise: {
          ...exercise,
          steps: [...history, rewritten, ...tail],
          answers: branch.answers, answerLatex: branch.answerLatex, solutionLatex: branch.solutionLatex,
          solutionRows: branch.solutionRows, note: branch.note, finalGuide: branch.finalGuide,
          initialStepsCount, freeFallbackFrom: undefined,
        },
        mode: 'branched',
      };
    } catch { return fallbackOutcome(exercise, index, value); }
  }

  // 3) «Isolo x²» e box che trasformano l'equazione: ricavo l'equazione ottenuta dall'utente e riparto da lì.
  if (ISOLATE_SQUARE_TITLE.test(title) || STATE_TITLE.test(title)) {
    // «Isolo x²» è un box a formula (x² = operazione = risultato): lo stato ottenuto è x² = valore dell'utente.
    const userState = ISOLATE_SQUARE_TITLE.test(title) ? `x^{2}=${userToken}` : replaceUniqueToken(post, expectedToken, userToken);
    if (!userState) return fallbackOutcome(exercise, index, value);
    try {
      const branch = buildNumericalEquation(latexStateToPlain(userState), domain);
      const rewritten = rewriteStep(step, value, userState);
      return {
        exercise: {
          ...exercise,
          steps: [...history, rewritten, ...branch.steps],
          answers: branch.answers, answerLatex: branch.answerLatex, solutionLatex: branch.solutionLatex,
          solutionRows: branch.solutionRows, note: branch.note, finalGuide: branch.finalGuide,
          initialStepsCount, freeFallbackFrom: undefined,
        },
        mode: 'branched',
      };
    } catch { return fallbackOutcome(exercise, index, value); }
  }

  return fallbackOutcome(exercise, index, value);
}

/** Risultato ottenuto dai calcoli dell'utente (riga LaTeX per riepilogo e PDF). */
export function freeResultLatex(exercise: Exercise, answers: FreeAnswer[]): string {
  const list = [...(exercise.answerLatex ?? [])];
  exercise.steps.forEach((step, i) => {
    const j = solutionIndex(step);
    if (j !== null && answers[i]) list[j] = equationToLatex(answers[i].value);
  });
  if (!list.length) return '';
  if (list.length === 1) return `x=${list[0]}`;
  return list.map((s, i) => `x_{${i + 1}}=${s}`).join('\\qquad ');
}
