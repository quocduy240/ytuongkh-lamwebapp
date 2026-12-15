/**
 * Local & Preview Full-Stack Entrypoint (Port 3000)
 * Bridges Express requests to the exact same Web Standard Edge Core used by Cloudflare Workers,
 * mounting Vite middleware in development and serving dist/ in production.
 *
 * Fast-boot architecture: binds port 3000 immediately (< 250ms) and lazily warms up Vite + Edge
 * modules in parallel so cold container restarts never hit dev-server startup timeouts.
 */

import 'dotenv/config';
import express, {
  type NextFunction,
  type Request as ExpressRequest,
  type Response as ExpressResponse,
} from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';

import type { EdgeEnv } from './src/edge/router.ts';
import type { R2BucketLike } from './src/services/agent/agentClient.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const LOCAL_R2_READY_DIR = path.resolve(process.cwd(), 'r2_ready_webp');
const LOCAL_R2_UPLOAD_DIR = path.resolve(process.cwd(), '.data', 'r2');

const FALLBACK_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
};

function resolveContainedPath(rootDir: string, key: string): string | null {
  const cleanKey = key.replace(/^\/+/, '');
  if (!cleanKey || cleanKey.includes('..') || cleanKey.includes('\0')) return null;
  const target = path.resolve(rootDir, cleanKey);
  if (!target.startsWith(rootDir + path.sep)) return null;
  return target;
}

function guessMediaContentType(key: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'application/octet-stream';
}

function createLocalR2DiskAdapter(): R2BucketLike {
  return {
    async put(key, value) {
      const target = resolveContainedPath(LOCAL_R2_UPLOAD_DIR, key);
      if (!target) throw new Error('Invalid R2 key');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (typeof value === 'string') {
        fs.writeFileSync(target, value, 'utf-8');
      } else if (value instanceof Uint8Array) {
        fs.writeFileSync(target, Buffer.from(value));
      } else if (value instanceof ArrayBuffer) {
        fs.writeFileSync(target, Buffer.from(value));
      } else {
        const reader = value.getReader();
        const chunks: Uint8Array[] = [];
        while (true) {
          const { done, value: chunk } = await reader.read();
          if (done) break;
          if (chunk) chunks.push(chunk);
        }
        fs.writeFileSync(target, Buffer.concat(chunks));
      }
      return { key };
    },
    async get(key) {
      const candidates = [
        resolveContainedPath(LOCAL_R2_UPLOAD_DIR, key),
        resolveContainedPath(LOCAL_R2_READY_DIR, key),
      ];
      for (const filePath of candidates) {
        if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          const buf = fs.readFileSync(filePath);
          const contentType = guessMediaContentType(key);
          return {
            text: async () => buf.toString('utf-8'),
            arrayBuffer: async () =>
              buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
            httpMetadata: { contentType },
          };
        }
      }
      return null;
    },
  };
}

const LOCAL_R2_ADAPTER = createLocalR2DiskAdapter();

function createLocalMemoryKvAdapter(): NonNullable<EdgeEnv['CORE_CACHE_KV']> {
  const store = new Map<string, { value: string; expiresAt: number | null }>();
  return {
    async get(key: string) {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },
    async put(key: string, value: string, options?: { expirationTtl?: number }) {
      const ttlSec = options?.expirationTtl;
      const expiresAt =
        typeof ttlSec === 'number' && Number.isFinite(ttlSec) && ttlSec > 0
          ? Date.now() + ttlSec * 1000
          : null;
      store.set(key, { value, expiresAt });
    },
    async delete(key: string) {
      store.delete(key);
    },
  };
}

const LOCAL_KV_ADAPTER = createLocalMemoryKvAdapter();

interface LoadedEdgeModules {
  createCloudflareD1RestAdapter: typeof import('./src/edge/cloudflareDb.ts').createCloudflareD1RestAdapter;
  handleEdgeApiRequest: typeof import('./src/edge/router.ts').handleEdgeApiRequest;
  serveDynamicLlmsTxt: typeof import('./src/edge/router.ts').serveDynamicLlmsTxt;
  serveDynamicRobotsTxt: typeof import('./src/edge/router.ts').serveDynamicRobotsTxt;
  serveDynamicSitemapXml: typeof import('./src/edge/router.ts').serveDynamicSitemapXml;
  buildSecurityHeaders: typeof import('./src/edge/security.ts').buildSecurityHeaders;
  getLocalD1SqliteAdapter: typeof import('./src/server/localD1Sqlite.ts').getLocalD1SqliteAdapter;
}

let edgeModulesPromise: Promise<LoadedEdgeModules> | null = null;
let cachedBuildSecurityHeaders: LoadedEdgeModules['buildSecurityHeaders'] | null = null;

function loadEdgeModules(): Promise<LoadedEdgeModules> {
  if (!edgeModulesPromise) {
    edgeModulesPromise = Promise.all([
      import('./src/edge/cloudflareDb.ts'),
      import('./src/edge/router.ts'),
      import('./src/edge/security.ts'),
      import('./src/server/localD1Sqlite.ts'),
    ])
      .then(([dbMod, routerMod, secMod, sqliteMod]) => {
        cachedBuildSecurityHeaders = secMod.buildSecurityHeaders;
        return {
          createCloudflareD1RestAdapter: dbMod.createCloudflareD1RestAdapter,
          handleEdgeApiRequest: routerMod.handleEdgeApiRequest,
          serveDynamicLlmsTxt: routerMod.serveDynamicLlmsTxt,
          serveDynamicRobotsTxt: routerMod.serveDynamicRobotsTxt,
          serveDynamicSitemapXml: routerMod.serveDynamicSitemapXml,
          buildSecurityHeaders: secMod.buildSecurityHeaders,
          getLocalD1SqliteAdapter: sqliteMod.getLocalD1SqliteAdapter,
        };
      })
      .catch((err) => {
        edgeModulesPromise = null;
        throw err;
      });
  }
  return edgeModulesPromise;
}

function getRuntimeEnv(mods: LoadedEdgeModules): EdgeEnv {
  const cfAccountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const cfApiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const cfD1Id = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();

  const useRemoteD1 = Boolean(cfAccountId && cfApiToken && cfD1Id);
  const coreDb = useRemoteD1
    ? mods.createCloudflareD1RestAdapter(cfAccountId, cfApiToken, cfD1Id)
    : mods.getLocalD1SqliteAdapter();

  return {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    ENCRYPTION_MASTER_KEY: process.env.ENCRYPTION_MASTER_KEY,
    WEBHOOK_URL: process.env.WEBHOOK_URL,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    GITHUB_TOKEN: process.env.GITHUB_TOKEN,
    CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN,
    CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID,
    CLOUDFLARE_ZONE_ID: process.env.CLOUDFLARE_ZONE_ID,
    CLOUDFLARE_D1_DATABASE_ID: process.env.CLOUDFLARE_D1_DATABASE_ID,
    VERIFY_SIGNING_SECRET: process.env.VERIFY_SIGNING_SECRET,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    VIETQR_WEBHOOK_SECRET: process.env.VIETQR_WEBHOOK_SECRET,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853',
    APP_URL: process.env.APP_URL || 'https://ytuongkh.duyvo.win',
    RUNTIME_NAME: 'node-express',
    CORE_DB: coreDb,
    CORE_DB_MODE: useRemoteD1 ? 'cloudflare-d1-rest' : 'local-d1-sqlite',
    CORE_CACHE_KV: LOCAL_KV_ADAPTER,
    R2: LOCAL_R2_ADAPTER,
  };
}

function toWebRequest(req: ExpressRequest): Request {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || `localhost:${PORT}`;
  const fullUrl = `${protocol}://${host}${req.originalUrl}`;

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') {
      headers.set(key, value);
    } else if (Array.isArray(value)) {
      headers.set(key, value.join(', '));
    }
  }

  const method = req.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const rawBody =
    hasBody && req.body !== undefined
      ? typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body)
      : undefined;

  return new Request(fullUrl, {
    method,
    headers,
    body: rawBody,
  });
}

async function sendWebResponse(webResponse: Response, res: ExpressResponse): Promise<void> {
  res.status(webResponse.status);
  webResponse.headers.forEach((val, key) => {
    res.setHeader(key, val);
  });

  const contentType = webResponse.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream') && webResponse.body) {
    res.flushHeaders?.();
    const reader = webResponse.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
    } finally {
      reader.releaseLock();
      res.end();
    }
    return;
  }

  if (
    contentType.startsWith('image/') ||
    contentType.includes('application/octet-stream')
  ) {
    const buf = Buffer.from(await webResponse.arrayBuffer());
    res.send(buf);
    return;
  }

  const text = await webResponse.text();
  res.send(text);
}

async function bridgeExpressToEdge(req: ExpressRequest, res: ExpressResponse): Promise<void> {
  try {
    const mods = await loadEdgeModules();
    const webResponse = await mods.handleEdgeApiRequest(toWebRequest(req), getRuntimeEnv(mods));
    await sendWebResponse(webResponse, res);
  } catch (error) {
    console.error('[server] Edge API bridge error:', error);
    if (!res.headersSent) {
      res.status(500).json({ ok: false, error: 'Internal edge gateway error' });
    }
  }
}

function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '15mb' }));

  // Mount dynamic SEO /robots.txt and /sitemap.xml identical to Cloudflare Workers Edge
  app.get('/robots.txt', (req, res) => {
    void loadEdgeModules()
      .then((mods) => mods.serveDynamicRobotsTxt(toWebRequest(req), getRuntimeEnv(mods)))
      .then((r) => sendWebResponse(r, res))
      .catch((error) => {
        console.error('[server] robots.txt error:', error);
        if (!res.headersSent) res.status(500).type('text/plain').send('User-agent: *\nAllow: /\n');
      });
  });

  app.get('/sitemap.xml', (req, res) => {
    void loadEdgeModules()
      .then((mods) => mods.serveDynamicSitemapXml(toWebRequest(req), getRuntimeEnv(mods)))
      .then((r) => sendWebResponse(r, res))
      .catch((error) => {
        console.error('[server] sitemap.xml error:', error);
        if (!res.headersSent) res.status(500).type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
      });
  });

  app.get('/llms.txt', (req, res) => {
    void loadEdgeModules()
      .then((mods) => mods.serveDynamicLlmsTxt(toWebRequest(req), getRuntimeEnv(mods)))
      .then((r) => sendWebResponse(r, res))
      .catch((error) => {
        console.error('[server] llms.txt error:', error);
        if (!res.headersSent) res.status(500).type('text/plain').send('# DemoWeb0đ\n');
      });
  });

  // Mount unified /api/* Edge Gateway routes
  app.all('/api/*', (req, res) => {
    void bridgeExpressToEdge(req, res);
  });

  // Apply non-API security headers (keeping iframe preview compatible)
  app.use((_req, res, next) => {
    const headers = cachedBuildSecurityHeaders
      ? cachedBuildSecurityHeaders(false)
      : FALLBACK_SECURITY_HEADERS;
    for (const [k, v] of Object.entries(headers)) {
      if (k !== 'Content-Security-Policy' || IS_PROD) {
        res.setHeader(k, v);
      }
    }
    next();
  });

  if (!IS_PROD) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';

    // When HMR is explicitly disabled, serve a safe no-op @vite/client module
    // so Vite 8 does not attempt a failing WebSocket connection to port 24678.
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript; charset=utf-8');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  if (style.textContent !== content) style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay {}
`);
      });
    }

    // Lazily initialize Vite in middlewareMode so port 3000 opens immediately on cold boot.
    // Any incoming frontend request seamlessly awaits vitePromise before delegating.
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: hmrDisabled ? false : { server: httpServer },
          watch: hmrDisabled ? null : {},
        },
        appType: 'spa',
      })
    );

    app.use((req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
      vitePromise
        .then((vite) => {
          vite.middlewares(req, res, next);
        })
        .catch((err) => {
          console.error('[server] Vite middleware initialization error:', err);
          if (!res.headersSent) {
            res.status(500).send('Development bundler failed to initialize.');
          }
        });
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
    // Pre-warm Edge modules in the background immediately after port 3000 is open
    void loadEdgeModules().catch((err) => {
      console.error('[server] Background edge module warmup failed:', err);
    });
  });
}

try {
  startServer();
} catch (error) {
  console.error('[server] Fatal startup error:', error);
  process.exit(1);
}
