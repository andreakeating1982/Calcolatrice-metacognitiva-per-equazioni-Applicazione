/** Sincronizzazione con una cornice esterna: nessun accesso al DOM del blog.
 * Misura il contenuto in flusso, non l'altezza del viewport dell'iframe, evitando così la crescita progressiva e permettendo
 * anche di restringerlo.
 *
 * 20/12/2026 — SCHERMO INTERO ELIMINATO per sempre. La cornice del blog non ha più il pulsante e questo file non conosce più né lo
 * schermo intero, né il «selettore finto», né le sonde dell'altezza dell'host (erano la causa del tremolio e dell'app che si
 * allargava troppo cambiando l'ordine degli elementi). I vecchi messaggi «labvisivo:fullscreen» di una cornice incollata prima di
 * questa data sono ignorati (si risponde solo con l'altezza compatta): l'app resta in colonna unica, larga al massimo 760 px, con
 * gli elementi sempre nello stesso ordine, in qualunque cornice e su qualunque schermo. */

/** Apre il selettore di file di un <input type="file"> (CARICA UNA FOTO / SCATTA UNA FOTO). */
export function openFilePicker(input: HTMLInputElement | null | undefined) {
  input?.click();
}

export function initHeightSync(): () => void {
  if (window.self === window.top) return () => {};
  const html = document.documentElement;
  const body = document.body;
  const token = new URLSearchParams(window.location.search).get('cornice');
  html.classList.add('lf-embedded');
  html.classList.remove('lf-cornice-fullscreen', 'lf-fullscreen', 'lf-own-tall');
  html.style.removeProperty('--expr-visible-height');
  let lastHeight = 0;
  let lastTime = 0;
  let frame = 0;
  let disposed = false;
  let settle: ReturnType<typeof setTimeout> | undefined;
  const timers: ReturnType<typeof setTimeout>[] = [];

  function measure(): number {
    // Il body è a dimensione naturale: non usare scrollHeight del documento,
    // che non scende sotto l'altezza corrente del viewport dell'iframe.
    const bodyRect = body.getBoundingClientRect();
    let bottom = bodyRect.bottom + window.scrollY;
    for (const el of Array.from(body.children)) {
      if (!(el instanceof HTMLElement)) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.position === 'fixed' || style.position === 'absolute') continue;
      const rect = el.getBoundingClientRect();
      if (!rect.height) continue;
      bottom = Math.max(bottom, rect.bottom + window.scrollY + (parseFloat(style.marginBottom) || 0));
    }
    return Math.ceil(bottom + 2);
  }

  function send(force = false) {
    // Il cropper fissa il body al viewport: la sua altezza non è quella della pagina.
    if (html.hasAttribute('data-lf-crop-open')) return;
    const height = measure();
    if (!Number.isFinite(height) || height < 100 || height > 15000) return;
    const now = Date.now();
    if (!force && Math.abs(height - lastHeight) < 3) return;
    if (!force && now - lastTime < 400 && Math.abs(height - lastHeight) < 30) return;
    lastHeight = height; lastTime = now;
    window.parent.postMessage({ type: 'labvisivo:height', height, ...(token ? { cornice: token } : {}) }, '*');
  }
  function schedule() {
    if (disposed) return;
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; send(); });
    clearTimeout(settle);
    settle = setTimeout(() => send(), 460);
  }
  function onMessage(event: MessageEvent) {
    if (event.source !== window.parent || !event.data || typeof event.data !== 'object') return;
    if (token && event.data.cornice && event.data.cornice !== token) return;
    // Il ping chiede l'altezza; un vecchio «labvisivo:fullscreen» (cornice incollata prima del 20/12/2026) riceve la stessa risposta compatta.
    if (event.data.type === 'labvisivo:ping' || event.data.type === 'labvisivo:fullscreen') send(true);
  }
  const resizeObserver = new ResizeObserver(schedule);
  resizeObserver.observe(body);
  const mutationObserver = new MutationObserver(schedule);
  mutationObserver.observe(body, { subtree: true, childList: true, attributes: true, characterData: true });
  const visual = window.visualViewport;
  window.addEventListener('message', onMessage);
  window.addEventListener('resize', schedule);
  visual?.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  window.addEventListener('lf:crop-closed', schedule);
  document.fonts?.ready.then(schedule).catch(() => {});
  try {
    window.parent.postMessage({ type: 'labvisivo:ready', ...(token ? { cornice: token } : {}) }, '*');
  } catch { /* cross-origin parent non raggiungibile */ }
  schedule();
  for (const delay of [250, 800, 1500, 3000]) timers.push(setTimeout(schedule, delay));
  return () => {
    disposed = true;
    resizeObserver.disconnect(); mutationObserver.disconnect();
    window.removeEventListener('message', onMessage);
    window.removeEventListener('resize', schedule);
    visual?.removeEventListener('resize', schedule);
    window.removeEventListener('load', schedule);
    window.removeEventListener('lf:crop-closed', schedule);
    cancelAnimationFrame(frame); clearTimeout(settle); timers.forEach(clearTimeout);
    html.classList.remove('lf-embedded');
    html.style.removeProperty('--expr-visible-height');
  };
}
