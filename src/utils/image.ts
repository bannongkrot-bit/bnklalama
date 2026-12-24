export interface CompressImageOptions {
  maxWidth: number;
  maxHeight: number;
  quality?: number;
  squareCrop?: boolean;
}

/**
 * Resize and compress an uploaded image file to a lightweight JPEG data URL
 * so profile photos and school banners persist reliably in browser storage.
 */
export async function compressImageToDataUrl(
  file: File,
  options: CompressImageOptions
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (เช่น JPG, PNG, WebP)');
  }

  const maxRawBytes = 15 * 1024 * 1024;
  if (file.size > maxRawBytes) {
    throw new Error('ไฟล์รูปภาพมีขนาดใหญ่เกิน 15 MB กรุณาเลือกไฟล์ที่เล็กลง');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ไม่สามารถเปิดไฟล์รูปภาพนี้ได้'));
      el.src = objectUrl;
    });

    const { maxWidth, maxHeight, quality = 0.85, squareCrop = false } = options;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ');
    }

    if (squareCrop) {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - side) / 2;
      const sy = (img.naturalHeight - side) / 2;
      const outSize = Math.min(side, maxWidth, maxHeight);
      canvas.width = outSize;
      canvas.height = outSize;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
    } else {
      const ratio = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Resize an uploaded signature image to a lightweight PNG data URL
 * so transparent backgrounds stay transparent on forms and A4 PDFs.
 */
export async function loadSignatureImageToPng(
  file: File,
  maxWidth = 640,
  maxHeight = 260
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (เช่น PNG, JPG, WebP)');
  }

  const maxRawBytes = 15 * 1024 * 1024;
  if (file.size > maxRawBytes) {
    throw new Error('ไฟล์รูปภาพมีขนาดใหญ่เกิน 15 MB กรุณาเลือกไฟล์ที่เล็กลง');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ไม่สามารถเปิดไฟล์รูปภาพลายเซ็นได้'));
      el.src = objectUrl;
    });

    const ratio = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ');
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Gently knock out white/near-white paper pixels so phone photos of
 * handwritten signatures blend cleanly onto official white A4 leave forms.
 */
export async function removeWhiteBackgroundFromDataUrl(dataUrl: string): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ไม่สามารถประมวลผลภาพลายเซ็นได้'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 560;
  canvas.height = img.naturalHeight || 150;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ');
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = max - min;

    if (lum > 228 && sat < 36) {
      d[i + 3] = 0;
    } else if (lum > 192 && sat < 42) {
      const fade = (228 - lum) / 36;
      d[i + 3] = Math.round(a * Math.max(0, Math.min(1, fade)));
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

