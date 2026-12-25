# PDF Unlockr

Rimuove la password dai PDF protetti, su Windows, con un trascinamento.

Hai un PDF che ti chiede la password ogni volta che lo apri (estratti conto, buste paga, referti) e la password la conosci già? PDF Unlockr ne crea una copia identica senza protezione, così la apri, la stampi e la archivi senza doverla più digitare.

**[⬇ Scarica l'ultima versione](https://github.com/domevite/pdf-unlockr-releases/releases/latest/download/PdfUnlockr-win-Setup.exe)**

Windows 10 o 11 a 64 bit. Non servono permessi di amministratore.

Usi macOS o Linux? C'è una [versione Java](#macos-e-linux).

## Cosa fa

- **Trascina e sblocca.** Trascini uno o più PDF, o un'intera cartella, e ottieni le versioni senza password.
- **Apri senza salvare.** Se vuoi solo leggere il documento, lo apri senza password e senza lasciare copie in giro.
- **Ricorda le tue password.** Salvi le password che usi di solito: vengono provate in automatico, e ti viene chiesta solo quando nessuna funziona.
- **Non tocca il contenuto.** Il documento non viene ristampato né convertito: testo selezionabile, font, immagini, segnalibri, link e moduli restano esattamente come nell'originale.
- **Scegli dove salvare.** Accanto all'originale (`documento.pdf` → `documento_unlocked.pdf`) oppure dove preferisci, chiedendotelo ogni volta.
- **Si aggiorna da sola.** Controlla le nuove versioni all'avvio e mentre è aperta; l'installazione richiede un clic.

## Cosa non fa

PDF Unlockr **non indovina e non forza le password**: per sbloccare un PDF devi conoscerne la password. Serve a togliere una protezione da documenti che hai già il diritto di aprire.

Non esegue il riconoscimento del testo (OCR): un PDF fatto di sole scansioni resta fatto di scansioni.

## Installazione

1. Scarica `PdfUnlockr-win-Setup.exe` dal link qui sopra.
2. Avvialo: l'app si installa per il tuo utente e si apre da sola.

Al primo avvio Windows può mostrare l'avviso **"PC protetto da Windows"** perché l'installer non ha una firma digitale. Per proseguire clicca **Ulteriori informazioni** e poi **Esegui comunque**.

Per disinstallarla: Impostazioni di Windows → App → App installate → PDF Unlockr.

## Come si usa

1. Apri PDF Unlockr.
2. Trascina il PDF su uno dei due riquadri, oppure cliccalo per scegliere il file. Trascinando una cartella si elaborano tutti i PDF che contiene, anche nelle sottocartelle:
   - **Apri senza salvare**: il PDF si apre subito senza password e non lascia copie. Se poi ti serve, lo salvi con **Salva in…**.
   - **Sblocca e salva**: crea la copia senza password nella cartella che hai scelto.
3. Se nessuna password salvata apre il documento, inseriscila quando richiesto. Puoi scegliere di salvarla per le volte successive.
4. Clicca **Apri cartella** per trovare il PDF sbloccato.

Con più file vedi a che punto è il lavoro e puoi fermarlo con **Annulla**: i PDF già sbloccati restano, quello in corso non lascia copie a metà.

Le password abituali, la cartella di destinazione e la cartella predefinita si gestiscono da **Impostazioni**.

## Dentro Outlook

Un componente aggiuntivo mette PDF Unlockr direttamente nelle email: apri il messaggio con l'allegato protetto e usi i suoi pulsanti.

- **Scarica sbloccato**: scarica l'allegato senza password, pronto da aprire nel tuo lettore PDF.
- **Anteprima**: mostra l'allegato in una finestra dentro Outlook, senza scaricare nulla.
- **Password salvate**: le password da provare in automatico.

Funziona nel nuovo Outlook per Windows, in Outlook sul web e in Outlook per Mac, con o senza l'app installata.

**Dall'app, su Windows o nella versione Java:** Impostazioni → **Aggiungi a Outlook…**. L'app prepara il file, apre la pagina giusta e mostra i passaggi, con un pulsante per copiare il percorso del file.

**A mano:**

1. Scarica **[manifest.xml](https://domevite.github.io/pdf-unlockr-releases/outlook/manifest.xml)** (clic destro → Salva link con nome).
2. Apri [aka.ms/olksideload](https://aka.ms/olksideload) e scegli **I miei componenti aggiuntivi**.
3. In fondo, sotto **Componenti aggiuntivi personalizzati**, clicca **Aggiungi un componente aggiuntivo personalizzato** → **Aggiungi da file…** e scegli il file scaricato.
4. Chiudi e riapri Outlook.

Da sapere:

- Se **Aggiungi da file…** non compare, la tua organizzazione non consente i componenti personalizzati.
- Le password del componente sono separate da quelle dell'app: restano nel dispositivo, dentro Outlook. Di norma non sono cifrate; se imposti una **password principale**, dalla finestra **Password salvate**, lo diventano e ti viene chiesta prima di usarle.
- L'allegato viene sbloccato nel tuo dispositivo: né il PDF né le password vengono inviati a un server.

## macOS e Linux

Per gli altri sistemi esiste una versione in Java: un unico file con gli stessi riquadri e le stesse impostazioni, senza installazione.

**[⬇ Scarica PdfUnlockr.jar](https://github.com/domevite/pdf-unlockr-releases/releases/latest/download/PdfUnlockr.jar)**

1. Installa Java 17 o successivo, se non l'hai già: ad esempio [Eclipse Temurin](https://adoptium.net/).
2. Scarica `PdfUnlockr.jar` e aprilo con un doppio clic. Da terminale: `java -jar PdfUnlockr.jar`.

Su **macOS**, al primo avvio il sistema blocca i file scaricati che non hanno una firma: fai clic destro sul file, scegli **Apri** e conferma. Se non basta, vai in Impostazioni di Sistema → Privacy e sicurezza e clicca **Apri comunque**.

Differenze rispetto alla versione Windows:

- **Non include il comando `pdfunlockr`**, che si scarica a parte: vedi [Da riga di comando](#da-riga-di-comando).
- **Non si aggiorna da sola.** Per passare a una versione nuova si riscarica il file da questa pagina.
- **Le password salvate** sono cifrate con una chiave conservata in un file leggibile solo dal tuo utente. È una protezione meno forte di quella della versione Windows: evita di salvarle su computer condivisi.

## Da riga di comando

`pdfunlockr` è un unico eseguibile per il terminale e per gli script: si scarica e si usa, senza installare altro.

| Sistema | File |
|---|---|
| Windows 10 e successivi | [pdfunlockr-windows.exe](https://github.com/domevite/pdf-unlockr-releases/releases/latest/download/pdfunlockr-windows.exe) |
| macOS con Apple Silicon (M1 e successivi) | [pdfunlockr-macos-arm64](https://github.com/domevite/pdf-unlockr-releases/releases/latest/download/pdfunlockr-macos-arm64) |
| macOS con Intel | [pdfunlockr-macos-intel](https://github.com/domevite/pdf-unlockr-releases/releases/latest/download/pdfunlockr-macos-intel) |
| Linux | [pdfunlockr-linux](https://github.com/domevite/pdf-unlockr-releases/releases/latest/download/pdfunlockr-linux) |
| Linux su ARM a 64 bit | [pdfunlockr-linux-arm64](https://github.com/domevite/pdf-unlockr-releases/releases/latest/download/pdfunlockr-linux-arm64) |

**Su Windows con l'app installata non devi scaricare nulla**: dalla versione 1.0.7 il comando `pdfunlockr` è già incluso e si aggiorna insieme all'app. Apri un nuovo terminale e usalo. I file qui sopra servono a chi vuole solo la riga di comando.

Dopo il download rinominalo `pdfunlockr` (`pdfunlockr.exe` su Windows). Su macOS e Linux va anche reso eseguibile, con `chmod +x pdfunlockr`; dalla cartella in cui si trova si avvia con `./pdfunlockr`.

```text
pdfunlockr busta.pdf                 crea busta_unlocked.pdf
pdfunlockr *.pdf -d sbloccati        più file, in una cartella
pdfunlockr busta.pdf -o marzo.pdf    scegli il nome
pdfunlockr open busta.pdf            apre senza salvare
pdfunlockr check busta.pdf           dice se è protetto
pdfunlockr passwords                 password salvate: add, rename, remove
pdfunlockr config                    cartella predefinita e apertura automatica
pdfunlockr help                      tutte le opzioni
```

- **Password.** Prova quelle salvate e, se nessuna funziona, la chiede senza mostrarla. Negli script si passa con `--password-stdin`.
- **Dove sono salvate.** Su Windows sono le stesse dell'app, a partire dalla versione 1.0.7. Su macOS e Linux stanno nel portachiavi del sistema; dove manca, `pdfunlockr` avvisa e le salva in un file non cifrato solo se confermi.
- **Trascinamento.** Su Windows puoi anche trascinare un PDF sull'icona dell'eseguibile.
- **Primo avvio.** Gli eseguibili non sono firmati: su macOS, se vengono bloccati, vai in Impostazioni di Sistema → Privacy e sicurezza e clicca **Apri comunque**.
- **Aggiornamenti.** Se lo hai scaricato a parte non si aggiorna da solo: si riscarica il file da questa pagina.

## Privacy e sicurezza

- **Tutto avviene sul tuo PC.** I documenti non vengono caricati né inviati da nessuna parte.
- **Le password salvate sono cifrate** con la protezione dati di Windows (DPAPI), legata al tuo account: non sono leggibili da altri utenti né copiandole su un altro computer.
- **Copia di riserva.** Se l'archivio delle password si danneggia, l'app lo ripristina da sola e ti avvisa.
- **L'unico accesso a Internet** è il controllo degli aggiornamenti su questa pagina di GitHub.

## Aggiornamenti

L'app controlla se c'è una nuova versione all'avvio e poi ogni 6 ore, finché resta aperta. Quando la trova la scarica in background, indicando la percentuale in basso nella finestra, e poi mostra il pulsante **Installa e riavvia**; se lo ignori, l'aggiornamento viene applicato al successivo avvio. Puoi anche controllare a mano da **Impostazioni → Aggiornamenti**.

Le note di ogni versione sono nella pagina [Releases](https://github.com/domevite/pdf-unlockr-releases/releases).

## Componenti di terze parti

- [qpdf](https://github.com/qpdf/qpdf) — elaborazione dei PDF, licenza Apache 2.0.
- [Velopack](https://github.com/velopack/velopack) — installazione e aggiornamenti, licenza MIT.
- [pdfcpu](https://github.com/pdfcpu/pdfcpu) — elaborazione dei PDF nella versione da riga di comando, licenza Apache 2.0. L'elenco completo si ottiene con `pdfunlockr --licenses`.

Questa repository contiene solo i pacchetti di installazione e aggiornamento.
