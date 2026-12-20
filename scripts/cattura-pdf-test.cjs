/* La finestra separata e window.print sono simulati SOLO nei test Playwright. */
const assert = require('node:assert/strict');
const { mockIA } = require('./mock-ia.cjs');

/* Sul telefono le righe lunghe vanno a capo (ambiente alignedat{1}); nel quaderno A4 tornano righe intere: stessa regola di
 * unwrapLatex in src/lib/latexWrap.ts (verificata anche da scripts/test-pdf-senza-box.ts). Il contenuto resta identico. */
const unwrapLatex = latex => String(latex).replace(/\\begin\{alignedat\}\{1\}([\s\S]*?)\\end\{alignedat\}/g,
  (_m, body) => body.split('\\\\').map(r => r.replace(/^\s*&/, '')).join('')
    .replace(/\\Bigl\[/g, '\\left[').replace(/\\Bigr\]/g, '\\right]'));

async function capturePrintedPdf(page, outputPath, owner = page, expectedPills) {
  const requests = [];
  const context = page.context();
  const trackRequest = request => { if (/katex|OpenDyslexic/.test(request.url())) requests.push(`request: ${request.url()}`); };
  const trackResponse = response => { if (/katex|OpenDyslexic/.test(response.url())) requests.push(`response: ${response.status()} ${response.url()}`); };
  const trackFailure = request => { if (/katex|OpenDyslexic/.test(request.url())) requests.push(`failure: ${request.failure()?.errorText} ${request.url()}`); };
  context.on('request', trackRequest); context.on('response', trackResponse); context.on('requestfailed', trackFailure);
  // Playwright blocca le risorse di un nuovo about:blank scritto con
  // document.write quando il contesto intercetta la rete. La generazione
  // del PDF non invia richieste IA: rimuoviamo temporaneamente la sola
  // intercettazione di prova e la ripristiniamo prima di tornare al widget.
  await context.unrouteAll({behavior:'wait'});
  await owner.evaluate(() => {
    const realOpen = window.open.bind(window);
    window.open = (...args) => {
      const w = realOpen(...args);
      if (w) w.print = () => { w.__pdfPrintCalled = true; };
      return w;
    };
  });
  const popupPromise = page.waitForEvent('popup', { timeout: 15000 });
  await owner.getByRole('button', {name:'SCARICA PDF'}).click();
  const popup = await popupPromise;
  try { await popup.waitForFunction(() => window.__pdfPrintCalled === true, null, { timeout: 15000 }); }
  catch (error) {
    console.error('Diagnosi finestra PDF:', await popup.evaluate(() => ({url:location.href, base:document.baseURI, title:document.title, ready:document.readyState, css:!!document.querySelector('link[data-pdf-katex]')?.sheet, cssHref:document.querySelector('link[data-pdf-katex]')?.href, fonts:document.fonts.status, fontFaces:[...document.fonts].map(f=>({family:f.family,status:f.status})), print:String(window.print), resources:performance.getEntriesByType('resource').map(r=>({name:r.name,duration:r.duration}))})).catch(() => ({})));
    console.error('Diagnosi risorse:', requests);
    throw error;
  }
  assert.equal(await popup.locator('.katex-error').count(), 0, 'Formule non renderizzate nel documento');
  assert.equal(await popup.locator('.pdf-intestazione').count(), 1, 'Intestazione del PDF mancante');
  assert.equal(await popup.getByText('RISULTATO FINALE', {exact:true}).count(), 1, 'Risultato finale mancante');
  assert.equal(await popup.getByText('VERIFICA', {exact:true}).count(),0,'Il PDF non deve contenere verifiche finali');
  assert.equal(await popup.getByText('BOX 1', {exact:true}).count(), 0, 'Il PDF non deve riprodurre le schede dell’interfaccia');
  const properties = await popup.evaluate(() => ({
    title:document.title,
    rows:document.querySelectorAll('.pdf-riga').length,
    header:document.querySelector('.pdf-intestazione')?.innerText,
    finalColor:getComputedStyle(document.querySelector('.pdf-risultato')).color,
    verificationCount:document.querySelectorAll('.pdf-verifica-titolo,.pdf-verifica-nota').length,
    pageNumbersEnabled:!document.querySelector('#pdf-numeri-pagina').sheet.disabled,
    katexCssLoaded:!!document.querySelector('link[data-pdf-katex]')?.sheet,
    fontLoaded:document.fonts.check('16px OpenDyslexic'),
    alignment:getComputedStyle(document.querySelector('.pdf-riga')).textAlign,
    pillRows:[...document.querySelectorAll('.pdf-riga[data-pdf-box]')].map(el=>({
      index:Number(el.getAttribute('data-pdf-box')),
      latex:el.querySelector('annotation[encoding="application/x-tex"]')?.textContent,
    })),
  }));
  assert(properties.rows > 1, 'Le righe dello svolgimento non ci sono');
  assert.equal(properties.alignment,'center','Il quaderno non è centrato');
  if(expectedPills){
    assert.equal(properties.rows,expectedPills.length+1,'Il PDF contiene righe matematiche oltre alle pillole e all’equazione iniziale');
    assert.deepEqual(properties.pillRows.map(row=>row.index),expectedPills.map((_,i)=>i+1),'Le pillole stampate non sono in ordine');
    assert.deepEqual(properties.pillRows.map(row=>row.latex),expectedPills.map(unwrapLatex),'Il PDF non coincide con le pillole visibili');
  }
  assert.equal(properties.finalColor, 'rgb(139, 69, 19)', 'Il risultato deve essere marrone come nella sorgente');
  assert.equal(properties.verificationCount,0,'Le verifiche finali non devono comparire nel quaderno');
  assert(properties.katexCssLoaded && properties.fontLoaded, 'Font o stile matematico non caricati');
  await popup.pdf({path:outputPath, format:'A4', printBackground:true, preferCSSPageSize:true});
  await popup.close();
  await mockIA(context);
  context.off('request', trackRequest); context.off('response', trackResponse); context.off('requestfailed', trackFailure);
  return properties;
}
module.exports = {capturePrintedPdf};

