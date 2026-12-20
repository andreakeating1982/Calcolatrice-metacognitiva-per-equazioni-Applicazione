import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Keyboard, LoaderCircle, Mic, Upload } from 'lucide-react';
import ChoiceMenu from '@/components/ChoiceMenu';
import { MathDrawCanvas, type Stroke } from '@/components/MathDrawCanvas';
import { CropDialog } from '@/components/CropDialog';
import { useMathRecognition } from '@/hooks/useMathRecognition';
import { useRecorder } from '@/hooks/useRecorder';
import { finalizePiece } from '@/lib/recognizePiece';
import { normalizeHandwritingEquation, prefetchHandwritingWithAi, readHandwritingWithAi } from '@/lib/handwritingInk';
import { normalizeKeyboardDisplayLive, normalizeKeyboardNotation, toDisplayNotation } from '@/lib/keyboardNotation';
import { equationToLatex, MathFormula } from '@/components/EquationMath';
import { aiRequest, warmAiSession } from '@/lib/aiRequest';
import { openFilePicker } from '@/lib/heightSync';
import { normalizePhotoTranscription, photoNeedsSystemCorrection } from '@/lib/photoTranscription';
import type { SolutionDomain } from '@/lib/equazioni';

async function imageData(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(4, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Immagine non disponibile');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  } finally { bitmap.close(); }
}

const BOX_MODE_OPTIONS = [
  { value: '', label: 'SELEZIONA MODALITÀ DI SVOLGIMENTO' },
  { value: 'guided', label: 'CON FEEDBACK IMMEDIATO SUI BOX' },
  { value: 'free', label: 'SENZA FEEDBACK IMMEDIATO (RISPOSTE LIBERE)' },
] as const;
const BOX_MODE_LABEL = BOX_MODE_OPTIONS[0].label;
const DOMAIN_OPTIONS = [
  { value: 'real', label: 'NUMERI REALI (ℝ)' },
  { value: 'complex', label: 'NUMERI COMPLESSI (ℂ)' },
] as const;

export default function EquationInput({ initialNotation, domain, onDomainChange, boxModeSelection, onBoxModeSelectionChange, onNotationChange, onInputEdit, onStart, onBack, buildBusy, buildError, buildStatus }: {
  initialNotation: string;
  domain: SolutionDomain;
  onDomainChange: (value: SolutionDomain) => void;
  boxModeSelection: '' | 'guided' | 'free';
  onBoxModeSelectionChange: (value: '' | 'guided' | 'free') => void;
  onNotationChange: (text: string) => void;
  onInputEdit: () => void;
  onStart: (text: string) => void;
  onBack: () => void;
  buildBusy: boolean;
  buildError: string;
  buildStatus: string;
}) {
  const [pieces, setPieces] = useState<string[]>(() => initialNotation.trim() ? [initialNotation] : []);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [eraser, setEraser] = useState(false);
  const [ready, setReady] = useState(false);
  const [pieceBusy, setPieceBusy] = useState(false);
  const [pieceError, setPieceError] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [audioPanel, setAudioPanel] = useState(false);
  const [spoken, setSpoken] = useState('');
  const [notation, setNotation] = useState('');
  const [parseBusy, setParseBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const uploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const composingNotation = useRef(false);
  // Ogni registrazione è un risultato distinto, anche se contiene le stesse
  // parole della precedente: confronto l'oggetto, non il testo dettato.
  const seenAuto = useRef<{ spoken: string; notation?: string } | null>(null);
  const { recognize, isLoading } = useMathRecognition();
  const audio = useRecorder();
  const joined = pieces.join('');

  useEffect(() => { onNotationChange(joined); }, [joined, onNotationChange]);
  // Pre-riscalda la sessione anonima IA: la prima lettura della grafia parte subito.
  useEffect(() => { warmAiSession(); }, []);

  /** Avvia la lettura IA appena il puntatore arriva su AGGIUNGI PEZZO. */
  function primePiece() {
    if (!strokes.length || pieceBusy) return;
    prefetchHandwritingWithAi(strokes, 'equazione');
  }
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  const choosePhoto = useCallback((file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setPieceError('Scegli una foto JPG, PNG o WEBP.'); return; }
    if (file.size > 18 * 1024 * 1024) { setPieceError('La foto è troppo grande: scegli un file inferiore a 18 MB.'); return; }
    setPieceError(''); setNotice(''); setPhotoUrl(URL.createObjectURL(file));
  }, []);
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const item = Array.from(event.clipboardData?.items ?? []).find(x => x.type.startsWith('image/'));
      const file = item?.getAsFile();
      if (file) { event.preventDefault(); choosePhoto(file); }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [choosePhoto]);

  async function addHand() {
    if (!strokes.length || pieceBusy) return;
    setPieceBusy(true); setPieceError(''); setNotice('');
    try {
      // Come nei box: l’IA legge soltanto l’immagine dei tratti; non riceve
      // nome, classe, equazione attesa o dati della sessione. Il modello
      // locale è una riserva se il servizio non è disponibile.
      const ai = await readHandwritingWithAi(strokes, 'equazione');
      let raw = '', usedLocal = false;
      if (ai.status === 'ok') raw = normalizeHandwritingEquation(ai.text);
      else if (ai.status === 'uncertain') throw new Error('Non riesco a leggere con sicurezza il pezzo. Riprova oppure usa la tastiera.');
      else {
        usedLocal = true;
        setNotice('IA non disponibile: uso il riconoscimento locale.');
        raw = normalizeHandwritingEquation(finalizePiece(await recognize(strokes, 'expression'), strokes));
      }
      if (!raw || raw.includes('?')) throw new Error('Non riesco a leggere il pezzo. Riprova oppure usa la tastiera.');
      setPieces(p => [...p, raw]); setStrokes([]); setEraser(false);
      if (usedLocal) setPieceError('IA non disponibile: ho usato il riconoscimento locale. Controlla e, se necessario, correggi il pezzo.');
      setNotice('Pezzo aggiunto: controlla la trascrizione.');
    } catch (error) { setPieceError(error instanceof Error ? error.message : 'Riconoscimento non disponibile.'); }
    finally { setPieceBusy(false); }
  }

  async function readPhoto(file: File) {
    setPhotoUrl(null); setPhotoBusy(true); setPieceError(''); setNotice('LETTURA DELLA FOTO IN CORSO…');
    try {
      const image = await imageData(file);
      const res = await aiRequest('/api/ai/transcribe', { image, kind: 'photo' }, AbortSignal.timeout(90_000));
      const json = await res.json() as { text?: string; error?: string };
      if (!res.ok || !json.text) throw new Error(json.error || 'L’IA non riesce a leggere la foto. Riprova.');
      const result = normalizePhotoTranscription(json.text);
      if (!result) throw new Error('Non riesco a leggere la foto. Riprova o usa la tastiera.');
      setPieces(p => [...p, result]);
      // Non indovinare dove finisce una riga se il modello ha già unito
      // più equazioni: apri la correzione e chiedi il separatore esplicito.
      if (photoNeedsSystemCorrection(result)) {
        setPieceError('Controlla la foto: premi la matita e separa le equazioni del sistema con un punto e virgola (;).');
      }
      setNotice('');
    } catch (error) { setPieceError(error instanceof Error ? error.message : 'Non riesco a leggere la foto.'); setNotice(''); }
    finally { setPhotoBusy(false); }
  }

  async function analyzeSpoken(value: string) {
    if (!value.trim()) return;
    setPieceError(''); setNotice('');
    setParseBusy(true);
    try {
      const res = await aiRequest('/api/ai/parse-spoken', { spoken: value }, AbortSignal.timeout(60_000));
      const json = await res.json() as { notation?: string; error?: string };
      if (!res.ok || !json.notation) throw new Error(json.error || 'Non riesco a interpretare il testo.');
      setNotation(toDisplayNotation(json.notation));
      onInputEdit();
      setNotice('Controlla la notazione, compreso il segno uguale, prima di continuare.');
    } catch (error) { setPieceError(error instanceof Error ? error.message : 'Analisi non disponibile: usa la tastiera.'); }
    finally { setParseBusy(false); }
  }
  const appendAudio = useCallback((result: { spoken: string; notation?: string }) => {
    setSpoken(previous => previous.trim() ? `${previous.trim()} ${result.spoken.trim()}` : result.spoken.trim());
    const formatted = toDisplayNotation(result.notation ?? "");
    setNotation(previous => previous ? `${previous}${formatted}` : formatted);
    onInputEdit();
    setNotice('Controlla la notazione, compreso il segno uguale, prima di continuare.');
  }, [onInputEdit]);
  useEffect(() => {
    const result = audio.autoResult;
    if (!result) { seenAuto.current = null; return; }
    if (seenAuto.current !== result) { seenAuto.current = result; appendAudio(result); }
  }, [audio.autoResult, appendAudio]);
  async function toggleMicrophone() {
    if (audio.transcribing || parseBusy) return;
    if (audio.recording) {
      const result = await audio.stopAndTranscribe();
      if (result) appendAudio(result);
    } else await audio.start();
  }
  function updateTypedNotation(el: HTMLTextAreaElement) {
    const conv=normalizeKeyboardDisplayLive(el.value,el.selectionStart ?? el.value.length);
    // Aggiorno la selezione nello stesso evento, non al prossimo frame:
    // una digitazione veloce non deve subire un vecchio riposizionamento.
    if(conv.value!==el.value){el.value=conv.value;try{el.setSelectionRange(conv.caret,conv.caret);}catch{/* campo non più disponibile */}}
    setNotation(conv.value);setPieceError('');onInputEdit();
  }
  function addPanelPiece() {
    if (!notation.trim()) return;
    // La normalizzazione non deve troncare la parte dopo il segno =.
    setPieces(p => [...p, normalizeKeyboardNotation(notation)]);
    setNotation(''); setSpoken(''); setAudioPanel(false); audio.reset();
    setNotice('Trascrizione aggiunta come pezzo: controllala nel riquadro in basso.');
    setPieceError('');
  }
  // Anche il contenuto ancora aperto nel pannello segue i pezzi già aggiunti.
  const selected = joined + (audioPanel && notation.trim() ? normalizeKeyboardNotation(notation) : '');
  const busy = buildBusy || pieceBusy || photoBusy || audio.recording || audio.transcribing || parseBusy;

  return <div className="expr-input-page paper-grain" role="region" tabIndex={0} aria-label="Trascrizione dell'equazione: area a scorrimento verticale">
    <header className="clone-input-header"><button type="button" className="clone-back" onClick={onBack}>INDIETRO</button></header>
    <main className="clone-input-content">
      {!audioPanel && <>
        <h1 className="clone-input-title">SCRIVI QUI L'EQUAZIONE</h1>
        {pieces.length > 0 && <div className="clone-pieces" aria-label="Pezzi trascritti">
          {pieces.map((piece, i) => <div className={'clone-piece-row' + (editing === i ? ' clone-piece-row-editing' : '')} key={i}>
            <span className="clone-piece-badge" aria-hidden="true">{i + 1}</span>
            {editing === i ? <><div className="clone-piece-edit">
              <div className="clone-piece-edit-row"><input autoFocus aria-label={`Correggi con la tastiera il pezzo ${i + 1}`} value={editText} onChange={e => {setEditText(e.target.value); setPieceError(''); onInputEdit();}} onKeyDown={e => {if (e.key === 'Enter') { setPieces(p => p.map((x,j) => j === i ? normalizeKeyboardNotation(editText) : x)); setEditing(null); } if (e.key === 'Escape') setEditing(null);}} />
              <button type="button" className="clone-button primary compact" onClick={() => {setPieces(p => p.map((x,j) => j === i ? normalizeKeyboardNotation(editText) : x)); setEditing(null);}}>OK</button>
              <button type="button" className="clone-button pale compact" aria-label={`Annulla la correzione del pezzo ${i + 1}`} onClick={() => setEditing(null)}>✕</button></div>
            </div><a className="clone-keyboard-guide" href="/guida-notazioni-matematiche.pdf" download>▸ ISTRUZIONI PER SCRIVERE DA TASTIERA</a>
            </> : <><div className="clone-piece-display" tabIndex={0} role="region" aria-label={`Pezzo ${i + 1}: scorri per leggere`}><MathFormula latex={equationToLatex(piece)} label={piece}/></div>
              <button type="button" className="clone-icon" aria-label={`Correggi con la tastiera il pezzo ${i + 1}`} onClick={() => {setEditing(i); setEditText(piece);}}>✎</button>
              <button type="button" className="clone-icon" aria-label={`Elimina il pezzo ${i + 1}`} onClick={() => {setPieces(p => p.filter((_,j) => j !== i)); setPieceError('');}}>✕</button></>}
          </div>)}
        </div>}
        <section className="clone-piece-editor" aria-label={`Scrittura a mano del pezzo ${pieces.length + 1}`}>
          <div className="clone-piece-label">PEZZO {pieces.length + 1}</div>
          <div className="clone-piece-canvas"><MathDrawCanvas strokes={strokes} onStrokesChange={s => {setStrokes(s); setPieceError(''); setNotice(''); onInputEdit();}} tool={eraser ? 'erase' : 'write'} hideWatermark onReady={() => setReady(true)} className="border-0 rounded-none" disabled={pieceBusy || isLoading}/></div>
          <div className="clone-piece-actions">
            <button type="button" className="clone-button primary add-piece" onPointerEnter={primePiece} onPointerDown={primePiece} onClick={() => void addHand()} disabled={!strokes.length || pieceBusy || !ready}>{pieceBusy ? 'RICONOSCIMENTO…' : 'AGGIUNGI PEZZO'}</button>
            <div className="clone-piece-minor"><button type="button" className="clone-button pale" aria-pressed={eraser} onClick={() => setEraser(v => !v)} disabled={pieceBusy || (!strokes.length && !eraser)}>{eraser ? '✕ GOMMA' : 'GOMMA'}</button>
            <button type="button" className="clone-button pale" onClick={() => {setStrokes([]); setEraser(false); setPieceError('');}} disabled={pieceBusy || !strokes.length}>CANCELLA</button></div>
          </div>
        </section>
      </>}
      {/* Un solo contenitore: tra i tre pulsanti di inserimento, i due menù e CONFERMA ESERCIZIO c'è sempre lo STESSO spazio (--clone-action-gap). */}
      <div className="clone-action-stack">
        <div className="clone-input-buttons">
          <button type="button" className="clone-action-main" aria-expanded={audioPanel} aria-controls="pannello-audio" onClick={() => {if (audio.recording) audio.reset(); setAudioPanel(v => !v); setPieceError(''); setNotice(''); onInputEdit();}}><Mic size={16} aria-hidden="true"/><Keyboard size={16} aria-hidden="true"/>{audioPanel ? 'CHIUDI LA TRASCRIZIONE' : 'TRASCRIZIONE AUDIO E CON TASTIERA'}</button>
          {!audioPanel && <>
            <button type="button" className="clone-action-main" disabled={photoBusy} onClick={() => openFilePicker(cameraRef.current)}><Camera size={16} aria-hidden="true"/>{photoBusy ? 'LETTURA DELLA FOTO…' : 'SCATTA UNA FOTO DEL TESTO'}</button>
            <button type="button" className="clone-action-main" disabled={photoBusy} onClick={() => openFilePicker(uploadRef.current)}><Upload size={16} aria-hidden="true"/>CARICA UNA FOTO</button>
          </>}
        </div>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={e => {choosePhoto(e.target.files?.[0]); e.currentTarget.value = '';}} />
        <input ref={uploadRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => {choosePhoto(e.target.files?.[0]); e.currentTarget.value = '';}} />
        <CropDialog open={!!photoUrl} imageUrl={photoUrl} onConfirm={f => void readPhoto(f)} onClose={() => setPhotoUrl(null)}/>
        {audioPanel && <section className="clone-audio-panel" id="pannello-audio" aria-label="Trascrizione audio e con tastiera">
          <div className="clone-mic-row">
            <button type="button" className={'clone-mic ' + (audio.recording ? 'recording' : '')} aria-pressed={audio.recording} aria-label={audio.recording ? 'Ferma la registrazione e trascrivi' : 'Inizia a registrare il dettato'} disabled={audio.transcribing || parseBusy} onClick={() => void toggleMicrophone()}><Mic size={28} aria-hidden="true"/></button>
            <div><p role="status">{audio.transcribing ? 'L’IA STA TRASCRIVENDO IL DETTATO…' : audio.recording ? 'REGISTRAZIONE IN CORSO: DETTA L’EQUAZIONE, POI RIPREMI IL MICROFONO PER FERMARTI' : 'PREMI IL MICROFONO, DETTA L’EQUAZIONE E, QUANDO HAI FINITO, PREMI DI NUOVO'}</p>
            {audio.recording && <p className="clone-small">{audio.elapsed} s / {audio.maxSeconds} s — poi la registrazione si ferma da sola</p>}</div>
          </div>
          <div className="clone-audio-box">
            <p className="clone-box-label">1 · TRASCRIZIONE LETTERARIA</p>
            <textarea aria-label="Testo dettato" rows={2} value={spoken} onChange={e => {setSpoken(e.target.value); setPieceError(''); onInputEdit();}} placeholder="Esempio: due x più tre uguale sette"/>
            <div className="clone-audio-actions"><button type="button" className="clone-button primary compact" disabled={!spoken.trim() || parseBusy || audio.transcribing} onClick={() => void analyzeSpoken(spoken)}>ANALIZZA CON IA</button>
            <button type="button" className="clone-button danger compact" onClick={() => {audio.reset(); setSpoken(''); setNotation(''); setPieceError(''); setNotice(''); onInputEdit();}}>CANCELLA</button></div>
            {parseBusy && <p className="clone-small" role="status">ANALISI IA DELLA TRASCRIZIONE IN CORSO…</p>}
          </div>
          <div className="clone-audio-box math-box">
            <p className="clone-box-label">2 · TRASCRIZIONE MATEMATICA</p>
            <div className="clone-math-preview" aria-live="polite" aria-label="Equazione trascritta">{notation ? <MathFormula latex={equationToLatex(notation)} label={notation}/> : <span>QUI PUOI VEDERE LA TRASCRIZIONE MATEMATICA</span>}</div>
            <textarea id="notazione-pannello" aria-label="Notazione da tastiera" aria-describedby="guida-notazione-pannello" rows={2} value={notation}
              onCompositionStart={() => {composingNotation.current=true;}}
              onCompositionEnd={e => {composingNotation.current=false;updateTypedNotation(e.currentTarget);}}
              onChange={e => {if(composingNotation.current){setNotation(e.currentTarget.value);setPieceError('');onInputEdit();}else updateTypedNotation(e.currentTarget);}}
              placeholder="Esempio: 2*x+1=5"/>
            <a id="guida-notazione-pannello" className="clone-keyboard-guide" href="/guida-notazioni-matematiche.pdf" download="Guida alla conversione delle notazioni matematiche.pdf">▸ ISTRUZIONI PER SCRIVERE DA TASTIERA</a>
            <div className="clone-audio-actions"><button type="button" className="clone-button primary compact" disabled={!notation.trim()} onClick={addPanelPiece}>✓ AGGIUNGI COME PEZZO</button>
            <button type="button" className="clone-button danger compact" disabled={!notation.trim()} onClick={() => {setNotation(''); setPieceError(''); onInputEdit();}}>CANCELLA</button></div>
          </div>
          <p className="clone-small clone-ai-note">Audio, foto e scrittura a mano possono essere inviati all’IA per la trascrizione: controlla sempre il risultato.</p>
        </section>}
        {(pieceError || audio.error || buildError) && <div className="clone-input-error" role="alert">{pieceError || audio.error || buildError}</div>}
        {notice && <p className="sr-only" role="status">{notice}</p>}
        <div className="clone-mode-control" data-testid="sezione-insieme-soluzioni">
          <ChoiceMenu id="insieme-soluzioni-select" testId="select-insieme-soluzioni" title="INSIEME DELLE SOLUZIONI"
            options={DOMAIN_OPTIONS} value={domain} disabled={busy} describedBy="insieme-soluzioni-scelta" onChange={value => onDomainChange(value === 'complex' ? 'complex' : 'real')}/>
          {/* 19/12/2026: il titolo del pulsante è fisso (senza «reali»/«complessi»): la scelta attuale resta annunciata ai lettori di schermo, anche nel menù di riserva. */}
          <span id="insieme-soluzioni-scelta" className="sr-only" data-testid="insieme-soluzioni-scelta">Scelta attuale: {DOMAIN_OPTIONS.find(option => option.value === domain)?.label ?? ''}</span>
        </div>
        <div className="clone-mode-control" data-testid="sezione-modalita-box">
          <ChoiceMenu id="modalita-svolgimento-select" testId="select-modalita-box" title={BOX_MODE_LABEL} shownLabel={boxModeSelection ? `MODALITÀ: ${BOX_MODE_OPTIONS.find(option => option.value === boxModeSelection)?.label ?? ''}` : BOX_MODE_LABEL} options={BOX_MODE_OPTIONS} value={boxModeSelection} disabled={busy}
            describedBy={boxModeSelection ? 'modalita-nota' : undefined} onChange={value => onBoxModeSelectionChange(value === 'guided' || value === 'free' ? value : '')}/>
        </div>
        {boxModeSelection !== '' && <p id="modalita-nota" data-testid="spiegazione-modalita-box" className="clone-mode-explanation">
          {boxModeSelection === 'free'
            ? <><strong>Svolgimento autonomo:</strong> l’app non mostra subito se il conto è giusto o sbagliato e prosegue con i risultati che inserisci. Disponibile per le equazioni di primo e secondo grado.</>
            : <><strong>Svolgimento guidato:</strong> l’app controlla ogni box e ti aiuta a correggere prima di aprire il box successivo.</>}
        </p>}
        {/* 19/12/2026: ultimo pulsante nello STESSO stile degli altri (stessa larghezza, altezza e carattere), marrone più scuro come CONFERMA ESERCIZIO della calcolatrice per proporzioni. */}
        <button type="button" className="clone-action-main clone-confirm-exercise" data-testid="costruisci-esercizio" disabled={!selected.trim() || busy} onClick={() => onStart(selected)} aria-label="CONFERMA ESERCIZIO">CONFERMA ESERCIZIO</button>
      </div>
      {buildBusy && <div className="clone-build-status" role="status" aria-live="polite">
        <span className="clone-build-status-title">L'IA STA COSTRUENDO L'ESERCIZIO</span>
        <div className="clone-build-status-message"><LoaderCircle className="clone-loading-icon" size={16} aria-hidden="true"/><span>{buildStatus || 'PREPARO E VERIFICO IL PERCORSO…'}</span></div>
        <div className="clone-build-progress" aria-hidden="true"><div/></div>
      </div>}
      {!audioPanel && joined && <div className="clone-transcription" role="status" aria-live="polite"><span>CONTROLLA PRIMA DI CONFERMARE</span><div className="clone-formula-scroll"><MathFormula latex={equationToLatex(joined)} label={joined}/></div></div>}
      <a className="clone-scope-download" href="/tipologie-supportate-e-limiti.pdf" download="Tipologie supportate e limiti - Widget equazioni.pdf" aria-label="Scarica il PDF: tipologie supportate e limiti"><span className="clone-scope-marker" aria-hidden="true">▸</span><span>TIPOLOGIE SUPPORTATE E LIMITI</span></a>
    </main>
  </div>;
}

