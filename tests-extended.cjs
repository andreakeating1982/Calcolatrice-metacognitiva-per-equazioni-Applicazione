const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const cases=[
 {equation:'(x+1)/(x-1)=2',family:'Equazione fratta',answers:['1','@Moltiplicare entrambi i membri per i denominatori','-1','-3','3','@Sì, è ammesso','2','2'],result:'3'},
 {equation:'(x-1)/(x-1)=1',family:'Equazione fratta',answers:['1','@Moltiplicare entrambi i membri per i denominatori','0','0','@Tutti i numeri reali','@Tutti i reali che rispettano le condizioni di esistenza'],result:'Tutti i numeri reali tranne: 1.'},
 {equation:'sqrt(x+3)=x-3',family:'Equazione irrazionale',answers:['@Radicando e membro senza radice non negativi','@Elevo entrambi i membri al quadrato','-1','7','-6','49','24','25','1','6','@No, va escluso','@Sì, è ammesso','9','3'],result:'6'},
 {equation:'|x+1|=3',family:'Equazione con valore assoluto',answers:['@Maggiore o uguale a zero','@A=B oppure A=-B','1','2','2','1','-4','-4','@Sì, è ammesso','3','3','@Sì, è ammesso','3','3'],result:'-4'},
 {equation:'2^(x+1)=8',family:'Equazione esponenziale',answers:['@Gli esponenti','3','1','2','2','3','3'],result:'2'},
 {equation:'log2(x)=3',family:'Equazione logaritmica',answers:['@Deve essere maggiore di zero','@L’argomento è la base elevata al numero dato','8','1','8','8','@Sì, è ammesso','8','8'],result:'8'},
 {equation:'sin(x)=0',family:'Equazione trigonometrica',answers:['1','0','@0','@π','0','0','1','@Sostituisco un valore intero di k nell’equazione iniziale'],result:'π'},
 {equation:'cos(2*x+1)=0',family:'Equazione trigonometrica',answers:['2','1','@π/2','@π','-1/2','1/4','1/2','@Sostituisco un valore intero di k nell’equazione iniziale'],result:'π'},
 {equation:'tan(-2*x+1)=1',family:'Equazione trigonometrica',answers:['@Quando il coseno dell’argomento è diverso da zero','-2','1','@π/4','@π','1/2','-1/8','1/2','@Sostituisco un valore intero di k nell’equazione iniziale'],result:'π'},
];
(async()=>{const browser=await chromium.launch({headless:true});let errors=[];
 for(const width of [1440,390]){const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1});page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://localhost:3000/',{waitUntil:'networkidle'});await page.waitForTimeout(500);await page.getByLabel('Cognome').fill('Prova');await page.getByLabel('Nome',{exact:true}).fill('Studente');await page.getByRole('button',{name:'ENTRA'}).click();
 for(let k=0;k<cases.length;k++){const c=cases[k];await page.getByLabel('LA TUA EQUAZIONE').fill(c.equation);
 const errCount=await page.locator('.equation-preview .katex-error').count();assert.equal(errCount,0,`formula non renderizzata ${c.equation}`);
 if(k===2||k===5||k===6)await page.screenshot({path:`/home/user/equazioni-qa/input-${width}-${k}.png`,fullPage:true});
 await page.getByRole('button',{name:'CREA IL PERCORSO'}).click();assert((await page.locator('.exercise-title').innerText()).includes(c.family));
 assert.equal(await page.locator('.step-card').count(),1);assert.equal(await page.getByText('Soluzione di questo box:',{exact:false}).count(),0);
 for(let i=0;i<c.answers.length;i++){const v=c.answers[i];if(v.startsWith('@'))await page.locator('.step-card.active').getByRole('button',{name:v.slice(1),exact:true}).click();else await page.getByLabel('La tua risposta').fill(v);
 await page.locator('.step-card.active').getByRole('button',{name:'VERIFICA',exact:true}).click();
 if(i===0 && (k===0||k===2||k===5))await page.screenshot({path:`/home/user/equazioni-qa/step-${width}-${k}.png`,fullPage:true});
 }
 assert(await page.getByText('HAI COMPLETATO IL PERCORSO').isVisible());const result=(await page.locator('.result-card').innerText()).replace(/[−–]/g,'-').replace(/\s+/g,'');assert(result.includes(c.result.replace(/\s+/g,'')),`${c.equation}: ${result}`);
 assert.equal(await page.locator('.katex-error').count(),0,`KaTeX in ${c.equation}`);
 const scroll=await page.evaluate(()=>({w:document.documentElement.scrollWidth,c:document.documentElement.clientWidth}));assert(scroll.w<=scroll.c+1,`${width}: overflow ${JSON.stringify(scroll)}`);
 if(k===0||k===2||k===5||k===7){await page.emulateMedia({media:'print'});await page.pdf({path:`/home/user/equazioni-qa/print-${width}-${k}.pdf`,format:'A4'});await page.emulateMedia({media:'screen'});}
 console.log('PASS',width,c.equation);await page.getByRole('button',{name:'MODIFICA EQUAZIONE'}).click();
 }
 await page.close();}await browser.close();assert.deepEqual(errors,[]);console.log('PASS tutte le famiglie a 1440 e 390 px');
})().catch(e=>{console.error(e);process.exit(1)});

