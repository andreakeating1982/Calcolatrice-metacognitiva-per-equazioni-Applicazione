/* Supporto ai collaudi con la cornice VERA (Codice 2: cornice-dinamica/embed-equazioni-dedicata.html).
 * Avvia un piccolo server locale con due pagine che imitano il blog:
 *   /post   un post con la cornice incollata (come in Blogger) e un link «altra pagina»;
 *   /altra  un'altra pagina del blog, con un link per tornare al post.
 * L'app è quella indicata da TEST_URL (predefinito: il server di sviluppo su http://127.0.0.1:3000/); FRAME_FILE=<file> sceglie un'altra cornice. */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

/** Il Codice 2 con APP_URL puntato all'app da provare. */
function cornice(appUrl) {
  // FRAME_FILE=<file>: prova un'altra cornice (per esempio quella già incollata nel post prima del 20/12/2026); predefinita: il Codice 2 attuale.
  const src = fs.readFileSync(process.env.FRAME_FILE || path.join(ROOT, 'cornice-dinamica/embed-equazioni-dedicata.html'), 'utf8');
  if ((src.match(/var APP_URL = '[^']*';/g) || []).length !== 1) throw new Error('APP_URL non trovato (o doppio) nella cornice');
  return src.replace(/var APP_URL = '[^']*';/, `var APP_URL = '${appUrl}';`);
}

function paginaPost(appUrl) {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Matematica</title></head>`
    + `<body style="margin:0;padding:16px;background:#eee"><div class="post-body entry-content">${cornice(appUrl)}</div>`
    + `<p><a id="vai-altra" href="/altra">Un'altra pagina del blog</a></p></body></html>`;
}

function paginaAltra() {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Un'altra pagina</title></head><body><h1 id="titolo-altra">Un'altra pagina del blog</h1>`
    + `<p><a id="torna-al-post" href="/post">Matematica</a></p></body></html>`;
}

/** Avvia il server locale; restituisce { base, close }. */
async function avviaServer(appUrl) {
  const server = http.createServer((req, res) => {
    const url = (req.url || '/').split('?')[0];
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(url === '/altra' ? paginaAltra() : paginaPost(appUrl));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

/** Il frame dell'app dentro la pagina del post (attende che l'iframe sia stato caricato). */
async function trovaFrame(page, appUrl) {
  const origin = new URL(appUrl).origin;
  for (let i = 0; i < 80; i++) {
    const frame = page.frames().find(f => f.url().startsWith(origin));
    if (frame) return frame;
    await page.waitForTimeout(250);
  }
  throw new Error('iframe dell\'app non trovato');
}

module.exports = { cornice, paginaPost, paginaAltra, avviaServer, trovaFrame };
