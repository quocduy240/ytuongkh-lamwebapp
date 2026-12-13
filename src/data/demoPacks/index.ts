import { validateIndustryPack, type DemoIndustryPack } from '../../types/demoEngine';

export const SEED_DEMO_PACK_SLUGS = [
  'nail-spa',
  'medical-clinic',
  'edtech-academy',
  'organic-store',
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
};

const SEED_PACK_LOADERS: Record<SeedDemoPackSlug, () => Promise<{ default: unknown }>> = {
  'nail-spa': () => import('./nail-spa.json'),
  'medical-clinic': () => import('./medical-clinic.json'),
  'edtech-academy': () => import('./edtech-academy.json'),
  'organic-store': () => import('./organic-store.json'),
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
