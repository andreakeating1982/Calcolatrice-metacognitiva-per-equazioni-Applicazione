/* Prova IA reale attraverso l'interfaccia con nomi ed equazioni sintetici. */
const { chromium }=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const page=await context.newPage();
 const errors=[]; page.on('pageerror',e=>errors.push(String(e)));
 let sent=''; page.on('request',r=>{if(r.url().includes('/api/ai/prepara'))sent=r.postData()||'';});
 try {
  await page.goto(base,{waitUntil:'networkidle'});
  await page.getByLabel('Cognome',{exact:true}).fill('Esempio');
  await page.getByLabel('Nome',{exact:true}).fill('Prova');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  assert.equal(await page.getByText(/Il dettato usa il browser/).count(),0);
  assert.equal(await page.getByRole('link',{name:'accedi'}).count(),0);
  await page.getByLabel('Testo dettato').fill('due x più tre uguale sette');
  await page.getByRole('button',{name:'ANALIZZA CON IA'}).click();
  await page.waitForFunction(()=>document.querySelector('[aria-label="Notazione da tastiera"]')?.value?.includes('='),null,{timeout:90000});
  const notation=await page.getByLabel('Notazione da tastiera').inputValue();
  assert(/2.*x.*3.*=.*7/i.test(notation),`Trascrizione inattesa: ${notation}`);
  await page.getByLabel('Notazione da tastiera').fill('2*x+3=7');
  const button=page.getByRole('button',{name:"CONFERMA ESERCIZIO"});
  assert(!(await button.innerText()).includes('🤖'),'L\'icona del robot non deve più esserci sul pulsante');
  await button.click();
  await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:90000});
  assert(!sent.includes('Esempio') && !sent.includes('Prova'),'I dati dello studente sono finiti nella richiesta IA');
  assert.equal(await page.getByRole('button',{name:'MODIFICA EQUAZIONE'}).count(),0);
  assert.equal(await page.getByText(/PERCORSO PREPARATO DAL MOTORE LOCALE/).count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: trascrizione e costruzione IA reali dal telefono emulato, senza accesso manuale e senza invio del nome; pulsante originale e nessun fallback silenzioso.');
 } finally {await context.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

