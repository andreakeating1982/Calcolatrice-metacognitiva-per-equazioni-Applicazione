/** Verifica della soglia dei 15 box di calcolo per studenti con disabilità
 * intellettiva grave e delle semplificazioni su Ruffini, fratte e sistemi 3×3. */
import assert from 'node:assert/strict';
import { buildNumericalEquation, MAX_RECOMMENDED_BOXES } from '../src/lib/numericExercise';

assert.equal(MAX_RECOMMENDED_BOXES, 15, 'La soglia consigliata deve essere 15 box');

// Casi tipici che dopo le semplificazioni restano entro 15 box di calcolo
const withinLimit: Array<{ eq: string; domain?: 'real' | 'complex'; label: string }> = [
  { eq: '2x+3=7', label: '1° grado semplice' },
  { eq: '2x^2+3x-5=0', label: '2° grado completa' },
  { eq: '3x^3+7x^2-2x-8=0', label: '3° grado Ruffini (radice 1)' },
  { eq: 'x^3-4x^2-4x+16=0', label: '3° grado Ruffini (radice 2)' },
  { eq: '2x^3-3x^2-11x+6=0', label: '3° grado Ruffini (radice frazionaria)' },
  { eq: '2x^4-3x^3-11x^2+6x=0', label: '4° grado spuria + Ruffini' },
  { eq: 'x^4-10x^3+35x^2-50x+24=0', label: '4° grado Ruffini 4 radici' },
  { eq: 'x^4+4x^3-x^2-16x-12=0', label: '4° grado Ruffini 2' },
  { eq: '(2x+1)/(x-1)-(x-3)/(x+2)=(3x-1)/((x-1)(x+2))', label: 'fratta denominatore comune' },
  { eq: 'x+y+z=6; 2x-y+z=3; x+2y-z=2', label: 'sistema 3x3 base' },
  { eq: '2x+3y-z=5; x-y+2z=4; 3x+2y+z=10', label: 'sistema 3x3 pieno' },
  { eq: '1/(5-x^4)+1/(x^4-3)=2', label: 'fratta sostituzione potenza' },
];

for (const c of withinLimit) {
  const ex = buildNumericalEquation(c.eq, c.domain ?? 'real');
  assert(
    ex.steps.length <= MAX_RECOMMENDED_BOXES,
    `${c.label} (${c.eq}): attesi <= ${MAX_RECOMMENDED_BOXES} box, ottenuti ${ex.steps.length}`,
  );
  assert(ex.steps.every(s => s.kind !== 'choice'), `${c.eq}: nessuna scelta multipla ammessa`);
}

// Casi realmente molto estesi (> 15 box) che attivano l'avviso iniziale all'utente
const overLimit: Array<{ eq: string; label: string }> = [
  { eq: 'x^5-3x^4-5x^3+15x^2+4x-12=0', label: '5° grado 3 turni Ruffini' },
  { eq: '(x+1)(x+2)(x+3)=(x-1)(x-2)(x-3)+60', label: 'prodotti tripli di binomi' },
];

for (const c of overLimit) {
  const ex = buildNumericalEquation(c.eq, 'real');
  assert(
    ex.steps.length > MAX_RECOMMENDED_BOXES,
    `${c.label} (${c.eq}): atteso > ${MAX_RECOMMENDED_BOXES} box per verificare l'avviso, ottenuti ${ex.steps.length}`,
  );
}

console.log(`PASS limite-15-box: ${withinLimit.length} casi semplificati <= 15 box e ${overLimit.length} casi lunghi > 15 box verificati.`);
