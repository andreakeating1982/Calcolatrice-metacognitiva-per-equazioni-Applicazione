/* Verifica geometrica di pagine A4 generate da Chromium. Dati fittizi. */
const assert=require('node:assert/strict');
const cp=require('node:child_process');
function checkPdfMargins(file,minGap=7){
 const info=cp.execFileSync('pdfinfo',[file],{encoding:'utf8'});
 const pages=Number((info.match(/Pages:\s+(\d+)/)||[])[1]);assert(pages>=1);
 if(pages===1)return {pages,gaps:[]}; // Il numero è intenzionalmente nascosto.
 const bbox=cp.execFileSync('pdftotext',['-bbox',file,'-'],{encoding:'utf8'});
 const sheets=[...bbox.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)];
 assert.equal(sheets.length,pages);const gaps=[];
 for(const [i,sheet] of sheets.entries()){
  const width=Number(sheet[1]),height=Number(sheet[2]);
  const words=[...sheet[3].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
   .map(v=>({x:(Number(v[1])+Number(v[3]))/2,y:Number(v[2]),bottom:Number(v[4]),text:v[5].replace(/&#\d+;/g,'').trim()}))
   .filter(v=>v.text&&v.text!=='\u200b');
  const footer=words.filter(w=>w.text===String(i+1)&&Math.abs(w.x-width/2)<12&&w.y>height-75).sort((a,b)=>b.y-a.y)[0];
  assert(footer,`Numero pagina ${i+1} mancante`);
  const bottom=Math.max(...words.filter(w=>w!==footer).map(w=>w.bottom));
  const gap=footer.y-bottom;gaps.push(gap);
  assert(gap>=minGap,`Pagina ${i+1}: numero e formula troppo vicini (${gap.toFixed(2)} pt)`);
 }
 return {pages,gaps};
}
if(require.main===module){for(const path of process.argv.slice(2)){const r=checkPdfMargins(path);console.log(`PASS ${path}: ${r.pages} pagine, margini numeri (pt): ${r.gaps.map(n=>n.toFixed(2)).join(', ')}`);}}
module.exports={checkPdfMargins};

