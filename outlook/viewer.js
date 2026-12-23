import { openPdf, unlockPdf, renderPages, describeError, fromBase64, Cancelled } from "./pdf.js?v=160";
import { downloadPdf } from "./unlock.js?v=160";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

let passwords = []; // quelle salvate, da provare in ordine
let docs = []; // { name, total, chunks, received, bytes, pdf, password }
let shown = -1;
let openRun = 0;
let sendToHost = () => {};
// Si parte a tutta larghezza, come nell'anteprima di Outlook: il testo è subito leggibile e si scorre in verticale.
let zoom = 1;

function setStatus(text, isError = false) {
  $("status").hidden = !text;
  $("status").textContent = text;
  $("status").className = isError ? "error" : "muted";
}

// ---- Richiesta della password ----

let resolvePrompt = null;

function askPassword(name, wasWrong) {
  $("promptText").textContent = wasWrong
    ? `Password non valida per «${name}». Riprova.`
    : `Nessuna password salvata apre «${name}». Inseriscila qui.`;
  $("promptPassword").value = "";
  $("prompt").hidden = false;
  $("promptPassword").focus();
  return new Promise((resolve) => (resolvePrompt = resolve));
}

function closePrompt(value) {
  $("prompt").hidden = true;
  resolvePrompt?.(value);
  resolvePrompt = null;
}

$("prompt").addEventListener("submit", (event) => {
  event.preventDefault();
  if ($("promptPassword").value) closePrompt($("promptPassword").value);
});

// ---- Apertura e disegno ----

function setButtons(enabled) {
  for (const id of ["zoomIn", "zoomOut", "saveCopy"]) $(id).disabled = !enabled;
}

async function show(index) {
  const run = ++openRun;
  if (resolvePrompt) closePrompt(null);
  shown = index;
  const entry = docs[index];
  $("title").textContent = entry.name;
  document.title = entry.name;
  $("pages").replaceChildren();
  setButtons(false);

  if (!entry.bytes) return setStatus("Caricamento…");

  try {
    if (!entry.pdf) {
      setStatus(`Apertura di «${entry.name}»…`);
      const candidates = [...passwords];
      let typed = null;
      const { doc, password } = await openPdf(entry.bytes, async (wasWrong) => {
        if (candidates.length > 0) return candidates.shift();
        typed = await askPassword(entry.name, wasWrong && typed !== null);
        return typed;
      });
      entry.pdf = doc;
      entry.password = password;
      if (password !== null) {
        // La prossima volta (e per gli altri allegati) questa viene provata per prima.
        passwords = [password, ...passwords.filter((p) => p !== password)];
        sendToHost(JSON.stringify({ type: "used", value: password, save: password === typed && $("promptSave").checked }));
      }
    }
    if (run !== openRun) return;
    setStatus("");
    setButtons(true);
    await renderPages(entry.pdf, $("pages"), zoom);
  } catch (error) {
    if (run !== openRun || error instanceof Cancelled) return;
    setStatus(describeError(error), true);
  }
}

$("docs").addEventListener("change", () => show(Number($("docs").value)));
$("zoomIn").addEventListener("click", () => rezoom(1.25));
$("zoomOut").addEventListener("click", () => rezoom(0.8));
function rezoom(factor) {
  const entry = docs[shown];
  if (!entry?.pdf) return;
  zoom = Math.min(4, Math.max(0.3, zoom * factor));
  renderPages(entry.pdf, $("pages"), zoom);
}

// ---- Copia senza password ----

$("saveCopy").addEventListener("click", async () => {
  const entry = docs[shown];
  if (!entry?.pdf) return;
  $("saveCopy").disabled = true;
  setStatus("Preparazione della copia…");
  try {
    const unlocked = await unlockPdf(entry.bytes, entry.password);
    downloadPdf(unlocked, entry.name);
    setStatus("Copia senza password inviata ai download.");
  } catch (error) {
    setStatus(`Impossibile preparare la copia: ${error.message}`, true);
  } finally {
    $("saveCopy").disabled = false;
  }
});

// ---- Messaggi da chi ha aperto la finestra ----

function onMessage(text) {
  let message;
  try {
    message = JSON.parse(text);
  } catch {
    return;
  }
  if (message.type === "meta") {
    passwords = Array.isArray(message.passwords) ? message.passwords : [];
    docs = message.docs.map((d) => ({ name: d.name, total: d.total, chunks: new Array(d.total), received: 0 }));
    $("docs").replaceChildren(...docs.map((d, i) => new Option(d.name, String(i))));
    $("docs").hidden = docs.length < 2;
    $("title").hidden = docs.length > 1;
    show(0);
  } else if (message.type === "chunk" && docs[message.doc]) {
    const entry = docs[message.doc];
    if (entry.chunks[message.index] === undefined) entry.received++;
    entry.chunks[message.index] = message.data;
    if (entry.received === entry.total && !entry.bytes) {
      entry.bytes = fromBase64(entry.chunks.join(""));
      entry.chunks = null;
      if (message.doc === shown) show(shown);
    }
  }
}

Office.onReady((info) => {
  if (info.host === Office.HostType.Outlook) {
    sendToHost = (text) => Office.context.ui.messageParent(text);
    Office.context.ui.addHandlerAsync(Office.EventType.DialogParentMessageReceived, (arg) => onMessage(arg.message));
    sendToHost("ready");
  } else if (window.opener) {
    // Modalità di prova fuori da Outlook: stessi messaggi, scambiati tra finestre dello stesso sito.
    sendToHost = (text) => window.opener.postMessage(text, location.origin);
    window.addEventListener("message", (event) => {
      if (event.origin === location.origin && typeof event.data === "string") onMessage(event.data);
    });
    sendToHost("ready");
  } else if (!params.has("test")) {
    setStatus("Questa pagina si apre dal pulsante di PDF Unlockr dentro Outlook.");
  }
});

// Solo per le prove automatiche fuori da Outlook: ?test=a.pdf,b.pdf&pw=x apre PDF serviti dallo stesso sito.
if (params.has("test")) {
  const names = params.get("test").split(",");
  const { toBase64, viewerMessages } = await import("./store.js?v=160");
  const loaded = await Promise.all(
    names.map(async (name) => ({ name, data: toBase64(new Uint8Array(await (await fetch(name)).arrayBuffer())) })),
  );
  window.testSent = [];
  sendToHost = (text) => window.testSent.push(text);
  for (const message of viewerMessages(loaded, params.getAll("pw"))) onMessage(message);
}
