Guida: da progetto Expo a APK standalone con auth nativa + env segrete
Punto 0 — Capire i 3 "livelli" di una build Expo
Prima di tutto il modello mentale, perché tutto il resto dipende da questo:

Livello	Cos'è	Usa Metro?	A cosa serve
Expo Go	App contenitore dallo store	Sì (live)	Provare codice JS puro, niente moduli nativi custom
Development build (developmentClient: true)	APK con dev-client incorporato	Sì (si connette a Metro)	Sviluppo con moduli nativi (Skia, google-signin…)
Preview / Production build	APK/AAB standalone	No — il JS è impacchettato dentro	Distribuire l'app che funziona da sola
👉 La tua richiesta "build che non deve funzionare con Metro" = profilo preview o production. Quando EAS fa quella build, esegue il bundling del JS (l'equivalente di un Metro "una tantum") e lo cuoce dentro l'APK. Da quel momento l'app è autonoma: la apri, gira, nessun server. Questo è già configurato bene nel tuo eas.json — il profilo preview ha "buildType": "apk".

Regola riusabile: per un APK condivisibile usa sempre un profilo senza developmentClient: true e con buildType: "apk" (l'altro tipo, app-bundle/AAB, è solo per il Play Store).

Punto 1 — Rebrand della config (la parte che la gente dimentica)
Il problema concettuale: un progetto nato da un boilerplate (come il tuo, partito da "Cartomanzia") porta con sé l'identità del progetto vecchio sparsa in 4 file. Se non la cambi, builda l'app sbagliata. L'identità è fatta di 5 cose:

name → il nome che vedi sotto l'icona
slug → l'identificativo del progetto su Expo (deve combaciare col progetto EAS)
projectId → l'UUID del progetto EAS (è il legame con il cloud Expo; quello sbagliato = builda sul progetto sbagliato)
package (Android) / bundleIdentifier (iOS) → l'ID univoco mondiale dell'app. Immutabile dopo la pubblicazione.
scheme → il prefisso dei deep-link (poof://…). Deve combaciare con quello usato nel codice OAuth, altrimenti il ritorno dal login si rompe.
Nel tuo caso questi vivono in: app.config.ts, app.json, env.ts, package.json. Nota un dettaglio del tuo setup: app.config.ts legge molti valori da env.ts (es. name: Env.EXPO_PUBLIC_NAME). Quindi spesso basta cambiare env.ts e si propaga. Questo è un pattern del boilerplate Obytes — utile saperlo perché evita di cambiare le cose in due posti.

Cosa faccio io qui: allineo tutti i campi a slug: poof-app, projectId: 1b4466d1-…, package/bundle: com.poof.app (+ .preview/.development per gli altri ambienti), name: Poof, scheme: poof.

Perché il scheme conta tantissimo: il tuo login fa tornare Google a poof://auth/callback. Se la config dichiara scheme: cartomanzia, Android non sa che poof:// appartiene alla tua app → il browser non riesce a riconsegnare la sessione → login muto che fallisce. È un bug classico e silenzioso.

Punto 2 — Auth: "web" vs "nativa", e perché la differenza
Questo è il punto che hai intuito bene. Ci sono due famiglie di login Google in un'app mobile:

A) Flusso web-redirect (quello che hai ora)
Il codice apre un browser (WebBrowser.openAuthSessionAsync), l'utente fa login nella pagina Google, e Google rimanda alla tua app via deep-link poof://. Supabase chiama questo signInWithOAuth.

✅ Pro: zero configurazione nativa, funziona ovunque (anche web)
❌ Contro: c'è un browser che si apre, UX meno "app", dipende dal deep-link che torna
B) Flusso nativo (quello a cui migriamo)
Usa @react-native-google-signin/google-signin: appare il foglio nativo di Google (quello con la lista dei tuoi account già loggati sul telefono). Nessun browser. Ottieni un idToken che passi a Supabase con signInWithIdToken.

✅ Pro: UX nativa vera, più veloce, più affidabile, niente deep-link da gestire
❌ Contro: richiede config nativa → un OAuth Client ID di tipo Android legato a package name + SHA-1
Perché serve il SHA-1: Google deve essere sicuro che l'app che chiede il login sia davvero la tua e non un clone. Lo verifica controllando la firma crittografica dell'APK (l'impronta SHA-1 della keystore). Per questo:

Il Client ID Android lo crei DOPO il primo build, perché solo allora esiste la keystore (la genera EAS) da cui estrarre il SHA-1.

Questo risponde alla tua domanda di prima: non serve prima della build, serve la build per ottenerlo. Ordine obbligato.

Pattern riusabile: ogni volta che vuoi Google Sign-In nativo → (1) installa la lib, (2) aggiungi il plugin, (3) builda una volta, (4) prendi il SHA-1 da eas credentials, (5) crea il Client ID Android in Google Cloud Console, (6) mettilo nelle env.

Punto 3 — Pulizia segreti (sicurezza, non opzionale)
Concetto chiave da interiorizzare per tutte le tue app:

Tutto ciò che ha prefisso EXPO_PUBLIC_ finisce in chiaro dentro il bundle JS dell'APK. Chiunque può estrarlo. Quindi EXPO_PUBLIC_ = "pubblico, non è un segreto".

Cosa è OK che sia pubblico: l'anon key di Supabase (è progettata per stare nel client, protetta da RLS), il Google Web Client ID, l'URL Supabase.

Cosa NON deve mai essere pubblico né finire nell'APK:

La SUPABASE_SERVICE_ROLE_KEY (riga 7 del tuo .env) → bypassa tutte le regole di sicurezza del DB. Se trapela, chiunque legge/cancella qualsiasi dato.
La Google client secret (GOCSPX-…, riga 14).
Nel tuo caso, buone notizie: ho controllato e nessuna delle due è usata nel codice dell'app — stanno solo nel .env (giusto) e, per sbaglio, nei file metro.log (che vanno cancellati). Quindi qui il lavoro è: cancellare i metro.log, e assicurarsi che il service role key non venga mai caricato come env del build.

⚠️ Inoltre, dato che mi hai mostrato il .env in chat e contiene chiavi vive: quelle chiavi andrebbero ruotate (rigenerate) quando hai finito, perché le ho viste io e sono passate nel log della conversazione. Te lo ricorderò alla fine.

Punto 4 — Env su EAS: come si fa "nascondere e inviare a Expo"
Qui sta la risposta tecnica alla tua frase "le env nascoste e inviarle ad expo".

Il problema: durante un build in cloud, EAS non ha il tuo .env locale (è gitignorato, giustamente). Quindi al momento del bundling le EXPO_PUBLIC_SUPABASE_URL ecc. sarebbero vuote → app rotta. Devi fornire quei valori a EAS in un altro modo.

La soluzione moderna: EAS Environment Variables. Sono variabili salvate sul cloud Expo, associate al progetto, con tre livelli di visibilità:

Visibilità	Dove appare	Per cosa
plaintext	Leggibile da tutti, anche nei log	Valori non sensibili
sensitive	Mascherata nei log, ma usabile nel build	Default ragionevole
secret	Mai più leggibile dopo creata, nemmeno da te	Chiavi vere
E ogni variabile la assegni a uno o più environment: development / preview / production (gli stessi nomi del tuo eas.json). Quando builderai col profilo preview, EAS inietta automaticamente le variabili marcate per preview.

Comando base (lo schema da ricordare):


eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "https://..." --visibility sensitive
Pattern riusabile: le EXPO_PUBLIC_* (anon key, URL, client id) → visibilità sensitive. I veri segreti server-side (service role) → non li metti affatto in un build mobile; vivono solo lato server/Edge Function.

C'è anche un'alternativa più vecchia (eas secret:create) ma eas env è il sistema attuale e ti dà la separazione per environment. Useremo eas env.

Punto 5 — L'ordine reale delle operazioni
Mettendo tutto in fila, ecco la sequenza che eseguiremo (e che puoi riusare):

Rebrand config → identità Poof coerente ovunque
Codice auth nativo → riscrivo index.tsx, aggiungo il plugin
Pulizia → via i metro.log, env ordinate
Carico le env su EAS (eas env:create) per l'environment preview
Typecheck (tsc --noEmit) → mai buildare con errori di tipo, il build in cloud costa minuti
eas login (verifico che sei loggato come praticantisokagakkai)
Build APK: eas build --profile preview --platform android
SHA-1 da eas credentials → crei il Client ID Android → lo aggiungi alle env
Il comando finale che cercavi è quello del passo 7. Ma come vedi da solo non basta: se lo lanciassi adesso, builderebbe "Cartomanzia" con env vuote e auth web. Per questo abbiamo fatto tutto il resto prima.

Questa è la mappa completa. Ora una conferma operativa prima di mettere mano ai file:

