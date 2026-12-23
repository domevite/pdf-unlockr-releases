// Comandi dei pulsanti nell'email:
//  - "Scarica sbloccato": toglie la password con quelle salvate e scarica subito la copia;
//  - "Anteprima": mostra il PDF in una finestra grande dentro Outlook;
//  - "Password salvate": finestra per vedere, rinominare, eliminare e aggiungere le password salvate.
// Le password stanno nell'archivio di questa pagina: è l'unico posto da cui vengono lette e scritte.
import { loadPasswords, isLocked, rememberSuccess, fromBase64, viewerMessages, handleViewerMessage, applyPasswordOp } from "./store.js?v=160";
import { unlockWithAny, downloadPdf } from "./unlock.js?v=160";

function notify(message) {
  Office.context.mailbox.item?.notificationMessages.replaceAsync("pdfunlockr", {
    type: Office.MailboxEnums.ItemNotificationMessageType.InformationalMessage,
    message: message.slice(0, 150),
    icon: "Icon.16",
    persistent: false,
  });
}

function readAttachment(attachment) {
  return new Promise((resolve, reject) => {
    Office.context.mailbox.item.getAttachmentContentAsync(attachment.id, (result) => {
      if (result.status !== Office.AsyncResultStatus.Succeeded) return reject(new Error(result.error.message));
      if (result.value.format !== Office.MailboxEnums.AttachmentContentFormat.Base64)
        return reject(new Error("l'allegato non è un file scaricabile"));
      resolve({ name: attachment.name, data: result.value.content });
    });
  });
}

/** Gli allegati PDF dell'email aperta, già letti; null (con avviso) se non ce ne sono. */
async function readPdfAttachments() {
  const item = Office.context.mailbox.item;
  const attachments = (item?.attachments ?? []).filter((a) => !a.isInline && /\.pdf$/i.test(a.name));
  if (attachments.length === 0) {
    notify("PDF Unlockr: questa email non ha allegati PDF.");
    return null;
  }
  return Promise.all(attachments.map(readAttachment));
}

/** Indirizzo di una pagina del componente, con l'ora: così Outlook non riusa una copia vecchia. */
function freshUrl(page) {
  return new URL(`${page}?t=${Date.now()}`, location.href).href;
}

function tryDialog(url, inFrame, size) {
  return new Promise((resolve, reject) => {
    Office.context.ui.displayDialogAsync(url, { ...size, displayInIframe: inFrame }, (result) =>
      result.status === Office.AsyncResultStatus.Succeeded ? resolve(result.value) : reject(result.error),
    );
  });
}

const DIALOG_ALREADY_OPEN = 12007;

/** Apre una finestra dentro quella di Outlook; se non è consentito, in una separata. */
async function showDialog(url, size) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await tryDialog(url, true, size).catch((error) => {
        if (error?.code === DIALOG_ALREADY_OPEN) throw error;
        return tryDialog(url, false, size);
      });
    } catch (error) {
      // La finestra della password principale può metterci un attimo a chiudersi.
      if (error?.code !== DIALOG_ALREADY_OPEN || attempt === 10) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}

const SMALL = { height: 70, width: 36 };

/** Apre "Password salvate" ed esegue ciò che chiede; onState riceve ogni stato e la finestra. */
async function openPasswordsDialog(page, onState, onClosed) {
  const dialog = await showDialog(freshUrl(page), SMALL);
  dialog.addEventHandler(Office.EventType.DialogMessageReceived, async (arg) => {
    try {
      const state = await applyPasswordOp(JSON.parse(arg.message));
      if (!onState(state, dialog)) dialog.messageChild(JSON.stringify(state));
    } catch {
      // messaggio non riconosciuto
    }
  });
  dialog.addEventHandler(Office.EventType.DialogEventReceived, onClosed);
}

/** Se le password sono protette chiede la password principale. false = l'utente ha chiuso la finestra. */
function ensureUnlocked() {
  if (!isLocked()) return Promise.resolve(true);
  return new Promise((resolve, reject) => {
    openPasswordsDialog(
      "settings.html",
      (state, dialog) => {
        if (state.locked) return false;
        dialog.close();
        resolve(true);
        return true;
      },
      () => resolve(false),
    ).catch(reject);
  });
}

/** Apre la finestra grande con i documenti indicati; done viene chiamata quando si chiude. */
async function openViewer(docs, done) {
  const passwords = (await loadPasswords()).map((p) => p.value);
  const dialog = await showDialog(freshUrl("viewer.html"), { height: 92, width: 80 });
  dialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
    if (arg.message === "ready") for (const message of viewerMessages(docs, passwords)) dialog.messageChild(message);
    else void handleViewerMessage(arg.message);
  });
  dialog.addEventHandler(Office.EventType.DialogEventReceived, done);
}

/** Esegue un comando garantendo che Outlook riceva sempre la conclusione, anche in caso di errore. */
function command(run) {
  return async (event) => {
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      event.completed();
    };
    try {
      await run(done);
    } catch (error) {
      notify(`PDF Unlockr: ${error?.message ?? error}`);
      done();
    }
  };
}

const previewProtectedPdf = command(async (done) => {
  const docs = await readPdfAttachments();
  if (!docs || !(await ensureUnlocked())) return done();
  await openViewer(docs, done);
});

const downloadUnlockedPdf = command(async (done) => {
  const docs = await readPdfAttachments();
  if (!docs || !(await ensureUnlocked())) return done();

  const passwords = (await loadPasswords()).map((p) => p.value);
  const locked = [];
  const unreadable = [];
  let downloaded = 0;
  for (const doc of docs) {
    let result;
    try {
      result = await unlockWithAny(fromBase64(doc.data), passwords);
    } catch (error) {
      if (error.engine) throw error; // vale per tutti gli allegati
      unreadable.push(doc.name);
      continue;
    }
    if (!result) {
      locked.push(doc);
      continue;
    }
    if (result.password !== null) await rememberSuccess(result.password, false);
    downloadPdf(result.bytes, doc.name);
    downloaded++;
  }

  if (locked.length === 0) {
    notify(
      unreadable.length > 0
        ? `PDF Unlockr: PDF scaricati: ${downloaded}. Danneggiati o con protezione non supportata: ${unreadable.join(", ")}`
        : downloaded === 1
        ? `PDF Unlockr: «${docs[0].name}» scaricato senza password. Aprilo dall'avviso di download.`
        : `PDF Unlockr: ${downloaded} PDF scaricati senza password.`,
    );
    return done();
  }

  // Nessuna password salvata apre questi PDF: si chiede nella finestra grande, dove si può anche salvarla.
  notify("PDF Unlockr: serve la password. Inseriscila nella finestra, poi usa «Salva copia».");
  await openViewer(locked, done);
});

const managePasswords = command((done) => openPasswordsDialog("settings.html", () => false, done));

Office.onReady(() => {
  Office.actions.associate("managePasswords", managePasswords);
  Office.actions.associate("downloadUnlockedPdf", downloadUnlockedPdf);
  Office.actions.associate("previewProtectedPdf", previewProtectedPdf);
  // Nome usato dal manifest precedente: chi non ha ancora reinstallato ottiene l'anteprima.
  Office.actions.associate("openProtectedPdf", previewProtectedPdf);
});
