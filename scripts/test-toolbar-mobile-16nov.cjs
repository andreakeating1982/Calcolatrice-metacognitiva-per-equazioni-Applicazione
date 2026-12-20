/* Barra come la foto: 2-2-1 su telefono, comandi funzionanti, nessun dato
 * di studenti. Contesti nuovi e TTS simulato, non telefoni fisici. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/barra-16nov';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const [width,scale,iframe] of [[320,1,false],[320,1.6,false],[390,1,false],[390,1.6,true],[1440,1,false]]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600});
  await context.addInitScript(({scale})=>{
   try { localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:scale,lineHeight:1.65,ruler:false,mode:'normale'})); } catch { /* about:blank del contenitore senza storage */ }
   class Utterance {constructor(text){this.text=text;this.lang='';this.onend=null;this.onerror=null;}}
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:Utterance,configurable:true});
   Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],addEventListener(){},removeEventListener(){},cancel(){},speak(u){window.__ttsCalled=true;setTimeout(()=>u.onend?.(),1);}},configurable:true});
  },{scale});
  try{
   const page=await context.newPage();let target;
   if(iframe){const frameUrl=new URL('/?cornice=barra-prova',base).href;await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${frameUrl}" style="width:100%;height:820px;border:0"></iframe></body></html>`);target=page.frameLocator('iframe');}
   else {await page.goto(base,{waitUntil:'networkidle'});target=page;}
   const bar=target.getByRole('toolbar',{name:/Barra di accessibilità/});
   await bar.waitFor({timeout:20000});
   await bar.getByText(`${Math.round(scale*100)}%`,{exact:true}).waitFor({timeout:15000});
   const groups=bar.locator('[role="group"]');assert.equal(await groups.count(),5);
   const info=await groups.evaluateAll(nodes=>nodes.map(n=>({name:n.getAttribute('aria-label'),x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y,w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height,right:n.getBoundingClientRect().right,bottom:n.getBoundingClientRect().bottom,scroll:n.scrollWidth,client:n.clientWidth})));
   const barBox=await bar.boundingBox();
   if(width<600){
    assert(Math.abs(info[0].y-info[1].y)<2,`${width} riga 1: ${JSON.stringify(info)}`);
    assert(Math.abs(info[2].y-info[3].y)<2,`${width} riga 2: ${JSON.stringify(info)}`);
    assert(info[2].y>info[0].bottom-1&&info[4].y>info[2].bottom-1,`${width} ordine righe: ${JSON.stringify(info)}`);
    assert(Math.abs(info[4].x+info[4].w/2-(barBox.x+barBox.width/2))<2,`${width} Ascolto non centrato`);
    for(const item of info) assert(item.x>=barBox.x-1&&item.right<=barBox.x+barBox.width+1&&item.scroll<=item.client+1,`${width}: gruppo fuori dai bordi: ${JSON.stringify(item)} / ${JSON.stringify(barBox)}`);
    const buttons=await bar.locator('button').evaluateAll(nodes=>nodes.map(n=>({label:n.getAttribute('aria-label'),w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})));
    assert(buttons.every(b=>Math.abs(b.h-24*scale)<1&&b.w>=24*scale-1),`I pulsanti devono seguire le dimensioni proporzionali dell’app originale: ${JSON.stringify(buttons)}`);
    // Misura il vero testo, non lo scrollWidth del pulsante: il selettore
    // generico include anche l'area trasparente di tocco ::before.
    const texts=await bar.evaluate(node=>[...node.querySelectorAll('button')].flatMap(button=>{
     const walker=document.createTreeWalker(button,NodeFilter.SHOW_TEXT),result=[],r=button.getBoundingClientRect();let text;
     while((text=walker.nextNode()))if(text.textContent.trim()){
      const range=document.createRange();range.selectNodeContents(text);const b=range.getBoundingClientRect();
      result.push({label:button.getAttribute('aria-label'),text:text.textContent.trim(),ok:b.left>=r.left-.6&&b.right<=r.right+.6});
     }
     return result;
    }));
    assert(texts.every(item=>item.ok),`Testo del pulsante fuori dal bordo: ${JSON.stringify(texts.filter(item=>!item.ok))}`);
    const hits=await bar.evaluate(node=>[...node.querySelectorAll('button')].flatMap(button=>{
     const r=button.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
     return [[cx,cy],[r.left+1,cy],[r.right-1,cy],[cx,r.top+1],[cx,r.bottom-1]].map(([x,y])=>({label:button.getAttribute('aria-label'),ok:node.ownerDocument.elementFromPoint(x,y)?.closest('button')===button}));
    }));
    assert(hits.every(hit=>hit.ok),`Bordi tattili intercettati da altri elementi: ${JSON.stringify(hits.filter(hit=>!hit.ok))}`);
    const overflow=await bar.evaluate(node=>({width:node.ownerDocument.documentElement.clientWidth,scroll:node.ownerDocument.documentElement.scrollWidth}));
    assert(overflow.scroll<=overflow.width+1,`${width} overflow laterale: ${JSON.stringify(overflow)}`);
   }
   await page.screenshot({path:`${out}/barra-${width}-${scale}${iframe?'-iframe':''}.png`,fullPage:true});
   const smaller=bar.getByRole('button',{name:'Riduci la dimensione del testo'});
   await smaller.click();await bar.getByText(`${Math.round((scale-.1)*100)}%`,{exact:true}).waitFor();
   await bar.getByRole('button',{name:'Aumenta la dimensione del testo'}).click();await bar.getByText(`${Math.round(scale*100)}%`,{exact:true}).waitFor();
   const line=bar.getByRole('button',{name:"Cambia l'interlinea del testo"});await line.click();assert.equal((await line.textContent()).trim(),'1,9');
   const ruler=bar.getByRole('button',{name:'Attiva o disattiva il righello di lettura'});await ruler.click();assert.equal(await ruler.getAttribute('aria-pressed'),'true');await ruler.click();assert.equal(await ruler.getAttribute('aria-pressed'),'false');
   const mode=bar.getByRole('button',{name:'Cambia la modalità di lettura'});await mode.click();assert.equal(await mode.getAttribute('aria-pressed'),'true');await mode.click();assert.equal(await mode.getAttribute('aria-pressed'),'false');
   await bar.getByRole('button',{name:'Ascolto: leggi il testo ad alta voce'}).click();
   console.log(`PASS ${width}px ${scale*100}% ${iframe?'iframe':'diretto'}: ${width<600?'righe 2-2-1 e pulsanti compatti come l’originale, ':''}font/interlinea/righello/contrasto/ascolto.`);
  }finally{await context.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

