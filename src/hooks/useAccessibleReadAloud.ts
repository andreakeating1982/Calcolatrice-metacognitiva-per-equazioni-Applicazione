import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  SPEECH_LANGUAGES,
  SPEECH_LANGUAGE_NAME,
  SPEECH_LOCALE,
  SPEECH_RATE,
  buildReadingPlan,
  estimateSpeechMs,
  pickVoice,
  splitForSpeech,
  type ReadingBlock,
  type SpeechLanguage,
} from "@/lib/readAloud";

/**
 * ASCOLTO — lettura sequenziale e affidabile di tutte le pagine.
 *
 * Cosa fa:
 *  - legge nell'ordine visivo i testi visibili, i campi con il loro valore e
 *    i pulsanti; l'interfaccia è letta in italiano, le zone didattiche con la
 *    lingua dichiarata dall'attributo lang (inglese, francese, spagnolo);
 *  - una sola voce per lingua durante tutta la lettura, scelta tra quelle del
 *    dispositivo (naturali/neurali per prime);
 *  - evidenzia il blocco che sta leggendo e lo porta in vista;
 *  - le lacune ____ diventano una vera pausa, senza leggere la risposta;
 *  - si difende dai difetti dei motori: cancellazioni spurie dopo cancel(),
 *    eventi onend mancanti, motore bloccato, voci caricate in ritardo,
 *    codici lingua a tre lettere (ita, fra, spa …) e voce non disponibile;
 *  - se qualcosa non va lo dice (toast) invece di restare muta.
 *
 * Non ci sono chiamate a server o all'IA: usa solo le voci del dispositivo.
 */

type Voices = Record<SpeechLanguage, SpeechSynthesisVoice | null>;
interface Session {
  id: number;
  blocks: ReadingBlock[];
  index: number;
  voices: Voices;
  failures: number;
}

const MARK_ATTRIBUTE = "data-lf-reading";

function unmark(element: HTMLElement | null) {
  element?.removeAttribute(MARK_ATTRIBUTE);
}

function reveal(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const height = window.innerHeight || document.documentElement.clientHeight;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const scroll = () => element.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  if (!(rect.top >= 72 && rect.bottom <= height - 32)) {
    scroll();
    return;
  }
  // [EQUAZIONI] Nella cornice (iframe della pagina Blogger) la finestra del frame può essere più alta di quella che
  // l'utente vede: il blocco è «in vista» per il frame ma non per l'utente. Il browser sa dire se è visibile nella
  // finestra VERA (anche tra siti diversi): se non lo è, si porta il blocco al centro e scorre anche la pagina ospite.
  if (window.self === window.top || typeof IntersectionObserver === "undefined") return;
  const observer = new IntersectionObserver(entries => {
    observer.disconnect();
    const entry = entries[entries.length - 1];
    if (entry && element.isConnected && entry.intersectionRatio < 0.95) scroll();
  });
  observer.observe(element);
}

export function useAccessibleReadAloud() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const [speaking, setSpeaking] = useState(false);
  const session = useRef<Session | null>(null);
  const generation = useRef(0);
  const watchTimer = useRef<number | null>(null);
  const gapTimer = useRef<number | null>(null);
  const marked = useRef<HTMLElement | null>(null);
  const cachedVoices = useRef<SpeechSynthesisVoice[]>([]);
  const warnedLanguages = useRef<Set<SpeechLanguage>>(new Set());

  const clearTimers = () => {
    if (watchTimer.current !== null) window.clearTimeout(watchTimer.current);
    if (gapTimer.current !== null) window.clearTimeout(gapTimer.current);
    watchTimer.current = null;
    gapTimer.current = null;
  };

  const mark = (element: HTMLElement | null) => {
    if (marked.current === element) return;
    unmark(marked.current);
    marked.current = element && element.isConnected ? element : null;
    if (!marked.current) return;
    const rect = marked.current.getBoundingClientRect();
    // Un contenitore enorme (quasi tutta la pagina) non va evidenziato: sarebbe rumore.
    if (rect.height < (window.innerHeight || 800) * 0.7) marked.current.setAttribute(MARK_ATTRIBUTE, "true");
    reveal(marked.current);
  };

  const end = () => {
    clearTimers();
    unmark(marked.current);
    marked.current = null;
    session.current = null;
    setSpeaking(false);
  };

  // Le voci di molti browser arrivano in ritardo: tienile pronte prima del clic.
  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const refresh = () => {
      const list = synth.getVoices();
      if (list.length) cachedVoices.current = list;
    };
    refresh();
    synth.addEventListener?.("voiceschanged", refresh);
    return () => synth.removeEventListener?.("voiceschanged", refresh);
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    generation.current++;
    end();
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* il motore può essere già fermo */
    }
  }, [supported]);

  // Contenuto cambiato (risposta data, traduzione aperta…): non leggere più il vecchio.
  useEffect(() => {
    window.addEventListener("ascolto:contenuto-cambiato", stop);
    return () => {
      window.removeEventListener("ascolto:contenuto-cambiato", stop);
      generation.current++;
      clearTimers();
      unmark(marked.current);
      if (supported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          /* niente da fermare */
        }
      }
    };
  }, [stop, supported]);

  const fail = (id: number, message: string) => {
    if (session.current?.id !== id) return;
    generation.current++;
    end();
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* già fermo */
    }
    toast.error(message);
  };

  const speakAt = (id: number, index: number, skipPause = false) => {
    const current = session.current;
    if (!current || current.id !== id) return;
    clearTimers();
    if (index >= current.blocks.length) {
      end();
      return;
    }
    current.index = index;
    const block = current.blocks[index];
    mark(block.element);
    if (!skipPause && block.pauseBefore > 0) {
      gapTimer.current = window.setTimeout(() => speakAt(id, index, true), block.pauseBefore);
      return;
    }
    utter(id, index, 0);
  };

  const utter = (id: number, index: number, attempt: number) => {
    const current = session.current;
    if (!current || current.id !== id) return;
    const block = current.blocks[index];
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(block.text);
    const voice = current.voices[block.language];
    utterance.lang = voice?.lang || SPEECH_LOCALE[block.language];
    if (voice) utterance.voice = voice;
    utterance.rate = SPEECH_RATE[block.language];
    utterance.pitch = 1;
    utterance.volume = 1;

    const startedAt = Date.now();
    let started = false;
    let done = false;
    let lastActivity = startedAt;
    const alive = () => !done && session.current?.id === id && session.current.index === index;
    const advance = () => {
      if (!alive()) return;
      done = true;
      current.failures = 0;
      speakAt(id, index + 1);
    };
    const retry = (delay: number, dropVoice = false) => {
      done = true;
      if (dropVoice) current.voices[block.language] = null;
      clearTimers();
      gapTimer.current = window.setTimeout(() => utter(id, index, attempt + 1), delay);
    };

    utterance.onstart = () => {
      started = true;
      lastActivity = Date.now();
    };
    utterance.onboundary = () => {
      lastActivity = Date.now();
    };
    utterance.onmark = utterance.onboundary;
    utterance.onend = advance;
    utterance.onerror = event => {
      if (!alive()) return;
      const error = event.error as string;
      if (error === "canceled" || error === "interrupted") {
        // Lo Stop dell'utente azzera la sessione prima di arrivare qui. Una
        // cancellazione "da sola" è tipica di alcuni browser mobili subito dopo
        // cancel()/speak(): riprova due volte prima di arrendersi.
        if (attempt < 2) retry(200 * (attempt + 1));
        else {
          done = true;
          fail(id, "La lettura è stata interrotta dal dispositivo. Tocca di nuovo Ascolto.");
        }
        return;
      }
      if (error === "not-allowed") {
        done = true;
        fail(id, "Il browser ha bloccato l'audio. Tocca di nuovo Ascolto per riprendere.");
        return;
      }
      if ((error === "language-unavailable" || error === "voice-unavailable") && attempt < 2) {
        // La voce scelta non funziona: lascia decidere al browser in base alla lingua.
        retry(120, true);
        return;
      }
      done = true;
      current.failures++;
      if (current.failures >= 3) {
        fail(id, "La lettura vocale non risponde: controlla il volume e le voci installate nel dispositivo.");
        return;
      }
      speakAt(id, index + 1);
    };

    try {
      synth.speak(utterance);
    } catch {
      done = true;
      fail(id, "Non riesco ad avviare la lettura vocale su questo dispositivo.");
      return;
    }

    // Guardiano per i motori che non inviano onend o che si bloccano.
    const limit = estimateSpeechMs(block.text, block.language) + 9000;
    const watch = () => {
      if (!alive()) return;
      const now = Date.now();
      const idle = !synth.speaking && !synth.pending;
      if (now - startedAt > limit) {
        done = true;
        try {
          synth.cancel();
        } catch {
          /* nulla da annullare */
        }
        current.failures++;
        if (current.failures >= 3) fail(id, "La lettura vocale non risponde: controlla il volume e le voci installate nel dispositivo.");
        else speakAt(id, index + 1);
        return;
      }
      // Motore fermo senza onend: passa al blocco successivo.
      if (idle && now - Math.max(startedAt, lastActivity) > (started ? 1200 : 1800)) {
        advance();
        return;
      }
      watchTimer.current = window.setTimeout(watch, 500);
    };
    if (watchTimer.current !== null) window.clearTimeout(watchTimer.current);
    watchTimer.current = window.setTimeout(watch, 500);
  };

  const toggle = useCallback(() => {
    if (!supported) {
      toast.error("La lettura ad alta voce non è disponibile su questo browser. Prova con Chrome, Edge o Safari aggiornati.");
      return;
    }
    if (session.current) {
      stop();
      return;
    }
    const synth = window.speechSynthesis;
    const plan = buildReadingPlan(document.body);
    const blocks = plan.flatMap(block =>
      splitForSpeech(block.text).map((text, index) => ({ ...block, text, pauseBefore: index === 0 ? block.pauseBefore : 0 }))
    );
    if (!blocks.length) {
      toast.info("In questa pagina non c'è testo da leggere.");
      return;
    }

    // Voce fissa per lingua; se il dispositivo non ne ha una, decide il browser.
    const listed = synth.getVoices();
    const voices = listed.length ? listed : cachedVoices.current;
    if (listed.length) cachedVoices.current = listed;
    const chosen = Object.fromEntries(SPEECH_LANGUAGES.map(language => [language, pickVoice(voices, language)])) as Voices;
    if (voices.length) {
      const used = new Set(blocks.map(block => block.language));
      for (const language of used) {
        if (!chosen[language] && !warnedLanguages.current.has(language)) {
          warnedLanguages.current.add(language);
          toast.info(`Questo dispositivo non ha una voce per la lingua ${SPEECH_LANGUAGE_NAME[language]}: userò la voce predefinita del browser.`);
        }
      }
    }

    const id = ++generation.current;
    const busy = synth.speaking || synth.pending;
    try {
      if (synth.paused) synth.resume();
      if (busy) synth.cancel();
    } catch {
      /* si prosegue comunque */
    }
    session.current = { id, blocks, index: 0, voices: chosen, failures: 0 };
    setSpeaking(true);
    // Dopo un cancel() alcuni motori ignorano un speak() immediato.
    if (busy) gapTimer.current = window.setTimeout(() => speakAt(id, 0), 150);
    else speakAt(id, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported, stop]);

  return { speaking, supported, toggle, stop };
}
