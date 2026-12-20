const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const cases=[
 {equation:'x^3-3*x^2+2*x=0',family:'Equazione polinomiale scomponibile',answers:['0','@Il numero provato è una radice','1','-3','2','@Pongo uguale a zero almeno un fattore','1','-3','2','9','8','1','2','1','0','0','0','0','0','0'],result:['0','2','1']},
 {equation:'sqrt(x^2+3)=x+1',family:'Equazione irrazionale',answers:['@Radicando e membro senza radice non negativi','@Elevo entrambi i membri al quadrato','-2','-2','1','@Sì, è ammesso','4','2'],result:['1']},
 {equation:'|x^2-1|=3',family:'Equazione con valore assoluto',answers:['@Maggiore o uguale a zero','@A=B oppure A=-B','1','0','-4','0','-16','16','2','-2','1','0','2','0','8','-8','@Nessuna soluzione reale','@Sì, è ammesso','3','3','@Sì, è ammesso','3','3'],result:['2','-2']},
 {equation:'4^x=8^(x-1)',family:'Equazione esponenziale',answers:['@Una relazione tra potenze delle due basi','3','2','@Moltiplico gli esponenti incrociando m e n','-1','-3','3','6','6'],result:['3']},
 {equation:'2^x=(1/4)^(x-3)',family:'Equazione esponenziale',answers:['@Una relazione tra potenze delle due basi','2','1','@Moltiplico gli esponenti incrociando m e n e cambio il segno di uno','3','6','2','2','2'],result:['2']},
];
(async()=>{const browser=await chromium.launch({headless:true});const errors=[];
for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}});page.on('pageerror',e=>errors.push(`${width}: ${e}`));
 await page.goto('http://localhost:3000/',{waitUntil:'networkidle'});await page.waitForTimeout(500);
 await page.getByLabel('Cognome').fill('Prova');await page.getByLabel('Nome',{exact:true}).fill('Studente');await page.getByRole('button',{name:'ENTRA'}).click();
 for(let k=0;k<cases.length;k++){
  const c=cases[k];await page.getByLabel('LA TUA EQUAZIONE').fill(c.equation);await page.getByRole('button',{name:'CREA IL PERCORSO'}).click();
  assert((await page.locator('.exercise-title').innerText()).includes(c.family));
  assert.equal(await page.locator('.step-card').count(),1);assert.equal(await page.locator('.result-card').count(),0);assert.equal(await page.locator('.reveal').count(),0);
  if(k===0){await page.getByLabel('La tua risposta').fill('999');await page.locator('.step-card.active').getByRole('button',{name:'VERIFICA',exact:true}).click();assert(await page.getByText('Non è ancora corretto.',{exact:false}).isVisible());}
  for(let i=0;i<c.answers.length;i++){
   const active=page.locator('.step-card.active'),value=c.answers[i];
   if((k===0&&i===2)||(k===3&&i===1)||(k===4&&i===1)){
    await active.scrollIntoViewIfNeeded();await page.screenshot({path:`/home/user/equazioni-qa/ampliamento-${width}-${k}.png`});
    assert.equal(await active.locator('.katex-error').count(),0,`formula ${c.equation}`);
   }
   if(value.startsWith('@'))await active.getByRole('button',{name:value.slice(1),exact:true}).click();else await active.getByLabel('La tua risposta').fill(value);
   await active.getByRole('button',{name:'VERIFICA',exact:true}).click();
   if(i<c.answers.length-1)assert.equal(await page.locator('.result-card').count(),0,`soluzione anticipata ${c.equation}`);
  }
  assert(await page.getByText('HAI COMPLETATO IL PERCORSO').isVisible());
  const result=(await page.locator('.result-card').innerText()).replace(/[−–]/g,'-').replace(/\s+/g,'');
  for(const r of c.result)assert(result.includes(r),`${c.equation}: ${result}`);
  assert.equal(await page.locator('.katex-error').count(),0,`KaTeX ${c.equation}`);
  const scroll=await page.evaluate(()=>({w:document.documentElement.scrollWidth,c:document.documentElement.clientWidth}));assert(scroll.w<=scroll.c+1,`${width}: overflow ${JSON.stringify(scroll)}`);
  if(k===0||k===2||k===4){await page.emulateMedia({media:'print'});await page.pdf({path:`/home/user/equazioni-qa/ampliamento-${width}-${k}.pdf`,format:'A4'});await page.emulateMedia({media:'screen'});}
  console.log('PASS',width,c.equation);await page.getByRole('button',{name:'MODIFICA EQUAZIONE'}).click();
 }
 await page.getByLabel('LA TUA EQUAZIONE').fill('x^3+x+1=0');await page.getByRole('button',{name:'CREA IL PERCORSO'}).click();assert(await page.getByRole('alert').isVisible());
 await page.close();
}
await browser.close();assert.deepEqual(errors,[]);console.log('PASS nuove famiglie su desktop e mobile');
})().catch(e=>{console.error(e);process.exit(1)});

