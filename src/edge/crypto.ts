/**
 * Platform-Agnostic Web Crypto Module (AES-256-GCM + SHA-256)
 * Runs identically on Cloudflare Workers and Node.js 20+ without Node-only imports.
 */

const ENVELOPE_PREFIX = 'enc:v1:';
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Ephemeral in-memory fallback secret for local preview when ENCRYPTION_MASTER_KEY is unset.
let ephemeralRuntimeSecret: Uint8Array<ArrayBuffer> | null = null;

function getEphemeralSecret(): Uint8Array<ArrayBuffer> {
  if (!ephemeralRuntimeSecret) {
    ephemeralRuntimeSecret = new Uint8Array(new ArrayBuffer(32));
    crypto.getRandomValues(ephemeralRuntimeSecret);
  }
  return ephemeralRuntimeSecret;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(masterSecret?: string): Promise<CryptoKey> {
  const rawMaterial =
    masterSecret && masterSecret.trim().length >= 8
      ? textEncoder.encode(masterSecret.trim())
      : getEphemeralSecret();

  const digest = await crypto.subtle.digest('SHA-256', rawMaterial as BufferSource);
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export function isEncryptedEnvelope(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.startsWith(ENVELOPE_PREFIX);
}

export async function encryptSensitiveValue(
  plaintext: string,
  masterSecret?: string
): Promise<string> {
  const trimmed = plaintext.trim();
  if (!trimmed) return '';
  if (isEncryptedEnvelope(trimmed)) return trimmed;

  const key = await deriveAesKey(masterSecret);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    textEncoder.encode(trimmed)
  );

  return `${ENVELOPE_PREFIX}${bytesToBase64Url(iv)}:${bytesToBase64Url(new Uint8Array(encrypted))}`;
}

export async function decryptSensitiveValue(
  envelope: string,
  masterSecret?: string
): Promise<string> {
  if (!envelope) return '';
  if (!isEncryptedEnvelope(envelope)) return envelope;

  try {
    const payload = envelope.slice(ENVELOPE_PREFIX.length);
    const [ivPart, cipherPart] = payload.split(':');
    if (!ivPart || !cipherPart) return '[Encrypted]';

    const key = await deriveAesKey(masterSecret);
    const iv = base64UrlToBytes(ivPart);
    const cipherBytes = base64UrlToBytes(cipherPart);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipherBytes as BufferSource
    );
    return textDecoder.decode(decrypted);
  } catch {
    return '[Unable to decrypt with current key]';
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', textEncoder.encode(input));
  const bytes = new Uint8Array(hashBuffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hmacSha256Hex(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payload));
  const bytes = new Uint8Array(sigBuffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyHmacSha256Signature(
  payload: string,
  providedSignature: string,
  secret: string
): Promise<boolean> {
  const cleanSecret = secret.trim();
  const cleanSig = providedSignature.trim().replace(/^sha256=/i, '').toLowerCase();
  if (!cleanSecret || !cleanSig || !/^[0-9a-f]{64}$/.test(cleanSig)) {
    return false;
  }
  const expected = await hmacSha256Hex(payload, cleanSecret);
  if (expected.length !== cleanSig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ cleanSig.charCodeAt(i);
  }
  return diff === 0;
}

export function maskPhoneForStorage(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 6) return '******';
  return `${clean.slice(0, 3)}***${clean.slice(-3)}`;
}

export function maskEmailForStorage(email: string): string {
  const clean = email.trim();
  if (!clean) return '';
  const atIndex = clean.indexOf('@');
  if (atIndex <= 1) return '***@***';
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex);
  return `${local.slice(0, 2)}***${domain}`;
}
