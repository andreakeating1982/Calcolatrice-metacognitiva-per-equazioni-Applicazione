import { env } from 'cloudflare:workers';
import { handwritingPrompt, type InkBias } from '@/lib/handwritingPrompt';
import { normalizePhotoTranscription, photoSystemRules } from '@/lib/photoTranscription';

/** Solo server: nessun nome dello studente, segreto, immagine o audio viene salvato. */
type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } } | { type: 'input_audio'; input_audio: { data: string; format: 'wav' } };

const buckets = new Map<string, { since: number; count: number; active: number }>();
/** Limite per IP e richieste simultanee, locale all'istanza Worker. */
export function enterRateLimit(id: string): (() => void) | null {
  const now = Date.now();
  if (buckets.size > 3000) for (const [key, b] of buckets) if (now - b.since > 120_000 && b.active === 0) buckets.delete(key);
  let b = buckets.get(id);
  if (!b || now - b.since > 60_000) { b = { since: now, count: 0, active: 0 }; buckets.set(id, b); }
  if (b.count >= 30 || b.active >= 4) return null;
  b.count++; b.active++;
  const bucket = b;
  return () => { bucket.active = Math.max(0, bucket.active - 1); };
}

async function callModel(content: string | Part[], timeoutMs = 45_000, options?: { model?: string; maxTokens?: number }): Promise<string> {
  const apiKey = env.EASY_PEASY_API_KEY;
  if (!apiKey) throw new Error('Servizio IA non disponibile.');
  const response = await fetch('https://easy-peasy.ai/api/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
    body: JSON.stringify({
      model: options?.model ?? 'gemini-3-flash', temperature: 0, max_tokens: options?.maxTokens ?? 3000, reasoning_effort: 'none',
      messages: [{ role: 'user', content }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error('Servizio IA temporaneamente non disponibile.');
  const payload = await response.json() as { choices?: { message?: { content?: string | null } }[] };
  const text = payload.choices?.[0]?.message?.content?.trim() ?? '';
  if (!text) throw new Error('La trascrizione IA è vuota.');
  return text;
}

/** Percorso rapido per la lettura dei tratti e del dettato: modello più veloce
 * sulle risposte brevi, con ripiego trasparente sul modello principale. */
async function callFastModel(content: string | Part[], maxTokens = 120, timeoutMs = 14_000): Promise<string> {
  try {
    return await callModel(content, timeoutMs, { model: 'gemini-2.5-flash', maxTokens });
  } catch {
    return await callModel(content, Math.max(timeoutMs, 20_000), { model: 'gemini-3-flash', maxTokens: 3000 });
  }
}

function oneLine(text: string): string {
  return text.replace(/^```(?:json|text)?\s*/i, '').replace(/\s*```$/i, '').trim()
    .replace(/^["'«]+|["'»]+$/g, '').replace(/\s+/g, ' ').slice(0, 1600);
}

const transcriptionRules = `Trascrivi fedelmente TUTTA l'EQUAZIONE fino alla fine (compresi tutti i termini e =0 o il secondo membro), non risolvere, non calcolare e non semplificare. Conserva ENTRAMBI i membri e il segno = (fondamentale): "due x più tre uguale sette" diventa 2x+3=7. Conserva esattamente tutte le lettere pronunciate o viste, anche diverse da x (per esempio y, z, a, b, m): non sostituirle con x. Usa + e -, * per moltiplicare, : per la divisione in riga (quando senti "diviso" o "diviso per", oppure vedi i simboli : o ÷), / SOLO per le frazioni (quando senti "fratto", "su", "mezzi/terzi/quarti..." oppure vedi una linea di frazione orizzontale con numeratore sopra e denominatore sotto), ^ per gli esponenti, sqrt(...) per la radice quadrata, parentesi per numeratore e denominatore composti, virgola per i decimali. REGOLA FONDAMENTALE SULLA DIVISIONE: NON trasformare MAI una divisione (: oppure ÷ oppure "diviso") in una frazione con / o \\frac! Esempi: "cinque x diviso dieci x per quindici x meno due uguale zero" diventa 5x:10x*15x-2=0 (MAI 5x/10x e MAI (5x)/(10x)); "cinque x diviso dieci x più due uguale tre" diventa 5x:10x+2=3 (MAI 5x/(10x+2)=3); "cinque x fratto dieci x più due uguale tre" diventa (5x)/(10x)+2=3. Non inventare né cancellare simboli, cifre o parentesi. Se un simbolo è incerto usa ?. Rispondi SOLO con la notazione matematica lineare, senza spiegazioni o risultato.`;

export async function parseSpoken(spoken: string): Promise<string> {
  const result = await callFastModel(`${transcriptionRules}\nTesto dettato: ${spoken}\nNotazione:`, 300, 15_000);
  return oneLine(result).replace(/\s/g, '');
}

export async function transcribeImage(image: string, kind: 'photo' | 'ink' = 'photo', bias: InkBias = 'cifra'): Promise<string> {
  if (kind === 'ink') {
    // Risposta brevissima: pochi token e tempo massimo ridotto.
    const maxTokens = bias === 'equazione' || bias === 'polinomio' ? 200 : 80;
    const result = await callFastModel([
      { type: 'text', text: handwritingPrompt(bias) },
      { type: 'image_url', image_url: { url: image } },
    ], maxTokens, 14_000);
    return oneLine(result).replace(/\s/g, '');
  }
  const result = await callModel([
    { type: 'text', text: `${transcriptionRules}\n${photoSystemRules}` },
    { type: 'image_url', image_url: { url: image } },
  ], 60_000);
  return normalizePhotoTranscription(result);
}

/** Verifica PCM WAV mono: non inviare silenzio all'IA, che potrebbe inventare. */
export function wavIsSilent(base64: string): boolean {
  try {
    const raw = atob(base64);
    if (raw.length < 44 || raw.slice(0, 4) !== 'RIFF' || raw.slice(8, 12) !== 'WAVE') return true;
    const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    let pos = 12;
    while (pos + 8 <= bytes.length) {
      const tag = String.fromCharCode(...bytes.subarray(pos, pos + 4));
      const size = view.getUint32(pos + 4, true);
      if (tag === 'data') {
        for (let i = pos + 8; i + 1 < Math.min(pos + 8 + size, bytes.length); i += 2) {
          if (Math.abs(view.getInt16(i, true)) > 300) return false;
        }
        return true;
      }
      pos += 8 + size + (size % 2);
    }
    return true;
  } catch { return true; }
}

/** `withNotation: false` restituisce la sola trascrizione letteraria (dettatura
 * nei box): una chiamata in meno, quindi una risposta più rapida. */
export async function transcribeAudio(wavBase64: string, withNotation = true): Promise<{ spoken: string; notation?: string }> {
  const spoken = oneLine(await callFastModel([
    { type: 'text', text: 'Trascrivi soltanto le parole pronunciate in italiano, fedelmente e senza commenti. Non svolgere la matematica.' },
    { type: 'input_audio', input_audio: { data: wavBase64, format: 'wav' } },
  ], 400, 25_000));
  if (!spoken) throw new Error('Non ho sentito nulla: riprova vicino al microfono.');
  if (!withNotation) return { spoken };
  return { spoken, notation: await parseSpoken(spoken) };
}

export type SafeStep = { title: string; prompt: string; formula?: string; kind: 'number' | 'choice' };
/** L'IA propone solo una classificazione didattica. Nessuna risposta attesa è inviata.
 * La UI accetta solo etichette predefinite e il motore matematico resta l'autorità. */
export async function reviewSteps(equation: string, steps: SafeStep[]): Promise<string[]> {
  const prompt = `Sei un assistente didattico. Il motore ha già preparato questa equazione e i passi. Per ogni passo scegli una SOLA etichetta adatta tra: coefficiente, formula, verifica, scelta, calcolo. Rispondi ESCLUSIVAMENTE come JSON {"tags":["..."]}, una etichetta per ogni passo e nello stesso ordine. Non calcolare né scrivere risultati.\nEquazione: ${equation}\nPassi: ${JSON.stringify(steps)}`;
  const answer = await callModel(prompt, 30_000);
  const match = answer.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Revisione IA non disponibile.');
  const data = JSON.parse(match[0]) as { tags?: unknown };
  if (!Array.isArray(data.tags) || data.tags.length !== steps.length) throw new Error('Revisione IA non valida.');
  const valid = new Set(['coefficiente', 'formula', 'verifica', 'scelta', 'calcolo']);
  return data.tags.map(tag => typeof tag === 'string' && valid.has(tag.toLowerCase()) ? tag.toLowerCase() : 'calcolo');
}

