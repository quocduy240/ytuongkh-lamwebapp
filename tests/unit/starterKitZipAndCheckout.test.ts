import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildZipArchive,
  computeCrc32,
  extractZipEntryText,
  parseZipEntries,
  sanitizeZipEntryPath,
} from '../../src/edge/zipBuilder.ts';
import { generateStarterKitZip } from '../../src/edge/starterKitDocGenerator.ts';
import {
  DEFAULT_STARTER_KIT_CONFIG,
  normalizeStarterKitConfig,
  type StarterKitSnapshot,
} from '../../src/types/starterKit.ts';
import {
  resetStarterKitMemoryStateForTests,
  saveStarterKitConfig,
} from '../../src/edge/starterKitDb.ts';
import { handleEdgeApiRequest, type EdgeEnv } from '../../src/edge/router.ts';
import { hmacSha256Hex } from '../../src/edge/crypto.ts';
import { detectStarterKitSuccessRoute } from '../../src/utils/appRouteMatcher.ts';

function createMemoryKv(): NonNullable<EdgeEnv['CORE_CACHE_KV']> {
  const store = new Map<string, string>();
  return {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
    async delete(key: string) {
      store.delete(key);
    },
  };
}

const SAMPLE_SNAPSHOT: StarterKitSnapshot = {
  brandName: 'Nha Khoa An Tâm',
  industrySlug: 'nha-khoa',
  industryLabel: 'Nha khoa & Y tế',
  themeId: 'minimal_modern',
  accentHex: '#0F766E',
  tagline: 'Nụ cười chuẩn y khoa & đặt lịch nhanh 30 giây',
  heroHeadline: 'Nha Khoa An Tâm Quận 1',
  heroSubheadline: 'Đội ngũ bác sĩ 15 năm kinh nghiệm, bảng giá minh bạch.',
  city: 'TP.HCM',
  phone: '0987 654 321',
  lang: 'vi',
  sourceRoute: 'demo',
  selectedFeatureIds: ['adv-booking-calendar'],
};

describe('Instant Starter Kit: Pure Web PKZIP Builder & CRC-32', () => {
  it('computes standard IEEE 802.3 CRC-32 accurately', () => {
    const encoder = new TextEncoder();
    expect(computeCrc32(encoder.encode('123456789'))).toBe(0xcbf43926);
  });

  it('sanitizes path traversal attempts cleanly', () => {
    expect(sanitizeZipEntryPath('../../../etc/passwd')).toBe('etc/passwd');
    expect(sanitizeZipEntryPath('/leading\\windows\\path.txt')).toBe('leading/windows/path.txt');
  });

  it('builds valid PKZIP with UTF-8 flag and verifiable CRC-32 in both deflate and store modes', async () => {
    for (const mode of ['deflate', 'store'] as const) {
      const zip = await buildZipArchive(
        [
          { path: 'README_START_HERE.md', content: 'Xin chào DemoWeb0đ — Tiếng Việt UTF-8! '.repeat(20) },
          { path: 'src/config.json', content: JSON.stringify({ ok: true, brand: 'An Tâm' }) },
        ],
        { compressionMode: mode }
      );

      const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
      // Local File Header signature PK\x03\x04
      expect(view.getUint32(0, true)).toBe(0x04034b50);
      // EOCD signature PK\x05\x06 at the end (no comment)
      expect(view.getUint32(zip.byteLength - 22, true)).toBe(0x06054b50);

      const entries = parseZipEntries(zip);
      expect(entries.map((e) => e.path)).toEqual(['README_START_HERE.md', 'src/config.json']);
      expect(entries.every((e) => e.utf8Flag)).toBe(true);

      const readme = await extractZipEntryText(zip, 'README_START_HERE.md');
      expect(readme).toContain('Xin chào DemoWeb0đ — Tiếng Việt UTF-8!');
      const cfgText = await extractZipEntryText(zip, 'src/config.json');
      expect(JSON.parse(cfgText || '{}')).toEqual({ ok: true, brand: 'An Tâm' });
    }
  });
});

describe('Instant Starter Kit: Dynamic Packaging Rules & Playbook Content', () => {
  it('generates full Gmail / AI Studio / GitHub / Cloudflare / Reference-Code guides by default', async () => {
    const bundle = await generateStarterKitZip({
      orderCode: 'KIT-998877',
      snapshot: SAMPLE_SNAPSHOT,
      config: DEFAULT_STARTER_KIT_CONFIG,
    });

    expect(bundle.filename).toBe('demoweb0d-nha-khoa-an-tam-starter-kit.zip');

    const paths = parseZipEntries(bundle.zipBytes).map((e) => e.path);
    expect(paths).toContain('README_START_HERE.md');
    expect(paths).toContain('AI_STUDIO_BUILD_PROMPT.md');
    expect(paths).toContain('CLOUDFLARE_DEPLOY.md');
    expect(paths).toContain('LICENSE_DEMOWEB0D.txt');
    expect(paths).toContain('.github/workflows/deploy-cloudflare.yml');
    expect(paths).toContain('migrations/0001_init.sql');
    expect(paths).toContain('wrangler.jsonc');
    expect(paths).toContain('src/demoConfig.json');

    const readme = (await extractZipEntryText(bundle.zipBytes, 'README_START_HERE.md')) || '';
    expect(readme).toContain('Gmail');
    expect(readme).toContain('Google AI Studio');
    expect(readme).toContain('GitHub');
    expect(readme).toContain('Cloudflare');
    expect(readme).toContain('?ref=demoweb0d');
    expect(readme).toContain('Namecheap');
    expect(readme).toContain('KIT10-KIT-998877');

    // sanitizeClientPhoneInZip defaults to true -> real phone must be masked
    const demoConfigRaw = (await extractZipEntryText(bundle.zipBytes, 'src/demoConfig.json')) || '{}';
    const demoConfig = JSON.parse(demoConfigRaw);
    expect(demoConfig.phone).toBe('090x xxx xxx');

    // Default worker_d1_kv has D1 & KV, no R2
    const wrangler = (await extractZipEntryText(bundle.zipBytes, 'wrangler.jsonc')) || '';
    expect(wrangler).toContain('"d1_databases"');
    expect(wrangler).toContain('"kv_namespaces"');
    expect(wrangler).not.toContain('"r2_buckets"');
  });

  it('dynamically changes ZIP files when Admin updates packagingRules', async () => {
    const customConfig = normalizeStarterKitConfig({
      ...DEFAULT_STARTER_KIT_CONFIG,
      zipFilenamePrefix: 'vipstudio',
      zipNamingPattern: '{prefix}-{orderCode}-{brandSlug}.zip',
      packagingRules: {
        ...DEFAULT_STARTER_KIT_CONFIG.packagingRules,
        compressionMode: 'store',
        cfBindingsPreset: 'minimal_worker',
        includeGitHubActionsCi: false,
        includeAiStudioPrompt: false,
        includeCommercialLicense: false,
        sanitizeClientPhoneInZip: false,
        extraEnvVars: [
          { key: 'CUSTOM_CRM_KEY', sampleValue: 'demo_val', commentVi: 'Khóa CRM nội bộ' },
        ],
      },
    });

    const bundle = await generateStarterKitZip({
      orderCode: 'KIT-TEST01',
      snapshot: SAMPLE_SNAPSHOT,
      config: customConfig,
    });

    expect(bundle.filename).toBe('vipstudio-kit-test01-nha-khoa-an-tam.zip');

    const paths = parseZipEntries(bundle.zipBytes).map((e) => e.path);
    expect(paths).not.toContain('.github/workflows/deploy-cloudflare.yml');
    expect(paths).not.toContain('AI_STUDIO_BUILD_PROMPT.md');
    expect(paths).not.toContain('LICENSE_DEMOWEB0D.txt');
    expect(paths).not.toContain('migrations/0001_init.sql');

    const wrangler = (await extractZipEntryText(bundle.zipBytes, 'wrangler.jsonc')) || '';
    expect(wrangler).not.toContain('"d1_databases"');
    expect(wrangler).not.toContain('"r2_buckets"');

    const envExample = (await extractZipEntryText(bundle.zipBytes, '.env.example')) || '';
    expect(envExample).toContain('CUSTOM_CRM_KEY="demo_val"');

    const demoConfigRaw = (await extractZipEntryText(bundle.zipBytes, 'src/demoConfig.json')) || '{}';
    expect(JSON.parse(demoConfigRaw).phone).toBe('0987 654 321');
  });

  it('includes R2 bindings when cfBindingsPreset is fullstack_d1_kv_r2', async () => {
    const fullConfig = normalizeStarterKitConfig({
      ...DEFAULT_STARTER_KIT_CONFIG,
      packagingRules: {
        ...DEFAULT_STARTER_KIT_CONFIG.packagingRules,
        cfBindingsPreset: 'fullstack_d1_kv_r2',
      },
    });

    const bundle = await generateStarterKitZip({
      orderCode: 'KIT-FULLR2',
      snapshot: SAMPLE_SNAPSHOT,
      config: fullConfig,
    });

    const wrangler = (await extractZipEntryText(bundle.zipBytes, 'wrangler.jsonc')) || '';
    expect(wrangler).toContain('"d1_databases"');
    expect(wrangler).toContain('"kv_namespaces"');
    expect(wrangler).toContain('"r2_buckets"');
  });
});

describe('Instant Starter Kit: Edge API Kill Switch, Payment Guard & Admin Auth', () => {
  let kv: NonNullable<EdgeEnv['CORE_CACHE_KV']>;
  let env: EdgeEnv;

  beforeEach(() => {
    resetStarterKitMemoryStateForTests();
    kv = createMemoryKv();
    env = {
      APP_URL: 'https://ytuongkh.duyvo.win',
      CORE_CACHE_KV: kv,
      STRIPE_WEBHOOK_SECRET: 'whsec_test_starter_kit_secret_123456',
    };
  });

  const browserHeaders = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    'Content-Type': 'application/json',
  };

  it('enforces Master Kill Switch (403 on checkout when disabled)', async () => {
    await saveStarterKitConfig(env, null, { ...DEFAULT_STARTER_KIT_CONFIG, enabled: false }, 'test');

    const pubRes = await handleEdgeApiRequest(
      new Request('https://ytuongkh.duyvo.win/api/starter-kit/public-config', {
        headers: { 'User-Agent': browserHeaders['User-Agent'] },
      }),
      env
    );
    expect(pubRes.status).toBe(200);
    const pubJson = (await pubRes.json()) as { config: { enabled: boolean } };
    expect(pubJson.config.enabled).toBe(false);

    const checkoutRes = await handleEdgeApiRequest(
      new Request('https://ytuongkh.duyvo.win/api/starter-kit/checkout', {
        method: 'POST',
        headers: browserHeaders,
        body: JSON.stringify({
          paymentProvider: 'vietqr',
          customerEmail: 'buyer@example.com',
          snapshot: SAMPLE_SNAPSHOT,
        }),
      }),
      env
    );
    expect(checkoutRes.status).toBe(403);
    const errJson = (await checkoutRes.json()) as { code?: string };
    expect(errJson.code).toBe('STARTER_KIT_DISABLED');
  });

  it('blocks ZIP download when order is pending, then unlocks after valid Stripe Webhook HMAC', async () => {
    // 1. Create pending order
    const checkoutRes = await handleEdgeApiRequest(
      new Request('https://ytuongkh.duyvo.win/api/starter-kit/checkout', {
        method: 'POST',
        headers: browserHeaders,
        body: JSON.stringify({
          paymentProvider: 'vietqr',
          customerEmail: 'client@example.com',
          snapshot: SAMPLE_SNAPSHOT,
        }),
      }),
      env
    );
    expect(checkoutRes.status).toBe(200);
    const orderData = (await checkoutRes.json()) as {
      orderId: string;
      orderCode: string;
      downloadToken: string;
      vietQrUrl: string;
    };
    expect(orderData.downloadToken).toMatch(/^skt_/);
    expect(orderData.vietQrUrl).toContain('img.vietqr.io');

    // 2. Attempting download before paid MUST return 403
    const blockedRes = await handleEdgeApiRequest(
      new Request(
        `https://ytuongkh.duyvo.win/api/starter-kit/download/${encodeURIComponent(
          orderData.downloadToken
        )}`,
        { headers: { 'User-Agent': browserHeaders['User-Agent'] } }
      ),
      env
    );
    expect(blockedRes.status).toBe(403);

    // 3. Reject forged Stripe webhook signature with 401
    const webhookBody = JSON.stringify({
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_999',
          payment_status: 'paid',
          metadata: { order_id: orderData.orderId },
        },
      },
    });
    const forgedRes = await handleEdgeApiRequest(
      new Request('https://ytuongkh.duyvo.win/api/payments/stripe/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Stripe/1.0 (+https://stripe.com/docs/webhooks)',
          'Stripe-Signature': 't=1700000000,v1=' + '0'.repeat(64),
        },
        body: webhookBody,
      }),
      env
    );
    expect(forgedRes.status).toBe(401);

    // 4. Valid HMAC-SHA256 Stripe webhook unlocks the order
    const ts = Math.floor(Date.now() / 1000);
    const sig = await hmacSha256Hex(`${ts}.${webhookBody}`, env.STRIPE_WEBHOOK_SECRET!);
    const okWebhookRes = await handleEdgeApiRequest(
      new Request('https://ytuongkh.duyvo.win/api/payments/stripe/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Stripe/1.0 (+https://stripe.com/docs/webhooks)',
          'Stripe-Signature': `t=${ts},v1=${sig}`,
        },
        body: webhookBody,
      }),
      env
    );
    expect(okWebhookRes.status).toBe(200);

    // 5. Now download succeeds with valid PKZIP binary
    const dlRes = await handleEdgeApiRequest(
      new Request(
        `https://ytuongkh.duyvo.win/api/starter-kit/download/${encodeURIComponent(
          orderData.downloadToken
        )}`,
        { headers: { 'User-Agent': browserHeaders['User-Agent'] } }
      ),
      env
    );
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers.get('content-type')).toBe('application/zip');
    expect(dlRes.headers.get('content-disposition')).toContain('.zip');

    const zipBuf = new Uint8Array(await dlRes.arrayBuffer());
    const dv = new DataView(zipBuf.buffer, zipBuf.byteOffset, zipBuf.byteLength);
    expect(dv.getUint32(0, true)).toBe(0x04034b50);
    const readme = await extractZipEntryText(zipBuf, 'README_START_HERE.md');
    expect(readme).toContain('Nha Khoa An Tâm');
  });

  it('protects all Admin Starter Kit routes with 401 when unauthenticated', async () => {
    const adminRequests = [
      new Request('https://ytuongkh.duyvo.win/api/admin/starter-kit/config', {
        headers: { 'User-Agent': browserHeaders['User-Agent'] },
      }),
      new Request('https://ytuongkh.duyvo.win/api/admin/starter-kit/config', {
        method: 'PUT',
        headers: browserHeaders,
        body: JSON.stringify({ enabled: false }),
      }),
      new Request('https://ytuongkh.duyvo.win/api/admin/starter-kit/orders', {
        headers: { 'User-Agent': browserHeaders['User-Agent'] },
      }),
      new Request('https://ytuongkh.duyvo.win/api/admin/starter-kit/preview-zip', {
        method: 'POST',
        headers: browserHeaders,
        body: JSON.stringify({}),
      }),
    ];

    for (const req of adminRequests) {
      const res = await handleEdgeApiRequest(req, env);
      expect(res.status).toBe(401);
    }
  });

  it('matches /starter-kit/success route parameters cleanly', () => {
    expect(
      detectStarterKitSuccessRoute('/starter-kit/success', '?token=skt_123456&session_id=cs_abc')
    ).toEqual({
      token: 'skt_123456',
      sessionId: 'cs_abc',
      provider: undefined,
    });
    expect(detectStarterKitSuccessRoute('/other', '')).toBeNull();
  });
});
