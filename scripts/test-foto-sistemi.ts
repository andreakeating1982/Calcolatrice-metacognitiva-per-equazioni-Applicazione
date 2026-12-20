import assert from 'node:assert/strict';
import { normalizePhotoTranscription, photoNeedsSystemCorrection } from '../src/lib/photoTranscription';
import { equationToLatex } from '../src/lib/equationNotationLatex';
import { buildEquation } from '../src/lib/equazioni';

const photo = [
  ['{x+2y=0\nx-y=-1', 'x+2y=0;x-y=-1'],
  ['{ x+2y=0 ; x-y=-1 }', 'x+2y=0;x-y=-1'],
  ['x+2y=0\nx-y=-1', 'x+2y=0;x-y=-1'],
  ['\\begin{cases}x+2y=0\\\\x-y=-1\\end{cases}', 'x+2y=0;x-y=-1'],
  ['x+y+z=3\nx-y=1\nz=0', 'x+y+z=3;x-y=1;z=0'],
  [' x^2 + y^2 = 5 ', 'x^2+y^2=5'],
  ['{x+1}=2', '{x+1}=2'],
  ['{x+1}=2\n{y+1}=3', '{x+1}=2;{y+1}=3'],
  ['{x+2y=0\nx-y={-1}', 'x+2y=0;x-y={-1}'],
  ['x+2y=0x-y=-1', 'x+2y=0x-y=-1'],
  ['x+y=\nz=1', 'x+y=z=1'],
] as const;
for (const [input, expected] of photo) assert.equal(normalizePhotoTranscription(input), expected, input);
assert(photoNeedsSystemCorrection(normalizePhotoTranscription('x+2y=0x-y=-1')));
assert(!photoNeedsSystemCorrection(normalizePhotoTranscription('{x+2y=0\nx-y=-1')));
const system = normalizePhotoTranscription('{x+2y=0\nx-y=-1');
assert.match(equationToLatex(system), /\\begin\{cases\}/);
const ex = buildEquation(system);
assert.match(ex.family, /sistema/i);
assert(ex.steps.length > 0);
assert.equal(normalizePhotoTranscription('0,5*x+1=3'), '0,5*x+1=3');
assert.equal(normalizePhotoTranscription('\\frac{1}{2}+x=3'), '\\frac{1}{2}+x=3');
console.log('PASS foto: sistemi a righe separate e graffa, notazione normale, casi ambigui e motore.');

