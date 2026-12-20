/* Aiuto per i collaudi del 18/12/2026.
 * La pagina NON scrive più «CORRETTO AL PRIMO TENTATIVO» / «CORRETTO DOPO N TENTATIVI» nel box risolto (richiesta dell'utente):
 * il numero di tentativi resta soltanto come DATO INTERNO (attributo data-attempts): dal 18/12/2026 la schermata finale e il PDF non lo mostrano più.
 * Restano invece «SOLUZIONE CONSULTATA» e «COMPLETATO AUTOMATICAMENTE», che non contano i tentativi.
 * assertEsito sostituisce i vecchi controlli sul testo: verifica il dato e l'ASSENZA di qualunque scritta sui tentativi. */
const assert = require('node:assert/strict');

/** @param box Locator del box (es. page.locator('[data-box="1"]'))  @param attempts tentativi attesi (1 = al primo colpo) */
async function assertEsito(box, attempts, label = 'box') {
  const answer = box.locator('.clone-correct-answer');
  await answer.waitFor({ timeout: 30000 });
  assert.equal(await answer.getAttribute('data-attempts'), String(attempts), `${label}: tentativi registrati`);
  assert.equal(await answer.getAttribute('data-revealed'), '0', `${label}: la soluzione non doveva risultare consultata`);
  assert.equal(await box.locator('.clone-answer-result').count(), 0, `${label}: dopo una risposta corretta non deve comparire nessuna scritta sull'esito`);
  assert.doesNotMatch(await box.innerText(), /TENTATIV/i, `${label}: la scritta sui tentativi non deve comparire`);
}

module.exports = { assertEsito };
