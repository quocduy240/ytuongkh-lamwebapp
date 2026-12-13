import { validateIndustryPack, type DemoIndustryPack } from '../../types/demoEngine';

export const SEED_DEMO_PACK_SLUGS = [
  'nail-spa',
  'medical-clinic',
  'edtech-academy',
  'organic-store',
  'cafe-fnb',
  'nha-khoa',
  'gym-yoga',
  'garage-oto',
  'ke-toan-luat',
  'noi-that-xay-dung',
  'nong-san-thuc-duong',
  'tiec-cuoi-su-kien',
] as const;

export type SeedDemoPackSlug = (typeof SEED_DEMO_PACK_SLUGS)[number];

const SLUG_ALIAS_MAP: Record<string, SeedDemoPackSlug> = {
  'nail-spa': 'nail-spa',
  nail_spa: 'nail-spa',
  nail_spa_beauty: 'nail-spa',
  'nail-spa-beauty': 'nail-spa',
  'medical-clinic': 'medical-clinic',
  medical_clinic: 'medical-clinic',
  medical_clinic_pro: 'medical-clinic',
  'medical-clinic-pro': 'medical-clinic',
  'edtech-academy': 'edtech-academy',
  edtech_academy: 'edtech-academy',
  'organic-store': 'organic-store',
  organic_store: 'organic-store',
  'cafe-fnb': 'cafe-fnb',
  cafe_fnb: 'cafe-fnb',
  'nha-khoa': 'nha-khoa',
  nha_khoa: 'nha-khoa',
  'gym-yoga': 'gym-yoga',
  gym_yoga: 'gym-yoga',
  'garage-oto': 'garage-oto',
  garage_oto: 'garage-oto',
  'ke-toan-luat': 'ke-toan-luat',
  ke_toan_luat: 'ke-toan-luat',
  'noi-that-xay-dung': 'noi-that-xay-dung',
  noi_that_xay_dung: 'noi-that-xay-dung',
  'nong-san-thuc-duong': 'nong-san-thuc-duong',
  nong_san_thuc_duong: 'nong-san-thuc-duong',
  'tiec-cuoi-su-kien': 'tiec-cuoi-su-kien',
  tiec_cuoi_su_kien: 'tiec-cuoi-su-kien',
};

const SEED_PACK_LOADERS: Record<SeedDemoPackSlug, () => Promise<{ default: unknown }>> = {
  'nail-spa': () => import('./nail-spa.json'),
  'medical-clinic': () => import('./medical-clinic.json'),
  'edtech-academy': () => import('./edtech-academy.json'),
  'organic-store': () => import('./organic-store.json'),
  'cafe-fnb': () => import('./cafe-fnb.json'),
  'nha-khoa': () => import('./nha-khoa.json'),
  'gym-yoga': () => import('./gym-yoga.json'),
  'garage-oto': () => import('./garage-oto.json'),
  'ke-toan-luat': () => import('./ke-toan-luat.json'),
  'noi-that-xay-dung': () => import('./noi-that-xay-dung.json'),
  'nong-san-thuc-duong': () => import('./nong-san-thuc-duong.json'),
  'tiec-cuoi-su-kien': () => import('./tiec-cuoi-su-kien.json'),
};

export function normalizeSeedPackSlug(rawSlug: string): string {
  const clean = rawSlug.trim().toLowerCase();
  return SLUG_ALIAS_MAP[clean] || clean;
}

export async function loadSeedDemoPack(rawSlug: string): Promise<DemoIndustryPack | null> {
  const canonical = SLUG_ALIAS_MAP[rawSlug.trim().toLowerCase()];
  if (!canonical) return null;
  try {
    const mod = await SEED_PACK_LOADERS[canonical]();
    const checked = validateIndustryPack(mod.default);
    return checked.ok ? checked.pack : null;
  } catch {
    return null;
  }
}

export async function loadAllSeedDemoPacks(): Promise<DemoIndustryPack[]> {
  const loaded = await Promise.all(SEED_DEMO_PACK_SLUGS.map((slug) => loadSeedDemoPack(slug)));
  return loaded.filter((p): p is DemoIndustryPack => p !== null);
}
