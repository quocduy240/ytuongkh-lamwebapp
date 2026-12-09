/**
 * Pure Deterministic SVG Artwork Renderer for all 210 CMS R2 Media Blueprints.
 * 100% Web Standard TypeScript — Zero DOM / Zero Node.js / Zero LLM.
 * Used at Cloudflare Edge (/api/files/cms/*) as a zero-404 crisp fallback before Admin uploads WebP to R2,
 * and as a visual preview source inside AdminPortal.
 */

import {
  CMS_TOPIC_CLUSTERS,
  type Cms210MediaBlueprint,
  type CmsVisualArchetype,
} from '../data/cms60ArticlesMatrix.ts';

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 4) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(8, maxCharsPerLine - 3))}...`;
  }
  return lines;
}

interface PhaseTheme {
  bgStart: string;
  bgEnd: string;
  surface: string;
  surfaceBorder: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  badgeBg: string;
  badgeText: string;
  isDark: boolean;
}

function getPhaseTheme(phase: 1 | 2 | 3): PhaseTheme {
  if (phase === 1) {
    return {
      bgStart: '#0B192C',
      bgEnd: '#172E4E',
      surface: 'rgba(255,255,255,0.06)',
      surfaceBorder: 'rgba(255,255,255,0.14)',
      textPrimary: '#F8FAFC',
      textMuted: '#CBD5E1',
      accent: '#DC2626',
      accentSoft: 'rgba(220,38,38,0.18)',
      badgeBg: 'rgba(220,38,38,0.2)',
      badgeText: '#FCA5A5',
      isDark: true,
    };
  }
  if (phase === 2) {
    return {
      bgStart: '#F8FAFC',
      bgEnd: '#E2E8F0',
      surface: '#FFFFFF',
      surfaceBorder: '#CBD5E1',
      textPrimary: '#0B192C',
      textMuted: '#475569',
      accent: '#C8102E',
      accentSoft: '#FEE2E2',
      badgeBg: '#DBEAFE',
      badgeText: '#1D4ED8',
      isDark: false,
    };
  }
  return {
    bgStart: '#FFFDFB',
    bgEnd: '#F1F5F9',
    surface: '#FFFFFF',
    surfaceBorder: '#E2E8F0',
    textPrimary: '#0B192C',
    textMuted: '#475569',
    accent: '#C8102E',
    accentSoft: '#FEF2F2',
    badgeBg: '#FEF3C7',
    badgeText: '#92400E',
    isDark: false,
  };
}

function renderDiagramGraphic(
  archetype: CmsVisualArchetype,
  theme: PhaseTheme,
  bp: Cms210MediaBlueprint,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
): string {
  const cx = boxX + boxW / 2;
  const cy = boxY + boxH / 2;
  const seedShift = ((bp.index * 17) % 24) - 12;

  if (archetype === 'speed-gauge') {
    return `
      <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="20" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1.5"/>
      <text x="${boxX + 26}" y="${boxY + 38}" fill="${theme.textMuted}" font-size="14" font-weight="700" font-family="system-ui, sans-serif">CORE WEB VITALS BENCHMARK</text>
      <rect x="${boxX + 26}" y="${boxY + 62}" width="${boxW - 52}" height="56" rx="12" fill="rgba(239,68,68,0.12)" stroke="rgba(239,68,68,0.35)"/>
      <text x="${boxX + 44}" y="${boxY + 95}" fill="#EF4444" font-size="16" font-weight="800" font-family="system-ui, sans-serif">Web cũ: 5.4s LCP</text>
      <rect x="${boxX + 220}" y="${boxY + 80}" width="${Math.max(80, boxW - 266)}" height="18" rx="9" fill="#EF4444" opacity="0.85"/>
      <rect x="${boxX + 26}" y="${boxY + 134}" width="${boxW - 52}" height="68" rx="12" fill="rgba(16,185,129,0.14)" stroke="rgba(16,185,129,0.45)"/>
      <text x="${boxX + 44}" y="${boxY + 174}" fill="#10B981" font-size="18" font-weight="800" font-family="system-ui, sans-serif">Cloudflare Edge: 0.7s LCP</text>
      <rect x="${boxX + 290}" y="${boxY + 158}" width="58" height="20" rx="10" fill="#10B981"/>
      <circle cx="${boxX + boxW - 76}" cy="${boxY + boxH - 64}" r="42" fill="none" stroke="#10B981" stroke-width="8"/>
      <text x="${boxX + boxW - 76}" y="${boxY + boxH - 58}" text-anchor="middle" fill="#10B981" font-size="22" font-weight="900" font-family="system-ui, sans-serif">98</text>
      <text x="${boxX + 26}" y="${boxY + boxH - 56}" fill="${theme.textMuted}" font-size="14" font-family="system-ui, sans-serif">Mobile Score • TTFB &lt; 50ms • Slot #${bp.index}</text>
    `;
  }

  if (archetype === 'iceberg-layers') {
    const waterY = boxY + Math.round(boxH * 0.36);
    return `
      <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="20" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1.5"/>
      <line x1="${boxX + 18}" y1="${waterY}" x2="${boxX + boxW - 18}" y2="${waterY}" stroke="#38BDF8" stroke-width="2" stroke-dasharray="6 6"/>
      <polygon points="${cx},${boxY + 34} ${cx - 66},${waterY} ${cx + 66},${waterY}" fill="#38BDF8" opacity="0.88"/>
      <polygon points="${cx - 66},${waterY} ${cx + 66},${waterY} ${cx + 124},${boxY + boxH - 34} ${cx - 116},${boxY + boxH - 42}" fill="#0284C7" opacity="0.45" stroke="#38BDF8" stroke-width="1.5"/>
      <text x="${boxX + 24}" y="${boxY + 62}" fill="${theme.textPrimary}" font-size="15" font-weight="800" font-family="system-ui, sans-serif">3/10 PHẦN NỔI</text>
      <text x="${boxX + 24}" y="${boxY + 84}" fill="${theme.textMuted}" font-size="13" font-family="system-ui, sans-serif">UI/UX • Cảm xúc</text>
      <text x="${boxX + 24}" y="${waterY + 42}" fill="#38BDF8" font-size="15" font-weight="800" font-family="system-ui, sans-serif">7/10 PHẦN CHÌM</text>
      <text x="${boxX + 24}" y="${waterY + 66}" fill="${theme.textMuted}" font-size="13" font-family="system-ui, sans-serif">Cloudflare D1 • R2 • KV</text>
      <text x="${boxX + 24}" y="${waterY + 88}" fill="${theme.textMuted}" font-size="13" font-family="system-ui, sans-serif">SEO First-Byte • Bảo mật</text>
    `;
  }

  if (archetype === 'edge-network') {
    const nodes = [
      { x: boxX + 74, y: boxY + 94, label: 'VN' },
      { x: boxX + boxW - 76, y: boxY + 88, label: 'US' },
      { x: boxX + 92, y: boxY + boxH - 76, label: 'SG' },
      { x: boxX + boxW - 88, y: boxY + boxH - 70, label: 'EU' },
    ];
    return `
      <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="20" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1.5"/>
      ${nodes.map((n) => `<line x1="${cx}" y1="${cy}" x2="${n.x}" y2="${n.y}" stroke="#38BDF8" stroke-width="2" stroke-dasharray="5 5" opacity="0.7"/>`).join('')}
      <circle cx="${cx}" cy="${cy}" r="42" fill="${theme.accent}" opacity="0.92"/>
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="800" font-family="system-ui, sans-serif">EDGE</text>
      ${nodes
        .map(
          (n) => `
        <circle cx="${n.x}" cy="${n.y}" r="22" fill="${theme.isDark ? '#1E3A5F' : '#0B192C'}" stroke="#38BDF8" stroke-width="2"/>
        <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="700" font-family="system-ui, sans-serif">${n.label}</text>
      `
        )
        .join('')}
      <text x="${boxX + 24}" y="${boxY + 34}" fill="${theme.textMuted}" font-size="13" font-weight="700" font-family="system-ui, sans-serif">CLOUDFLARE WORKERS • D1 • KV • R2</text>
    `;
  }

  if (archetype === 'case-study-browser' || archetype === 'mobile-compare') {
    return `
      <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="18" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1.5"/>
      <rect x="${boxX}" y="${boxY}" width="${boxW}" height="38" rx="18" fill="${theme.isDark ? 'rgba(255,255,255,0.08)' : '#0B192C'}"/>
      <circle cx="${boxX + 24}" cy="${boxY + 19}" r="5" fill="#EF4444"/>
      <circle cx="${boxX + 42}" cy="${boxY + 19}" r="5" fill="#F59E0B"/>
      <circle cx="${boxX + 60}" cy="${boxY + 19}" r="5" fill="#10B981"/>
      <rect x="${boxX + 86}" y="${boxY + 10}" width="${boxW - 110}" height="18" rx="9" fill="rgba(255,255,255,0.14)"/>
      <rect x="${boxX + 24}" y="${boxY + 58}" width="${Math.round(boxW * 0.56)}" height="${boxH - 86}" rx="12" fill="${theme.accentSoft}" stroke="${theme.surfaceBorder}"/>
      <rect x="${boxX + 40}" y="${boxY + 78}" width="${Math.round(boxW * 0.42)}" height="16" rx="8" fill="${theme.accent}"/>
      <rect x="${boxX + 40}" y="${boxY + 108}" width="${Math.round(boxW * 0.48)}" height="10" rx="5" fill="${theme.textMuted}" opacity="0.45"/>
      <rect x="${boxX + 40}" y="${boxY + 128}" width="${Math.round(boxW * 0.38)}" height="10" rx="5" fill="${theme.textMuted}" opacity="0.35"/>
      <rect x="${boxX + Math.round(boxW * 0.62) + 12}" y="${boxY + 58}" width="${Math.round(boxW * 0.34) - 18}" height="${boxH - 86}" rx="18" fill="${theme.isDark ? '#0F172A' : '#F8FAFC'}" stroke="${theme.accent}" stroke-width="2"/>
      <text x="${boxX + Math.round(boxW * 0.79)}" y="${boxY + 108}" text-anchor="middle" fill="${theme.accent}" font-size="13" font-weight="800" font-family="system-ui, sans-serif">MOBILE</text>
      <text x="${boxX + Math.round(boxW * 0.79)}" y="${boxY + 132}" text-anchor="middle" fill="${theme.textPrimary}" font-size="18" font-weight="900" font-family="system-ui, sans-serif">98/100</text>
      <circle cx="${boxX + 120 + seedShift}" cy="${boxY + 168}" r="14" fill="#10B981" opacity="0.88"/>
      <text x="${boxX + 120 + seedShift}" y="${boxY + 173}" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="800" font-family="system-ui, sans-serif">✓</text>
    `;
  }

  if (archetype === 'pricing-matrix' || archetype === 'roadmap-steps') {
    const colW = Math.floor((boxW - 64) / 3);
    const labels =
      archetype === 'roadmap-steps'
        ? ['01 Ý tưởng', '02 Demo 0đ', '03 Bàn giao']
        : ['Cơ bản', 'Chuyên nghiệp', 'Webapp Full'];
    return `
      <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="20" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1.5"/>
      ${labels
        .map((lbl, i) => {
          const x = boxX + 20 + i * (colW + 12);
          const isMid = i === 1;
          return `
            <rect x="${x}" y="${boxY + (isMid ? 28 : 44)}" width="${colW}" height="${boxH - (isMid ? 56 : 72)}" rx="14" fill="${isMid ? '#0B192C' : theme.accentSoft}" stroke="${isMid ? theme.accent : theme.surfaceBorder}" stroke-width="${isMid ? 2 : 1}"/>
            <text x="${x + colW / 2}" y="${boxY + (isMid ? 68 : 82)}" text-anchor="middle" fill="${isMid ? '#FFFFFF' : theme.textPrimary}" font-size="13" font-weight="800" font-family="system-ui, sans-serif">${lbl}</text>
            <rect x="${x + 16}" y="${boxY + 106}" width="${colW - 32}" height="10" rx="5" fill="${isMid ? '#38BDF8' : theme.accent}" opacity="0.8"/>
            <rect x="${x + 16}" y="${boxY + 128}" width="${colW - 44}" height="8" rx="4" fill="${isMid ? '#CBD5E1' : theme.textMuted}" opacity="0.45"/>
            <rect x="${x + 16}" y="${boxY + 148}" width="${colW - 36}" height="8" rx="4" fill="${isMid ? '#CBD5E1' : theme.textMuted}" opacity="0.35"/>
          `;
        })
        .join('')}
    `;
  }

  // Default architectural blocks / security / seo / vietqr / booking / faq diagram
  const layers = [
    { label: '01 · Presentation Edge UI', color: '#C8102E' },
    { label: '02 · Deterministic Core Logic', color: '#0284C7' },
    { label: '03 · Cloudflare D1 + KV + R2', color: '#059669' },
  ];
  return `
    <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="20" fill="${theme.surface}" stroke="${theme.surfaceBorder}" stroke-width="1.5"/>
    ${layers
      .map(
        (l, idx) => `
      <rect x="${boxX + 24}" y="${boxY + 30 + idx * 72}" width="${boxW - 48}" height="56" rx="12" fill="${theme.isDark ? 'rgba(15,23,42,0.72)' : '#F8FAFC'}" stroke="${l.color}" stroke-width="1.8"/>
      <rect x="${boxX + 36}" y="${boxY + 46 + idx * 72}" width="10" height="24" rx="5" fill="${l.color}"/>
      <text x="${boxX + 58}" y="${boxY + 63 + idx * 72}" fill="${theme.textPrimary}" font-size="15" font-weight="800" font-family="system-ui, sans-serif">${l.label}</text>
    `
      )
      .join('')}
  `;
}

/**
 * Renders a complete, self-contained, watermarked SVG illustration for any of the 210 CMS blueprints.
 */
export function renderCmsBlueprintSvg(bp: Cms210MediaBlueprint): string {
  const W = bp.width;
  const H = bp.height;
  const theme = getPhaseTheme(bp.phase);
  const clusterMeta = CMS_TOPIC_CLUSTERS[bp.topicCluster];
  const isCover = bp.role === 'cover';

  const headline = isCover
    ? bp.postTitle.replace(/\{\{[^}]+\}\}/g, 'DemoWeb0đ')
    : bp.sceneVi.replace(/\{\{[^}]+\}\}/g, 'DemoWeb0đ');
  const subline = isCover ? bp.sceneVi : bp.caption;

  const titleLines = wrapTextLines(headline, isCover ? 34 : 38, 3);
  const subLines = wrapTextLines(subline, 46, 2);

  const roleBadge =
    bp.role === 'cover'
      ? `BÀI ${String(bp.postOrder).padStart(2, '0')}/60 · GIAI ĐOẠN ${bp.phase}`
      : `BÀI ${String(bp.postOrder).padStart(2, '0')}/60 · MINH HỌA #${bp.role.replace('inline_', '')}`;

  const diagramX = Math.round(W * 0.56);
  const diagramY = Math.round(H * 0.14);
  const diagramW = Math.round(W * 0.39);
  const diagramH = Math.round(H * 0.64);

  // Adaptive frosted watermark pill bottom-right (exact DemoWeb0đ spec)
  const wmW = 248;
  const wmH = 52;
  const wmX = W - wmW - 24;
  const wmY = H - wmH - 22;
  const wmBg = theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(11,25,44,0.88)';
  const wmBorder = theme.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.2)';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(bp.altText)}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bgStart}"/>
      <stop offset="100%" stop-color="${theme.bgEnd}"/>
    </linearGradient>
    <pattern id="gridPat" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${theme.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(11,25,44,0.045)'}" stroke-width="1"/>
    </pattern>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bgGrad)"/>
  <rect width="${W}" height="${H}" fill="url(#gridPat)"/>
  <rect x="0" y="0" width="12" height="${H}" fill="${theme.accent}"/>

  <!-- Unique subtle ambient orb per slot index -->
  <circle cx="${140 + ((bp.index * 37) % 240)}" cy="${H - 70}" r="180" fill="${theme.accent}" opacity="${theme.isDark ? '0.09' : '0.05'}"/>

  <!-- Left Content Column -->
  <rect x="58" y="54" width="330" height="34" rx="17" fill="${theme.badgeBg}"/>
  <text x="76" y="76" fill="${theme.badgeText}" font-size="13" font-weight="800" letter-spacing="0.8" font-family="system-ui, -apple-system, sans-serif">${escapeXml(roleBadge)}</text>

  <text x="58" y="122" fill="${theme.accent}" font-size="15" font-weight="800" font-family="system-ui, -apple-system, sans-serif">${escapeXml(clusterMeta.labelVi.toUpperCase())}</text>

  ${titleLines
    .map(
      (line, i) =>
        `<text x="58" y="${178 + i * 50}" fill="${theme.textPrimary}" font-size="${isCover ? 36 : 32}" font-weight="900" font-family="system-ui, -apple-system, sans-serif">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  ${subLines
    .map(
      (line, i) =>
        `<text x="58" y="${350 + i * 28}" fill="${theme.textMuted}" font-size="18" font-weight="500" font-family="system-ui, -apple-system, sans-serif">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Footer Metadata -->
  <rect x="58" y="${H - 76}" width="440" height="44" rx="12" fill="${theme.surface}" stroke="${theme.surfaceBorder}"/>
  <text x="76" y="${H - 49}" fill="${theme.textMuted}" font-size="13" font-weight="700" font-family="ui-monospace, monospace">R2 #${String(bp.index).padStart(3, '0')}/210 · ${escapeXml(bp.r2Key)}</text>

  <!-- Right Bespoke Diagram Card -->
  ${renderDiagramGraphic(bp.archetype, theme, bp, diagramX, diagramY, diagramW, diagramH)}

  <!-- Adaptive Watermark Pill: DemoWeb0đ -->
  <rect x="${wmX}" y="${wmY}" width="${wmW}" height="${wmH}" rx="26" fill="${wmBg}" stroke="${wmBorder}" stroke-width="1.2"/>
  <circle cx="${wmX + 26}" cy="${wmY + 26}" r="7" fill="#EF4444"/>
  <text x="${wmX + 44}" y="${wmY + 24}" fill="#FFFFFF" font-size="16" font-weight="900" font-family="system-ui, -apple-system, sans-serif">DemoWeb0đ</text>
  <text x="${wmX + 44}" y="${wmY + 41}" fill="#CBD5E1" font-size="11" font-weight="600" font-family="ui-monospace, monospace">ytuongkh.duyvo.win</text>
</svg>`;
}
