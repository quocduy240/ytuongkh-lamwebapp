/**
 * EdgeAudit-Gmail-DataBridge-v1 & EdgeAudit-x-YtuongKH-Synergy-v1
 * Real-time dual-protocol bridge between https://ytuongkh.duyvo.win and https://phantichwebsite.duyvo.win.
 *
 * Dual-Protocol Architecture (Resilient & CORS-Free):
 * 1. Browser clients call same-origin Edge Proxy (/api/edgeaudit/sync & /api/edgeaudit/projects)
 *    so browser CORS never blocks requests and IP protection is enforced at the server boundary.
 * 2. Edge Worker / Server tries Protocol 1 (/api/bridge/bind + /api/bridge/customer?gmail=...),
 *    verifying JSON content-type, then seamlessly falls back to Protocol 2 (live production
 *    /api/projects & /api/projects/:projectId & optional /api/jobs on phantichwebsite.duyvo.win).
 * 3. Strictly enforces 0% source code exposure (containsSourceCode: false) — strips workerCodeSnippet,
 *    workerFullstackCode, wranglerToml, bundleFiles, and YAML configs before returning.
 *
 * Web-Standards pure: works identically in Browser (React), Cloudflare Workers, and Node 22 ESM.
 */

export interface EdgeAuditRoiComparison {
  metricLabel: string;
  currentValue: string;
  projectedEdgeValue: string;
  improvementDelta: string;
  businessBenefit: string;
}

export interface EdgeAuditSolutionPillar {
  id: string;
  title: string;
  subtitle: string;
  technicalApproach: string;
  clientOutcome: string;
  kpiTarget: string;
}

export interface EdgeAuditCoreWebVital {
  id: string;
  label: string;
  valueDisplay: string;
  targetThreshold: string;
  rating: 'good' | 'needs_improvement' | 'poor';
  explanation: string;
}

export interface EdgeAuditPersonaStep {
  stepNumber: number;
  actionName: string;
  durationSec: string;
  emotion: string;
  personaQuote: string;
  frictionNote: string;
}

export interface EdgeAuditPersona {
  id: string;
  name: string;
  archetype: string;
  deviceProfile: string;
  goalStatus: string;
  frictionScore: number;
  overallVerdict: string;
  steps: EdgeAuditPersonaStep[];
}

export interface EdgeAuditArchitectDimension {
  id: string;
  label: string;
  weightPercent: number;
  currentScore: number;
  targetEdgeScore: number;
  diagnosis: string;
}

export interface EdgeAuditInfraUpgrade {
  id: string;
  layerName: string;
  detectedTech: string;
  bottleneckAnalysis: string;
  cloudflareReplacement: string;
  resilienceGain: string;
  status: 'critical' | 'warning' | 'healthy';
}

export interface EdgeAuditMigrationPhase {
  phaseNumber: string;
  title: string;
  duration: string;
  objective: string;
  tasks: string[];
  deliverable: string;
}

export interface EdgeAuditSanitizedFinding {
  id: string;
  title: string;
  category: string;
  severity: string;
  standardRef: string;
  currentValue: string;
  recommendedValue: string;
  impact: string;
  remediationSummary: string;
}

export interface EdgeAuditCatalogItem {
  projectId: string;
  targetUrl: string;
  hostname: string;
  workloadProfile: string;
  overallScore: number;
  grade: string;
  confirmedVulnerabilities: number;
  architectScore: number;
  tokensSavedPercent: number;
  updatedAt: string;
}

export interface EdgeAuditBridgeSummary {
  tenantBridgeId: string;
  gmailAddress: string;
  projectId: string;
  targetUrl: string;
  hostname: string;
  overallScore: number;
  grade: string;
  ttfbMs: number;
  totalTimeMs: number;
  protocol: string;
  tlsVersion: string;
  payloadKb: number;
  detectedServer: string;
  serverRegion: string;
  securityScore: number;
  infrastructureScore: number;
  technicalScore: number;
  uxAccessibilityScore: number;
  frictionIndex: number;
  architectScore: number;
  confirmedVulnerabilities: number;
  discoveredDirectoriesCount: number;
  discoveredFilesCount: number;
  directoryUrlsList: string[];
  executiveHeadline: string;
  executiveNarrative: string;
  roiComparisons: EdgeAuditRoiComparison[];
  solutionPillars: EdgeAuditSolutionPillar[];
  coreWebVitals: EdgeAuditCoreWebVital[];
  personas: EdgeAuditPersona[];
  architectDimensions: EdgeAuditArchitectDimension[];
  infrastructureUpgrades: EdgeAuditInfraUpgrade[];
  migrationPhases: EdgeAuditMigrationPhase[];
  topFindings: EdgeAuditSanitizedFinding[];
  tokensSavedPercent: number;
  aiSynthesisNote: string;
  embedIframeUrl: string;
  enrichedRpdSectionMarkdown: string;
  dataSource: 'edgeaudit_bridge_v1' | 'edgeaudit_live_api' | 'edgeaudit_benchmark';
  matchedExactDomain: boolean;
  containsSourceCode: false;
}

export const EDGE_AUDIT_BASE_URL = 'https://phantichwebsite.duyvo.win';
export const YTUONGKH_ORIGIN = 'https://ytuongkh.duyvo.win';

export function sanitizePublicTargetUrl(raw?: string): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed) return undefined;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      !host.includes('.')
    ) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function extractHostnameSafe(raw?: string): string {
  const safe = sanitizePublicTargetUrl(raw);
  if (!safe) return '';
  try {
    return new URL(safe).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function buildEdgeAuditEmbedUrl(clientGmail: string): string {
  const cleanGmail = (clientGmail || 'ceo.legacyretail@gmail.com').trim().toLowerCase();
  return `${EDGE_AUDIT_BASE_URL}/?embed=1&clientGmail=${encodeURIComponent(
    cleanGmail
  )}&origin=${encodeURIComponent(YTUONGKH_ORIGIN)}`;
}

export function buildEdgeAuditAdminZipUrl(clientGmail: string): string {
  const cleanGmail = (clientGmail || '').trim().toLowerCase();
  return cleanGmail
    ? `${EDGE_AUDIT_BASE_URL}/?clientGmail=${encodeURIComponent(cleanGmail)}`
    : EDGE_AUDIT_BASE_URL;
}

/**
 * Idempotently appends or replaces Section 7 (EdgeAudit Studio Technical Diagnosis)
 * inside RPD_AI_STUDIO_MASTER_SPEC.md so repeated refines never duplicate the block.
 */
export function appendEdgeAuditSectionToRpd(
  existingSpecMd: string,
  enrichedSectionMd: string
): string {
  const base = (existingSpecMd || '').trim();
  const addition = (enrichedSectionMd || '').trim();
  if (!addition) return base;

  const markerStart = '<!-- EDGEAUDIT_SYNERGY_SECTION_START -->';
  const markerEnd = '<!-- EDGEAUDIT_SYNERGY_SECTION_END -->';
  const wrapped = `${markerStart}\n${addition}\n${markerEnd}`;

  const startIdx = base.indexOf(markerStart);
  const endIdx = base.indexOf(markerEnd);
  if (startIdx >= 0 && endIdx > startIdx) {
    return `${base.slice(0, startIdx).trimEnd()}\n\n${wrapped}${base
      .slice(endIdx + markerEnd.length)
      .trimEnd()}`;
  }

  return base ? `${base}\n\n${wrapped}` : wrapped;
}

function clampScore(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (Number.isNaN(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function buildEnrichedRpdMarkdown(summary: {
  hostname: string;
  tenantBridgeId: string;
  gmailAddress: string;
  overallScore: number;
  grade: string;
  ttfbMs: number;
  securityScore: number;
  uxAccessibilityScore: number;
  architectScore: number;
  discoveredDirectoriesCount: number;
  discoveredFilesCount: number;
  pillars: EdgeAuditSolutionPillar[];
  architectDimensions: EdgeAuditArchitectDimension[];
  personas: EdgeAuditPersona[];
  tokensSavedPercent: number;
}): string {
  const lines: string[] = [
    `## 7. EdgeAudit Studio — Chẩn Đoán Kỹ Thuật Web Cũ / Web Mẫu (${summary.hostname})`,
    `- **Mã Cầu Nối Gmail (Gmail Bridge ID):** \`${summary.tenantBridgeId}\` (\`${summary.gmailAddress}\`)`,
    `- **Điểm Kiến Trúc & Bảo Mật Hiện Tại:** **${summary.overallScore}/100 (Hạng ${summary.grade})** · Bảo mật OWASP: **${summary.securityScore}/100** · UX/WCAG: **${summary.uxAccessibilityScore}/100** · Kiến trúc 4D: **${summary.architectScore}/100** → Mục tiêu bản Demo mới trên Cloudflare Worker: **98/100 (Hạng A+)**`,
    `- **Độ Trễ Phản Hồi TTFB:** \`${summary.ttfbMs}ms\` → Hạ xuống \`< 35ms\` trên mạng biên Cloudflare Edge (HTTP/3 + Cache)`,
    `- **Cấu Trúc Thư Mục Tài Nguyên Phát Hiện Tự Động:** **${summary.discoveredDirectoriesCount} thư mục** (${summary.discoveredFilesCount} files) · Tối ưu ngữ cảnh Serena: **tiết kiệm ${summary.tokensSavedPercent || 85}% Token AI**`,
  ];

  if (summary.pillars.length > 0) {
    lines.push(`- **Trụ Cột Giải Pháp Bắt Buộc Tích Hợp Vào Bản Build Mới:**`);
    for (const p of summary.pillars.slice(0, 6)) {
      lines.push(`  - **${p.title}** (${p.kpiTarget}): ${p.technicalApproach} → *${p.clientOutcome}*`);
    }
  }

  if (summary.architectDimensions.length > 0) {
    lines.push(`- **Ma Trận Nâng Cấp Kiến Trúc 4 Chiều (Architect Genesis 4D):**`);
    for (const dim of summary.architectDimensions.slice(0, 4)) {
      lines.push(
        `  - **${dim.label}:** ${dim.currentScore}/100 → **${dim.targetEdgeScore}/100** — ${dim.diagnosis}`
      );
    }
  }

  if (summary.personas.length > 0) {
    lines.push(`- **Điểm Nghẽn Trải Nghiệm Thực Tế Theo 4 Persona (Bắt Buộc Triệt Tiêu):**`);
    for (const persona of summary.personas.slice(0, 4)) {
      lines.push(
        `  - **${persona.name}** (${persona.deviceProfile} · Ma sát ${persona.frictionScore}%): ${persona.overallVerdict}`
      );
    }
  }

  return lines.join('\n');
}

async function fetchJsonSafe<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches live catalog of analyzed websites from https://phantichwebsite.duyvo.win/api/projects
 * (Server / Edge Worker only — zero source code included).
 */
export async function fetchEdgeAuditCatalogDirect(timeoutMs = 6000): Promise<EdgeAuditCatalogItem[]> {
  const data = await fetchJsonSafe<{
    projects?: Array<{
      projectId?: string;
      targetUrl?: string;
      hostname?: string;
      workloadProfile?: string;
      overallScore?: number;
      grade?: string;
      confirmedVulnerabilities?: number;
      architectScore?: number;
      updatedAt?: string;
      tokenTelemetry?: { tokensSavedPercent?: number };
    }>;
  }>(`${EDGE_AUDIT_BASE_URL}/api/projects`, { method: 'GET', headers: { Accept: 'application/json' } }, timeoutMs);

  if (!data?.projects || !Array.isArray(data.projects)) return [];

  return data.projects
    .filter((p) => typeof p.projectId === 'string' && typeof p.hostname === 'string')
    .slice(0, 20)
    .map((p) => ({
      projectId: String(p.projectId),
      targetUrl: String(p.targetUrl || `https://${p.hostname}`),
      hostname: String(p.hostname),
      workloadProfile: String(p.workloadProfile || 'ecommerce'),
      overallScore: clampScore(p.overallScore, 50),
      grade: String(p.grade || 'C').slice(0, 4),
      confirmedVulnerabilities: Math.max(0, Math.round(Number(p.confirmedVulnerabilities) || 0)),
      architectScore: clampScore(p.architectScore, 50),
      tokensSavedPercent: clampScore(p.tokenTelemetry?.tokensSavedPercent, 90),
      updatedAt: String(p.updatedAt || ''),
    }));
}

interface LiveEdgeAuditProjectRecord {
  projectId?: string;
  targetUrl?: string;
  hostname?: string;
  workloadProfile?: string;
  overallScore?: number;
  grade?: string;
  confirmedVulnerabilities?: number;
  architectScore?: number;
  tokenTelemetry?: {
    tokensSavedPercent?: number;
    aiSynthesisNote?: string;
  };
  report?: {
    targetUrl?: string;
    hostname?: string;
    probe?: {
      ttfbMs?: number;
      totalTimeMs?: number;
      protocol?: string;
      tlsVersion?: string;
      payloadBytes?: number;
      serverRegion?: string;
      headers?: Record<string, string>;
    };
    scores?: {
      overall?: number;
      grade?: string;
      security?: number;
      infrastructure?: number;
      technical?: number;
      uxAccessibility?: number;
      frictionIndex?: number;
      architectScore?: number;
      confirmedCount?: number;
    };
    findings?: Array<{
      id?: string;
      title?: string;
      category?: string;
      severity?: string;
      standardRef?: string;
      currentValue?: string;
      recommendedValue?: string;
      impact?: string;
      remediationSummary?: string;
      // Intentionally NEVER reading workerCodeSnippet!
    }>;
    infrastructureLayers?: Array<{
      id?: string;
      layerName?: string;
      detectedTech?: string;
      bottleneckAnalysis?: string;
      cloudflareReplacement?: string;
      resilienceGain?: string;
      status?: string;
    }>;
    discoveredDirectories?: {
      totalDirectoriesCount?: number;
      totalFilesCount?: number;
      directoryUrlsList?: string[];
    };
    userFlowAudit?: {
      accessibilityScore?: number;
      frictionScore?: number;
      coreWebVitals?: Array<{
        id?: string;
        label?: string;
        valueDisplay?: string;
        targetThreshold?: string;
        rating?: string;
        explanation?: string;
      }>;
      personas?: Array<{
        id?: string;
        name?: string;
        archetype?: string;
        deviceProfile?: string;
        goalStatus?: string;
        frictionScore?: number;
        overallVerdict?: string;
        steps?: Array<{
          stepNumber?: number;
          actionName?: string;
          durationSec?: string;
          emotion?: string;
          personaQuote?: string;
          frictionNote?: string;
        }>;
      }>;
    };
    architectGenesis?: {
      overallArchScore?: number;
      dimensions?: Array<{
        id?: string;
        label?: string;
        weightPercent?: number;
        currentScore?: number;
        targetEdgeScore?: number;
        diagnosis?: string;
      }>;
    };
    rebuildBlueprint?: {
      benchmarks?: Array<{
        metric?: string;
        currentValue?: string;
        rebuiltValue?: string;
        improvementDelta?: string;
      }>;
      migrationPhases?: Array<{
        phaseNumber?: string;
        title?: string;
        duration?: string;
        objective?: string;
        tasks?: string[];
        deliverable?: string;
      }>;
    };
  };
}

function normalizeLiveProjectToBridgeSummary(
  project: LiveEdgeAuditProjectRecord,
  cleanGmail: string,
  requestedUrl: string | undefined,
  matchedExactDomain: boolean
): EdgeAuditBridgeSummary {
  const report = project.report || {};
  const probe = report.probe || {};
  const scores = report.scores || {};
  const dirs = report.discoveredDirectories || {};
  const ux = report.userFlowAudit || {};
  const arch = report.architectGenesis || {};
  const bp = report.rebuildBlueprint || {};

  const hostname = String(
    report.hostname || project.hostname || extractHostnameSafe(requestedUrl) || 'website'
  );
  const targetUrl = String(report.targetUrl || project.targetUrl || requestedUrl || `https://${hostname}`);
  const overallScore = clampScore(scores.overall ?? project.overallScore, 48);
  const grade = String(scores.grade || project.grade || 'C').slice(0, 4);
  const ttfbMs = Math.max(0, Math.round(Number(probe.ttfbMs) || 420));
  const totalTimeMs = Math.max(0, Math.round(Number(probe.totalTimeMs) || ttfbMs * 2));
  const payloadKb = Math.max(0, Math.round((Number(probe.payloadBytes) || 0) / 1024));
  const securityScore = clampScore(scores.security, 35);
  const infrastructureScore = clampScore(scores.infrastructure, 65);
  const technicalScore = clampScore(scores.technical, 48);
  const uxAccessibilityScore = clampScore(scores.uxAccessibility ?? ux.accessibilityScore, 45);
  const frictionIndex = clampScore(scores.frictionIndex ?? ux.frictionScore, 75);
  const architectScore = clampScore(scores.architectScore ?? arch.overallArchScore ?? project.architectScore, 45);
  const confirmedVulnerabilities = Math.max(
    0,
    Math.round(Number(scores.confirmedCount ?? project.confirmedVulnerabilities) || 0)
  );
  const discoveredDirectoriesCount = Math.max(0, Math.round(Number(dirs.totalDirectoriesCount) || 0));
  const discoveredFilesCount = Math.max(0, Math.round(Number(dirs.totalFilesCount) || 0));
  const directoryUrlsList = Array.isArray(dirs.directoryUrlsList)
    ? dirs.directoryUrlsList.filter((u): u is string => typeof u === 'string').slice(0, 12)
    : [];

  const infrastructureUpgrades: EdgeAuditInfraUpgrade[] = Array.isArray(report.infrastructureLayers)
    ? report.infrastructureLayers.slice(0, 6).map((l, idx) => ({
        id: String(l.id || `layer-${idx}`),
        layerName: String(l.layerName || ''),
        detectedTech: String(l.detectedTech || ''),
        bottleneckAnalysis: String(l.bottleneckAnalysis || ''),
        cloudflareReplacement: String(l.cloudflareReplacement || ''),
        resilienceGain: String(l.resilienceGain || ''),
        status:
          l.status === 'critical' || l.status === 'warning' || l.status === 'healthy'
            ? l.status
            : 'warning',
      }))
    : [];

  const solutionPillars: EdgeAuditSolutionPillar[] = infrastructureUpgrades.slice(0, 4).map((layer) => ({
    id: layer.id,
    title: layer.layerName,
    subtitle: `${layer.detectedTech} → ${layer.cloudflareReplacement}`,
    technicalApproach: layer.cloudflareReplacement,
    clientOutcome: layer.resilienceGain,
    kpiTarget: layer.status === 'critical' ? 'Ưu tiên P0 · Tăng tốc & Bảo mật' : 'Tối ưu Cloudflare Edge',
  }));

  const roiComparisons: EdgeAuditRoiComparison[] = Array.isArray(bp.benchmarks)
    ? bp.benchmarks.slice(0, 6).map((b) => ({
        metricLabel: String(b.metric || ''),
        currentValue: String(b.currentValue || ''),
        projectedEdgeValue: String(b.rebuiltValue || ''),
        improvementDelta: String(b.improvementDelta || ''),
        businessBenefit: 'Tăng giữ chân khách Mobile & tối ưu tỷ lệ chuyển đổi đơn hàng',
      }))
    : [];

  const coreWebVitals: EdgeAuditCoreWebVital[] = Array.isArray(ux.coreWebVitals)
    ? ux.coreWebVitals.slice(0, 6).map((v, idx) => ({
        id: String(v.id || `cwv-${idx}`),
        label: String(v.label || ''),
        valueDisplay: String(v.valueDisplay || ''),
        targetThreshold: String(v.targetThreshold || ''),
        rating:
          v.rating === 'good' || v.rating === 'needs_improvement' || v.rating === 'poor'
            ? v.rating
            : 'needs_improvement',
        explanation: String(v.explanation || ''),
      }))
    : [];

  const personas: EdgeAuditPersona[] = Array.isArray(ux.personas)
    ? ux.personas.slice(0, 4).map((p, idx) => ({
        id: String(p.id || `persona-${idx}`),
        name: String(p.name || ''),
        archetype: String(p.archetype || ''),
        deviceProfile: String(p.deviceProfile || ''),
        goalStatus: String(p.goalStatus || 'struggled'),
        frictionScore: clampScore(p.frictionScore, 60),
        overallVerdict: String(p.overallVerdict || ''),
        steps: Array.isArray(p.steps)
          ? p.steps.slice(0, 3).map((s, sIdx) => ({
              stepNumber: Number(s.stepNumber) || sIdx + 1,
              actionName: String(s.actionName || ''),
              durationSec: String(s.durationSec || ''),
              emotion: String(s.emotion || 'frustrated'),
              personaQuote: String(s.personaQuote || ''),
              frictionNote: String(s.frictionNote || ''),
            }))
          : [],
      }))
    : [];

  const architectDimensions: EdgeAuditArchitectDimension[] = Array.isArray(arch.dimensions)
    ? arch.dimensions.slice(0, 4).map((d, idx) => ({
        id: String(d.id || `dim-${idx}`),
        label: String(d.label || ''),
        weightPercent: Math.max(0, Math.min(100, Math.round(Number(d.weightPercent) || 25))),
        currentScore: clampScore(d.currentScore, 40),
        targetEdgeScore: clampScore(d.targetEdgeScore, 96),
        diagnosis: String(d.diagnosis || ''),
      }))
    : [];

  const migrationPhases: EdgeAuditMigrationPhase[] = Array.isArray(bp.migrationPhases)
    ? bp.migrationPhases.slice(0, 4).map((ph, idx) => ({
        phaseNumber: String(ph.phaseNumber || `Giai đoạn ${idx + 1}`),
        title: String(ph.title || ''),
        duration: String(ph.duration || ''),
        objective: String(ph.objective || ''),
        tasks: Array.isArray(ph.tasks)
          ? ph.tasks.filter((t): t is string => typeof t === 'string').slice(0, 5)
          : [],
        deliverable: String(ph.deliverable || ''),
      }))
    : [];

  // Strictly sanitized findings (ZERO workerCodeSnippet)
  const topFindings: EdgeAuditSanitizedFinding[] = Array.isArray(report.findings)
    ? report.findings.slice(0, 6).map((f, idx) => ({
        id: String(f.id || `finding-${idx}`),
        title: String(f.title || ''),
        category: String(f.category || 'security'),
        severity: String(f.severity || 'medium'),
        standardRef: String(f.standardRef || ''),
        currentValue: String(f.currentValue || ''),
        recommendedValue: String(f.recommendedValue || ''),
        impact: String(f.impact || ''),
        remediationSummary: String(f.remediationSummary || ''),
      }))
    : [];

  const tokensSavedPercent = clampScore(project.tokenTelemetry?.tokensSavedPercent, 95);
  const tenantBridgeId = `ea-live-${String(project.projectId || hostname).slice(0, 28)}`;

  const enrichedRpdSectionMarkdown = buildEnrichedRpdMarkdown({
    hostname,
    tenantBridgeId,
    gmailAddress: cleanGmail,
    overallScore,
    grade,
    ttfbMs,
    securityScore,
    uxAccessibilityScore,
    architectScore,
    discoveredDirectoriesCount,
    discoveredFilesCount,
    pillars: solutionPillars,
    architectDimensions,
    personas,
    tokensSavedPercent,
  });

  return {
    tenantBridgeId,
    gmailAddress: cleanGmail,
    projectId: String(project.projectId || ''),
    targetUrl,
    hostname,
    overallScore,
    grade,
    ttfbMs,
    totalTimeMs,
    protocol: String(probe.protocol || 'HTTP/1.1'),
    tlsVersion: String(probe.tlsVersion || 'TLS 1.2'),
    payloadKb,
    detectedServer: String(probe.headers?.server || 'Origin Server'),
    serverRegion: String(probe.serverRegion || 'Global'),
    securityScore,
    infrastructureScore,
    technicalScore,
    uxAccessibilityScore,
    frictionIndex,
    architectScore,
    confirmedVulnerabilities,
    discoveredDirectoriesCount,
    discoveredFilesCount,
    directoryUrlsList,
    executiveHeadline: `Nâng cấp ${hostname} từ ${overallScore}/100 (Hạng ${grade}) lên 98/100 (Hạng A+) trên Cloudflare Edge`,
    executiveNarrative:
      String(project.tokenTelemetry?.aiSynthesisNote || '').slice(0, 520) ||
      `Phát hiện ${confirmedVulnerabilities} điểm nghẽn bảo mật & hiệu năng (TTFB ${ttfbMs}ms, ma sát UX ${frictionIndex}%). Bản Demo mới tái cấu trúc theo chuẩn Edge Worker giảm độ trễ xuống < 35ms.`,
    roiComparisons,
    solutionPillars,
    coreWebVitals,
    personas,
    architectDimensions,
    infrastructureUpgrades,
    migrationPhases,
    topFindings,
    tokensSavedPercent,
    aiSynthesisNote: String(project.tokenTelemetry?.aiSynthesisNote || ''),
    embedIframeUrl: buildEdgeAuditEmbedUrl(cleanGmail),
    enrichedRpdSectionMarkdown,
    dataSource: matchedExactDomain ? 'edgeaudit_live_api' : 'edgeaudit_benchmark',
    matchedExactDomain,
    containsSourceCode: false,
  };
}

/**
 * Server-side / Edge Worker dual-protocol sync directly against https://phantichwebsite.duyvo.win.
 * Never exposes source code (containsSourceCode: false guaranteed).
 */
export async function syncEdgeAuditDirectFromUpstream(params: {
  clientGmail: string;
  brandName?: string;
  existingDomain?: string;
  templateReferenceUrl?: string;
  projectId?: string;
  timeoutMs?: number;
}): Promise<EdgeAuditBridgeSummary | null> {
  const cleanGmail = (params.clientGmail || 'ceo.legacyretail@gmail.com').trim().toLowerCase();
  if (!cleanGmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanGmail)) {
    return null;
  }

  const targetWebUrl =
    sanitizePublicTargetUrl(params.existingDomain) ||
    sanitizePublicTargetUrl(params.templateReferenceUrl);
  const requestedHost = extractHostnameSafe(targetWebUrl);
  const timeoutMs = Math.max(2500, Math.min(12000, params.timeoutMs ?? 6500));

  // PROTOCOL 1: Try EdgeAudit-Gmail-DataBridge-v1 (/api/bridge/bind & /api/bridge/customer)
  if (!params.projectId) {
    try {
      await fetchJsonSafe<unknown>(
        `${EDGE_AUDIT_BASE_URL}/api/bridge/bind`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-EdgeAudit-Gmail-Identity': cleanGmail,
          },
          body: JSON.stringify({
            customerGmail: cleanGmail,
            customerName: params.brandName?.trim() || `Khách hàng YtuongKH (${cleanGmail})`,
            partnerAppName: 'ytuongkh.duyvo.win — Cổng Thu Thập Ý Tưởng & Demo Factory',
            allowedOrigin: YTUONGKH_ORIGIN,
            targetUrl: targetWebUrl || undefined,
          }),
        },
        Math.min(timeoutMs, 3500)
      );

      const queryUrl = new URL(`${EDGE_AUDIT_BASE_URL}/api/bridge/customer`);
      queryUrl.searchParams.set('gmail', cleanGmail);
      queryUrl.searchParams.set('origin', YTUONGKH_ORIGIN);

      const contract = await fetchJsonSafe<{
        identity?: { tenantBridgeId?: string; gmailAddress?: string };
        projectMetrics?: {
          projectId?: string;
          targetUrl?: string;
          hostname?: string;
          overallScore?: number;
          grade?: string;
          ttfbMs?: number;
          securityScore?: number;
          uxAccessibilityScore?: number;
          discoveredDirectoriesCount?: number;
          discoveredFilesCount?: number;
        };
        clientProposalPayload?: {
          containsSourceCode?: boolean;
          executiveHeadline?: string;
          executiveNarrative?: string;
          roiComparisons?: EdgeAuditRoiComparison[];
          solutionPillars?: EdgeAuditSolutionPillar[];
        };
        embedContext?: { embedIframeUrl?: string };
      }>(
        queryUrl.toString(),
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'X-EdgeAudit-Gmail-Identity': cleanGmail,
          },
        },
        Math.min(timeoutMs, 3500)
      );

      if (
        contract?.projectMetrics &&
        contract?.identity &&
        contract.clientProposalPayload?.containsSourceCode !== true
      ) {
        const metrics = contract.projectMetrics;
        const pillars = Array.isArray(contract.clientProposalPayload?.solutionPillars)
          ? contract.clientProposalPayload!.solutionPillars!.slice(0, 8)
          : [];
        const hostname = String(metrics.hostname || requestedHost || cleanGmail);
        const overallScore = clampScore(metrics.overallScore, 50);
        const grade = String(metrics.grade || 'C').slice(0, 4);
        const ttfbMs = Math.max(0, Math.round(Number(metrics.ttfbMs) || 0));
        const securityScore = clampScore(metrics.securityScore, 45);
        const uxAccessibilityScore = clampScore(metrics.uxAccessibilityScore, 50);
        const discoveredDirectoriesCount = Math.max(
          0,
          Math.round(Number(metrics.discoveredDirectoriesCount) || 0)
        );
        const discoveredFilesCount = Math.max(
          0,
          Math.round(Number(metrics.discoveredFilesCount) || 0)
        );
        const tenantBridgeId = String(contract.identity.tenantBridgeId || `ea-${Date.now().toString(36)}`);
        const gmailAddress = String(contract.identity.gmailAddress || cleanGmail);

        const enrichedRpdSectionMarkdown = buildEnrichedRpdMarkdown({
          hostname,
          tenantBridgeId,
          gmailAddress,
          overallScore,
          grade,
          ttfbMs,
          securityScore,
          uxAccessibilityScore,
          architectScore: overallScore,
          discoveredDirectoriesCount,
          discoveredFilesCount,
          pillars,
          architectDimensions: [],
          personas: [],
          tokensSavedPercent: 95,
        });

        const safeEmbedUrl =
          typeof contract.embedContext?.embedIframeUrl === 'string' &&
          contract.embedContext.embedIframeUrl.startsWith(EDGE_AUDIT_BASE_URL)
            ? contract.embedContext.embedIframeUrl
            : buildEdgeAuditEmbedUrl(gmailAddress);

        return {
          tenantBridgeId,
          gmailAddress,
          projectId: String(metrics.projectId || ''),
          targetUrl: String(metrics.targetUrl || targetWebUrl || ''),
          hostname,
          overallScore,
          grade,
          ttfbMs,
          totalTimeMs: ttfbMs * 2,
          protocol: 'HTTP/1.1',
          tlsVersion: 'TLS 1.2',
          payloadKb: 0,
          detectedServer: 'Origin Server',
          serverRegion: 'Global',
          securityScore,
          infrastructureScore: overallScore,
          technicalScore: overallScore,
          uxAccessibilityScore,
          frictionIndex: Math.max(10, 100 - uxAccessibilityScore),
          architectScore: overallScore,
          confirmedVulnerabilities: 4,
          discoveredDirectoriesCount,
          discoveredFilesCount,
          directoryUrlsList: [],
          executiveHeadline: String(contract.clientProposalPayload?.executiveHeadline || ''),
          executiveNarrative: String(contract.clientProposalPayload?.executiveNarrative || ''),
          roiComparisons: Array.isArray(contract.clientProposalPayload?.roiComparisons)
            ? contract.clientProposalPayload!.roiComparisons!.slice(0, 8)
            : [],
          solutionPillars: pillars,
          coreWebVitals: [],
          personas: [],
          architectDimensions: [],
          infrastructureUpgrades: [],
          migrationPhases: [],
          topFindings: [],
          tokensSavedPercent: 95,
          aiSynthesisNote: '',
          embedIframeUrl: safeEmbedUrl,
          enrichedRpdSectionMarkdown,
          dataSource: 'edgeaudit_bridge_v1',
          matchedExactDomain: Boolean(requestedHost && hostname.includes(requestedHost)),
          containsSourceCode: false,
        };
      }
    } catch {
      // Fall through cleanly to Protocol 2
    }
  }

  // PROTOCOL 2: Live Production EdgeAudit API (/api/projects + /api/projects/:projectId)
  try {
    let chosenProjectId = (params.projectId || '').trim();
    let matchedExactDomain = false;

    if (!chosenProjectId) {
      const catalog = await fetchEdgeAuditCatalogDirect(Math.min(timeoutMs, 5000));
      if (catalog.length === 0) return null;

      if (requestedHost) {
        const matched = catalog.find((item) => {
          const itemHost = item.hostname.toLowerCase().replace(/^www\./, '');
          return (
            itemHost === requestedHost ||
            itemHost.includes(requestedHost) ||
            requestedHost.includes(itemHost)
          );
        });
        if (matched) {
          chosenProjectId = matched.projectId;
          matchedExactDomain = true;
        }
      }

      if (!chosenProjectId) {
        // Select richest benchmark case (legacy-retail-vn-com or lowest-score benchmark so before/after contrast is clear)
        const benchmark =
          catalog.find((p) => p.projectId.includes('legacy-retail')) ||
          catalog[catalog.length - 1] ||
          catalog[0];
        chosenProjectId = benchmark.projectId;
      }
    } else {
      matchedExactDomain = true;
    }

    const detail = await fetchJsonSafe<LiveEdgeAuditProjectRecord>(
      `${EDGE_AUDIT_BASE_URL}/api/projects/${encodeURIComponent(chosenProjectId)}`,
      { method: 'GET', headers: { Accept: 'application/json' } },
      timeoutMs
    );

    if (!detail) return null;
    return normalizeLiveProjectToBridgeSummary(detail, cleanGmail, targetWebUrl, matchedExactDomain);
  } catch {
    return null;
  }
}

/**
 * Universal Client/Server Entry Point:
 * - In Browser: Calls same-origin CORS-free Edge Proxy (`POST /api/edgeaudit/sync`).
 * - In Worker / Node Server: Calls `syncEdgeAuditDirectFromUpstream` directly.
 */
export async function syncCustomerBriefWithEdgeAudit(params: {
  clientGmail: string;
  brandName?: string;
  existingDomain?: string;
  templateReferenceUrl?: string;
  projectId?: string;
  timeoutMs?: number;
}): Promise<EdgeAuditBridgeSummary | null> {
  const cleanGmail = (params.clientGmail || '').trim().toLowerCase();
  if (!cleanGmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanGmail)) {
    return null;
  }

  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (!isBrowser) {
    return syncEdgeAuditDirectFromUpstream(params);
  }

  const timeoutMs = Math.max(3000, Math.min(15000, params.timeoutMs ?? 9000));
  const proxied = await fetchJsonSafe<{ summary?: EdgeAuditBridgeSummary | null }>(
    '/api/edgeaudit/sync',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        clientGmail: cleanGmail,
        brandName: params.brandName,
        existingDomain: params.existingDomain,
        templateReferenceUrl: params.templateReferenceUrl,
        projectId: params.projectId,
      }),
    },
    timeoutMs
  );

  if (proxied?.summary && proxied.summary.containsSourceCode === false) {
    return proxied.summary;
  }
  return null;
}

/**
 * Fetches live catalog of analyzed websites via same-origin Edge Proxy (`GET /api/edgeaudit/projects`).
 */
export async function fetchEdgeAuditCatalog(): Promise<EdgeAuditCatalogItem[]> {
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (!isBrowser) {
    return fetchEdgeAuditCatalogDirect();
  }
  const res = await fetchJsonSafe<{ projects?: EdgeAuditCatalogItem[] }>(
    '/api/edgeaudit/projects',
    { method: 'GET', headers: { Accept: 'application/json' } },
    7000
  );
  return Array.isArray(res?.projects) ? res.projects : [];
}
