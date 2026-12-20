# ADATTARE — istruzioni per un agente IA

## Prima distinzione

Lo ZIP ricostruisce il widget **per equazioni**; non risolve già automaticamente problemi testuali di matematica, geometria o esercizi di fisica. Questa guida descrive come sviluppare e verificare una **nuova variante** preservando la struttura metacognitiva e inclusiva. Servono progettazione disciplinare, codice e test, non solo una modifica al titolo o a un prompt. Per comandi di clonazione, mappa dei file e casi di prova dettagliati leggere `docs/GUIDA-CLONAZIONE-PROBLEMI.md`; i prompt operativi sono in `PROMPT_IA.md`.

## Procedura sicura per ogni variante

1. Crea una copia isolata con `python3 scripts/clona-app.py --dest ../nuova-app --scopo matematica` (oppure `geometria` o `fisica`). La destinazione deve essere nuova. Il comando crea una copia identica e un brief, non una variante già implementata. Predisponi repository e ambiente separati; annota commit, URL, database dedicato e autorizzazioni. Non toccare dati, chiavi o deploy dell'app originale.
2. Fissa destinatari, livello scolastico, dati di ingresso, famiglie supportate, notazione, dominio, condizioni di esistenza, risultati equivalenti, errori attesi e messaggi di rifiuto. Concorda che cosa **non** sarà supportato.
3. Confronta `FILOSOFIA-DSA.md` e `ACCESSIBILITA.md`: mantieni barra, TTS, focus, flusso progressivo, input alternativi, stampa, foto/cropper e cornice.
4. Disegna strutture tipizzate per problema, dati, vincoli, passo, risposta e unità. Mantieni separate: trascrizione dell'enunciato; validazione dell'input; motore esatto; creazione dei box; verifica; presentazione; quaderno PDF.
5. Implementa un motore deterministico o usa un motore verificabile con licenza idonea. L'IA può aiutare a trascrivere o classificare, ma la matematica/il dominio e il controllo delle risposte appartengono al motore. Non inviare a un'IA soluzione attesa o dati identificativi.
6. Genera ogni box dalla situazione già nota allo studente: chiedi almeno un calcolo effettivo per box ed evita mera ricopiatura, letture passive o anticipazione della risposta. Non mostrare risultato né conteggio occulto prima che sia richiesto o confermato. Riusa i contratti di rivelazione intenzionale, tentativi e trascrizione incerta. Non reintrodurre verifiche finali a carico dello studente o nel PDF; mantieni i controlli esatti interni.
7. Cambia coerentemente testi, accessibilità, notazioni, PDF, cornice e documentazione. Evita di lasciare «equazione» o unità errate in schermate, voce e stampa. L'URL della nuova cornice deve indicare la nuova app.
8. Aggiungi test indipendenti con casi normali, estremi, degeneri, equivalenze, input malformati, salvataggio parziale e PDF; verifica su browser desktop/telefono e iframe. Rifiuta in modo chiaro casi non coperti.
9. Rivedi sicurezza e privacy, esegui le regressioni della base e verifica il risultato con un docente della disciplina. Condividi una preview; la pubblicazione richiede separata approvazione.

## Esempio concreto: variante per problemi di fisica

### 1. Ambito minimo verificabile

Inizia con un set esplicito, ad esempio **moto rettilineo uniforme** e **seconda legge della dinamica**, per problemi numerici con dati e unità specificati. L'utente può inserire testo/foto; la trascrizione è una proposta modificabile, non un dato necessariamente corretto. Non promettere cinematica generale, formule non previste, vettori, relatività o problemi arbitrari.

### 2. Modello e unità

Definisci in moduli dedicati, ad esempio `src/lib/physics/types.ts`, `units.ts`, `problems.ts`, una quantità con valore rappresentabile esattamente, dimensione, unità dichiarata, unità normalizzata e provenienza. Conserva le grandezze note, incognita, formula ammessa e vincoli. Gestisci conversioni esplicite e testate, per esempio km/h ↔ m/s e km ↔ m. Controlla la compatibilità dimensionale prima dei calcoli; rifiuta unità ignote, conversioni ambigue e divisione per zero. Non cambiare silenziosamente il segno o i dati.

### 3. Contratto dei passi

Dal problema validato deriva: individuazione delle grandezze; conversioni necessarie; scelta o riordino della formula; sostituzione; calcolo dell'incognita; controllo di unità e plausibilità. Non rendere visibile un valore futuro. L'utente inserisce una risposta senza quiz a scelta multipla: un validatore confronta equivalenze e unità; mostra un aiuto non risolutivo; avanza dopo conferma o scelta consapevole di mostrare la risposta. Integra un nuovo generatore adattando il contratto `Exercise`/`Step` in `src/lib/equazioni.ts`, oppure crea un adattatore tipizzato; non copiare acriticamente le verifiche di equazioni dove servono dimensioni fisiche.

### 4. Casi di verifica indipendenti

- 120 m in 20 s: confronto del valore della velocità e unità equivalente; 20 s deve essere non nullo.
- 36 km/h: conversione equivalente in m/s, senza approssimazione prima del passo appropriato.
- Forza con massa e accelerazione esplicite: compatibilità fra kg·m/s² e N; dati negativi da trattare secondo la convenzione di segno indicata, non sempre rifiutati.
- Unità non supportata, dimensioni incompatibili, dato mancante, zero nel denominatore, testo incerto e valore oltre i limiti: rifiuto o richiesta di correzione, **mai** risultato inventato.
- Varianti numeriche, arrotondamenti e tolleranze stabiliti dal docente; confronto con calcoli indipendenti. PDF parziale senza risposta finale, PDF completo senza verifica finale, leggibilità di unità e formule lunghe.

Aggiungi test automatici sul motore e test manuali/assistivi. Non usare la sola IA per estrarre e risolvere problemi: in caso di trascrizione incerta sospendi e chiedi conferma.

## Varianti per problemi di matematica e geometria

- **Problemi aritmetici:** inizia da enunciati con quantità e operazioni esplicite, per esempio costo unitario × numero di oggetti. Definisci dati, incognita, vincoli e aritmetica esatta; gestisci virgola, unità, dati mancanti e domande ambigue. Test: tre quaderni da 2,50 € ciascuno costano 7,50 €; il risultato è una fixture, non un suggerimento allo studente.
- **Geometria:** inizia con perimetro e area di rettangoli dai lati espliciti; distingui lunghezze e superfici, converti correttamente cm²/m² e non ricavare misure da figure non quotate. Test: lati 3 cm e 5 cm, perimetro 16 cm, area 15 cm² = 0,0015 m². Rifiuta misure mancanti e unità incompatibili; per i diagrammi prevedi descrizione testuale equivalente.
- Per entrambe, segui `docs/GUIDA-CLONAZIONE-PROBLEMI.md`: nuova famiglia, parser/validatore, riga progressiva, PDF e casi indipendenti, non solo un nuovo titolo. Mantieni i passi e la risposta volontaria senza anticipazioni; le varianti non sono ancora implementate nello ZIP.

## Altri adattamenti

- **Equazioni e disequazioni:** amplia parser e motore, conserva i segni sotto moltiplicazioni/divisioni negative, domini e soluzioni come insiemi; prove per ogni grado/famiglia dichiarata.
- **Frazioni e denominatori:** determina le esclusioni sull'espressione originale prima di semplificare; controlla le soluzioni nel dominio originale.
- **Lingue o quiz:** definisci un modello di contenuti diverso, punteggi e validazione pertinenti; non riutilizzare implicitamente le risposte matematiche. Aggiorna lingua TTS e PDF. La lingua dell'ASCOLTO si configura in `src/lib/readAloud.ts` (`SPEECH_LANGUAGES`, `SPEECH_LOCALE`, `SPEECH_RATE`, `SPEECH_LANGUAGE_NAME`); le formule matematiche passano da `src/lib/mathSpeech.ts`, che parla solo italiano: per un'altra lingua riscrivilo e aggiorna `scripts/test-ascolto-lettura.ts`.

Documenta esempi effettivamente verificati e limiti; un progetto derivato non diventa universale solo perché accetta nuovi testi.

