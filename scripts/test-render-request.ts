/* Test portabile, nessun server, chiave o database. */
import assert from 'node:assert/strict';
import { sanitizeRenderRequest } from '../src/lib/renderRequest.server';

const before = new Request('https://copia.example/api/ai/transcribe?test=1', {
  method: 'POST',
  headers: {
    'CF-Connecting-IP': '198.51.100.77',
    'Content-Type': 'application/json',
    'Authorization': 'Bearer synthetic-test-only',
  },
  body: JSON.stringify({ image: 'data:image/png;base64,AAAA', kind: 'ink' }),
});
const after = sanitizeRenderRequest(before);
assert.strictEqual(after, before, 'Non ricostruire la richiesta Nitro: potrebbe non essere un Request nativo');
assert.equal(after.headers.get('cf-connecting-ip'), null);
assert.equal(after.headers.get('content-type'), 'application/json');
assert.equal(after.headers.get('authorization'), 'Bearer synthetic-test-only');
assert.equal(after.method, 'POST');
assert.equal(after.url, 'https://copia.example/api/ai/transcribe?test=1');
assert.deepEqual(await after.json(), { image: 'data:image/png;base64,AAAA', kind: 'ink' });
const normal = sanitizeRenderRequest(new Request('https://copia.example/'));
assert.equal(normal.method, 'GET');
assert.equal(normal.headers.get('cf-connecting-ip'), null);
// Nitro/srvx può fornire una richiesta Request-like, non costruibile tramite
// new Request(originale): l'adattatore deve modificare le intestazioni in loco.
const simulatedNitro = {
  headers: new Headers({ 'cf-connecting-ip': '198.51.100.77', 'x-test': 'ok' }),
  method: 'GET', url: 'https://copia.example/',
} as unknown as Request;
assert.strictEqual(sanitizeRenderRequest(simulatedNitro), simulatedNitro);
assert.equal(simulatedNitro.headers.has('cf-connecting-ip'), false);
assert.equal(simulatedNitro.headers.get('x-test'), 'ok');
const readOnly = { headers: { delete() { throw new TypeError('immutabile'); } } } as unknown as Request;
assert.throws(() => sanitizeRenderRequest(readOnly), /immutabile/);
console.log('PASS Render: header IP non attendibile rimosso; richiesta Nitro, corpo, metodo e altre intestazioni conservati.');

