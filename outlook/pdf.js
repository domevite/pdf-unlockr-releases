// Apertura e disegno dei PDF, condivisi tra il pannello e la finestra grande.
// Tutto avviene nel dispositivo: il PDF e le password non vengono inviati a nessun server.
// Le librerie sono copie fissate dentro lib/ (versioni e impronte in lib/README.md), non scaricate da altri siti.
import * as pdfjs from "./lib/pdfjs/pdf.min.mjs";

export { toBase64, fromBase64 } from "./store.js?v=160";
export { unlockPdf } from "./unlock.js?v=160";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("./lib/pdfjs/pdf.worker.min.mjs", import.meta.url).href;

export class Cancelled extends Error {}

/**
 * Apre un PDF. Se serve una password chiama nextPassword(wasWrong): deve restituire
 * la prossima password da provare, oppure null per rinunciare.
 * Restituisce { doc, password } dove password è quella che ha funzionato (null se non serviva).
 */
export async function openPdf(bytes, nextPassword) {
  // pdf.js cede i dati al proprio worker: gli si passa una copia, l'originale serve ancora.
  const task = pdfjs.getDocument({ data: bytes.slice() });
  let lastTried = null;
  let cancelled = false;

  task.onPassword = (supply, reason) => {
    const wasWrong = reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD;
    Promise.resolve(nextPassword(wasWrong)).then((password) => {
      if (password === null || password === undefined) {
        cancelled = true;
        task.destroy();
      } else {
        lastTried = password;
        supply(password);
      }
    });
  };

  try {
    const doc = await task.promise;
    return { doc, password: lastTried };
  } catch (error) {
    if (cancelled) throw new Cancelled();
    throw error;
  }
}

/** Larghezza massima, in pixel dello schermo, di una pagina a zoom 1. */
const MAX_PAGE_WIDTH = 1100;
/** Tetto ai pixel di una pagina disegnata (circa 100 MB): oltre, con zoom molto alti, si riduce la nitidezza. */
const MAX_PAGE_PIXELS = 25_000_000;

let stopPrevious = () => {};

/**
 * Prepara tutte le pagine in container: a zoom 1 occupano la larghezza disponibile (fino a un tetto).
 * Si disegnano solo quelle visibili e le vicine; allontanandosi vengono liberate, così anche
 * un documento di centinaia di pagine occupa poca memoria.
 */
export async function renderPages(doc, container, zoom = 1) {
  stopPrevious();
  let stopped = false;
  stopPrevious = () => (stopped = true);

  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  if (stopped) return;

  // Larghezza utile: quella del contenitore meno i suoi margini interni e il bordo della pagina.
  const style = getComputedStyle(container);
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const available = Math.min(MAX_PAGE_WIDTH, Math.max(200, container.clientWidth - padding - 2));
  // Almeno il doppio dei pixel dello schermo: il testo piccolo delle buste paga resta leggibile.
  const sharpness = Math.max(2, window.devicePixelRatio || 1);
  const position = container.scrollHeight > 0 ? container.scrollTop / container.scrollHeight : 0;

  const setSize = (box, base) => {
    box.style.width = `${Math.floor(available * zoom)}px`;
    box.style.height = `${Math.floor((base.height / base.width) * available * zoom)}px`;
  };

  const draw = async (box) => {
    const page = await doc.getPage(Number(box.dataset.page));
    if (stopped || !box.wanted || box.firstChild) return;
    const base = page.getViewport({ scale: 1 });
    const cssScale = (available / base.width) * zoom;
    const ratio = Math.min(sharpness, Math.sqrt(MAX_PAGE_PIXELS / (base.width * base.height)) / cssScale);
    const viewport = page.getViewport({ scale: cssScale * ratio });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    setSize(box, base);
    box.replaceChildren(canvas);
    try {
      await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      page.cleanup();
    } catch {
      // Se nel frattempo la pagina è uscita dalla vista il disegno si interrompe: non è un errore.
      if (box.firstChild === canvas) box.textContent = "Impossibile mostrare questa pagina.";
    }
  };

  // Una pagina alla volta, nell'ordine in cui diventano visibili.
  let drawing = Promise.resolve();
  const observer = new IntersectionObserver(
    (entries) => {
      if (stopped) return observer.disconnect();
      for (const { target: box, isIntersecting } of entries) {
        box.wanted = isIntersecting;
        if (isIntersecting) {
          drawing = drawing.then(() => draw(box)).catch(() => {});
        } else if (box.firstChild) {
          // Azzerare le dimensioni libera subito la memoria, senza aspettare il browser.
          for (const canvas of box.querySelectorAll("canvas")) canvas.width = canvas.height = 0;
          box.replaceChildren();
        }
      }
    },
    { root: container, rootMargin: "100% 0px" },
  );
  stopPrevious = () => {
    stopped = true;
    observer.disconnect();
  };

  const boxes = Array.from({ length: doc.numPages }, (_, index) => {
    const box = document.createElement("div");
    box.className = "page";
    box.dataset.page = String(index + 1);
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", `Pagina ${index + 1} di ${doc.numPages}`);
    setSize(box, first); // misura provvisoria: quella vera si applica disegnando la pagina
    return box;
  });
  container.replaceChildren(...boxes);
  container.scrollTop = position * container.scrollHeight; // cambiando lo zoom si resta allo stesso punto
  for (const box of boxes) observer.observe(box);
}

/** Messaggio in italiano per gli errori di apertura. */
export function describeError(error) {
  const name = error?.name ?? "";
  if (name === "InvalidPDFException") return "Il file non è un PDF valido o è danneggiato.";
  if (name === "MissingPDFException") return "Il file è vuoto o non è stato possibile leggerlo.";
  return `Impossibile aprire il PDF: ${error?.message ?? error}`;
}
