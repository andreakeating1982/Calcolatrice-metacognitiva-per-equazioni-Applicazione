import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { MathDrawCanvas, type Stroke } from '@/components/MathDrawCanvas';
import { useMathRecognition } from '@/hooks/useMathRecognition';
import { useRecorder } from '@/hooks/useRecorder';
import { finalizePiece } from '@/lib/recognizePiece';
import {
  canCheckInkMonomial,
  canCheckInkPolynomial,
  canCheckInkValue,
  normalizeInkValue,
  prefetchHandwritingWithAi,
  readHandwritingWithAi,
} from '@/lib/handwritingInk';
import { stripSpuriousFractionMinus } from '@/lib/inkSigns';
import { aiRequest, warmAiSession } from '@/lib/aiRequest';
import { spokenBoxAnswer } from '@/lib/spokenEquation';
import CalculatorPanel from '@/components/CalculatorPanel';
import { MathFormula } from '@/components/EquationMath';
import { equationToLatex } from '@/lib/equationNotationLatex';
import { keyboardAnswerNotation } from '@/lib/keyboardAnswer';
import type { InkBias } from '@/lib/handwritingPrompt';
import { aggiornaBozza, leggiBozza } from '@/lib/ripresaCalcolo';

/** Interfaccia della lavagna originale; il controllo resta quello esatto di equazioni.ts. */
export default function EquationCanvasAnswer({
  index,
  expected,
  complex = false,
  monomial = false,
  polynomial = false,
  freeMode = false,
  onTry,
  onReveal,
  onCompleteAll,
  onEdit,
  canRefundInkAttempt = false,
  onRefundInkAttempt,
}: {
  index: number;
  expected: string;
  complex?: boolean;
  monomial?: boolean;
  polynomial?: boolean;
  /** Svolgimento autonomo: nessuna soluzione mostrata e nessun completamento automatico. */
  freeMode?: boolean;
  onTry: (value: string, source?: 'keyboard' | 'ink') => void;
  onReveal: () => void;
  onCompleteAll?: () => void;
  onEdit: () => void;
  canRefundInkAttempt?: boolean;
  onRefundInkAttempt?: () => void;
}) {
  // Bozza del box salvata prima di un eventuale cambio di pagina del blog (testo, tratti a mano, soluzione mostrata).
  const [bozza0] = useState(() => leggiBozza(index, expected));
  const [strokes, setStrokes] = useState<Stroke[]>(() => (Array.isArray(bozza0?.strokes) ? bozza0.strokes : []));
  const [eraser, setEraser] = useState(false);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(() => !!bozza0?.text?.trim());
  const [text, setText] = useState(() => (typeof bozza0?.text === 'string' ? bozza0.text : ''));
  const [message, setMessage] = useState('');
  const [show, setShow] = useState(() => !freeMode && bozza0?.show === true);
  useEffect(() => {
    const timer = setTimeout(() => aggiornaBozza(index, expected, { text, strokes, show }), 250);
    return () => clearTimeout(timer);
  }, [index, expected, text, strokes, show]);
  const [calc, setCalc] = useState(false);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [audioPanel, setAudioPanel] = useState(false);
  const [spoken, setSpoken] = useState('');
  const [convertingAudio, setConvertingAudio] = useState(false);

  const activeRecognition = useRef(false);
  const revision = useRef(0);
  const mounted = useRef(false);
  const spokenTextareaRef = useRef<HTMLTextAreaElement>(null);
  const seenAuto = useRef<{ spoken: string } | null>(null);

  const { recognize, isLoading } = useMathRecognition();
  const audio = useRecorder({ withNotation: false });

  const busy = isRecognizing || isLoading;
  const audioBusy = audio.requesting || audio.recording || audio.transcribing || convertingAudio;
  // Il verificatore monomiale è usato anche per i prodotti di soli numeri;
  // non chiedere una parte letterale quando il risultato è numerico.
  const monomialWithLetters = monomial && /[xyzti]/i.test(expected);

  const inkBias: InkBias = polynomial ? 'polinomio' : monomial ? 'monomio' : complex ? 'lettera' : 'cifra';

  const micBlockedInFrame = useMemo(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    try {
      if (window.top === window.self) return false;
      const doc = document as Document & {
        permissionsPolicy?: { allowsFeature: (name: string) => boolean };
        featurePolicy?: { allowsFeature: (name: string) => boolean };
      };
      const policy = doc.permissionsPolicy ?? doc.featurePolicy;
      return policy ? !policy.allowsFeature('microphone') : false;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    // Pre-riscalda la sessione anonima IA: il primo riconoscimento parte subito.
    warmAiSession();
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const el = spokenTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(76, el.scrollHeight + 4)}px`;
  }, [spoken, audioPanel]);

  const understandable = useCallback(
    (value: string) =>
      polynomial
        ? canCheckInkPolynomial(value)
        : monomial
          ? canCheckInkMonomial(value)
          : canCheckInkValue(value, complex),
    [polynomial, monomial, complex],
  );

  const normalizeAnswerText = useCallback(
    (value: string) => normalizeInkValue(value, complex || monomial || polynomial),
    [complex, monomial, polynomial],
  );

  const appendAudio = useCallback(
    (result: { spoken: string }) => {
      const recorded = result.spoken.trim();
      if (!recorded) return;
      setSpoken(previous => (previous.trim() ? `${previous.trim()} ${recorded}` : recorded));
      onEdit();
      setMessage('Audio registrato nello specchietto della trascrizione letteraria.');
    },
    [onEdit],
  );

  useEffect(() => {
    const result = audio.autoResult;
    if (!result) {
      seenAuto.current = null;
      return;
    }
    if (seenAuto.current !== result) {
      seenAuto.current = result;
      appendAudio(result);
    }
  }, [audio.autoResult, appendAudio]);

  async function toggleMicrophone() {
    if (audio.requesting || audio.transcribing || convertingAudio) return;
    if (audio.recording) {
      const result = await audio.stopAndTranscribe();
      if (result) appendAudio(result);
    } else {
      await audio.start();
    }
  }

  async function insertSpokenIntoBox() {
    const rawSpoken = spoken.trim();
    if (!rawSpoken || audioBusy) return;
    setMessage('');

    // Prima la conversione locale, immediata; l'IA entra solo se non basta.
    const localRaw = spokenBoxAnswer(rawSpoken);
    let candidate = localRaw ? normalizeAnswerText(localRaw) : '';

    if (!candidate || !understandable(candidate)) {
      setConvertingAudio(true);
      setMessage('CONVERSIONE DEL DETTATO IN NOTAZIONE MATEMATICA…');
      try {
        const res = await aiRequest('/api/ai/parse-spoken', { spoken: rawSpoken }, AbortSignal.timeout(20_000));
        const json = (await res.json().catch(() => ({}))) as { notation?: string };
        if (res.ok && typeof json.notation === 'string' && json.notation.trim()) {
          const aiCandidate = normalizeAnswerText(json.notation.trim());
          if (aiCandidate && !aiCandidate.includes('?')) candidate = aiCandidate;
        }
      } catch {
        /* resta il testo locale già convertito */
      } finally {
        if (mounted.current) setConvertingAudio(false);
      }
    }

    if (!mounted.current) return;
    const finalValue = candidate || rawSpoken;
    revision.current += 1;
    setText(finalValue);
    setEditing(true);
    setSpoken('');
    setAudioPanel(false);
    audio.reset();
    onEdit();
    setMessage('Soluzione inserita dalla dettatura vocale: controlla e premi OK per confermare.');
  }

  async function readLocalInk(currentStrokes: Stroke[]): Promise<string> {
    const local = async (mode: 'expression' | 'number') => {
      const result = await recognize(currentStrokes, mode);
      const piece = finalizePiece(result, currentStrokes);
      return normalizeAnswerText(stripSpuriousFractionMinus(piece, currentStrokes));
    };
    let out = await local('expression');
    if (!complex && !monomial && !polynomial && !understandable(out)) out = await local('number');
    return out;
  }

  /** Avvia la lettura appena il dito o il mouse arriva su RICONOSCI. */
  function primeRecognition() {
    if (!strokes.length || activeRecognition.current || busy) return;
    prefetchHandwritingWithAi(strokes, inkBias);
  }

  async function recognizeAnswer() {
    if (!strokes.length || activeRecognition.current || isLoading) return;
    activeRecognition.current = true;
    const startRevision = revision.current;
    const stillCurrent = () => mounted.current && revision.current === startRevision;
    setIsRecognizing(true);
    setMessage('RICONOSCIMENTO IN CORSO…');
    try {
      // Una sola lettura veloce dei tratti (senza nomi, esercizio o risposta
      // attesa). Il modello locale entra in gioco soltanto se la lettura
      // non è disponibile o non è comprensibile: nessuna attesa in più.
      const ai = await readHandwritingWithAi(strokes, inkBias);
      if (!stillCurrent()) return;
      let raw = '';
      if (ai.status === 'ok') {
        raw = normalizeAnswerText(ai.text);
        if (!understandable(raw)) {
          const localFallback = await readLocalInk(strokes).catch(() => '');
          if (!stillCurrent()) return;
          if (localFallback && understandable(localFallback)) raw = localFallback;
        }
      } else if (ai.status === 'uncertain') {
        setMessage('Non riesco a leggere con sicurezza. Riprova oppure usa la tastiera o il microfono.');
        return;
      } else {
        setMessage('IA non disponibile: uso il riconoscimento locale…');
        raw = await readLocalInk(strokes);
        if (!stillCurrent()) return;
      }
      if (!stillCurrent()) return;
      if (!understandable(raw)) {
        setMessage('Non riesco a leggere con sicurezza. Riprova oppure usa la tastiera o il microfono.');
        return;
      }
      setMessage('');
      setText(raw);
      onTry(raw, 'ink'); // il motore esatto, non l'IA, giudica la risposta
    } catch {
      if (stillCurrent()) setMessage('Riconoscimento non disponibile. Riprova oppure usa la tastiera o il microfono.');
    } finally {
      activeRecognition.current = false;
      if (mounted.current) setIsRecognizing(false);
    }
  }

  function changeText(value: string) {
    revision.current += 1;
    setText(value);
    setMessage('');
    onEdit();
  }

  function toggleSolution() {
    // Blocca subito la lettura se viene nascosto il contenuto letto.
    window.dispatchEvent(new Event('ascolto:contenuto-cambiato'));
    if (!show) onReveal();
    setShow(v => !v);
  }

  function completeAll() {
    window.dispatchEvent(new Event('ascolto:contenuto-cambiato'));
    audio.reset();
    onCompleteAll?.();
  }

  const solutionButton = !freeMode && (
    <button
      type="button"
      className="clone-button primary compact"
      data-testid="mostra-soluzione"
      disabled={busy}
      aria-expanded={show}
      aria-controls={`soluzione-${index}`}
      onClick={toggleSolution}
    >
      {show ? 'NASCONDI SOLUZIONE' : 'MOSTRA SOLUZIONE'}
    </button>
  );
  const completeButton = !freeMode && onCompleteAll && (
    <button
      type="button"
      className="clone-button primary compact"
      data-testid="completa-esercizio"
      disabled={busy}
      onClick={completeAll}
    >
      COMPLETA ESERCIZIO
    </button>
  );

  return (
    <div className="clone-answer" data-testid={`risposta-box-${index}`}>
      <span className="clone-answer-label">INSERISCI IL RISULTATO:</span>
      {complex && <p className="clone-small">Per l’unità immaginaria usa la lettera i. Esempio: 1+2*i.</p>}
      {monomialWithLetters && <p className="clone-small">Scrivi il monomio completo, con il coefficiente e la parte letterale.</p>}
      {polynomial && <p className="clone-small">Scrivi il polinomio completo, con tutti i termini e i loro segni.</p>}
      <div className="clone-answer-canvas">
        <MathDrawCanvas
          strokes={strokes}
          onStrokesChange={next => {
            revision.current += 1;
            setStrokes(next);
            setMessage('');
            onEdit();
          }}
          tool={eraser ? 'erase' : 'write'}
          className="border-0 rounded-none shadow-none ring-0"
          disabled={busy}
          hideWatermark
          onReady={() => setReady(true)}
        />
      </div>
      <div className="clone-answer-tools">
        <button
          type="button"
          className="clone-button primary clone-recognize"
          onPointerEnter={primeRecognition}
          onPointerDown={primeRecognition}
          onClick={() => void recognizeAnswer()}
          disabled={!strokes.length || busy || !ready}
        >
          {busy ? 'RICONOSCIMENTO…' : 'RICONOSCI'}
        </button>
        {(strokes.length > 0 || eraser) && (
          <button type="button" className="clone-button pale" aria-pressed={eraser} disabled={busy} onClick={() => setEraser(v => !v)}>
            {eraser ? '✕ ESCI GOMMA' : 'GOMMA'}
          </button>
        )}
        {strokes.length > 0 && (
          <button
            type="button"
            className="clone-button pale"
            disabled={busy}
            onClick={() => {
              revision.current += 1;
              setStrokes([]);
              setEraser(false);
              setMessage('');
              onEdit();
            }}
          >
            CANCELLA
          </button>
        )}
      </div>
      {canRefundInkAttempt && onRefundInkAttempt && !editing && (
        <div className="clone-answer-tools">
          <button
            type="button"
            className="clone-button pale compact"
            onClick={() => {
              onRefundInkAttempt();
              setEditing(true);
            }}
          >
            ✎ AVEVO SCRITTO UN ALTRO VALORE
          </button>
        </div>
      )}
      {editing ? (
        <>
          <div className="clone-keyboard-row">
            <input
              autoFocus
              type="text"
              value={text}
              disabled={busy}
              onChange={e => changeText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') onTry(text, 'keyboard');
                if (e.key === 'Escape') setEditing(false);
              }}
              placeholder={
                polynomial
                  ? 'Tutti i termini del polinomio'
                  : monomialWithLetters
                    ? 'Coefficiente e parte letterale'
                    : complex
                      ? 'Esempio: 1+2*i'
                      : 'Esempio: 8/3'
              }
              aria-label="Digita il valore da tastiera"
              autoComplete="off"
            />
            <button type="button" className="clone-button primary compact" disabled={busy} onClick={() => onTry(text, 'keyboard')}>
              OK
            </button>
            <button
              type="button"
              className="clone-button pale compact"
              aria-label="Chiudi il campo tastiera"
              disabled={busy}
              onClick={() => setEditing(false)}
            >
              ✕
            </button>
            {!freeMode && (
              <button
                type="button"
                className="clone-button primary compact"
                disabled={busy}
                aria-expanded={show}
                aria-controls={`soluzione-${index}`}
                onClick={toggleSolution}
              >
                {show ? 'NASCONDI SOLUZIONE' : 'MOSTRA SOLUZIONE'}
              </button>
            )}
            {completeButton}
          </div>
          <a
            className="clone-keyboard-guide"
            href="/guida-notazioni-matematiche.pdf"
            download="Guida alla conversione delle notazioni matematiche.pdf"
          >
            ▸ ISTRUZIONI PER SCRIVERE DA TASTIERA
          </a>
        </>
      ) : (
        <div className="clone-answer-actions">
          <button
            type="button"
            className="clone-button primary compact"
            data-testid={`digita-valore-box-${index}`}
            disabled={busy}
            onClick={() => setEditing(true)}
          >
            ✎ DIGITA IL VALORE
          </button>
          <button
            type="button"
            className="clone-button primary compact"
            data-testid={`pulsante-dettatura-box-${index}`}
            aria-expanded={audioPanel}
            aria-controls={`pannello-audio-box-${index}`}
            disabled={busy || convertingAudio}
            onClick={() => {
              audio.reset();
              setAudioPanel(v => !v);
              setMessage('');
              onEdit();
            }}
          >
            <Mic size={16} aria-hidden="true" />
            {audioPanel ? 'CHIUDI DETTATURA VOCALE' : 'DETTATURA VOCALE'}
          </button>
          <button
            type="button"
            className="clone-button primary compact"
            data-testid="calculator-open"
            aria-haspopup="dialog"
            onClick={() => {
              window.open('https://www.desmos.com/scientific?lang=it', '_blank', 'noopener,noreferrer');
              setCalc(true);
            }}
          >
            🧮 CALCOLATRICE SCIENTIFICA
          </button>
          {solutionButton}
          {completeButton}
        </div>
      )}
      {!freeMode && show && (
        <div
          id={`soluzione-${index}`}
          className="clone-solution"
          role="region"
          aria-label="Soluzione e notazione da tastiera"
          data-testid="soluzione-calcolatrice"
          tabIndex={0}
        >
          <div className="clone-solution-math clone-box-formula">
            <MathFormula latex={equationToLatex(expected)} />
          </div>
          <div className="clone-solution-keyboard">
            <span>DA TASTIERA: </span>
            <span data-testid="soluzione-da-tastiera" className="clone-inline-formula">
              {keyboardAnswerNotation(expected)}
            </span>
          </div>
        </div>
      )}

      {/* Pannello DETTATURA VOCALE del box: stessa funzione del microfono della pagina 2. */}
      {audioPanel && (
        <div className="clone-box-mic-section" data-testid={`sezione-microfono-box-${index}`}>
          <section
            className="clone-audio-panel clone-box-audio-panel"
            id={`pannello-audio-box-${index}`}
            data-testid={`pannello-dettatura-box-${index}`}
            aria-label={`Dettatura vocale per il box ${index}`}
          >
            <div className="clone-mic-row">
              <button
                type="button"
                data-testid={`pulsante-microfono-box-${index}`}
                className={'clone-mic ' + (audio.recording ? 'recording' : '')}
                aria-pressed={audio.recording}
                aria-label={audio.recording ? 'Ferma la registrazione e trascrivi' : 'Inizia a registrare dal microfono'}
                disabled={audio.requesting || audio.transcribing || convertingAudio}
                onClick={() => void toggleMicrophone()}
              >
                <Mic size={28} aria-hidden="true" />
              </button>
              <div>
                <p role="status">
                  {audio.requesting
                    ? 'ATTENDO IL PERMESSO DEL MICROFONO…'
                    : audio.transcribing
                      ? 'L’IA STA TRASCRIVENDO IL DETTATO…'
                      : convertingAudio
                        ? 'PREPARO LA SOLUZIONE NEL BOX…'
                        : audio.recording
                          ? 'REGISTRAZIONE IN CORSO: PARLA NEL MICROFONO, POI RIPREMI PER TERMINARE'
                          : 'PREMI IL MICROFONO, DETTA LA SOLUZIONE E RIPREMI QUANDO HAI FINITO'}
                </p>
                {audio.recording && (
                  <p className="clone-small">
                    {audio.elapsed} s / {audio.maxSeconds} s — poi la registrazione si ferma da sola
                  </p>
                )}
              </div>
            </div>

            {audio.error && (
              <div className="clone-input-error" data-testid={`errore-microfono-box-${index}`} role="alert">
                {audio.error}
              </div>
            )}

            {micBlockedInFrame && (
              <p className="clone-mic-frame-warning" role="alert">
                Il microfono è bloccato dai permessi della cornice esterna.{' '}
                <a href={typeof window !== 'undefined' ? window.location.href : '/'} target="_blank" rel="noopener noreferrer">
                  Apri l’app in una nuova scheda
                </a>{' '}
                per usare la dettatura vocale.
              </p>
            )}

            <div className="clone-audio-box" data-testid={`box-trascrizione-letteraria-${index}`}>
              <label htmlFor={`trascrizione-letteraria-box-${index}`} className="clone-box-label">
                TRASCRIZIONE LETTERARIA
              </label>
              <textarea
                ref={spokenTextareaRef}
                id={`trascrizione-letteraria-box-${index}`}
                data-testid={`trascrizione-letteraria-box-${index}`}
                className="clone-spoken-readonly"
                aria-label="Trascrizione letteraria di quanto registrato dal microfono"
                readOnly
                rows={3}
                value={spoken}
                placeholder="Qui comparirà quanto registrato dal microfono."
              />
              <div className="clone-audio-actions">
                <button
                  type="button"
                  data-testid={`inserisci-dettato-box-${index}`}
                  className="clone-button primary compact"
                  disabled={!spoken.trim() || audioBusy}
                  onClick={() => void insertSpokenIntoBox()}
                >
                  ✓ INSERISCI NEL BOX
                </button>
                <button
                  type="button"
                  data-testid={`cancella-dettato-box-${index}`}
                  className="clone-button danger compact"
                  disabled={(!spoken.trim() && !audio.error) || audioBusy}
                  onClick={() => {
                    audio.reset();
                    setSpoken('');
                    setMessage('');
                    onEdit();
                  }}
                >
                  CANCELLA
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      <p className="clone-status" role="status" aria-live="polite">
        {message}
      </p>
      {calc && <CalculatorPanel onClose={() => setCalc(false)} />}
    </div>
  );
}
