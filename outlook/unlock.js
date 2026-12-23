// Copia senza password: qpdf, lo stesso motore dell'app Windows, compilato per il browser.
// Tutto avviene nel dispositivo: il PDF e le password non vengono inviati a nessun server.
let qpdfScript = null;

/** Il motore non si è caricato (di solito manca la rete): non dipende né dal PDF né dalla password. */
function engineError() {
  return Object.assign(new Error("impossibile caricare il motore di sblocco. Controlla la connessione e riprova."), { engine: true });
}

function loadQpdfScript() {
  qpdfScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("./lib/qpdf/qpdf.js", import.meta.url).href;
    script.onload = () => resolve(globalThis.Module);
    script.onerror = () => {
      qpdfScript = null;
      reject(engineError());
    };
    document.head.append(script);
  });
  return qpdfScript;
}

/** Esegue qpdf su un PDF e restituisce codice d'uscita e file prodotti. Questa versione non riporta i messaggi. */
async function runQpdf(bytes, args) {
  const create = await loadQpdfScript();
  // Un'istanza nuova a ogni uso: il programma qpdf va eseguito una sola volta per istanza.
  let qpdf;
  try {
    qpdf = await create({
      locateFile: () => new URL("./lib/qpdf/qpdf.wasm", import.meta.url).href,
      noInitialRun: true,
      print: () => {},
      printErr: () => {},
    });
  } catch {
    throw engineError();
  }
  qpdf.FS.writeFile("/in.pdf", bytes);
  try {
    return { code: qpdf.callMain(args), files: qpdf.FS };
  } catch (error) {
    if (typeof error?.status !== "number") throw error;
    return { code: error.status, files: qpdf.FS }; // il programma è uscito con un codice
  }
}

/**
 * Restituisce i byte di una copia del PDF senza password né restrizioni, con testo e struttura intatti.
 * password è quella che apre il documento (null se non ne serve). L'errore ha wrongPassword = true
 * se la password è sbagliata o manca.
 */
export async function unlockPdf(bytes, password) {
  const credentials = password === null || password === undefined ? [] : [`--password=${password}`];
  const { code, files } = await runQpdf(bytes, [...credentials, "--decrypt", "--stream-data=preserve", "/in.pdf", "/out.pdf"]);
  // 0 = riuscito, 3 = riuscito con avvisi (come nell'app Windows).
  if (code === 0 || code === 3) return files.readFile("/out.pdf");

  // Questa versione di qpdf dà lo stesso codice per ogni errore. Un PDF protetto si riconosce dalla voce
  // /Encrypt, che non è mai cifrata né compressa: senza, il problema non può essere la password.
  const wrongPassword = new TextDecoder("latin1").decode(bytes).includes("/Encrypt");
  throw Object.assign(new Error(wrongPassword ? "password non valida" : "il PDF è danneggiato o usa una protezione non supportata"), { wrongPassword });
}

/**
 * Prova a sbloccare senza password e poi con ognuna di quelle indicate, in ordine.
 * Restituisce { bytes, password } (password null se non serviva), oppure null se nessuna va bene.
 * Ogni altro problema (motore non caricato, PDF danneggiato) resta un errore: chiedere una password non servirebbe.
 */
export async function unlockWithAny(bytes, passwords) {
  for (const password of [null, ...passwords]) {
    try {
      return { bytes: await unlockPdf(bytes, password), password };
    } catch (error) {
      if (!error.wrongPassword) throw error;
    }
  }
  return null;
}

/** Fa partire il download di un PDF con il nome indicato. */
export function downloadPdf(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
