import { appNotationToLatex } from "@/lib/appNotationLatex";
import { normalizeKeyboardNotation } from "@/lib/keyboardNotation";
import { canonicalizePeriodicNotation } from "@/lib/periodicNotation";

/**
 * Formule e numeri letti in ITALIANO PARLATO (Text-to-Speech) — 18/12/2026.
 *
 * Questo file contiene SOLO la parte matematica dell'ascolto, spostata qui dal vecchio
 * `hooks/useReadAloud.ts` senza cambiarne il comportamento:
 *  - `latexToSpeech`: «3x^{4}» → «3 x alla quarta», frazioni «fratto», radici «radice quadrata di»…
 *    (nessun comando LaTeX viene pronunciato, nessun calcolo viene svolto);
 *  - `notationToSpeech`: la notazione digitata o mostrata dall'app (es. «3x^2+1») → parole;
 *  - `normalizeUnicodeMath`: apici e pedici Unicode («x²», «t₁») → parole;
 *  - `numberToItalian`: decimali («3,5» → «tre virgola cinque»).
 *
 * Il MOTORE di lettura (coda sequenziale, voci, evidenziazione, difese dai difetti dei browser) è ora
 * lo stesso della repository «Lingue-Facili-Applicazione»: `lib/readAloud.ts` +
 * `hooks/useAccessibleReadAloud.ts`, che usano queste funzioni per le formule KaTeX e per i campi.
 */

// ────────────────────────────────────────────────────────────────────────────
// Conversione LaTeX → italiano parlato
// ────────────────────────────────────────────────────────────────────────────

const IT_NUMBERS: Record<number, string> = {
  0: "zero", 1: "uno", 2: "due", 3: "tre", 4: "quattro", 5: "cinque",
  6: "sei", 7: "sette", 8: "otto", 9: "nove", 10: "dieci", 11: "undici",
  12: "dodici", 13: "tredici", 14: "quattordici", 15: "quindici",
  16: "sedici", 17: "diciassette", 18: "diciotto", 19: "diciannove",
  20: "venti", 30: "trenta", 40: "quaranta", 50: "cinquanta",
  60: "sessanta", 70: "settanta", 80: "ottanta", 90: "novanta",
};

export function integerToItalian(n: number): string {
  if (n < 0) return "meno " + integerToItalian(-n);
  if (n < 20) return IT_NUMBERS[n] ?? String(n);
  if (n < 100) {
    const tens = Math.floor(n / 10) * 10;
    const units = n % 10;
    let word = IT_NUMBERS[tens] ?? String(tens);
    if (units === 0) return word;
    if (units === 1 || units === 8) word = word.slice(0, -1);
    const unitWord = units === 3 ? "tré" : IT_NUMBERS[units] ?? String(units);
    return word + unitWord;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rest = n % 100;
    const h = hundreds === 1 ? "cento" : (IT_NUMBERS[hundreds] ?? String(hundreds)) + "cento";
    return rest === 0 ? h : h + integerToItalian(rest);
  }
  if (n < 1000000) {
    const thousands = Math.floor(n / 1000);
    const rest = n % 1000;
    const t = thousands === 1 ? "mille" : integerToItalian(thousands) + "mila";
    return rest === 0 ? t : t + integerToItalian(rest);
  }
  // Numeri ancora più grandi: lettura a cifre separate (raro nell'app).
  return String(n);
}

export function numberToItalian(numStr: string): string {
  const s = numStr.trim();
  if (s === "") return "";
  if (/[.,]/.test(s)) {
    const [intPart, decPart] = s.split(/[.,]/);
    const intWords = integerToItalian(parseInt(intPart || "0", 10));
    const decWords = (decPart || "")
      .split("")
      .map((d) => IT_NUMBERS[Number(d)] ?? d)
      .join(" ");
    return intWords + " virgola " + decWords;
  }
  const n = parseInt(s, 10);
  if (!isNaN(n)) return integerToItalian(n);
  return s;
}

/** Converte una data "gg/mm/aaaa" in italiano parlato (es. "01/09/2026" → "primo settembre duemilaventisei"). */
export function formatDateItalian(value: string): string | null {
  const m = value.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const year = parseInt(m[3], 10);
  if (month < 1 || month > 12) return null;
  const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const dayWord = day === 1 ? "primo" : integerToItalian(day);
  return `${dayWord} ${MONTHS[month - 1]} ${integerToItalian(year)}`;
}

function exponentToItalian(arg: string): string {
  const t = arg.trim();
  const n = /^-?\d+$/.test(t) ? Number(t) : NaN;
  if (!isNaN(n)) {
    // (25/10, punto 5) ESPONENTI NEGATIVI: x^{-2} → «x alla meno due»
    // (prima il meno veniva perso/garbuglio con integerToItalian(-n))
    if (n < 0) {
      const ass: Record<number, string> = {
        1: "uno", 2: "due", 3: "tre", 4: "quattro", 5: "cinque",
        6: "sei", 7: "sette", 8: "otto", 9: "nove", 10: "dieci",
      };
      return "alla meno " + (ass[-n] ?? integerToItalian(-n));
    }
    const map: Record<number, string> = {
      0: "alla zero", 1: "alla prima", 2: "al quadrato", 3: "al cubo",
      4: "alla quarta", 5: "alla quinta", 6: "alla sesta", 7: "alla settima",
      8: "all'ottava", 9: "alla nona", 10: "alla decima",
    };
    if (map[n]) return map[n];
    return "alla " + integerToItalian(n);
  }
  // (25/10, punto 5) ESPONENTE FRAZIONARIO (9^(1/2) nel nuovo flusso:
  // LaTeX 9^{\tfrac{1}{2}}) → «alla uno fratto due» (prima usciva
  // «alla tfrac uno due» con il comando grezzo)
  if (t === "\\square") return "elevato a esponente da trovare";
  const fracM = t.match(/^\\[dt]?frac\{(-?\d+)\}\{(\d+)\}$/);
  if (fracM) {
    const num = numberToItalian(fracM[1]);
    const den = numberToItalian(fracM[2]);
    return `alla ${num} fratto ${den}`;
  }
  return "alla " + latexToSpeech(t);
}

function subscriptToItalian(arg: string): string {
  const t = arg.trim();
  const n = parseInt(t, 10);
  if (!isNaN(n)) return IT_NUMBERS[n] ?? t;
  return t;
}

/** Converte una stringa LaTeX in italiano parlato.
 *  (25/10, punto 5) esportata per i test. */
export function latexToSpeech(latex: string): string {
  let s = canonicalizePeriodicNotation(latex)
    .replace(/\\(?:text)?color\s*\{[^}]*\}/gi, "")
    .replace(/\{,\}/g, ",")
    .replace(/\\(?:left|right|displaystyle|textstyle)\b/gi, "")
    .replace(/\\[,;:!]|\\\s|\\quad|\\qquad/gi, " ")
    .trim();
  if (!s) return "";

  let i = 0;
  const n = s.length;
  const SETS: Record<string, string> = {
    R: "numeri reali", Z: "numeri interi", C: "numeri complessi",
    Q: "numeri razionali", N: "numeri naturali",
  };

  function parseExpr(stopAtBrace = false): string {
    let out = "";
    while (i < n) {
      const c = s[i];

      if (c === "\\") {
        i++;
        if (s[i] === "\\") {
          i++;
          while (i < n && /\s/.test(s[i])) i++;
          if (s[i] === "[") {
            while (i < n && s[i] !== "]") i++;
            if (s[i] === "]") i++;
          }
          out += ". ";
          continue;
        }
        let cmd = "";
        while (i < n && /[a-zA-Z]/.test(s[i])) { cmd += s[i]; i++; }
        while (i < n && /\s/.test(s[i])) i++;

        if (cmd === "begin" || cmd === "end") {
          const env = s[i] === "{" ? readRawGroup().trim() : "";
          if (cmd === "begin" && env === "cases") out += " sistema: ";
          else if (cmd === "end" && env === "cases") out += ". fine sistema. ";
          else if (cmd === "end") out += ". ";
          if (cmd === "begin" && s[i] === "{") readRawGroup(); // es. \begin{array}{cc}
        } else if (cmd === "dfrac" || cmd === "frac" || cmd === "tfrac") {
          let num = "", den = "";
          if (s[i] === "{") { i++; num = parseExpr(true); if (s[i] === "}") i++; }
          while (i < n && /\s/.test(s[i])) i++;
          if (s[i] === "{") { i++; den = parseExpr(true); if (s[i] === "}") i++; }
          out += " inizio frazione " + num.trim() + " fratto " + den.trim() + " fine frazione ";
        } else if (cmd === "sqrt") {
          // (25/10, punto 5) INDICE della radice: \sqrt[3] → «radice cubica
          // di» (prima QUALSIASI indice veniva letto «radice quadrata»)
          let indice = "2";
          if (s[i] === "[") {
            i++;
            let raw = "";
            while (i < n && s[i] !== "]") raw += s[i++];
            if (s[i] === "]") i++;
            if (raw.trim()) indice = raw.trim().replace(/−/g, "-");
          }
          while (i < n && /\s/.test(s[i])) i++;
          let inner = "";
          if (s[i] === "{") { i++; inner = parseExpr(true); if (s[i] === "}") i++; }
          const nomeRadice = indice === "2" ? "radice quadrata di" : indice === "3" ? "radice cubica di" : indice === "4" ? "radice quarta di" : `radice con indice ${latexToSpeech(indice)} di`;
          out += " " + nomeRadice + " " + inner.trim() + " fine radice ";
        } else if (cmd === "overline" || cmd === "bar") {
          const raw = s[i] === "{" ? readRawGroup().trim() : (s[i++] ?? "");
          if (/^\d+$/.test(raw)) {
            const period = [...raw].map((d) => IT_NUMBERS[Number(d)]).join(" ");
            out += ` periodo ${period} fine periodo `;
          } else {
            out += ` coniugato di ${latexToSpeech(raw)} `;
          }
        } else if (cmd === "mathbb") {
          const setKey = s[i] === "{" ? readRawGroup().trim() : (s[i++] ?? "");
          out += " " + (SETS[setKey] ?? setKey) + " ";
        } else if (cmd === "text" || cmd === "mathrm" || cmd === "operatorname") {
          if (s[i] === "{") { i++; out += " " + parseExpr(true) + " "; if (s[i] === "}") i++; }
        } else if (cmd === "color" || cmd === "textcolor") {
          // Il colore non è un'operazione: salta il nome e leggi solo il contenuto.
          if (s[i] === "{") readRawGroup();
          if (s[i] === "{") { i++; out += " " + parseExpr(true) + " "; if (s[i] === "}") i++; }
        } else if (cmd === "log" || cmd === "ln" || cmd === "sin" || cmd === "sen" || cmd === "cos" || cmd === "tan" || cmd === "tg" || cmd === "cot" || cmd === "cotg" || cmd === "ctg") {
          let base = "";
          if (cmd === "log" && s[i] === "_") {
            i++;
            base = s[i] === "{" ? readRawGroup().trim() : (s[i++] ?? "");
          }
          let fnPow = "";
          if (s[i] === "^") {
            i++;
            const expArg = s[i] === "{" ? readRawGroup() : (s[i++] ?? "");
            fnPow = " " + exponentToItalian(expArg);
          }
          const fnName = cmd === "log"
            ? (base ? `logaritmo in base ${latexToSpeech(base)}` : "logaritmo")
            : cmd === "ln"
              ? "logaritmo naturale"
              : cmd === "sin" || cmd === "sen"
                ? "seno"
                : cmd === "cos"
                  ? "coseno"
                  : cmd === "tan" || cmd === "tg"
                    ? "tangente"
                    : "cotangente";
          out += ` ${fnName}${fnPow} di `;
        } else if (cmd === "square") {
          out += " valore da trovare ";
        } else if (cmd === "arcsin") {
          out += " arcoseno di ";
        } else if (cmd === "arccos") {
          out += " arcocoseno di ";
        } else if (cmd === "arctan") {
          out += " arcotangente di ";
        } else if (cmd === "arccot") {
          out += " arcocotangente di ";
        } else if (cmd === "rho") {
          out += " ro ";
        } else if (cmd === "lor" || cmd === "vee") {
          out += " oppure ";
        } else if (cmd === "land" || cmd === "wedge") {
          out += " e ";
        } else if (cmd === "cup") {
          out += " unione ";
        } else if (cmd === "cap") {
          out += " intersezione ";
        } else if (cmd === "Delta") {
          out += " delta ";
        } else if (cmd === "pi") {
          out += " pi greco ";
        } else if (cmd === "theta") {
          out += " teta ";
        } else if (cmd === "varphi" || cmd === "phi") {
          out += " fi ";
        } else if (cmd === "alpha") {
          out += " alfa ";
        } else if (cmd === "beta") {
          out += " beta ";
        } else if (cmd === "gamma") {
          out += " gamma ";
        } else if (cmd === "cdot" || cmd === "times") {
          out += " per ";
        } else if (cmd === "pm") {
          out += " più o meno ";
        } else if (cmd === "mp") {
          out += " meno o più ";
        } else if (cmd === "neq" || cmd === "ne") {
          out += " diverso da ";
        } else if (cmd === "leq" || cmd === "le") {
          out += " minore o uguale a ";
        } else if (cmd === "geq" || cmd === "ge") {
          out += " maggiore o uguale a ";
        } else if (cmd === "lt") {
          out += " minore ";
        } else if (cmd === "gt") {
          out += " maggiore ";
        } else if (cmd === "approx") {
          out += " circa ";
        } else if (cmd === "infty") {
          out += " infinito ";
        } else if (cmd === "varnothing" || cmd === "emptyset") {
          out += " insieme vuoto ";
        } else if (cmd === "in") {
          out += " appartiene a ";
        } else if (cmd === "notin") {
          out += " non appartiene a ";
        } else if (cmd === "setminus") {
          out += " escluso ";
        } else if (cmd === "Rightarrow" || cmd === "implies") {
          out += " implica ";
        } else if (cmd === "Leftrightarrow" || cmd === "iff") {
          out += " se e solo se ";
        } else if (cmd === "lvert" || cmd === "rvert" || cmd === "vert") {
          out += " valore assoluto ";
        } else if (!cmd && s[i] === "{") {
          out += " parentesi graffa aperta "; i++;
        } else if (!cmd && s[i] === "}") {
          out += " parentesi graffa chiusa "; i++;
        } else if (cmd) {
          out += " " + cmd + " ";
        }
        continue;
      }

      if (c === "^" || c === "_") {
        const isExp = c === "^";
        i++;
        let arg = "";
        if (s[i] === "{") {
          // Leggiamo il contenuto GREZZO (es. "4", "2"), non la forma già
          // parlata: serve a exponentToItalian per riconoscere l'ordinale.
          arg = readRawGroup();
        } else if (i < n) {
          arg = s[i];
          i++;
        }
        out += isExp ? " " + exponentToItalian(arg) + " " : " " + subscriptToItalian(arg) + " ";
        continue;
      }

      if (c === "{") {
        i++;
        out += " " + parseExpr(true) + " ";
        if (s[i] === "}") i++;
        continue;
      }
      if (c === "}") {
        if (stopAtBrace) break;
        i++;
        continue;
      }
      if (c === "&") { out += " "; i++; continue; }

      if (c === "=") { out += " uguale "; i++; continue; }
      if (c === "+") { out += " più "; i++; continue; }
      if (c === "-" || c === "−") { out += " meno "; i++; continue; }
      if (c === "(") { out += " parentesi tonda aperta "; i++; continue; }
      if (c === ")") { out += " parentesi tonda chiusa "; i++; continue; }
      if (c === "[") { out += " parentesi quadra aperta "; i++; continue; }
      if (c === "]") { out += " parentesi quadra chiusa "; i++; continue; }
      if (c === "|") { out += " valore assoluto "; i++; continue; }
      if (c === "≠") { out += " diverso da "; i++; continue; }
      if (c === "≤") { out += " minore o uguale a "; i++; continue; }
      if (c === "≥") { out += " maggiore o uguale a "; i++; continue; }
      if (c === "<") { out += " minore di "; i++; continue; }
      if (c === ">") { out += " maggiore di "; i++; continue; }
      if (c === "±") { out += " più o meno "; i++; continue; }
      if (c === "π") { out += " pi greco "; i++; continue; }
      if (c === ",") { out += " virgola "; i++; continue; }
      // (25/10, punto 5) divisioni e prodotti in notazione dell'app: con i
      // nuovi flusso x²:x⁴ e (2x)³ la voce deve dire «diviso» e «per»
      // (prima i simboli sconosciuti venivano SALTATI e il dettato aveva
      // i numeri attaccati: «x due x quattro»)
      if (c === ":" || c === "÷") { out += " diviso "; i++; continue; }
      if (c === "·" || c === "⋅" || c === "×" || c === "*") { out += " per "; i++; continue; }
      if (c === "/" || c === "⁄") { out += " fratto "; i++; continue; }
      if (c === "√") { out += " radice quadrata di "; i++; continue; }
      if (c === "∛") { out += " radice cubica di "; i++; continue; }
      if (c === "∜") { out += " radice quarta di "; i++; continue; }
      // (09/11, indici alti) ⁵√…¹²√ → «radice quinta/sesta/… di»: la parola
      // ordinale segue la cifra dell'indice (10, 11, 12: «dicesima» ecc.).
      if (/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(c)) {
        let apice = "";
        while (i < n && /[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(s[i])) {
          apice += s[i] === "⁻" ? "-" : "0123456789"["⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(s[i])];
          i++;
        }
        if (s[i] === "√") {
          out += ` radice con indice ${latexToSpeech(apice)} di `;
          i++;
        } else {
          out += ` ${exponentToItalian(apice)} `;
        }
        continue;
      }

      if (/[0-9]/.test(c)) {
        let num = "";
        while (i < n && /[0-9]/.test(s[i])) { num += s[i]; i++; }
        if ((s[i] === "," || s[i] === ".") && /[0-9]/.test(s[i + 1] ?? "")) {
          num += ","; i++;
          while (i < n && /[0-9]/.test(s[i])) { num += s[i]; i++; }
        }
        out += " " + numberToItalian(num) + " ";
        continue;
      }

      if (/[a-zA-Z]/.test(c)) {
        let word = "";
        while (i < n && /[a-zA-Z]/.test(s[i])) { word += s[i]; i++; }
        out += " " + word + " ";
        continue;
      }

      // Carattere sconosciuto (spazi, ecc.)
      i++;
    }
    return out;
  }

  /** Legge il contenuto GREZZO (senza conversione) di un gruppo {...}. */
  function readRawGroup(): string {
    i++; // salta "{"
    let depth = 1;
    let content = "";
    while (i < n && depth > 0) {
      const ch = s[i];
      if (ch === "{") { depth++; content += ch; i++; }
      else if (ch === "}") { depth--; if (depth > 0) content += ch; i++; }
      else { content += ch; i++; }
    }
    return content;
  }

  return parseExpr().replace(/\s+\./g, ".").replace(/\.{2,}/g, ".").replace(/\s+/g, " ").trim();
}

// ────────────────────────────────────────────────────────────────────────────
// Esponenti e pedici Unicode nel testo (es. "x²", "t₁")
// ────────────────────────────────────────────────────────────────────────────

const UNICODE_SUBSCRIPT: Record<string, string> = {
  "₀": " zero", "₁": " uno", "₂": " due", "₃": " tre", "₄": " quattro",
  "₅": " cinque", "₆": " sei", "₇": " sette", "₈": " otto", "₉": " nove",
};

export function normalizeUnicodeMath(text: string): string {
  const plain = (s: string) => [...s].map((c) => c === "⁻" ? "-" : "0123456789"["⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)]).join("");
  return text
    .replace(/(⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)√/g, (_m, v: string) => ` radice con indice ${latexToSpeech(plain(v))} di `)
    .replace(/∛/g, " radice cubica di ")
    .replace(/∜/g, " radice quarta di ")
    .replace(/⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => ` ${exponentToItalian(plain(m))}`)
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (m) => UNICODE_SUBSCRIPT[m]);
}

/**
 * Porta il testo a un caso "naturale" per il TTS: le parole tutte MAIUSCOLE
 * vengono lette dagli engine con accenti sbagliati o lettera per lettera
 * (es. "TRINOMIE" letto con l'accento sbagliato). Le convertiamo in minuscolo.
 */
export function toNaturalCase(text: string): string {
  return text
    .replace(/Δ/g, "delta")
    .replace(/\p{Lu}{2,}/gu, (w) => w.toLowerCase())
    .replace(/\bE\b/g, "e");
}

/** Trascrive solo la notazione visibile o digitata: non esegue calcoli. */
export function notationToSpeech(value: string): string {
  const normal = value.includes("\\")
    ? canonicalizePeriodicNotation(value)
    : appNotationToLatex(normalizeKeyboardNotation(value));
  return latexToSpeech(normal);
}
