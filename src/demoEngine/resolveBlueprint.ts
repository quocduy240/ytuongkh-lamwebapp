import {
  isDemoBlockType,
  isDemoThemeId,
  isValidHexColor,
  type DemoBlock,
  type DemoIndustryPack,
  type DemoOverrides,
  type DemoTheme,
  type DemoThemeId,
  type ResolvedDemo,
} from '../types/demoEngine';
import { DEMO_THEMES, getDemoTheme } from './themes';
import { ensureContrast } from './personalize';

function resolveTheme(
  pack: DemoIndustryPack,
  themeId?: DemoThemeId | string | null,
  overrideAccent?: string,
  overrideAccentText?: string
): DemoTheme {
  const chosenId: DemoThemeId = isDemoThemeId(themeId)
    ? themeId
    : isDemoThemeId(pack.recommendedThemes[0])
      ? pack.recommendedThemes[0]
      : 'minimal_modern';

  const base = DEMO_THEMES[chosenId] || getDemoTheme(chosenId);
  const accentCandidate =
    (overrideAccent && isValidHexColor(overrideAccent) ? overrideAccent.trim() : undefined) ||
    (pack.customAccentHex && isValidHexColor(pack.customAccentHex)
      ? pack.customAccentHex.trim()
      : undefined);

  if (!accentCandidate) {
    return base;
  }

  const ensured = ensureContrast(accentCandidate, 4.5);
  const resolvedAccentText =
    overrideAccentText && isValidHexColor(overrideAccentText)
      ? overrideAccentText.trim()
      : ensured.accentText;

  return {
    ...base,
    colors: {
      ...base.colors,
      accent: ensured.accent,
      accentText: resolvedAccentText,
    },
  };
}

/**
 * Pure deterministic resolver: (pack, themeId, overrides) -> ResolvedDemo.
 * Safely drops unknown block types into `ignoredBlockTypes` instead of throwing.
 */
export function resolveBlueprint(
  pack: DemoIndustryPack,
  themeId?: DemoThemeId | string | null,
  overrides?: DemoOverrides
): ResolvedDemo {
  const theme = resolveTheme(pack, themeId, overrides?.accentColor, overrides?.accentText);
  const rawBlocks = (overrides?.blocks ?? pack.blocks ?? []) as Array<
    DemoBlock | { id?: string; type?: string; data?: unknown }
  >;

  const blocks: DemoBlock[] = [];
  const ignoredBlockTypes: string[] = [];

  for (const candidate of rawBlocks) {
    if (!candidate || typeof candidate !== 'object') {
      ignoredBlockTypes.push('invalid');
      continue;
    }
    if (!isDemoBlockType(candidate.type)) {
      ignoredBlockTypes.push(String(candidate.type || 'unknown'));
      continue;
    }
    blocks.push(candidate as DemoBlock);
  }

  const brandName =
    overrides?.brandName && overrides.brandName.trim()
      ? overrides.brandName.trim()
      : pack.brandName;

  const tagline =
    overrides?.tagline && overrides.tagline.vi.trim() ? overrides.tagline : pack.tagline;

  return {
    slug: pack.slug,
    industry: pack.industry,
    brandName,
    tagline,
    suggestedWebsiteType: pack.suggestedWebsiteType,
    recommendedThemes: pack.recommendedThemes,
    features: pack.features,
    theme,
    blocks,
    ignoredBlockTypes,
    seo: pack.seo,
    status: pack.status,
    version: pack.version,
  };
}
