/* End-to-end reale del box monomiale: auth, route e provider vision reali,
 * solo su server locale con database isolato. Preparazione IA simulata. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const { assertEsito } = require('./esito-box.cjs');
const base=process.env.TEST_URL;
if(!base||!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(base))throw Error('Usare soltanto un server locale con database isolato.');
const strokes=[
 [[48,26],[38,32],[32,46],[32,62],[37,70],[47,72],[54,67],[55,58],[49,52],[39,52],[33,58]],
 [[64,50],[78,68]],[[78,50],[64,68]],[[85,39],[90,34],[97,34],[100,38],[98,43],[86,49],[100,49]],
];
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});
 const statuses={},errors=[];let checked=false;
 try{
  await ctx.route('**/api/ai/prepara',route=>{
   const body=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({tags:body.steps.map(()=> 'calcolo')})});
  });
  await ctx.route('**/api/ai/transcribe',async route=>{
   const body=route.request().postDataJSON();assert.deepEqual(Object.keys(body).sort(),['bias','image','kind']);
   assert.equal(body.kind,'ink');assert.equal(body.bias,'monomio');assert.match(body.image,/^data:image\/png;base64,/);
   assert(!JSON.stringify(body).includes('Fittizio')&&!JSON.stringify(body).includes('Test'));checked=true;
   await route.continue();
  });
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{const p=new URL(r.url()).pathname;if(p==='/api/auth/sign-in/anonymous'||p==='/api/ai/transcribe')statuses[p]=r.status();});
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('(3*x+1)*(2*x-2)=3');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45000});
  const box=page.locator('[data-box="1"]'),canvas=box.locator('.clone-answer-canvas canvas');
  await canvas.scrollIntoViewIfNeeded();const rect=await canvas.boundingBox();assert(rect);
  for(const s of strokes){await page.mouse.move(rect.x+s[0][0],rect.y+s[0][1]);await page.mouse.down();for(const [x,y] of s.slice(1))await page.mouse.move(rect.x+x,rect.y+y,{steps:3});await page.mouse.up();}
  const [response]=await Promise.all([
   page.waitForResponse(r=>new URL(r.url()).pathname==='/api/ai/transcribe',{timeout:70_000}),
   box.getByRole('button',{name:'RICONOSCI',exact:true}).click(),
  ]);
  assert.equal(response.status(),200,`Route IA reale HTTP ${response.status()}`);
  const reply=await response.json();assert(reply.text&&!reply.text.includes('?'));
  await box.locator('.clone-correct-answer').waitFor({timeout:30_000});
  await assertEsito(box, 1, 'box');
  assert.equal(statuses['/api/auth/sign-in/anonymous'],200);assert.equal(statuses['/api/ai/transcribe'],200);assert(checked);assert.deepEqual(errors,[]);
  console.log(`PASS box monomio end-to-end: sessione anonima e route reali su DB locale isolato; provider vision reale ha trascritto ${reply.text}; preparazione esercizio simulata.`);
 }finally{await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

