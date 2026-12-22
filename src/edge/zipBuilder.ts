/**
 * Pure Web Standards PKZIP Builder & Inspector (Zero external npm dependencies)
 * Compatible 100% with Cloudflare Workers, Deno, Browsers, and Node.js 20+.
 *
 * Features:
 * - Standard IEEE 802.3 CRC-32 lookup table (unsigned 32-bit)
 * - UTF-8 filename flag (General Purpose Bit 11 = 0x0800) so Vietnamese filenames/content extract cleanly
 * - Supports both DEFLATE (via Web Standard `CompressionStream('deflate-raw')`) and STORE (method 0)
 * - Strict path sanitization preventing path traversal (`..`, leading `/`, control chars)
 */

import type { StarterKitCompressionMode } from '../types/starterKit.ts';

export interface ZipInputEntry {
  path: string;
  content: string | Uint8Array;
  modifiedAt?: Date;
}

export interface ParsedZipEntryMeta {
  path: string;
  compressionMethod: number;
  crc32: number;
  compressedSize: number;
  uncompressedSize: number;
  utf8Flag: boolean;
  localHeaderOffset: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Precompute IEEE 802.3 CRC-32 lookup table once per isolate
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

/**
 * Computes standard IEEE 802.3 CRC-32 checksum over raw bytes.
 */
export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Sanitizes a ZIP archive entry path to prevent Zip Slip / Path Traversal.
 */
export function sanitizeZipEntryPath(rawPath: string): string {
  const normalized = String(rawPath || '')
    .replace(/\\/g, '/')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/^\/+/, '');

  const segments = normalized
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== '.' && s !== '..');

  return segments.join('/') || 'file.txt';
}

function encodeDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getUTCFullYear()));
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

async function compressDeflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const writePromise = writer
      .write(data as unknown as BufferSource)
      .then(() => writer.close());

    const chunks: Uint8Array[] = [];
    const reader = cs.readable.getReader();
    let totalLen = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        const chunk = new Uint8Array(value);
        chunks.push(chunk);
        totalLen += chunk.byteLength;
      }
    }
    await writePromise;

    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return merged;
  } catch {
    return null;
  }
}

async function decompressDeflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is not supported in this runtime.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const writePromise = writer
    .write(data as unknown as BufferSource)
    .then(() => writer.close());

  const chunks: Uint8Array[] = [];
  const reader = ds.readable.getReader();
  let totalLen = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value && value.byteLength > 0) {
      const chunk = new Uint8Array(value);
      chunks.push(chunk);
      totalLen += chunk.byteLength;
    }
  }
  await writePromise;

  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged;
}

/**
 * Builds a complete, valid PKZIP archive (`Uint8Array`) from a list of files.
 */
export async function buildZipArchive(
  entries: ZipInputEntry[],
  options?: { compressionMode?: StarterKitCompressionMode; now?: Date }
): Promise<Uint8Array> {
  const mode: StarterKitCompressionMode = options?.compressionMode === 'store' ? 'store' : 'deflate';
  const defaultDate = options?.now || new Date();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];

  let localOffset = 0;
  let centralSize = 0;
  const seenPaths = new Set<string>();

  for (const entry of entries) {
    const cleanPath = sanitizeZipEntryPath(entry.path);
    if (seenPaths.has(cleanPath)) continue;
    seenPaths.add(cleanPath);

    const nameBytes = textEncoder.encode(cleanPath);
    const rawBytes =
      typeof entry.content === 'string'
        ? textEncoder.encode(entry.content)
        : new Uint8Array(entry.content);

    const crc = computeCrc32(rawBytes);
    const { dosTime, dosDate } = encodeDosTimeDate(entry.modifiedAt || defaultDate);

    let method = 0; // STORE
    let payloadBytes: Uint8Array = rawBytes;

    if (mode === 'deflate' && rawBytes.byteLength > 0) {
      const deflated = await compressDeflateRaw(rawBytes);
      if (deflated && deflated.byteLength < rawBytes.byteLength) {
        method = 8; // DEFLATE
        payloadBytes = deflated;
      }
    }

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.byteLength);
    const lhv = new DataView(localHeader.buffer);
    lhv.setUint32(0, 0x04034b50, true); // Local file header signature
    lhv.setUint16(4, 20, true); // Version needed to extract (2.0)
    lhv.setUint16(6, 0x0800, true); // UTF-8 filename flag (bit 11)
    lhv.setUint16(8, method, true); // Compression method (0 = STORE, 8 = DEFLATE)
    lhv.setUint16(10, dosTime, true);
    lhv.setUint16(12, dosDate, true);
    lhv.setUint32(14, crc, true);
    lhv.setUint32(18, payloadBytes.byteLength, true);
    lhv.setUint32(22, rawBytes.byteLength, true);
    lhv.setUint16(26, nameBytes.byteLength, true);
    lhv.setUint16(28, 0, true); // Extra field length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, payloadBytes);

    // Central Directory File Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.byteLength);
    const chv = new DataView(centralHeader.buffer);
    chv.setUint32(0, 0x02014b50, true); // Central directory header signature
    chv.setUint16(4, 0x0314, true); // Version made by: Unix (3) + PKZIP 2.0 (20)
    chv.setUint16(6, 20, true); // Version needed to extract (2.0)
    chv.setUint16(8, 0x0800, true); // UTF-8 filename flag
    chv.setUint16(10, method, true);
    chv.setUint16(12, dosTime, true);
    chv.setUint16(14, dosDate, true);
    chv.setUint32(16, crc, true);
    chv.setUint32(20, payloadBytes.byteLength, true);
    chv.setUint32(24, rawBytes.byteLength, true);
    chv.setUint16(28, nameBytes.byteLength, true);
    chv.setUint16(30, 0, true); // Extra field length
    chv.setUint16(32, 0, true); // File comment length
    chv.setUint16(34, 0, true); // Disk number start
    chv.setUint16(36, 0, true); // Internal file attributes
    chv.setUint32(38, 0o100644 << 16, true); // External file attributes (rw-r--r--)
    chv.setUint32(42, localOffset, true); // Relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    centralSize += centralHeader.byteLength;
    localOffset += localHeader.byteLength + payloadBytes.byteLength;
  }

  const entryCount = centralParts.length;

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const eocdv = new DataView(eocd.buffer);
  eocdv.setUint32(0, 0x06054b50, true); // EOCD signature
  eocdv.setUint16(4, 0, true); // Disk number
  eocdv.setUint16(6, 0, true); // Disk where central directory starts
  eocdv.setUint16(8, entryCount, true); // Records on this disk
  eocdv.setUint16(10, entryCount, true); // Total records
  eocdv.setUint32(12, centralSize, true); // Size of central directory
  eocdv.setUint32(16, localOffset, true); // Offset of central directory
  eocdv.setUint16(20, 0, true); // Comment length

  const totalSize = localOffset + centralSize + eocd.byteLength;
  const output = new Uint8Array(totalSize);
  let cursor = 0;

  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.byteLength;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.byteLength;
  }
  output.set(eocd, cursor);

  return output;
}

/**
 * Parses Central Directory metadata of a PKZIP archive (for integrity verification & tests).
 */
export function parseZipEntries(zipBytes: Uint8Array): ParsedZipEntryMeta[] {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  if (zipBytes.byteLength < 22) return [];

  // Find EOCD signature from the end (no comment -> byteLength - 22)
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBytes.byteLength - 65557);
  for (let pos = zipBytes.byteLength - 22; pos >= minOffset; pos -= 1) {
    if (view.getUint32(pos, true) === 0x06054b50) {
      eocdOffset = pos;
      break;
    }
  }
  if (eocdOffset < 0) return [];

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const items: ParsedZipEntryMeta[] = [];
  let cursor = cdOffset;
  for (let i = 0; i < totalEntries; i += 1) {
    if (cursor + 46 > zipBytes.byteLength) break;
    if (view.getUint32(cursor, true) !== 0x02014b50) break;

    const flags = view.getUint16(cursor + 8, true);
    const compressionMethod = view.getUint16(cursor + 10, true);
    const crc32 = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const nameSlice = zipBytes.subarray(cursor + 46, cursor + 46 + nameLen);
    items.push({
      path: textDecoder.decode(nameSlice),
      compressionMethod,
      crc32,
      compressedSize,
      uncompressedSize,
      utf8Flag: (flags & 0x0800) !== 0,
      localHeaderOffset,
    });

    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return items;
}

/**
 * Extracts and verifies CRC-32 of a specific file inside a PKZIP buffer (used in tests & QA).
 */
export async function extractZipEntryText(
  zipBytes: Uint8Array,
  targetPath: string
): Promise<string | null> {
  const entries = parseZipEntries(zipBytes);
  const entry = entries.find((e) => e.path === targetPath);
  if (!entry) return null;

  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  const lh = entry.localHeaderOffset;
  if (view.getUint32(lh, true) !== 0x04034b50) {
    throw new Error(`Invalid local file header signature for ${targetPath}`);
  }
  const nameLen = view.getUint16(lh + 26, true);
  const extraLen = view.getUint16(lh + 28, true);
  const dataStart = lh + 30 + nameLen + extraLen;
  const compressed = zipBytes.subarray(dataStart, dataStart + entry.compressedSize);

  const raw =
    entry.compressionMethod === 8
      ? await decompressDeflateRaw(compressed)
      : entry.compressionMethod === 0
        ? compressed
        : null;

  if (!raw) {
    throw new Error(`Unsupported compression method ${entry.compressionMethod}`);
  }

  const actualCrc = computeCrc32(raw);
  if (actualCrc !== entry.crc32) {
    throw new Error(`CRC-32 mismatch for ${targetPath}: expected ${entry.crc32}, got ${actualCrc}`);
  }

  return textDecoder.decode(raw);
}
