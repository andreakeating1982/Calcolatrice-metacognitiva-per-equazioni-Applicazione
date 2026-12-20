/* Digitazione effettiva in browser, desktop e telefono; IA simulata.
 * Test sintetici, nessuna voce reale o dato personale. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-notazioni-check';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:900},...(width===390?{hasTouch:true,isMobile:true}:{})});
  await mockIA(context);const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base,{waitUntil:'networkidle'});
  await page.getByLabel('Cognome').fill('Test');await page.getByLabel('Nome',{exact:true}).fill('Studente');
  await page.getByRole('button',{name:'ENTRA'}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  const field=page.getByLabel('Notazione da tastiera');
  const examples=[['(25)^(1/2)','√(25)'],['(27)^(1/3)','∛(27)'],['(16)^(1/4)','∜(16)'],['(27)^(-1/3)','⁻³√(27)'],['(8/27)^(1/3)','∛(8⁄27)'],['0.1666...',String.raw`0,1\overline{6}`],['{x+1}=2','{x+1}=2']];
  for(const [sequence,expected] of examples){await field.fill('');await field.pressSequentially(sequence,{delay:2});assert.equal(await field.inputValue(),expected,`${width}: ${sequence}`);}
  await page.screenshot({path:`${out}/notazioni-${width}.png`,fullPage:true});
  await field.fill('');await field.pressSequentially('(x)^(1/2)=3',{delay:2});
  assert.equal(await field.inputValue(),'√(x)=3');
  await page.getByRole('button',{name:"CONFERMA ESERCIZIO"}).click();
  await page.locator('[data-box="1"]').waitFor({state:'visible',timeout:30000});
  assert.equal(await page.locator('[role=alert]').count(),0,'Equazione con radice non costruita');
  await context.close();

  const second=await browser.newContext({viewport:{width,height:width===390?844:900},...(width===390?{hasTouch:true,isMobile:true}:{})});
  await mockIA(second);const p=await second.newPage();p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(base,{waitUntil:'networkidle'});await p.getByLabel('Cognome').fill('Test');await p.getByLabel('Nome',{exact:true}).fill('Studente');await p.getByRole('button',{name:'ENTRA'}).click();
  await p.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await p.getByLabel('Notazione da tastiera').fill('3*x=1');await p.getByRole('button',{name:"CONFERMA ESERCIZIO"}).click();
  // 3x=1 ha un solo box numerico («Isolo la x»): il periodico 0.3333... vale esattamente 1/3.
  for(const [index,value] of [[1,'0.3333...']]){
   const box=p.locator(`[data-box="${index}"]`);await box.waitFor({state:'visible',timeout:30000});
   await box.getByRole('button',{name:/DIGITA IL VALORE/}).click();
   const input=box.getByLabel('Digita il valore da tastiera');await input.fill(value);await input.press('Enter');
   await box.locator('.clone-correct-answer').waitFor({state:'visible',timeout:15000});
  }
  assert.equal(await p.locator('[data-box="1"] .clone-feedback').count(),0);assert.equal(await p.locator('[data-box="1"]').getByRole('status').filter({hasText:/non torna ancora/i}).count(),0,'Il periodico esatto non deve essere segnalato come errore');
  await p.screenshot({path:`${out}/periodico-corretto-${width}.png`,fullPage:true});
  assert.deepEqual(errors,[],'Errori JavaScript');
  console.log(`PASS ${width}px: digitazione carattere per carattere, radici e graffe, costruzione e risposta periodica esatta; IA simulata.`);
  await second.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

