/* Prova portabile dell'ASCOLTO (18/12/2026): le funzioni pure del motore di lettura.
 *
 * Richiesta dell'utente: «l'opzione di lettura/ascolto della barra d'inclusione non funziona bene: vorrei che funzioni
 * esattamente come quello della repository Lingue-Facili-Applicazione».
 *
 * Il motore (lib/readAloud.ts + hooks/useAccessibleReadAloud.ts) è quello di Lingue Facili. Qui si verificano le funzioni
 * pure con gli STESSI casi della prova della repository di riferimento (readAloud.test.ts), più i casi propri del widget:
 * formule in parole, «Δ», apici e pedici, decimali, e il taglio delle formule lunghe prima di «uguale», «più», «meno». */
import assert from 'node:assert/strict';
import { PAUSE_MARK, estimateSpeechMs, pickVoice, speechLanguageOf, speechText, splitForSpeech } from '../src/lib/readAloud';
import { latexToSpeech, notationToSpeech } from '../src/lib/mathSpeech';

let checks = 0;
const eq = (actual: unknown, expected: unknown, label: string) => { assert.deepEqual(actual, expected, label); checks++; };
const ok = (value: unknown, label: string) => { assert.ok(value, label); checks++; };

/* ---------------------------------------------------------------- lingua dei codici dei browser */
for (const [code, expected] of [
  ['it', 'it'], ['it-IT', 'it'], ['it_IT', 'it'], ['ITA', 'it'], ['ita-ITA', 'it'],
  ['en-GB', 'en'], ['en_US', 'en'], ['eng', 'en'], ['eng-USA', 'en'],
  ['fr-FR', 'fr'], ['fr-CA', 'fr'], ['fra', 'fr'], ['fre', 'fr'],
  ['es-ES', 'es'], ['es-419', 'es'], ['spa-ESP', 'es'],
] as const) eq(speechLanguageOf(code), expected, `speechLanguageOf(${code})`);
eq(speechLanguageOf('de-DE'), null, 'lingua non supportata');
eq(speechLanguageOf(''), null, 'vuoto');
eq(speechLanguageOf(undefined), null, 'undefined');
eq(speechLanguageOf(null), null, 'null');

/* ---------------------------------------------------------------- voce stabile e migliore per lingua */
{
  const voices = [
    { name: 'eSpeak Italian', lang: 'it', localService: true },
    { name: 'Microsoft Elsa Online (Natural) - Italian (Italy)', lang: 'it-IT', localService: false },
    { name: 'Google italiano', lang: 'it-IT', localService: false },
    { name: 'Google US English', lang: 'en-US', localService: false },
    { name: 'Google UK English Female', lang: 'en-GB', localService: false },
    { name: 'Thomas', lang: 'fr-FR', localService: true },
    { name: 'Amelie', lang: 'fr-CA', localService: true },
    { name: 'Monica', lang: 'es_ES', localService: true },
    { name: 'Paulina', lang: 'es_MX', localService: true },
    { name: 'Hans', lang: 'de-DE', localService: true },
  ];
  eq(pickVoice(voices, 'it')?.name, 'Microsoft Elsa Online (Natural) - Italian (Italy)', 'voce italiana naturale, non robotica');
  eq(pickVoice(voices, 'en')?.name, 'Google UK English Female', 'en-GB preferito');
  eq(pickVoice(voices, 'fr')?.name, 'Thomas', 'fr-FR preferito');
  eq(pickVoice(voices, 'es')?.name, 'Monica', 'es-ES preferito');
  const samsung = [{ name: 'Italian', lang: 'ita-ITA' }, { name: 'French', lang: 'fra-FRA' }, { name: 'Spanish', lang: 'spa-ESP' }, { name: 'English', lang: 'eng-USA' }];
  eq(pickVoice(samsung, 'it')?.name, 'Italian', 'codici a tre lettere (Samsung): italiano');
  eq(pickVoice(samsung, 'en')?.name, 'English', 'codici a tre lettere (Samsung): inglese');
  eq(pickVoice([{ name: 'Hans', lang: 'de-DE' }], 'fr'), null, 'nessuna voce per la lingua');
  eq(pickVoice([], 'it'), null, 'elenco vuoto');
  eq(pickVoice(voices, 'it'), pickVoice([...voices].reverse(), 'it'), 'scelta deterministica');
}

/* ---------------------------------------------------------------- testo naturale (casi del riferimento) */
eq(speechText('17/12/2026', 'it'), '17 dicembre 2026', 'data italiana per esteso');
eq(speechText('Data 01/01/2027', 'it'), 'Data 1 gennaio 2027', 'data con zero iniziale');
eq(speechText('31.07.2026', 'it'), '31 luglio 2026', 'data con i punti');
eq(speechText('31/13/2026', 'it'), '31/13/2026', 'data impossibile lasciata com’è');
// DIFFERENZA VOLUTA dal riferimento: qui «a/b» è una frazione («1 fratto 3»), non un contatore («1 su 3»)
eq(speechText('y = 1/3', 'it'), 'y = 1 fratto 3', 'frazione scritta nel testo');
eq(speechText('x1 = -7/2', 'it'), 'x 1 = -7 fratto 2', 'frazione e pedice scritti nel testo');
eq(speechText('100%', 'it'), '100 per cento', 'percentuale');
eq(speechText('PRIVACY E IA', 'it'), 'privacy e intelligenza artificiale', 'sigla IA espansa');
eq(speechText('SCARICA PDF', 'it'), 'scarica pi di effe', 'sigla PDF sillabata');
eq(speechText('Fino a 12 MB', 'it'), 'Fino a 12 megabyte', 'MB');
eq(speechText('Classe (es. 2A)', 'it'), 'Classe (per esempio 2A)', 'es.');
eq(speechText('YOU FINISHED! GREAT JOB!', 'en'), 'you finished! great job!', 'titolo tutto maiuscolo');
eq(speechText('Look at the TV and the USA', 'en'), 'Look at the TV and the USA', 'sigle note lasciate maiuscole');
eq(speechText('QUALITÀ', 'it'), 'qualità', 'maiuscolo accentato');
eq(speechText('✓ Corretto →', 'it'), 'Corretto', 'simboli decorativi tolti');
eq(speechText('Giulia Rossi · 2A · Esercizio 1 di 3', 'it'), 'Giulia Rossi, 2A, Esercizio 1 di 3', 'puntini mediani → virgole');
eq(speechText('Attendi… ancora', 'it'), 'Attendi, ancora', 'puntini di sospensione → virgola');
eq(speechText('She ____ up every day', 'en').split(PAUSE_MARK).map(part => part.trim()), ['She', 'up every day'], 'lacuna = pausa');
eq(speechText('Tom & Jerry', 'it'), 'Tom e Jerry', '& in italiano');
eq(speechText('  Ciao   mondo ,  ok  ', 'it'), 'Ciao mondo, ok', 'spazi e punteggiatura');
eq(speechText(', ; Ciao', 'it'), 'Ciao', 'punteggiatura iniziale tolta');

/* ---------------------------------------------------------------- testo naturale PROPRIO DEL WIDGET EQUAZIONI */
eq(speechText('x² + 3 = 0', 'it'), 'x al quadrato + 3 = 0', 'apice Unicode letto in parole');
eq(speechText('Δ = b² − 4ac', 'it'), 'delta = b al quadrato − 4ac', '«Δ» letto «delta»');
eq(speechText('t₁ e t₂', 'it'), 't uno e t due', 'pedici Unicode');
eq(speechText('Risultato 3,5 e 0,25', 'it'), 'Risultato tre virgola cinque e zero virgola due cinque', 'decimali con la virgola');
eq(speechText('∛8 e ∜16', 'it'), 'radice cubica di 8 e radice quarta di 16', 'radici Unicode');
eq(speechText('coefficiente di x^2, raccolgo', 'it'), 'coefficiente di x al quadrato, raccolgo', '«x^2» nel testo semplice');
eq(speechText('Torno alla x usando il valore di t1', 'it'), 'Torno alla x usando il valore di t 1', '«t1» nel testo semplice');
eq(speechText('x^3 e 2^4', 'it').includes('^'), false, 'nessun «^» pronunciato');
eq(speechText('18/12/2026', 'it'), '18 dicembre 2026', 'la data resta una data, non una frazione');
eq(speechText('BOX 1 · RISULTATO FINALE', 'it'), 'box 1, risultato finale', 'intestazione del box in maiuscolo');
eq(speechText('UN NUMERO', 'it'), 'un numero', '«UN» è l’articolo italiano, non una sigla');
eq(speechText('Scrivi UN numero', 'it'), 'Scrivi un numero', '«UN» in frase mista');
eq(speechText('Fittizio Test — 18/12/2026', 'it'), 'Fittizio Test, 18 dicembre 2026', 'intestazione con data');

/* ---------------------------------------------------------------- formule in parole */
eq(latexToSpeech('3x^2+1=0'), 'tre x al quadrato più uno uguale zero', 'latexToSpeech');
eq(notationToSpeech('3x^2+1=0'), 'tre x al quadrato più uno uguale zero', 'notationToSpeech');
ok(latexToSpeech('\\frac{1}{5}').includes('inizio frazione uno fratto cinque fine frazione'), 'frazione letta per intero');
for (const tex of ['\\frac{x+1}{x-2}=3', '\\sqrt{x}+2', '\\begin{gathered}x=1\\\\x=2\\end{gathered}', '{\\color{#C81E1E}3x}+2']) {
  const spoken = latexToSpeech(tex);
  ok(!/[\\{}]|frac|sqrt|begin|gathered|color/.test(spoken), `nessun comando LaTeX pronunciato: «${spoken}»`);
}

/* ---------------------------------------------------------------- segmenti brevi senza perdere testo */
eq(splitForSpeech('Ciao a tutti.'), ['Ciao a tutti.'], 'testo breve intatto');
eq(splitForSpeech('   '), [], 'solo spazi');
{
  const long = ('She studies at school every day '.repeat(14) + 'and reads each morning.').trim();
  const chunks = splitForSpeech(long, 140);
  ok(chunks.length > 2, 'testo lungo spezzato');
  ok(chunks.every(c => c.length <= 140), 'mai oltre il limite');
  eq(chunks.join(' '), long, 'nessuna parola persa');
}
{
  const text = 'Questa è la prima frase del testo che stiamo leggendo ad alta voce. Questa è la seconda frase che continua ancora per un poco di più.';
  const chunks = splitForSpeech(text, 100);
  eq(chunks[0], 'Questa è la prima frase del testo che stiamo leggendo ad alta voce.', 'taglio a fine frase');
  eq(chunks.join(' '), text, 'nessuna parola persa');
}
{
  const text = "una parte lunga e tranquilla del discorso, seguita da un'altra parte altrettanto lunga e tranquilla del discorso senza punti";
  const chunks = splitForSpeech(text, 80);
  ok(chunks[0].endsWith(','), 'taglio sulla virgola');
  eq(chunks.join(' '), text, 'nessuna parola persa');
}
{
  const word = 'a'.repeat(400);
  const chunks = splitForSpeech(word, 100);
  ok(chunks.every(c => c.length <= 100), 'parola lunghissima spezzata');
  eq(chunks.join(''), word, 'nessuna lettera persa');
}
// PROPRIO DEL WIDGET: una formula lunga senza punteggiatura si interrompe prima di «uguale», «più» o «meno», non a metà di una parentesi
{
  const formula = 'parentesi tonda aperta tre x parentesi tonda chiusa più parentesi tonda aperta due x parentesi tonda chiusa uguale parentesi tonda aperta cinque parentesi tonda chiusa x';
  const chunks = splitForSpeech(formula, 140);
  eq(chunks.length, 2, 'formula lunga in due segmenti');
  ok(chunks[1].startsWith('uguale'), `il secondo segmento comincia con «uguale»: «${chunks[1]}»`);
  ok(chunks.every(c => c.length <= 140), 'segmenti entro il limite');
  eq(chunks.join(' '), formula, 'nessuna parola persa');
  const longer = latexToSpeech('(3x)+(2x)=(5)x+(7x)-(9x)');
  const parts = splitForSpeech(longer, 140);
  ok(parts.length >= 3 && parts.every(c => c.length <= 140), 'formula molto lunga in più segmenti');
  ok(parts.slice(1).every(c => /^(uguale|più|meno)\b/.test(c)), `ogni taglio cade prima di un operatore: ${JSON.stringify(parts.map(c => c.slice(0, 12)))}`);
  eq(parts.join(' '), longer, 'nessuna parola persa');
}

// PROPRIO DEL WIDGET: una formula lunga fatta solo di prodotti si interrompe dopo una parentesi chiusa, non dentro una parentesi
{
  const product = latexToSpeech('(2)\\cdot(3)\\cdot(4)\\cdot(5)\\cdot(6)\\cdot(7)\\cdot(8)\\cdot(9)');
  const parts = splitForSpeech(product, 140);
  ok(product.length > 140 && parts.length >= 2, `formula di soli prodotti spezzata (${product.length} caratteri)`);
  ok(parts.slice(0, -1).every(c => c.endsWith('parentesi tonda chiusa')), `ogni taglio cade dopo una parentesi chiusa: ${JSON.stringify(parts.map(c => c.slice(-24)))}`);
  ok(parts.every(c => c.length <= 140), 'segmenti entro il limite');
  eq(parts.join(' '), product, 'nessuna parola persa');
  const fraction = latexToSpeech('\\frac{(x+1)(x-2)(x+3)(x-4)(x+5)}{(x+6)(x-7)(x+8)}');
  const pieces = splitForSpeech(fraction, 140);
  ok(pieces.every(c => c.length <= 140) && pieces.join(' ') === fraction, 'frazione lunga: nessuna parola persa');
}

/* ---------------------------------------------------------------- durata stimata */
ok(estimateSpeechMs('ciao', 'it') < estimateSpeechMs('ciao ciao ciao ciao', 'it'), 'la stima cresce con la lunghezza');

console.log(`OK: ${checks} verifiche dell'ASCOLTO (funzioni pure) superate.`);
