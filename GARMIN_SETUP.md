# Collegare Garmin alla dashboard

La dashboard funziona anche senza Garmin. Per leggere i dati personali usa Garmin Connect Personal API tramite un Cloudflare Worker che custodisce la chiave. Nessun PC deve restare acceso. Cloudflare riceve i dati necessari per inoltrare le richieste a Garmin. Verifica condizioni e quote del piano scelto.

## 1. Chiave Garmin

Da Garmin Connect sul web apri Profilo e account → Impostazioni → Personal API Key e genera la chiave. Se la voce manca, verifica le istruzioni ufficiali Garmin. Conserva la chiave in modo sicuro e non inserirla nella dashboard o nei file GitHub.

- [Guida Garmin](https://support.garmin.com/en-US/?faq=HfTwLfw1Gn2A7WS1GdAMH8)
- [FAQ Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-faq)

## 2. Crea il Worker

1. Accedi a [Cloudflare](https://dash.cloudflare.com/). In Workers & Pages crea un Worker. Apri l'editor del codice.
2. Sostituisci tutto il codice con il contenuto di [garmin-worker.js](garmin-worker.js) e distribuisci il Worker.
3. In Settings → Variables and Secrets aggiungi due **Secret** di runtime, quindi salva e distribuisci le modifiche.
   - `GARMIN_API_KEY` contiene la chiave personale Garmin.
   - `DASHBOARD_TOKEN` contiene una password casuale di almeno 32 caratteri, generata con un password manager. È diversa dalla chiave Garmin. Conservane una copia sicura per la configurazione della dashboard.
4. Il Worker accetta per impostazione predefinita l'origine `https://bicca88.github.io`. Se cambi dominio, imposta la variabile di testo `ALLOWED_ORIGIN` con l'origine completa, senza percorso né barra finale.
5. Copia l'indirizzo HTTPS del Worker, per esempio `https://nome.account.workers.dev`. Non aggiungere percorsi o chiavi all'indirizzo.

[Documentazione Cloudflare sui segreti](https://developers.cloudflare.com/workers/configuration/secrets/)

## 3. Collega l'iPad

Apri la dashboard → Impostazioni. Inserisci l'indirizzo del Worker e il valore di `DASHBOARD_TOKEN`, poi salva. Puoi scegliere di ricordare il token sul dispositivo. Il browser lo conserva in localStorage, accessibile a chi ha accesso al browser e agli script della stessa origine. Senza questa opzione dovrai reinserirlo dopo la chiusura o il ricaricamento della pagina.

Il token consente di leggere le metriche esposte dal Worker. Non pubblicarlo e non inviarlo in chat. Per revocarlo, sostituisci il segreto nel Worker e aggiorna la dashboard. Per revocare la chiave Garmin, usa le impostazioni Garmin Connect.

## Dati e limiti

Sono richiesti riepilogo giornaliero, sonno e HRV. La dashboard mostra Body Battery, durata e punteggio del sonno, HRV notturna, frequenza cardiaca a riposo, stress medio e passi quando disponibili. Sincronizza prima l'orologio con Garmin Connect. Alcuni dati possono mancare o arrivare in ritardo. Il punteggio e le metriche dipendono dal dispositivo e dalla disponibilità nell'API. Il collegamento va verificato con il tuo account.

Se compare HTTP 401 verifica il token. Con HTTP 503 verifica i segreti del Worker. Con errori di rete verifica l'indirizzo HTTPS e l'origine autorizzata. Con HTTP 502 verifica la chiave Garmin e la disponibilità dei dati.

## Schermo e radio

Su iPad imposta Impostazioni → Schermo e luminosità → Blocco automatico → Mai, se disponibile. Collega l'alimentatore e riduci la luminosità per limitare calore e usura. Una pagina web non può garantire lo schermo sempre acceso. La riproduzione radio richiede un tocco su Play. Lo stream deve essere raggiungibile in HTTPS e compatibile con Safari. Il player supporta anche URL diretti personalizzati, per esempio MP3. Le stazioni predefinite provengono da [SomaFM](https://somafm.com/).

Il meteo è fornito da [Open-Meteo](https://open-meteo.com/). Le notizie predefinite provengono da Hacker News. Un feed RSS personalizzato può richiedere un servizio esterno se il sito non permette richieste dal browser. Non usare feed con credenziali con il convertitore esterno.
