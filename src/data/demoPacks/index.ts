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
  'bat-dong-san',
  'khach-san-homestay',
  'du-lich-tour',
  'thu-y-petshop',
  'salon-toc-barber',
  'thoi-trang-localbrand',
  'my-pham-skincare',
  'nha-thuoc-tpcn',
  'vat-lieu-xay-dung',
  'dien-lanh-sua-chua',
  'van-tai-logistics',
  'in-an-bao-bi',
  'studio-chup-anh',
  'hoa-tuoi-qua-tang',
  'nha-hang-lau-nuong',
  'tiem-banh-kem',
  'trung-tam-ngoai-ngu',
  'cong-ty-phan-mem-saas',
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
  'bat-dong-san': 'bat-dong-san',
  bat_dong_san: 'bat-dong-san',
  real_estate: 'bat-dong-san',
  'khach-san-homestay': 'khach-san-homestay',
  khach_san_homestay: 'khach-san-homestay',
  'du-lich-tour': 'du-lich-tour',
  du_lich_tour: 'du-lich-tour',
  'thu-y-petshop': 'thu-y-petshop',
  thu_y_petshop: 'thu-y-petshop',
  'salon-toc-barber': 'salon-toc-barber',
  salon_toc_barber: 'salon-toc-barber',
  'thoi-trang-localbrand': 'thoi-trang-localbrand',
  thoi_trang_localbrand: 'thoi-trang-localbrand',
  'my-pham-skincare': 'my-pham-skincare',
  my_pham_skincare: 'my-pham-skincare',
  'nha-thuoc-tpcn': 'nha-thuoc-tpcn',
  nha_thuoc_tpcn: 'nha-thuoc-tpcn',
  'vat-lieu-xay-dung': 'vat-lieu-xay-dung',
  vat_lieu_xay_dung: 'vat-lieu-xay-dung',
  'dien-lanh-sua-chua': 'dien-lanh-sua-chua',
  dien_lanh_sua_chua: 'dien-lanh-sua-chua',
  'van-tai-logistics': 'van-tai-logistics',
  van_tai_logistics: 'van-tai-logistics',
  'in-an-bao-bi': 'in-an-bao-bi',
  in_an_bao_bi: 'in-an-bao-bi',
  'studio-chup-anh': 'studio-chup-anh',
  studio_chup_anh: 'studio-chup-anh',
  'hoa-tuoi-qua-tang': 'hoa-tuoi-qua-tang',
  hoa_tuoi_qua_tang: 'hoa-tuoi-qua-tang',
  'nha-hang-lau-nuong': 'nha-hang-lau-nuong',
  nha_hang_lau_nuong: 'nha-hang-lau-nuong',
  'tiem-banh-kem': 'tiem-banh-kem',
  tiem_banh_kem: 'tiem-banh-kem',
  'trung-tam-ngoai-ngu': 'trung-tam-ngoai-ngu',
  trung_tam_ngoai_ngu: 'trung-tam-ngoai-ngu',
  'cong-ty-phan-mem-saas': 'cong-ty-phan-mem-saas',
  cong_ty_phan_mem_saas: 'cong-ty-phan-mem-saas',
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
  'bat-dong-san': () => import('./bat-dong-san.json'),
  'khach-san-homestay': () => import('./khach-san-homestay.json'),
  'du-lich-tour': () => import('./du-lich-tour.json'),
  'thu-y-petshop': () => import('./thu-y-petshop.json'),
  'salon-toc-barber': () => import('./salon-toc-barber.json'),
  'thoi-trang-localbrand': () => import('./thoi-trang-localbrand.json'),
  'my-pham-skincare': () => import('./my-pham-skincare.json'),
  'nha-thuoc-tpcn': () => import('./nha-thuoc-tpcn.json'),
  'vat-lieu-xay-dung': () => import('./vat-lieu-xay-dung.json'),
  'dien-lanh-sua-chua': () => import('./dien-lanh-sua-chua.json'),
  'van-tai-logistics': () => import('./van-tai-logistics.json'),
  'in-an-bao-bi': () => import('./in-an-bao-bi.json'),
  'studio-chup-anh': () => import('./studio-chup-anh.json'),
  'hoa-tuoi-qua-tang': () => import('./hoa-tuoi-qua-tang.json'),
  'nha-hang-lau-nuong': () => import('./nha-hang-lau-nuong.json'),
  'tiem-banh-kem': () => import('./tiem-banh-kem.json'),
  'trung-tam-ngoai-ngu': () => import('./trung-tam-ngoai-ngu.json'),
  'cong-ty-phan-mem-saas': () => import('./cong-ty-phan-mem-saas.json'),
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
