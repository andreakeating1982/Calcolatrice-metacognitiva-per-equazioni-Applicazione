/* Verifica in browser di più famiglie. Dati e risposte sono sintetici.
 * Ogni box è un calcolo numerico (nessuna scelta multipla e nessuna verifica finale); dopo la risposta la UNICA pillola bianca
 * mostra la progressione dell'equazione. Le forme che il percorso numerico non sa ancora guidare sono rifiutate con una spiegazione. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {mockIA} = require('./mock-ia.cjs');
const {capturePrintedPdf} = require('./cattura-pdf-test.cjs');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const examples = [
  {input:'x^2-5*x+6=0', kind:'quadratica', formula:'\\Delta=b^2-4ac'},
  {input:'x^4-5*x^2+4=0', kind:'biquadratica', formula:'\\Delta=b^2-4ac'},
  {input:'(x+1)/(x-1)=2', kind:'fratta'},
  {input:'|x+1|=3', kind:'valore-assoluto'},
  {input:'sin(x)=0', kind:'trigonometrica'},
  {input:'(x^2-2)*(x^2+x-1)=0',kind:'prodotto-con-radicali'},
  {input:'sqrt(x)=x^2',kind:'radice-con-secondo-grado'},
  {input:'|x^3-x|=|x^2-1|',kind:'due-valori-assoluti-cubici'},
  {input:'log2(x^3)=3',kind:'logaritmo-cubico'},
  {input:'x^3-x-1=0',kind:'polinomio-sturm'},
  {input:'((x^3+x+1)*(x^2-2))/(x^3+x+1)=0',kind:'fratta-sturm'},
  {input:'(x)^(1/3)=3',kind:'radice-cubica'},
  {input:'2^x=3',kind:'esponenziale-logaritmi'},
  {input:'2^(x)=2^(3-x)',kind:'esponenziale-confronto-esponenti'},
  {input:'log2(x)=1/2',kind:'logaritmo-radicale'},
  {input:'3+2*sqrt(x+1)=7',kind:'radice-non-isolata'},
  {input:'sqrt(x^3+1)=sqrt(x^2)',kind:'radici-dominio-algebrico'},
  {input:'|x-1|+|x+1|=4',kind:'assoluti-per-casi'},
  {input:'|x|^3+|x|=1',kind:'assoluti-isolamento-esatto'},
  {input:'8^x+2^x=1',kind:'esponenziale-isolamento-esatto'},
  {input:'8^x-3*4^x+1=0',kind:'esponenziale-base-comune'},
  {input:'2*sin(2*x+1)+3*cos(2*x+1)=1',kind:'seno-coseno-combinati'},
];
/** La pillola scrive il prodotto numero·lettera in forma naturale (2x); il passo grezzo conserva il puntino (2\\cdot x). */
const plain=t=>String(t).replace(/(\d)\\cdot\s*([a-z])/g,'$1$2');
const rejected = [
  {input:'tan(x)=2',kind:'trigonometrica-inversa',message:/soli calcoli numerici/i},
  {input:'|x|=x',kind:'insieme-condizionato',message:/soli calcoli numerici/i},
];
(async () => {
  const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    const selectedExamples=process.env.TEST_FILTER ? examples.filter(sample=>sample.kind===process.env.TEST_FILTER) : examples;
    assert(selectedExamples.length,'Nessun esempio corrisponde al filtro di collaudo');
    for(const sample of selectedExamples) {
      const ctx = await browser.newContext({viewport:{width:390,height:844}});
      await mockIA(ctx);
      const page = await ctx.newPage();
      try {
        await page.goto(base,{waitUntil:'networkidle',timeout:45000});
        await page.getByLabel('Cognome',{exact:true}).fill('Rossi');
        await page.getByLabel('Nome',{exact:true}).fill('Prova');
        await page.getByRole('button',{name:'ENTRA',exact:true}).click();
        await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
        await page.getByLabel('Notazione da tastiera').fill(sample.input);
        await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
        await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:30000});
        const current = await page.evaluate(() => JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
        const steps = current.exercise.steps;
        if(sample.formula) {
          assert(steps.some(s => s.formula?.includes(sample.formula)), `${sample.kind}: manca formula letterale delta`);
          assert(steps.some(s => s.formula?.includes('\\frac{-b\\pm\\sqrt{\\Delta}}{2a}')), `${sample.kind}: manca formula risolutiva`);
        }
        for (let i=0; i<steps.length; i++) {
          const box = page.locator(`[data-box="${i+1}"]`);
          await box.waitFor({timeout:20000});
          if(i===0&&['assoluti-isolamento-esatto','esponenziale-isolamento-esatto','seno-coseno-combinati'].includes(sample.kind)) {
            await box.scrollIntoViewIfNeeded();
            await page.screenshot({path:`/home/user/widget-equazioni-check/${sample.kind}-390.png`});
          }
          assert(await box.locator('[data-testid="operazione-box"] .math-content').count(),`${sample.kind}, box ${i+1}: operazione assente`);
          assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,`${sample.kind}, box ${i+1}: pillola anticipata`);
          assert.equal(await box.locator('.katex-error').count(),0,`${sample.kind}, box ${i+1}: LaTeX errato`);
          assert.notEqual(steps[i].kind,'choice',`${sample.kind}, box ${i+1}: nessuna scelta multipla, ogni box è un calcolo`);
          assert.equal(await box.getByRole('button',{name:'VERIFICA',exact:true}).count(),0,`${sample.kind}, box ${i+1}: nessuna verifica finale`);
          await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click({timeout:25000});
          const input = box.getByRole('textbox',{name:'Digita il valore da tastiera'});
          await input.fill(steps[i].expected); await input.press('Enter');
          try {await box.locator('.clone-correct-answer').waitFor({timeout:15000});}
          catch(error){
            console.error(`DIAGNOSI ${sample.kind}, box ${i+1}: ${JSON.stringify(steps[i])}\n${await box.innerText().catch(()=>'(box non disponibile)')}`);
            await page.screenshot({path:`/home/user/widget-equazioni-check/errore-${sample.kind}-box-${i+1}.png`}).catch(()=>{});
            throw error;
          }
          // la pillola riporta la progressione dell'equazione (non il solo risultato locale del box)
          assert.equal(await box.locator('[data-testid="pillola-equazione-calcolo"]').count(),1,`${sample.kind}, box ${i+1}: una sola pillola`);
          const shown=await box.locator('[data-testid="pillola-passaggio-da-copiare"] .math-content').last().getAttribute('aria-label');
          // La pillola mostra una delle righe di avanzamento del passo: l'equazione aggiornata, il calcolo ausiliario (riga distinta, es. quadrato
          // dell'ampiezza, m.c.m., delta) oppure il risultato locale del box. Un testo estraneo al passo fa fallire il collaudo.
          const candidates=[steps[i].equationProgressLatex,steps[i].calculationProgressLatex,steps[i].progressLatex].filter(Boolean).map(plain);
          // Nelle equazioni irrazionali la prima pillola può avere davanti la riga delle condizioni di esistenza (C.E.): la progressione resta invariata.
          const body=/^\\begin\{gathered\}\\text\{C\.E\.: \}/.test(shown)?plain(shown).replace(/^\\begin\{gathered\}\\text\{C\.E\.: \}.*?\\\\/,'').replace(/\\end\{gathered\}$/,''):plain(shown);
          assert(candidates.includes(plain(shown))||candidates.includes(body),`${sample.kind}, box ${i+1}: la pillola non mostra la progressione attesa\n+ ${shown}\n- ${candidates.join('\n- ')}`);
          assert.equal(await box.locator('.katex-error').count(),0,`${sample.kind}, box ${i+1}: progressione LaTeX errata`);
        }
        await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
        await page.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
        if(sample.kind==='biquadratica') await capturePrintedPdf(page,'/home/user/widget-equazioni-check/biquadratica-test.pdf');
        if(sample.kind==='polinomio-sturm') await capturePrintedPdf(page,'/home/user/widget-equazioni-check/sturm-test.pdf');
        if(['assoluti-isolamento-esatto','esponenziale-isolamento-esatto','seno-coseno-combinati','due-valori-assoluti-cubici','radice-con-secondo-grado','fratta'].includes(sample.kind))
          await capturePrintedPdf(page,`/home/user/widget-equazioni-check/${sample.kind}-test.pdf`);
        console.log(`PASS ${sample.kind} (IA simulata): ${steps.length} box con operazione, pillola, formule e feedback; PDF dove previsto.`);
      } finally { await ctx.close(); }
    }
    // Forme che il percorso con soli calcoli numerici non sa ancora guidare: rifiuto esplicito, nessun box e nessuna soluzione inventata.
    if(!process.env.TEST_FILTER) for(const sample of rejected) {
      const ctx = await browser.newContext({viewport:{width:390,height:844}});
      await mockIA(ctx);
      const page = await ctx.newPage();
      try {
        await page.goto(base,{waitUntil:'networkidle',timeout:45000});
        await page.getByLabel('Cognome',{exact:true}).fill('Rossi');
        await page.getByLabel('Nome',{exact:true}).fill('Prova');
        await page.getByRole('button',{name:'ENTRA',exact:true}).click();
        await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
        await page.getByLabel('Notazione da tastiera').fill(sample.input);
        await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
        const alert=page.getByRole('alert');
        await alert.waitFor({timeout:30000});
        assert.match(await alert.innerText(),sample.message,`${sample.kind}: la spiegazione del rifiuto non è chiara`);
        assert.equal(await page.locator('[data-box]').count(),0,`${sample.kind}: nessun box deve comparire`);
        assert.equal(await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).count(),0,`${sample.kind}: nessun esercizio costruito`);
        console.log(`PASS ${sample.kind}: forma non guidabile con soli calcoli numerici, rifiutata con spiegazione e senza box.`);
      } finally { await ctx.close(); }
    }
    // Rifiuto sicuro di un caso al di fuori della copertura.
    const ctx=await browser.newContext({viewport:{width:390,height:844}}); await mockIA(ctx); const page=await ctx.newPage();
    await page.goto(base,{waitUntil:'networkidle'}); await page.getByLabel('Cognome',{exact:true}).fill('Rossi'); await page.getByLabel('Nome',{exact:true}).fill('Prova');
    await page.getByRole('button',{name:'ENTRA',exact:true}).click(); await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
    await page.getByLabel('Notazione da tastiera').fill('sin(x)=x'); await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
    assert(await page.getByRole('alert').isVisible()); assert.equal(await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).count(),0);
    assert.equal(await page.getByText('IL MOTORE PREPARA I PASSAGGI…').count(),0,'Il messaggio di preparazione deve scomparire dopo il rifiuto');
    await page.getByLabel('Notazione da tastiera').fill('sin(x)=1');
    await page.getByRole('alert').waitFor({state:'hidden',timeout:5000});
    assert.equal(await page.getByRole('alert').count(),0,'Il vecchio errore deve sparire appena cambia la notazione');
    await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
    await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:30000});
    console.log('PASS caso non supportato: rifiuto esplicito, errore rimosso alla modifica e nuovo esercizio costruito.');
    await ctx.close();
  } finally { await browser.close(); }
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

