import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReceiptText, parsePageSelection, selectReceiptTotal } from './src/lib/receiptParser.ts';
import { receiptPaperBounds } from './src/lib/receiptImage.ts';

test('prefer printed business above its address and join wrapped suite and ZIP across checkout columns', () => {
  const scan = parseReceiptText('LOGO\nSip. Sit. Stay.\n3944 Peck Rd\nRECEIPT\nComika Boba House\n3944 Peck Rd Ste November 25, 2026\n6 5:08 PM\nEl Monte, CA Wynn\n91732-2200\nTotal $7.22');
  assert.equal(scan.merchants[0], 'Comika Boba House');
  assert.equal(scan.addresses[0], '3944 Peck Rd Ste 6, El Monte, CA 91732-2200');
  assert.equal(selectReceiptTotal(scan), 7.22);
});

test('wrinkled retail receipt: total closing-parenthesis and truncated street suffix', () => {
  const r = parseReceiptText("MARSHALL'S OF WEST COVINA\n2735 EASTLAND CENTER DRIV\nWEST COVINA, CA 9VI9)\nSubtotal $67.95\nCA 9.500% Sales Tax $6.46\nTota) $74.41");
  assert.equal(selectReceiptTotal(r), 74.41);
  assert.equal(r.merchants[0], "MARSHALL'S OF WEST COVINA");
  assert.deepEqual(r.addresses, ['2735 EASTLAND CENTER DRIVE, WEST COVINA, CA']);
});

test('paper detection preserves full frame when uncertain and isolates a bright paper column', () => {
  const w = 200, h = 300, data = new Uint8ClampedArray(w * h * 4).fill(255);
  assert.equal(receiptPaperBounds(data, w, h), undefined);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < 50 || x >= 150) for (let c = 0; c < 3; c++) data[(y * w + x) * 4 + c] = 70;
  }
  assert.deepEqual(receiptPaperBounds(data, w, h), { x: 50, width: 100 });
});

test('browser OCR punctuation and contradictory ZIP do not discard the street', () => {
  const r = parseReceiptText(': EPIC STEAKHOUSE <\nB 369 THE EMBARCADERO\n< SAN FRANCISCO. CA 24108\n: RECEIPT');
  assert.deepEqual(r.addresses, ['369 THE EMBARCADERO, SAN FRANCISCO, CA']);
});

test('suffixless street is accepted only with city/state/ZIP context', () => {
  const r = parseReceiptText('EPIC STEAKHOUSE\nh 369 THE EMBARCADERO\nOo SAN FRANCISCO, CA 94105\nRECEIPT');
  assert.deepEqual(r.addresses, ['369 THE EMBARCADERO, SAN FRANCISCO, CA 94105']);
  assert.equal(r.merchants[0], 'EPIC STEAKHOUSE');
  assert.deepEqual(parseReceiptText('EPIC STEAKHOUSE\n2 FILET MIGNON\n1 RIB EYE').addresses, []);
});

test('conflicting total OCR is checked against printed subtotal tax and tip', () => {
  const r = parseReceiptText('SUBTOTAL $185.00\nTAX 17.02\nTIP $75.00\nTOTAL $2717.02\nTOTAL $277.02');
  assert.equal(selectReceiptTotal(r), 277.02);
  assert.equal(selectReceiptTotal(parseReceiptText('SUBTOTAL 185.00\nTAX 17.02\nTIP 75.00')), undefined);
});

test('total outranks subtotal, tax, tip, cash and change; extracts merchant and US address', () => {
  const receipt = parseReceiptText('SUNNY CAFE\n123 Main Street\nSeattle WA 98101\nSubtotal $20.00\nTax $2.00\nTip $3.00\nTOTAL $25.00\nCash $30.00\nChange $5.00');
  assert.deepEqual(receipt.amounts.filter(x => x.score === 3).map(x => x.value), [25]);
  assert.equal(receipt.merchants[0], 'SUNNY CAFE');
  assert.equal(receipt.addresses[0], '123 Main Street, Seattle WA 98101');
});
test('multiple totals remain ambiguous and duplicate values are consolidated', () => {
  const result = parseReceiptText('TOTAL 10.00\nTOTAL 10.00\nGRAND TOTAL 12.00');
  assert.deepEqual(result.amounts.filter(x => x.score === 3).map(x => x.value), [10, 12]);
});
test('split total label and thousands separators', () => {
  assert.equal(parseReceiptText('TOTAL\n$1,234.56').amounts[0].value, 1234.56);
  assert.equal(parseReceiptText('TOTAL\n$1,234.56').amounts[0].score, 3);
});
test('empty or unreadable receipt does not invent any fields', () => {
  for (const text of ['', '12345\n???']) {
    const result = parseReceiptText(text);
    assert.deepEqual(result.amounts, []);
    assert.deepEqual(result.merchants, []);
    assert.deepEqual(result.addresses, []);
  }
});
test('negative amounts are not silently converted into positive expenses', () => {
  assert.deepEqual(parseReceiptText('TOTAL -25.00\nRefund - $10.00\nCredit (5.00)').amounts, []);
});
test('department store total wins over coupon savings and repairs decimal whitespace', () => {
  const r = parseReceiptText("Macy’ s\n170 OFarrell Street\nSan Francisco, CA 94102\nSub Total 23.78\n8.750% Tax 2.08\nTotal 25. 86\nVisa 25. 86\nTotal Coupon Savings is 4.20\nYour Total Savings is 16.20");
  assert.equal(selectReceiptTotal(r), 25.86);
  assert.equal(r.merchants[0], "Macy's");
  assert.equal(r.addresses[0], '170 OFarrell Street, San Francisco, CA 94102');
});
test('restaurant total items is a subtotal, not the amount charged', () => {
  const r = parseReceiptText("Ee Wendy's Store #16908232\niT 938 Eighth Avenue extra noise\nTotal Items 6 14.58\nTax 1.29\nDINE IN Total 15.87\nMastercard 15.87");
  assert.equal(selectReceiptTotal(r), 15.87);
  assert.equal(r.merchants[0], "Wendy's");
  assert.equal(r.addresses[0], '938 Eighth Avenue');
});
test('do not invent missing cents or select product prices when total is unreadable', () => {
  const r = parseReceiptText('Pizza Hut\nPepperoni 14.99\nTot2] Due 14.9\nGST 1.36');
  assert.equal(selectReceiptTotal(r), undefined);
  assert.deepEqual(r.addresses, []);
});
test('separate total line and explicit due outrank other totals', () => {
  assert.equal(selectReceiptTotal(parseReceiptText('Total 20.00\nTotal Due\n22.00')),22);
});
test('page selection supports a sorted unique range, bounded to ten pages', () => {
  assert.deepEqual(parsePageSelection('3, 1-2, 2', 4), [1, 2, 3]);
  for (const selection of ['', '0', '-1', '2-1', '5', '1.5', '1,', '1-11']) {
    assert.throws(() => parsePageSelection(selection, 4));
  }
  assert.equal(parsePageSelection('1-10', 20).length, 10);
  assert.throws(() => parsePageSelection('1-10,12', 20));
});
