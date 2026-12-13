import { scaleToFit, applyDocumentMode } from '../../src/logic/image';

test('scaleToFit verkleinert die lange Kante, vergrößert nie', () => {
  expect(scaleToFit(4032, 3024, 2000)).toEqual({ width: 2000, height: 1500 });
  expect(scaleToFit(3024, 4032, 2000)).toEqual({ width: 1500, height: 2000 });
  expect(scaleToFit(800, 600, 2000)).toEqual({ width: 800, height: 600 });
});

function px(...lums: number[]): Uint8ClampedArray {
  const a = new Uint8ClampedArray(lums.length * 4);
  lums.forEach((l, i) => a.set([l, l, l, 255], i * 4));
  return a;
}

test('Dokumentmodus: Graustufen und Kontrast auf volle Spanne gestreckt', () => {
  // grauer Zettel (Papier 180, Schrift 90) wird zu fast Weiß und fast Schwarz
  const lums = [...Array(50).fill(180), ...Array(50).fill(90)];
  const out = applyDocumentMode(px(...lums));
  expect(out[0]).toBe(255);
  expect(out[50 * 4]).toBe(0);
  expect(out[3]).toBe(255);
});

test('Dokumentmodus macht Farbe zu Grau', () => {
  const a = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 0, 255]);
  const out = applyDocumentMode(a);
  expect(out[0]).toBe(out[1]);
  expect(out[1]).toBe(out[2]);
});

test('Dokumentmodus: echter Kassenzettel mit wenig Schrift wird weiß mit schwarzer Schrift', () => {
  // 97 % graues Papier (170), 3 % Schrift (60)
  const lums = [...Array(97).fill(170), ...Array(3).fill(60)];
  const out = applyDocumentMode(px(...lums));
  expect(out[0]).toBe(255);
  expect(out[97 * 4]).toBe(0);
});

test('Dokumentmodus: leere Seite wird weiß, nichts geht kaputt', () => {
  const out = applyDocumentMode(px(120, 120, 120));
  expect(out[0]).toBe(255);
  expect(Number.isNaN(out[0])).toBe(false);
});
