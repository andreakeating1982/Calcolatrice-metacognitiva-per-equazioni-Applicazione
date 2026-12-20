/** Istruzioni comuni al server e ai test della lettura della lavagna.
 * Concise e mirate per la massima velocità e precisione: non contengono mai
 * l'equazione dell'esercizio, la soluzione attesa o dati dello studente. */
export type InkBias = 'cifra' | 'lettera' | 'equazione' | 'monomio' | 'polinomio';

export function handwritingPrompt(bias: InkBias): string {
  const focus =
    bias === 'lettera'
      ? 'Risposta numerica o complessa: conserva la lettera i dell’unità immaginaria se è scritta (non cambiarla in 1).'
      : bias === 'equazione'
        ? 'Equazione intera oppure un suo pezzo: conserva tutte le lettere scritte (x, X, y, z, t), distingui la x incognita dal segno di moltiplicazione, conserva = e ; se presenti e tutti e due i membri. Un pezzo può non avere =: non completarlo. In una frazione impilata racchiudi tra parentesi numeratore e denominatore composti; non confondere la linea di frazione con il segno meno o uguale.'
        : bias === 'monomio'
          ? 'Monomio: conserva coefficiente, segno, lettere (x, y, z, t) ed esponenti, senza calcolare. Distingui la x dal segno di moltiplicazione.'
          : bias === 'polinomio'
            ? 'Polinomio: trascrivi tutti i termini nell’ordine scritto con segni, coefficienti, lettere (x, y, z, t) ed esponenti. Non aggiungere termini.'
            : 'Risposta numerica (intero, decimale con virgola, frazione o radice): un tratto verticale singolo è 1, non l. Non inventare cifre.';

  return `Trascrivi fedelmente i soli tratti matematici scritti a mano su fondo bianco, su una sola riga. ${focus}
NON risolvere, NON calcolare, NON semplificare, NON aggiungere un risultato e NON aggiungere simboli non scritti (nemmeno il segno =). Se un simbolo è illeggibile scrivi ? al suo posto.
Notazione lineare: cifre, lettere, +, -, * per moltiplicare, : per la divisione (MAI / al posto di : o ÷): NON trasformare MAI una divisione in una frazione con /, usa i due punti. / SOLO per le frazioni impilate come (num)/(den) o num/den, ^ per gli esponenti, virgola per i decimali, sqrt(...) per la radice quadrata con dentro solo ciò che è coperto dalla barra. Conserva il segno meno e le parentesi. Niente parole, LaTeX, markdown o commenti.`;
}
