/* Verifica mirata delle indicazioni nel box (nel primo box di un sistema compare il metodo di sostituzione): dati fittizi, IA simulata. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out=process.env.TEST_OUTPUT||'/home/user/widget-equazioni-check/calcoli-ui-17nov';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true});
 await mockIA(context);
 await context.addInitScript(()=>localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:1.6,lineHeight:1.65,ruler:false,mode:'normale'})));
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
  const url=new URL('/?cornice=accessibilita-calcoli',base).href;
  await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:844px;border:0"></iframe></body></html>`);
  const view=page.frameLocator('iframe'),frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  await view.locator('.equation-widget[data-ready="true"]').waitFor({timeout:30000});
  await view.getByLabel('Cognome',{exact:true}).fill('Fittizio');await view.getByLabel('Nome',{exact:true}).fill('Prova');
  await view.getByRole('button',{name:'ENTRA',exact:true}).click();
  await view.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await view.getByLabel('Notazione da tastiera').fill('x/2+y/3=2; x-y=1');
  await view.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  const box=view.locator('[data-box="1"]');await box.waitFor({timeout:45000});
  await box.locator('[data-testid="risposta-box-1"]').waitFor({timeout:30000});
  assert((await box.locator('.clone-step-guidance').count())>0,'La prova richiede indicazioni nel box');
  const metrics=await frame.evaluate(()=>[...document.querySelectorAll('.clone-step-guidance p,.clone-step-prompt')].map(e=>({text:e.textContent,sh:e.scrollHeight,ch:e.clientHeight,sw:e.scrollWidth,cw:e.clientWidth,overflow:getComputedStyle(e).overflow})));
  assert(metrics.every(m=>m.sh<=m.ch+1&&m.sw<=m.cw+1),'Testo realmente tagliato: '+JSON.stringify(metrics));
  await view.getByRole('button',{name:'Cambia la modalità di lettura'}).click();
  assert.equal(await view.getByRole('button',{name:'Cambia la modalità di lettura'}).getAttribute('aria-pressed'),'true');
  const style=await box.locator('.clone-step-guidance').evaluate(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor,border:getComputedStyle(e).borderLeftColor}));
  assert.equal(style.color,'rgb(255, 255, 255)','Le nuove indicazioni devono avere testo bianco ad alto contrasto');
  assert.equal(style.background,'rgb(17, 17, 17)','Le nuove indicazioni devono avere sfondo scuro ad alto contrasto');
  await box.locator('.clone-step-guidance').scrollIntoViewIfNeeded();
  await page.screenshot({path:`${out}/contrasto-cornice-320.png`});
  const state=await frame.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2:cornice')));
  await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
  const input=box.getByLabel('Digita il valore da tastiera');await input.fill(state.exercise.steps[0].expected);await input.press('Enter');
  await box.locator('.clone-correct-answer').waitFor();
  const sizes=await box.evaluate(e=>({prompt:getComputedStyle(e.querySelector('.clone-step-prompt')).fontSize,green:getComputedStyle(e.querySelector('.clone-correct-line')).fontSize}));
  assert.equal(sizes.prompt,sizes.green,'Il corpo verde e il corpo nero devono avere la stessa dimensione');
  const green=await box.locator('.clone-correct-line').evaluate(e=>({scroll:e.scrollWidth,width:e.clientWidth}));
  assert(green.scroll<=green.width+1,'Risposta verde fuori dal box');
  assert.deepEqual(errors,[]);
  console.log('PASS cornice 320px, font 160%: indicazioni non tagliate, alto contrasto, corpo verde/nero uniforme, nessun overflow.');
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

