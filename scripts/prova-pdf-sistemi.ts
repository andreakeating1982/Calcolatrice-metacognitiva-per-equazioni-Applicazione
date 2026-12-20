/* Genera il PDF vettoriale (lo stesso inviato per email) di alcuni sistemi, per l'ispezione visiva.
 * Uso:  PDF_OUT_DIR=/tmp/pdfwork/p2/pdf npx tsx scripts/prova-pdf-sistemi.ts */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildNumericalEquation } from '../src/lib/numericExercise';
import { buildEquationPdfBytes, type EquationPdfFontBuffers } from '../src/lib/equationPdfDoc';

const read = (path: string) => new Uint8Array(readFileSync(path));
const fonts: EquationPdfFontBuffers = {
  regular: read('public/fonts/OpenDyslexic-Regular.ttf'),
  bold: read('public/fonts/OpenDyslexic-Bold.ttf'),
  mathRegular: read('public/katex/fonts/KaTeX_Main-Regular.ttf'),
  mathBold: read('public/katex/fonts/KaTeX_Main-Bold.ttf'),
  mathItalic: read('public/katex/fonts/KaTeX_Math-Italic.ttf'),
  mathBoldItalic: read('public/katex/fonts/KaTeX_Math-BoldItalic.ttf'),
  ams: read('public/katex/fonts/KaTeX_AMS-Regular.ttf'),
};
const student = { nome: 'Prova', cognome: 'Fittizio', classe: '3A', data: '19/12/2026' };
const outDir = process.env.PDF_OUT_DIR || '/tmp/pdfwork/p2/pdf';
mkdirSync(outDir, { recursive: true });
const systems = (process.argv.slice(2).length ? process.argv.slice(2) : ['x+y=5;x-y=1', 'x^2+y^2=25;x-y=1', 'x/2+y/3=2;x-y=1', '2*x+y+z=7;x+3*y+2*z=13;3*x+2*y+z=10']);
for (const eq of systems) {
  const exercise = buildNumericalEquation(eq, 'real');
  const answers = exercise.steps.map(step => ({ value: step.expected, attempts: 1, revealed: false }));
  const bytes = await buildEquationPdfBytes({ student, exercise, answers }, fonts);
  const file = join(outDir, `sistema-${eq.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
  writeFileSync(file, bytes);
  const pages = execFileSync('pdfinfo', [file], { encoding: 'utf8' }).match(/Pages:\s+(\d+)/)?.[1];
  console.log(`${eq} → ${file} (${pages} pagine, ${exercise.steps.length} box)`);
}
