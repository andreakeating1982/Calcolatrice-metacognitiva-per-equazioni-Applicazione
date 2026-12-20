/** Schema grafico progressivo della regola di Ruffini (tabella con due linee
 * verticali, una linea orizzontale, radice a sinistra, termine noto a destra,
 * frecce rosse guidate nei box attivi e tabella completata nella pillola blu
 * finale e nel PDF).
 *
 * Invarianti:
 * - Prima della conferma del box NON mostra né il risultato del box corrente
 *   né alcun valore dei box futuri (`mode: 'active'` legge solo `productsBefore`
 *   e `bottomBefore`).
 * - Nel PDF (`mode: 'pdf'`) non usa mai il colore rosso `#C81E1E`.
 * - Tutto il testo inserito nell'SVG viene escapato per evitare markup non sicuro. */

export type RuffiniPhase = 'product' | 'sum' | 'combined';

export type RuffiniStepSchema = {
  /** Identificativo deterministico del turno di Ruffini (es. "r1:3,7,-2,-8|1"). */
  roundKey: string;
  /** Coefficienti del polinomio P(x) dal grado massimo al termine noto, con segni espliciti. */
  coeffs: string[];
  /** Radice provata e confermata, con segno esplicito (es. "+1", "-2", "+1/2"). */
  root: string;
  /** Variabile del polinomio (es. "x" o "z"). */
  variable: string;
  /** Fattore lineare in forma leggibile (es. "(x - 1)" o "(x + 2)"). */
  factorLabel: string;
  /** Fattore lineare in LaTeX (es. "(x-1)"). */
  factorLatex: string;
  /** Indice della colonna corrente (1 .. coeffs.length - 2). */
  col: number;
  /** Fase svolta nel box corrente: solo prodotto, solo somma in colonna, oppure entrambi in un box. */
  phase: RuffiniPhase;
  /** Riga intermedia nota PRIMA del box corrente (indice 0 sempre null). */
  productsBefore: (string | null)[];
  /** Riga inferiore nota PRIMA del box corrente (indice 0 = coeff. di grado massimo abbassato). */
  bottomBefore: (string | null)[];
  /** True solo nel primo box visibile di questo turno di Ruffini. */
  isFirstInRound: boolean;
  /** True solo nell'ultimo box visibile di questo turno di Ruffini. */
  isLastInRound: boolean;
  /** Riga intermedia completa (presente solo sull'ultimo box, montata solo dopo conferma). */
  productsAfter?: (string | null)[];
  /** Riga inferiore completa con resto 0 (presente solo sull'ultimo box, montata solo dopo conferma). */
  bottomAfter?: (string | null)[];
};

type RationalLike = { n: bigint; d: bigint };

/** Formatta un razionale con segno esplicito come negli schemi scolastici (+3, -8, 0, +1/2). */
export function formatSignedRational(v: RationalLike): string {
  if (v.n === 0n) return '0';
  const sign = v.n < 0n ? '-' : '+';
  const absN = v.n < 0n ? -v.n : v.n;
  return v.d === 1n ? `${sign}${absN}` : `${sign}${absN}/${v.d}`;
}

/** Formatta una stringa numerica già calcolata (es. "-4", "3/2", "0") con segno esplicito. */
export function formatSignedText(raw: string): string {
  const s = raw.replace(/\s+/g, '').replace(/−/g, '-');
  if (!s || s === '0' || s === '+0' || s === '-0') return '0';
  if (s.startsWith('+') || s.startsWith('-')) return s;
  return `+${s}`;
}

/** Etichetta leggibile del fattore lineare, es. "(x - 1)" o "(x + 2)". */
export function formatLinearFactorLabel(root: RationalLike, variable = 'x'): string {
  if (root.n === 0n) return variable;
  const absN = root.n < 0n ? -root.n : root.n;
  const mag = root.d === 1n ? `${absN}` : `${absN}/${root.d}`;
  return root.n < 0n ? `(${variable} + ${mag})` : `(${variable} - ${mag})`;
}

/** Costruisce lo schema di Ruffini per una colonna `col` (1 .. n-1) del polinomio `poly`
 * (ordinato per potenze crescenti come in `equazioni.ts`: poly[n] è il grado massimo, poly[0] il termine noto). */
export function makeRuffiniColumnSchema(params: {
  round: number;
  polyAsc: RationalLike[];
  quotientAsc: RationalLike[];
  root: RationalLike;
  variable?: string;
  factorLatex: string;
  /** Indice nel quoziente (quotientAsc): da n-2 (prima colonna calcolata) fino a 0 (termine noto del quoziente). */
  quotientIdx: number;
}): RuffiniStepSchema {
  const { round, polyAsc, quotientAsc, root, factorLatex, quotientIdx } = params;
  const variable = params.variable || 'x';
  const deg = polyAsc.length - 1;
  // Ordine decrescente (da x^deg fino al termine noto): esattamente come nello schema di Ruffini.
  const coeffsDesc = Array.from({ length: deg + 1 }, (_, k) => formatSignedRational(polyAsc[deg - k]));
  const quotientDesc = Array.from({ length: deg }, (_, k) => formatSignedRational(quotientAsc[deg - 1 - k]));
  const rootStr = formatSignedRational(root);
  const col = deg - 1 - quotientIdx; // 1 .. deg - 1

  // Prodotti completi: p[k] = root * quotientDesc[k - 1] per k = 1 .. deg
  const mulR = (a: RationalLike, b: RationalLike): RationalLike => {
    let n = a.n * b.n;
    let d = a.d * b.d;
    let x = n < 0n ? -n : n;
    let y = d < 0n ? -d : d;
    while (y) {
      const t = x % y;
      x = y;
      y = t;
    }
    if (d < 0n) { n = -n; d = -d; }
    return { n: n / (x || 1n), d: d / (x || 1n) };
  };

  const fullProducts: (string | null)[] = [null];
  for (let k = 1; k <= deg; k++) {
    const prevQ = quotientAsc[deg - k];
    fullProducts.push(formatSignedRational(mulR(root, prevQ)));
  }
  const fullBottom: (string | null)[] = [...quotientDesc, '0'];

  const productsBefore: (string | null)[] = Array.from({ length: deg + 1 }, (_, k) =>
    k >= 1 && k < col ? fullProducts[k] : null,
  );
  const bottomBefore: (string | null)[] = Array.from({ length: deg + 1 }, (_, k) =>
    k < col ? quotientDesc[k] : null,
  );

  return {
    roundKey: `r${round}:${coeffsDesc.join(',')}|${rootStr}`,
    coeffs: coeffsDesc,
    root: rootStr,
    variable,
    factorLabel: formatLinearFactorLabel(root, variable),
    factorLatex,
    col,
    phase: 'combined',
    productsBefore,
    bottomBefore,
    isFirstInRound: col === 1,
    isLastInRound: col === deg - 1,
    productsAfter: fullProducts,
    bottomAfter: fullBottom,
  };
}

/** Righe descrittive chiare in italiano (ispirate allo schema allegato dall'utente). */
export function ruffiniCaptions(schema: RuffiniStepSchema): string[] {
  const lines: string[] = [];
  const lead = schema.coeffs[0];
  const prevBottom = schema.bottomBefore[schema.col - 1] ?? lead;
  const topCoeff = schema.coeffs[schema.col];
  const prod = schema.productsBefore[schema.col];

  if (schema.isFirstInRound) {
    lines.push(`Abbasso il coefficiente di grado massimo (${lead}).`);
  }
  if (schema.phase === 'product') {
    lines.push(`Moltiplico il coefficiente (${prevBottom}) per ${schema.root} e scrivo il risultato sotto al coefficiente successivo (${topCoeff}).`);
  } else if (schema.phase === 'sum') {
    lines.push(`Sommo in colonna (${topCoeff}) e (${prod ?? '?'}) e scrivo il risultato sotto la linea orizzontale.`);
  } else {
    lines.push(`Moltiplico il coefficiente (${prevBottom}) per ${schema.root}, scrivo il risultato sotto al coefficiente successivo (${topCoeff}) e sommo in colonna.`);
  }
  return lines;
}

/** Descrizione accessibile per screen reader (senza mai anticipare la risposta del box). */
export function ruffiniAriaLabel(schema: RuffiniStepSchema, mode: 'active' | 'completed'): string {
  const coeffsList = schema.coeffs.slice(0, -1).join(', ');
  const knownTerm = schema.coeffs[schema.coeffs.length - 1];
  if (mode === 'completed') {
    const qList = (schema.bottomAfter || schema.bottomBefore).slice(0, -1).filter(Boolean).join(', ');
    return `Schema completato della regola di Ruffini per la divisione per ${schema.factorLabel}. Coefficienti: ${coeffsList}; termine noto: ${knownTerm}; radice: ${schema.root}. Coefficienti del quoziente: ${qList}; resto: 0.`;
  }
  const captions = ruffiniCaptions(schema).join(' ');
  return `Schema della regola di Ruffini per la divisione per ${schema.factorLabel}. Coefficienti: ${coeffsList}; termine noto: ${knownTerm}; radice: ${schema.root}. ${captions}`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function prettyDisplaySign(token: string): string {
  return token.replace(/^-/, '−');
}

/** Genera l'SVG vettoriale dello schema di Ruffini, identico per UI e PDF.
 * - `active`: mostra la tabella parziale con frecce rosse (#C81E1E), etichette
 *   «radice» e «termine noto!» nel primo box del turno e `?` nella cella da calcolare.
 * - `completed`: tabella finale completa (usata nella pillola blu del box finale), con `currentColor`.
 * - `pdf`: tabella finale completa per la stampa in inchiostro scuro `#1a1a1a` (senza `#C81E1E`). */
export function renderRuffiniSvgHtml(schema: RuffiniStepSchema, mode: 'active' | 'completed' | 'pdf'): string {
  const m = schema.coeffs.length; // >= 4 (almeno grado 3)
  const isActive = mode === 'active';
  const showSetupLabels = isActive && schema.isFirstInRound;
  const products = isActive ? schema.productsBefore : (schema.productsAfter || schema.productsBefore);
  const bottom = isActive ? schema.bottomBefore : (schema.bottomAfter || schema.bottomBefore);

  // Dimensione colonna adattiva per ospitare bene sia interi (+10, -8) sia frazioni (+3/2, -13/4)
  const allTokens = [
    ...schema.coeffs,
    schema.root,
    ...products.filter((v): v is string => v !== null),
    ...bottom.filter((v): v is string => v !== null),
  ];
  const maxLen = Math.max(2, ...allTokens.map(t => t.length));
  const cellW = Math.max(66, Math.min(108, 28 + maxLen * 11));
  const leftPad = showSetupLabels ? 20 : 12;
  const rootColW = Math.max(68, cellW);
  const rightPad = showSetupLabels ? 190 : 18;

  const vLine1X = leftPad + rootColW;
  const innerPad = 14;
  const colX = (j: number) =>
    j < m - 1
      ? vLine1X + innerPad + j * cellW + cellW / 2
      : vLine2X + innerPad + cellW / 2;
  const vLine2X = vLine1X + innerPad + (m - 1) * cellW + innerPad;
  const rootX = leftPad + rootColW / 2;
  const gridStartX = leftPad + 4;
  const gridEndX = vLine2X + innerPad + cellW + 10;
  const svgW = Math.max(gridEndX + (showSetupLabels ? 180 : 14), colX(m - 1) + cellW / 2 + rightPad);

  const topPad = showSetupLabels ? 44 : 16;
  const yTop = topPad + 24;
  const yMid = yTop + 58;
  const hLineY = yMid + 28;
  const yBot = hLineY + 42;
  const vLineTopY = topPad + 2;
  const vLineBotY = yBot + 24;
  const hasCurvedArrow = isActive && (schema.phase === 'product' || schema.phase === 'combined');
  const svgH = vLineBotY + (hasCurvedArrow ? 40 : 14);

  const uid = `rf-${mode}-${schema.col}-${m}`;
  const isPdf = mode === 'pdf';
  const gridColor = isPdf ? '#1a1a1a' : 'currentColor';
  const textColor = isPdf ? '#1a1a1a' : 'currentColor';
  const mutedColor = isPdf ? '#4a4339' : 'currentColor';
  const accentColor = '#C81E1E'; // usato SOLO quando isActive === true (mai in pdf o completed!)

  const parts: string[] = [];

  if (isActive) {
    parts.push(
      `<defs>` +
      `<marker id="${uid}-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">` +
      `<path d="M 1 1.5 L 9 5 L 1 8.5 z" class="ruffini-arrow-head" fill="${accentColor}"/>` +
      `</marker>` +
      `</defs>`,
    );
  }

  // Evidenziazione leggera della colonna in somma (phase === 'sum')
  if (isActive && schema.phase === 'sum') {
    const cx = colX(schema.col);
    parts.push(
      `<rect x="${(cx - cellW * 0.42).toFixed(1)}" y="${(yTop - 22).toFixed(1)}" width="${(cellW * 0.84).toFixed(1)}" height="${(yMid - yTop + 36).toFixed(1)}" rx="10" class="ruffini-col-highlight" fill="rgba(200,30,30,0.08)" stroke="rgba(200,30,30,0.35)" stroke-width="1.2" stroke-dasharray="4 3"/>`,
    );
  }

  // Griglia di Ruffini: due linee verticali + una linea orizzontale
  parts.push(
    `<line x1="${vLine1X}" y1="${vLineTopY}" x2="${vLine1X}" y2="${vLineBotY}" class="ruffini-grid-line" stroke="${gridColor}" stroke-width="2.4" stroke-linecap="round"/>`,
    `<line x1="${vLine2X}" y1="${vLineTopY}" x2="${vLine2X}" y2="${vLineBotY}" class="ruffini-grid-line" stroke="${gridColor}" stroke-width="2.4" stroke-linecap="round"/>`,
    `<line x1="${gridStartX}" y1="${hLineY}" x2="${gridEndX}" y2="${hLineY}" class="ruffini-grid-line" stroke="${gridColor}" stroke-width="2.4" stroke-linecap="round"/>`,
  );

  // Etichette di impostazione («radice» e «termine noto!») nel primo box del turno, come nell'immagine allegata
  if (showSetupLabels) {
    const radLabelX = leftPad + 2;
    const radLabelY = topPad - 12;
    parts.push(
      `<text x="${radLabelX}" y="${radLabelY}" class="ruffini-label" fill="${textColor}" font-size="14" font-weight="700">radice</text>`,
      `<path d="M ${(radLabelX + 18).toFixed(1)} ${(radLabelY + 6).toFixed(1)} Q ${(radLabelX + 8).toFixed(1)} ${(yMid - 34).toFixed(1)}, ${(rootX - 8).toFixed(1)} ${(yMid - 17).toFixed(1)}" class="ruffini-arrow" fill="none" stroke="${accentColor}" stroke-width="2" stroke-linecap="round" marker-end="url(#${uid}-arr)"/>`,
    );
    const termLabelX = gridEndX + 10;
    const termLabelY = topPad - 10;
    const lastCx = colX(m - 1);
    parts.push(
      `<text x="${termLabelX}" y="${termLabelY}" class="ruffini-label" fill="${textColor}" font-size="14" font-weight="700">termine noto!</text>`,
      `<path d="M ${(termLabelX + 4).toFixed(1)} ${(termLabelY + 6).toFixed(1)} L ${(lastCx + 22).toFixed(1)} ${(yTop - 8).toFixed(1)}" class="ruffini-arrow" fill="none" stroke="${accentColor}" stroke-width="2" stroke-linecap="round" marker-end="url(#${uid}-arr)"/>`,
    );
  }

  // Freccia di abbassamento del primo coefficiente (nel primo box del turno)
  if (showSetupLabels) {
    const c0x = colX(0);
    parts.push(
      `<line x1="${c0x}" y1="${yTop + 11}" x2="${c0x}" y2="${yBot - 22}" class="ruffini-arrow" stroke="${accentColor}" stroke-width="2.2" stroke-linecap="round" marker-end="url(#${uid}-arr)"/>`,
    );
  }

  // Numeri della riga superiore (coefficienti del polinomio)
  for (let j = 0; j < m; j++) {
    const tok = prettyDisplaySign(schema.coeffs[j]);
    const isColHighlight = isActive && j === schema.col;
    const cls = isColHighlight ? 'ruffini-num ruffini-num-focus' : 'ruffini-num';
    parts.push(
      `<text x="${colX(j)}" y="${yTop}" text-anchor="middle" class="${cls}" fill="${isColHighlight ? accentColor : textColor}" font-size="19" font-weight="700">${escapeXml(tok)}</text>`,
    );
  }

  // Radice a sinistra della prima linea verticale
  const rootCls = isActive && hasCurvedArrow ? 'ruffini-num ruffini-num-focus' : 'ruffini-num';
  parts.push(
    `<text x="${rootX}" y="${yMid}" text-anchor="middle" class="${rootCls}" fill="${isActive && hasCurvedArrow ? accentColor : textColor}" font-size="19" font-weight="700">${escapeXml(prettyDisplaySign(schema.root))}</text>`,
  );

  // Numeri già noti nella riga intermedia (prodotti)
  for (let j = 1; j < m; j++) {
    const val = products[j];
    if (val === null) continue;
    const isSumHighlight = isActive && schema.phase === 'sum' && j === schema.col;
    const cls = isSumHighlight ? 'ruffini-num ruffini-num-focus' : 'ruffini-num';
    parts.push(
      `<text x="${colX(j)}" y="${yMid}" text-anchor="middle" class="${cls}" fill="${isSumHighlight ? accentColor : textColor}" font-size="19" font-weight="700">${escapeXml(prettyDisplaySign(val))}</text>`,
    );
  }

  // Numeri già noti nella riga inferiore (quoziente e resto)
  for (let j = 0; j < m; j++) {
    const val = bottom[j];
    if (val === null) continue;
    const isSourceOfMul = isActive && hasCurvedArrow && j === schema.col - 1;
    const isRemainder = !isActive && j === m - 1;
    if (isRemainder) {
      parts.push(
        `<rect x="${(colX(j) - 20).toFixed(1)}" y="${(yBot - 22).toFixed(1)}" width="40" height="30" rx="7" class="ruffini-rem-box" fill="none" stroke="${mutedColor}" stroke-width="1.6" stroke-dasharray="4 3"/>`,
      );
    }
    const cls = isSourceOfMul ? 'ruffini-num ruffini-num-focus' : 'ruffini-num';
    parts.push(
      `<text x="${colX(j)}" y="${yBot}" text-anchor="middle" class="${cls}" fill="${isSourceOfMul ? accentColor : textColor}" font-size="19" font-weight="700">${escapeXml(prettyDisplaySign(val))}</text>`,
    );
  }

  // Frecce operative rosse del box corrente + segnaposto "?"
  if (isActive) {
    const targetX = colX(schema.col);
    if (hasCurvedArrow) {
      const srcX = colX(schema.col - 1);
      // 1) Freccia ricurva dal coefficiente in basso verso la radice, con simbolo "×"
      const bendY = yBot + 34;
      const startX = srcX - 4;
      const startY = yBot + 10;
      const endX = rootX;
      const endY = yMid + 14;
      const c1x = srcX - Math.min(28, (srcX - rootX) * 0.28);
      const c2x = rootX + Math.min(26, (srcX - rootX) * 0.25);
      parts.push(
        `<path d="M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${c1x.toFixed(1)} ${bendY.toFixed(1)}, ${c2x.toFixed(1)} ${bendY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}" class="ruffini-arrow" fill="none" stroke="${accentColor}" stroke-width="2.2" stroke-linecap="round" marker-end="url(#${uid}-arr)"/>`,
      );
      const mulX = rootX - 12;
      const mulY = yBot + 18;
      parts.push(
        `<text x="${mulX.toFixed(1)}" y="${mulY.toFixed(1)}" text-anchor="middle" class="ruffini-times" fill="${accentColor}" font-size="18" font-weight="700">×</text>`,
      );

      // 2) Freccia dalla radice verso la cella centrale sotto coeffs[col]
      const arrowStartX = rootX + Math.max(20, schema.root.length * 6 + 10);
      const arrowEndX = targetX - 20;
      if (schema.col === 1) {
        // Percorso orizzontale diretto (come nella 3a figura allegata), con piccolo stacco sull'incrocio
        parts.push(
          `<line x1="${arrowStartX.toFixed(1)}" y1="${yMid - 5}" x2="${arrowEndX.toFixed(1)}" y2="${yMid - 5}" class="ruffini-arrow-halo" stroke="#fff" stroke-width="5"/>`,
          `<line x1="${arrowStartX.toFixed(1)}" y1="${yMid - 5}" x2="${arrowEndX.toFixed(1)}" y2="${yMid - 5}" class="ruffini-arrow" stroke="${accentColor}" stroke-width="2.2" stroke-linecap="round" marker-end="url(#${uid}-arr)"/>`,
        );
      } else {
        // Per colonne >= 2, passa pulito nel corridoio tra riga superiore e riga intermedia senza barrare numeri già scritti
        const archY = yTop + 25;
        parts.push(
          `<path d="M ${arrowStartX.toFixed(1)} ${(yMid - 10).toFixed(1)} C ${(arrowStartX + 18).toFixed(1)} ${archY.toFixed(1)}, ${(arrowEndX - 18).toFixed(1)} ${archY.toFixed(1)}, ${arrowEndX.toFixed(1)} ${(yMid - 7).toFixed(1)}" class="ruffini-arrow" fill="none" stroke="${accentColor}" stroke-width="2.2" stroke-linecap="round" marker-end="url(#${uid}-arr)"/>`,
        );
      }

      if (schema.phase === 'product') {
        // Obiettivo nella riga intermedia: "?"
        parts.push(
          `<rect x="${(targetX - 17).toFixed(1)}" y="${(yMid - 22).toFixed(1)}" width="34" height="30" rx="8" class="ruffini-target-box" fill="rgba(200,30,30,0.1)" stroke="${accentColor}" stroke-width="2" stroke-dasharray="4 2"/>`,
          `<text x="${targetX}" y="${yMid}" text-anchor="middle" class="ruffini-target" fill="${accentColor}" font-size="20" font-weight="700">?</text>`,
        );
      } else {
        // Fase combinata (moltiplico per ±1 e sommo in colonna in un solo box):
        // piccolo segnaposto di passaggio nella riga intermedia + freccia verticale fino a "?" sotto la riga orizzontale
        parts.push(
          `<circle cx="${targetX}" cy="${yMid - 5}" r="4.5" class="ruffini-arrow-head" fill="${accentColor}"/>`,
          `<line x1="${targetX}" y1="${yMid + 4}" x2="${targetX}" y2="${yBot - 24}" class="ruffini-arrow" stroke="${accentColor}" stroke-width="2.2" stroke-linecap="round" marker-end="url(#${uid}-arr)"/>`,
          `<rect x="${(targetX - 17).toFixed(1)}" y="${(yBot - 22).toFixed(1)}" width="34" height="30" rx="8" class="ruffini-target-box" fill="rgba(200,30,30,0.1)" stroke="${accentColor}" stroke-width="2" stroke-dasharray="4 2"/>`,
          `<text x="${targetX}" y="${yBot}" text-anchor="middle" class="ruffini-target" fill="${accentColor}" font-size="20" font-weight="700">?</text>`,
        );
      }
    } else {
      // phase === 'sum': freccia verticale in colonna verso "?" sotto la linea orizzontale
      parts.push(
        `<line x1="${targetX}" y1="${yMid + 10}" x2="${targetX}" y2="${yBot - 24}" class="ruffini-arrow" stroke="${accentColor}" stroke-width="2.2" stroke-linecap="round" marker-end="url(#${uid}-arr)"/>`,
        `<rect x="${(targetX - 17).toFixed(1)}" y="${(yBot - 22).toFixed(1)}" width="34" height="30" rx="8" class="ruffini-target-box" fill="rgba(200,30,30,0.1)" stroke="${accentColor}" stroke-width="2" stroke-dasharray="4 2"/>`,
        `<text x="${targetX}" y="${yBot}" text-anchor="middle" class="ruffini-target" fill="${accentColor}" font-size="20" font-weight="700">?</text>`,
      );
    }
  }

  const fontFamily = isPdf
    ? "OpenDyslexic,'Cambria Math',Cambria,serif"
    : "var(--lf-font,'OpenDyslexic','Cambria Math',Cambria,sans-serif)";

  return `<svg class="ruffini-svg ruffini-svg-${mode}" viewBox="0 0 ${Math.ceil(svgW)} ${Math.ceil(svgH)}" width="${Math.ceil(svgW)}" height="${Math.ceil(svgH)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(ruffiniAriaLabel(schema, isActive ? 'active' : 'completed'))}" style="font-family:${fontFamily};display:block;margin:0 auto;max-width:100%;height:auto">${parts.join('')}</svg>`;
}
