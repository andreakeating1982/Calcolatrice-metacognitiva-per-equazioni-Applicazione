/* Sostituisce il servizio IA SOLO nelle prove grafiche e di accessibilità.
 * I collaudi IA reali sono eseguiti separatamente senza questo modulo. */
async function mockIA(context) {
  await context.route('**/api/auth/sign-in/anonymous', route => route.fulfill({
    status:200, headers:{'set-auth-token':'token-di-prova.firma','content-type':'application/json'}, body:'{}',
  }));
  await context.route('**/api/ai/**', async route => {
    const path=new URL(route.request().url()).pathname;
    const input=route.request().postDataJSON();
    let result;
    if(path.endsWith('/prepara')) result={tags:input.steps.map(()=> 'calcolo')};
    else if(path.endsWith('/parse-spoken')) result={notation:'2x+3=7'};
    else if(path.endsWith('/audio')) result={spoken:'due x più tre uguale sette',notation:'2x+3=7'};
    else if(path.endsWith('/transcribe')) result={text:'2*x+3=7'};
    else return route.fulfill({status:404,contentType:'application/json',body:'{}'});
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
  });
}
module.exports={mockIA};

