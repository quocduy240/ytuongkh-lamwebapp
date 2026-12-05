import { CompressedImageResult, ImageCompressionConfig } from '../types/ideaForm';

const DEFAULT_COMPRESSION: ImageCompressionConfig = {
  enabled: true,
  maxFiles: 5,
  maxDimensionPx: 1024,
  jpegQuality: 0.78,
  aiVisionOptimize: true,
};

function renameToJpg(originalName: string): string {
  const clean = originalName.trim() || 'image';
  const dotIdx = clean.lastIndexOf('.');
  const base = dotIdx > 0 ? clean.slice(0, dotIdx) : clean;
  return `${base}.jpg`;
}

function estimateBase64SizeKB(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64Body = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const padding = base64Body.endsWith('==') ? 2 : base64Body.endsWith('=') ? 1 : 0;
  const bytes = Math.max(0, Math.floor((base64Body.length * 3) / 4) - padding);
  return Math.max(1, Math.round(bytes / 1024));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = src;
  });
}

function describeAspectRatio(width: number, height: number): string {
  if (!width || !height) return '1:1';
  const ratio = width / height;
  const presets: Array<{ label: string; value: number }> = [
    { label: '16:9', value: 16 / 9 },
    { label: '3:2', value: 3 / 2 },
    { label: '4:3', value: 4 / 3 },
    { label: '1:1', value: 1 },
    { label: '3:4', value: 3 / 4 },
    { label: '2:3', value: 2 / 3 },
    { label: '9:16', value: 9 / 16 },
  ];
  let best = presets[0];
  let minDiff = Math.abs(ratio - best.value);
  for (const p of presets) {
    const diff = Math.abs(ratio - p.value);
    if (diff < minDiff) {
      minDiff = diff;
      best = p;
    }
  }
  if (minDiff <= 0.14) return best.label;
  return `${Math.round(ratio * 10) / 10}:1`;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g)
    .toString(16)
    .padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`.toUpperCase();
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * 0-Token Client-Side Dominant Brand Color Extraction via HTML5 Canvas.
 * Samples a 64x64 thumbnail, filters near-white/near-black neutral backgrounds,
 * and returns up to 2 visually distinct hex brand colors in <25ms.
 */
function extractDominantColorsFromImage(img: HTMLImageElement): string[] {
  try {
    const sampleSize = 64;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sampleSize, sampleSize);
    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);

    const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

    interface Bucket {
      rSum: number;
      gSum: number;
      bSum: number;
      count: number;
      score: number;
    }

    const colorfulBuckets = new Map<string, Bucket>();
    const neutralBuckets = new Map<string, Bucket>();

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 180) continue;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = max === 0 ? 0 : (max - min) / max;

      // Skip pure white canvas margin or pure black noise
      if (lum > 242 || lum < 12) continue;

      const key = `${Math.floor(r / 24)}_${Math.floor(g / 24)}_${Math.floor(b / 24)}`;
      const isColorful = sat >= 0.16 && lum >= 22 && lum <= 228;
      const targetMap = isColorful ? colorfulBuckets : neutralBuckets;
      const weight = isColorful ? 1 + sat * 2.2 : 1;

      const existing = targetMap.get(key);
      if (existing) {
        existing.rSum += r;
        existing.gSum += g;
        existing.bSum += b;
        existing.count += 1;
        existing.score += weight;
      } else {
        targetMap.set(key, { rSum: r, gSum: g, bSum: b, count: 1, score: weight });
      }
    }

    const primaryPool =
      colorfulBuckets.size > 0
        ? Array.from(colorfulBuckets.values())
        : Array.from(neutralBuckets.values());

    primaryPool.sort((a, b) => b.score - a.score);

    const pickedRgb: [number, number, number][] = [];
    for (const bucket of primaryPool) {
      if (bucket.count < 3) continue;
      const avg: [number, number, number] = [
        bucket.rSum / bucket.count,
        bucket.gSum / bucket.count,
        bucket.bSum / bucket.count,
      ];
      if (pickedRgb.every((prev) => colorDistance(prev, avg) >= 58)) {
        pickedRgb.push(avg);
        if (pickedRgb.length >= 2) break;
      }
    }

    // If only 1 colorful tone found, try supplementing with 1 distinct neutral/dark accent
    if (pickedRgb.length === 1 && neutralBuckets.size > 0) {
      const neutrals = Array.from(neutralBuckets.values()).sort((a, b) => b.count - a.count);
      for (const bucket of neutrals) {
        if (bucket.count < 5) continue;
        const avg: [number, number, number] = [
          bucket.rSum / bucket.count,
          bucket.gSum / bucket.count,
          bucket.bSum / bucket.count,
        ];
        const lum = 0.299 * avg[0] + 0.587 * avg[1] + 0.114 * avg[2];
        if (lum < 215 && colorDistance(pickedRgb[0], avg) >= 65) {
          pickedRgb.push(avg);
          break;
        }
      }
    }

    return pickedRgb.map(([r, g, b]) => rgbToHex(r, g, b));
  } catch {
    return [];
  }
}

/**
 * AI Vision Auto-Resize & 0-Token Palette Extractor (HTML5 Canvas, Zero External Dependencies)
 * - Automatically normalizes dimensions to AI-Vision-optimal max edge (default 1024px) while preserving exact aspect ratio.
 * - Fills solid white background (#FFFFFF) before drawing so transparent PNGs never turn black.
 * - Extracts 1–2 dominant brand hex colors purely on-device (0 AI tokens).
 * - Exports lightweight JPEG (~70–180KB) for fast mobile uploads & AI style reading.
 */
export async function compressImage(
  file: File,
  options?: Partial<ImageCompressionConfig>
): Promise<CompressedImageResult> {
  const cfg: ImageCompressionConfig = {
    ...DEFAULT_COMPRESSION,
    ...(options || {}),
  };

  const rawDataUrl = await readFileAsDataUrl(file);
  if (!rawDataUrl) {
    throw new Error('Unable to read uploaded image.');
  }

  let img: HTMLImageElement | null = null;
  try {
    img = await loadImageElement(rawDataUrl);
  } catch {
    img = null;
  }

  const naturalWidth = img?.naturalWidth || img?.width || 0;
  const naturalHeight = img?.naturalHeight || img?.height || 0;
  const extractedColors = img ? extractDominantColorsFromImage(img) : [];

  // If Admin disables Canvas compression in Backend, pass through original file with metadata
  if (!cfg.enabled || !img) {
    return {
      name: file.name,
      mimeType: file.type || 'image/jpeg',
      base64: rawDataUrl,
      sizeKB: Math.max(1, Math.round(file.size / 1024)),
      width: naturalWidth || undefined,
      height: naturalHeight || undefined,
      aspectRatio: naturalWidth && naturalHeight ? describeAspectRatio(naturalWidth, naturalHeight) : undefined,
      extractedColors,
    };
  }

  const aiVisionCap = cfg.aiVisionOptimize !== false ? 1024 : 2560;
  const configuredMax = Math.max(320, Math.min(2560, cfg.maxDimensionPx || 1024));
  const maxDim = Math.min(configuredMax, aiVisionCap);
  const quality = Math.max(0.4, Math.min(0.95, cfg.jpegQuality || 0.78));

  let targetWidth = naturalWidth;
  let targetHeight = naturalHeight;

  if (targetWidth > maxDim || targetHeight > maxDim) {
    if (targetWidth >= targetHeight) {
      targetHeight = Math.max(1, Math.round((targetHeight * maxDim) / targetWidth));
      targetWidth = maxDim;
    } else {
      targetWidth = Math.max(1, Math.round((targetWidth * maxDim) / targetHeight));
      targetHeight = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      name: renameToJpg(file.name),
      mimeType: 'image/jpeg',
      base64: rawDataUrl,
      sizeKB: estimateBase64SizeKB(rawDataUrl),
      width: targetWidth,
      height: targetHeight,
      aspectRatio: describeAspectRatio(targetWidth, targetHeight),
      extractedColors,
    };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Fill solid white background to prevent black background on transparent PNG/WebP
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const base64 = canvas.toDataURL('image/jpeg', quality);
  const sizeKB = estimateBase64SizeKB(base64);

  return {
    name: renameToJpg(file.name),
    mimeType: 'image/jpeg',
    base64,
    sizeKB,
    width: targetWidth,
    height: targetHeight,
    aspectRatio: describeAspectRatio(targetWidth, targetHeight),
    extractedColors,
  };
}

/**
 * Uploads a client-compressed image to Cloudflare R2 via POST /api/upload.
 * Falls back gracefully (returning { ok: false }) when offline so the form stays usable.
 */
export async function uploadCompressedImageToR2(
  compressed: CompressedImageResult
): Promise<{ ok: boolean; fileUrl?: string; key?: string; error?: string }> {
  try {
    const resp = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: compressed.name,
        mimeType: compressed.mimeType,
        dataUrl: compressed.base64,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      url?: string;
      key?: string;
      error?: string;
    };
    if (!resp.ok || !data.ok || !data.url) {
      return { ok: false, error: data.error || `Upload failed (${resp.status})` };
    }
    return { ok: true, fileUrl: data.url, key: data.key };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach /api/upload.',
    };
  }
}
