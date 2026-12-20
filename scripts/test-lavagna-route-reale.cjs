/* End-to-end reale: pagina 2, sessione anonima, route /api/ai/transcribe,
 * provider vision e normalizzazione. SOLO server Node locale con database
 * temporaneo separato; preparazione successiva simulata. Dati fittizi. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL;
if(!base||!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(base))throw Error('Usare esclusivamente un server locale con database isolato.');
const strokes=[
 [[24,18],[39,18],[43,23],[42,28],[36,33],[27,33],[36,33],[42,38],[43,44],[39,49],[24,49]],
 [[50,27],[64,46]],[[64,27],[50,46]],[[72,37],[90,37]],[[81,28],[81,46]],
 [[98,25],[102,19],[111,18],[117,22],[116,28],[111,34],[98,48],[117,48]],
 [[18,61],[124,61]],
 [[24,76],[39,76],[43,81],[42,86],[36,91],[27,91],[36,91],[42,96],[43,102],[39,107],[24,107]],
 [[50,85],[64,104]],[[64,85],[50,104]],[[73,95],[91,95]],[[104,82],[111,76],[111,107]],[[104,107],[117,107]],
 [[148,57],[166,57]],[[148,69],[166,69]],[[184,48],[178,50],[174,57],[174,70],[177,77],[184,80],[191,77],[194,70],[194,57],[190,50],[184,48]],
];
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});
 const statuses={},errors=[];let checked=false;
 try{
  await ctx.route('**/api/ai/transcribe',async route=>{
   const body=route.request().postDataJSON();assert.deepEqual(Object.keys(body).sort(),['bias','image','kind']);
   assert.equal(body.kind,'ink');assert.equal(body.bias,'equazione');assert.match(body.image,/^data:image\/png;base64,/);
   assert(!JSON.stringify(body).includes('Fittizio')&&!JSON.stringify(body).includes('Test'));checked=true;
   await route.continue();
  });
  await ctx.route('**/api/ai/prepara',route=>{
   const body=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({tags:body.steps.map(()=> 'calcolo')})});
  });
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{const p=new URL(r.url()).pathname;if(p==='/api/auth/sign-in/anonymous'||p==='/api/ai/transcribe')statuses[p]=r.status();});
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  const canvas=page.locator('.clone-piece-canvas canvas');await canvas.scrollIntoViewIfNeeded();const rect=await canvas.boundingBox();assert(rect);
  for(const s of strokes){await page.mouse.move(rect.x+s[0][0],rect.y+s[0][1]);await page.mouse.down();for(const [x,y] of s.slice(1))await page.mouse.move(rect.x+x,rect.y+y,{steps:2});await page.mouse.up();}
  const [response]=await Promise.all([
   page.waitForResponse(r=>new URL(r.url()).pathname==='/api/ai/transcribe',{timeout:70_000}),
   page.getByRole('button',{name:'AGGIUNGI PEZZO'}).click(),
  ]);
  assert.equal(response.status(),200,`Route IA reale HTTP ${response.status()}`);
  const reply=await response.json();assert(reply.text&&!reply.text.includes('?'));
  await page.locator('.clone-piece-row').waitFor({timeout:30_000});
  const latex=await page.locator('.clone-piece-display annotation[encoding="application/x-tex"]').first().textContent();
  assert.equal(latex,String.raw`\frac{3x+2}{3x-1}=0`,`Trascrizione diversa dal campione: ${latex}`);
  assert.equal(statuses['/api/auth/sign-in/anonymous'],200);assert.equal(statuses['/api/ai/transcribe'],200);assert(checked);
  await page.getByRole('button',{name:'Correggi con la tastiera il pezzo 1'}).click();
  assert((await page.getByLabel('Correggi con la tastiera il pezzo 1').inputValue()).includes('='));
  await page.getByRole('button',{name:'OK',exact:true}).click();
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45000});
  assert.deepEqual(errors,[]);
  console.log(`PASS pagina 2 end-to-end: sessione anonima e route reali su DB locale isolato; provider vision reale ha trascritto ${reply.text}; preparazione esercizio simulata.`);
 }finally{await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

