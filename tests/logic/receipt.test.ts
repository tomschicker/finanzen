import { parseReceipt } from '../../src/logic/receipt';

const today = '2026-12-13';

test('Supermarkt-Bon mit SUMME, Bar und Rückgeld', () => {
  const text = `REWE Markt GmbH
Musterstraße 12
12345 Musterstadt
BIO BANANEN          1,99 B
VOLLMILCH 3,5%       1,19 B
BROT                 2,49 B
--------------------------
SUMME           EUR  5,67
Geg. BAR        EUR 10,00
Rückgeld BAR    EUR  4,33
Steuer %   Netto   Steuer  Brutto
B= 7,0%    5,30    0,37    5,67
12.12.2026  18:42  Bon-Nr.:1234`;
  expect(parseReceipt(text, today)).toEqual({ amount: 567, date: '2026-12-12', merchant: 'REWE Markt GmbH' });
});

test('„zu zahlen“ hat Vorrang vor Zwischensumme', () => {
  const text = `Baumarkt Huber
Zwischensumme 31,98
Rabatt -2,00
Zu zahlen 29,98 EUR
Kartenzahlung 29,98
Datum: 03.11.26`;
  expect(parseReceipt(text, today)).toMatchObject({ amount: 2998, date: '2026-11-03', merchant: 'Baumarkt Huber' });
});

test('OCR-Fehler: O statt 0, Leerzeichen und Punkt statt Komma', () => {
  expect(parseReceipt('Cafe Sonne\nGESAMT 1O, 5O', today).amount).toBe(1050);
  expect(parseReceipt('Kiosk\nTOTAL EUR 7.20', today).amount).toBe(720);
});

test('ohne Schlüsselwort: größter Betrag außer Bar/Rückgeld/MwSt', () => {
  const text = `Bäckerei Krume
Brezel 0,90
Kaffee 2,80
3,70
Bar 5,00
Rückgeld 1,30
MwSt 19% 0,59`;
  expect(parseReceipt(text, today).amount).toBe(370);
});

test('nichts erkennbar', () => {
  expect(parseReceipt('~~ ### ~~\n\n', today)).toEqual({ amount: null, date: null, merchant: null });
});

test('Datum in der Zukunft oder ungültig wird ignoriert', () => {
  expect(parseReceipt('Laden\nSumme 1,00\n31.02.2026', today).date).toBeNull();
  expect(parseReceipt('Laden\nSumme 1,00\n01.01.2027', today).date).toBeNull();
  expect(parseReceipt('Laden\nSumme 1,00\n05/12/2026', today).date).toBe('2026-12-05');
});

test('Händlername: erste sinnvolle Zeile, ohne Adresse und Zahlenzeilen', () => {
  expect(parseReceipt('***\n12345\nDM-Drogerie Markt\nTel. 0800 123\nSumme 4,95', today).merchant).toBe('DM-Drogerie Markt');
});
