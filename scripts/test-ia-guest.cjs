/* Integrazione: due chiamate IA reali con dati sintetici, nessun dato alunno.
 * La sessione tecnica creata nel DB condiviso non viene cancellata dal test. */
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000';
const origin = new URL(base).origin;
async function post(path, body, token) {
 const headers = {'content-type':'application/json', origin};
 if (token) headers.authorization = `Bearer ${token}`;
 const response = await fetch(new URL(path, base), {method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(80000)});
 const json = await response.json().catch(()=>({}));
 return {response,json};
}
(async()=>{
 const blocked=await post('/api/ai/parse-spoken',{spoken:'due x uguale due'});
 assert.equal(blocked.response.status,401,'IA raggiungibile senza sessione');
 const guest=await post('/api/auth/sign-in/anonymous',{});
 assert.equal(guest.response.status,200,`Sessione ospite non creata: ${JSON.stringify({status:guest.response.status,message:guest.json.message})}`);
 const token=guest.response.headers.get('set-auth-token');
 assert(token && token.includes('.'),'Non è stato restituito il token firmato');
 const session=await fetch(new URL('/api/auth/get-session',base),{headers:{authorization:`Bearer ${token}`}});
 const identity=await session.json();
 assert.equal(identity?.user?.isAnonymous,true,'Non è una sessione tecnica anonima');
 const upload=await fetch(new URL('/api/upload',base),{method:'POST',headers:{authorization:`Bearer ${token}`,origin}});
 assert.equal(upload.status,401,'La sessione tecnica non deve autorizzare gli upload');
 const speech=await post('/api/ai/parse-spoken',{spoken:'due x più tre uguale sette'},token);
 assert.equal(speech.response.status,200,`Trascrizione IA non disponibile: ${speech.response.status} ${speech.json.error||''}`);
 assert(typeof speech.json.notation==='string' && speech.json.notation.includes('='),'La trascrizione perde il segno uguale');
 const prepared=await post('/api/ai/prepara',{equation:'2*x+3=7',steps:[{title:'Termini con la x',prompt:'Porto i termini con la x a sinistra.',kind:'number'},{title:'Termini noti',prompt:'Porto i numeri a destra.',kind:'number'}]},token);
 assert.equal(prepared.response.status,200,`Preparazione IA non disponibile: ${prepared.response.status} ${prepared.json.error||''}`);
 assert.equal(prepared.json.tags?.length,2);
 console.log('PASS: richiesta non autenticata bloccata; sessione tecnica anonima con token firmato; upload non autorizzato; analisi del dettato e revisione IA reali funzionanti.');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

