import type { Unsubscribe } from 'firebase/firestore';
import { mergeAdminSettings } from '../data/adminDefaultConfig';
import {
  CURRENT_SCHEMA_VERSION,
  mergeCatalog,
  mergePublicPlaybook,
  mergeSiteSettings,
} from '../data/defaultConfig';
import { getFirebase, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  createCfSubmission,
  deleteCfRecord,
  deleteCfSubmission,
  fetchCfPublicDemoSite,
  patchCfSubmission,
  postCfPublicDemoFeedback,
  saveCfConfig,
  upsertCfRecord,
} from './cloudflareDataService';
import {
  AdminIntegrationsSettings,
  AiRunRecord,
  CatalogConfig,
  CustomDemoBlueprint,
  DemoFeedbackActionType,
  DemoFeedbackRecord,
  DemoSiteRecord,
  EncryptedPiiEnvelope,
  FormStep,
  IdeaFormData,
  IntakeMode,
  Language,
  PublicPlaybookConfig,
  PublicSiteSettings,
  StudioMasterPack,
  SubmissionStatus,
  SubmissionWorkflowMeta,
  SubmittedRecord,
  UploadedAssetMeta,
} from '../types/ideaForm';
import { generateAIStudioPrompt } from '../utils/promptGenerator';

function clampString(val: string | undefined | null, maxLen: number): string {
  if (!val) return '';
  return String(val).trim().slice(0, maxLen);
}

async function loadFirestoreRuntime() {
  const [{ db }, fs] = await Promise.all([getFirebase(), import('firebase/firestore')]);
  return { db, fs };
}

function timestampToIso(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function subscribePublicConfig(
  onSiteSettings: (settings: PublicSiteSettings) => void,
  onCatalog: (catalog: CatalogConfig) => void,
  onPlaybook: (playbook: PublicPlaybookConfig) => void
): Unsubscribe {
  let cancelled = false;
  const unsubs: Unsubscribe[] = [];

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      unsubs.push(
        fs.onSnapshot(
          fs.doc(db, 'public_config', 'site_settings'),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as { payload?: Partial<PublicSiteSettings> };
              onSiteSettings(mergeSiteSettings(data.payload));
            } else {
              onSiteSettings(mergeSiteSettings(null));
            }
          },
          (error) => {
            console.warn('Fallback to default site_settings:', error.message);
            onSiteSettings(mergeSiteSettings(null));
          }
        )
      );

      unsubs.push(
        fs.onSnapshot(
          fs.doc(db, 'public_config', 'catalog'),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as { payload?: Partial<CatalogConfig> };
              onCatalog(mergeCatalog(data.payload));
            } else {
              onCatalog(mergeCatalog(null));
            }
          },
          (error) => {
            console.warn('Fallback to default catalog:', error.message);
            onCatalog(mergeCatalog(null));
          }
        )
      );

      unsubs.push(
        fs.onSnapshot(
          fs.doc(db, 'public_config', 'playbook'),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as { payload?: Partial<PublicPlaybookConfig> };
              onPlaybook(mergePublicPlaybook(data.payload));
            } else {
              onPlaybook(mergePublicPlaybook(null));
            }
          },
          (error) => {
            console.warn('Fallback to default playbook:', error.message);
            onPlaybook(mergePublicPlaybook(null));
          }
        )
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Public config Firestore subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsubs.forEach((fn) => fn());
  };
}

export function subscribeAdminSettings(
  onSettings: (settings: AdminIntegrationsSettings) => void
): Unsubscribe {
  const path = 'admin_settings/integrations';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      unsub = fs.onSnapshot(
        fs.doc(db, 'admin_settings', 'integrations'),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data() as Partial<AdminIntegrationsSettings>;
            onSettings(mergeAdminSettings(raw));
          } else {
            onSettings(mergeAdminSettings(null));
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, path);
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Admin settings subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function subscribeSubmissions(
  catalog: CatalogConfig,
  onSubmissions: (records: SubmittedRecord[]) => void
): Unsubscribe {
  const path = 'submissions';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      const q = fs.query(
        fs.collection(db, path),
        fs.orderBy('createdAt', 'desc'),
        fs.limit(150)
      );
      unsub = fs.onSnapshot(
        q,
        (snapshot) => {
      const list: SubmittedRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const validChannels = ['zalo', 'messenger', 'telegram', 'whatsapp', 'phone'] as const;
        const contactChannel = validChannels.includes(
          d.contactChannel as (typeof validChannels)[number]
        )
          ? (d.contactChannel as IdeaFormData['contactChannel'])
          : 'zalo';

        const formData: IdeaFormData = {
          fullName: String(d.fullName || ''),
          contactChannel,
          phoneZalo: String(d.phoneZalo || ''),
          email: String(d.email || ''),
          brandName: String(d.brandName || ''),
          websiteType: String(d.websiteType || ''),
          templateReferenceUrl: String(d.templateReferenceUrl || ''),
          industry: String(d.industry || ''),
          primaryGoal: String(d.primaryGoal || ''),
          primaryGoalDetail: String(d.primaryGoalDetail || ''),
          businessSummary: String(d.businessSummary || ''),
          timeline: String(d.timeline || ''),
          features: Array.isArray(d.features) ? d.features.map(String) : [],
          aiAutomationTasks: Array.isArray(d.aiAutomationTasks)
            ? d.aiAutomationTasks.map(String)
            : [],
          otherFeature: String(d.otherFeature || ''),
          visualStyle: String(d.visualStyle || ''),
          brandColors: Array.isArray(d.brandColors) ? d.brandColors.map(String) : [],
          referenceLinks: Array.isArray(d.referenceLinks)
            ? d.referenceLinks.map((item: Record<string, unknown>, idx: number) => ({
                id: String(item.id || `ref-${idx}`),
                url: String(item.url || ''),
                note: String(item.note || ''),
              }))
            : [],
          uploadedAssets: [],
          domainStatus:
            d.domainStatus === 'have_domain' ||
            d.domainStatus === 'need_advice' ||
            d.domainStatus === 'unsure'
              ? d.domainStatus
              : 'need_advice',
          existingDomain: String(d.existingDomain || ''),
          designBudget: String(d.designBudget || ''),
          maintenanceBudget: String(d.maintenanceBudget || ''),
          freeformNotes: String(d.freeformNotes || ''),
          referralCode: String(d.referralCode || ''),
        };

        const uploadedAssetsMeta: UploadedAssetMeta[] = Array.isArray(d.uploadedAssetsMeta)
          ? d.uploadedAssetsMeta.map((a: Record<string, unknown>) => ({
              name: String(a.name || ''),
              size: Number(a.size || 0),
              sizeKB: Number(a.sizeKB || Math.round(Number(a.size || 0) / 1024)),
              type: String(a.type || ''),
              isOversized: Boolean(a.isOversized),
              compressed: Boolean(a.compressed),
              width: typeof a.width === 'number' ? a.width : undefined,
              height: typeof a.height === 'number' ? a.height : undefined,
              aspectRatio: typeof a.aspectRatio === 'string' ? a.aspectRatio : undefined,
              extractedColors: Array.isArray(a.extractedColors)
                ? a.extractedColors.map(String).slice(0, 5)
                : undefined,
            }))
          : [];

        const requestCode = String(d.requestCode || docSnap.id);
        const submittedLanguage: Language = d.submittedLanguage === 'en' ? 'en' : 'vi';
        const status: SubmissionStatus =
          d.status === 'demo_sent' || d.status === 'in_progress' || d.status === 'completed'
            ? d.status
            : 'new';

        const encryptedPii =
          d.encryptedPii && typeof d.encryptedPii === 'object'
            ? {
                phoneZalo:
                  typeof (d.encryptedPii as Record<string, unknown>).phoneZalo === 'string'
                    ? String((d.encryptedPii as Record<string, unknown>).phoneZalo)
                    : undefined,
                email:
                  typeof (d.encryptedPii as Record<string, unknown>).email === 'string'
                    ? String((d.encryptedPii as Record<string, unknown>).email)
                    : undefined,
              }
            : undefined;

        const intakeMode: IntakeMode =
          d.intakeMode === 'quick' || d.intakeMode === 'partial' || d.intakeMode === 'full'
            ? d.intakeMode
            : 'full';
        const lastStep: FormStep | undefined =
          d.lastStep === 1 || d.lastStep === 2 || d.lastStep === 3 ? d.lastStep : undefined;

        return {
          id: docSnap.id,
          requestCode,
          submittedLanguage,
          status,
          intakeMode,
          ...(lastStep ? { lastStep } : {}),
          submittedAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
          formData,
          uploadedAssetsMeta,
          adminNotes: String(d.adminNotes || ''),
          deliveredDemoUrl: String(d.deliveredDemoUrl || ''),
          markdownPrd: generateAIStudioPrompt(
            formData,
            catalog,
            'bilingual',
            requestCode,
            uploadedAssetsMeta
          ),
          webhookStatus: 'not_configured',
          source: 'firestore',
          piiEncrypted: Boolean(d.piiEncrypted),
          encryptedPii,
          aiTriageSummary: String(d.aiTriageSummary || ''),
          workflowMeta:
            d.workflowMeta && typeof d.workflowMeta === 'object'
              ? (d.workflowMeta as SubmissionWorkflowMeta)
              : undefined,
          studioPack:
            d.studioPack && typeof d.studioPack === 'object'
              ? (d.studioPack as StudioMasterPack)
              : undefined,
        };
      });
      onSubmissions(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Submissions subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function subscribeAiRuns(onRuns: (runs: AiRunRecord[]) => void): Unsubscribe {
  const path = 'ai_runs';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      const q = fs.query(
        fs.collection(db, path),
        fs.orderBy('createdAt', 'desc'),
        fs.limit(100)
      );
      unsub = fs.onSnapshot(
        q,
        (snapshot) => {
          const list: AiRunRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              agentId: d.agentId || 'brief_analyzer',
              targetRequestCode: String(d.targetRequestCode || ''),
              priority: d.priority || 'normal',
              requestedTier: d.requestedTier || 'standard',
              effectiveTier: d.effectiveTier || 'standard',
              modelUsed: String(d.modelUsed || ''),
              downgraded: Boolean(d.downgraded),
              cacheHit: Boolean(d.cacheHit),
              inputHash: String(d.inputHash || ''),
              promptTokens: Number(d.promptTokens || 0),
              outputTokens: Number(d.outputTokens || 0),
              totalTokens: Number(d.totalTokens || 0),
              summary: String(d.summary || ''),
              outputMarkdown: String(d.outputMarkdown || ''),
              status: d.status || 'completed',
              createdAt: timestampToIso(d.createdAt),
            };
          });
          onRuns(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('AI runs subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function createSubmissionInFirestore(
  requestCode: string,
  submittedLanguage: Language,
  formData: IdeaFormData,
  encryptionEnvelope?: {
    piiEncrypted: boolean;
    storagePhoneZalo: string;
    storageEmail: string;
    encryptedPii: EncryptedPiiEnvelope;
  },
  intakeMeta?: {
    intakeMode?: IntakeMode;
    lastStep?: FormStep;
    intentScore?: number;
    intentTier?: 'P1_URGENT' | 'P2_GENUINE' | 'P3_EXPLORING' | 'P4_NOISE_TEST';
    intentSummary?: string;
    autoDemoUrl?: string;
    dealRoomUrl?: string;
  }
): Promise<string> {
  const safeDocId = `${requestCode.replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now()}`;
  const path = `submissions/${safeDocId}`;

  const sanitizedLinks = formData.referenceLinks
    .filter((l) => l.url.trim().length > 0 || l.note.trim().length > 0)
    .slice(0, 5)
    .map((l, idx) => ({
      id: clampString(l.id || `ref-${idx + 1}`, 32),
      url: clampString(l.url, 300),
      note: clampString(l.note, 500),
    }));

  // Single Source of Truth: only store lightweight metadata in Firestore (never binary base64)
  const uploadedAssetsMeta: UploadedAssetMeta[] = formData.uploadedAssets
    .slice(0, 10)
    .map((a) => ({
      name: clampString(a.name, 120),
      size: Number(a.size) || 0,
      sizeKB: Number(a.sizeKB) || Math.max(1, Math.round((Number(a.size) || 0) / 1024)),
      type: clampString(a.type, 64),
      isOversized: Boolean(a.isOversized),
      compressed: Boolean(a.compressed),
      ...(typeof a.width === 'number' ? { width: Math.round(a.width) } : {}),
      ...(typeof a.height === 'number' ? { height: Math.round(a.height) } : {}),
      ...(a.aspectRatio ? { aspectRatio: clampString(a.aspectRatio, 24) } : {}),
      ...(Array.isArray(a.extractedColors) && a.extractedColors.length > 0
        ? {
            extractedColors: a.extractedColors
              .slice(0, 5)
              .map((c) => clampString(c, 16)),
          }
        : {}),
    }));

  const storagePhone = encryptionEnvelope?.piiEncrypted
    ? clampString(encryptionEnvelope.storagePhoneZalo, 64)
    : clampString(formData.phoneZalo, 64);
  const storageEmail = encryptionEnvelope?.piiEncrypted
    ? clampString(encryptionEnvelope.storageEmail, 160)
    : clampString(formData.email, 160);

  const safeChannel = ['zalo', 'messenger', 'telegram', 'whatsapp', 'phone'].includes(
    formData.contactChannel
  )
    ? formData.contactChannel
    : 'zalo';

  const safeIntakeMode: IntakeMode =
    intakeMeta?.intakeMode === 'quick' ||
    intakeMeta?.intakeMode === 'partial' ||
    intakeMeta?.intakeMode === 'full'
      ? intakeMeta.intakeMode
      : 'full';
  const safeLastStep: FormStep | undefined =
    intakeMeta?.lastStep === 1 || intakeMeta?.lastStep === 2 || intakeMeta?.lastStep === 3
      ? intakeMeta.lastStep
      : undefined;

  const safeFullName = clampString(formData.fullName, 120);
  const safeBrandName =
    clampString(formData.brandName, 160) ||
    safeFullName ||
    (submittedLanguage === 'en' ? 'New Client' : 'Khách hàng mới');
  const safeWebsiteType = clampString(formData.websiteType, 64) || 'unsure';
  const safeIndustry =
    clampString(formData.industry, 160) ||
    (submittedLanguage === 'en' ? 'Not specified / Need advice' : 'Chưa rõ / Nhờ tư vấn');

  const payload = {
    requestCode: clampString(requestCode.toUpperCase(), 32),
    submittedLanguage,
    status: 'new',
    intakeMode: safeIntakeMode,
    ...(safeLastStep ? { lastStep: safeLastStep } : {}),
    fullName: safeFullName,
    contactChannel: safeChannel,
    phoneZalo: storagePhone.length >= 3 ? storagePhone : '000***000',
    email: storageEmail,
    brandName: safeBrandName,
    websiteType: safeWebsiteType,
    templateReferenceUrl: clampString(formData.templateReferenceUrl, 500),
    industry: safeIndustry,
    primaryGoal: clampString(formData.primaryGoal, 160),
    primaryGoalDetail: clampString(formData.primaryGoalDetail, 1000),
    businessSummary: clampString(formData.businessSummary, 2500),
    timeline: clampString(formData.timeline, 100),
    features: formData.features.slice(0, 25).map((f) => clampString(f, 64)),
    aiAutomationTasks: (formData.aiAutomationTasks || [])
      .slice(0, 10)
      .map((t) => clampString(t, 64)),
    otherFeature: clampString(formData.otherFeature, 500),
    visualStyle: clampString(formData.visualStyle, 64),
    brandColors: formData.brandColors.slice(0, 2).map((c) => clampString(c, 16)),
    referenceLinks: sanitizedLinks,
    uploadedAssetsMeta,
    domainStatus: formData.domainStatus,
    existingDomain: clampString(formData.existingDomain, 160),
    designBudget: clampString(formData.designBudget, 100),
    maintenanceBudget: clampString(formData.maintenanceBudget, 100),
    freeformNotes: clampString(formData.freeformNotes, 4000),
    referralCode: clampString((formData.referralCode || '').toUpperCase(), 32),
    adminNotes: '',
    deliveredDemoUrl: '',
    piiEncrypted: Boolean(encryptionEnvelope?.piiEncrypted),
    encryptedPii: encryptionEnvelope?.piiEncrypted ? encryptionEnvelope.encryptedPii : {},
    aiTriageSummary: '',
  };

  // 1. Primary write: Cloudflare D1 (real persistent database)
  const nowIso = new Date().toISOString();
  const cfRecord = {
    id: safeDocId,
    requestCode: payload.requestCode,
    submittedLanguage,
    status: 'new',
    intakeMode: safeIntakeMode,
    ...(safeLastStep ? { lastStep: safeLastStep } : {}),
    ...(typeof intakeMeta?.intentScore === 'number' ? { intentScore: intakeMeta.intentScore } : {}),
    ...(intakeMeta?.intentTier ? { intentTier: intakeMeta.intentTier } : {}),
    ...(intakeMeta?.intentSummary ? { intentSummary: clampString(intakeMeta.intentSummary, 240) } : {}),
    ...(intakeMeta?.autoDemoUrl ? { autoDemoUrl: clampString(intakeMeta.autoDemoUrl, 320) } : {}),
    ...(intakeMeta?.dealRoomUrl ? { dealRoomUrl: clampString(intakeMeta.dealRoomUrl, 320) } : {}),
    submittedAt: nowIso,
    updatedAt: nowIso,
    brandName: payload.brandName,
    formData: {
      fullName: payload.fullName,
      contactChannel: payload.contactChannel,
      phoneZalo: payload.phoneZalo,
      email: payload.email,
      brandName: payload.brandName,
      websiteType: payload.websiteType,
      templateReferenceUrl: payload.templateReferenceUrl,
      industry: payload.industry,
      primaryGoal: payload.primaryGoal,
      primaryGoalDetail: payload.primaryGoalDetail,
      businessSummary: payload.businessSummary,
      timeline: payload.timeline,
      features: payload.features,
      aiAutomationTasks: payload.aiAutomationTasks,
      otherFeature: payload.otherFeature,
      visualStyle: payload.visualStyle,
      brandColors: payload.brandColors,
      referenceLinks: payload.referenceLinks,
      uploadedAssets: [],
      domainStatus: payload.domainStatus,
      existingDomain: payload.existingDomain,
      designBudget: payload.designBudget,
      maintenanceBudget: payload.maintenanceBudget,
      freeformNotes: payload.freeformNotes,
      referralCode: payload.referralCode,
    },
    uploadedAssetsMeta,
    adminNotes: '',
    deliveredDemoUrl: '',
    markdownPrd: '',
    webhookStatus: 'not_configured',
    piiEncrypted: payload.piiEncrypted,
    encryptedPii: payload.encryptedPii,
    aiTriageSummary: '',
    source: 'firestore',
  };

  let cfSaved = false;
  try {
    await createCfSubmission(cfRecord);
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 submission write fallback:', err);
  }

  // 2. Non-blocking Firestore mirror (backward compatibility)
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.setDoc(fs.doc(db, 'submissions', safeDocId), {
      ...payload,
      createdAt: fs.serverTimestamp(),
      updatedAt: fs.serverTimestamp(),
    });
    return safeDocId;
  } catch (error) {
    if (cfSaved) return safeDocId;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubmissionWorkflowInFirestore(
  submissionId: string,
  updates: {
    status: SubmissionStatus;
    adminNotes: string;
    deliveredDemoUrl: string;
    aiTriageSummary?: string;
    workflowMeta?: SubmissionWorkflowMeta;
    studioPack?: StudioMasterPack;
  }
): Promise<void> {
  const path = `submissions/${submissionId}`;
  const patch: Record<string, unknown> = {
    status: updates.status,
    adminNotes: clampString(updates.adminNotes, 3000),
    deliveredDemoUrl: clampString(updates.deliveredDemoUrl, 500),
  };
  if (typeof updates.aiTriageSummary === 'string') {
    patch.aiTriageSummary = clampString(updates.aiTriageSummary, 600);
  }
  if (updates.workflowMeta) {
    patch.workflowMeta = updates.workflowMeta;
  }
  if (updates.studioPack) {
    patch.studioPack = updates.studioPack;
  }
  // 1. Primary update: Cloudflare D1
  let cfUpdated = false;
  try {
    const cfPatch: Record<string, unknown> = {
      status: updates.status,
      adminNotes: clampString(updates.adminNotes, 3000),
      deliveredDemoUrl: clampString(updates.deliveredDemoUrl, 500),
      ...(typeof updates.aiTriageSummary === 'string'
        ? { aiTriageSummary: clampString(updates.aiTriageSummary, 600) }
        : {}),
      ...(updates.workflowMeta ? { workflowMeta: updates.workflowMeta } : {}),
      ...(updates.studioPack ? { studioPack: updates.studioPack } : {}),
    };
    await patchCfSubmission(submissionId, cfPatch);
    cfUpdated = true;
  } catch (err) {
    console.warn('Cloudflare D1 submission patch fallback:', err);
  }

  // 2. Non-blocking Firestore mirror
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.updateDoc(fs.doc(db, 'submissions', submissionId), {
      ...patch,
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    if (!cfUpdated) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function deleteSubmissionInFirestore(submissionId: string): Promise<void> {
  const path = `submissions/${submissionId}`;
  let cfDeleted = false;
  try {
    await deleteCfSubmission(submissionId);
    cfDeleted = true;
  } catch (err) {
    console.warn('Cloudflare D1 submission delete fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.deleteDoc(fs.doc(db, 'submissions', submissionId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function saveAiRunToFirestore(run: AiRunRecord, adminUid: string): Promise<void> {
  const safeId = run.id.replace(/[^a-zA-Z0-9_-]/g, '') || `airun_${Date.now()}`;
  const path = `ai_runs/${safeId}`;
  const nowIso = new Date().toISOString();
  let cfSaved = false;
  try {
    await upsertCfRecord('ai_runs', safeId, {
      ...run,
      id: safeId,
      createdAt: run.createdAt || nowIso,
      createdBy: clampString(adminUid, 128),
      source: 'firestore',
    });
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 ai_runs save fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.setDoc(fs.doc(db, 'ai_runs', safeId), {
      agentId: run.agentId,
      targetRequestCode: clampString(run.targetRequestCode || 'PORTFOLIO', 64),
      priority: run.priority,
      requestedTier: run.requestedTier,
      effectiveTier: run.effectiveTier,
      modelUsed: clampString(run.modelUsed || 'gemini-4-hydrogen', 64),
      downgraded: Boolean(run.downgraded),
      cacheHit: Boolean(run.cacheHit),
      inputHash: clampString(run.inputHash, 128),
      promptTokens: Math.max(0, Math.round(run.promptTokens || 0)),
      outputTokens: Math.max(0, Math.round(run.outputTokens || 0)),
      totalTokens: Math.max(0, Math.round(run.totalTokens || 0)),
      summary: clampString(run.summary, 300),
      outputMarkdown: clampString(run.outputMarkdown, 12000),
      status: run.status,
      createdAt: fs.serverTimestamp(),
      createdBy: clampString(adminUid, 128),
    });
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function deleteAiRunFromFirestore(runId: string): Promise<void> {
  const path = `ai_runs/${runId}`;
  let cfDeleted = false;
  try {
    await deleteCfRecord('ai_runs', runId);
    cfDeleted = true;
  } catch (err) {
    console.warn('Cloudflare D1 ai_runs delete fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.deleteDoc(fs.doc(db, 'ai_runs', runId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function savePublicConfigDoc(
  section: 'site_settings' | 'catalog' | 'playbook',
  payload: PublicSiteSettings | CatalogConfig | PublicPlaybookConfig,
  adminUid: string
): Promise<void> {
  const path = `public_config/${section}`;
  // 1. Primary write: Cloudflare D1 + Cloudflare KV
  let cfSaved = false;
  try {
    await saveCfConfig(section, payload);
    cfSaved = true;
  } catch (err) {
    console.warn(`Cloudflare D1 config (${section}) write fallback:`, err);
  }

  // 2. Non-blocking Firestore mirror
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.setDoc(fs.doc(db, 'public_config', section), {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      section,
      payload,
      updatedAt: fs.serverTimestamp(),
      updatedBy: clampString(adminUid, 128),
    });
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function saveAdminSettingsDoc(
  settings: AdminIntegrationsSettings,
  adminUid: string
): Promise<void> {
  const path = 'admin_settings/integrations';
  // 1. Primary write: Cloudflare D1
  let cfSaved = false;
  try {
    await saveCfConfig('admin_settings', settings);
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 admin_settings write fallback:', err);
  }

  // 2. Non-blocking Firestore mirror
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.setDoc(fs.doc(db, 'admin_settings', 'integrations'), {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      webhookUrl: clampString(settings.webhookUrl, 500),
      webhookDeliveryMode:
        settings.webhookDeliveryMode === 'edge_proxy' ? 'edge_proxy' : 'direct_gas',
      enableAutoWebhook: Boolean(settings.enableAutoWebhook),
      defaultPrdLanguage: settings.defaultPrdLanguage,
      securityEdge: settings.securityEdge,
      demoFactory: settings.demoFactory,
      aiOrchestration: settings.aiOrchestration,
      customConfigs: settings.customConfigs.slice(0, 30).map((c, idx) => ({
        id: clampString(c.id || `cfg-${idx + 1}`, 48),
        key: clampString(c.key, 80),
        value: clampString(c.value, 300),
        description: clampString(c.description, 300),
      })),
      backendPlaybook: settings.backendPlaybook,
      updatedAt: fs.serverTimestamp(),
      updatedBy: clampString(adminUid, 128),
    });
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

// =========================================================================
// CUSTOM DEMO SITES (/demo_sites/{demoId}) & CLIENT FEEDBACK (/demo_feedback)
// =========================================================================

export async function getDemoSiteByIdFromFirestore(demoId: string): Promise<DemoSiteRecord | null> {
  const cleanId = demoId.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!cleanId) return null;
  // 1. Check Cloudflare D1 first
  try {
    const cfRec = await fetchCfPublicDemoSite(cleanId);
    if (cfRec) {
      return {
        id: String(cfRec.id || cleanId),
        demoId: String(cfRec.demoId || cleanId),
        submissionId: String(cfRec.submissionId || ''),
        requestCode: String(cfRec.requestCode || ''),
        brandName: String(cfRec.brandName || ''),
        subdomainUrl: String(cfRec.subdomainUrl || ''),
        fallbackPreviewUrl: String(cfRec.fallbackPreviewUrl || `/preview/${cleanId}`),
        gitBranchName: String(cfRec.gitBranchName || ''),
        gitBranchUrl: String(cfRec.gitBranchUrl || ''),
        status:
          cfRec.status === 'expired' || cfRec.status === 'revoked' ? cfRec.status : 'active',
        createdAt: String(cfRec.createdAt || new Date().toISOString()),
        expiresAt: String(cfRec.expiresAt || new Date(Date.now() + 7 * 86400 * 1000).toISOString()),
        blueprint: cfRec.blueprint as CustomDemoBlueprint,
        source: 'firestore',
      };
    }
  } catch {
    // Fallback to Firestore
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    const snap = await fs.getDoc(fs.doc(db, 'demo_sites', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      demoId: String(d.demoId || snap.id),
      submissionId: String(d.submissionId || ''),
      requestCode: String(d.requestCode || ''),
      brandName: String(d.brandName || ''),
      subdomainUrl: String(d.subdomainUrl || ''),
      fallbackPreviewUrl: String(d.fallbackPreviewUrl || `/preview/${cleanId}`),
      gitBranchName: String(d.gitBranchName || ''),
      gitBranchUrl: String(d.gitBranchUrl || ''),
      status:
        d.status === 'expired' || d.status === 'revoked' ? d.status : 'active',
      createdAt: timestampToIso(d.createdAt),
      expiresAt: String(d.expiresAt || new Date(Date.now() + 7 * 86400 * 1000).toISOString()),
      blueprint: d.blueprint as CustomDemoBlueprint,
      source: 'firestore',
    };
  } catch (err) {
    console.warn('Unable to load demo_sites document:', err);
    return null;
  }
}

export function subscribeDemoSites(onSites: (sites: DemoSiteRecord[]) => void): Unsubscribe {
  const path = 'demo_sites';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      const q = fs.query(
        fs.collection(db, path),
        fs.orderBy('createdAt', 'desc'),
        fs.limit(100)
      );
      unsub = fs.onSnapshot(
        q,
        (snapshot) => {
          const list: DemoSiteRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              demoId: String(d.demoId || docSnap.id),
              submissionId: String(d.submissionId || ''),
              requestCode: String(d.requestCode || ''),
              brandName: String(d.brandName || ''),
              subdomainUrl: String(d.subdomainUrl || ''),
              fallbackPreviewUrl: String(d.fallbackPreviewUrl || `/preview/${docSnap.id}`),
              gitBranchName: String(d.gitBranchName || ''),
              gitBranchUrl: String(d.gitBranchUrl || ''),
              status:
                d.status === 'expired' || d.status === 'revoked' ? d.status : 'active',
              createdAt: timestampToIso(d.createdAt),
              expiresAt: String(d.expiresAt || ''),
              blueprint: d.blueprint as CustomDemoBlueprint,
              source: 'firestore',
            };
          });
          onSites(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Demo sites subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function saveDemoSiteToFirestore(
  site: Omit<DemoSiteRecord, 'id' | 'createdAt' | 'source'>,
  adminUid: string
): Promise<void> {
  const safeId = site.demoId.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  const path = `demo_sites/${safeId}`;
  // 1. Primary write: Cloudflare D1
  let cfSaved = false;
  try {
    await upsertCfRecord(
      'demo_sites',
      safeId,
      {
        ...site,
        id: safeId,
        demoId: safeId,
        createdAt: new Date().toISOString(),
        source: 'firestore',
      },
      safeId
    );
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 demo_sites save fallback:', err);
  }

  try {
    const { db, fs } = await loadFirestoreRuntime();
    const existingSnap = await fs.getDoc(fs.doc(db, 'demo_sites', safeId));
    if (existingSnap.exists()) {
      await fs.updateDoc(fs.doc(db, 'demo_sites', safeId), {
        status: site.status,
        expiresAt: clampString(site.expiresAt, 64),
        gitBranchUrl: clampString(site.gitBranchUrl || '', 300),
        blueprint: site.blueprint,
        updatedAt: fs.serverTimestamp(),
      });
    } else {
      await fs.setDoc(fs.doc(db, 'demo_sites', safeId), {
        demoId: safeId,
        submissionId: clampString(site.submissionId, 128),
        requestCode: clampString(site.requestCode, 32),
        brandName: clampString(site.brandName, 160),
        subdomainUrl: clampString(site.subdomainUrl, 240),
        fallbackPreviewUrl: clampString(site.fallbackPreviewUrl, 240),
        gitBranchName: clampString(site.gitBranchName, 160),
        gitBranchUrl: clampString(site.gitBranchUrl || '', 300),
        status: site.status,
        blueprint: site.blueprint,
        expiresAt: clampString(site.expiresAt, 64),
        createdAt: fs.serverTimestamp(),
        updatedAt: fs.serverTimestamp(),
        createdBy: clampString(adminUid, 128),
      });
    }
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function updateDemoSiteLifecycleInFirestore(
  demoId: string,
  updates: {
    status: 'active' | 'expired' | 'revoked';
    expiresAt: string;
    gitBranchUrl?: string;
  }
): Promise<void> {
  const safeId = demoId.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  const path = `demo_sites/${safeId}`;
  let cfUpdated = false;
  try {
    const existing = await fetchCfPublicDemoSite(safeId);
    if (existing) {
      await upsertCfRecord(
        'demo_sites',
        safeId,
        {
          ...existing,
          status: updates.status,
          expiresAt: clampString(updates.expiresAt, 64),
          ...(typeof updates.gitBranchUrl === 'string'
            ? { gitBranchUrl: clampString(updates.gitBranchUrl, 300) }
            : {}),
        },
        safeId
      );
      cfUpdated = true;
    }
  } catch {
    // Fallback
  }
  const patch: Record<string, unknown> = {
    status: updates.status,
    expiresAt: clampString(updates.expiresAt, 64),
  };
  if (typeof updates.gitBranchUrl === 'string') {
    patch.gitBranchUrl = clampString(updates.gitBranchUrl, 300);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.updateDoc(fs.doc(db, 'demo_sites', safeId), {
      ...patch,
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    if (!cfUpdated) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function deleteDemoSiteFromFirestore(demoId: string): Promise<void> {
  const safeId = demoId.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  const path = `demo_sites/${safeId}`;
  let cfDeleted = false;
  try {
    await deleteCfRecord('demo_sites', safeId);
    cfDeleted = true;
  } catch {
    // Fallback
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.deleteDoc(fs.doc(db, 'demo_sites', safeId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function createDemoFeedbackInFirestore(payload: {
  demoId: string;
  requestCode: string;
  brandName: string;
  actionType: DemoFeedbackActionType;
  contactChannel: string;
  preferredTime: string;
  selectedPackage: string;
  message: string;
}): Promise<string> {
  const safeDemoId = payload.demoId.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  const fbId = `fb_${safeDemoId}_${Date.now()}`;
  const path = `demo_feedback/${fbId}`;
  let cfSaved = false;
  try {
    await postCfPublicDemoFeedback({
      id: fbId,
      demoId: safeDemoId,
      requestCode: clampString(payload.requestCode, 32),
      brandName: clampString(payload.brandName, 160),
      actionType: payload.actionType,
      contactChannel: clampString(payload.contactChannel, 120),
      preferredTime: clampString(payload.preferredTime, 120),
      selectedPackage: clampString(payload.selectedPackage, 160),
      message: clampString(payload.message, 2000),
      createdAt: new Date().toISOString(),
    });
    cfSaved = true;
  } catch {
    // Fallback
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.setDoc(fs.doc(db, 'demo_feedback', fbId), {
      demoId: safeDemoId,
      requestCode: clampString(payload.requestCode, 32),
      brandName: clampString(payload.brandName, 160),
      actionType: payload.actionType,
      contactChannel: clampString(payload.contactChannel, 120),
      preferredTime: clampString(payload.preferredTime, 120),
      selectedPackage: clampString(payload.selectedPackage, 160),
      message: clampString(payload.message, 2000),
      createdAt: fs.serverTimestamp(),
    });
    return fbId;
  } catch (error) {
    if (cfSaved) return fbId;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeDemoFeedback(
  onItems: (items: DemoFeedbackRecord[]) => void
): Unsubscribe {
  const path = 'demo_feedback';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      const q = fs.query(
        fs.collection(db, path),
        fs.orderBy('createdAt', 'desc'),
        fs.limit(150)
      );
      unsub = fs.onSnapshot(
        q,
        (snapshot) => {
          const list: DemoFeedbackRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              demoId: String(d.demoId || ''),
              requestCode: String(d.requestCode || ''),
              brandName: String(d.brandName || ''),
              actionType:
                d.actionType === 'request_revision' || d.actionType === 'request_extend'
                  ? d.actionType
                  : 'request_proposal',
              contactChannel: String(d.contactChannel || ''),
              preferredTime: String(d.preferredTime || ''),
              selectedPackage: String(d.selectedPackage || ''),
              message: String(d.message || ''),
              createdAt: timestampToIso(d.createdAt),
              source: 'firestore',
            };
          });
          onItems(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Demo feedback subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function deleteDemoFeedbackFromFirestore(feedbackId: string): Promise<void> {
  const path = `demo_feedback/${feedbackId}`;
  let cfDeleted = false;
  try {
    await deleteCfRecord('demo_feedback', feedbackId);
    cfDeleted = true;
  } catch {
    // Fallback
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.deleteDoc(fs.doc(db, 'demo_feedback', feedbackId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}
