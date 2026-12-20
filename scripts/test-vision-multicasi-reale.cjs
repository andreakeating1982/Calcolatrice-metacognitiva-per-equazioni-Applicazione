/* Vision reale: quattro esempi sintetici disegnati, senza DB né dati alunno.
 * Le immagini usano strokesToInkImage e il prompt impiegati dalla route. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
(async()=>{
 const env=require('dotenv').parse(fs.readFileSync(path.join(__dirname,'../.env')));
 const key=process.env.EASY_PEASY_API_KEY||env.EASY_PEASY_API_KEY;
 assert(key,'Servizio IA non configurato');
 const samples=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/tratti-sintetici-riconoscimento.json'),'utf8'));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage(); await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  for(const sample of samples){
   const rendered=await page.evaluate(async ({strokes,complex})=>{
    const ink=await import('/src/lib/handwritingInk.ts');
    const prompt=await import('/src/lib/handwritingPrompt.ts');
    return {image:ink.strokesToInkImage(strokes),prompt:prompt.handwritingPrompt(complex?'lettera':'cifra')};
   },sample);
   assert.match(rendered.image,/^data:image\/png;base64,/);assert(rendered.prompt.includes('NON risolvere'));
   const r=await fetch('https://easy-peasy.ai/api/chat/completions',{
    method:'POST',headers:{'Content-Type':'application/json','x-api-key':key},
    body:JSON.stringify({model:'gemini-3-flash',temperature:0,max_tokens:3000,reasoning_effort:'none',
     messages:[{role:'user',content:[{type:'text',text:rendered.prompt},{type:'image_url',image_url:{url:rendered.image}}]}]}),
    signal:AbortSignal.timeout(60000),
   });
   if(!r.ok)throw Error(`Servizio vision: HTTP ${r.status}`);
   const json=await r.json();const text=String(json.choices?.[0]?.message?.content||'').replace(/^```(?:json|text)?\s*/i,'').replace(/\s*```$/i,'').trim().replace(/^["'«]+|["'»]+$/g,'').replace(/\s/g,'');
   const verdict=await page.evaluate(async({text,sample})=>{
     const math=await import('/src/lib/equazioni.ts');
     return sample.complex?math.complexAnswer(text,sample.expected):math.numericAnswer(text,sample.expected);
   },{text,sample});
   assert.equal(verdict,'correct',`${sample.name}: lettura ${JSON.stringify(text)}, controllo ${verdict}`);
   if(sample.name==='potenza')assert(/\^|²|\\\{2\\\}/.test(text),`La potenza non deve essere calcolata: ${text}`);
   if(sample.complex)assert(/i/.test(text),`L'unità immaginaria non deve diventare 1: ${text}`);
   console.log(`PASS IA reale ${sample.name}: trascrizione «${text}»; verifica esatta, esempio sintetico.`);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

