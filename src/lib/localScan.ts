import type { Worker } from 'tesseract.js';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { parseReceiptText, selectReceiptTotal } from './receiptParser';
import { normalizeReceiptPixels, receiptPaperBounds } from './receiptImage';

const assetBase = () => new URL(`${import.meta.env.BASE_URL}scan-v1/`, location.origin).href;
export const cancelled = () => new DOMException('Cancelled', 'AbortError');

/** OCR reads lossless pixels; attachment JPEG compression is a separate step. */
export async function scanImageFile(file: File, signal: AbortSignal, progress: (value: string) => void) {
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = url;
    });
    if (signal.aborted) throw cancelled();
    const scale = Math.min(1, 3600 / Math.max(img.width, img.height), Math.sqrt(4_000_000 / (img.width * img.height)));
    canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // A photo viewer surrounds the receipt with dark bars. Find the longest
    // illuminated band before OCR so the filename/status bar cannot be the header.
    let viewerPhoto = false;
    if (canvas.height > canvas.width * 1.6) {
      const { width, height } = canvas;
      const pixels = ctx.getImageData(0, 0, width, height).data;
      let start = 0, top = 0, bottom = 0;
      for (let y = 0; y <= height; y++) {
        let bright = 0;
        for (let x = 0; y < height && x < width; x += 8) {
          if (pixels[(y * width + x) * 4] > 65) bright++;
        }
        if (bright * 8 > width * .28) continue;
        if (y - start > bottom - top) { top = start; bottom = y; }
        start = y + 1;
      }
      if (top > height * .08 && bottom < height * .95 && bottom - top > height * .4) {
        const region = ctx.getImageData(0, top, width, bottom - top);
        canvas.height = region.height;
        ctx.putImageData(region, 0, 0);
        viewerPhoto = true;
      }
    }
    return await scanLocally(canvas, null, [], signal, progress, viewerPhoto);
  } finally { URL.revokeObjectURL(url); canvas.width = 0; canvas.height = 0; }
}

export async function openReceiptPdf(file: File, signal: AbortSignal): Promise<PDFDocumentProxy> {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
  if (signal.aborted) throw cancelled();
  pdf.GlobalWorkerOptions.workerSrc = assetBase() + 'pdf.worker.min.mjs';
  const data = new Uint8Array(await file.arrayBuffer());
  if (signal.aborted) throw cancelled();
  const task: PDFDocumentLoadingTask = pdf.getDocument({ data,
    cMapUrl: assetBase() + 'cmaps/', cMapPacked: true,
    standardFontDataUrl: assetBase() + 'standard_fonts/', wasmUrl: assetBase() + 'wasm/',
    useWorkerFetch: true,
  });
  const abort = () => { void task.destroy().catch(() => {}); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    const doc = await task.promise;
    if (signal.aborted) { await doc.loadingTask.destroy(); throw cancelled(); }
    return doc;
  } finally { signal.removeEventListener('abort', abort); }
}

export async function scanLocally(image: string | HTMLCanvasElement | null, pdf: PDFDocumentProxy | null, pages: number[], signal: AbortSignal, progress: (value: string) => void, viewerPhoto = false) {
  let worker: Worker | undefined;
  const abort = () => { if (worker) void worker.terminate().catch(() => {}); if (pdf) void pdf.loadingTask.destroy().catch(() => {}); };
  signal.addEventListener('abort', abort, { once: true });
  const recognize = async (source: string | HTMLCanvasElement) => {
    if (signal.aborted) throw cancelled();
    if (!worker) {
      const { createWorker } = await import('tesseract.js');
      if (signal.aborted) throw cancelled();
      worker = await createWorker('eng', 1, { workerPath: assetBase() + 'worker.min.js',
        workerBlobURL: false, corePath: assetBase(), langPath: assetBase().replace(/\/$/, ''),
        logger: message => { if (!signal.aborted) progress(`${message.status} ${Math.round(message.progress * 100)}%`); },
      });
      if (signal.aborted) { await worker.terminate(); throw cancelled(); }
    }
    await worker.setParameters({ tessedit_pageseg_mode: '3' as import('tesseract.js').PSM, user_defined_dpi: '300' });
    const result = await worker.recognize(source, { rotateAuto: true });
    if (signal.aborted) throw cancelled();
    const primary = parseReceiptText(result.data.text);
    // A bounded second pass removes shadows/color print and enlarges small lettering.
    // It never changes the saved receipt image.
    const img = typeof source === 'string' ? await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = source;
    }) : source;
    if (signal.aborted) throw cancelled();
    const scale = Math.min(3, 2200 / Math.max(img.width, img.height), Math.sqrt(3_000_000 / (img.width * img.height)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) return result.data.text;
      ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let logoText = '';
      if (viewerPhoto) {
        // A narrow, long receipt often has tiny lettering beneath the logo.
        const logo = document.createElement('canvas');
        logo.width = 800; logo.height = 340;
        try {
          logo.getContext('2d')?.drawImage(img, img.width * .38, 0, img.width * .26, img.height * .097, 0, 0, 800, 340);
          await worker.setParameters({ tessedit_pageseg_mode: '6' as import('tesseract.js').PSM });
          const detail = (await worker.recognize(logo)).data.text;
          logoText = parseReceiptText(detail).merchants.filter(name => /\b(?:supermarket|pharmacy|cafe|market|restaurant)$/i.test(name)).join('\n') + '\n';
        } finally { logo.width = 0; logo.height = 0; }
      }
      // Try the paper column without aggressive contrast enhancement. Textured
      // backgrounds otherwise become false characters, especially in PSM 6.
      const bounds = receiptPaperBounds(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      let paperText = '';
      if (bounds) {
        const paper = document.createElement('canvas');
        paper.width = bounds.width; paper.height = canvas.height;
        try {
          paper.getContext('2d')?.drawImage(canvas, -bounds.x, 0);
          await worker.setParameters({ tessedit_pageseg_mode: '6' as import('tesseract.js').PSM });
          paperText = (await worker.recognize(paper, { rotateAuto: true })).data.text;
          if (signal.aborted) throw cancelled();
          const parsed = parseReceiptText(paperText);
          if (selectReceiptTotal(parsed) !== undefined && parsed.addresses.length) return logoText + paperText + '\n' + result.data.text;
        } finally { paper.width = 0; paper.height = 0; }
      }
      const header = document.createElement('canvas');
      header.width = canvas.width; header.height = Math.round(canvas.height * 0.28);
      let headerText = '';
      try {
        header.getContext('2d')?.drawImage(canvas, 0, 0);
        await worker.setParameters({ tessedit_pageseg_mode: '6' as import('tesseract.js').PSM });
        headerText = (await worker.recognize(header)).data.text;
      } finally { header.width = 0; header.height = 0; }
      if (signal.aborted) throw cancelled();
      if (selectReceiptTotal(primary) !== undefined && primary.addresses.length) return logoText + headerText + '\n' + result.data.text;
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      normalizeReceiptPixels(pixels.data, canvas.width, canvas.height); ctx.putImageData(pixels, 0, 0);
      await worker.setParameters({ tessedit_pageseg_mode: '6' as import('tesseract.js').PSM });
      const enhanced = await worker.recognize(canvas, { rotateAuto: true });
      if (signal.aborted) throw cancelled();
      // Keep primary header/address first, allowing the second pass to supply a missing total.
      const combined = logoText + paperText + '\n' + headerText + '\n' + result.data.text + '\n' + enhanced.data.text;
      if (selectReceiptTotal(parseReceiptText(combined)) !== undefined) return combined;
      // Re-read the lower paper area from the original pixels. Table textures
      // and shadow enhancement can obscure the two payment columns.
      const footer = document.createElement('canvas');
      footer.width = Math.round(img.width * .68);
      footer.height = Math.round(img.height * .39);
      try {
        footer.getContext('2d')?.drawImage(img, -Math.round(img.width * .14), -Math.round(img.height * .59));
        const paymentRows = await worker.recognize(footer);
        if (signal.aborted) throw cancelled();
        return combined + '\n' + paymentRows.data.text;
      } finally { footer.width = 0; footer.height = 0; }
    } finally { canvas.width = 0; canvas.height = 0; }
  };
  try {
    let text = '';
    if (image) text = await recognize(image);
    if (pdf) {
      for (const number of pages) {
        if (signal.aborted) throw cancelled();
        progress(`PDF ${number}/${pdf.numPages}`);
        const page = await pdf.getPage(number);
        const content = await page.getTextContent();
        // Group PDF text by line, using both EOL markers and Y coordinates.
        let lastY: number | undefined;
        let pageText = '';
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = item.transform[5];
          if (lastY !== undefined && Math.abs(y - lastY) > 4) pageText += '\n';
          pageText += item.str + (item.hasEOL ? '\n' : ' ');
          lastY = y;
        }
        // Textless or sparse scanned pages need OCR; render sequentially with a pixel cap.
        if (pageText.replace(/\s/g, '').length < 30) {
          const initial = page.getViewport({ scale: 1 });
          const scale = Math.min(2.5, 2400 / Math.max(initial.width, initial.height), Math.sqrt(4_000_000 / (initial.width * initial.height)));
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
          const render = page.render({ canvas, viewport });
          const cancelRender = () => render.cancel();
          signal.addEventListener('abort', cancelRender, { once: true });
          try { await render.promise; pageText = await recognize(canvas); }
          finally { signal.removeEventListener('abort', cancelRender); canvas.width = 0; canvas.height = 0; }
        }
        text += '\n' + pageText;
        page.cleanup();
      }
    }
    if (signal.aborted) throw cancelled();
    return parseReceiptText(text);
  } finally {
    signal.removeEventListener('abort', abort);
    if (worker) await worker.terminate().catch(() => {});
  }
}
