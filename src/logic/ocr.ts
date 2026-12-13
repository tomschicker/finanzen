/**
 * Texterkennung für Kassenzettel, komplett auf dem Gerät (Tesseract.js).
 * Kern, Worker und deutsches Modell liefert die App selbst aus (public/ocr), es geht nichts an fremde Server.
 * Wird erst beim ersten Beleg geladen (~5 MB) und danach im Browser zwischengespeichert.
 */
import type { Worker } from 'tesseract.js';

let workerPromise: Promise<Worker> | null = null;
let progressListener: ((p: number) => void) | undefined;

const asset = (p: string) => new URL(`${import.meta.env.BASE_URL}ocr/${p}`, window.location.href).href;

async function getWorker(): Promise<Worker> {
  workerPromise ??= (async () => {
    const { createWorker } = await import('tesseract.js');
    return createWorker('deu', 1, {
      workerPath: asset('worker.min.js'),
      corePath: asset('core'),
      langPath: asset('lang'),
      gzip: true,
      logger: (m: { status: string; progress: number }) => {
        if (m.status === 'recognizing text') progressListener?.(m.progress);
      },
    });
  })().catch((e) => {
    workerPromise = null; // beim nächsten Versuch neu laden
    throw e;
  });
  return workerPromise;
}

/** Erkennt den Text auf einem Bild. Wirft, wenn die Erkennung nicht geladen werden kann. */
export async function recognizeText(image: Blob, onProgress?: (p: number) => void): Promise<string> {
  const worker = await getWorker();
  progressListener = onProgress;
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    progressListener = undefined;
  }
}
