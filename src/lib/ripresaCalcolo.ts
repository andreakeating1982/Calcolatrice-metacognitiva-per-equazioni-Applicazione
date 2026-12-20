/** Ripresa del calcolo (20/12/2026).
 *
 * Richiesta dell'utente: «Se inavvertitamente uno studente che sta usando l'app nel mio blog dovesse andare in una nuova pagina del
 * mio blog, permetti allo studente di poter tornare indietro e riprendere il calcolo esattamente da dove si trova».
 *
 * Come funziona
 *  - Il lavoro (pagina, esercizio, risposte già confermate) è salvato in sessionStorage a ogni modifica, come prima.
 *  - Dentro la cornice del blog la chiave NON dipende più dal codice casuale che la cornice genera a ogni caricamento (quel codice
 *    cambiava dopo il ritorno nella pagina e rendeva il lavoro irraggiungibile): è una chiave stabile, valida solo se l'app è davvero
 *    in una cornice (codice «cornice» presente nell'indirizzo).
 *  - Quando la pagina del blog viene riaperta con il pulsante «indietro» del browser, la cornice (Codice 2 del 20/12/2026) aggiunge
 *    «ripresa=1» all'indirizzo dell'app: l'app RIPRENDE il lavoro. In ogni altro caso (apertura normale, F5, pulsante RICARICA della
 *    cornice) l'app riparte dalla prima pagina come sempre e cancella il lavoro precedente.
 *  - Del box attivo si salva anche la bozza: testo scritto, tratti a mano, tentativi e «MOSTRA SOLUZIONE». */
import type { Stroke } from '@/components/MathDrawCanvas';

/** Chiave di sessione dell'app (la stessa di sempre). */
export const SESSION_KEY = 'widget-equazioni-calcoli-v2';

/** Dove salvare il lavoro. Fuori da una cornice: la chiave di sempre. Dentro la cornice: una chiave stabile, solo con un codice
 * «cornice» valido (senza, non si salva nulla, per non toccare la sessione di un'altra istanza). */
export function sessionStorageKey(): string | null {
  if (typeof window === 'undefined' || window.self === window.top) return SESSION_KEY;
  const token = new URLSearchParams(window.location.search).get('cornice');
  return token && /^[\w-]{1,80}$/.test(token) ? `${SESSION_KEY}:cornice` : null;
}

/** true quando l'app dentro la cornice deve RIPRENDERE il lavoro salvato invece di ripartire dalla prima pagina:
 *  - la cornice ha aggiunto «ripresa=1» (la pagina del blog è stata riaperta con «indietro»);
 *  - oppure il documento dell'app stesso è stato raggiunto con «indietro» o «avanti» (cronologia dell'iframe). */
export function ripresaRichiesta(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('ripresa') === '1') return true;
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return nav?.type === 'back_forward';
  } catch {
    return false;
  }
}

/** Bozza del box attivo. «expected» identifica il box insieme all'indice: una bozza di un altro box o di un altro esercizio è ignorata. */
export type BozzaBox = {
  index: number;
  expected: string;
  attempts?: number;
  revealed?: boolean;
  show?: boolean;
  text?: string;
  strokes?: Stroke[];
};

const BOZZA_MAX_CARATTERI = 400_000;

function chiaveBozza(): string | null {
  const key = sessionStorageKey();
  return key ? `${key}:bozza` : null;
}

export function leggiBozza(index: number, expected: string): BozzaBox | null {
  try {
    const key = chiaveBozza();
    if (!key) return null;
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const bozza = JSON.parse(raw) as BozzaBox;
    return bozza && bozza.index === index && bozza.expected === expected ? bozza : null;
  } catch {
    return null;
  }
}

/** Aggiunge alla bozza del box (o ne crea una nuova) le sole parti indicate. Una bozza vuota viene eliminata. */
export function aggiornaBozza(index: number, expected: string, parte: Partial<BozzaBox>) {
  try {
    const key = chiaveBozza();
    if (!key) return;
    const prossima: BozzaBox = { ...(leggiBozza(index, expected) ?? {}), ...parte, index, expected };
    const vuota = !prossima.attempts && !prossima.revealed && !prossima.show && !(prossima.text && prossima.text.trim()) && !(prossima.strokes && prossima.strokes.length);
    if (vuota) { sessionStorage.removeItem(key); return; }
    const json = JSON.stringify(prossima);
    if (json.length <= BOZZA_MAX_CARATTERI) sessionStorage.setItem(key, json);
  } catch { /* archivio pieno o non disponibile: l'app continua senza bozza */ }
}

export function cancellaBozza() {
  try {
    const key = chiaveBozza();
    if (key) sessionStorage.removeItem(key);
  } catch { /* archivio non disponibile */ }
}
