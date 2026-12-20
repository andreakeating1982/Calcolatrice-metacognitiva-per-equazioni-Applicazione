import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, Loader2, Mail, PartyPopper, RotateCcw } from 'lucide-react';
import { AccessibilityProvider, useAccessibility } from '@/contexts/AccessibilityContext';
import { AccessibilityToolbar } from '@/components/AccessibilityToolbar';
import { buildEquation, numericAnswer, complexAnswer, type Exercise, type Step, type SolutionDomain } from '@/lib/equazioni';
import { initHeightSync } from '@/lib/heightSync';
import { aggiornaBozza, cancellaBozza, leggiBozza, ripresaRichiesta, sessionStorageKey } from '@/lib/ripresaCalcolo';
import { equationToLatex, MathFormula } from '@/components/EquationMath';
import { aiRequest, warmAiSession } from '@/lib/aiRequest';
import { openEquationPdf } from '@/lib/equationPdf';
import { buildNumericalEquation, MAX_RECOMMENDED_BOXES, reducedAnswer, toNumericExercise, NUMERIC_PATH_VERSION, PROGRESS_PILL_VERSION } from '@/lib/numericExercise';
import { monomialAnswer } from '@/lib/monomialAnswer';
import { polynomialAnswer } from '@/lib/polynomialAnswer';
import { fractionSumAnswer } from '@/lib/fractionSumAnswer';
import { buildEquationPills, pillLatex } from '@/lib/equationProgress';
import { buildPreBoxHighlightPills, type PreBoxHighlightPill } from '@/lib/equationPreBoxPill';
import { RuffiniDiagram } from '@/components/RuffiniDiagram';
import { quadraticCoefficientPresentation } from '@/lib/quadraticCoefficientGuide';
import { splitBoxInstructionFormulas } from '@/lib/boxInlineFormulas';
import { applyFreeAnswer, canAcceptFree, freeModeSupported, freeResultLatex } from '@/lib/freeBranch';
import { APP_NAME_SENTENCE } from '@/lib/appInfo';
import { DEFAULT_SHARE_EMAIL, isEmailDestination, ShareReturnPanel } from '@/components/CalculatorPanel';

const EquationInput = lazy(() => import('@/components/EquationInput'));
const EquationCanvasAnswer = lazy(() => import('@/components/EquationCanvasAnswer'));
type Student = { nome: string; cognome: string; data: string; classe: string };
type Answer = { value: string; attempts: number; revealed: boolean; autoCompleted?: boolean };

/** Ripristina la sessione senza fidarsi di dati salvati incompleti o errati.
 * Un valore già digitato nella pagina prima dell'idratazione ha precedenza. */
function restoredStudent(value: unknown, draft: Partial<Student>): Student {
  const saved = value && typeof value === 'object' ? value as Partial<Record<keyof Student, unknown>> : {};
  const text = (field: keyof Student, fallback = '') => typeof saved[field] === 'string' ? saved[field] as string : fallback;
  return { nome: text('nome'), cognome: text('cognome'), data: text('data', new Date().toLocaleDateString('it-IT')), classe: text('classe'), ...draft };
}
type Page = 0 | 1 | 2;
// La nuova chiave non sovrascrive il percorso precedente a scelta multipla.
// Rimane così recuperabile nella stessa scheda anche se non è migrabile.
const EMAIL_DESTINAZIONE_KEY = 'widget-equazioni-email-destinatario';
const LEGACY_NUMERIC_KEY = 'widget-equazioni-calcoli-v1';
const LEGACY_SESSION_KEY = 'widget-equazioni-percorso-v2';
// La chiave di sessione (stabile dentro la cornice del blog) e la ripresa del calcolo sono in src/lib/ripresaCalcolo.ts.

function restorableAnswer(step:Step, raw:unknown):Answer|null {
  if (!raw || typeof raw !== 'object' || step.kind === 'choice') return null;
  const value=raw as Partial<Answer>;
  if (typeof value.value !== 'string' || !value.value.trim()) return null;
  const verdict=step.fractionSum ? fractionSumAnswer(value.value,step.expected) : step.kind === 'polynomial' ? polynomialAnswer(value.value,step.expected) : step.kind === 'monomial' ? monomialAnswer(value.value,step.expected) : step.kind === 'complex' ? complexAnswer(value.value,step.expected) : numericAnswer(value.value,step.expected);
  if (verdict !== 'correct' || (step.requireReduced && !reducedAnswer(value.value))) return null;
  return {value:value.value,attempts:typeof value.attempts==='number'&&Number.isFinite(value.attempts)?Math.max(1,Math.floor(value.attempts)):1,revealed:value.revealed===true,...(value.autoCompleted===true?{autoCompleted:true}:{})};
}
/** Mantiene i calcoli già confermati quando il nuovo box coincide realmente
 * con quello precedente. I vecchi quiz non diventano risposte numeriche. */
function migrateAnswers(oldExercise:Exercise, nextExercise:Exercise, rawAnswers:unknown[]):Answer[] {
  const counts=new Map<number,number>();
  for(const step of nextExercise.steps)if(Number.isInteger(step.sourceIndex))counts.set(step.sourceIndex!,1+(counts.get(step.sourceIndex!)||0));
  const migrated:Answer[]=[];
  for(const step of nextExercise.steps){
    const index=step.sourceIndex;
    if(index===undefined||counts.get(index)!==1)break;
    const old=oldExercise.steps[index];
    if(!old||old.kind==='choice'||old.kind!==step.kind||old.title!==step.title||old.operationLatex!==step.operationLatex||old.expected!==step.expected)break;
    const answer=restorableAnswer(step,rawAnswers[index]);if(!answer)break;migrated.push(answer);
  }
  return migrated;
}
/** Migrazione prudente di una vecchia sessione numerica: confronto box,
 * operazione e risultato, soltanto tra quelli già confermati. La precedente
 * chiave rimane intatta: nessuna risposta viene sovrascritta o inventata. */
function migrateOldNumericAnswers(oldExercise:Exercise,nextExercise:Exercise,rawAnswers:unknown[]):Answer[] {
  const out:Answer[]=[];let from=0;
  for(const step of nextExercise.steps){
    let found=-1;
    for(let i=from;i<Math.min(oldExercise.steps.length,rawAnswers.length);i++){
      const old=oldExercise.steps[i];
      if(old.kind===step.kind&&old.title===step.title&&old.operationLatex===step.operationLatex&&old.expected===step.expected){found=i;break;}
    }
    if(found<0)break;
    const answer=restorableAnswer(step,rawAnswers[found]);if(!answer)break;
    out.push(answer);from=found+1;
  }
  return out;
}
function restoreNumericAnswers(exercise:Exercise, rawAnswers:unknown[]):Answer[] {
  const out:Answer[]=[];
  for(let i=0;i<Math.min(exercise.steps.length,rawAnswers.length);i++){
    const answer=restorableAnswer(exercise.steps[i],rawAnswers[i]);if(!answer)break;out.push(answer);
  }
  return out;
}
/** Arricchisce una sessione precedente solo se tutti i box coincidono;
 * non cambiare o scartare mai le risposte salvate per una variazione UI. */
function refreshSavedPills(saved:Exercise,domain:SolutionDomain):Exercise {
  if(saved.allowWrongAnswers)return saved;
  const valid=toNumericExercise(saved);
  if(valid.progressPillVersion===PROGRESS_PILL_VERSION)return valid;
  try {
    const rebuilt=buildNumericalEquation(valid.original,domain);
    const same=rebuilt.steps.length===valid.steps.length&&rebuilt.steps.every((step,i)=>{
      const old=valid.steps[i];return old.kind===step.kind&&old.title===step.title&&old.expected===step.expected&&old.operationLatex===step.operationLatex;
    });
    if(!same)return valid;
    return {...valid,progressPillVersion:PROGRESS_PILL_VERSION,finalGuide:rebuilt.finalGuide,steps:rebuilt.steps.map((step,i)=>{
      const coach=(valid.steps[i] as Step & {coach?:string}).coach;
      return coach?{...step,coach}:step;
    })};
  }catch{return valid;}
}

function BookIcon() {
  return <div className="clone-book" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8B3A1A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="12" y1="6" x2="12" y2="18"/></svg></div>;
}

function Welcome({ student, setStudent, onEnter, ready }: { student: Student; setStudent: (v: Student) => void; onEnter: () => void; ready: boolean }) {
  // Con il testo ingrandito (>= 130%) i suggerimenti lunghi non entrerebbero nel campo: restano le etichette brevi.
  const { fontScale } = useAccessibility();
  const largeText = fontScale >= 1.3;
  return <div className="lf-welcome"><div className="clone-welcome-inner"><section className="clone-welcome-card">
    <BookIcon/>
    <h1>CALCOLATRICE<br/>METACOGNITIVA<br/>PER EQUAZIONI</h1>
    <p className="clone-welcome-sub">RISOLVI L'EQUAZIONE <strong>PASSO DOPO PASSO</strong></p>
    <div className="clone-welcome-grid"><input data-student-field="cognome" value={student.cognome} onChange={e => setStudent({...student,cognome:e.target.value})} placeholder="Cognome" aria-label="Cognome" autoComplete="family-name"/><input data-student-field="nome" value={student.nome} onChange={e => setStudent({...student,nome:e.target.value})} placeholder="Nome" aria-label="Nome" autoComplete="given-name"/><input data-student-field="data" value={student.data} onChange={e => setStudent({...student,data:e.target.value})} placeholder={largeText ? 'Data' : 'Data (es. 31/07/2026)'} aria-label="Data"/><input data-student-field="classe" value={student.classe} onChange={e => setStudent({...student,classe:e.target.value})} placeholder={largeText ? 'Classe' : 'Classe (es. 2A)'} aria-label="Classe"/></div>
    <button type="button" className="clone-enter" disabled={!ready || !student.nome.trim() || !student.cognome.trim()} onClick={onEnter}>ENTRA</button>
    {!ready && <p className="clone-session-loading" role="status">Preparazione della sessione in corso. Se il messaggio non scompare, ricarica la pagina.</p>}
    <details className="clone-privacy"><summary>PRIVACY E IA</summary><p>Le foto, il dettato, le equazioni e la scrittura a mano possono essere inviati all’IA per la trascrizione o per preparare le indicazioni. Non includere dati personali nel testo o nelle immagini. Il nome e la classe restano nella sessione del browser.</p></details>
  </section></div></div>;
}

/** Solo suggerimenti da una lista chiusa: l'IA non può introdurre conti o risposte. */
function approvedCoach(step: Step, tag: string | undefined): string {
  if (tag === 'coefficiente' && /coefficiente|termini/i.test(step.title)) return 'Controllo anche il segno.';
  if (tag === 'formula' && step.formula) return 'Uso la formula come promemoria.';
  if (tag === 'verifica' && /verifica/i.test(step.title)) return 'Controllo con calma.';
  return '';
}

function localFallbackTag(step: Step): string {
  if (/coefficiente|termini/i.test(step.title)) return 'coefficiente';
  if (step.formula) return 'formula';
  if (/verifica/i.test(step.title)) return 'verifica';
  return 'calcolo';
}

/** Feedback incoraggiante e orientativo per BES/discalculia, senza mai anticipare la risposta attesa. */
function supportiveWrongFeedback(step: Step, value: string, source: 'keyboard' | 'ink'): string {
  const prefix = source === 'ink' ? `Ho letto «${value.trim()}» dalla lavagna. ` : '';
  if (/delta|discriminante/i.test(step.title)) {
    return `${prefix}Non torna ancora: riprova con calma controllando il quadrato di b e i segni nel prodotto −4·a·c (puoi aiutarti con la calcolatrice).`;
  }
  if (/Calcolo\s+[xt][₁₂12]/i.test(step.title)) {
    return `${prefix}Non torna ancora: riprova con calma controllando il segno del numeratore, la radice e la divisione.`;
  }
  if (step.fractionSum) {
    return `${prefix}Non torna ancora: riprova con calma controllando il denominatore comune e i segni al numeratore.`;
  }
  if (step.kind === 'monomial' && !/[xyzti]/i.test(step.expected)) {
    return `${prefix}Non torna ancora: riprova con calma controllando i segni e il calcolo di questo passaggio (puoi usare la calcolatrice).`;
  }
  if (step.kind === 'monomial' || step.kind === 'polynomial') {
    return `${prefix}Non torna ancora: riprova con calma controllando coefficienti, segni ed esponenti di ogni termine.`;
  }
  return `${prefix}Non torna ancora: riprova con calma controllando i segni e il calcolo di questo passaggio (puoi usare la calcolatrice).`;
}

function StepCard({ step, index, answer, onConfirm, onCompleteAll, coach, original, equationProgress, preBoxPill, freeMode = false }: { step: Step; index: number; answer?: Answer; onConfirm: (answer: Answer) => void; onCompleteAll: () => void; coach?: string; original: string; equationProgress: string; preBoxPill?: PreBoxHighlightPill; freeMode?: boolean }) {
  // Bozza del box attivo salvata prima di un eventuale cambio di pagina del blog: tentativi e «soluzione consultata» riprendono da dove erano.
  const [bozza0] = useState(() => (answer ? null : leggiBozza(index, step.expected)));
  const [attempts, setAttempts] = useState(bozza0?.attempts ?? 0);
  const [revealed, setRevealed] = useState(bozza0?.revealed === true);
  const [feedback, setFeedback] = useState('');
  useEffect(() => { if (!answer) aggiornaBozza(index, step.expected, { attempts, revealed }); }, [answer, index, step.expected, attempts, revealed]);
  const [inkPenaltyRefundable, setInkPenaltyRefundable] = useState(false);
  function check(value: string, source: 'keyboard' | 'ink' = 'keyboard') {
    if (!value.trim()) { setInkPenaltyRefundable(false); setFeedback('Scrivi prima il risultato del calcolo.'); return; }
    if (step.kind === 'choice') { setInkPenaltyRefundable(false); setFeedback('QUESTO VECCHIO PASSAGGIO NON È DISPONIBILE: RICOSTRUISCI L’ESERCIZIO.'); return; }
    if (freeMode) {
      // Svolgimento autonomo: ogni scrittura leggibile viene registrata, giusta o sbagliata, senza alcun giudizio.
      setInkPenaltyRefundable(false);
      if (!canAcceptFree(step, value)) { setFeedback(`${source === 'ink' ? `Ho letto «${value.trim()}» dalla lavagna. ` : ''}Non riesco a leggere questa scrittura: controlla parentesi e simboli.`); return; }
      setFeedback(''); onConfirm({ value, attempts: 1, revealed: false }); return;
    }
    const verdict = step.fractionSum ? fractionSumAnswer(value, step.expected) : step.kind === 'polynomial' ? polynomialAnswer(value, step.expected) : step.kind === 'monomial' ? monomialAnswer(value, step.expected) : step.kind === 'complex' ? complexAnswer(value, step.expected) : numericAnswer(value, step.expected);
    if (verdict === 'incomplete') {
      setInkPenaltyRefundable(false);
      setFeedback('ESEGUI LE MOLTIPLICAZIONI AL NUMERATORE E SCRIVI UNA SOLA FRAZIONE, ANCHE NON SEMPLIFICATA.'); return;
    }
    if (verdict === 'correct' && step.requireReduced && !reducedAnswer(value)) {
      setInkPenaltyRefundable(false);
      setFeedback('IL VALORE È EQUIVALENTE: RIDUCI LA FRAZIONE AI MINIMI TERMINI.'); return;
    }
    if (verdict === 'correct') { setInkPenaltyRefundable(false); setFeedback(''); onConfirm({ value, attempts: attempts + 1, revealed }); }
    else {
      if (verdict === 'wrong') {
        setAttempts(n => n + 1);
        setInkPenaltyRefundable(source === 'ink');
      } else {
        setInkPenaltyRefundable(false);
      }
      setFeedback(verdict === 'wrong'
        ? supportiveWrongFeedback(step, value, source)
        : `${source === 'ink' ? `Ho letto «${value.trim()}» dalla lavagna. ` : ''}Non riesco a verificare questa scrittura: controlla parentesi e simboli.`);
    }
  }
  const title = step.title.replace(/^\d+\s*·\s*/, '');
  // Le vecchie sessioni restano intatte: correggo solo ciò che viene letto
  // e mostrato nel box del coefficiente, senza alterare le risposte salvate.
  const presentation = quadraticCoefficientPresentation(step);
  // Nelle vecchie sessioni un suggerimento poteva riferirsi proprio alla
  // formula obsoleta: non mostrarlo se quella formula è stata nascosta.
  const visibleCoach = presentation.hidePreviousWorkingEquation && coach === 'Uso la formula come promemoria.' ? '' : coach;
  // Un contesto senza risposta è sempre visibile; la riga progressiva e la
  // risposta sono montate soltanto dopo la conferma corretta dello studente.
  const operation = step.operationLatex || step.formula || equationToLatex(original);
  const progress = equationProgress || equationToLatex(original);
  const correctLatex = answer ? `${step.solvedLeftLatex || '\\text{Risultato}'}=${equationToLatex(answer.value)}` : '';
  const isActive = !answer && step.kind !== 'choice';
  // Ultimo box del giro di Ruffini: dopo la risposta lo schema COMPLETATO sta nella pillola bianca, quindi lo schema con il «?» non serve più.
  const completedRuffini = answer && step.ruffini?.isLastInRound && step.ruffini.productsAfter && step.ruffini.bottomAfter ? step.ruffini : undefined;
  return <section className="clone-step-section" id={`step-${index}`}>
    <h3>{title}</h3>
    <div className={`clone-step-card${isActive ? ' clone-step-card-active' : ''}`} data-box={index}>
      <div className="clone-step-context">
        <p className="clone-box-number">BOX {index}</p>
        {(preBoxPill || answer) && <PreBoxEquationPill pill={preBoxPill} index={index} after={answer ? { latex: progress, ruffini: completedRuffini } : undefined}/>}
        {!!presentation.visibleGuides.length && <div className="clone-step-guidance" aria-label="Indicazioni per il calcolo">
          {presentation.visibleGuides.map((guide,i)=><div className="clone-guidance-item" key={`${i}-${guide.text}`}><p><BoxInstructionText text={guide.text}/></p>{guide.latex && <div className="clone-formula-scroll clone-box-formula" role="region" tabIndex={0} aria-label="Trasformazione matematica: scorri se necessario"><MathFormula latex={guide.latex}/></div>}</div>)}
        </div>}
        {step.ruffini && !completedRuffini && <RuffiniDiagram schema={step.ruffini} mode="active" index={index}/>}
        <div className="clone-step-operation clone-box-formula" data-testid="operazione-box" tabIndex={0} role="region" aria-label={`Operazione del box ${index}: se necessario scorri con le frecce della tastiera`}
          onKeyDown={scrollFormulaWithKeyboard}>
          <div className="clone-formula-scroll"><MathFormula latex={operation}/></div>
        </div>
        {!step.ruffini && !presentation.hidePreviousWorkingEquation && step.formula && step.formula !== operation && <div className="clone-step-formula" tabIndex={0} role="region" aria-label={`Formula del box ${index}: scorri se necessario`}>
          {step.formulaLabel && <span className="clone-formula-label">{step.formulaLabel}</span>}
          <div className="clone-formula-scroll clone-box-formula"><MathFormula latex={step.formula}/></div>
        </div>}
        {!step.ruffini && <p className="clone-step-prompt"><BoxInstructionText text={`${presentation.prompt}${visibleCoach ? ` ${visibleCoach}` : ''}`}/></p>}
      </div>
      {answer ? (freeMode ? <div className="clone-correct-answer clone-recorded-answer">
        <div className="clone-correct-line clone-recorded-line" role="region" aria-label={`Risultato inserito nel box ${index}`}><MathFormula latex={correctLatex}/></div>
        <span className="clone-answer-result clone-recorded-badge">RISULTATO REGISTRATO</span>
      </div> : <div className="clone-correct-answer" data-testid="risposta-verificata" data-attempts={answer.attempts} data-revealed={answer.revealed ? '1' : '0'}>
        <div className="clone-correct-line" role="region" aria-label={`Risposta verificata del box ${index}`}>✓ <MathFormula latex={correctLatex}/></div>
        {/* 18/12/2026: niente più «CORRETTO AL PRIMO TENTATIVO» / «CORRETTO DOPO N TENTATIVI» e, nella schermata finale e nel PDF, niente stelle né «Risposte giuste al primo colpo». I tentativi restano solo come dato interno (data-attempts). */}
        {(answer.autoCompleted || answer.revealed) && <span className="clone-answer-result">{answer.autoCompleted ? 'COMPLETATO AUTOMATICAMENTE' : 'SOLUZIONE CONSULTATA'}</span>}
      </div>) : step.kind === 'choice' ? <p className="clone-feedback" role="alert">QUESTO VECCHIO PASSAGGIO NON È DISPONIBILE: RICOSTRUISCI L’ESERCIZIO.</p> : <div className="clone-step-answer-col">
        <Suspense fallback={<p className="clone-small" role="status">PREPARO LA LAVAGNA…</p>}><EquationCanvasAnswer index={index} expected={step.expected} freeMode={freeMode} complex={step.kind === 'complex'} monomial={step.kind === 'monomial'} polynomial={step.kind === 'polynomial'} onTry={check} onReveal={() => setRevealed(true)} onCompleteAll={onCompleteAll} onEdit={() => { setInkPenaltyRefundable(false); setFeedback(''); }} canRefundInkAttempt={inkPenaltyRefundable} onRefundInkAttempt={() => { setAttempts(n => Math.max(0, n - 1)); setInkPenaltyRefundable(false); setFeedback(''); }}/></Suspense>
        {feedback && <p className="clone-feedback" role="status">{feedback}</p>}
      </div>}
    </div>
  </section>;
}

/** La formula resta nella sua sola area di scorrimento. Anche senza frecce
 * visibili sono disponibili touch, scrollbar e tastiera (frecce/Home/Fine). */
function scrollFormulaWithKeyboard(event: React.KeyboardEvent<HTMLDivElement>) {
  const node = event.currentTarget;
  if (node.scrollWidth <= node.clientWidth + 1) return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    node.scrollBy({left:(event.key === 'ArrowRight' ? 1 : -1) * Math.max(120,node.clientWidth * 0.8),behavior:'auto'});
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    node.scrollTo({left:event.key === 'End' ? node.scrollWidth : 0,behavior:'auto'});
  }
}
/** Rende in grassetto marrone ogni formula scritta dentro le istruzioni dei box. */
function BoxInstructionText({ text }: { text: string }) {
  const segments = useMemo(() => splitBoxInstructionFormulas(text), [text]);
  return <>{segments.map((seg, idx) => seg.isFormula ? <strong className="clone-inline-formula" key={idx}>{seg.text}</strong> : <span key={idx}>{seg.text}</span>)}</>;
}

/** UNICA pillola bianca di ogni box: in alto l'equazione con il calcolo da svolgere in rosso;
 * dopo la risposta la stessa pillola riporta anche il passaggio da copiare (già nella vecchia pillola blu). */
function PreBoxEquationPill({ pill, index, after }: { pill?: PreBoxHighlightPill; index: number; after?: { latex: string; ruffini?: Step['ruffini'] } }) {
  return <div className={`clone-context-pill${after ? ' clone-context-pill-solved' : ''}`} data-testid="pillola-equazione-calcolo" role="region" tabIndex={0}
    aria-label={`Equazione del box ${index} con il calcolo da svolgere evidenziato${after ? ' e passaggio da copiare dopo il calcolo' : ''}. Se necessario scorri con le frecce della tastiera`}
    onKeyDown={scrollFormulaWithKeyboard}>
    {pill && pill.highlighted && <MathFormula latex={pill.highlighted} label={pill.plain}/>}
    {after && <div className="clone-pill-after" data-testid="pillola-passaggio-da-copiare">
      {after.ruffini && <RuffiniDiagram schema={after.ruffini} mode="completed" index={index}/>}
      <MathFormula latex={after.latex}/>
    </div>}
  </div>;
}

function ScrollableSolution({ latex }: { latex: string }) {
  return <div className="clone-formula-scroll" data-testid="risultato-scorribile" role="region" tabIndex={0}
    aria-label="Risultato matematico: se necessario scorri con le frecce della tastiera"
    onKeyDown={scrollFormulaWithKeyboard}><MathFormula latex={latex}/></div>;
}
function FinalSolution({ exercise, answers }: { exercise: Exercise; answers?: Answer[] }) {
  if (answers && exercise.allowWrongAnswers) {
    const mine = freeResultLatex(exercise, answers);
    if (mine) return <ScrollableSolution latex={mine}/>;
  }
  if (exercise.note) return <p>{exercise.note}</p>;
  if (exercise.solutionRows?.length) return <div className="clone-final-lines">{exercise.solutionRows.map((row,index) => <div className="clone-final-line" key={index}><ScrollableSolution latex={row}/></div>)}</div>;
  if (!exercise.solutionLatex && exercise.answerLatex.length >= 3) {
    return <div className="clone-final-lines">{exercise.answerLatex.map((s,i) => <div className="clone-final-line" key={i}><ScrollableSolution latex={`x_${i+1}=${s}`}/></div>)}</div>;
  }
  const latex = exercise.solutionLatex || exercise.answerLatex.map((s,i) => `x_${i+1}=${s}`).join('\\qquad ');
  return <ScrollableSolution latex={latex}/>;
}

function ExercisePage({ exercise, setExercise, domain, student, answers, setAnswers, feedbackOpen, setFeedbackOpen, aiStatus }: { exercise: Exercise; setExercise: (exercise: Exercise) => void; domain: SolutionDomain; student: Student; answers: Answer[]; setAnswers: React.Dispatch<React.SetStateAction<Answer[]>>; feedbackOpen: boolean; setFeedbackOpen: React.Dispatch<React.SetStateAction<boolean>>; aiStatus: string }) {
  const [pdfError, setPdfError] = useState('');
  const [destinazioneInvio, setDestinazioneInvio] = useState<string>(() => {
    if (typeof window === 'undefined') return DEFAULT_SHARE_EMAIL;
    try {
      const saved = localStorage.getItem(EMAIL_DESTINAZIONE_KEY);
      if (saved && isEmailDestination(saved)) return saved.trim().replace(/^mailto:/i, '').trim();
    } catch { /* storage non disponibile */ }
    return DEFAULT_SHARE_EMAIL;
  });
  const [sendingShare, setSendingShare] = useState(false);
  const [shareError, setShareError] = useState('');
  const [shareReturnOpen, setShareReturnOpen] = useState(false);
  const [pdfPublicUrl, setPdfPublicUrl] = useState<string | null>(null);
  const [localPdfUrl, setLocalPdfUrl] = useState<string | null>(null);
  const [pdfBuiltSig, setPdfBuiltSig] = useState('');
  const localPdfUrlRef = useRef<string | null>(null);
  const equationPills = useMemo(() => buildEquationPills(exercise, answers).map(pillLatex), [exercise, answers]);
  const preBoxPills = useMemo(() => buildPreBoxHighlightPills(exercise, answers), [exercise, answers]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLHeadingElement>(null);
  const done = answers.length === exercise.steps.length;
  const freeMode = !!exercise.allowWrongAnswers;
  const initialBoxes = exercise.initialStepsCount ?? exercise.steps.length;
  // Nel confronto finale mostro anche la soluzione esatta, calcolata a parte con il motore guidato.
  const referenceExercise = useMemo(() => {
    if (!freeMode) return null;
    try { return buildNumericalEquation(exercise.original, domain); } catch { return null; }
  }, [freeMode, exercise.original, domain]);
  const hasAutoCompleted = answers.some(a => a.autoCompleted);
  function completeEntireExercise() {
    setPdfError('');
    setAnswers(previous => {
      const kept = previous.slice(0, exercise.steps.length);
      const rest: Answer[] = exercise.steps.slice(kept.length).map(step => ({
        value: step.expected,
        attempts: 1,
        revealed: true,
        autoCompleted: true,
      }));
      return [...kept, ...rest];
    });
    setFeedbackOpen(true);
  }
  const studentLine = [`${student.cognome} ${student.nome}`.trim(), student.data, student.classe ? `Classe ${student.classe}` : ''].filter(Boolean).join(' — ');
  const pdfName = useMemo(() => {
    const tag = [student.cognome.trim(), student.nome.trim()].filter(Boolean).join('-').replace(/[^a-zA-Z0-9_-]/g, '');
    return tag ? `Equazione-${tag}.pdf` : 'Equazione-svolta.pdf';
  }, [student.cognome, student.nome]);
  // Firma del contenuto: il PDF viene rifatto solo se lo svolgimento è cambiato dall'ultimo invio.
  const currentPdfSig = useMemo(() => JSON.stringify({
    student, original: exercise.original, free: freeMode, steps: exercise.steps.map(s => s.expected),
    answers: answers.map(a => `${a.value}|${a.attempts}|${a.revealed ? 1 : 0}|${a.autoCompleted ? 1 : 0}`),
  }), [student, exercise.original, exercise.steps, freeMode, answers]);

  useEffect(() => { localPdfUrlRef.current = localPdfUrl; }, [localPdfUrl]);
  useEffect(() => () => { if (localPdfUrlRef.current) URL.revokeObjectURL(localPdfUrlRef.current); }, []);

  const updateDestinazione = useCallback((value: string) => {
    const cleaned = value.replace(/\r?\n/g, '');
    setDestinazioneInvio(cleaned);
    setShareError('');
    try {
      const trimmed = cleaned.trim().replace(/^mailto:/i, '').trim();
      if (trimmed && isEmailDestination(trimmed)) localStorage.setItem(EMAIL_DESTINAZIONE_KEY, trimmed);
      else if (!trimmed) localStorage.removeItem(EMAIL_DESTINAZIONE_KEY);
    } catch { /* storage non disponibile */ }
  }, []);

  const resetDestinazioneDefault = useCallback(() => {
    setDestinazioneInvio(DEFAULT_SHARE_EMAIL);
    setShareError('');
    try { localStorage.removeItem(EMAIL_DESTINAZIONE_KEY); } catch { /* storage non disponibile */ }
  }, []);

  const isCustomDest = destinazioneInvio.trim().toLowerCase() !== '' && destinazioneInvio.trim().toLowerCase() !== DEFAULT_SHARE_EMAIL.toLowerCase();

  const buildShareLinks = useCallback((destRaw: string, directPdfUrl: string | null) => {
    const trimmed = destRaw.trim() || DEFAULT_SHARE_EMAIL;
    const cleanEmail = (isEmailDestination(trimmed) ? trimmed : DEFAULT_SHARE_EMAIL).replace(/^mailto:/i, '').trim();
    const studentName = `${student.cognome} ${student.nome}`.trim();
    const subject = `${exercise.original.includes(';') ? 'Sistema svolto' : 'Equazione svolta'}${studentName ? ` — ${studentName}` : ''}${student.classe.trim() ? ` (${student.classe.trim()})` : ''}`;
    const lines = [
      'Buongiorno,',
      `invio il PDF dello svolgimento preparato con la ${APP_NAME_SENTENCE}.`,
      studentLine ? `Studente: ${studentLine}` : '',
      directPdfUrl ? `\nLink diretto per aprire e scaricare il PDF:\n${directPdfUrl}` : '\n(Allega il file PDF scaricato dalla pagina dell’app.)',
    ].filter(Boolean);
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(cleanEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    return { gmailUrl, normalizedDest: cleanEmail };
  }, [student.cognome, student.nome, student.classe, studentLine, exercise.original]);

  const shareLinks = useMemo(() => buildShareLinks(destinazioneInvio, pdfPublicUrl), [buildShareLinks, destinazioneInvio, pdfPublicUrl]);

  async function handleDirectSend() {
    if (sendingShare) return;
    setShareError('');
    const targetRaw = destinazioneInvio.trim() || DEFAULT_SHARE_EMAIL;
    if (!destinazioneInvio.trim()) updateDestinazione(DEFAULT_SHARE_EMAIL);
    if (!isEmailDestination(targetRaw)) {
      setShareError(`Inserisci un indirizzo email valido (es. ${DEFAULT_SHARE_EMAIL}).`);
      return;
    }
    const needsRebuild = !pdfPublicUrl || pdfBuiltSig !== currentPdfSig || !localPdfUrl;
    // La scheda va aperta subito, dentro il gesto dell'utente: altrimenti il browser blocca il popup.
    const gmailPopup = needsRebuild ? window.open('about:blank', '_blank') : null;
    setSendingShare(true);
    try {
      let readyPublicUrl = pdfPublicUrl;
      let readyLocalUrl = localPdfUrl;
      if (needsRebuild) {
        const { buildEquationPdfBytes, buildEquationPdfFileName, uint8ArrayToBase64 } = await import('@/lib/equationPdfDoc');
        const bytes = await buildEquationPdfBytes({ student, exercise, answers, reference: referenceExercise });
        const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        const nextBlobUrl = URL.createObjectURL(blob);
        setLocalPdfUrl(prev => { if (prev) URL.revokeObjectURL(prev); return nextBlobUrl; });
        readyLocalUrl = nextBlobUrl;
        readyPublicUrl = null;
        try {
          const res = await aiRequest('/api/share-pdf', { pdfBase64: uint8ArrayToBase64(bytes), fileName: buildEquationPdfFileName(student) }, AbortSignal.timeout(25_000));
          const json = (await res.json().catch(() => ({}))) as { url?: string };
          if (res.ok && typeof json.url === 'string' && json.url.trim()) {
            readyPublicUrl = /^https?:\/\//i.test(json.url) ? json.url : `${window.location.origin}${json.url.startsWith('/') ? '' : '/'}${json.url}`;
          }
        } catch { /* se lo storage cloud non risponde, resta disponibile il PDF locale */ }
        setPdfPublicUrl(readyPublicUrl);
        setPdfBuiltSig(currentPdfSig);
      }
      if (readyPublicUrl) {
        try { await navigator.clipboard.writeText(readyPublicUrl); } catch { /* appunti: solo se consentiti */ }
      }
      if (!readyLocalUrl && !readyPublicUrl) throw new Error('Impossibile preparare il PDF per l’invio.');
      setShareReturnOpen(true);
      const { gmailUrl } = buildShareLinks(targetRaw, readyPublicUrl);
      if (gmailPopup && !gmailPopup.closed) {
        gmailPopup.opener = null;
        gmailPopup.location.replace(gmailUrl);
      } else {
        window.open(gmailUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      if (gmailPopup && !gmailPopup.closed) gmailPopup.close();
      setShareError(err instanceof Error && err.message ? err.message : 'Non riesco a preparare il PDF per l’email. Riprova tra un momento.');
    } finally {
      setSendingShare(false);
    }
  }
  useEffect(() => {
    if (!answers.length || done || feedbackOpen) return;
    const frame = window.requestAnimationFrame(() => {
      const panel = scrollRef.current;
      const next = document.getElementById(`step-${answers.length + 1}`);
      if (!panel || !next) return;
      const delta = next.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
      panel.scrollTo({ top: panel.scrollTop + delta, behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [answers.length, done, feedbackOpen]);
  useEffect(() => {
    if (!feedbackOpen) return;
    scrollRef.current?.scrollTo({top:0,behavior:'auto'});
    feedbackRef.current?.focus({preventScroll:true});
  }, [feedbackOpen]);
  return <><div className="expr-exercise-scroll" ref={scrollRef} tabIndex={0} role="region" aria-label={feedbackOpen ? "Esito finale dell'esercizio" : "Svolgimento dell'equazione: area a scorrimento verticale"}>
    <main className="clone-exercise-content">
      {!feedbackOpen && <div className="clone-student-header">{studentLine}</div>}
      {feedbackOpen ? <section className="clone-feedback-card" aria-labelledby="titolo-esito-finale">
        <div className="clone-party"><PartyPopper size={28} aria-hidden="true"/></div>
        <h1 id="titolo-esito-finale" ref={feedbackRef} tabIndex={-1}>HAI TERMINATO!</h1>
        {freeMode ? <div className="clone-free-summary" data-testid="riepilogo-senza-feedback">
          <p className="clone-feedback-title">SVOLGIMENTO SENZA FEEDBACK IMMEDIATO</p>
          <div className="clone-free-comparison">
            <div className="clone-free-comparison-block"><span className="clone-free-comparison-label">RISULTATO OTTENUTO DAI TUOI CALCOLI</span><FinalSolution exercise={exercise} answers={answers}/></div>
            {referenceExercise && <div className="clone-free-comparison-block"><span className="clone-free-comparison-label">SOLUZIONE MATEMATICA ESATTA</span><FinalSolution exercise={referenceExercise}/></div>}
          </div>
        </div> : answers.length ? (hasAutoCompleted ? <p>Esercizio completato automaticamente: tutto lo svolgimento è pronto nel PDF.</p> : null) : <p>Questo percorso non richiede calcoli aggiuntivi.</p>}
        <button type="button" className="clone-download" onClick={() => setPdfError(openEquationPdf({student, exercise, answers, reference: referenceExercise}) ? '' : 'Non riesco ad aprire il PDF. Consenti l’apertura di nuove schede e riprova.')}><FileDown size={21} aria-hidden="true"/> SCARICA PDF</button>
        {pdfError && <p className="clone-feedback" role="alert">{pdfError}</p>}
        {/* Invio del PDF finale per email (come in Mappe Matematica e Fisica): indirizzo predefinito modificabile */}
        <div className="clone-share-block" data-testid="sezione-invio-email-pdf">
          <div className="clone-share-btn-wrap">
            <button type="button" data-testid="direct-send-btn" className="clone-action-main" disabled={sendingShare} onClick={() => void handleDirectSend()}>
              {sendingShare ? <><Loader2 className="clone-loading-icon" size={20} aria-hidden="true"/> PREPARO E INVIO IL PDF…</> : <><Mail size={20} aria-hidden="true"/> INVIA IL PDF PER EMAIL</>}
            </button>
          </div>
          {shareError && <p className="clone-feedback" data-testid="errore-invio-email" role="alert">{shareError}</p>}
          <details data-testid="share-destination-details" className="clone-privacy clone-share-details" onToggle={() => { window.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('ascolto:contenuto-cambiato')); }}>
            <summary data-testid="toggle-share-destination">INDIRIZZO EMAIL DESTINATARIO</summary>
            <div className="clone-audio-box clone-share-box">
              <div className="clone-share-label-row">
                <label htmlFor="destinazione-invio" className="clone-box-label clone-share-label"><Mail size={18} aria-hidden="true"/><span>INDIRIZZO EMAIL DESTINATARIO</span></label>
                {isCustomDest && <button type="button" data-testid="reset-email-default" onClick={resetDestinazioneDefault} className="clone-share-reset"><RotateCcw size={16} aria-hidden="true"/><span>RIPRISTINA PREDEFINITO</span></button>}
              </div>
              <input id="destinazione-invio" data-testid="input-email-destinatario" type="email" inputMode="email" autoComplete="email" value={destinazioneInvio} onChange={e => updateDestinazione(e.target.value)} placeholder={DEFAULT_SHARE_EMAIL} aria-label="Indirizzo email destinatario" className="clone-field-input clone-natural"/>
            </div>
          </details>
        </div>
        <button type="button" className="clone-review" onClick={() => setFeedbackOpen(false)}>RIVEDI I PASSAGGI</button>
      </section> : <>
        <div className="clone-total-boxes-banner" data-testid="totale-box-ia" role="status">
          {`L'IA HA COSTRUITO ${exercise.original.includes(';') ? 'IL SISTEMA' : "L'EQUAZIONE"} IN ${initialBoxes} BOX IN TOTALE`}
          {freeMode && exercise.steps.length !== initialBoxes && ` · BOX ATTUALI APERTI IN BASE AI TUOI RISULTATI: ${exercise.steps.length}`}
        </div>
        {freeMode && <div className="clone-free-mode-pill" data-testid="modalita-senza-feedback">MODALITÀ SENZA FEEDBACK IMMEDIATO · AMMETTE ANCHE RISULTATI ERRATI</div>}
        {exercise.freeUnavailable && <div className="clone-long-notice" role="note" data-testid="modalita-libera-non-disponibile">
          <p className="clone-long-notice-title">SVOLGIMENTO SENZA FEEDBACK NON DISPONIBILE PER QUESTA EQUAZIONE</p>
          <p className="clone-long-notice-text">Per questo tipo di equazione i box si svolgono con il feedback immediato: l’app ti aiuta a correggere ogni calcolo prima di proseguire.</p>
        </div>}
        {freeMode && exercise.freeFallbackFrom !== undefined && <p className="clone-small" role="note" data-testid="avviso-percorso-originale">Dal box {exercise.freeFallbackFrom + 1} i passaggi seguono il percorso originale perché il risultato scritto non permette di ricalcolarli.</p>}
        <h1 className="clone-original-title">{exercise.original.includes(';') ? 'IL SISTEMA DA RISOLVERE' : "L'EQUAZIONE DA RISOLVERE"}</h1>
        <div className="clone-original-equation"><div className="clone-formula-scroll"><MathFormula latex={equationToLatex(exercise.original)} label={exercise.original.includes(';') ? `Sistema. ${exercise.original.split(';').map((row,i)=>`${['Prima equazione','Seconda equazione','Terza equazione','Quarta equazione'][i] || `Equazione ${i+1}`}: ${row.trim()}`).join('. ')}` : exercise.original}/></div></div>
        {initialBoxes > MAX_RECOMMENDED_BOXES && (
          <div className="clone-long-notice" role="note" data-testid="avviso-oltre-15-box" aria-label={`Avviso percorso lungo: ${initialBoxes} box di calcolo`}>
            <p className="clone-long-notice-title">
              ATTENZIONE: QUESTA {exercise.original.includes(';') ? 'SOLUZIONE' : 'EQUAZIONE'} HA {initialBoxes} BOX DI CALCOLO (PIÙ DI {MAX_RECOMMENDED_BOXES})
            </p>
            <p className="clone-long-notice-text">
              Procedi con calma, un passo alla volta: puoi usare la calcolatrice oppure il pulsante COMPLETA ESERCIZIO.
            </p>
          </div>
        )}
        {aiStatus && <p className="clone-ai-status" role="status">{aiStatus}</p>}
        <p className="sr-only">{answers.length} passaggi completati su {exercise.steps.length}.</p>
        <div className="clone-steps">{exercise.steps.slice(0, Math.min(exercise.steps.length, answers.length+1)).map((step,i) => <StepCard key={i} step={step} index={i+1} answer={answers[i]} original={exercise.original} equationProgress={equationPills[i]} preBoxPill={preBoxPills[i]} coach={(step as Step & { coach?: string }).coach} freeMode={freeMode} onConfirm={answer => {
          if (freeMode) {
            // Nessun feedback: se il risultato differisce, i box successivi si ricalcolano dal valore scritto.
            const outcome = applyFreeAnswer(exercise, answers.slice(0, i), i, answer.value, domain);
            if (outcome.exercise !== exercise) setExercise(outcome.exercise);
            setAnswers(previous => previous.length === i ? [...previous, { ...answer, attempts: 1, revealed: false }] : previous);
            return;
          }
          setAnswers(previous => previous.length === i ? [...previous, answer] : previous);
        }} onCompleteAll={completeEntireExercise}/>)}</div>
        {done && <section className="clone-final"><h2>{freeMode ? 'RISULTATO OTTENUTO DAI TUOI CALCOLI' : 'RISULTATO FINALE'}</h2>{!!exercise.finalGuide?.length && <div className="clone-step-guidance" aria-label="Conclusione del percorso">{exercise.finalGuide.map((guide,i)=><div className="clone-guidance-item" key={`${i}-${guide.text}`}><p><BoxInstructionText text={guide.text}/></p>{guide.latex && <div className="clone-formula-scroll clone-box-formula" role="region" tabIndex={0} aria-label="Trasformazione conclusiva: scorri se necessario"><MathFormula latex={guide.latex}/></div>}</div>)}</div>}<FinalSolution exercise={exercise} answers={answers}/><button type="button" className="clone-button primary" onClick={() => setFeedbackOpen(true)}>CONTINUA</button></section>}
      </>}
    </main>
    <ShareReturnPanel open={shareReturnOpen} destination={shareLinks.normalizedDest} sharePdfUrl={pdfPublicUrl} localPdfUrl={localPdfUrl} pdfName={pdfName} gmailUrl={shareLinks.gmailUrl} exerciseLabel={studentLine || undefined} onClose={() => setShareReturnOpen(false)}/>
  </div></>;
}

function Body() {
  const [page, setPage] = useState<Page>(0);
  const [student, setStudent] = useState<Student>({nome:'',cognome:'',data:'',classe:''});
  const [notation, setNotation] = useState('');
  const [domain, setDomain] = useState<SolutionDomain>('real');
  const [boxMode, setBoxMode] = useState<'' | 'guided' | 'free'>('');
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [buildBusy, setBuildBusy] = useState(false);
  const [buildError, setBuildError] = useState('');
  const [buildStatus, setBuildStatus] = useState('');
  const [aiStatus, setAiStatus] = useState('');
  const [loaded, setLoaded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Un risultato asincrono riferito a una scrittura precedente non deve
  // riproporre un errore né avviare l'esercizio dopo una nuova modifica.
  const inputRevision = useRef(0);
  const clearBuildError = useCallback(() => { inputRevision.current += 1; setBuildError(''); }, []);
  const inputValue = useCallback((value: string) => {setNotation(value); clearBuildError();}, [clearBuildError]);

  useEffect(() => {
    // I campi SSR sono già modificabili. Se il client arriva lentamente,
    // leggi quello che la persona ha scritto PRIMA di ripristinare la
    // sessione: non può essere sovrascritto dai dati salvati o dalla data.
    const draft: Partial<Student> = {};
    for (const field of ['nome', 'cognome', 'data', 'classe'] as const) {
      const input = rootRef.current?.querySelector<HTMLInputElement>(`[data-student-field="${field}"]`);
      if (input?.value) draft[field] = input.value;
    }
    const hasDraft = Object.keys(draft).length > 0;
    try {
      const key = sessionStorageKey();
      if (window.self !== window.top && !ripresaRichiesta()) {
        // La cornice Blogger riassegna lo stesso URL quando si preme Ricarica.
        // Una nuova navigazione dell'iframe è quindi un nuovo percorso: elimina
        // il lavoro salvato e mostra sempre la prima pagina. Se invece la pagina del
        // blog è stata riaperta con «indietro» (la cornice aggiunge «ripresa=1») si
        // prosegue qui sotto e il calcolo riprende esattamente da dove era.
        if (key) sessionStorage.removeItem(key);
        cancellaBozza();
        setStudent(restoredStudent(null, draft));
        setLoaded(true);
        return;
      }
      const current=key ? sessionStorage.getItem(key) : null;
      // La vecchia chiave è letta soltanto fuori dalla cornice e MAI rimossa:
      // i dati precedenti restano disponibili anche se occorre ricominciare.
      const raw=current || (window.self===window.top ? sessionStorage.getItem(LEGACY_NUMERIC_KEY) || sessionStorage.getItem(LEGACY_SESSION_KEY) : null);
      if (raw) {
        const data = JSON.parse(raw) as {page?:Page;student?:Student;notation?:string;domain?:SolutionDomain;boxMode?:'' | 'guided' | 'free';exercise?:Exercise;answers?:Answer[];feedbackOpen?:boolean;aiStatus?:string};
        if (data.boxMode === 'guided' || data.boxMode === 'free') setBoxMode(data.boxMode);
        setStudent(restoredStudent(data.student, draft));
        if (typeof data.notation === 'string') setNotation(data.notation);
        const savedDomain=data.domain==='complex'?'complex':'real';setDomain(savedDomain);
        let restored=false;
        if (data.exercise?.steps && Array.isArray(data.exercise.steps) && Array.isArray(data.answers)) {
          try {
            const hasLegacyPassiveStep=data.exercise.steps.some(s=>/(?:^|·\s*)(?:Coefficiente\s+[abc]|Coefficiente\s+della\s+(?:x|funzione)|Coefficiente\s+del\s+(?:seno|coseno))$/i.test(s.title));
            const alreadyNumeric=data.exercise.numericPathVersion===NUMERIC_PATH_VERSION&&!hasLegacyPassiveStep;
            const next=alreadyNumeric ? refreshSavedPills(data.exercise,savedDomain) : toNumericExercise(buildEquation(data.exercise.original,savedDomain));
            const restoredAnswers=alreadyNumeric ? restoreNumericAnswers(next,data.answers) : data.exercise.numericPathVersion
              ? migrateOldNumericAnswers(data.exercise,next,data.answers) : migrateAnswers(data.exercise,next,data.answers);
            setExercise(next);setAnswers(restoredAnswers);if(data.feedbackOpen===true&&restoredAnswers.length===next.steps.length)setFeedbackOpen(true);restored=true;
            if(!alreadyNumeric && data.page===2) setAiStatus('Il percorso è stato aggiornato. I passaggi compatibili sono stati mantenuti; il percorso precedente resta nella sessione originale.');
          } catch {
            if(data.page===2)setBuildError('Il percorso precedente è conservato nella sessione originale, ma questa forma non è ancora disponibile con soli calcoli numerici. Modifica l’equazione o ricomincia.');
          }
        }
        // Se si è iniziato a scrivere nella schermata iniziale non spostare
        // la persona su una pagina vecchia mentre sta inserendo i dati.
        if (!hasDraft && data.page===1) setPage(1);
        if (!hasDraft && data.page===2) setPage(restored?2:1);
        if (typeof data.aiStatus === 'string' && data.exercise?.numericPathVersion===NUMERIC_PATH_VERSION) setAiStatus(data.aiStatus);
      } else setStudent(restoredStudent(null, draft));
    } catch {setStudent(restoredStudent(null, draft));}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { const key = sessionStorageKey(); if (key) sessionStorage.setItem(key, JSON.stringify({page,student,notation,domain,boxMode,exercise,answers,aiStatus,...(feedbackOpen?{feedbackOpen:true}:{})})); } catch { /* lo svolgimento rimane nella pagina */ }
  }, [loaded,page,student,notation,domain,boxMode,exercise,answers,feedbackOpen,aiStatus]);
  // ASCOLTO: una nuova risposta o la schermata finale cambiano il contenuto visibile; la lettura in corso
  // si ferma da sola (come in Lingue Facili) invece di continuare a leggere il vecchio contenuto.
  useEffect(() => { window.dispatchEvent(new Event('ascolto:contenuto-cambiato')); }, [answers.length, feedbackOpen, boxMode]);
  useEffect(() => {
    if (page !== 0 || window.self !== window.top) return;
    document.documentElement.classList.add('lf-welcome-top');
    return () => document.documentElement.classList.remove('lf-welcome-top');
  }, [page]);
  useEffect(() => {
    if (page === 0 || window.self !== window.top) return;
    const root = document.documentElement, visual = window.visualViewport;
    const update = () => root.style.setProperty('--expr-visible-height', `${Math.floor(visual?.height ?? window.innerHeight)}px`);
    update(); visual?.addEventListener('resize', update); window.addEventListener('resize', update);
    return () => {visual?.removeEventListener('resize', update); window.removeEventListener('resize', update); root.style.removeProperty('--expr-visible-height');};
  }, [page]);

  /** Modalità libera: attiva solo dove i box successivi si sanno ricalcolare dai risultati dell'utente. */
  function freeFlags(built: Exercise): Pick<Exercise, 'allowWrongAnswers' | 'freeUnavailable'> {
    if (boxMode !== 'free') return {};
    return freeModeSupported(built) ? { allowWrongAnswers: true } : { freeUnavailable: true };
  }

  async function startExercise(value: string) {
    if (buildBusy) return;
    const revisionAtStart = inputRevision.current;
    setBuildError(''); setBuildStatus('IL MOTORE PREPARA I PASSAGGI…');
    let built: Exercise;
    try { built = buildNumericalEquation(value, domain); }
    catch (error) {setBuildStatus(''); setBuildError(error instanceof Error ? error.message : 'Questa equazione non è ancora verificabile.'); return;}
    setBuildBusy(true);
    setBuildStatus('L’IA PREPARA L’ESERCIZIO; IL MOTORE CONTROLLA I PASSAGGI…');
    try {
      const steps = built.steps.map(({title,prompt,formula,kind}) => ({title,prompt,formula,kind}));
      // Anche percorsi lunghi restano sotto i limiti del servizio e il numero
      // delle chiamate simultanee è limitato. L'ordine dei box non cambia.
      const batchSize = 24, batchConcurrency = 3, tags:string[] = [];
      for(let start=0; start<steps.length; start+=batchSize*batchConcurrency) {
        const batches=Array.from({length:batchConcurrency},(_,i)=>steps.slice(start+i*batchSize,start+(i+1)*batchSize)).filter(batch=>batch.length);
        const reviewed=await Promise.all(batches.map(async batch => {
          const response=await aiRequest('/api/ai/prepara',{equation:value,steps:batch},AbortSignal.timeout(60_000));
          const json=await response.json() as {tags?:string[];error?:string};
          if(!response.ok||!Array.isArray(json.tags)||json.tags.length!==batch.length)throw new Error(json.error||'L’IA non riesce a preparare il percorso. Riprova.');
          return json.tags;
        }));
        tags.push(...reviewed.flat());
      }
      if (inputRevision.current !== revisionAtStart) return;
      built = {...built, ...freeFlags(built), initialStepsCount: built.steps.length, steps:built.steps.map((step,i) => ({...step, coach: approvedCoach(step, tags[i])}))};
      setNotation(value); setExercise(built); setAnswers([]); cancellaBozza(); setFeedbackOpen(false); setAiStatus(''); setPage(2);
      window.scrollTo({top:0,behavior:'auto'});
    } catch {
      if (inputRevision.current !== revisionAtStart) return;
      // Il motore deterministico ha già validato l'equazione e costruito i passaggi:
      // se il servizio IA non risponde, avviamo comunque il percorso in locale.
      const fallbackBuilt: Exercise = {
        ...built,
        ...freeFlags(built),
        initialStepsCount: built.steps.length,
        steps: built.steps.map(step => ({ ...step, coach: approvedCoach(step, localFallbackTag(step)) })),
      };
      setNotation(value);
      setExercise(fallbackBuilt);
      setAnswers([]);
      cancellaBozza();
      setFeedbackOpen(false);
      setAiStatus('Servizio IA non raggiungibile: percorso avviato con il motore matematico locale.');
      setPage(2);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } finally { setBuildBusy(false); setBuildStatus(''); }
  }

  return <div ref={rootRef} className={'equation-widget ' + (page===1 ? 'expr-input-frame' : page===2 ? 'expr-exercise-frame' : 'clone-welcome-frame')} aria-busy={!loaded} data-ready={loaded ? 'true' : 'false'}>
    <AccessibilityToolbar page={page}/>
    {page===0 && <Welcome student={student} setStudent={setStudent} ready={loaded} onEnter={() => {warmAiSession();setPage(1);setBuildError('');}}/>}
    {page===1 && <Suspense fallback={<div className="clone-loading" role="status">PREPARO LA LAVAGNA…</div>}><EquationInput initialNotation={notation} domain={domain} onDomainChange={value => {setDomain(value); clearBuildError();}} boxModeSelection={boxMode} onBoxModeSelectionChange={value => {setBoxMode(value); clearBuildError();}} onNotationChange={inputValue} onInputEdit={clearBuildError} onStart={(value) => void startExercise(value)} onBack={() => {clearBuildError();setPage(0);}} buildBusy={buildBusy} buildError={buildError} buildStatus={buildStatus}/></Suspense>}
    {page===2 && exercise && <ExercisePage key={exercise.original} exercise={exercise} setExercise={setExercise} domain={domain} student={student} answers={answers} setAnswers={setAnswers} feedbackOpen={feedbackOpen} setFeedbackOpen={setFeedbackOpen} aiStatus={aiStatus}/>}

  </div>;
}
export function EquationClone() {
  useEffect(() => initHeightSync(), []);
  return <AccessibilityProvider><Body/></AccessibilityProvider>;
}

