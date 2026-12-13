/**
 * Responsive WebP Asset Registry (Vite-hashed 1600w + 800w mobile variants)
 * Also transparently upgrades legacy `/src/assets/images/*.jpg` paths persisted in D1/KV CMS configs.
 */

import heroInfinite1600 from '../assets/images/hero_slide_infinite_build_1796448073080.webp';
import heroInfinite800 from '../assets/images/hero_slide_infinite_build_1796448073080-800w.webp';
import heroUpgrade1600 from '../assets/images/hero_slide_upgrade_modern_1796448074749.webp';
import heroUpgrade800 from '../assets/images/hero_slide_upgrade_modern_1796448074749-800w.webp';
import heroAiCoding1600 from '../assets/images/hero_slide_ai_coding_studio_1796448076085.webp';
import heroAiCoding800 from '../assets/images/hero_slide_ai_coding_studio_1796448076085-800w.webp';
import heroBrightStudio1600 from '../assets/images/hero_bright_studio_1796446308611.webp';
import heroBrightStudio800 from '../assets/images/hero_bright_studio_1796446308611-800w.webp';
import heroEditorial1600 from '../assets/images/hero_studio_editorial_1795335953368.webp';
import heroEditorial800 from '../assets/images/hero_studio_editorial_1795335953368-800w.webp';

import agencyDemo1600 from '../assets/images/agency_slide_demo_zero_risk_1796447346467.webp';
import agencyDemo800 from '../assets/images/agency_slide_demo_zero_risk_1796447346467-800w.webp';
import agencyFullstack1600 from '../assets/images/agency_slide_fullstack_devops_1796447348201.webp';
import agencyFullstack800 from '../assets/images/agency_slide_fullstack_devops_1796447348201-800w.webp';
import agencyCare1600 from '../assets/images/agency_slide_care_maintenance_1796447349469.webp';
import agencyCare800 from '../assets/images/agency_slide_care_maintenance_1796447349469-800w.webp';

import articleListening1600 from '../assets/images/article_listening_craft_1796448076197.webp';
import articleListening800 from '../assets/images/article_listening_craft_1796448076197-800w.webp';
import articleMobileUx1600 from '../assets/images/article_mobile_ux_spec_1796447349646.webp';
import articleMobileUx800 from '../assets/images/article_mobile_ux_spec_1796447349646-800w.webp';
import processWorkshop1600 from '../assets/images/process_workshop_desk_1795335952586.webp';
import processWorkshop800 from '../assets/images/process_workshop_desk_1795335952586-800w.webp';

import nailSpaHero1600 from '../assets/images/nail_spa_hero_1795374615141.webp';
import nailSpaHero800 from '../assets/images/nail_spa_hero_1795374615141-800w.webp';
import nailSpaGel1600 from '../assets/images/nail_spa_gel_art_1795374615701.webp';
import nailSpaGel800 from '../assets/images/nail_spa_gel_art_1795374615701-800w.webp';
import nailSpaRitual1600 from '../assets/images/nail_spa_pedicure_ritual_1795374616314.webp';
import nailSpaRitual800 from '../assets/images/nail_spa_pedicure_ritual_1795374616314-800w.webp';

import wtypeCorporate1600 from '../assets/images/wtype_corporate_brand_1796449174829.webp';
import wtypeCorporate800 from '../assets/images/wtype_corporate_brand_1796449174829-800w.webp';
import wtypeEcommerce1600 from '../assets/images/wtype_ecommerce_store_1796449175232.webp';
import wtypeEcommerce800 from '../assets/images/wtype_ecommerce_store_1796449175232-800w.webp';
import wtypeLanding1600 from '../assets/images/wtype_landing_campaign_1796449176900.webp';
import wtypeLanding800 from '../assets/images/wtype_landing_campaign_1796449176900-800w.webp';
import wtypeBooking1600 from '../assets/images/wtype_booking_service_1796449177048.webp';
import wtypeBooking800 from '../assets/images/wtype_booking_service_1796449177048-800w.webp';
import wtypeCustomWebapp1600 from '../assets/images/wtype_custom_webapp_1796449177897.webp';
import wtypeCustomWebapp800 from '../assets/images/wtype_custom_webapp_1796449177897-800w.webp';

export interface ResponsiveImageAsset {
  src: string;
  src800: string;
  srcSet: string;
  width: number;
  height: number;
}

function makeAsset(
  src: string,
  src800: string,
  width: number,
  height: number
): ResponsiveImageAsset {
  return {
    src,
    src800,
    srcSet: `${src800} 800w, ${src} ${width}w`,
    width,
    height,
  };
}

export const PUBLIC_IMAGE_ASSETS = {
  heroInfiniteBuild: makeAsset(heroInfinite1600, heroInfinite800, 1376, 768),
  heroUpgradeModern: makeAsset(heroUpgrade1600, heroUpgrade800, 1376, 768),
  heroAiCodingStudio: makeAsset(heroAiCoding1600, heroAiCoding800, 1376, 768),
  heroBrightStudio: makeAsset(heroBrightStudio1600, heroBrightStudio800, 1376, 768),
  heroStudioEditorial: makeAsset(heroEditorial1600, heroEditorial800, 1376, 768),
  agencyDemoZeroRisk: makeAsset(agencyDemo1600, agencyDemo800, 1376, 768),
  agencyFullstackDevops: makeAsset(agencyFullstack1600, agencyFullstack800, 1376, 768),
  agencyCareMaintenance: makeAsset(agencyCare1600, agencyCare800, 1376, 768),
  articleListeningCraft: makeAsset(articleListening1600, articleListening800, 1200, 896),
  articleMobileUxSpec: makeAsset(articleMobileUx1600, articleMobileUx800, 1200, 896),
  processWorkshopDesk: makeAsset(processWorkshop1600, processWorkshop800, 1200, 896),
  nailSpaHero: makeAsset(nailSpaHero1600, nailSpaHero800, 1376, 768),
  nailSpaGelArt: makeAsset(nailSpaGel1600, nailSpaGel800, 1200, 896),
  nailSpaPedicureRitual: makeAsset(nailSpaRitual1600, nailSpaRitual800, 1200, 896),
  wtypeCorporateBrand: makeAsset(wtypeCorporate1600, wtypeCorporate800, 1376, 768),
  wtypeEcommerceStore: makeAsset(wtypeEcommerce1600, wtypeEcommerce800, 1376, 768),
  wtypeLandingCampaign: makeAsset(wtypeLanding1600, wtypeLanding800, 1376, 768),
  wtypeBookingService: makeAsset(wtypeBooking1600, wtypeBooking800, 1376, 768),
  wtypeCustomWebapp: makeAsset(wtypeCustomWebapp1600, wtypeCustomWebapp800, 1376, 768),
} as const;

const LEGACY_BASE_LOOKUP: Record<string, ResponsiveImageAsset> = {
  hero_slide_infinite_build_1796448073080: PUBLIC_IMAGE_ASSETS.heroInfiniteBuild,
  hero_slide_upgrade_modern_1796448074749: PUBLIC_IMAGE_ASSETS.heroUpgradeModern,
  hero_slide_ai_coding_studio_1796448076085: PUBLIC_IMAGE_ASSETS.heroAiCodingStudio,
  hero_bright_studio_1796446308611: PUBLIC_IMAGE_ASSETS.heroBrightStudio,
  hero_studio_editorial_1795335953368: PUBLIC_IMAGE_ASSETS.heroStudioEditorial,
  agency_slide_demo_zero_risk_1796447346467: PUBLIC_IMAGE_ASSETS.agencyDemoZeroRisk,
  agency_slide_fullstack_devops_1796447348201: PUBLIC_IMAGE_ASSETS.agencyFullstackDevops,
  agency_slide_care_maintenance_1796447349469: PUBLIC_IMAGE_ASSETS.agencyCareMaintenance,
  article_listening_craft_1796448076197: PUBLIC_IMAGE_ASSETS.articleListeningCraft,
  article_mobile_ux_spec_1796447349646: PUBLIC_IMAGE_ASSETS.articleMobileUxSpec,
  process_workshop_desk_1795335952586: PUBLIC_IMAGE_ASSETS.processWorkshopDesk,
  nail_spa_hero_1795374615141: PUBLIC_IMAGE_ASSETS.nailSpaHero,
  nail_spa_gel_art_1795374615701: PUBLIC_IMAGE_ASSETS.nailSpaGelArt,
  nail_spa_pedicure_ritual_1795374616314: PUBLIC_IMAGE_ASSETS.nailSpaPedicureRitual,
  wtype_corporate_brand_1796449174829: PUBLIC_IMAGE_ASSETS.wtypeCorporateBrand,
  wtype_ecommerce_store_1796449175232: PUBLIC_IMAGE_ASSETS.wtypeEcommerceStore,
  wtype_landing_campaign_1796449176900: PUBLIC_IMAGE_ASSETS.wtypeLandingCampaign,
  wtype_booking_service_1796449177048: PUBLIC_IMAGE_ASSETS.wtypeBookingService,
  wtype_custom_webapp_1796449177897: PUBLIC_IMAGE_ASSETS.wtypeCustomWebapp,
};

const ASSET_BY_SRC = new Map<string, ResponsiveImageAsset>(
  Object.values(PUBLIC_IMAGE_ASSETS).map((asset) => [asset.src, asset])
);

export function resolveOptimizedImage(url: string): {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
} {
  const trimmed = (url || '').trim();
  const direct = ASSET_BY_SRC.get(trimmed);
  if (direct) {
    return {
      src: direct.src,
      srcSet: direct.srcSet,
      width: direct.width,
      height: direct.height,
    };
  }

  const filenameMatch = trimmed.match(/\/([a-z0-9_]+)(?:-800w)?(?:-[a-zA-Z0-9_-]+)?\.(?:jpe?g|webp|png)(?:\?.*)?$/i);
  if (filenameMatch?.[1]) {
    const matched = LEGACY_BASE_LOOKUP[filenameMatch[1]];
    if (matched) {
      return {
        src: matched.src,
        srcSet: matched.srcSet,
        width: matched.width,
        height: matched.height,
      };
    }
  }

  return {
    src: trimmed,
    width: 1376,
    height: 768,
  };
}
