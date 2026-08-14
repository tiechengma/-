import type { Attachment } from '../types';

export interface Base64Input {
  base64: string;
  mime: string;
}

function fileToBase64(file: File): Promise<{ base64: string; mime: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] ?? '' : dataUrl;
      resolve({ base64, mime: file.type || 'application/octet-stream' });
    };
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
}

/** Read an image, downscaling its longest edge to <= maxDim before base64 to control API cost. */
export async function readImageBase64(file: File, maxDim = 1568): Promise<Base64Input> {
  const original = await fileToBase64(file);
  const img = await loadImage(`data:${original.mime};base64,${original.base64}`);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  if (scale >= 1) return original;

  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return original;
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return { base64: dataUrl.split(',')[1] ?? '', mime: 'image/jpeg' };
}

export async function readPdfBase64(file: File): Promise<Base64Input> {
  return fileToBase64(file);
}

export function toAttachment(name: string, input: Base64Input): Attachment {
  return { name, mime: input.mime, data: input.base64 };
}

export function attachmentDataUrl(a: Attachment): string {
  return `data:${a.mime};base64,${a.data}`;
}

export function attachmentToObjectUrl(a: Attachment): string {
  const bin = atob(a.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: a.mime });
  return URL.createObjectURL(blob);
}
