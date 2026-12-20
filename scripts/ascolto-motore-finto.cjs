/* Sintetizzatore vocale SIMULATO per le prove dell'ASCOLTO (18/12/2026).
 * Riproduce i difetti reali dei browser, come nelle prove della repository «Lingue-Facili-Applicazione»:
 *   mode 'normal'           nessun difetto;
 *   mode 'cancelFirst'      cancellazione spuria («canceled») subito dopo l'avvio del primo blocco (Chrome mobile);
 *   mode 'noEnd'            il motore non invia mai `onend` (si blocca): deve intervenire il guardiano;
 *   mode 'voiceUnavailable' la voce scelta non funziona («voice-unavailable»): si riprova senza voce.
 * Uso nelle prove:
 *   await context.addInitScript(fakeEngine, { voices, mode, delay });
 *   // nella pagina: window.__tts = { spoken:[{text,lang,voice,rate,at}], cancels, active, maxActive, ... }
 *   //               window.__ttsSetVoices(lista)  → simula l'arrivo ritardato delle voci (evento voiceschanged)
 */
function fakeEngine(config) {
  const state = { spoken: [], cancels: 0, active: 0, maxActive: 0, rev: 0, failedOnce: false, mode: config.mode ?? 'normal', delay: config.delay ?? 8 };
  window.__tts = state;
  const listeners = {};
  let voices = config.voices ?? [];
  const synth = {
    speaking: false, pending: false, paused: false,
    getVoices: () => voices,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter(f => f !== fn); },
    resume() {},
    cancel() { state.rev++; this.speaking = false; this.pending = false; state.active = 0; state.cancels++; },
    speak(u) {
      const run = state.rev;
      state.active++;
      state.maxActive = Math.max(state.maxActive, state.active);
      state.spoken.push({ text: u.text, lang: u.lang, voice: u.voice?.name ?? null, rate: u.rate, at: Date.now() });
      this.speaking = true;
      const finish = (event) => { if (run !== state.rev) return; this.speaking = false; state.active--; event(); };
      if (state.mode === 'cancelFirst' && !state.failedOnce) {
        state.failedOnce = true;
        setTimeout(() => finish(() => u.onerror?.({ error: 'canceled' })), 5);
        return;
      }
      if (state.mode === 'voiceUnavailable' && u.voice) {
        setTimeout(() => finish(() => u.onerror?.({ error: 'voice-unavailable' })), 5);
        return;
      }
      setTimeout(() => { if (run === state.rev) u.onstart?.({}); }, 1);
      setTimeout(() => finish(() => { if (state.mode !== 'noEnd') u.onend?.({}); }), state.delay);
    },
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  window.__ttsSetVoices = list => { voices = list; (listeners.voiceschanged || []).forEach(fn => fn({})); };
}

/** Voci italiane naturali e voci d'altre lingue, come su un dispositivo reale. */
const defaultVoices = [
  { lang: 'it-IT', name: 'Voce it-IT', localService: true },
  { lang: 'en-GB', name: 'Voce en-GB', localService: true },
];

const LEGGI = { name: 'Ascolto: leggi il testo ad alta voce' };
const STOP = { name: 'Ascolto: interrompi la lettura ad alta voce' };

/** Avvia la lettura, aspetta che finisca e restituisce i segmenti pronunciati nell'ordine. */
async function readAll(page, timeout = 60000) {
  await page.evaluate(() => { window.__tts.spoken = []; });
  await page.getByRole('button', LEGGI).click();
  await page.getByRole('button', LEGGI).waitFor({ state: 'visible', timeout });
  return page.evaluate(() => window.__tts.spoken);
}

/** Registra, in ordine, il testo di ogni blocco evidenziato durante la lettura (data-lf-reading). */
async function trackMarks(page) {
  await page.evaluate(() => {
    window.__marks = [];
    new MutationObserver(list => {
      for (const m of list) if (m.target.getAttribute('data-lf-reading') === 'true') window.__marks.push((m.target.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90));
    }).observe(document.body, { attributes: true, attributeFilter: ['data-lf-reading'], subtree: true });
  });
}

module.exports = { fakeEngine, defaultVoices, LEGGI, STOP, readAll, trackMarks };
