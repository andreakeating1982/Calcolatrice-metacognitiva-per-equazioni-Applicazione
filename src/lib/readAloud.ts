/**
 * ASCOLTO — parte pura e DOM della lettura ad alta voce.
 *
 * - Riconosce la lingua di ogni zona dal suo attributo `lang` (it, en, fr, es);
 *   accetta anche i codici a tre lettere (ita, eng, fra, fre, spa) e i locali
 *   con trattino o underscore (it-IT, it_IT) che usano molti telefoni Android.
 * - Normalizza il testo per renderlo naturale in italiano (date, frazioni,
 *   percentuali, sigle) e per tutte le lingue (simboli decorativi, maiuscoli,
 *   lacune ____ → pausa vera).
 * - Costruisce un "piano di lettura": blocchi nell'ordine visivo, ciascuno con
 *   lingua, elemento da evidenziare e pausa iniziale.
 *
 * Il file non dipende da React: le funzioni pure sono provate con vitest,
 * il piano DOM con i test E2E (tests/crop-qa/ascolto-*.e2e.mjs).
 */

import { latexToSpeech, normalizeUnicodeMath, notationToSpeech, numberToItalian } from "@/lib/mathSpeech";

/* ADATTAMENTO AL WIDGET EQUAZIONI (18/12/2026): il motore è IDENTICO a quello della repository
   «Lingue-Facili-Applicazione». Gli innesti specifici (cercare «[EQUAZIONI]») sono:
   - le formule KaTeX si leggono dal loro LaTeX in italiano parlato (non dal testo grafico);
   - i valori matematici mostrati come semplice testo e i campi di notazione si leggono in parole;
   - apici/pedici Unicode, «Δ» e decimali («3,5») diventano parole;
   - toast e finestre di notifica non fanno parte del contenuto da leggere. */
export type SpeechLanguage = "it" | "en" | "fr" | "es";
export const SPEECH_LANGUAGES: SpeechLanguage[] = ["it", "en", "fr", "es"];

export const SPEECH_LOCALE: Record<SpeechLanguage, string> = {
  it: "it-IT",
  en: "en-US",
  fr: "fr-FR",
  es: "es-ES",
};

/** Velocità: la lingua straniera è un filo più lenta per chi la sta imparando. */
export const SPEECH_RATE: Record<SpeechLanguage, number> = {
  it: 0.95,
  en: 0.9,
  fr: 0.9,
  es: 0.9,
};

export const SPEECH_LANGUAGE_NAME: Record<SpeechLanguage, string> = {
  // [EQUAZIONI] Concordati con «lingua» nell'avviso «non ha una voce per la lingua …».
  it: "italiana",
  en: "inglese",
  fr: "francese",
  es: "spagnola",
};

/** Pausa (ms) tra le due metà di una frase interrotta da una lacuna. */
export const BLANK_PAUSE_MS = 600;
/** Separatore invisibile: segna una lacuna nel testo da leggere. */
export const PAUSE_MARK = "\u2063";

const LANGUAGE_CODES: Record<string, SpeechLanguage> = {
  it: "it",
  ita: "it",
  en: "en",
  eng: "en",
  fr: "fr",
  fra: "fr",
  fre: "fr",
  es: "es",
  spa: "es",
};

/** it, it-IT, it_IT, ITA, ita-ITA, en-GB, eng, fr-CA, fra, spa-ESP … → lingua. */
export function speechLanguageOf(code: string | null | undefined): SpeechLanguage | null {
  const primary = (code || "").trim().toLowerCase().split(/[-_]/)[0];
  return LANGUAGE_CODES[primary] ?? null;
}

function languageOf(value: string | null | undefined, fallback: SpeechLanguage): SpeechLanguage {
  return speechLanguageOf(value) ?? fallback;
}

/* ------------------------------------------------------------------ */
/* Scelta della voce                                                    */
/* ------------------------------------------------------------------ */

export interface VoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

const PREFERRED_LOCALES: Record<SpeechLanguage, string[]> = {
  it: ["it-it"],
  en: ["en-gb", "en-us"],
  fr: ["fr-fr"],
  es: ["es-es"],
};

/** Voce migliore per la lingua: naturale/neurale, di marca nota, locale giusto. */
export function pickVoice<T extends VoiceLike>(voices: readonly T[], language: SpeechLanguage): T | null {
  const matching = voices.filter(voice => speechLanguageOf(voice.lang) === language);
  if (!matching.length) return null;
  const score = (voice: T) => {
    const name = voice.name.toLowerCase();
    const locale = voice.lang.toLowerCase().replace("_", "-");
    let value = 0;
    if (/natural|neural|online|premium|enhanced|studio|wavenet/.test(name)) value += 6;
    if (/google|microsoft|apple|siri/.test(name)) value += 3;
    if (/espeak|festival|flite|compact|robot|novelty/.test(name)) value -= 8;
    const preferred = PREFERRED_LOCALES[language].indexOf(locale);
    if (preferred === 0) value += 3;
    else if (preferred > 0) value += 2;
    if (voice.localService) value += 1;
    if (voice.default) value += 0.5;
    return value;
  };
  return [...matching].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Testo naturale                                                       */
/* ------------------------------------------------------------------ */

const IT_MONTHS = [
  "gennaio",
  "febbraio",
  "marzo",
  "aprile",
  "maggio",
  "giugno",
  "luglio",
  "agosto",
  "settembre",
  "ottobre",
  "novembre",
  "dicembre",
];

/** Sigle da lasciare maiuscole (il motore le sillaba), le altre diventano parole. */
const KEEP_UPPERCASE = new Set([
  "TV", "UK", "USA", "UE", "PC", "DVD", "CD", "WC", "OK", "ID", "DNA", "FBI", "CIA", "NBA", "UFO", "SMS", "GPS", "USB", "CEO",
]);

const AMPERSAND: Record<SpeechLanguage, string> = { it: " e ", en: " and ", fr: " et ", es: " y " };
const PERCENT: Record<SpeechLanguage, string> = { it: " per cento", en: " percent", fr: " pour cent", es: " por ciento" };

/** Normalizza un blocco di testo per la sintesi vocale della lingua indicata. */
export function speechText(raw: string, language: SpeechLanguage): string {
  let text = raw.replace(/\u00a0/g, " ");
  // Un titolo TUTTO MAIUSCOLO (anche con «E», «A», «O» isolate) va letto in minuscolo.
  const allCaps = /\p{Lu}{2,}/u.test(text) && !/\p{Ll}/u.test(text);

  // Lacune ____ → pausa vera (non "trattino basso").
  text = text.replace(/_{2,}/g, ` ${PAUSE_MARK} `);

  // Simboli e frecce decorative non vanno letti.
  text = text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D✓✔✗✘✎✨▸▶►◀◄→←↑↓⇒⇐↵●○◆◇■□★☆]/gu, " ");
  // Puntini, trattini lunghi e puntini mediani diventano una breve pausa.
  text = text.replace(/\s*[·•]\s*/g, ", ").replace(/\s+[–—]\s+/g, ", ").replace(/…+|\.{3,}/g, ", ");
  text = text.replace(/&/g, AMPERSAND[language]);

  if (language === "it") {
    // [EQUAZIONI] Apici/pedici Unicode («x²», «t₁»), radici e «Δ» scritti come simboli diventano parole.
    text = normalizeUnicodeMath(text).replace(/Δ/g, " delta ");
    // [EQUAZIONI] Notazione scritta nel testo semplice: «x^2» → «x al quadrato»; «t1» → «t 1» (il motore legge «t uno»).
    text = text.replace(/\b[A-Za-z0-9]+\^\{?-?\d+\}?/g, value => latexToSpeech(value));
    text = text.replace(/\b([A-Za-z])([0-9])\b/g, "$1 $2");
    text = text.replace(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/g, (match, day: string, month: string, year: string) => {
      const name = IT_MONTHS[Number(month) - 1];
      const d = Number(day);
      return name && d >= 1 && d <= 31 ? `${d} ${name} ${year}` : match;
    });
    // [EQUAZIONI] Nel riferimento «1/5» è un contatore («1 su 5»); qui l'app non ha contatori «N/M», mentre le frazioni
    // scritte nel testo sono frequenti («y = 1/3»): si legge «1 fratto 3», come nelle formule. Una data a tre parti
    // (anche impossibile) resta com'è.
    text = text.replace(/\b(\d+)\s*\/\s*(\d+)\b(\/\d+)?/g, (match, a: string, b: string, rest?: string) =>
      rest ? match : `${a} fratto ${b}`
    );
    // [EQUAZIONI] Decimali: «3,5» → «tre virgola cinque».
    text = text.replace(/\b\d+[,.]\d+\b/g, value => numberToItalian(value));
    text = text
      .replace(/\bIA\b/g, "intelligenza artificiale")
      .replace(/\bPDF\b/g, "pi di effe")
      .replace(/\bOCR\b/g, "o ci erre")
      .replace(/\bDSA\b/g, "di esse a")
      .replace(/\bBES\b/g, "bi e esse")
      .replace(/\bMB\b/g, "megabyte")
      .replace(/\bes\.\s*/gi, "per esempio ");
  }
  text = text.replace(/(\d)\s*%/g, `$1${PERCENT[language]}`);

  // MAIUSCOLO → minuscolo: i motori vocali sillabano le parole tutte maiuscole.
  text = allCaps
    ? text.toLocaleLowerCase(SPEECH_LOCALE[language])
    : text.replace(/\p{Lu}{2,}/gu, word => (KEEP_UPPERCASE.has(word) ? word : word.toLocaleLowerCase(SPEECH_LOCALE[language])));

  return text
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,;])(\s*[,;])+/g, "$1")
    .replace(/^[\s,;:]+/, "")
    .trim();
}

/** Divide un blocco in segmenti brevi (molti motori vocali si bloccano oltre ~15 s). */
export function splitForSpeech(text: string, max = 140): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const out: string[] = [];
  let rest = clean;
  while (rest.length > max) {
    const window = rest.slice(0, max + 1);
    const cut = bestCut(window, max);
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out.filter(Boolean);
}

function bestCut(window: string, max: number): number {
  const lastIndex = (pattern: RegExp) => {
    const matches = [...window.matchAll(pattern)];
    const last = matches[matches.length - 1];
    return last && last.index !== undefined ? last.index + last[0].trimEnd().length : -1;
  };
  const floor = Math.floor(max * 0.4);
  // [EQUAZIONI] Una formula lunga e senza punteggiatura si interrompe PRIMA di «uguale», «più» o «meno»
  // (una pausa naturale) oppure DOPO una parentesi, una frazione o una radice chiuse: mai a metà di una parentesi.
  for (const pattern of [
    /[.!?]["'»”’)]*\s/g, /[;:]\s/g, /,\s/g,
    /\s(?=uguale\s)/g, /\s(?=(?:più|meno)\s)/g, /(?:parentesi tonda chiusa|fine frazione|fine radice)(?=\s)/g,
  ]) {
    const index = lastIndex(pattern);
    if (index >= floor) return index;
  }
  const space = window.lastIndexOf(" ", max);
  return space > 0 ? space : max;
}

/** Stima grossolana (ms) della durata di un blocco, per il controllo di blocco motore. */
export function estimateSpeechMs(text: string, language: SpeechLanguage): number {
  return Math.round((text.length * 85) / SPEECH_RATE[language]);
}

/* ------------------------------------------------------------------ */
/* Piano di lettura dal DOM                                             */
/* ------------------------------------------------------------------ */

export interface ReadingBlock {
  text: string;
  language: SpeechLanguage;
  /** Elemento da evidenziare mentre il blocco viene letto. */
  element: HTMLElement | null;
  /** Pausa (ms) prima del blocco: dove la frase continua dopo una lacuna. */
  pauseBefore: number;
}

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CANVAS", "SVG", "IFRAME", "VIDEO", "AUDIO", "TEMPLATE", "IMG"]);
const BLOCK_TAGS = new Set([
  "DIV", "P", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "SECTION", "ARTICLE", "HEADER", "MAIN", "FOOTER", "NAV", "ASIDE",
  "UL", "OL", "TABLE", "THEAD", "TBODY", "TR", "TD", "TH", "BR", "HR", "FORM", "FIELDSET", "LEGEND", "DETAILS", "SUMMARY",
]);
const INLINE_DISPLAYS = new Set(["inline", "inline-block", "inline-flex", "inline-grid", "inline-table", "contents", "ruby"]);
const BLANK_LABEL = /^spazio(?:\s+\d+)?\s+da\s+completare$/i;
const LEADING_SYMBOLS = /^[\s\p{Extended_Pictographic}\uFE0F\u200D✓✔✗✘✎✨▸▶►]+/u;

function isHidden(el: HTMLElement, style: CSSStyleDeclaration): boolean {
  return (
    el.hidden ||
    el.hasAttribute("inert") ||
    el.getAttribute("aria-hidden") === "true" ||
    el.classList.contains("sr-only") ||
    style.display === "none" ||
    style.visibility === "hidden" ||
    style.visibility === "collapse" ||
    style.contentVisibility === "hidden"
  );
}

/**
 * Finestra modale aperta e visibile (role="dialog" con aria-modal="true").
 * Finché c'è, ASCOLTO legge solo lei: la pagina sotto è oscurata e non
 * raggiungibile. Le finestre Radix (ritaglio, avvisi) non hanno aria-modal e
 * restano gestite come prima.
 */
export function openModalDialog(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'));
  for (let i = dialogs.length - 1; i >= 0; i--) {
    const dialog = dialogs[i];
    if (!isHidden(dialog, window.getComputedStyle(dialog))) return dialog;
  }
  return null;
}

/** Elemento "a blocchi" più vicino al nodo, da evidenziare durante la lettura. */
function highlightTarget(node: Node, root: HTMLElement): HTMLElement | null {
  let el: HTMLElement | null = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
  while (el && el !== root && el !== document.body && el !== document.documentElement) {
    const display = window.getComputedStyle(el).display;
    if (display !== "inline" && display !== "contents") return el;
    el = el.parentElement;
  }
  return null;
}

/* [EQUAZIONI] Lettura delle formule ---------------------------------------------------------- */

/** Formula KaTeX letta in italiano parlato, dal suo LaTeX (annotation); in mancanza, dal testo grafico. */
function formulaSpeech(katex: HTMLElement): string {
  try {
    const latex = katex.querySelector(".katex-mathml annotation")?.textContent?.trim() || "";
    if (latex) {
      const spoken = latexToSpeech(latex).replace(/\s+/g, " ").trim();
      if (spoken) return spoken;
    }
  } catch {
    /* si ripiega sul testo grafico */
  }
  const visual = katex.querySelector<HTMLElement>(".katex-html");
  return (visual?.innerText || visual?.textContent || "").replace(/\s+/g, " ").trim();
}

/** Notazione digitata o mostrata dall'app → parole; se non si riesce, il testo com'è (mai un errore). */
function notationSpeech(value: string): string {
  try {
    const spoken = notationToSpeech(value).replace(/\s+/g, " ").trim();
    return spoken || value;
  } catch {
    return value;
  }
}

/** Testo leggibile di un elemento (pulsanti compresi) con le formule KaTeX già in parole e senza nascosti. */
function spokenContent(root: HTMLElement): string {
  let out = "";
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.textContent || "";
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    if (SKIP_TAGS.has(el.tagName.toUpperCase()) || isHidden(el, window.getComputedStyle(el))) return;
    if (el.classList.contains("katex")) {
      out += ` ${formulaSpeech(el)} `;
      return;
    }
    el.childNodes.forEach(visit);
  };
  visit(root);
  return out;
}

/** Campi che contengono una notazione matematica (non un nome, una data o un contatore). */
const MATH_FIELD = /notazione|espressione|valore da tastiera|risposta|equazione|formula/i;

/** Valore matematico mostrato come semplice testo (font monospazio, senza figli), non come KaTeX. */
function isMathValue(el: HTMLElement): boolean {
  if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || !el.classList.contains("font-mono") || el.children.length) return false;
  const value = (el.textContent || "").trim();
  return !!value && /\d/.test(value) && /[\d,./⁄^√∛∜·*:()+\-⁰¹²³⁴⁵⁶⁷⁸⁹]|per/i.test(value);
}

/**
 * Raccoglie SOLO quanto è visibile adesso: titoli, testi, campi con il loro
 * valore, pulsanti e scelte con il loro stato. Non include traduzioni chiuse,
 * la barra di accessibilità, campi file/password né contenuti nascosti.
 */
export function buildReadingPlan(requestedRoot: HTMLElement = document.body): ReadingBlock[] {
  // Con una finestra modale aperta si legge solo la finestra.
  const root = requestedRoot === document.body ? (openModalDialog() ?? requestedRoot) : requestedRoot;
  const blocks: ReadingBlock[] = [];
  let text = "";
  let language: SpeechLanguage = "it";
  let target: HTMLElement | null = null;

  const flush = () => {
    const parts = speechText(text, language).split(PAUSE_MARK);
    parts.forEach((part, index) => {
      const clean = part.replace(/^[\s,;:]+|[\s,;:]+$/g, "").trim();
      if (!clean || !/[\p{L}\p{N}]/u.test(clean)) return;
      blocks.push({
        text: clean,
        language,
        element: target,
        pauseBefore: index > 0 && blocks.length ? BLANK_PAUSE_MS : 0,
      });
    });
    text = "";
    target = null;
  };
  const append = (value: string, lang: SpeechLanguage, node: Node) => {
    if (!value) return;
    if (text.trim() && language !== lang) flush();
    language = lang;
    if (!target && value.trim()) target = highlightTarget(node, root);
    text += value;
  };
  const announce = (value: string, lang: SpeechLanguage, node: Node) => {
    flush();
    append(value, lang, node);
    flush();
  };

  const walk = (node: Node, inherited: SpeechLanguage) => {
    if (node.nodeType === Node.TEXT_NODE) {
      append(node.textContent || "", inherited, node);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    if (SKIP_TAGS.has(el.tagName.toUpperCase()) || el.getAttribute("role") === "toolbar" || el.hasAttribute("data-tts-skip") || el.hasAttribute("data-sonner-toaster")) return;
    const style = window.getComputedStyle(el);
    if (isHidden(el, style)) return;
    const lang = languageOf(el.getAttribute("lang"), inherited);

    // [EQUAZIONI] Soluzione mostrata volontariamente («MOSTRA SOLUZIONE»): letta in parole, mai prima.
    if (el.getAttribute("data-testid") === "soluzione-calcolatrice") {
      const value = (el.textContent || "").trim();
      if (value) {
        announce("Soluzione in formato calcolatrice.", "it", el);
        announce(notationSpeech(value), "it", el);
      }
      return;
    }
    // [EQUAZIONI] Valori matematici mostrati come testo semplice (non KaTeX).
    if (isMathValue(el)) {
      announce(notationSpeech((el.textContent || "").trim()), "it", el);
      return;
    }

    // Campi di testo: etichetta in italiano e valore nella lingua dichiarata.
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      const input = el as HTMLInputElement;
      if (["hidden", "file", "password", "radio", "checkbox", "button", "submit", "range"].includes(input.type)) return;
      const rawLabel =
        input.getAttribute("aria-label")?.trim() ||
        input.labels?.[0]?.textContent?.trim() ||
        input.getAttribute("placeholder")?.trim() ||
        "di testo";
      announce(`Campo ${speechText(rawLabel, "it")}.`, "it", el);
      const value = input.value.trim();
      // [EQUAZIONI] Un campo di notazione matematica si legge in parole, gli altri (nome, data…) come sono.
      if (value) announce(MATH_FIELD.test(rawLabel) ? notationSpeech(value) : value, languageOf(input.dataset.ttsValueLang, lang), el);
      else announce("Vuoto.", "it", el);
      return;
    }
    if (el.tagName === "SELECT") {
      const selected = (el as unknown as HTMLSelectElement).selectedOptions[0]?.textContent?.trim();
      if (selected) announce(selected, lang, el);
      return;
    }

    // Gruppo di parole (riordino): una sola frase con pause, senza "Pulsante" per parola.
    const joinLabel = el.dataset.ttsJoin;
    if (joinLabel) {
      const words = Array.from(el.querySelectorAll<HTMLElement>("[data-tts-label]"))
        .filter(word => !isHidden(word, window.getComputedStyle(word)))
        .map(word => (word.dataset.ttsLabel || "").trim())
        .filter(Boolean);
      if (words.length) {
        announce(joinLabel, "it", el);
        announce(words.join(el.dataset.ttsJoinSep ?? ", "), lang, el);
        return;
      }
    }

    // Etichette che aprono la scelta di un file: si comportano come pulsanti.
    if (el.tagName === "LABEL") {
      const file = el.querySelector<HTMLInputElement>("input[type=file]");
      if (file) {
        const label = (el.textContent || file.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
        if (label) {
          announce("Pulsante.", "it", el);
          announce(label, lang, el);
          if (file.disabled || el.getAttribute("aria-disabled") === "true") announce("Non disponibile.", "it", el);
        }
        return;
      }
    }

    // Pulsanti, collegamenti e controlli.
    if (el.tagName === "BUTTON" || el.tagName === "A" || el.getAttribute("role") === "button") {
      // [EQUAZIONI] Se il pulsante contiene una formula KaTeX, si legge la formula in parole (non il testo grafico doppio).
      const raw = el.dataset.ttsLabel || el.getAttribute("aria-label") || spokenContent(el) || el.getAttribute("title") || "";
      const label = raw.replace(LEADING_SYMBOLS, "").replace(/\s+/g, " ").trim();
      if (!label) return;
      const role = el.dataset.ttsRole;
      const status = el.getAttribute("data-answer-status");
      if (role === "option") announce(`Opzione ${el.dataset.ttsIndex ?? ""}.`.replace(" .", "."), "it", el);
      else if (role !== "plain") announce(el.tagName === "A" ? "Collegamento." : "Pulsante.", "it", el);
      announce(label, lang, el);
      if (status === "correct") announce("Risposta giusta.", "it", el);
      else if (status === "wrong") announce("Risposta sbagliata.", "it", el);
      else if (status === "chosen") announce("Risposta scelta.", "it", el);
      else if (el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-selected") === "true") announce("Attivo.", "it", el);
      else if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") {
        if (!role) announce("Non disponibile.", "it", el);
      }
      return;
    }

    // La lacuna è una pausa nella frase straniera: la risposta non si legge e
    // la voce non cambia a metà della stessa frase.
    if (BLANK_LABEL.test(el.getAttribute("aria-label") || "") || el.hasAttribute("data-tts-pause")) {
      append(` ${PAUSE_MARK} `, lang, el);
      return;
    }
    if (el.classList.contains("katex")) {
      // [EQUAZIONI] La formula si legge dal suo LaTeX, in italiano parlato.
      const spoken = formulaSpeech(el);
      if (spoken) append(` ${spoken} `, lang, el);
      return;
    }

    // Un riquadro <details> chiuso espone solo il suo titolo (summary).
    const children =
      el.tagName === "DETAILS" && !(el as HTMLDetailsElement).open
        ? Array.from(el.children).filter(child => child.tagName === "SUMMARY")
        : Array.from(el.childNodes);
    const block = BLOCK_TAGS.has(el.tagName.toUpperCase()) || !INLINE_DISPLAYS.has(style.display);
    if (block) flush();
    for (const child of children) walk(child, lang);
    if (block) flush();

    // Scelte a schede (radio/checkbox nascosti): annuncia solo quella selezionata.
    if (el.tagName === "LABEL") {
      const control = el.querySelector<HTMLInputElement>("input[type=radio], input[type=checkbox]");
      if (control?.checked) announce("Selezionata.", "it", el);
    }
  };

  walk(root, "it");
  flush();
  return blocks;
}
