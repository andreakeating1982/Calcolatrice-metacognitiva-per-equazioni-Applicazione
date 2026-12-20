/* Foto sintetica di sistema quadratico: provider IA reale e database isolato.
 * Non usare con dati di alunni o con il database condiviso. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.TEST_URL;
if(!base||!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(base))throw Error('Usare soltanto un server locale isolato.');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await ctx.newPage(),responses=[],requests=[],errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/ai/'))requests.push(r.postData()||'');});
 page.on('response',r=>{const p=new URL(r.url()).pathname;if(p.startsWith('/api/ai/')||p.includes('/sign-in/anonymous'))responses.push(r);});
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.locator('.equation-widget[data-ready="true"]').waitFor({timeout:30000});
  await page.getByLabel('Cognome',{exact:true}).fill('CognomeFittizio');
  await page.getByLabel('Nome',{exact:true}).fill('NomeFittizio');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('x^2+y^2=5;x^2-y^2=3');
  const sample='/home/user/widget-equazioni-check/foto-sistema-quadratico-calcoli.png';
  fs.mkdirSync('/home/user/widget-equazioni-check',{recursive:true});
  await page.locator('.clone-math-preview').screenshot({path:sample});
  await page.getByRole('button',{name:'CHIUDI LA TRASCRIZIONE'}).click();
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]').setInputFiles(sample);
  const dialog=page.getByRole('dialog');await dialog.waitFor();await dialog.getByRole('button',{name:'Ritaglia',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  const result=await Promise.race([
   page.locator('.clone-piece-row .clone-piece-display .math-content').waitFor({timeout:90000}).then(()=> 'ok'),
   page.locator('.clone-input-error').waitFor({timeout:90000}).then(()=> 'error'),
  ]);
  if(result==='error')throw Error('Trascrizione: '+await page.locator('.clone-input-error').innerText());
  const text=await page.locator('.clone-piece-row .clone-piece-display .math-content').getAttribute('aria-label');
  assert.equal(text.replace(/\*/g,''),'x^2+y^2=5;x^2-y^2=3','Trascrizione non corrispondente a entrambe le equazioni');
  assert(responses.some(r=>new URL(r.url()).pathname==='/api/ai/transcribe'&&r.status()===200),'Foto IA non completata');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  try{await page.locator('[data-box="1"]').waitFor({timeout:120000});}
  catch(e){console.error('Preparazione:',await page.locator('.clone-input-error,.clone-build-status').allTextContents());throw e;}
  const ex=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v1')).exercise);
  assert.match(ex.family,/sistema polinomiale fino al secondo grado/i);
  assert(ex.steps.length>=20&&ex.steps.every(s=>s.kind!=='choice'&&!s.options?.length));
  assert.deepEqual(new Set(ex.answers),new Set(['2;1','2;-1','-2;1','-2;-1']));
  const prep=responses.filter(r=>new URL(r.url()).pathname==='/api/ai/prepara');
  assert(prep.length>0&&prep.every(r=>r.status()===200));
  for(const response of prep){const body=response.request().postDataJSON();assert(body.steps.length<=24&&body.steps.every(s=>!('expected'in s)&&!('options'in s)));}
  assert(requests.every(r=>!r.includes('CognomeFittizio')&&!r.includes('NomeFittizio')),'Dati studente nella richiesta IA');
  for(let i=0;i<3;i++){
   const box=page.locator(`[data-box="${i+1}"]`);await box.waitFor();
   assert.equal(await page.locator('.clone-choice').count(),0);
   await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   const input=box.getByLabel('Digita il valore da tastiera');await input.fill(ex.steps[i].expected);await input.press('Enter');
   await box.locator('.clone-correct-answer').waitFor({timeout:15000});
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS foto sintetica IA reale: due equazioni separate; ${ex.steps.length} box numerici, quattro coppie certificate e primi tre box completati; nessun nome inviato.`);
 }finally{await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

