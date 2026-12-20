import { APP_NAME_SENTENCE } from '@/lib/appInfo';
import katex from 'katex';
import { equationToLatex } from '@/lib/equationNotationLatex';
import { buildEquationPills, pillLatex } from '@/lib/equationProgress';
import { schoolMonomialNotation } from '@/lib/schoolMonomialNotation';
import { unwrapLatex } from '@/lib/latexWrap';
import { renderRuffiniSvgHtml } from '@/lib/ruffiniSchema';
import type { Exercise } from '@/lib/equazioni';

export type PdfStudent = { nome: string; cognome: string; data: string; classe: string };
export type PdfAnswer = { value: string; attempts: number; revealed: boolean; autoCompleted?: boolean };

type PdfInput = { student: PdfStudent; exercise: Exercise; answers: PdfAnswer[]; /** Solo nello svolgimento libero: soluzione esatta di confronto. */ reference?: Exercise | null };

/** I dati digitati dallo studente non devono mai diventare markup eseguibile. */
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function mathHtml(latex: string): string {
  try {
    return katex.renderToString(schoolMonomialNotation(unwrapLatex(latex)), { displayMode: true, throwOnError: false, strict: false, trust: false });
  } catch {
    return `<span>${escapeHtml(latex)}</span>`;
  }
}

/** Senza box (per esempio «nessuna soluzione reale») il quaderno non avrebbe alcun passaggio: in quel solo caso si riportano
 *  le FORMULE della conclusione (mai i testi), nello stesso ordine della pagina e senza ripetere ciò che è già scritto sopra. */
function conclusionRows(exercise: Exercise, firstLatex: string): string[] {
  if (exercise.steps.length) return [];
  const compact = (latex: string) => latex.replace(/\s+/g, '');
  const seen = [compact(firstLatex)], rows: string[] = [];
  for (const guide of exercise.finalGuide || []) {
    const latex = (guide.latex || '').trim();
    if (!latex || seen.includes(compact(latex))) continue;
    seen.push(compact(latex));
    rows.push(`<div class="pdf-riga" data-pdf-conclusione="true">${mathHtml(latex)}</div>`);
  }
  return rows;
}

/** Il quaderno contiene esattamente le pillole già confermate, nello stesso
 * ordine dell'interfaccia. La riga iniziale e le intestazioni restano come
 * nel PDF dell'app di riferimento; mai aggiungere il conto verde o guide.
 * Non aggiunge una verifica finale né un titolo di verifica. */
function rowsOfWork(exercise: Exercise, answers: PdfAnswer[]): string {
  const firstLatex = equationToLatex(exercise.original);
  const rows: string[] = [`<div class="pdf-riga pdf-prima-riga">${mathHtml(firstLatex)}</div>`, ...conclusionRows(exercise, firstLatex)];
  const pills=buildEquationPills(exercise,answers);
  let inConditions=false;
  exercise.steps.slice(0,answers.length).forEach((step,index)=>{
    if(!answers[index])return;
    if(/verifica/i.test(step.title))return;
    const isCondition=/condizion[ei] di esistenza/i.test(step.title);
    if(isCondition&&!inConditions)rows.push('<div class="pdf-condizioni-titolo">CONDIZIONI DI ESISTENZA (C.E.)</div>');
    inConditions=isCondition;
    const latex=pillLatex(pills[index]);
    const ruffiniHtml = step.ruffini?.isLastInRound && step.ruffini.productsAfter && step.ruffini.bottomAfter
      ? `<div class="pdf-ruffini" data-pdf-ruffini="true">${renderRuffiniSvgHtml(step.ruffini, 'pdf')}</div>`
      : '';
    rows.push(`<div class="pdf-riga" data-pdf-box="${index+1}">${ruffiniHtml}${mathHtml(latex)}</div>`);
  });
  return rows.join('');
}

/** HTML autonomo come il PDF di riferimento: OpenDyslexic e KaTeX locali. */
export function buildEquationPdfHtml({ student, exercise, answers, reference }: PdfInput, origin: string): string {
  const safeOrigin = new URL('/', origin).href;
  const completedAnswers = answers.slice(0, exercise.steps.length);
  const complete = completedAnswers.length === exercise.steps.length;
  const fields: string[] = [];
  const name = [student.cognome.trim(), student.nome.trim()].filter(Boolean).join(' ');
  if (name) fields.push(`<span class="pdf-studente-nome">${escapeHtml(name)}</span>`);
  if (student.classe.trim()) fields.push(`<span>Classe ${escapeHtml(student.classe.trim())}</span>`);
  if (student.data.trim()) fields.push(`<span>${escapeHtml(student.data.trim())}</span>`);
  const freeMode = !!exercise.allowWrongAnswers;
  // 18/12/2026: niente più «Risposte giuste al primo colpo» nell'intestazione (i tentativi non servono più): resta solo l'indicazione della modalità libera.
  const statistics = freeMode
    ? `<div class="pdf-modalita">Modalità senza feedback immediato · Box svolti: <strong>${completedAnswers.length}</strong></div>`
    : '';
  const header = fields.length || statistics ? `<header class="pdf-intestazione"><div class="pdf-dati-studente">${fields.join(' ')}</div>${statistics}</header>` : '';
  let final = '';
  if (complete) {
    const solutionContent = (ex: Exercise) => {
      const solution = ex.solutionLatex || ex.answerLatex.map((s, i) => `x_${i + 1}=${s}`).join('\\qquad ');
      return ex.note ? `<div class="pdf-risultato-testo">${escapeHtml(ex.note)}</div>` : ex.solutionRows?.length
        ? ex.solutionRows.map(row => `<div class="pdf-risultato-formula">${mathHtml(row)}</div>`).join('')
        : `<div class="pdf-risultato-formula">${mathHtml(solution)}</div>`;
    };
    final = freeMode
      ? `<section class="pdf-risultato"><div class="pdf-risultato-titolo">RISULTATO FINALE OTTENUTO DAI CALCOLI INSERITI</div>${solutionContent(exercise)}</section>`
        + (reference ? `<section class="pdf-risultato"><div class="pdf-risultato-titolo">SOLUZIONE MATEMATICA DI RIFERIMENTO</div>${solutionContent(reference)}</section>` : '')
      : `<section class="pdf-risultato"><div class="pdf-risultato-titolo">RISULTATO FINALE</div>${solutionContent(exercise)}</section>`;
  }

  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><base href="${escapeHtml(safeOrigin)}"><title>${exercise.original.includes(';') ? 'Sistema svolto' : 'Equazione svolta'} — ${APP_NAME_SENTENCE}</title>
<link rel="stylesheet" href="katex/katex.min.css" data-pdf-katex>
<style>
@font-face{font-family:OpenDyslexic;src:url('fonts/OpenDyslexic-Regular-v2.woff2') format('woff2');font-weight:400;font-style:normal}
@font-face{font-family:OpenDyslexic;src:url('fonts/OpenDyslexic-Bold-v2.woff2') format('woff2');font-weight:700;font-style:normal}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:OpenDyslexic,'Cambria Math',Cambria,serif;color:#1a1a1a;background:#fff;padding:12px 18px;max-width:100%;margin:0 auto;text-align:center;line-height:1.65}
.pdf-intestazione{margin-bottom:18px;padding-bottom:10px;border-bottom:1px solid #E5E0D8;font-size:14pt;line-height:1.5;break-inside:avoid;page-break-inside:avoid}
.pdf-dati-studente{display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:4px 18px}
.pdf-dati-studente>span{min-width:0;max-width:100%;overflow-wrap:anywhere}
.pdf-studente-nome{font-weight:700}
.pdf-modalita{margin-top:6px}
.pdf-riga{margin:10px 0;break-inside:avoid;page-break-inside:avoid;color:#1a1a1a}
.pdf-ruffini{margin:8px auto 10px;max-width:100%;break-inside:avoid;page-break-inside:avoid}
.pdf-ruffini svg{max-width:100%;height:auto}
.pdf-prima-riga{margin-top:16px}
.pdf-condizioni-titolo{margin:12px 0 4px;color:#8B3A1A;font-size:16px;font-weight:700;break-after:avoid}
.pdf-risultato{margin-top:18px;color:#8B4513;font-weight:700}
.pdf-risultato-titolo{font-size:17px;break-after:avoid;page-break-after:avoid}
.pdf-risultato-formula,.pdf-risultato-testo{margin-top:6px;break-inside:avoid;page-break-inside:avoid}
.katex{font-size:1.3em}
.katex-display{margin:0}
.katex-display>.katex{display:inline-block;max-width:none;white-space:nowrap}
@media print{body{padding:0}@page{size:A4;margin-top:1.8cm;margin-bottom:2.2cm;margin-left:2cm;margin-right:2cm}}
</style>
<style id="pdf-numeri-pagina" media="print">@page{@bottom-center{content:counter(page);font-family:OpenDyslexic,'Cambria Math',Cambria,serif;font-size:11pt;color:#1a1a1a;vertical-align:middle}}</style>
</head><body>${header}${rowsOfWork(exercise, completedAnswers)}${final}</body></html>`;
}

/**
 * Misura alla larghezza reale dell'A4, anche se il PDF è avviato da cellulare.
 * Le formule lunghe sono ridotte quanto basta per rimanere nei margini;
 * le righe non vengono tagliate. Numeri pagina solo per più pagine.
 */
function preparePrintLayout(doc: Document): void {
  const body = doc.body;
  const original = { width: body.style.width, maxWidth: body.style.maxWidth, padding: body.style.padding };
  body.style.width = '170mm';
  body.style.maxWidth = '170mm';
  body.style.padding = '0';
  const available = body.getBoundingClientRect().width;
  doc.querySelectorAll<HTMLElement>('.katex-display > .katex').forEach(math => {
    math.style.fontSize = '1.3em';
    const naturalWidth = math.getBoundingClientRect().width;
    if (naturalWidth > available - 2) math.style.fontSize = `${1.3 * ((available - 2) / naturalWidth)}em`;
  });
  // Il margine inferiore di 2,2cm separa il numero di pagina anche dalle
  // frazioni alte: mantenere questa misura allineata con @page qui sopra.
  const usableHeight = (29.7 - 1.8 - 2.2) * 96 / 2.54;
  const height = Math.max(body.scrollHeight, body.getBoundingClientRect().height);
  const style = doc.getElementById('pdf-numeri-pagina') as HTMLStyleElement | null;
  if (style?.sheet) style.sheet.disabled = height <= usableHeight;
  body.style.width = original.width;
  body.style.maxWidth = original.maxWidth;
  body.style.padding = original.padding;
}

/** Apre e stampa un documento separato: come nell'originale anche in iframe. */
export function openEquationPdf(input: PdfInput): boolean {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return false;
  try {
    const doc = printWindow.document;
    doc.open();
    doc.write(buildEquationPdfHtml(input, window.location.origin));
    doc.close();

    const whenReady = async () => {
      const styleLink = doc.querySelector<HTMLLinkElement>('link[data-pdf-katex]');
      if (styleLink && !styleLink.sheet) {
        await new Promise<void>(resolve => {
          const finish = () => resolve();
          styleLink.addEventListener('load', finish, { once: true });
          styleLink.addEventListener('error', finish, { once: true });
          printWindow.setTimeout(finish, 6000);
        });
      }
      // Non stampare formule non impaginate come se il PDF fosse corretto.
      if (!styleLink?.sheet) throw new Error('Stile matematico non disponibile');
      if (doc.fonts?.ready) {
        const fontsReady = await Promise.race([
          doc.fonts.ready.then(() => true, () => false),
          new Promise<boolean>(resolve => printWindow.setTimeout(() => resolve(false), 8000)),
        ]);
        if (!fontsReady || !doc.fonts.check('16px OpenDyslexic')) throw new Error('Font non disponibili');
      }
      preparePrintLayout(doc);
      printWindow.setTimeout(() => {
        if (!printWindow.closed) { printWindow.focus(); printWindow.print(); }
      }, 200);
    };
    void whenReady().catch(() => {
      if (printWindow.closed) return;
      // Restare visibili nella nuova scheda è preferibile a stampare un
      // documento incompleto: lo studente può tornare al widget e riprovare.
      doc.title = 'PDF non disponibile';
      const notice = doc.createElement('main');
      notice.setAttribute('role', 'alert');
      notice.style.cssText = 'max-width:36rem;margin:3rem auto;padding:1.5rem;border:1px solid #8B3A1A;border-radius:12px;line-height:1.7';
      notice.textContent = 'Non riesco a preparare correttamente il PDF. Controlla la connessione, torna al widget e premi di nuovo SCARICA PDF.';
      doc.body.replaceChildren(notice);
      printWindow.focus();
    });
    return true;
  } catch {
    printWindow.close();
    return false;
  }
}

