/* Test di accessibilità e stato del TTS con dati fittizi, senza generazioni audio. */
const {chromium} = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const {mockIA} = require('./mock-ia.cjs');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {
  for(const width of [1440,390]) {
   const context=await browser.newContext({viewport:{width,height:width===390?844:900},hasTouch:width===390,isMobile:width===390});
   await mockIA(context);
   const page=await context.newPage(); const failures=[];
   page.on('pageerror',e=>failures.push(String(e)));
   await page.addInitScript(()=>{
    window.__ascoltato=[];
    class Utterance { constructor(text){this.text=text;this.lang='';this.rate=1;this.pitch=1;this.onend=null;this.onerror=null;} }
    const synth={getVoices:()=>[],addEventListener(){},removeEventListener(){},cancel(){},speak(u){window.__ascoltato.push(u.text);setTimeout(()=>u.onend?.(),1);}};
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:Utterance,configurable:true});
    Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true});
   });
   await page.goto(base,{waitUntil:'networkidle'});
   const home=page.locator('.clone-welcome-card h1'); await home.waitFor();
   const h0=await home.evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
   for(let i=0;i<6;i++) await page.getByRole('button',{name:'Aumenta la dimensione del testo'}).click();
   await page.getByText('160%',{exact:true}).waitFor();
   const h1=await home.evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
   assert(h1>=h0*1.55,`Zoom testo inefficace: ${h0} -> ${h1}`);
   await page.getByRole('button',{name:'Cambia la modalità di lettura'}).click();
   assert.equal(await page.getByRole('button',{name:'Cambia la modalità di lettura'}).getAttribute('aria-pressed'),'true');
   assert(await page.evaluate(()=>document.documentElement.classList.contains('lf-hc')));
   const homeColors=await home.evaluate(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e.closest('.clone-welcome-card')).backgroundColor}));
   assert.equal(homeColors.color,'rgb(255, 255, 255)');
   assert.equal(homeColors.background,'rgb(17, 17, 17)');
   const ruler=page.getByRole('button',{name:'Attiva o disattiva il righello di lettura'});
   await ruler.click(); assert.equal(await ruler.getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#lf-ruler-band').evaluate(e=>getComputedStyle(e).display),'block');
   await page.mouse.move(70,300);
   assert(parseFloat(await page.locator('#lf-ruler-band').evaluate(e=>e.style.top))>0);
   await ruler.click(); assert.equal(await ruler.getAttribute('aria-pressed'),'false');
   await page.getByLabel('Cognome').fill('Verdi'); await page.getByLabel('Nome',{exact:true}).fill('Prova');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('heading',{name:"SCRIVI QUI L'EQUAZIONE"}).waitFor();
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill('2*x+3=7');
   await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   await page.locator('[data-box="1"] .clone-step-prompt').waitFor();
   const prompt=page.locator('[data-box="1"] .clone-step-prompt');
   const spacing0=await prompt.evaluate(e=>parseFloat(getComputedStyle(e).lineHeight));
   await page.getByRole('button',{name:"Cambia l'interlinea del testo"}).click();
   const spacing1=await prompt.evaluate(e=>parseFloat(getComputedStyle(e).lineHeight));
   assert(spacing1>spacing0,`Interlinea inefficace: ${spacing0} -> ${spacing1}`);
   const colors=await prompt.evaluate(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e.closest('.clone-step-card')).backgroundColor}));
   assert.equal(colors.color,'rgb(255, 255, 255)'); assert.equal(colors.background,'rgb(17, 17, 17)');
   await page.screenshot({path:`/home/user/widget-equazioni-check/clone-${width}-accessibilita.png`});
   const overflow=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
   assert(overflow.scroll<=overflow.width+1,`Scorrimento laterale: ${JSON.stringify(overflow)}`);
   // L'ascolto deve leggere soltanto ciò che è visibile, senza soluzione chiusa.
   await page.getByRole('button',{name:'Ascolto: leggi il testo ad alta voce'}).click();
   await page.waitForFunction(()=>window.__ascoltato.length>0);
   await page.waitForTimeout(600);
   let text=await page.evaluate(()=>window.__ascoltato.join(' ').toLowerCase());
   assert(text.includes('box') && !text.includes('soluzione in formato calcolatrice'), 'TTS non legge il box o rivela la soluzione chiusa');
   const box=page.locator('[data-box="1"]');
   await box.getByRole('button',{name:'MOSTRA SOLUZIONE'}).click();
   await page.evaluate(()=>{window.__ascoltato=[]});
   await page.getByRole('button',{name:'Ascolto: leggi il testo ad alta voce'}).click();
   await page.waitForTimeout(800);
   text=await page.evaluate(()=>window.__ascoltato.join(' ').toLowerCase());
   assert(text.includes('soluzione in formato calcolatrice'), 'TTS non legge la soluzione volontariamente aperta');
   await box.getByRole('button',{name:'NASCONDI SOLUZIONE'}).click();
   assert.equal(await box.locator('.clone-solution').count(),0);
   const scroller=page.locator('.expr-exercise-scroll');
   assert(await scroller.evaluate(e=>e.scrollHeight>e.clientHeight),'Scorrimento interno dello svolgimento non disponibile');
   await scroller.evaluate(e=>e.scrollTop=e.scrollHeight);
   assert.equal(await page.getByRole('button',{name:'MODIFICA EQUAZIONE'}).count(),0);
   // Controllo che il login facoltativo rimanga in italiano, usabile e con toolbar.
   await page.goto(new URL('/login?redirect=%2F',base).href,{waitUntil:'networkidle'});
   await page.getByRole('heading',{name:'ACCEDI AI SERVIZI IA'}).waitFor();
   await page.waitForFunction(()=>document.documentElement.classList.contains('lf-hc') && getComputedStyle(document.documentElement).fontSize==='25.6px');
   assert.equal(await page.locator('.clone-login-card').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(17, 17, 17)');
   assert(await page.getByRole('toolbar').isVisible());
   assert(await page.getByRole('link',{name:"← TORNA ALL'ESERCIZIO"}).isVisible());
   await page.getByRole('button',{name:'Non hai un account? Creane uno'}).click();
   assert(await page.getByRole('heading',{name:'CREA UN ACCOUNT'}).isVisible());
   assert(await page.getByLabel('Nome').isVisible());
   const googleButton=page.getByRole('button',{name:'CONTINUA CON GOOGLE'});
   const googleDimensions=await googleButton.evaluate(e=>({client:e.clientHeight,scroll:e.scrollHeight}));
   assert(googleDimensions.scroll<=googleDimensions.client+1,`Il pulsante Google taglia il testo: ${JSON.stringify(googleDimensions)}`);
   await page.screenshot({path:`/home/user/widget-equazioni-check/clone-${width}-accesso.png`,fullPage:true});
   assert.deepEqual(failures,[]);
   console.log(`PASS ${width}px (IA e TTS simulati): zoom testo ${h0}→${h1}px, interlinea ${spacing0}→${spacing1}px, contrasto, righello, scroll e accesso in italiano.`);
   await context.close();
  }
 } finally { await browser.close(); }
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

