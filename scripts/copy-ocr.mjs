// Kopiert die Dateien der Texterkennung nach public/ocr, damit die App sie selbst ausliefert
// (kein fremder Server, funktioniert nach dem ersten Laden offline). Läuft vor dev und build.
import { copyFileSync, mkdirSync } from 'node:fs';

const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'public/ocr/core/tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'public/ocr/core/tesseract-core-lstm.wasm.js'],
  ['node_modules/@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz', 'public/ocr/lang/deu.traineddata.gz'],
];

for (const [from, to] of files) {
  mkdirSync(to.slice(0, to.lastIndexOf('/')), { recursive: true });
  copyFileSync(from, to);
}
console.log(`OCR-Dateien kopiert (${files.length})`);
