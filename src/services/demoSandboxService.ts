import { DEMO_TEMPLATE_REGISTRY } from '../data/demoTemplates.ts';
import type {
  DemoDraftState,
  DemoTemplateId,
  SandboxInteractionEvent,
  SandboxLeadContact,
  SandboxVisitorSession,
  VisitorSegment,
} from '../types/demoSandbox.ts';
import type { Language } from '../types/ideaForm.ts';

const DRAFTS_STORAGE_KEY = 'dv_demo_sandbox_drafts_v1';
const VISITOR_STORAGE_KEY = 'dv_demo_sandbox_visitor_v1';
const VISITORS_DIR_STORAGE_KEY = 'dv_demo_sandbox_visitors_dir_v1';
const SESSION_SYNC_ENDPOINT = '/api/sandbox/sessions';

const MAX_EVENTS_LOG = 15;
const MAX_LOCAL_DIRECTORY = 40;

const HIGH_INTENT_EVENTS = new Set<SandboxInteractionEvent['type']>([
  'edit_object',
  'add_article',
  'add_video',
  'toggle_module',
  'click_contact',
  'open_admin_sandbox',
]);

export function sanitizeExternalHttpsUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Safely extracts an 11-character YouTube Video ID from standard watch, youtu.be, shorts, or embed URLs.
 */
export function extractYoutubeVideoId(rawUrl?: string | null): string | null {
  const safeUrl = sanitizeExternalHttpsUrl(rawUrl);
  if (!safeUrl) return null;
  try {
    const parsed = new URL(safeUrl);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    let candidate = '';
    if (host === 'youtu.be') {
      candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v') || '';
      } else {
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') {
          candidate = parts[1] || '';
        }
      }
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

export function computeVisitorSegment(session: {
  lead?: SandboxLeadContact;
  visitCount: number;
  totalEdits: number;
  demosExplored: DemoTemplateId[];
  eventsLog: SandboxInteractionEvent[];
}): VisitorSegment {
  if (session.lead && session.lead.fullName.trim()) {
    return 'registered';
  }
  if (session.visitCount >= 2) {
    return 'returning';
  }
  const hasHighIntentAction = session.eventsLog.some((e) => HIGH_INTENT_EVENTS.has(e.type));
  if (session.totalEdits >= 2 || session.demosExplored.length >= 2 || hasHighIntentAction) {
    return 'potential';
  }
  return 'anonymous';
}

function generateVisitorId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `VIS-${stamp}-${rand}`;
}

export function loadDraftForTemplate(
  templateId: DemoTemplateId,
  lang: Language
): DemoDraftState {
  const registryDef = DEMO_TEMPLATE_REGISTRY[templateId] || DEMO_TEMPLATE_REGISTRY.minimal_modern;
  const fallback = registryDef.buildInitialDraft(lang);
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, Partial<DemoDraftState>>;
    const saved = parsed[templateId];
    if (!saved || typeof saved !== 'object') return fallback;
    return {
      ...fallback,
      ...saved,
      templateId,
      modules: { ...fallback.modules, ...(saved.modules || {}) },
      metrics: Array.isArray(saved.metrics) && saved.metrics.length > 0 ? saved.metrics : fallback.metrics,
      services: Array.isArray(saved.services) ? saved.services : fallback.services,
      articles: Array.isArray(saved.articles) ? saved.articles : fallback.articles,
      videos: Array.isArray(saved.videos) ? saved.videos : fallback.videos,
      socialLinks:
        Array.isArray(saved.socialLinks) && saved.socialLinks.length > 0
          ? saved.socialLinks
          : fallback.socialLinks,
    };
  } catch {
    return fallback;
  }
}

export function saveDraftForTemplate(draft: DemoDraftState): void {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, DemoDraftState>) : {};
    parsed[draft.templateId] = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetDraftForTemplate(
  templateId: DemoTemplateId,
  lang: Language
): DemoDraftState {
  const fresh = (DEMO_TEMPLATE_REGISTRY[templateId] || DEMO_TEMPLATE_REGISTRY.minimal_modern).buildInitialDraft(
    lang
  );
  saveDraftForTemplate(fresh);
  return fresh;
}

export function loadOrInitVisitorSession(
  activeTemplateId: DemoTemplateId,
  draft: DemoDraftState
): SandboxVisitorSession {
  const nowIso = new Date().toISOString();
  try {
    const raw = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (raw) {
      const prev = JSON.parse(raw) as SandboxVisitorSession;
      const lastActiveMs = new Date(prev.lastActiveAt || nowIso).getTime();
      // Count as a returning visit if inactive for > 20 minutes
      const isNewVisit = Date.now() - lastActiveMs > 20 * 60 * 1000;
      const demosExplored = prev.demosExplored.includes(activeTemplateId)
        ? prev.demosExplored
        : [...prev.demosExplored, activeTemplateId];
      const nextVisitCount = isNewVisit ? (prev.visitCount || 1) + 1 : prev.visitCount || 1;
      const updated: SandboxVisitorSession = {
        ...prev,
        lastActiveAt: nowIso,
        visitCount: nextVisitCount,
        demosExplored,
        activeTemplateId,
        themeModeUsed: draft.themeMode,
        customBrandPreview: draft.brandName,
        draftModulesEnabled: Object.values(draft.modules).filter(Boolean).length,
        articlesCount: draft.articles.length,
        videosCount: draft.videos.length,
        source: 'local',
      };
      updated.segment = computeVisitorSegment(updated);
      persistVisitorSessionLocal(updated);
      return updated;
    }
  } catch {
    // Fall through to create a new session
  }

  const fresh: SandboxVisitorSession = {
    visitorId: generateVisitorId(),
    firstSeenAt: nowIso,
    lastActiveAt: nowIso,
    visitCount: 1,
    segment: 'anonymous',
    demosExplored: [activeTemplateId],
    activeTemplateId,
    themeModeUsed: draft.themeMode,
    totalEdits: draft.editCount || 0,
    customBrandPreview: draft.brandName,
    draftModulesEnabled: Object.values(draft.modules).filter(Boolean).length,
    articlesCount: draft.articles.length,
    videosCount: draft.videos.length,
    eventsLog: [
      {
        id: `evt_${Date.now()}`,
        type: 'view_demo',
        templateId: activeTemplateId,
        detail: draft.brandName,
        timestamp: nowIso,
      },
    ],
    source: 'local',
  };
  persistVisitorSessionLocal(fresh);
  return fresh;
}

function persistVisitorSessionLocal(session: SandboxVisitorSession): void {
  try {
    localStorage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(session));
    const dirRaw = localStorage.getItem(VISITORS_DIR_STORAGE_KEY);
    const dir = dirRaw ? (JSON.parse(dirRaw) as SandboxVisitorSession[]) : [];
    const idx = dir.findIndex((item) => item.visitorId === session.visitorId);
    if (idx >= 0) {
      dir[idx] = session;
    } else {
      dir.unshift(session);
    }
    localStorage.setItem(
      VISITORS_DIR_STORAGE_KEY,
      JSON.stringify(dir.slice(0, MAX_LOCAL_DIRECTORY))
    );
  } catch {
    // Ignore storage unavailability
  }
}

export function recordSandboxInteraction(
  current: SandboxVisitorSession,
  draft: DemoDraftState,
  eventType: SandboxInteractionEvent['type'],
  detail: string,
  incrementEdit = false
): SandboxVisitorSession {
  const nowIso = new Date().toISOString();
  const nextEvent: SandboxInteractionEvent = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    type: eventType,
    templateId: draft.templateId,
    detail: detail.slice(0, 140),
    timestamp: nowIso,
  };
  const demosExplored = current.demosExplored.includes(draft.templateId)
    ? current.demosExplored
    : [...current.demosExplored, draft.templateId];
  const eventsLog = [nextEvent, ...(current.eventsLog || [])].slice(0, MAX_EVENTS_LOG);
  const next: SandboxVisitorSession = {
    ...current,
    lastActiveAt: nowIso,
    demosExplored,
    activeTemplateId: draft.templateId,
    themeModeUsed: draft.themeMode,
    totalEdits: incrementEdit ? current.totalEdits + 1 : current.totalEdits,
    customBrandPreview: draft.brandName,
    draftModulesEnabled: Object.values(draft.modules).filter(Boolean).length,
    articlesCount: draft.articles.length,
    videosCount: draft.videos.length,
    eventsLog,
    source: 'local',
  };
  next.segment = computeVisitorSegment(next);
  persistVisitorSessionLocal(next);
  return next;
}

export function registerSandboxLead(
  current: SandboxVisitorSession,
  draft: DemoDraftState,
  lead: Omit<SandboxLeadContact, 'registeredAt'>
): SandboxVisitorSession {
  const nowIso = new Date().toISOString();
  const fullLead: SandboxLeadContact = {
    ...lead,
    fullName: lead.fullName.trim().slice(0, 120),
    email: lead.email?.trim().slice(0, 120) || undefined,
    zalo: lead.zalo?.trim().slice(0, 80) || undefined,
    messenger: lead.messenger?.trim().slice(0, 120) || undefined,
    phone: lead.phone?.trim().slice(0, 40) || undefined,
    brandGoal: lead.brandGoal?.trim().slice(0, 160) || draft.brandName,
    registeredAt: nowIso,
  };

  const withLead: SandboxVisitorSession = {
    ...current,
    lead: fullLead,
    segment: 'registered',
  };
  const updated = recordSandboxInteraction(
    withLead,
    draft,
    'register_lead',
    `${fullLead.fullName} (${fullLead.zalo || fullLead.email || fullLead.phone || fullLead.messenger || 'contact'})`,
    false
  );
  void syncSandboxSessionToEdge(updated);
  return updated;
}

export async function syncSandboxSessionToEdge(session: SandboxVisitorSession): Promise<boolean> {
  try {
    const resp = await fetch(SESSION_SYNC_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId: session.visitorId,
        firstSeenAt: session.firstSeenAt,
        lastActiveAt: session.lastActiveAt,
        visitCount: session.visitCount,
        segment: session.segment,
        demosExplored: session.demosExplored.slice(0, 12),
        activeTemplateId: session.activeTemplateId,
        themeModeUsed: session.themeModeUsed,
        totalEdits: session.totalEdits,
        customBrandPreview: session.customBrandPreview.slice(0, 120),
        draftModulesEnabled: session.draftModulesEnabled,
        articlesCount: session.articlesCount,
        videosCount: session.videosCount,
        eventsLog: session.eventsLog.slice(0, 10),
        lead: session.lead,
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export function loadLocalVisitorDirectory(): SandboxVisitorSession[] {
  try {
    const raw = localStorage.getItem(VISITORS_DIR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SandboxVisitorSession[]) : [];
  } catch {
    return [];
  }
}

export async function fetchEdgeSandboxSessions(
  idToken: string
): Promise<SandboxVisitorSession[]> {
  try {
    const resp = await fetch(SESSION_SYNC_ENDPOINT, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { sessions?: SandboxVisitorSession[] };
    return Array.isArray(data.sessions) ? data.sessions : [];
  } catch {
    return [];
  }
}

export function getSampleVisitorSessions(): SandboxVisitorSession[] {
  const now = Date.now();
  const ago = (mins: number) => new Date(now - mins * 60_000).toISOString();

  return [
    {
      visitorId: 'VIS-SAMPLE-REG1',
      firstSeenAt: ago(180),
      lastActiveAt: ago(12),
      visitCount: 3,
      segment: 'registered',
      demosExplored: ['nail_spa_beauty', 'luxury_premium'],
      activeTemplateId: 'nail_spa_beauty',
      themeModeUsed: 'brand',
      totalEdits: 9,
      customBrandPreview: 'Mộc Nhiên Nail & Head Spa Q2',
      draftModulesEnabled: 7,
      articlesCount: 4,
      videosCount: 3,
      eventsLog: [
        {
          id: 'se_1',
          type: 'register_lead',
          templateId: 'nail_spa_beauty',
          detail: 'Chị Thanh Trúc (Zalo 0903 882 411)',
          timestamp: ago(12),
        },
        {
          id: 'se_2',
          type: 'add_video',
          templateId: 'nail_spa_beauty',
          detail: 'Gắn link kênh YouTube review tiệm',
          timestamp: ago(19),
        },
        {
          id: 'se_3',
          type: 'edit_object',
          templateId: 'nail_spa_beauty',
          detail: 'Sửa tiêu đề Hero & bảng giá combo',
          timestamp: ago(25),
        },
      ],
      lead: {
        fullName: 'Nguyễn Thanh Trúc',
        email: 'thanhtruc@mocnhienspa.vn',
        zalo: '0903 882 411',
        phone: '0903 882 411',
        brandGoal: 'Mộc Nhiên Nail & Head Spa Q2 — cần đặt lịch chọn thợ & Zalo OA',
        registeredAt: ago(12),
      },
      source: 'sample',
    },
    {
      visitorId: 'VIS-SAMPLE-RET2',
      firstSeenAt: ago(1440),
      lastActiveAt: ago(38),
      visitCount: 2,
      segment: 'returning',
      demosExplored: ['edtech_academy', 'minimal_modern'],
      activeTemplateId: 'edtech_academy',
      themeModeUsed: 'light',
      totalEdits: 5,
      customBrandPreview: 'Học viện Toán Tư duy Ánh Dương',
      draftModulesEnabled: 7,
      articlesCount: 3,
      videosCount: 3,
      eventsLog: [
        {
          id: 'se_4',
          type: 'load_mock_pack',
          templateId: 'edtech_academy',
          detail: 'Kích Mock Data Khai trương (-20%)',
          timestamp: ago(38),
        },
        {
          id: 'se_5',
          type: 'switch_theme',
          templateId: 'edtech_academy',
          detail: 'Chuyển sang Brand Mode',
          timestamp: ago(44),
        },
      ],
      source: 'sample',
    },
    {
      visitorId: 'VIS-SAMPLE-POT3',
      firstSeenAt: ago(65),
      lastActiveAt: ago(52),
      visitCount: 1,
      segment: 'potential',
      demosExplored: ['medical_clinic_pro', 'corporate_pro'],
      activeTemplateId: 'medical_clinic_pro',
      themeModeUsed: 'light',
      totalEdits: 3,
      customBrandPreview: 'Nha khoa Quốc tế Minh Tâm',
      draftModulesEnabled: 6,
      articlesCount: 2,
      videosCount: 1,
      eventsLog: [
        {
          id: 'se_6',
          type: 'edit_object',
          templateId: 'medical_clinic_pro',
          detail: 'Đổi tên phòng khám & bảng giá 3D CT',
          timestamp: ago(52),
        },
      ],
      source: 'sample',
    },
    {
      visitorId: 'VIS-SAMPLE-ANO4',
      firstSeenAt: ago(95),
      lastActiveAt: ago(93),
      visitCount: 1,
      segment: 'anonymous',
      demosExplored: ['friendly_creative'],
      activeTemplateId: 'friendly_creative',
      themeModeUsed: 'dark',
      totalEdits: 0,
      customBrandPreview: 'Sora Matcha & Bakehouse',
      draftModulesEnabled: 7,
      articlesCount: 1,
      videosCount: 1,
      eventsLog: [
        {
          id: 'se_7',
          type: 'view_demo',
          templateId: 'friendly_creative',
          detail: 'Xem nhanh trang chủ & menu',
          timestamp: ago(95),
        },
      ],
      source: 'sample',
    },
  ];
}

export function mergeSandboxSessions(
  edgeSessions: SandboxVisitorSession[],
  localSessions: SandboxVisitorSession[],
  includeSamples: boolean
): SandboxVisitorSession[] {
  const byId = new Map<string, SandboxVisitorSession>();
  const all = [
    ...edgeSessions,
    ...localSessions,
    ...(includeSamples ? getSampleVisitorSessions() : []),
  ];

  for (const item of all) {
    const existing = byId.get(item.visitorId);
    if (!existing) {
      byId.set(item.visitorId, item);
      continue;
    }
    const existingTime = new Date(existing.lastActiveAt || 0).getTime();
    const nextTime = new Date(item.lastActiveAt || 0).getTime();
    if (nextTime >= existingTime || (item.lead && !existing.lead)) {
      byId.set(item.visitorId, {
        ...existing,
        ...item,
        lead: item.lead || existing.lead,
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) =>
    (b.lastActiveAt || '').localeCompare(a.lastActiveAt || '')
  );
}
