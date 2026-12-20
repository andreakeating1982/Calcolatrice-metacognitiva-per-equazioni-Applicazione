const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const cases=JSON.parse(execFileSync('pnpm',['exec','tsx','tests-ampliamento3-data.ts'],{encoding:'utf8'}));
(async()=>{
 const browser=await chromium.launch({headless:true});const errors=[];
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}});
  page.on('pageerror',e=>errors.push(`${width}: ${e}`));
  await page.goto('http://localhost:3000/',{waitUntil:'networkidle'});await page.waitForTimeout(500);
  await page.getByLabel('Cognome').fill('Prova');await page.getByLabel('Nome',{exact:true}).fill('Studente');await page.getByRole('button',{name:'ENTRA'}).click();
  for(let ci=0;ci<cases.length;ci++){
   const test=cases[ci];await page.getByLabel('LA TUA EQUAZIONE').fill(test.original);await page.getByRole('button',{name:'CREA IL PERCORSO'}).click();
   assert((await page.locator('.exercise-title').innerText()).includes(test.family),test.original);
   assert.equal(await page.locator('.step-card').count(),1,test.original);
   assert.equal(await page.locator('.result-card').count(),0,test.original);
   assert.equal(await page.locator('.reveal').count(),0,test.original);
   if(ci===0){
    const initial=page.locator('.step-card.active');await initial.getByRole('button',{name:'MOSTRA SOLUZIONE'}).click();assert.equal(await initial.locator('.reveal').count(),1);await initial.getByRole('button',{name:'NASCONDI SOLUZIONE'}).click();assert.equal(await initial.locator('.reveal').count(),0);
   }
   for(let i=0;i<test.steps.length;i++){
    const step=test.steps[i],active=page.locator('.step-card.active');
    assert.equal(await active.count(),1,`${test.original} step ${i+1}`);
    if((ci===0&&i===0)||(ci===5&&step.title==='Calcolo la potenza')||(ci===8&&i===0)){
     await active.scrollIntoViewIfNeeded();await page.screenshot({path:`/home/user/equazioni-qa/terzo-${width}-${ci}.png`});
    }
    if(step.kind==='choice')await active.getByRole('button',{name:step.expected,exact:true}).click();else await active.getByLabel('La tua risposta').fill(step.expected);
    await active.getByRole('button',{name:'VERIFICA',exact:true}).click();
    if(i<test.steps.length-1)assert.equal(await page.locator('.result-card').count(),0,`Risultato anticipato: ${test.original}`);
   }
   assert(await page.getByText('HAI COMPLETATO IL PERCORSO').isVisible(),test.original);
   if(test.note)assert((await page.locator('.result-card').innerText()).includes(test.note),test.original);
   assert.equal(await page.locator('.katex-error').count(),0,`KaTeX ${test.original}`);
   const scroll=await page.evaluate(()=>({w:document.documentElement.scrollWidth,c:document.documentElement.clientWidth}));assert(scroll.w<=scroll.c+1,`${width} overflow ${test.original}`);
   if([0,3,5,6,8].includes(ci)){await page.emulateMedia({media:'print'});await page.pdf({path:`/home/user/equazioni-qa/terzo-${width}-${ci}.pdf`,format:'A4',printBackground:true});await page.emulateMedia({media:'screen'});}
   console.log(`PASS ${width} ${test.original}: ${test.steps.length} box`);
   await page.getByRole('button',{name:'MODIFICA EQUAZIONE'}).click();
  }
  for(const invalid of ['sqrt(x)=sqrt(x)','log2(x)=1/2','1/(x^3+x+1)=0']){await page.getByLabel('LA TUA EQUAZIONE').fill(invalid);await page.getByRole('button',{name:'CREA IL PERCORSO'}).click();assert(await page.getByRole('alert').isVisible(),invalid);}
  await page.close();
 }
 await browser.close();assert.deepEqual(errors,[]);console.log('PASS percorsi, rifiuti e stampa desktop/mobile');
})().catch(e=>{console.error(e);process.exit(1)});

