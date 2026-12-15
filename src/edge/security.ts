/**
 * Multi-Layer Edge Security Module
 * - Security Headers (CSP, HSTS, COOP for Firebase Auth Popup, Referrer-Policy, Permissions-Policy)
 * - Strict Origin-allowlisted CORS helper (never wildcard on authenticated routes)
 * - Anti-AI-Scraper / Automated Bot Filter
 * - Sliding-Window Rate Limiter
 * - Safe Outbound Webhook URL Validator (Host Allowlist & Private-Network Guard)
 * - Cloudflare Turnstile Verification
 * - Firebase Admin ID Token Verification via Google JWKS (Web Crypto RS256)
 */

export const BOOTSTRAP_ADMIN_EMAILS = [
  'duyvothucduong@gmail.com',
  'quocduy240@gmail.com',
] as const;

const AUTHORIZED_ADMIN_EMAILS = new Set<string>(BOOTSTRAP_ADMIN_EMAILS);
const DYNAMIC_ADMINS_KV_KEY = 'security:dynamic_admins:v1';

interface KvLikeForSecurity {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
}

let dynamicAdminCache: { emails: string[]; expiresAt: number } | null = null;

export async function loadDynamicAdminEmails(
  kv?: KvLikeForSecurity | null
): Promise<{ bootstrap: string[]; dynamic: string[]; effective: string[] }> {
  const bootstrap = [...BOOTSTRAP_ADMIN_EMAILS];
  const now = Date.now();
  if (dynamicAdminCache && dynamicAdminCache.expiresAt > now) {
    const effective = Array.from(new Set([...bootstrap, ...dynamicAdminCache.emails]));
    return { bootstrap, dynamic: dynamicAdminCache.emails, effective };
  }

  let dynamic: string[] = [];
  if (kv) {
    try {
      const raw = await kv.get(DYNAMIC_ADMINS_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          dynamic = parsed
            .filter((item): item is string => typeof item === 'string')
            .map((e) => e.trim().toLowerCase())
            .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
            .slice(0, 25);
        }
      }
    } catch {
      dynamic = [];
    }
  }

  dynamicAdminCache = { emails: dynamic, expiresAt: now + 60_000 };
  const effective = Array.from(new Set([...bootstrap, ...dynamic]));
  return { bootstrap, dynamic, effective };
}

export async function saveDynamicAdminEmails(
  kv: KvLikeForSecurity | null | undefined,
  emails: string[]
): Promise<{ bootstrap: string[]; dynamic: string[]; effective: string[]; persistedToKv: boolean }> {
  const clean = Array.from(
    new Set(
      emails
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
        .filter((e) => !AUTHORIZED_ADMIN_EMAILS.has(e))
    )
  ).slice(0, 25);

  dynamicAdminCache = { emails: clean, expiresAt: Date.now() + 60_000 };
  let persistedToKv = false;
  if (kv) {
    try {
      await kv.put(DYNAMIC_ADMINS_KV_KEY, JSON.stringify(clean));
      persistedToKv = true;
    } catch {
      persistedToKv = false;
    }
  }
  const bootstrap = [...BOOTSTRAP_ADMIN_EMAILS];
  return {
    bootstrap,
    dynamic: clean,
    effective: Array.from(new Set([...bootstrap, ...clean])),
    persistedToKv,
  };
}

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export const DEFAULT_ALLOWED_WEBHOOK_HOSTS = [
  'script.google.com',
  'script.googleusercontent.com',
  'hook.eu2.make.com',
  'hook.us1.make.com',
  'hooks.zapier.com',
];

// AI Training scrapers & raw automation clients (blocked on HTML + API)
const AI_SCRAPER_PATTERNS = [
  'gptbot',
  'claude-web',
  'anthropic-ai',
  'ccbot',
  'bytespider',
  'google-extended',
  'amazonbot',
  'applebot-extended',
  'meta-externalagent',
  'scrapy',
  'python-requests',
  'aiohttp',
  'go-http-client',
  'curl/',
  'wget/',
];

// AI Search & citation bots (allowed on public GET pages/llms.txt/sitemap, blocked on mutating API routes)
export const AI_SEARCH_BOT_PATTERNS = [
  'oai-searchbot',
  'chatgpt-user',
  'perplexitybot',
  'claudebot',
] as const;

interface RateWindow {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateWindow>();
const submissionCooldownMap = new Map<string, number>();

interface JwksCacheEntry {
  keys: JsonWebKey[];
  expiresAt: number;
}

let jwksCache: JwksCacheEntry | null = null;

export function buildSecurityHeaders(isApiRoute: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  };

  if (isApiRoute) {
    headers['Cache-Control'] = 'no-store, max-age=0';
    headers['X-Robots-Tag'] = 'noindex, nofollow, noarchive';
  } else {
    // Allow Firebase Auth Google Sign-In popup to communicate back on ytuongkh.duyvo.win
    headers['Cross-Origin-Opener-Policy'] = 'same-origin-allow-popups';
    headers['Content-Security-Policy'] = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://apis.google.com https://accounts.google.com https://www.gstatic.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://phantichwebsite.duyvo.win https://*.googleapis.com https://*.googleusercontent.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com https://apis.google.com https://www.gstatic.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://script.google.com https://script.googleusercontent.com https://challenges.cloudflare.com",
      "frame-src 'self' https:",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; ');
  }

  return headers;
}

export function buildCorsHeaders(
  request: Request,
  configuredAppUrl?: string
): Record<string, string> {
  const origin = request.headers.get('origin');
  if (!origin) return {};

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return {};
  }

  const host = parsedOrigin.hostname.toLowerCase();
  const allowedHosts = new Set<string>([
    'ytuongkh.duyvo.win',
    'www.ytuongkh.duyvo.win',
    'localhost',
    '127.0.0.1',
  ]);

  if (configuredAppUrl) {
    try {
      allowedHosts.add(new URL(configuredAppUrl).hostname.toLowerCase());
    } catch {
      // Ignore malformed APP_URL
    }
  }

  const isAllowed =
    allowedHosts.has(host) ||
    host.endsWith('.duyvo.win') ||
    host.endsWith('.workers.dev') ||
    host.endsWith('.run.app');

  if (!isAllowed) {
    return {};
  }

  return {
    'Access-Control-Allow-Origin': parsedOrigin.origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Cron-Secret',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function detectAiScraperOrBot(
  userAgent: string | null,
  options?: { blockAiSearchBots?: boolean }
): {
  blocked: boolean;
  matchedSignature: string | null;
} {
  if (!userAgent || userAgent.trim().length < 6) {
    return { blocked: true, matchedSignature: 'empty-user-agent' };
  }
  const lower = userAgent.toLowerCase();
  for (const sig of AI_SCRAPER_PATTERNS) {
    if (lower.includes(sig)) {
      return { blocked: true, matchedSignature: sig };
    }
  }
  if (options?.blockAiSearchBots) {
    for (const sig of AI_SEARCH_BOT_PATTERNS) {
      if (lower.includes(sig)) {
        return { blocked: true, matchedSignature: sig };
      }
    }
  }
  return { blocked: false, matchedSignature: null };
}

export function checkSlidingWindowRateLimit(
  clientKey: string,
  maxRequestsPerMinute: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const limit = Math.max(3, Math.min(300, maxRequestsPerMinute || 20));
  const now = Date.now();
  const windowMs = 60_000;
  const cutoff = now - windowMs;

  const bucket = rateBuckets.get(clientKey) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] || now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(clientKey, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  rateBuckets.set(clientKey, bucket);

  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.timestamps.every((ts) => ts <= cutoff)) {
        rateBuckets.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function checkSubmissionCooldown(
  keys: string[],
  cooldownHours: number
): { allowed: boolean; retryAfterSeconds: number } {
  const hours = Math.max(0, Math.min(168, Number(cooldownHours) || 0));
  if (hours <= 0 || keys.length === 0) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const now = Date.now();
  let maxRemainingMs = 0;

  for (const key of keys) {
    if (!key) continue;
    const expiresAt = submissionCooldownMap.get(key);
    if (expiresAt) {
      if (expiresAt > now) {
        maxRemainingMs = Math.max(maxRemainingMs, expiresAt - now);
      } else {
        submissionCooldownMap.delete(key);
      }
    }
  }

  if (maxRemainingMs > 0) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(maxRemainingMs / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordSubmissionCooldown(keys: string[], cooldownHours: number): void {
  const hours = Math.max(0, Math.min(168, Number(cooldownHours) || 0));
  if (hours <= 0 || keys.length === 0) return;

  const now = Date.now();
  const expiresAt = now + hours * 3600 * 1000;

  for (const key of keys) {
    if (!key) continue;
    submissionCooldownMap.set(key, expiresAt);
  }

  if (submissionCooldownMap.size > 2000) {
    for (const [k, exp] of submissionCooldownMap.entries()) {
      if (exp <= now) {
        submissionCooldownMap.delete(k);
      }
    }
  }
}

export function extractClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return 'local-client';
}

export function validateSafeWebhookUrl(
  rawUrl: string,
  allowedHosts?: string[]
): { valid: boolean; reason?: string; parsedUrl?: URL } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Webhook URL is empty.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Webhook URL must use HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const blockedPatterns = [
    /^localhost$/,
    /\.localhost$/,
    /^127\./,
    /^0\./,
    /^::1?$/,
    /^fc[0-9a-f]{2}:/,
    /^fd[0-9a-f]{2}:/,
    /^fe80:/,
    /^::ffff:(?:127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[0-1])\.)/,
    /^169\.254\./,
    /^10\./,
    /^192\.168\./,
    /^172\.(1[6-9]|2\d|3[0-1])\./,
    /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./,
    /\.internal$/,
    /\.local$/,
  ];

  if (blockedPatterns.some((re) => re.test(host))) {
    return { valid: false, reason: 'Private or loopback hostnames are not permitted.' };
  }

  const effectiveAllow =
    Array.isArray(allowedHosts) && allowedHosts.length > 0
      ? allowedHosts.map((h) => h.trim().toLowerCase()).filter(Boolean)
      : DEFAULT_ALLOWED_WEBHOOK_HOSTS;

  if (effectiveAllow.length > 0) {
    const matched = effectiveAllow.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
    if (!matched) {
      return {
        valid: false,
        reason: `Host "${host}" is not in the permitted webhook allowlist.`,
      };
    }
  }

  return { valid: true, parsedUrl: parsed };
}

export async function verifyTurnstileToken(
  token: string,
  secretKey: string,
  remoteIp?: string
): Promise<{ success: boolean; errorCodes?: string[] }> {
  if (!secretKey.trim()) {
    return { success: true };
  }
  if (!token.trim()) {
    return { success: false, errorCodes: ['missing-input-response'] };
  }

  const form = new URLSearchParams();
  form.set('secret', secretKey.trim());
  form.set('response', token.trim());
  if (remoteIp && remoteIp !== 'local-client') {
    form.set('remoteip', remoteIp);
  }

  const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  if (!resp.ok) {
    return { success: false, errorCodes: ['turnstile-unreachable'] };
  }

  const data = (await resp.json()) as { success?: boolean; 'error-codes'?: string[] };
  return {
    success: Boolean(data.success),
    errorCodes: data['error-codes'],
  };
}

function base64UrlDecodeToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtPart<T>(segment: string): T {
  const bytes = base64UrlDecodeToBytes(segment);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

async function fetchGoogleJwks(): Promise<JsonWebKey[]> {
  const now = Date.now();
  if (jwksCache && jwksCache.expiresAt > now) {
    return jwksCache.keys;
  }

  const resp = await fetch(GOOGLE_JWKS_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public signing keys.');
  }

  const body = (await resp.json()) as { keys?: JsonWebKey[] };
  const keys = body.keys || [];
  jwksCache = {
    keys,
    expiresAt: now + 30 * 60 * 1000,
  };
  return keys;
}

export interface VerifiedAdminClaims {
  uid: string;
  email: string;
}

export interface VerifiedUserClaims {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'member';
}

export async function verifyFirebaseUserBearer(
  authHeader: string | null,
  expectedProjectId: string,
  kv?: KvLikeForSecurity | null
): Promise<{ ok: true; user: VerifiedUserClaims } | { ok: false; error: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'Missing Authorization Bearer token.' };
  }

  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, error: 'Malformed Google/Firebase ID token.' };
  }

  try {
    const header = decodeJwtPart<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeJwtPart<{
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
    }>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) {
      return { ok: false, error: 'Unsupported token signing algorithm.' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) {
      return { ok: false, error: 'Session token expired.' };
    }

    const projectId = expectedProjectId || 'gen-lang-client-0128606853';
    if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) {
      return { ok: false, error: 'Token project audience mismatch.' };
    }

    const email = (payload.email || '').toLowerCase();
    if (!payload.email_verified || !email || !payload.sub) {
      return { ok: false, error: 'Verified Google account required.' };
    }

    const keys = await fetchGoogleJwks();
    const matchedJwk = keys.find((k) => (k as JsonWebKey & { kid?: string }).kid === header.kid);
    if (!matchedJwk) {
      return { ok: false, error: 'Signing key not recognized.' };
    }

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      matchedJwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signatureBytes = base64UrlDecodeToBytes(parts[2]);
    const verified = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signatureBytes as BufferSource,
      signingInput as BufferSource
    );

    if (!verified) {
      return { ok: false, error: 'Invalid ID token signature.' };
    }

    let isAdmin = AUTHORIZED_ADMIN_EMAILS.has(email);
    if (!isAdmin && kv) {
      const dynamicList = await loadDynamicAdminEmails(kv);
      isAdmin = dynamicList.effective.includes(email);
    }

    return {
      ok: true,
      user: {
        uid: payload.sub,
        email,
        displayName: (payload.name || email.split('@')[0] || 'Thành viên').slice(0, 120),
        role: isAdmin ? 'admin' : 'member',
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Token verification failed.',
    };
  }
}

export async function verifyFirebaseAdminBearer(
  authHeader: string | null,
  expectedProjectId: string,
  kv?: KvLikeForSecurity | null
): Promise<{ ok: true; admin: VerifiedAdminClaims } | { ok: false; error: string }> {
  const verified = await verifyFirebaseUserBearer(authHeader, expectedProjectId, kv);
  if (!verified.ok) return verified;
  if (verified.user.role !== 'admin') {
    return { ok: false, error: 'Authenticated account is not the authorized Admin.' };
  }
  return {
    ok: true,
    admin: {
      uid: verified.user.uid,
      email: verified.user.email,
    },
  };
}
