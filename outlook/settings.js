// Finestra "Password salvate": mostra le password salvate (solo i nomi) e permette di
// rinominarle, eliminarle o aggiungerne. Ogni modifica viene chiesta a chi possiede l'archivio.
const $ = (id) => document.getElementById(id);

let send = () => {};
const MIN_MASTER_LENGTH = 8; // lo stesso limite di store.js

function showLabels(message) {
  const labels = message.labels ?? [];
  const wasLocked = !$("unlockForm").hidden;
  $("unlockForm").hidden = !message.locked;
  $("addForm").hidden = $("protectForm").hidden = message.locked;
  if (message.locked) {
    $("status").hidden = !message.wrong;
    $("status").textContent = "Password principale errata, riprova.";
    $("status").className = "error";
    $("empty").hidden = $("count").hidden = true;
    $("list").replaceChildren();
    $("unlockPassword").value = "";
    if (!wasLocked || message.wrong) $("unlockPassword").focus();
    return;
  }
  $("protectTitle").textContent = message.isProtected ? "Protezione attiva" : "Proteggi con una password principale (facoltativo)";
  $("protectText").textContent = message.isProtected
    ? "Le password salvate sono cifrate. Qui puoi cambiare la password principale o tornare a non usarla."
    : "Ora le password salvate non sono cifrate. Con una password principale lo diventano, ma Outlook te la chiederà prima di usarle, anche ogni volta che lo riapri. Se la dimentichi, vanno inserite di nuovo.";
  $("protectSubmit").textContent = message.isProtected ? "Cambia" : "Proteggi";
  $("unprotect").hidden = !message.isProtected;
  $("status").hidden = message.ok !== false;
  if (message.ok === false) {
    $("status").textContent = "Impossibile salvare: l'archivio locale di Outlook non è disponibile.";
    $("status").className = "error";
  }
  $("empty").hidden = labels.length > 0;
  $("count").hidden = labels.length === 0;
  $("count").textContent = labels.length === 1 ? "1 password salvata" : `${labels.length} password salvate`;
  $("list").replaceChildren(...labels.map(row));
}

/** Una password salvata: icona, nome (o "senza nome"), pulsanti per rinominarla ed eliminarla. */
function row(label, index) {
  const item = document.createElement("li");

  const icon = document.createElement("span");
  icon.className = "key";
  icon.textContent = "🔑";
  icon.setAttribute("aria-hidden", "true");

  const name = document.createElement("span");
  name.className = label ? "name" : "name unnamed";
  name.textContent = label || "Password senza nome";

  const rename = document.createElement("button");
  rename.type = "button";
  rename.textContent = label ? "Rinomina" : "Dai un nome";
  rename.addEventListener("click", () => {
    const input = document.createElement("input");
    input.type = "text";
    input.value = label;
    input.placeholder = "Nome, ad esempio «Buste paga»";
    input.setAttribute("aria-label", "Nome della password");
    const save = document.createElement("button");
    save.type = "button";
    save.className = "primary";
    save.textContent = "Salva";
    const commit = () => send({ type: "label", index, label: input.value });
    save.addEventListener("click", commit);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") commit();
      if (event.key === "Escape") send({ type: "list" });
    });
    item.replaceChildren(icon, input, save);
    input.focus();
  });

  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "Elimina";
  remove.addEventListener("click", () => send({ type: "remove", index }));

  item.append(icon, name, rename, remove);
  return item;
}

$("addForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const value = $("addPassword").value;
  if (!value) return $("addPassword").focus();
  send({ type: "add", label: $("addLabel").value, value });
  $("addPassword").value = "";
  $("addLabel").value = "";
});

$("unlockForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if ($("unlockPassword").value) send({ type: "unlock", master: $("unlockPassword").value });
});

// Due clic, perché le password salvate vanno perse.
$("forgot").addEventListener("click", () => {
  if ($("forgot").dataset.sure) return send({ type: "reset" });
  $("forgot").dataset.sure = "1";
  $("forgot").textContent = "Elimina tutte le password salvate";
});

$("protectForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const master = $("protectNew").value;
  const problem =
    master.length < MIN_MASTER_LENGTH ? `Servono almeno ${MIN_MASTER_LENGTH} caratteri.` : master !== $("protectAgain").value ? "Le due password non coincidono." : "";
  $("protectError").hidden = !problem;
  $("protectError").textContent = problem;
  if (problem) return;
  send({ type: "protect", master });
  $("protectNew").value = $("protectAgain").value = "";
});
$("unprotect").addEventListener("click", () => send({ type: "unprotect" }));

function onMessage(text) {
  try {
    const message = JSON.parse(text);
    if (message.type === "labels") showLabels(message);
  } catch {
    // messaggio non riconosciuto
  }
}

Office.onReady(async (info) => {
  if (info.host === Office.HostType.Outlook) {
    send = (op) => Office.context.ui.messageParent(JSON.stringify(op));
    Office.context.ui.addHandlerAsync(Office.EventType.DialogParentMessageReceived, (arg) => onMessage(arg.message));
  } else {
    // Fuori da Outlook (prove): le operazioni agiscono direttamente sull'archivio di questa pagina.
    const { applyPasswordOp } = await import("./store.js?v=160");
    send = async (op) => showLabels(await applyPasswordOp(op));
  }
  send({ type: "list" });
});
