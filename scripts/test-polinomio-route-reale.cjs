/* Route della risposta polinomiale: sessione anonima e provider vision reali
 * SOLO su server locale con PostgreSQL isolato. Preparazione esercizio simulata.
 * Tratti e nominativi fittizi: nessun dato di studenti o risposta attesa inviati. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL;
if(!base||!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(base))throw Error('Usare soltanto un server locale con database isolato.');
const strokes=[
 [[18,38],[23,32],[23,74]],[[16,74],[30,74]],
 [[40,33],[35,38],[33,50],[34,65],[40,73],[47,74],[53,68],[55,54],[54,42],[49,34],[40,33]],
 [[63,45],[77,68]],[[77,45],[63,68]],
 [[84,33],[87,27],[93,25],[98,27],[99,32],[96,36],[85,45],[99,45]],
 [[108,56],[126,56]],
 [[137,38],[142,32],[142,74]],[[135,74],[149,74]],
 [[169,33],[154,33],[153,50],[163,49],[169,53],[171,61],[168,70],[163,74],[154,73]],
 [[179,45],[193,68]],[[193,45],[179,68]],
];
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});
 const statuses={},errors=[];let checked=false;
 try{
  await context.route('**/api/ai/prepara',route=>{
   const body=route.request().postDataJSON();
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({tags:body.steps.map(()=> 'calcolo')})});
  });
  await context.route('**/api/ai/transcribe',async route=>{
   const body=route.request().postDataJSON();assert.deepEqual(Object.keys(body).sort(),['bias','image','kind']);
   assert.equal(body.kind,'ink');assert.equal(body.bias,'polinomio');assert.match(body.image,/^data:image\/png;base64,/);
   assert(!JSON.stringify(body).includes('Fittizio')&&!JSON.stringify(body).includes('10x^2-15x'));checked=true;
   await route.continue();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{const p=new URL(r.url()).pathname;if(p==='/api/auth/sign-in/anonymous'||p==='/api/ai/transcribe')statuses[p]=r.status();});
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('(2x-3)*5x=0');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  const box=page.locator('[data-box="1"]'),canvas=box.locator('.clone-answer-canvas canvas');
  await canvas.scrollIntoViewIfNeeded();const rect=await canvas.boundingBox();assert(rect&&rect.width>200&&rect.height>75);
  for(const s of strokes){await page.mouse.move(rect.x+s[0][0],rect.y+s[0][1]);await page.mouse.down();for(const [x,y] of s.slice(1))await page.mouse.move(rect.x+x,rect.y+y,{steps:3});await page.mouse.up();}
  const [response]=await Promise.all([
   page.waitForResponse(r=>new URL(r.url()).pathname==='/api/ai/transcribe',{timeout:75000}),
   box.getByRole('button',{name:'RICONOSCI',exact:true}).click(),
  ]);
  assert.equal(response.status(),200,`Route IA reale HTTP ${response.status()}`);
  const reply=await response.json();assert(typeof reply.text==='string'&&reply.text.length);
  await page.waitForTimeout(1600);
  const recognized=!!(await box.locator('.clone-correct-answer').count());
  if(!recognized){
   // La precisione della grafia non è garantita; la tastiera consente la
   // correzione senza fingere che il campione sia stato letto correttamente.
   await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   const input=box.getByLabel('Digita il valore da tastiera');await input.fill('10x^2-15x');await input.press('Enter');
   await box.locator('.clone-correct-answer').waitFor({timeout:15000});
  }
  assert.equal(statuses['/api/auth/sign-in/anonymous'],200);assert.equal(statuses['/api/ai/transcribe'],200);assert(checked);assert.deepEqual(errors,[]);
  console.log(`PASS route polinomio: auth e route reali su DB isolato, provider vision reale ha trascritto ${JSON.stringify(reply.text)}; ${recognized?'campione accettato dal motore':'campione corretto da tastiera dopo la lettura'}; preparazione esercizio simulata.`);
 }finally{await context.close();await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

