/**
 * Automated Client-to-Live-Demo Factory Core (Web Standards / Edge Compatible)
 * Runs identically on Cloudflare Workers and Node.js 20+ (no Node-only imports).
 * - Safe SHA-256 Project Identity (mix of email + phone + name + ID -> zero raw PII in URL/Git)
 * - Stateless HMAC-SHA256 6-Digit Email Verification Challenge (anti-spam Layer 1)
 * - Dual Email Dispatcher: Resend API + Google Apps Script MailApp Webhook
 * - Eco-Tier Lead Scorer (gemini-3.1-flash-lite) & Standard-Tier Master Pack / Blueprint (gemini-4-hydrogen)
 * - GitHub REST API Branch Sync (creates client/<slug>-<hash6>-<id> branch & commits clean spec/blueprint)
 */

import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  CloudflareWorkerDeploymentInfo,
  CustomDemoBlueprint,
  DemoStyleId,
  DomainAdvancedFeature,
  EmailProviderMode,
  IdeaFormData,
  Language,
  LeadQualification,
  ProjectIdentity,
  ResourceAllocationPlan,
  StudioMasterPack,
} from '../types/ideaForm.ts';
import { sha256Hex } from './crypto.ts';
import { DEFAULT_ALLOWED_WEBHOOK_HOSTS, validateSafeWebhookUrl } from './security.ts';

const textEncoder = new TextEncoder();

let ephemeralVerifyKey: Uint8Array<ArrayBuffer> | null = null;
function getFallbackVerifySecret(): Uint8Array<ArrayBuffer> {
  if (!ephemeralVerifyKey) {
    ephemeralVerifyKey = new Uint8Array(new ArrayBuffer(32));
    crypto.getRandomValues(ephemeralVerifyKey);
  }
  return ephemeralVerifyKey;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToString(input: string): string {
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function importHmacKey(secret?: string): Promise<CryptoKey> {
  const raw =
    secret && secret.trim().length >= 8
      ? textEncoder.encode(secret.trim())
      : getFallbackVerifySecret();
  return crypto.subtle.importKey(
    'raw',
    raw as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function hmacSignHex(message: string, secret?: string): Promise<string> {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function slugifySafe(input: string): string {
  return (
    (input || 'client')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 18) || 'client'
  );
}

/**
 * Privacy-Safe Identity Builder:
 * Mixes (email + phone + name + ID) with SHA-256 so neither Git branches nor Subdomains leak raw PII.
 */
export async function buildSafeProjectIdentity(params: {
  brandOrName: string;
  email: string;
  phone: string;
  requestCode: string;
  baseDomain?: string;
}): Promise<ProjectIdentity> {
  const cleanCode = (params.requestCode || `YTK${Date.now().toString(36)}`)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const shortId = cleanCode.slice(-7) || 'ytk0001';
  const slug = slugifySafe(params.brandOrName);
  const normalizedEmail = (params.email || '').trim().toLowerCase();
  const normalizedPhone = (params.phone || '').replace(/\D/g, '');
  const baseDomain = (params.baseDomain || 'duyvo.win')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');

  const mixSeed = `${normalizedEmail}|${normalizedPhone}|${params.brandOrName.trim().toLowerCase()}|${cleanCode}`;
  const fullHash = await sha256Hex(mixSeed);
  const hash6 = fullHash.slice(0, 6);

  const contactSeed = normalizedEmail || normalizedPhone || cleanCode;
  const contactHash = `ch_${(await sha256Hex(contactSeed)).slice(0, 16)}`;

  const demoId = `demoweb-${shortId}`;
  return {
    demoId,
    subdomainUrl: `https://${demoId}.${baseDomain}`,
    fallbackPreviewUrl: `/preview/${demoId}`,
    gitBranchName: `client/${slug}-${hash6}-${shortId}`,
    contactHash,
  };
}

export interface EmailVerificationChallenge {
  challengeToken: string;
  code: string;
  expiresAt: string;
}

export async function issueEmailVerificationChallenge(params: {
  requestCode: string;
  email: string;
  signingSecret?: string;
}): Promise<EmailVerificationChallenge> {
  const randomDigits = new Uint32Array(1);
  crypto.getRandomValues(randomDigits);
  const code = String((randomDigits[0] % 900000) + 100000);
  const expMs = Date.now() + 30 * 60 * 1000;
  const normalizedEmail = params.email.trim().toLowerCase();
  const emailHash = (await sha256Hex(normalizedEmail)).slice(0, 16);

  const payloadObj = {
    rc: params.requestCode.trim().toUpperCase(),
    eh: emailHash,
    exp: expMs,
  };
  const payloadB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify(payloadObj)));
  const sig = await hmacSignHex(`${payloadB64}.${code}`, params.signingSecret);

  return {
    challengeToken: `${payloadB64}.${sig}`,
    code,
    expiresAt: new Date(expMs).toISOString(),
  };
}

export async function verifyEmailVerificationChallenge(params: {
  challengeToken: string;
  code: string;
  requestCode: string;
  email: string;
  signingSecret?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const tokenParts = (params.challengeToken || '').trim().split('.');
  if (tokenParts.length !== 2) {
    return { ok: false, error: 'Invalid verification token format.' };
  }
  const [payloadB64, providedSig] = tokenParts;
  const cleanCode = (params.code || '').replace(/\D/g, '').slice(0, 6);
  if (cleanCode.length !== 6) {
    return { ok: false, error: 'Verification code must be 6 digits.' };
  }

  let parsed: { rc?: string; eh?: string; exp?: number };
  try {
    parsed = JSON.parse(base64UrlToString(payloadB64)) as { rc?: string; eh?: string; exp?: number };
  } catch {
    return { ok: false, error: 'Corrupted verification challenge.' };
  }

  if (!parsed.exp || Date.now() > parsed.exp) {
    return { ok: false, error: 'Verification code expired. Please request a new code.' };
  }

  const expectedRc = params.requestCode.trim().toUpperCase();
  if (parsed.rc !== expectedRc) {
    return { ok: false, error: 'Verification token does not match this request code.' };
  }

  const emailHash = (await sha256Hex(params.email.trim().toLowerCase())).slice(0, 16);
  if (parsed.eh !== emailHash) {
    return { ok: false, error: 'Email address mismatch.' };
  }

  const expectedSig = await hmacSignHex(`${payloadB64}.${cleanCode}`, params.signingSecret);
  if (expectedSig !== providedSig) {
    return { ok: false, error: 'Incorrect 6-digit verification code.' };
  }

  return { ok: true };
}

export interface EmailDispatchResult {
  delivered: boolean;
  channels: string[];
  errors: string[];
}

/**
 * Dual-Channel Email Notification Dispatcher:
 * Supports both Resend API (RESEND_API_KEY) and Google Apps Script MailApp Webhook (WEBHOOK_URL).
 */
export async function dispatchEmailNotification(params: {
  to: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  provider: EmailProviderMode;
  senderEmail?: string;
  resendApiKey?: string;
  webhookUrl?: string;
  allowedWebhookHosts?: string[];
}): Promise<EmailDispatchResult> {
  const to = (params.to || '').trim();
  if (!to || !to.includes('@')) {
    return { delivered: false, channels: [], errors: ['Invalid recipient email.'] };
  }

  const channels: string[] = [];
  const errors: string[] = [];
  const tryResend = params.provider === 'both' || params.provider === 'resend';
  const tryGas = params.provider === 'both' || params.provider === 'gas_webhook';

  if (tryResend && params.resendApiKey && params.resendApiKey.trim().length > 8) {
    try {
      const fromAddr = params.senderEmail?.trim() || 'Duy Vo Studio <noreply@duyvo.win>';
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.resendApiKey.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [to],
          subject: params.subject,
          html: params.htmlBody,
          text: params.textBody,
        }),
      });
      if (resp.ok) {
        channels.push('resend');
      } else {
        const errText = await resp.text().catch(() => '');
        errors.push(`Resend HTTP ${resp.status}: ${errText.slice(0, 120)}`);
      }
    } catch (err) {
      errors.push(`Resend network error: ${err instanceof Error ? err.message : 'unknown'}`);
    }
  }

  // Fallback or parallel send via Google Apps Script MailApp Webhook
  const shouldSendGas =
    tryGas &&
    Boolean(params.webhookUrl && params.webhookUrl.trim().startsWith('https://')) &&
    (params.provider === 'gas_webhook' || channels.length === 0);

  if (shouldSendGas && params.webhookUrl) {
    const check = validateSafeWebhookUrl(
      params.webhookUrl,
      params.allowedWebhookHosts && params.allowedWebhookHosts.length > 0
        ? params.allowedWebhookHosts
        : DEFAULT_ALLOWED_WEBHOOK_HOSTS
    );
    if (check.valid && check.parsedUrl) {
      try {
        const resp = await fetch(check.parsedUrl.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'send_email',
            to,
            subject: params.subject,
            htmlBody: params.htmlBody,
            textBody: params.textBody,
            sentAt: new Date().toISOString(),
          }),
        });
        if (resp.ok) {
          channels.push('gas_webhook');
        } else {
          errors.push(`Apps Script Mail HTTP ${resp.status}`);
        }
      } catch (err) {
        errors.push(`Apps Script Mail error: ${err instanceof Error ? err.message : 'unknown'}`);
      }
    } else {
      errors.push(check.reason || 'Webhook URL disallowed.');
    }
  }

  return {
    delivered: channels.length > 0,
    channels,
    errors,
  };
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function heuristicLeadQualification(formData: IdeaFormData, lang: Language): LeadQualification {
  let score = 54;
  const reasons: string[] = [];
  const isEn = lang === 'en';
  if (formData.email && formData.email.includes('@')) {
    score += 12;
    reasons.push(isEn ? 'Verified client email provided' : 'Có địa chỉ email hợp lệ để xác minh');
  }
  if ((formData.businessSummary || '').trim().length >= 40) {
    score += 14;
    reasons.push(
      isEn ? 'Clear business summary & conversion intent' : 'Mô tả dịch vụ & mục tiêu kinh doanh rõ ràng'
    );
  }
  if (formData.designBudget && formData.designBudget !== 'budget_unsure') {
    score += 10;
    reasons.push(
      isEn ? `Defined budget tier (${formData.designBudget})` : `Ngân sách đầu tư rõ ràng (${formData.designBudget})`
    );
  }
  if (Array.isArray(formData.features) && formData.features.length >= 2) {
    score += 8;
    reasons.push(
      isEn ? `${formData.features.length} priority features selected` : `Đã chọn ${formData.features.length} tính năng trọng tâm`
    );
  }
  const clamped = Math.max(20, Math.min(96, score));
  return {
    score: clamped,
    tier: clamped >= 80 ? 'A' : clamped >= 65 ? 'B' : 'C',
    spamRisk: clamped >= 65 ? 'low' : clamped >= 45 ? 'medium' : 'high',
    reasons,
    evaluatedAt: new Date().toISOString(),
  };
}

/**
 * Layer 2 Anti-Spam & Token Protection:
 * Eco-Tier Gemini Lead Qualification (gemini-3.1-flash-lite, ThinkingLevel.MINIMAL)
 */
export async function scoreLeadWithGemini(params: {
  formData: IdeaFormData;
  requestCode: string;
  lang: Language;
  geminiApiKey?: string;
}): Promise<LeadQualification> {
  const apiKey = (params.geminiApiKey || '').trim();
  if (!apiKey) {
    return heuristicLeadQualification(params.formData, params.lang);
  }

  try {
    const ai = createGeminiClient(apiKey);
    const briefSnapshot = JSON.stringify({
      brandName: params.formData.brandName,
      contactChannel: params.formData.contactChannel,
      industry: params.formData.industry,
      websiteType: params.formData.websiteType,
      templateReferenceUrl: params.formData.templateReferenceUrl || '',
      primaryGoal: params.formData.primaryGoal,
      primaryGoalDetail: (params.formData.primaryGoalDetail || '').slice(0, 400),
      businessSummary: (params.formData.businessSummary || '').slice(0, 800),
      features: params.formData.features,
      aiAutomationTasks: params.formData.aiAutomationTasks || [],
      designBudget: params.formData.designBudget,
      timeline: params.formData.timeline,
      freeformNotes: (params.formData.freeformNotes || '').slice(0, 500),
    });

    const resp = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: `Score this website/webapp brief (${params.requestCode}) for genuine commercial intent (0-100) and spam risk. Language for reasons: ${params.lang === 'en' ? 'English' : 'Vietnamese'}.\nBrief JSON:\n${briefSnapshot}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            tier: { type: Type.STRING, enum: ['A', 'B', 'C'] },
            spamRisk: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
            reasons: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['score', 'tier', 'spamRisk', 'reasons'],
        },
      },
    });

    const parsed = JSON.parse(resp.text || '{}') as Partial<LeadQualification>;
    const score = Math.max(0, Math.min(100, Number(parsed.score) || 65));
    return {
      score,
      tier: parsed.tier === 'A' || parsed.tier === 'B' || parsed.tier === 'C' ? parsed.tier : score >= 80 ? 'A' : score >= 65 ? 'B' : 'C',
      spamRisk:
        parsed.spamRisk === 'low' || parsed.spamRisk === 'medium' || parsed.spamRisk === 'high'
          ? parsed.spamRisk
          : score >= 65
            ? 'low'
            : 'medium',
      reasons:
        Array.isArray(parsed.reasons) && parsed.reasons.length > 0
          ? parsed.reasons.slice(0, 4).map((r) => String(r).slice(0, 180))
          : heuristicLeadQualification(params.formData, params.lang).reasons,
      evaluatedAt: new Date().toISOString(),
    };
  } catch {
    return heuristicLeadQualification(params.formData, params.lang);
  }
}

/**
 * Generates:
 * 1. SuperAdmin Strategic Rationale & Resource Allocation Plan
 * 2. Full AI Studio Master RPD Spec (cross-browser, multi-device responsive, zero PII)
 * 3. Domain-Specialized Advanced Features tailored to the client's exact industry
 */
export async function generateStudioMasterPackWithGemini(params: {
  formData: IdeaFormData;
  requestCode: string;
  identity: ProjectIdentity;
  leadQualification: LeadQualification;
  lang: Language;
  geminiApiKey?: string;
}): Promise<StudioMasterPack> {
  const apiKey = (params.geminiApiKey || '').trim();
  const brand = params.formData.brandName || params.formData.fullName || 'Client Brand';

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server Secrets.');
  }

  const ai = createGeminiClient(apiKey);
  const briefSummary = JSON.stringify({
    requestCode: params.requestCode,
    brandName: brand,
    contactChannel: params.formData.contactChannel || 'zalo',
    industry: params.formData.industry,
    websiteType: params.formData.websiteType,
    templateReferenceUrl: params.formData.templateReferenceUrl || '',
    primaryGoal: params.formData.primaryGoal,
    primaryGoalDetail: (params.formData.primaryGoalDetail || '').slice(0, 600),
    businessSummary: (params.formData.businessSummary || '').slice(0, 1200),
    features: params.formData.features,
    aiAutomationTasks: params.formData.aiAutomationTasks || [],
    otherFeature: params.formData.otherFeature,
    visualStyle: params.formData.visualStyle,
    brandColors: params.formData.brandColors,
    domainStatus: params.formData.domainStatus,
    existingDomain: params.formData.existingDomain,
    designBudget: params.formData.designBudget,
    timeline: params.formData.timeline,
    freeformNotes: (params.formData.freeformNotes || '').slice(0, 800),
    safeIdentity: {
      demoId: params.identity.demoId,
      subdomainUrl: params.identity.subdomainUrl,
      gitBranchName: params.identity.gitBranchName,
    },
    leadScore: params.leadQualification.score,
  });

  const targetLangLabel = params.lang === 'en' ? 'English' : 'Vietnamese';

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `You are a Principal Product Architect & Solution Strategist for Duy Vo Studio (ytuongkh.duyvo.win).
Analyze this client brief silently and produce a comprehensive structured JSON pack:
1. "resourceAllocationPlan": Realistic engineering complexityTier ("starter"|"growth"|"enterprise"), estimatedBuildHours (16-120), recommendedTimeline, recommendedStack (3-4 items), recommendedAiModelTier ("eco"|"standard"|"deep"), infraBundle (Cloudflare Workers + Firestore + GitHub), and teamRoles (2-4 roles) in ${targetLangLabel}.
2. "domainAdvancedFeatures": Propose 4 concrete, domain-specialized advanced features tailored specifically to "${params.formData.industry || 'the client industry'}" that dramatically increase business ROI/conversion/retention (written in ${targetLangLabel}). Mark the top 3 as selected=true and priority "essential" or "recommended", and 1 as "stretch" (selected=false).
3. "superAdminRationaleMd" (in ${targetLangLabel}): Crisp executive rationale explaining lead quality, resource allocation, cross-browser responsive strategy, and why these specialized features convert this specific client. Under 450 words.
4. "aiStudioMasterSpecMd" (structured RPD ready for Google AI Studio -> GitHub -> Cloudflare Worker): Include Safe Project/Worker Name (${params.identity.demoId}), Target Subdomain (${params.identity.subdomainUrl}), GitHub Branch (${params.identity.gitBranchName}), mandatory Cross-Browser & Multi-Device Full Responsive standards (Safari iOS, Chrome Android, Firefox, Edge, Zalo In-App, 320px-1920px, overflow-x: clip, 100dvh), visual tokens, client core modules, the proposed domain-specialized features, security rules (zero raw PII), and step-by-step build & deploy checklist. Under 650 words.

Brief JSON:
${briefSummary}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          superAdminRationaleMd: { type: Type.STRING },
          aiStudioMasterSpecMd: { type: Type.STRING },
          resourceAllocationPlan: {
            type: Type.OBJECT,
            properties: {
              complexityTier: { type: Type.STRING, enum: ['starter', 'growth', 'enterprise'] },
              estimatedBuildHours: { type: Type.INTEGER },
              recommendedTimeline: { type: Type.STRING },
              recommendedStack: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedAiModelTier: { type: Type.STRING, enum: ['eco', 'standard', 'deep'] },
              infraBundle: { type: Type.STRING },
              teamRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'complexityTier',
              'estimatedBuildHours',
              'recommendedTimeline',
              'recommendedStack',
              'recommendedAiModelTier',
              'infraBundle',
              'teamRoles',
            ],
          },
          domainAdvancedFeatures: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                category: { type: Type.STRING },
                businessImpact: { type: Type.STRING },
                implementationHint: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ['essential', 'recommended', 'stretch'] },
                selected: { type: Type.BOOLEAN },
              },
              required: [
                'id',
                'title',
                'category',
                'businessImpact',
                'implementationHint',
                'priority',
                'selected',
              ],
            },
          },
        },
        required: [
          'superAdminRationaleMd',
          'aiStudioMasterSpecMd',
          'resourceAllocationPlan',
          'domainAdvancedFeatures',
        ],
      },
    },
  });

  const parsed = JSON.parse(resp.text || '{}') as {
    superAdminRationaleMd?: string;
    aiStudioMasterSpecMd?: string;
    resourceAllocationPlan?: ResourceAllocationPlan;
    domainAdvancedFeatures?: DomainAdvancedFeature[];
  };

  return {
    superAdminRationaleMd: String(parsed.superAdminRationaleMd || '').trim(),
    aiStudioMasterSpecMd: String(parsed.aiStudioMasterSpecMd || '').trim(),
    generatedAt: new Date().toISOString(),
    modelUsed: 'gemini-4-hydrogen',
    revisionCount: 1,
    resourceAllocationPlan: parsed.resourceAllocationPlan,
    domainAdvancedFeatures: Array.isArray(parsed.domainAdvancedFeatures)
      ? parsed.domainAdvancedFeatures.slice(0, 6)
      : [],
    adminFeedbackHistory: [],
  };
}

/**
 * Iterative SuperAdmin Review & AI Deepening Loop:
 * Takes Admin's manual review remarks + selected domain features and asks Gemini to deeply
 * synthesize them into an upgraded RPD (v2, v3...) and updated Resource Allocation Plan.
 */
export async function refineStudioMasterPackWithGemini(params: {
  formData: IdeaFormData;
  requestCode: string;
  identity: ProjectIdentity;
  existingPack: StudioMasterPack;
  adminFeedback: string;
  domainAdvancedFeatures: DomainAdvancedFeature[];
  lang: Language;
  geminiApiKey?: string;
}): Promise<StudioMasterPack> {
  const apiKey = (params.geminiApiKey || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server Secrets.');
  }

  const ai = createGeminiClient(apiKey);
  const nextVersion = (params.existingPack.revisionCount || 1) + 1;
  const targetLangLabel = params.lang === 'en' ? 'English' : 'Vietnamese';

  const selectedFeatures = params.domainAdvancedFeatures.filter((f) => f.selected);

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `You are a Principal Product Architect refining an existing AI Studio RPD Master Pack (upgrading to v${nextVersion}).
Integrate the SuperAdmin's manual review notes and approved domain-specialized features deeply into BOTH the SuperAdmin Strategic Rationale and the AI Studio Master RPD Spec.

Requirements:
- Keep Project/Worker Name: ${params.identity.demoId}, Subdomain: ${params.identity.subdomainUrl}, Git Branch: ${params.identity.gitBranchName}.
- Preserve strict Cross-Browser & Multi-Device Full Responsive guarantees (Safari/iOS, Chrome/Android, Firefox, Edge, Zalo browser, 320px-1920px).
- Never include raw PII (phone/email) inside the RPD or technical blueprint.
- Update resourceAllocationPlan hours/timeline/stack if the Admin's notes or selected features expand scope.
- Provide a concise 1-sentence "revisionSummary" in ${targetLangLabel} describing what was upgraded in v${nextVersion}.

Client Brand & Industry: ${params.formData.brandName || params.formData.fullName} (${params.formData.industry})
SuperAdmin Review Directives:
${params.adminFeedback.trim() || 'Deepen technical architecture and integrate all approved advanced domain features.'}

Approved Domain-Specialized Features (${selectedFeatures.length}):
${JSON.stringify(selectedFeatures)}

Previous RPD Spec:
${(params.existingPack.aiStudioMasterSpecMd || '').slice(0, 3600)}

Previous Strategic Rationale:
${(params.existingPack.superAdminRationaleMd || '').slice(0, 2400)}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          superAdminRationaleMd: { type: Type.STRING },
          aiStudioMasterSpecMd: { type: Type.STRING },
          revisionSummary: { type: Type.STRING },
          resourceAllocationPlan: {
            type: Type.OBJECT,
            properties: {
              complexityTier: { type: Type.STRING, enum: ['starter', 'growth', 'enterprise'] },
              estimatedBuildHours: { type: Type.INTEGER },
              recommendedTimeline: { type: Type.STRING },
              recommendedStack: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedAiModelTier: { type: Type.STRING, enum: ['eco', 'standard', 'deep'] },
              infraBundle: { type: Type.STRING },
              teamRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'complexityTier',
              'estimatedBuildHours',
              'recommendedTimeline',
              'recommendedStack',
              'recommendedAiModelTier',
              'infraBundle',
              'teamRoles',
            ],
          },
          suggestedAdditionalFeatures: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                category: { type: Type.STRING },
                businessImpact: { type: Type.STRING },
                implementationHint: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ['essential', 'recommended', 'stretch'] },
                selected: { type: Type.BOOLEAN },
              },
              required: [
                'id',
                'title',
                'category',
                'businessImpact',
                'implementationHint',
                'priority',
                'selected',
              ],
            },
          },
        },
        required: [
          'superAdminRationaleMd',
          'aiStudioMasterSpecMd',
          'revisionSummary',
          'resourceAllocationPlan',
        ],
      },
    },
  });

  const parsed = JSON.parse(resp.text || '{}') as {
    superAdminRationaleMd?: string;
    aiStudioMasterSpecMd?: string;
    revisionSummary?: string;
    resourceAllocationPlan?: ResourceAllocationPlan;
    suggestedAdditionalFeatures?: DomainAdvancedFeature[];
  };

  const nowIso = new Date().toISOString();
  const mergedFeatures = [...params.domainAdvancedFeatures];
  if (Array.isArray(parsed.suggestedAdditionalFeatures)) {
    for (const extra of parsed.suggestedAdditionalFeatures.slice(0, 2)) {
      if (extra?.id && !mergedFeatures.some((f) => f.id === extra.id || f.title === extra.title)) {
        mergedFeatures.push(extra);
      }
    }
  }

  return {
    ...params.existingPack,
    superAdminRationaleMd:
      String(parsed.superAdminRationaleMd || params.existingPack.superAdminRationaleMd).trim(),
    aiStudioMasterSpecMd:
      String(parsed.aiStudioMasterSpecMd || params.existingPack.aiStudioMasterSpecMd).trim(),
    generatedAt: nowIso,
    modelUsed: 'gemini-4-hydrogen (deep refined)',
    revisionCount: nextVersion,
    resourceAllocationPlan:
      parsed.resourceAllocationPlan || params.existingPack.resourceAllocationPlan,
    domainAdvancedFeatures: mergedFeatures.slice(0, 8),
    lastAdminFeedback: params.adminFeedback.trim(),
    adminFeedbackHistory: [
      ...(params.existingPack.adminFeedbackHistory || []),
      {
        version: nextVersion,
        adminNote: params.adminFeedback.trim() || 'Deepened RPD with approved domain features',
        appliedAt: nowIso,
        summary: String(
          parsed.revisionSummary ||
            `Integrated Admin directives & ${selectedFeatures.length} domain features into RPD v${nextVersion}.`
        ).slice(0, 240),
      },
    ],
  };
}

/**
 * Generates a strict, XSS-safe JSON Blueprint rendered as a bespoke interactive website
 * at demoweb-<id>.duyvo.win (and /preview/demoweb-<id>).
 */
export async function generateCustomDemoBlueprintWithGemini(params: {
  formData: IdeaFormData;
  requestCode: string;
  lang: Language;
  geminiApiKey?: string;
  domainAdvancedFeatures?: DomainAdvancedFeature[];
  adminFeedback?: string;
}): Promise<CustomDemoBlueprint> {
  const apiKey = (params.geminiApiKey || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server Secrets.');
  }

  const ai = createGeminiClient(apiKey);
  const style = (params.formData.visualStyle || 'corporate_pro') as DemoStyleId;
  const primaryColor = params.formData.brandColors[0] || '#0B192C';
  const accentColor = params.formData.brandColors[1] || '#C8102E';
  const approvedFeatures = (params.domainAdvancedFeatures || [])
    .filter((f) => f.selected)
    .map((f) => `${f.title} (${f.category}): ${f.businessImpact}`);

  const brief = JSON.stringify({
    brandName: params.formData.brandName || params.formData.fullName,
    industry: params.formData.industry,
    websiteType: params.formData.websiteType,
    templateReferenceUrl: params.formData.templateReferenceUrl || '',
    primaryGoal: params.formData.primaryGoal,
    primaryGoalDetail: (params.formData.primaryGoalDetail || '').slice(0, 500),
    businessSummary: (params.formData.businessSummary || '').slice(0, 1200),
    features: params.formData.features,
    aiAutomationTasks: params.formData.aiAutomationTasks || [],
    approvedDomainAdvancedFeatures: approvedFeatures,
    superAdminDirectives: (params.adminFeedback || '').slice(0, 500),
    otherFeature: params.formData.otherFeature,
    visualStyle: style,
    primaryColor,
    accentColor,
    designBudget: params.formData.designBudget,
    maintenanceBudget: params.formData.maintenanceBudget,
    freeformNotes: (params.formData.freeformNotes || '').slice(0, 600),
  });

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Create a bespoke, high-trust, realistic CustomDemoBlueprint JSON for a live interactive cross-browser responsive client demo website in ${params.lang === 'en' ? 'English' : 'Vietnamese'}.
Rules:
- Never include raw email, phone numbers, or HTML tags.
- Make all copy authentic to the client's exact brand, industry, and approvedDomainAdvancedFeatures.
- Incorporate any superAdminDirectives cleanly into the services, interactive widget, and designRationale.
- Include 3 concrete services/packages, 1 interactive widget tailored to their business, exactly 3 tailored designRationale items ("why we designed it this way" mapped directly to their brief), 4 transparent roadmap steps, honest budget-aligned pricingReference with 3 zero-lock-in ownershipGuarantees, and 2 helpful FAQs.

Client Brief:
${brief}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          brandName: { type: Type.STRING },
          tagline: { type: Type.STRING },
          industry: { type: Type.STRING },
          surfaceTone: { type: Type.STRING, enum: ['light', 'warm', 'dark'] },
          hero: {
            type: Type.OBJECT,
            properties: {
              eyebrow: { type: Type.STRING },
              headline: { type: Type.STRING },
              subheadline: { type: Type.STRING },
              primaryCta: { type: Type.STRING },
              secondaryCta: { type: Type.STRING },
              trustMetrics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    value: { type: Type.STRING },
                    label: { type: Type.STRING },
                  },
                  required: ['value', 'label'],
                },
              },
            },
            required: ['eyebrow', 'headline', 'subheadline', 'primaryCta', 'secondaryCta', 'trustMetrics'],
          },
          services: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                priceHint: { type: Type.STRING },
                highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['id', 'title', 'subtitle', 'priceHint', 'highlights'],
            },
          },
          interactiveWidget: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, enum: ['booking', 'quote', 'order'] },
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              primaryOptionLabel: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              submitLabel: { type: Type.STRING },
              confirmationNote: { type: Type.STRING },
            },
            required: [
              'type',
              'title',
              'subtitle',
              'primaryOptionLabel',
              'options',
              'submitLabel',
              'confirmationNote',
            ],
          },
          designRationale: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                clientNeed: { type: Type.STRING },
                designDecision: { type: Type.STRING },
              },
              required: ['title', 'clientNeed', 'designDecision'],
            },
          },
          roadmap: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                phase: { type: Type.STRING },
                duration: { type: Type.STRING },
                deliverables: { type: Type.STRING },
              },
              required: ['phase', 'duration', 'deliverables'],
            },
          },
          pricingReference: {
            type: Type.OBJECT,
            properties: {
              estimatedRange: { type: Type.STRING },
              maintenanceHint: { type: Type.STRING },
              ownershipGuarantees: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['estimatedRange', 'maintenanceHint', 'ownershipGuarantees'],
          },
          faqs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                answer: { type: Type.STRING },
              },
              required: ['question', 'answer'],
            },
          },
        },
        required: [
          'brandName',
          'tagline',
          'industry',
          'surfaceTone',
          'hero',
          'services',
          'interactiveWidget',
          'designRationale',
          'roadmap',
          'pricingReference',
          'faqs',
        ],
      },
    },
  });

  const parsed = JSON.parse(resp.text || '{}') as Partial<CustomDemoBlueprint>;
  return {
    brandName: String(parsed.brandName || params.formData.brandName || 'Client Brand').slice(0, 120),
    tagline: String(parsed.tagline || '').slice(0, 200),
    industry: String(parsed.industry || params.formData.industry || '').slice(0, 120),
    visualStyle: style,
    language: params.lang,
    primaryColor,
    accentColor,
    surfaceTone:
      parsed.surfaceTone === 'dark' || parsed.surfaceTone === 'warm' || parsed.surfaceTone === 'light'
        ? parsed.surfaceTone
        : style === 'tech_dark'
          ? 'dark'
          : 'light',
    hero: parsed.hero as CustomDemoBlueprint['hero'],
    services: Array.isArray(parsed.services) ? parsed.services.slice(0, 4) : [],
    interactiveWidget: parsed.interactiveWidget as CustomDemoBlueprint['interactiveWidget'],
    designRationale: Array.isArray(parsed.designRationale) ? parsed.designRationale.slice(0, 3) : [],
    roadmap: Array.isArray(parsed.roadmap) ? parsed.roadmap.slice(0, 4) : [],
    pricingReference: parsed.pricingReference as CustomDemoBlueprint['pricingReference'],
    faqs: Array.isArray(parsed.faqs) ? parsed.faqs.slice(0, 4) : [],
  };
}

function escapeHtml(raw: string | undefined | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  return raw && /^#[0-9A-Fa-f]{6}$/.test(raw.trim()) ? raw.trim() : fallback;
}

/**
 * Generates a self-contained, XSS-safe, cross-browser, full-responsive HTML5 demo page
 * (works on Safari iOS, Chrome Android, Firefox, Edge & Zalo in-app browser with zero external deps).
 */
export function renderStandaloneResponsiveDemoHtml(params: {
  blueprint: CustomDemoBlueprint;
  demoId: string;
  requestCode: string;
  baseDomain?: string;
}): string {
  const bp = params.blueprint;
  const isEn = bp.language === 'en';
  const primary = sanitizeHexColor(bp.primaryColor, '#0B192C');
  const accent = sanitizeHexColor(bp.accentColor, '#C8102E');
  const isDark = bp.surfaceTone === 'dark';
  const isWarm = bp.surfaceTone === 'warm';
  const bg = isDark ? '#090E17' : isWarm ? '#FAF8F5' : '#FFFFFF';
  const cardBg = isDark ? '#111827' : '#FFFFFF';
  const fg = isDark ? '#F1F5F9' : isWarm ? '#1C1917' : '#0B192C';
  const muted = isDark ? '#94A3B8' : '#475569';
  const border = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)';
  const baseDomain = (params.baseDomain || 'duyvo.win').replace(/[^a-z0-9.-]/gi, '');

  const metricsHtml = (bp.hero?.trustMetrics || [])
    .slice(0, 4)
    .map(
      (m) => `<div class="metric-card">
        <div class="metric-val">${escapeHtml(m.value)}</div>
        <div class="metric-lbl">${escapeHtml(m.label)}</div>
      </div>`
    )
    .join('');

  const servicesHtml = (bp.services || [])
    .slice(0, 4)
    .map(
      (svc) => `<article class="card">
        <div class="svc-head">
          <h3>${escapeHtml(svc.title)}</h3>
          <span class="price">${escapeHtml(svc.priceHint)}</span>
        </div>
        <p class="muted">${escapeHtml(svc.subtitle)}</p>
        <ul class="list">
          ${(svc.highlights || [])
            .slice(0, 4)
            .map((h) => `<li>${escapeHtml(h)}</li>`)
            .join('')}
        </ul>
      </article>`
    )
    .join('');

  const widgetOptionsHtml = (bp.interactiveWidget?.options || [])
    .slice(0, 6)
    .map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`)
    .join('');

  const faqHtml = (bp.faqs || [])
    .slice(0, 4)
    .map(
      (f) => `<details class="faq-item">
        <summary>${escapeHtml(f.question)}</summary>
        <p class="muted">${escapeHtml(f.answer)}</p>
      </details>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'vi'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${escapeHtml(bp.brandName)} — ${escapeHtml(bp.tagline || bp.industry)}</title>
  <meta name="description" content="${escapeHtml(bp.hero?.subheadline || bp.tagline)}" />
  <meta name="robots" content="noindex, nofollow" />
  <style>
    :root { --bg:${bg}; --card:${cardBg}; --fg:${fg}; --muted:${muted}; --border:${border}; --primary:${primary}; --accent:${accent}; }
    *, *::before, *::after { box-sizing: border-box; }
    html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; scroll-behavior: smooth; overflow-x: clip; }
    body { margin: 0; min-height: 100dvh; background: var(--bg); color: var(--fg); font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; line-height: 1.55; overflow-x: clip; -webkit-font-smoothing: antialiased; }
    a { color: inherit; text-decoration: none; }
    .container { width: 100%; max-width: 1120px; margin: 0 auto; padding: 0 clamp(16px, 4vw, 32px); }
    header { position: sticky; top: 0; z-index: 20; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); background: ${isDark ? 'rgba(9,14,23,0.9)' : 'rgba(255,255,255,0.92)'}; border-bottom: 1px solid var(--border); }
    .nav-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 64px; }
    .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .logo-mark { width: 34px; height: 34px; border-radius: 8px; background: var(--primary); color: #fff; font-weight: 800; font-size: 13px; display: grid; place-items: center; flex-shrink: 0; }
    .brand-name { font-weight: 800; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .brand-sub { font-size: 11px; color: var(--muted); }
    .nav-links { display: none; gap: 22px; font-size: 14px; font-weight: 600; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 18px; border-radius: 10px; font-weight: 700; font-size: 14px; border: 1px solid transparent; cursor: pointer; touch-action: manipulation; transition: opacity .15s ease; }
    .btn:hover { opacity: .9; }
    .btn-accent { background: var(--accent); color: #fff; }
    .btn-outline { border-color: var(--border); background: transparent; color: var(--fg); }
    .hero { padding: clamp(44px, 7vw, 88px) 0; border-bottom: 1px solid var(--border); }
    .eyebrow { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--accent); margin: 0 0 12px; }
    h1 { font-size: clamp(28px, 5vw, 48px); line-height: 1.12; letter-spacing: -.02em; margin: 0 0 16px; max-width: 18ch; }
    .sub { font-size: clamp(15px, 2vw, 18px); color: var(--muted); max-width: 60ch; margin: 0 0 26px; }
    .cta-row { display: flex; flex-wrap: wrap; gap: 12px; }
    .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-top: 34px; }
    .metric-card { padding: 16px; border-radius: 12px; border: 1px solid var(--border); background: var(--card); }
    .metric-val { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; font-size: 22px; font-weight: 800; }
    .metric-lbl { font-size: 12px; color: var(--muted); margin-top: 4px; }
    section.block { padding: clamp(40px, 6vw, 72px) 0; border-bottom: 1px solid var(--border); }
    h2 { font-size: clamp(22px, 3.2vw, 32px); letter-spacing: -.02em; margin: 0 0 10px; }
    .muted { color: var(--muted); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 18px; margin-top: 24px; }
    .card { padding: 22px; border-radius: 14px; border: 1px solid var(--border); background: var(--card); display: flex; flex-direction: column; gap: 10px; }
    .svc-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; }
    .svc-head h3 { margin: 0; font-size: 17px; }
    .price { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; font-weight: 700; color: var(--accent); }
    .list { margin: 4px 0 0; padding-left: 18px; font-size: 14px; color: var(--muted); }
    .list li { margin-bottom: 6px; }
    .widget { max-width: 680px; padding: 24px; border-radius: 16px; border: 1px solid var(--border); background: var(--card); margin-top: 20px; }
    .field { margin-bottom: 14px; }
    .field label { display: block; font-size: 13px; font-weight: 700; margin-bottom: 6px; }
    .field select, .field input { width: 100%; padding: 11px 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); font-size: 15px; }
    .confirm-box { display: none; margin-top: 14px; padding: 12px 14px; border-radius: 10px; border: 1px solid #10B981; color: #065F46; background: #ECFDF5; font-size: 13px; font-weight: 600; }
    .faq-item { border-bottom: 1px solid var(--border); padding: 14px 0; }
    .faq-item summary { font-weight: 700; cursor: pointer; list-style: none; }
    footer { padding: 28px 0 44px; font-size: 12px; color: var(--muted); }
    .foot-inner { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
    @media (min-width: 768px) { .nav-links { display: flex; } }
  </style>
</head>
<body>
  <header>
    <div class="container nav-inner">
      <div class="brand">
        <div class="logo-mark">${escapeHtml(bp.brandName.slice(0, 2).toUpperCase())}</div>
        <div style="min-width:0">
          <div class="brand-name">${escapeHtml(bp.brandName)}</div>
          <div class="brand-sub">${escapeHtml(bp.industry)}</div>
        </div>
      </div>
      <nav class="nav-links" aria-label="Primary">
        <a href="#services">${isEn ? 'Solutions' : 'Dịch vụ'}</a>
        <a href="#interactive">${isEn ? 'Experience' : 'Trải nghiệm'}</a>
        <a href="#faq">${isEn ? 'FAQ' : 'Hỏi đáp'}</a>
      </nav>
      <a class="btn btn-accent" href="#interactive">${escapeHtml(bp.hero?.primaryCta || (isEn ? 'Get Started' : 'Trải nghiệm ngay'))}</a>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="container">
        <p class="eyebrow">${escapeHtml(bp.hero?.eyebrow || bp.industry)}</p>
        <h1>${escapeHtml(bp.hero?.headline || bp.brandName)}</h1>
        <p class="sub">${escapeHtml(bp.hero?.subheadline || bp.tagline)}</p>
        <div class="cta-row">
          <a class="btn btn-accent" href="#interactive">${escapeHtml(bp.hero?.primaryCta || (isEn ? 'Book Demo' : 'Đặt lịch ngay'))}</a>
          <a class="btn btn-outline" href="#services">${escapeHtml(bp.hero?.secondaryCta || (isEn ? 'Explore Solutions' : 'Xem giải pháp'))}</a>
        </div>
        <div class="metrics">${metricsHtml}</div>
      </div>
    </section>

    <section id="services" class="block">
      <div class="container">
        <h2>${isEn ? 'Tailored Solutions & Packages' : 'Giải pháp & Gói Dịch vụ Thiết kế Riêng'}</h2>
        <p class="muted">${escapeHtml(bp.tagline)}</p>
        <div class="grid">${servicesHtml}</div>
      </div>
    </section>

    <section id="interactive" class="block">
      <div class="container">
        <h2>${escapeHtml(bp.interactiveWidget?.title || (isEn ? 'Interactive Experience' : 'Trải nghiệm Tương tác Trực tiếp'))}</h2>
        <p class="muted">${escapeHtml(bp.interactiveWidget?.subtitle || '')}</p>
        <form class="widget" id="demo-widget-form">
          <div class="field">
            <label for="svc-opt">${escapeHtml(bp.interactiveWidget?.primaryOptionLabel || (isEn ? 'Choose option' : 'Chọn hạng mục'))}</label>
            <select id="svc-opt">${widgetOptionsHtml}</select>
          </div>
          <div class="field">
            <label for="svc-note">${isEn ? 'Preferred date or quick note' : 'Thời gian dự kiến hoặc ghi chú nhanh'}</label>
            <input id="svc-note" type="text" placeholder="${isEn ? 'e.g. Tomorrow morning, 2 guests...' : 'VD: Sáng mai lúc 9h30...'}" />
          </div>
          <button type="submit" class="btn btn-accent">${escapeHtml(bp.interactiveWidget?.submitLabel || (isEn ? 'Try Interactive Flow' : 'Gửi yêu cầu thử'))}</button>
          <div class="confirm-box" id="demo-confirm" role="status">${escapeHtml(bp.interactiveWidget?.confirmationNote || (isEn ? 'Interactive preview confirmed!' : 'Đã ghi nhận thao tác tương tác trên bản Demo!'))}</div>
        </form>
      </div>
    </section>

    <section id="faq" class="block">
      <div class="container">
        <h2>${isEn ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp'}</h2>
        <div style="margin-top:16px">${faqHtml}</div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container foot-inner">
      <div><strong>${escapeHtml(bp.brandName)}</strong> · ${escapeHtml(params.demoId)}.${escapeHtml(baseDomain)}</div>
      <div>${isEn ? `Cross-Browser Responsive Demo · Ref ${escapeHtml(params.requestCode)}` : `Bản Demo Chuẩn Đa Thiết Bị · Hồ sơ ${escapeHtml(params.requestCode)}`}</div>
    </div>
  </footer>

  <script>
    (function () {
      var form = document.getElementById('demo-widget-form');
      var box = document.getElementById('demo-confirm');
      if (form && box) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          box.style.display = 'block';
        });
      }
    })();
  </script>
</body>
</html>`;
}

function utf8ToBase64(text: string): string {
  const bytes = textEncoder.encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export interface GitHubBranchSyncResult {
  ok: boolean;
  branchUrl?: string;
  message: string;
}

/**
 * Pushes complete deployable Demo Package (RPD Spec, Rationale, Blueprint JSON,
 * Wrangler Worker Config & Standalone Cross-Browser Responsive HTML)
 * to a dedicated privacy-safe GitHub branch (client/<slug>-<hash6>-<id>).
 */
export async function pushDemoBranchToGitHub(params: {
  githubToken?: string;
  owner: string;
  repo: string;
  baseBranch: string;
  targetBranch: string;
  demoId: string;
  requestCode: string;
  baseDomain?: string;
  blueprint: CustomDemoBlueprint;
  aiStudioMasterSpecMd: string;
  superAdminRationaleMd: string;
}): Promise<GitHubBranchSyncResult> {
  const token = (params.githubToken || '').trim();
  const owner = params.owner.trim();
  const repo = params.repo.trim();
  const baseBranch = params.baseBranch.trim() || 'main';
  const targetBranch = params.targetBranch.trim();
  const baseDomain = (params.baseDomain || 'duyvo.win').trim().toLowerCase();

  if (!token) {
    return {
      ok: false,
      message: 'GITHUB_TOKEN secret is not configured in server/Cloudflare Secrets.',
    };
  }
  if (!owner || !repo || !targetBranch) {
    return {
      ok: false,
      message: 'Missing GitHub owner, repository, or target branch name.',
    };
  }

  const ghHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'ytuongkh-duyvo-win-factory',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  try {
    // 1. Resolve base branch HEAD SHA
    const baseRefResp = await fetch(`${apiBase}/git/ref/heads/${encodeURIComponent(baseBranch)}`, {
      headers: ghHeaders,
    });
    if (!baseRefResp.ok) {
      return {
        ok: false,
        message: `Unable to read base branch "${baseBranch}" (HTTP ${baseRefResp.status}).`,
      };
    }
    const baseRefData = (await baseRefResp.json()) as { object?: { sha?: string } };
    const baseSha = baseRefData.object?.sha;
    if (!baseSha) {
      return { ok: false, message: 'Base branch SHA not found.' };
    }

    // 2. Create target branch if it doesn't exist yet (ignore 422 already exists)
    const createRefResp = await fetch(`${apiBase}/git/refs`, {
      method: 'POST',
      headers: ghHeaders,
      body: JSON.stringify({
        ref: `refs/heads/${targetBranch}`,
        sha: baseSha,
      }),
    });
    if (!createRefResp.ok && createRefResp.status !== 422) {
      return {
        ok: false,
        message: `Failed to create branch "${targetBranch}" (HTTP ${createRefResp.status}).`,
      };
    }

    const standaloneHtml = renderStandaloneResponsiveDemoHtml({
      blueprint: params.blueprint,
      demoId: params.demoId,
      requestCode: params.requestCode,
      baseDomain,
    });

    const wranglerConfigJsonc = JSON.stringify(
      {
        name: params.demoId,
        compatibility_date: '2026-03-01',
        assets: { directory: '.' },
        routes: [{ pattern: `${params.demoId}.${baseDomain}`, custom_domain: true }],
      },
      null,
      2
    );

    // 3. Upsert clean demo package files inside demos/<demoId>/ on the dedicated client branch
    const filesToCommit: Array<{ path: string; content: string }> = [
      {
        path: `demos/${params.demoId}/demo-blueprint.json`,
        content: JSON.stringify(params.blueprint, null, 2),
      },
      {
        path: `demos/${params.demoId}/RPD_AI_STUDIO_MASTER_SPEC.md`,
        content: params.aiStudioMasterSpecMd || `# AI Studio Master RPD Spec (${params.requestCode})`,
      },
      {
        path: `demos/${params.demoId}/SUPERADMIN_RATIONALE.md`,
        content: params.superAdminRationaleMd || `# SuperAdmin Rationale (${params.requestCode})`,
      },
      {
        path: `demos/${params.demoId}/wrangler.jsonc`,
        content: wranglerConfigJsonc,
      },
      {
        path: `demos/${params.demoId}/index.html`,
        content: standaloneHtml,
      },
    ];

    for (const file of filesToCommit) {
      let existingSha: string | undefined;
      const getFileResp = await fetch(
        `${apiBase}/contents/${file.path}?ref=${encodeURIComponent(targetBranch)}`,
        { headers: ghHeaders }
      );
      if (getFileResp.ok) {
        const existingData = (await getFileResp.json()) as { sha?: string };
        existingSha = existingData.sha;
      }

      const putResp = await fetch(`${apiBase}/contents/${file.path}`, {
        method: 'PUT',
        headers: ghHeaders,
        body: JSON.stringify({
          message: `chore(demo): publish ${params.demoId} (${params.requestCode})`,
          content: utf8ToBase64(file.content),
          branch: targetBranch,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      });
      if (!putResp.ok) {
        return {
          ok: false,
          message: `Failed to commit ${file.path} (HTTP ${putResp.status}).`,
        };
      }
    }

    return {
      ok: true,
      branchUrl: `https://github.com/${owner}/${repo}/tree/${targetBranch}`,
      message: `Committed RPD, Wrangler Config, Blueprint & Responsive Demo HTML to ${targetBranch}.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'GitHub sync failed.',
    };
  }
}

export interface CloudflareWorkerDeployResult {
  ok: boolean;
  deployment?: CloudflareWorkerDeploymentInfo;
  message: string;
}

const VALID_WORKER_NAME_RE = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
const VALID_CF_HEX_ID_RE = /^[a-f0-9]{32}$/i;
const VALID_DOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

/**
 * Official Cloudflare Workers API v4 Orchestrator:
 * 1. Uploads an isolated ES Module Worker named from the RPD (`demoweb-<id>`) serving the
 *    XSS-safe cross-browser full-responsive Demo HTML with production security headers.
 * 2. Binds the custom subdomain (`demoweb-<id>.<baseDomain>`) automatically when zoneId is valid.
 */
export async function deployDemoWorkerToCloudflare(params: {
  apiToken?: string;
  accountId?: string;
  zoneId?: string;
  workerName: string;
  baseDomain: string;
  requestCode: string;
  blueprint: CustomDemoBlueprint;
}): Promise<CloudflareWorkerDeployResult> {
  const token = (params.apiToken || '').trim();
  const accountId = (params.accountId || '').trim();
  const zoneId = (params.zoneId || '').trim();
  const workerName = (params.workerName || '').trim().toLowerCase();
  const baseDomain = (params.baseDomain || 'duyvo.win').trim().toLowerCase();

  if (!VALID_WORKER_NAME_RE.test(workerName)) {
    return {
      ok: false,
      message: `Invalid Cloudflare Worker name "${workerName}". Must be lowercase alphanumeric & hyphens.`,
    };
  }
  if (!VALID_DOMAIN_RE.test(baseDomain)) {
    return {
      ok: false,
      message: `Invalid base domain "${baseDomain}".`,
    };
  }
  if (!token) {
    return {
      ok: false,
      message:
        'CLOUDFLARE_API_TOKEN is not configured in Cloudflare/Server Secrets. Set it via wrangler secret put CLOUDFLARE_API_TOKEN.',
    };
  }
  if (!VALID_CF_HEX_ID_RE.test(accountId)) {
    return {
      ok: false,
      message:
        'Cloudflare Account ID must be a real 32-character hex ID (configure in Backend > Security & Edge or CLOUDFLARE_ACCOUNT_ID).',
    };
  }

  const standaloneHtml = renderStandaloneResponsiveDemoHtml({
    blueprint: params.blueprint,
    demoId: workerName,
    requestCode: params.requestCode,
    baseDomain,
  });

  // Self-contained ES Module Worker script safely encoding the static HTML string via JSON.stringify
  const workerModuleCode = `const DEMO_HTML = ${JSON.stringify(standaloneHtml)};
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/robots.txt') {
      return new Response('User-agent: *\\nDisallow: /\\n', {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
    return new Response(DEMO_HTML, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'public, max-age=300'
      }
    });
  }
};
`;

  const cfHeaders = {
    Authorization: `Bearer ${token}`,
  };

  try {
    const form = new FormData();
    form.append(
      'metadata',
      new Blob(
        [
          JSON.stringify({
            main_module: 'index.js',
            compatibility_date: '2026-03-01',
          }),
        ],
        { type: 'application/json' }
      )
    );
    form.append(
      'index.js',
      new Blob([workerModuleCode], { type: 'application/javascript+module' }),
      'index.js'
    );

    const uploadUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/scripts/${workerName}`;
    const uploadResp = await fetch(uploadUrl, {
      method: 'PUT',
      headers: cfHeaders,
      body: form,
    });

    const uploadJson = (await uploadResp.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
    };

    if (!uploadResp.ok || uploadJson.success === false) {
      const errDetail = uploadJson.errors?.[0]?.message || `HTTP ${uploadResp.status}`;
      return {
        ok: false,
        message: `Cloudflare Worker upload failed: ${errDetail}`,
      };
    }

    const hostname = `${workerName}.${baseDomain}`;
    let customDomainBound = false;
    let domainNote = '';

    if (VALID_CF_HEX_ID_RE.test(zoneId)) {
      const bindResp = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/domains`,
        {
          method: 'PUT',
          headers: {
            ...cfHeaders,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            environment: 'production',
            hostname,
            service: workerName,
            zone_id: zoneId,
          }),
        }
      );

      const bindJson = (await bindResp.json().catch(() => ({}))) as {
        success?: boolean;
        errors?: Array<{ message?: string }>;
      };

      if (bindResp.ok && bindJson.success !== false) {
        customDomainBound = true;
        domainNote = `Subdomain https://${hostname} bound to worker "${workerName}".`;
      } else {
        domainNote = `Worker deployed, but custom subdomain binding returned: ${bindJson.errors?.[0]?.message || `HTTP ${bindResp.status}`}`;
      }
    } else {
      domainNote = `Worker "${workerName}" deployed. Provide a 32-char Zone ID to auto-bind https://${hostname}.`;
    }

    return {
      ok: true,
      deployment: {
        workerName,
        subdomainUrl: `https://${hostname}`,
        customDomainBound,
        deployedAt: new Date().toISOString(),
        mode: 'live',
        note: domainNote,
      },
      message: domainNote,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Cloudflare Worker deployment error.',
    };
  }
}
