// Password salvate e utilità condivise. Le password restano in questo dispositivo, nello spazio che Outlook
// riserva al componente, e non vengono inviate altrove. Di norma non sono cifrate; chi imposta una password
// principale le conserva cifrate (AES-GCM, chiave ricavata con PBKDF2), e gli viene chiesta per usarle.
const STORE_KEY = "pdfunlockr.passwords";
const ITERATIONS = 600_000;
export const MIN_MASTER_LENGTH = 8;

// La chiave resta solo in memoria: sparisce quando Outlook chiude questa pagina.
let unlocked = null; // { key, salt, iterations }

function readRaw() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeRaw(value) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const isEncrypted = (raw) => typeof raw?.data === "string" && typeof raw?.salt === "string";
const validList = (list) => (Array.isArray(list) ? list.filter((p) => typeof p?.value === "string") : []);

async function deriveKey(master, salt, iterations) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(master.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: fromBase64(salt), iterations }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function decrypt(raw, key) {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(raw.iv) }, key, fromBase64(raw.data));
  return validList(JSON.parse(new TextDecoder().decode(plain)));
}

/** true se le password sono protette da una password principale non ancora inserita. */
export function isLocked() {
  const raw = readRaw();
  // Con un "sale" diverso la password principale è stata cambiata altrove: la chiave in memoria non vale più.
  return isEncrypted(raw) && unlocked?.salt !== raw.salt;
}

/** Restituisce false se la password principale è sbagliata. */
export async function unlockStore(master) {
  const raw = readRaw();
  if (!isEncrypted(raw)) return true;
  try {
    const key = await deriveKey(master, raw.salt, raw.iterations);
    await decrypt(raw, key);
    unlocked = { key, salt: raw.salt, iterations: raw.iterations };
    return true;
  } catch {
    return false;
  }
}

/** Le password salvate; se servisse la password principale e manca, genera un errore. */
export async function loadPasswords() {
  const raw = readRaw();
  if (!isEncrypted(raw)) return validList(raw);
  if (isLocked()) throw new Error("serve la password principale");
  return decrypt(raw, unlocked.key);
}

/** Restituisce false se l'archivio locale non è disponibile. */
async function storePasswords(list) {
  if (!isEncrypted(readRaw())) return writeRaw(list);
  if (isLocked()) return false;
  return writeRaw(await encrypt(list, unlocked));
}

async function encrypt(list, { key, salt, iterations }) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(list)));
  return { v: 1, iterations, salt, iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

// Lettura e scrittura sono asincrone: le modifiche si mettono in fila, così una non annulla l'altra.
let queue = Promise.resolve();
function inOrder(run) {
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

/** Mette in cima la password che ha funzionato; la aggiunge se è nuova e si è chiesto di ricordarla. */
export function rememberSuccess(value, addIfNew) {
  return inOrder(async () => {
    const list = await loadPasswords();
    const index = list.findIndex((p) => p.value === value);
    if (index >= 0) list.unshift(...list.splice(index, 1));
    else if (addIfNew) list.unshift({ label: "", value });
    else return true;
    return storePasswords(list);
  });
}

export function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function fromBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// ---- Messaggi verso la finestra grande ----
// Il PDF le viene passato a pezzi: prima un messaggio "meta", poi i "chunk" di ogni documento.

const CHUNK = 256 * 1024;

/** docs: [{ name, data }] con data in base64; passwords: quelle da provare, in ordine. */
export function viewerMessages(docs, passwords) {
  const sizes = docs.map((d) => Math.max(1, Math.ceil(d.data.length / CHUNK)));
  const messages = [{ type: "meta", docs: docs.map((d, i) => ({ name: d.name, total: sizes[i] })), passwords }];
  docs.forEach((d, doc) => {
    for (let index = 0; index < sizes[doc]; index++)
      messages.push({ type: "chunk", doc, index, data: d.data.slice(index * CHUNK, (index + 1) * CHUNK) });
  });
  return messages.map((m) => JSON.stringify(m));
}

/** Gestisce ciò che la finestra grande comunica: la password che ha funzionato, da ricordare. */
export async function handleViewerMessage(text) {
  try {
    const message = JSON.parse(text);
    if (message.type === "used" && typeof message.value === "string") await rememberSuccess(message.value, message.save === true);
  } catch {
    // "ready" e simili non sono JSON: non c'è nulla da fare.
  }
}

// ---- Gestione delle password dalla finestra "Password salvate" ----
// La finestra non tocca l'archivio: chiede le modifiche a chi lo possiede (i comandi dei pulsanti),
// così l'elenco mostrato è sempre quello davvero usato per aprire i PDF. Le password non tornano mai indietro:
// alla finestra arrivano solo le etichette.

/**
 * Esegue un'operazione e restituisce lo stato aggiornato:
 * "list", "add", "remove", "label"; "unlock", "protect" (imposta o cambia la password principale),
 * "unprotect" (la toglie) e "reset" (elimina tutto, se è stata dimenticata).
 */
export function applyPasswordOp(op) {
  return inOrder(async () => {
    const state = (extra) => ({ type: "labels", labels: [], ok: true, isProtected: isEncrypted(readRaw()), locked: false, ...extra });
    if (op.type === "reset") {
      unlocked = null;
      const ok = writeRaw([]);
      return state({ ok });
    }
    if (op.type === "unlock" && !(await unlockStore(String(op.master ?? "")))) return state({ locked: true, wrong: true });
    if (isLocked()) return state({ locked: true });

    const list = await loadPasswords();
    let ok = true;
    if (op.type === "add" && typeof op.value === "string" && op.value) {
      const rest = list.filter((p) => p.value !== op.value);
      ok = await storePasswords([{ label: String(op.label ?? "").trim(), value: op.value }, ...rest]);
    } else if (op.type === "remove" && list[op.index]) {
      list.splice(op.index, 1);
      ok = await storePasswords(list);
    } else if (op.type === "label" && list[op.index]) {
      list[op.index].label = String(op.label ?? "").trim();
      ok = await storePasswords(list);
    } else if (op.type === "protect" && String(op.master ?? "").length >= MIN_MASTER_LENGTH) {
      const salt = toBase64(crypto.getRandomValues(new Uint8Array(16)));
      const next = { key: await deriveKey(op.master, salt, ITERATIONS), salt, iterations: ITERATIONS };
      ok = writeRaw(await encrypt(list, next));
      if (ok) unlocked = next;
    } else if (op.type === "unprotect") {
      ok = writeRaw(list);
      if (ok) unlocked = null;
    }
    return state({ ok, labels: (await loadPasswords()).map((p) => p.label ?? "") });
  });
}
