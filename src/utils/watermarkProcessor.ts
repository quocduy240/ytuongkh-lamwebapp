import type { CoreCmsMediaRole } from '../types/corePlatform';

export interface WatermarkProcessOptions {
  role: CoreCmsMediaRole;
  watermarkLabel?: string;
  domainLabel?: string;
  includeCenterGhost?: boolean;
  maxBytes?: number;
}

export interface WatermarkedImageResult {
  blob: Blob;
  dataUrl: string;
  previewUrl: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  sha256Hash: string;
  luminanceDetected: number;
  themeUsed: 'dark_pill' | 'light_pill';
}

const COVER_TARGET_WIDTH = 1200;
const COVER_TARGET_HEIGHT = 630;
const INLINE_MAX_WIDTH = 1280;
const DEFAULT_MAX_BYTES = 500 * 1024; // 500KB target

async function computeArrayBufferSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(hashBuffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function loadImageElementFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc tệp ảnh. Vui lòng chọn tệp WebP, PNG hoặc JPEG hợp lệ.'));
    };
    img.src = objectUrl;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function sampleRegionAverageLuminance(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
): number {
  try {
    const sx = Math.max(0, Math.floor(x));
    const sy = Math.max(0, Math.floor(y));
    const sw = Math.max(1, Math.min(ctx.canvas.width - sx, Math.floor(width)));
    const sh = Math.max(1, Math.min(ctx.canvas.height - sy, Math.floor(height)));
    const imageData = ctx.getImageData(sx, sy, sw, sh);
    const data = imageData.data;
    let totalLum = 0;
    let count = 0;
    // Sample every 4th pixel for speed
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // Standard Rec.709 relative luminance
      totalLum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
      count++;
    }
    return count > 0 ? totalLum / count : 128;
  } catch {
    return 128;
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể chuyển đổi ảnh sang dữ liệu tải lên.'));
      }
    };
    reader.onerror = () => reject(new Error('Lỗi đọc luồng ảnh đã nén.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Pure Client-Side Canvas Image Normalizer & Adaptive Watermark Processor ("DemoWeb0đ").
 * - Computes SHA-256 on original uploaded bytes BEFORE watermarking for reliable 409 deduplication.
 * - Normalizes Cover images to exact 1200x630 (smart center crop) and Inline/Shared images to max 1280px width.
 * - Auto-samples bottom-right corner luminance to render high-contrast frosted pill badge ("DemoWeb0đ").
 * - Exports compressed WebP (<= 500KB target) with JPEG fallback.
 */
export async function processCmsImageWithWatermark(
  file: File,
  options: WatermarkProcessOptions,
): Promise<WatermarkedImageResult> {
  const originalBuffer = await file.arrayBuffer();
  const sha256Hash = await computeArrayBufferSha256Hex(originalBuffer);
  const img = await loadImageElementFromFile(file);

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (!naturalWidth || !naturalHeight) {
    throw new Error('Ảnh có kích thước không hợp lệ.');
  }

  let targetWidth = naturalWidth;
  let targetHeight = naturalHeight;
  let sx = 0;
  let sy = 0;
  let sw = naturalWidth;
  let sh = naturalHeight;

  if (options.role === 'cover') {
    targetWidth = COVER_TARGET_WIDTH;
    targetHeight = COVER_TARGET_HEIGHT;
    const targetRatio = targetWidth / targetHeight;
    const sourceRatio = naturalWidth / naturalHeight;
    if (sourceRatio > targetRatio) {
      // Source is wider — smart center crop horizontally
      sw = Math.round(naturalHeight * targetRatio);
      sx = Math.round((naturalWidth - sw) / 2);
    } else if (sourceRatio < targetRatio) {
      // Source is taller — smart crop vertically slightly favoring upper-middle (40%)
      sh = Math.round(naturalWidth / targetRatio);
      sy = Math.round((naturalHeight - sh) * 0.4);
    }
  } else if (naturalWidth > INLINE_MAX_WIDTH) {
    targetWidth = INLINE_MAX_WIDTH;
    targetHeight = Math.max(1, Math.round((naturalHeight / naturalWidth) * INLINE_MAX_WIDTH));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ Canvas 2D để xử lý ảnh.');
  }

  // Smooth high-quality downscaling
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);

  const brandLabel = (options.watermarkLabel || 'DemoWeb0đ').trim();
  const domainLabel = (options.domainLabel || 'ytuongkh.duyvo.win').trim();
  const fontFamily = '"Plus Jakarta Sans", "Be Vietnam Pro", "Inter", system-ui, -apple-system, sans-serif';

  // Optional subtle center ghost watermark (alpha 0.06)
  if (options.includeCenterGhost) {
    ctx.save();
    ctx.translate(targetWidth / 2, targetHeight / 2);
    ctx.rotate((-18 * Math.PI) / 180);
    const ghostSize = Math.max(28, Math.round(targetWidth * 0.068));
    ctx.font = `800 ${ghostSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillText(brandLabel, 0, 0);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.05)';
    ctx.lineWidth = 1.5;
    ctx.strokeText(brandLabel, 0, 0);
    ctx.restore();
  }

  // Measure adaptive pill dimensions relative to canvas width
  const scale = Math.max(0.62, Math.min(1.15, targetWidth / 1200));
  const titleFontSize = Math.round(20 * scale);
  const domainFontSize = Math.round(11.5 * scale);
  const padX = Math.round(16 * scale);
  const padY = Math.round(9 * scale);
  const dotRadius = Math.round(4.5 * scale);
  const dotGap = Math.round(9 * scale);
  const margin = Math.round(18 * scale);

  ctx.font = `800 ${titleFontSize}px ${fontFamily}`;
  const titleWidth = ctx.measureText(brandLabel).width;
  ctx.font = `500 ${domainFontSize}px ${fontFamily}`;
  const domainWidth = domainLabel ? ctx.measureText(domainLabel).width : 0;

  const textColWidth = Math.max(titleWidth, domainWidth);
  const pillWidth = Math.ceil(padX * 2 + dotRadius * 2 + dotGap + textColWidth);
  const pillHeight = Math.ceil(
    padY * 2 + titleFontSize + (domainLabel ? domainFontSize + Math.round(3 * scale) : 0),
  );
  const pillX = Math.max(8, targetWidth - pillWidth - margin);
  const pillY = Math.max(8, targetHeight - pillHeight - margin);

  // Adaptive Luminance Check on target pill area
  const avgLuminance = sampleRegionAverageLuminance(ctx, pillX, pillY, pillWidth, pillHeight);
  const useDarkPill = avgLuminance < 128;

  // Draw frosted pill backdrop
  ctx.save();
  ctx.shadowColor = useDarkPill ? 'rgba(2, 6, 23, 0.42)' : 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = Math.round(14 * scale);
  ctx.shadowOffsetY = Math.round(3 * scale);

  drawRoundedRectPath(ctx, pillX, pillY, pillWidth, pillHeight, Math.round(14 * scale));
  ctx.fillStyle = useDarkPill ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.88)';
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = useDarkPill ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.14)';
  ctx.stroke();

  // Draw accent red brand dot (#EF4444 on dark / #DC2626 on light)
  const dotCenterX = pillX + padX + dotRadius;
  const dotCenterY = pillY + padY + titleFontSize * 0.52;
  ctx.beginPath();
  ctx.arc(dotCenterX, dotCenterY, dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = useDarkPill ? '#EF4444' : '#DC2626';
  ctx.fill();

  // Draw main brand watermark text ("DemoWeb0đ")
  const textX = dotCenterX + dotRadius + dotGap;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 ${titleFontSize}px ${fontFamily}`;
  ctx.fillStyle = useDarkPill ? '#F8FAFC' : '#0F172A';
  ctx.fillText(brandLabel, textX, pillY + padY);

  // Draw secondary domain subtitle
  if (domainLabel) {
    ctx.font = `600 ${domainFontSize}px ${fontFamily}`;
    ctx.fillStyle = useDarkPill ? 'rgba(226, 232, 240, 0.82)' : 'rgba(51, 65, 85, 0.85)';
    ctx.fillText(domainLabel, textX, pillY + padY + titleFontSize + Math.round(3 * scale));
  }
  ctx.restore();

  // Compress to WebP <= maxBytes (default 500KB), fallback to JPEG if WebP unsupported
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const qualitySteps = [0.86, 0.8, 0.74, 0.68];
  let chosenBlob: Blob | null = null;
  let chosenMime = 'image/webp';

  for (const q of qualitySteps) {
    const candidate = await canvasToBlob(canvas, 'image/webp', q);
    if (!candidate || candidate.type !== 'image/webp') {
      chosenMime = 'image/jpeg';
      break;
    }
    chosenBlob = candidate;
    if (candidate.size <= maxBytes) {
      break;
    }
  }

  if (!chosenBlob || chosenMime === 'image/jpeg') {
    for (const q of qualitySteps) {
      const candidate = await canvasToBlob(canvas, 'image/jpeg', q);
      if (candidate) {
        chosenBlob = candidate;
        chosenMime = 'image/jpeg';
        if (candidate.size <= maxBytes) break;
      }
    }
  }

  if (!chosenBlob) {
    throw new Error('Không thể xuất tệp ảnh sau khi đóng dấu bản quyền.');
  }

  const dataUrl = await blobToDataUrl(chosenBlob);
  const previewUrl = URL.createObjectURL(chosenBlob);

  return {
    blob: chosenBlob,
    dataUrl,
    previewUrl,
    mimeType: chosenMime,
    width: targetWidth,
    height: targetHeight,
    sizeBytes: chosenBlob.size,
    sha256Hash,
    luminanceDetected: Math.round(avgLuminance),
    themeUsed: useDarkPill ? 'dark_pill' : 'light_pill',
  };
}
