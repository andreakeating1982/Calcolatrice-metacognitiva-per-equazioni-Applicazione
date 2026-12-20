/* Prova del microfono usando un segnale sintetico e risposta IA simulata.
 * Non registra la voce né usa o modifica dati personali nel database. */
const {chromium} = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const {mockIA} = require('./mock-ia.cjs');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const wav = '/tmp/widget-equazioni-segnale.wav';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${wav}`,'--use-fake-ui-for-media-stream']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,permissions:['microphone']});
 await mockIA(ctx);
 const recorded=[];
 await ctx.route('**/api/ai/audio',async route=>{
  const body=route.request().postDataJSON();
  assert(body.audio.startsWith('data:audio/wav;base64,'),'L’audio non è un WAV');
  const bytes=Buffer.from(body.audio.split(',')[1],'base64');
  assert(bytes.length>1000 && bytes.subarray(0,4).toString()==='RIFF' && bytes.subarray(8,12).toString()==='WAVE','Intestazione audio non valida');
  assert.equal(bytes.readUInt32LE(24),16000,'Il WAV deve essere a 16 kHz');
  let loud=false;for(let i=44;i+1<bytes.length;i+=2)if(Math.abs(bytes.readInt16LE(i))>300){loud=true;break;}
  assert(loud,'Il segnale registrato è silenzioso');
  recorded.push(bytes.length);
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({spoken:'due x più tre uguale sette',notation:'2x+3=7'})});
 });
 const page=await ctx.newPage();
 try {
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.getByLabel('Cognome',{exact:true}).fill('Esempio');
  await page.getByLabel('Nome',{exact:true}).fill('Prova');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByRole('button',{name:'Inizia a registrare il dettato'}).click();
  await page.getByRole('button',{name:'Ferma la registrazione e trascrivi'}).waitFor({timeout:10000});
  await page.waitForTimeout(1800);
  await page.getByRole('button',{name:'Ferma la registrazione e trascrivi'}).click();
  const value=page.getByRole('textbox',{name:'Notazione da tastiera'});
  await page.waitForFunction(()=>document.querySelector('[aria-label="Notazione da tastiera"]')?.value==='2x+3=7',null,{timeout:30000});
  assert.equal(recorded.length,1,'La registrazione manuale deve inviare una sola richiesta');
  assert.equal(await value.inputValue(),'2x+3=7');
  await page.getByRole('button',{name:'CANCELLA',exact:true}).first().click();
  await page.getByRole('button',{name:'Inizia a registrare il dettato'}).click();
  await page.getByRole('button',{name:'Ferma la registrazione e trascrivi'}).waitFor({timeout:10000});
  await page.waitForFunction(()=>document.querySelector('[aria-label="Notazione da tastiera"]')?.value==='2x+3=7',null,{timeout:30000});
  assert.equal(recorded.length,2,'L’arresto automatico deve inviare una sola richiesta');
  assert.equal(await value.inputValue(),'2x+3=7','Il risultato automatico non deve essere duplicato');
  // Una seconda registrazione con identica trascrizione è un nuovo pezzo,
  // non un duplicato da scartare: può essere necessaria all'alunno.
  await page.getByRole('button',{name:'Inizia a registrare il dettato'}).click();
  await page.getByRole('button',{name:'Ferma la registrazione e trascrivi'}).waitFor({timeout:10000});
  await page.waitForFunction(()=>document.querySelector('[aria-label="Notazione da tastiera"]')?.value==='2x+3=72x+3=7',null,{timeout:30000});
  assert.equal(recorded.length,3,'La seconda registrazione automatica deve produrre un nuovo risultato');
  console.log(`PASS: acquisizione audio sintetica, WAV ${recorded.join('/') } byte, arresto manuale e due arresti automatici con testo ripetuto; risposta IA simulata.`);
 } finally {await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

