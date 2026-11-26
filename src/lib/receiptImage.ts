/** Conservative paper-column detection. Return nothing for uncertain/full-frame scenes. */
export function receiptPaperBounds(rgba: Uint8ClampedArray, width: number, height: number): { x: number; width: number } | undefined {
  if (height < width || width < 100) return;
  const columns: boolean[] = [];
  for (let x = 0; x < width; x++) {
    let light = 0, count = 0;
    for (let y = Math.floor(height * .15); y < height * .85; y += 3) {
      const i = (y * width + x) * 4;
      if (Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) > 165) light++;
      count++;
    }
    columns.push(light / count > .72);
  }
  let start = 0, bestStart = 0, bestEnd = 0;
  for (let x = 0; x <= width; x++) {
    if (columns[x]) continue;
    if (x - start > bestEnd - bestStart) { bestStart = start; bestEnd = x; }
    start = x + 1;
  }
  if (bestEnd - bestStart < width * .3 || bestEnd - bestStart > width * .88) return;
  // Text columns on an all-white digital receipt are not paper boundaries.
  if (columns.slice(0, Math.ceil(width * .1)).filter(Boolean).length > width * .06 ||
      columns.slice(-Math.ceil(width * .1)).filter(Boolean).length > width * .06) return;
  // This is an additional recognition pass; the uncropped original is retained
  // for fallback because slanted paper may extend outside these columns.
  return { x: bestStart, width: bestEnd - bestStart };
}

/** Remove uneven illumination and colored decorations, retaining dark receipt ink. */
export function normalizeReceiptPixels(rgba: Uint8ClampedArray, width: number, height: number): void {
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  const gray = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      gray[i] = Math.max(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
      row += gray[i];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + row;
    }
  }
  const radius = Math.max(12, Math.round(width / 40));
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius), bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius), right = Math.min(width, x + radius + 1);
      const average = (integral[bottom * stride + right] - integral[top * stride + right] - integral[bottom * stride + left] + integral[top * stride + left]) / ((bottom - top) * (right - left));
      const i = y * width + x;
      const value = Math.max(0, Math.min(255, 255 + (gray[i] - average) * 3));
      rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = value;
    }
  }
}
