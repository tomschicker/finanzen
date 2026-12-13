/** Bilder für die Ablage vorbereiten: verkleinern, optional „Dokumentmodus“, Vorschaubild. Läuft komplett auf dem Gerät. */

export const MAX_EDGE = 2000;
const THUMB_EDGE = 240;

export function scaleToFit(width: number, height: number, max: number): { width: number; height: number } {
  const f = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * f), height: Math.round(height * f) };
}

/**
 * Graustufen + Kontrast für Belege: Das Papier (90. Perzentil) wird weiß, die dunkelste Schrift (1. Perzentil) schwarz.
 * Schrift macht auf einem Kassenzettel oft nur wenige Prozent der Pixel aus, deshalb diese Grenzen.
 * Ändert `px` direkt und gibt es zurück.
 */
export function applyDocumentMode(px: Uint8ClampedArray): Uint8ClampedArray {
  const n = px.length / 4;
  const lum = new Uint8ClampedArray(n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const l = Math.round(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);
    lum[i] = l;
    hist[l]++;
  }
  const pct = (p: number) => {
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc > n * p) return v;
    }
    return 255;
  };
  const hi = Math.max(1, pct(0.9));
  let lo = pct(0.01);
  // Kaum Kontrast (leere Seite): nur aufhellen, damit das Papier weiß wird.
  if (hi - lo < 10) lo = Math.max(0, hi - 128);
  for (let i = 0; i < n; i++) {
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = ((lum[i] - lo) * 255) / (hi - lo);
  }
  return px;
}

async function decode(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* Fallback unten */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function draw(src: CanvasImageSource & { width: number; height: number }, max: number, documentMode: boolean): HTMLCanvasElement {
  const { width, height } = scaleToFit(src.width, src.height, max);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(src, 0, 0, width, height);
  if (documentMode) {
    const img = ctx.getImageData(0, 0, width, height);
    applyDocumentMode(img.data);
    ctx.putImageData(img, 0, 0);
  }
  return canvas;
}

const toBlob = (c: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht gespeichert werden'))), 'image/jpeg', quality));

export interface PreparedFile {
  data: ArrayBuffer;
  mime: string;
  thumb: string | null;
}

/** PDFs bleiben unverändert; Bilder werden verkleinert (max. 2000 px), als JPEG gespeichert und bekommen ein Vorschaubild. */
export async function prepareFile(file: File, opts: { documentMode: boolean }): Promise<PreparedFile> {
  if (file.type === 'application/pdf') return { data: await file.arrayBuffer(), mime: 'application/pdf', thumb: null };
  const src = await decode(file);
  const full = draw(src, MAX_EDGE, opts.documentMode);
  const thumb = draw(src, THUMB_EDGE, opts.documentMode).toDataURL('image/jpeg', 0.7);
  if ('close' in src && typeof src.close === 'function') src.close();
  return { data: await (await toBlob(full, 0.82)).arrayBuffer(), mime: 'image/jpeg', thumb };
}
