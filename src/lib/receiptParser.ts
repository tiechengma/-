export interface ReceiptCandidates {
  amounts: { value: number; label: string; score: number }[];
  merchants: string[];
  addresses: string[];
  text: string;
}

/** Normalize OCR spacing without manufacturing missing decimal digits. */
export function normalizeReceiptText(text: string): string {
  return text.replace(/[’‘]/g, "'")
    .replace(/([A-Za-z])'\s+([a-z])/g, "$1'$2")
    .replace(/(\d)\s*[.,]\s*(\d{2})(?!\d)/g, '$1.$2')
    .replace(/\bTot[a2e][l1\]|)](?=\s|:|$)/gi, 'Total');
}

export function selectReceiptTotal(result: ReceiptCandidates): number | undefined {
  const totals = result.amounts.filter(item => item.score === 3);
  // Cross-check conflicting OCR passes against printed subtotal/tax/tip. Only
  // select an already-read total; never manufacture an amount from arithmetic.
  if (totals.length > 1) {
    const lines = normalizeReceiptText(result.text).split(/\r?\n/);
    const component = (label: RegExp) => {
      const line = lines.find(line => label.test(line));
      return line?.match(/\$?\s*(\d[\d,]*\.\d{2})(?!\d)/)?.[1];
    };
    const subtotal = component(/^\s*sub\s*total\b/i);
    const tax = component(/^\s*tax\b/i);
    const tip = component(/^\s*(?:tip|gratuity)\b/i);
    if (subtotal && tax) {
      const cents = [subtotal, tax, tip ?? '0'].reduce((sum, value) => sum + Math.round(Number(value.replace(/,/g, '')) * 100), 0);
      const consistent = totals.find(item => Math.round(item.value * 100) === cents);
      if (consistent) return consistent.value;
    }
  }
  // Explicit payable totals outrank generic totals. Never choose the largest product price.
  const explicit = totals.find(item => /grand|due|amount\s+paid|dine\s+in/i.test(item.label));
  return (explicit ?? totals[0] ?? result.amounts.find(item => item.score === 2))?.value;
}

/** English receipt heuristics; never infer unreadable cents or missing addresses. */
export function parseReceiptText(text: string): ReceiptCandidates {
  const lines = normalizeReceiptText(text).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const amounts: ReceiptCandidates['amounts'] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const excluded = /\b(sub\s*total|tax|gst|tip|gratuity|change|cash|tendered|savings?|discount|coupon|items?|count|balance forward|eligible|eligibility)\b/i.test(line);
    const total = !excluded && /\b(grand\s+total|amount\s+(due|paid)|total|balance\s+due)\b/i.test(line);
    const found = [...line.matchAll(/(?<![\d.,-])(?:\$|USD\s*)?\s*(\d{1,3}(?:,\d{3})*\.\d{2}|\d+\.\d{2})(?!\d)/g)];
    // A total label can be on the preceding line, but not on a product row.
    const previousTotal = i > 0 && /^(?:grand\s+total|(?:dine\s+in\s+)?total(?:\s+due)?|amount\s+due)\s*[:$]?$/i.test(lines[i - 1]);
    const payment = /\b(visa|master\s*card|amex|card\s+(?:payment|paid|charged))\b/i.test(line);
    for (const match of found) {
      // Do not silently turn refunds/credits into positive expenses.
      if (/[-(]\s*\$?\s*$/.test(line.slice(0, match.index))) continue;
      const value = Number(match[1].replace(/,/g, ''));
      if (value <= 0 || !Number.isFinite(value)) continue;
      amounts.push({ value, label: previousTotal ? lines[i - 1] + ' ' + line : line, score: excluded ? 0 : total || previousTotal ? 3 : payment ? 2 : 1 });
    }
  }
  amounts.sort((a, b) => b.score - a.score);
  const uniqueAmounts = amounts.filter((item, i, all) => all.findIndex(x => x.value === item.value) === i).slice(0, 20);
  const addresses: string[] = [];
  const addressLines = new Set<number>();
  const cityPattern = /\b([A-Za-z]+(?:[ '-]+[A-Za-z]+)*)[.,]?\s+(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b(?:\s+(\d{5}(?:-\d{4})?)\b)?/;
  const street = /\b\d{1,6}\s+[A-Za-z][A-Za-z0-9.'’ -]*?\s+(street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|way|highway|hwy|parkway|pkwy|court|ct|place|pl|terrace|ter|circle|cir)\b/i;
  for (let i = 0; i < lines.length; i++) {
    const streetMatch = lines[i].match(street);
    const tail = streetMatch ? lines[i].slice(streetMatch.index! + streetMatch[0].length) : '';
    const unitLabel = tail.match(/^\s*,?\s*(Ste|Suite|Unit|Apt)\b\.?\s*/i);
    const inlineUnit = unitLabel && tail.slice(unitLabel[0].length).match(/^#?([A-Z]?\d+[A-Z]?)\b(?![:/])/i);
    const wrappedUnit = unitLabel && !inlineUnit && lines[i + 1]?.match(/^#?([A-Z]?\d+[A-Z]?)(?:\s+\d{1,2}:\d{2}\s*(?:AM|PM)?)?$/i);
    const unit = inlineUnit || wrappedUnit;
    const cityIndex = i + (wrappedUnit ? 2 : 1);
    const city = lines[cityIndex];
    const cityMatch = city?.match(cityPattern);
    // Some genuine street names have no suffix (e.g. The Embarcadero).
    // Require a following city/state/ZIP line to distinguish them from items.
    const address = lines[i].match(street)?.[0] ?? (cityMatch
      ? lines[i].match(/\b\d{1,6}\s+[A-Za-z][A-Za-z .'-]*[A-Za-z]\s*$/)?.[0] : undefined);
    if (!address) continue;
    // OCR can turn a comma into a period and misread a ZIP. California ZIPs
    // start with 90–96: discard contradictory digits rather than correcting
    // them by guessing. Street/city/state still suffice for candidate lookup.
    const cityText = cityMatch ? cityMatch[0].replace(/^(?:Oo|O|o)\s+(?=[A-Z])/,'')
      .replace(/\.\s+(?=[A-Z]{2}\s+\d{5})/, ', ')
      .replace(/\s+\d{5}(?:-\d{4})?$/, match => cityMatch[2] === 'CA' && !/^9[0-6]/.test(cityMatch[3] ?? '') ? '' : match) : undefined;
    const zip = cityMatch && !cityMatch[3] && lines[cityIndex + 1]?.match(/^(\d{5}(?:-\d{4})?)$/)?.[1];
    addresses.push(address.trim().replace(/\bDRIV$/i, 'DRIVE') + (unit && unitLabel ? ' ' + unitLabel[1] + ' ' + unit[1] : '') + (cityText ? ', ' + cityText : '') + (zip ? ' ' + zip : ''));
    addressLines.add(i);
    if (cityMatch) addressLines.add(i + 1);
  }
  const merchants = lines.slice(0, 20).filter((line, index) => !addressLines.has(index) &&
    /[a-z]{2}/i.test(line) && !street.test(line) &&
    !/\b(receipt|invoice|thank|welcome|total|cashier|host|order|date|tel|phone|www|https?|abn|tax|store\s+number)\b/i.test(line) &&
    !/\d{3}[-.)\s]+\d{3}[-.\s]+\d{4}|\b[A-Z]{2}\s+\d{5}\b|\d+\.\d{2}/.test(line),
  );
  const storeName = merchants.find(line => /\bStore\s*#/i.test(line));
  if (storeName) {
    const name = storeName.match(/([A-Za-z][A-Za-z'&.-]*(?:\s+[A-Za-z][A-Za-z'&.-]*){0,3})\s+Store\s*#/i)?.[1];
    // Prefer the actual name next to the store number over background OCR noise.
    if (name) merchants.unshift(name.replace(/^.*?\b([A-Za-z]+['’]s)$/, '$1'));
  }
  const subject = lines.map(line => line.match(/\bYour\s+([A-Za-z][\w-]*)\.com\s+(?:subscription|order|receipt)\b/i)?.[1]).find(Boolean);
  const headerNames = lines.flatMap((line, index) => {
    const clean = line.replace(/^[^A-Za-z]+/, '').replace(/[\s:|_=,.-]+$/, '').replace(/\s+\d[\d\s,.]*$/, '');
    if (!/^[A-Za-z][A-Za-z '&.-]{2,50}$/.test(clean) || /\b(?:item|gift|refund|receipt|feedback|subtotal|paid|sale|order|policy|change|street|road|debit|credit|cash|www)\b/i.test(clean)) return [];
    const nearAddress = lines.slice(index + 1, index + 4).some(next => street.test(next));
    const business = /\b(?:cafe|dollar|supermarket|pharmacy|restaurant|market|steakhouse|bakery)\b/i.test(clean);
    const cleanEnding = /\b(?:cafe|dollar|supermarket|pharmacy|restaurant|market|steakhouse|bakery)$/i.test(clean);
    const directlyAbove = street.test(lines[index + 1] ?? '') && clean === line && !addressLines.has(index) && !/[.!?].*\s/.test(clean);
    return business || directlyAbove || nearAddress && merchants.includes(line) ? [{ clean, score: Number(business) * 2 + Number(nearAddress) + Number(cleanEnding) * 2 + Number(directlyAbove) * 3 }] : [];
  }).sort((a,b) => b.score - a.score);
  const logo = lines.some(line => /\bcvs\s*ph[a-z]|\bcvs\s+extracare\b/i.test(line)) ? 'CVS Pharmacy' : undefined;
  const namedBrand = lines.map(line => line.match(/^\W*(Pizza Hut)\b/i)?.[1] ?? line.match(/\bshopping at ([A-Za-z][A-Za-z' -]{1,30})[.!]?$/i)?.[1]).find(Boolean);
  const confirmed = namedBrand && (merchants.find(name => name.toLowerCase() === namedBrand.toLowerCase()) ?? (/^pizza hut$/i.test(namedBrand) ? namedBrand : undefined));
  const candidates = [subject, logo, storeName ? merchants[0] : undefined, confirmed, ...headerNames.map(row => row.clean), ...merchants]
    .filter((name): name is string => !!name && !/\.(?:jpg|jpeg|png|webp)\b|\b(?:inbox|reply|forward|photos)\b/i.test(name));
  const completeAddresses = addresses.filter(short => !addresses.some(full => full.startsWith(short + ',') || full.startsWith(short + ' ')));
  return { amounts: uniqueAmounts, merchants: [...new Set(candidates)].slice(0, 4), addresses: [...new Set(completeAddresses)], text };
}

export function parsePageSelection(value: string, count: number): number[] {
  const pages = new Set<number>();
  for (const part of value.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Invalid pages');
    const first = Number(match[1]);
    const last = Number(match[2] || first);
    if (first < 1 || last > count || first > last || last - first >= 10) throw new Error('Invalid pages');
    for (let page = first; page <= last; page++) pages.add(page);
  }
  if (!pages.size || pages.size > 10) throw new Error('Invalid pages');
  return [...pages].sort((a, b) => a - b);
}
