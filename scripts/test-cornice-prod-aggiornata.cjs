/* Solo lettura: il Codice 2 attuale (cornice-dinamica/embed-equazioni-dedicata.html, con l'indirizzo dell'app indicato da TEST_URL;
 * predefinito: la produzione) carica l'app, mostra il titolo e RICARICA, non ha più il pulsante SCHERMO INTERO e adatta l'altezza.
 * Riscritto il 20/12/2026: prima leggeva una vecchia pagina statica del 14 novembre (cornice-produzione-nov14.html) con un titolo diverso. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {avviaServer,trovaFrame}=require('./cornice-prova.cjs');
const APP=process.env.TEST_URL||'https://widget-metacognitivo-equazioni.easy-peasy.site/';
const OUT='/home/user/widget-equazioni-check/richiesta-nov14';
fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const server=await avviaServer(APP);
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await ctx.newPage();
  try{
   await page.goto(server.base+'post',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('.lf-stato-testo')?.textContent?.includes('App online'),null,{timeout:45000});
   const f=await trovaFrame(page,APP);
   await f.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor({timeout:30000});
   assert.equal(await page.locator('.lf-titolo').innerText(),'CALCOLATRICE METACOGNITIVA PER EQUAZIONI');
   assert.equal(await page.locator('.lf-reload .lf-lbl').innerText(),'Ricarica');
   assert.equal(await page.locator('.lf-full').count(),0,'Il pulsante SCHERMO INTERO non deve più esistere nella cornice');
   const metrics=await page.evaluate(()=>{const c=document.querySelector('.lf-cornice').getBoundingClientRect(),i=document.querySelector('.lf-iframe').getBoundingClientRect();return {cw:c.width,iw:i.width,ih:i.height,w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth};});
   assert(metrics.ih>=100 && metrics.ih<1500 && metrics.scroll<=metrics.w+1,JSON.stringify(metrics));
   await page.screenshot({path:`${OUT}/cornice-produzione-${width}.png`});
   console.log(`PASS ${width}px: la cornice del DOCX (Codice 2) carica l'app (${APP}) senza schermo intero e adatta l'altezza (${Math.round(metrics.ih)}px).`);
  }finally{await ctx.close();}
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
