const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});
for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://localhost:3000/',{waitUntil:'networkidle'});
 await page.waitForTimeout(500);
 await page.getByLabel('Cognome').fill('Prova');await page.getByLabel('Nome',{exact:true}).fill('Studente');await page.getByRole('button',{name:'ENTRA'}).click();
 await page.getByLabel('LA TUA EQUAZIONE').fill('1/(x^2-1)=1');
 await page.getByRole('button',{name:'CREA IL PERCORSO'}).click();
 const active=page.locator('.step-card.active');
 assert.match(await active.innerText(),/segno più/);
 assert.match(await active.innerText(),/DENOMINATORE DA CONTROLLARE/);
 await page.screenshot({path:`/home/user/equazioni-qa/domain-${width}.png`,fullPage:true});
 await page.getByLabel('La tua risposta').fill('1');await page.getByRole('button',{name:'VERIFICA',exact:true}).click();
 assert.match(await page.locator('.step-card.active').innerText(),/segno meno/);
 await page.getByLabel('La tua risposta').fill('-1');await page.getByRole('button',{name:'VERIFICA',exact:true}).click();
 assert.match(await page.locator('.step-card.active').innerText(),/denominatori/);
 assert.deepEqual(errors,[]);console.log(`PASS condizioni dominio quadratiche ${width}px`);await page.close();
}await browser.close();})().catch(e=>{console.error(e);process.exit(1)});

