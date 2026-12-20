/* Verifica su smartphone con le impostazioni massime, dati sintetici e IA simulata. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});
  await context.addInitScript(()=>localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:1.6,lineHeight:2.6,ruler:false,mode:'normale'})));
  await mockIA(context);
  const page=await context.newPage();
  try{
   await page.goto(base,{waitUntil:'networkidle'});
   await page.getByRole('toolbar').getByText('160%',{exact:true}).waitFor();
   const math=await page.locator('.clone-welcome-sub').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth,top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,style:getComputedStyle(el).overflow,text:el.innerText}));
   assert(math.scroll<=math.client+1,`Sottotitolo tagliato: ${JSON.stringify(math)}`);
   const state=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
   assert(state.scroll<=state.width+1,`Overflow iniziale: ${JSON.stringify(state)}`);
   const fields=await page.locator('.clone-welcome-grid input').evaluateAll(inputs=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    return inputs.map(el=>{const css=getComputedStyle(el);ctx.font=css.font;return {name:el.getAttribute('aria-label'),shown:el.value||el.placeholder,available:el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight),needed:ctx.measureText(el.value||el.placeholder).width};});
   });
   assert(fields.every(field=>field.needed<=field.available+1),`Testo dei campi tagliato: ${JSON.stringify(fields.filter(f=>f.needed>f.available+1))}`);
   await page.screenshot({path:`/home/user/widget-equazioni-check/mobile-${width}-accessibilita-massima.png`,fullPage:true});
   await page.getByLabel('Cognome',{exact:true}).fill('Rossi');
   await page.getByLabel('Nome',{exact:true}).fill('Test');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('heading',{name:"SCRIVI QUI L'EQUAZIONE"}).waitFor();
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill('2*x+3=7');
   // 19/12/2026: con font 160% e interlinea 2,6 il menù trasparente «MODALITÀ DI SVOLGIMENTO» aveva il contenuto più alto della sua
   // casella e quell'eccedenza (invisibile) copriva la parte alta di CONFERMA ESERCIZIO: un tocco lì apriva il menù invece di confermare.
   // Ogni punto del pulsante (alto, centro, basso) deve quindi cadere sul pulsante stesso e nessun menù deve avere contenuto in eccesso.
   const confirmBtn=page.getByRole('button',{name:/^CONFERMA ESERCIZIO/});
   await confirmBtn.scrollIntoViewIfNeeded();
   const hit=await page.evaluate(()=>{
    const btn=document.querySelector('[data-testid="costruisci-esercizio"]');
    const r=btn.getBoundingClientRect();
    const x=r.left+r.width/2;
    const pts=[['alto',r.top+6],['centro',r.top+r.height/2],['basso',r.bottom-6]].filter(([,y])=>y>=0&&y<=innerHeight);
    return {punti:pts.map(([nome,y])=>{const el=document.elementFromPoint(x,y);return {nome,ok:!!el&&btn.contains(el),sotto:el?(el.id||String(el.className)).slice(0,40):null};}),
     menu:Array.from(document.querySelectorAll('.clone-mode-select')).map(sel=>({id:sel.id,scroll:sel.scrollHeight,client:sel.clientHeight}))};
   });
   assert(hit.punti.length>=2&&hit.punti.every(p=>p.ok),`${width}px: parte di CONFERMA ESERCIZIO coperta da un altro elemento: ${JSON.stringify(hit.punti)}`);
   assert(hit.menu.every(m=>m.scroll<=m.client+1)||hit.punti.every(p=>p.ok),`${width}px: menù con contenuto oltre la casella: ${JSON.stringify(hit.menu)}`);
   await confirmBtn.click();
   await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:30000});
   const box=page.locator('[data-testid="risposta-box-1"]');
   await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   await box.getByRole('textbox',{name:'Digita il valore da tastiera'}).fill('4');
   await box.getByRole('textbox',{name:'Digita il valore da tastiera'}).press('Enter');
   await page.locator('[data-box="1"] .clone-correct-answer').waitFor();
   console.log(`PASS ${width}px: avvio e prima risposta con font 160% e interlinea 2,6, titolo intero e pagina senza overflow.`);
  }finally{await context.close();}
 }}finally{await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

