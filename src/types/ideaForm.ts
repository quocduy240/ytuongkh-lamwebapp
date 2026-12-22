export type Language = 'vi' | 'en';
export type PrdLanguage = 'vi' | 'en' | 'bilingual';

export interface LocalizedText {
  vi: string;
  en: string;
}

export type SubmissionStatus = 'new' | 'demo_sent' | 'in_progress' | 'completed';
export type ApprovalStage =
  | 'awaiting_verification'
  | 'pending_approval'
  | 'building'
  | 'demo_live'
  | 'feedback_received'
  | 'proposal_requested'
  | 'rejected';
export type ApprovalMode = 'manual' | 'auto';
export type EmailProviderMode = 'both' | 'resend' | 'gas_webhook';
export type DomainStatus = 'have_domain' | 'need_advice' | 'unsure';
export type ContactChannel = 'zalo' | 'messenger' | 'telegram' | 'whatsapp' | 'phone';
export type FormStep = 1 | 2 | 3;
export type IntakeMode = 'quick' | 'partial' | 'full';

export type DemoStyleId =
  | 'minimal_modern'
  | 'luxury_premium'
  | 'nail_spa_beauty'
  | 'tech_dark'
  | 'friendly_creative'
  | 'corporate_pro';

export type FrontendPlaybookKey =
  | 'frontend_step1'
  | 'frontend_step2'
  | 'frontend_step3'
  | 'frontend_thankyou';

export type BackendTabId =
  | 'submissions'
  | 'project_crm'
  | 'refinement_hub'
  | 'architect_studio'
  | 'demo_sandbox'
  | 'core_hub'
  | 'crm_devops'
  | 'contracts_invoices'
  | 'packages_promo'
  | 'starter_kit'
  | 'referrals_care'
  | 'config'
  | 'catalog'
  | 'playbook'
  | 'ai_agents'
  | 'security_edge'
  | 'seo_studio'
  | 'attribution_geo'
  | 'portfolio_projects';

export type WebhookDeliveryMode = 'direct_gas' | 'edge_proxy';
export type AiTier = 'eco' | 'standard' | 'deep';
export type AiTaskPriority = 'low' | 'normal' | 'high';
export type AiAgentId =
  | 'triage_spam'
  | 'brief_analyzer'
  | 'executive_digest'
  | 'architecture_advisor';

export interface ReferenceLink {
  id: string;
  url: string;
  note: string;
}

export interface CompressedImageResult {
  name: string;
  mimeType: string;
  base64: string;
  fileUrl?: string;
  sizeKB: number;
  width?: number;
  height?: number;
  aspectRatio?: string;
  extractedColors?: string[];
}

export interface UploadedAsset {
  id: string;
  name: string;
  size: number;
  sizeKB: number;
  type: string;
  dataUrl: string;
  fileUrl?: string;
  isOversized: boolean;
  compressed?: boolean;
  width?: number;
  height?: number;
  aspectRatio?: string;
  extractedColors?: string[];
}

export interface UploadedAssetMeta {
  name: string;
  size: number;
  sizeKB?: number;
  type: string;
  fileUrl?: string;
  isOversized: boolean;
  compressed?: boolean;
  width?: number;
  height?: number;
  aspectRatio?: string;
  extractedColors?: string[];
}

export interface ImageCompressionConfig {
  enabled: boolean;
  maxFiles: number;
  maxDimensionPx: number;
  jpegQuality: number;
  aiVisionOptimize?: boolean;
}

export interface PublicSecurityConfig {
  enableHoneypot: boolean;
  enableTimeTrap: boolean;
  minFormSeconds: number;
  enableTurnstile: boolean;
  turnstileSiteKey: string;
  enablePiiEncryption: boolean;
  enableAntiScraper: boolean;
  enableEmailVerification: boolean;
  submissionCooldownHours: number;
}

export type AnalyticsProviderMode = 'privacy_first' | 'ga4' | 'plausible' | 'hybrid';

export interface PublicAnalyticsConfig {
  enabled: boolean;
  respectDnt: boolean;
  provider: AnalyticsProviderMode;
  ga4MeasurementId: string;
  plausibleDomain: string;
}

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type SeasonalThemeMode =
  | 'interval_cycle'
  | 'time_schedule'
  | 'calendar_schedule'
  | 'fixed';

export interface SeasonTimeWindow {
  season: SeasonId;
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
}

export interface SeasonalThemeConfig {
  enabled: boolean;
  mode: SeasonalThemeMode;
  /** Auto-rotation interval in minutes (default: 1 minute) */
  intervalMinutes: number;
  /** Seasons included in rotation order */
  enabledSeasons: SeasonId[];
  /** Fixed season when mode === 'fixed' */
  fixedSeason: SeasonId;
  /** Time-of-day windows when mode === 'time_schedule' */
  timeWindows: SeasonTimeWindow[];
  /** IANA timezone for schedule evaluation (default: Asia/Ho_Chi_Minh) */
  timezone: string;
  /** Allow visitors to manually switch season via compact control */
  allowManualSwitch: boolean;
  /** Subtle ambient seasonal atmosphere particles */
  enableAmbientParticles: boolean;
  /** Sync clock and schedule through Cloudflare Edge Workers + KV */
  syncWithCloudflareEdge: boolean;
  /** Epoch ms anchor for deterministic synchronized cycle across devices */
  cycleAnchorMs: number;
}

export type AnalyticsEventType =
  | 'page_view'
  | 'demo_modal_open'
  | 'demo_style_view'
  | 'demo_style_apply'
  | 'demo_viewport_switch'
  | 'demo_link_copy'
  | 'demo_open_standalone'
  | 'form_view'
  | 'form_start'
  | 'form_step_complete'
  | 'form_validation_error'
  | 'form_submit_attempt'
  | 'form_submit_success'
  | 'form_submit_error'
  | 'contact_zalo_click'
  | 'hero_cta_click'
  | 'demo_interaction'
  | 'sketch_view'
  | 'sketch_theme_change'
  | 'sketch_share'
  | 'instant_sandbox_created'
  | 'instant_sandbox_convert_click'
  | 'xray_audit_completed'
  | 'xray_to_sandbox_click';

export type AnalyticsViewport = '' | 'desktop' | 'tablet' | 'mobile';
export type AnalyticsSource = 'modal' | 'standalone' | 'portal' | 'app';

export interface AnalyticsEventMeta {
  step?: 1 | 2 | 3;
  field?: string;
  reason?: string;
}

export interface AnalyticsEventRecord {
  id: string;
  eventType: AnalyticsEventType;
  pagePath: string;
  styleId: '' | DemoStyleId;
  viewport: AnalyticsViewport;
  language: Language;
  source: AnalyticsSource;
  sessionHash: string;
  createdAt: string;
  meta?: AnalyticsEventMeta;
  origin?: 'firestore' | 'local' | 'mock';
}

export interface DemoFactoryConfig {
  approvalMode: ApprovalMode;
  requireEmailVerification: boolean;
  autoBuildMinScore: number;
  maxFreeDemosPerContact: number;
  demoTtlDays: number;
  emailProvider: EmailProviderMode;
  superAdminEmail: string;
  senderEmail: string;
  wildcardBaseDomain: string;
  githubEnabled: boolean;
  githubOwner: string;
  githubRepo: string;
  githubBaseBranch: string;
  autoSilentAnalysisOnLoad?: boolean;
  aiStudioWorkspaceEmail?: string;
  cloudflareAutoDeployEnabled?: boolean;
}

export interface AdminSecurityEdgeConfig {
  enablePiiEncryption: boolean;
  enableAntiScraper: boolean;
  enableEdgeRateLimit: boolean;
  rateLimitMaxRequestsPerMinute: number;
  enableTurnstileVerification: boolean;
  allowedWebhookHosts: string[];
  // Mock / Sandbox Runtime Controls
  enableMockDataFallback: boolean;
  simulateAiInMockMode: boolean;
  simulateWebhookInMockMode: boolean;
  // Non-secret Cloudflare Workers & Infrastructure Config Parameters
  productionDomain: string;
  cloudflareWorkerName: string;
  cloudflareAccountId: string;
  cloudflareZoneId: string;
  firebaseProjectIdRef: string;
  // Secret Binding Names (env var keys for Wrangler CLI — never plaintext secret values)
  geminiSecretVarName: string;
  encryptionSecretVarName: string;
  turnstileSecretVarName: string;
  cronSecretVarName: string;
}

export interface AiAgentModuleConfig {
  id: AiAgentId;
  enabled: boolean;
  tier: AiTier;
  priority: AiTaskPriority;
  backgroundEligible: boolean;
  name: LocalizedText;
  description: LocalizedText;
}

export interface AiTokenBudgetConfig {
  enabled: boolean;
  dailyTokenLimit: number;
  monthlyTokenLimit: number;
  autoDowngradeThresholdPct: number;
  pauseLowPriorityOnCap: boolean;
  enableHashCache: boolean;
  cacheTtlHours: number;
  ecoModel: string;
  standardModel: string;
  deepModel: string;
}

export interface AiCronScheduleConfig {
  enabled: boolean;
  cronExpression: string;
  timezone: string;
  runDigestOnCron: boolean;
  runBackgroundTriageOnCron: boolean;
  maxItemsPerCycle: number;
}

export interface AiOrchestrationConfig {
  masterEnabled: boolean;
  budget: AiTokenBudgetConfig;
  cron: AiCronScheduleConfig;
  agents: AiAgentModuleConfig[];
}

export interface AiRunRecord {
  id: string;
  agentId: AiAgentId;
  targetRequestCode: string;
  priority: AiTaskPriority;
  requestedTier: AiTier;
  effectiveTier: AiTier;
  modelUsed: string;
  downgraded: boolean;
  cacheHit: boolean;
  inputHash: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  summary: string;
  outputMarkdown: string;
  status: 'completed' | 'skipped_budget' | 'error';
  createdAt: string;
}

export interface IdeaFormData {
  // Step 1: Core Info & Goals
  fullName: string;
  contactChannel: ContactChannel;
  phoneZalo: string;
  email: string;
  brandName: string;
  websiteType: string;
  templateReferenceUrl: string;
  industry: string;
  primaryGoal: string;
  primaryGoalDetail: string;
  businessSummary: string;
  timeline: string;

  // Step 2: Extended Details
  features: string[];
  aiAutomationTasks: string[];
  otherFeature: string;
  visualStyle: string;
  brandColors: string[];
  referenceLinks: ReferenceLink[];
  uploadedAssets: UploadedAsset[];
  domainStatus: DomainStatus;
  existingDomain: string;
  designBudget: string;
  maintenanceBudget: string;

  // Step 3: Freeform Notes & Optional Referral Attribution
  freeformNotes: string;
  referralCode?: string;
  selectedDemoFeatureIds?: string[];
}

export interface EncryptedPiiEnvelope {
  phoneZalo?: string;
  email?: string;
}

export interface ProjectIdentity {
  demoId: string;
  subdomainUrl: string;
  fallbackPreviewUrl: string;
  gitBranchName: string;
  contactHash: string;
}

export interface LeadQualification {
  score: number;
  tier: 'A' | 'B' | 'C';
  spamRisk: 'low' | 'medium' | 'high';
  reasons: string[];
  quotaExceeded?: boolean;
  evaluatedAt: string;
}

export interface ResourceAllocationPlan {
  complexityTier: 'starter' | 'growth' | 'enterprise';
  estimatedBuildHours: number;
  recommendedTimeline: string;
  recommendedStack: string[];
  recommendedAiModelTier: 'eco' | 'standard' | 'deep';
  infraBundle: string;
  teamRoles: string[];
}

export interface DomainAdvancedFeature {
  id: string;
  title: string;
  category: string;
  businessImpact: string;
  implementationHint: string;
  priority: 'essential' | 'recommended' | 'stretch';
  selected: boolean;
}

export interface AdminFeedbackRevision {
  version: number;
  adminNote: string;
  appliedAt: string;
  summary: string;
}

export interface CloudflareWorkerDeploymentInfo {
  workerName: string;
  subdomainUrl: string;
  workersDevUrl?: string;
  customDomainBound: boolean;
  deployedAt: string;
  mode: 'live' | 'simulated';
  note?: string;
}

export interface StudioMasterPack {
  superAdminRationaleMd: string;
  aiStudioMasterSpecMd: string;
  generatedAt: string;
  modelUsed?: string;
  revisionCount?: number;
  resourceAllocationPlan?: ResourceAllocationPlan;
  domainAdvancedFeatures?: DomainAdvancedFeature[];
  adminFeedbackHistory?: AdminFeedbackRevision[];
  lastAdminFeedback?: string;
  cloudflareDeployment?: CloudflareWorkerDeploymentInfo;
}

export interface SubmissionWorkflowMeta {
  approvalStage: ApprovalStage;
  emailVerified: boolean;
  emailVerifiedAt?: string;
  projectIdentity?: ProjectIdentity;
  leadQualification?: LeadQualification;
  gitBranchUrl?: string;
  gitPushedAt?: string;
  lastEmailSentAt?: string;
  demoId?: string;
  demoExpiresAt?: string;
}

export interface CustomDemoServiceItem {
  id: string;
  title: string;
  subtitle: string;
  priceHint: string;
  highlights: string[];
}

export interface CustomDemoRationaleItem {
  title: string;
  clientNeed: string;
  designDecision: string;
}

export interface CustomDemoRoadmapStep {
  phase: string;
  duration: string;
  deliverables: string;
}

export interface CustomDemoBlueprint {
  brandName: string;
  tagline: string;
  industry: string;
  visualStyle: DemoStyleId;
  language: Language;
  primaryColor: string;
  accentColor: string;
  surfaceTone: 'light' | 'warm' | 'dark';
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    trustMetrics: { value: string; label: string }[];
  };
  services: CustomDemoServiceItem[];
  interactiveWidget: {
    type: 'booking' | 'quote' | 'order';
    title: string;
    subtitle: string;
    primaryOptionLabel: string;
    options: string[];
    submitLabel: string;
    confirmationNote: string;
  };
  designRationale: CustomDemoRationaleItem[];
  roadmap: CustomDemoRoadmapStep[];
  pricingReference: {
    estimatedRange: string;
    maintenanceHint: string;
    ownershipGuarantees: string[];
  };
  faqs: { question: string; answer: string }[];
}

export interface DemoSiteRecord {
  id: string;
  demoId: string;
  submissionId: string;
  requestCode: string;
  brandName: string;
  clientEmail?: string;
  subdomainUrl: string;
  fallbackPreviewUrl: string;
  gitBranchName: string;
  gitBranchUrl?: string;
  status: 'active' | 'expired' | 'revoked';
  createdAt: string;
  expiresAt: string;
  blueprint: CustomDemoBlueprint;
  source: 'firestore' | 'mock';
}

export type DemoFeedbackActionType = 'request_proposal' | 'request_revision' | 'request_extend';

export interface DemoFeedbackRecord {
  id: string;
  demoId: string;
  requestCode: string;
  brandName: string;
  actionType: DemoFeedbackActionType;
  contactChannel: string;
  preferredTime: string;
  selectedPackage: string;
  message: string;
  createdAt: string;
  source: 'firestore' | 'mock';
}

export type SubmittedIntentTier =
  | 'P1_URGENT'
  | 'P2_GENUINE'
  | 'P3_EXPLORING'
  | 'P4_NOISE_TEST';

export interface SubmittedRecord {
  id: string;
  requestCode: string;
  submittedLanguage: Language;
  status: SubmissionStatus;
  submittedAt: string;
  updatedAt?: string;
  formData: IdeaFormData;
  uploadedAssetsMeta: UploadedAssetMeta[];
  adminNotes: string;
  deliveredDemoUrl: string;
  markdownPrd: string;
  webhookStatus: 'not_configured' | 'sent' | 'failed';
  source: 'firestore' | 'local' | 'mock';
  piiEncrypted?: boolean;
  encryptedPii?: EncryptedPiiEnvelope;
  aiTriageSummary?: string;
  portalAccessToken?: string;
  intakeMode?: IntakeMode;
  lastStep?: FormStep;
  intentScore?: number;
  intentTier?: SubmittedIntentTier;
  intentSummary?: string;
  autoDemoUrl?: string;
  dealRoomUrl?: string;
  workflowMeta?: SubmissionWorkflowMeta;
  studioPack?: StudioMasterPack;
}

export interface ValidationErrors {
  fullName?: string;
  phoneZalo?: string;
  email?: string;
  brandName?: string;
  websiteType?: string;
  templateReferenceUrl?: string;
  industry?: string;
  primaryGoalDetail?: string;
  existingDomain?: string;
  referenceLinks?: Record<string, string>;
}

export interface CatalogOptionItem {
  id: string;
  label: LocalizedText;
  desc?: LocalizedText;
  enabled: boolean;
  tooltipKey?: string;
  swatches?: string[];
  demoStyleId?: DemoStyleId;
  customDemoUrl?: string;
}

export interface PresetColorItem {
  hex: string;
  name: LocalizedText;
}

export interface CustomConfigEntry {
  id: string;
  key: string;
  value: string;
  description: string;
}

export type SeoChangeFreq = 'daily' | 'weekly' | 'monthly';

export interface SeoRouteRule {
  id: string;
  pathPattern: string;
  labelVi: string;
  labelEn: string;
  title: LocalizedText;
  description: LocalizedText;
  keywords: LocalizedText;
  ogImageUrl?: string;
  indexable: boolean;
  changefreq: SeoChangeFreq;
  priority: number;
  includeInSitemap: boolean;
}

export interface SeoFaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
  enabled: boolean;
}

export interface PublicSeoConfig {
  enabled: boolean;
  siteName: string;
  canonicalOrigin: string;
  defaultTitle: LocalizedText;
  defaultDescription: LocalizedText;
  defaultKeywords: LocalizedText;
  ogImageUrl: string;
  ogImageAlt: LocalizedText;
  twitterHandle: string;
  twitterCard: 'summary_large_image' | 'summary';
  allowIndexing: boolean;
  enableHreflang: boolean;
  enableJsonLd: boolean;
  enableEdgeHtmlRewriter: boolean;
  enableDynamicSitemap: boolean;
  includeDemoTemplatesInSitemap: boolean;
  includeCoreCmsInSitemap: boolean;
  blockAiScrapersInRobots: boolean;
  customRobotsDisallow: string[];
  googleSiteVerification: string;
  bingSiteVerification: string;
  organizationName: string;
  organizationLogoUrl: string;
  organizationPhone: string;
  organizationEmail: string;
  serviceArea: string;
  priceRange: string;
  sameAsUrls: string[];
  routeRules: SeoRouteRule[];
  faqItems: SeoFaqItem[];
  updatedAt?: string;
}

export interface PortfolioFeatureHighlight {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  areaTag: string;
  highlightMetric?: string;
}

export interface CompletedWebProject {
  id: string;
  url: string;
  domain: string;
  title: LocalizedText;
  tagline: LocalizedText;
  summary: LocalizedText;
  category: LocalizedText;
  suggestedWebsiteType: string;
  thumbnailUrl: string;
  faviconUrl?: string;
  themeColor: string;
  techBadges: string[];
  features: PortfolioFeatureHighlight[];
  embedAllowed: boolean;
  status: 'published' | 'hidden';
  displayOrder: number;
  scrapedAt?: string;
  extractorVersion?: string;
  /** Optional Demo-to-Production & Client linkage metadata (Expand-only, backward compatible) */
  isDemoProject?: boolean;
  productionUrl?: string;
  clientRequestCode?: string;
  clientName?: string;
}

export interface FrontendHeroSlideConfig {
  id: string;
  tabVi: string;
  tabEn: string;
  kickerVi: string;
  kickerEn: string;
  headlineBeforeVi: string;
  headlineAccentVi: string;
  headlineAfterVi: string;
  headlineBeforeEn: string;
  headlineAccentEn: string;
  headlineAfterEn: string;
  subheadVi: string;
  subheadEn: string;
  ctaVi: string;
  ctaEn: string;
  captionVi: string;
  captionEn: string;
  quoteVi: string;
  quoteEn: string;
  image: string;
  altVi: string;
  altEn: string;
  solutionNeed?: 'upgrade_existing' | 'new_custom_webapp' | 'ai_coding_workspace';
  enabled: boolean;
}

export interface FrontendIcebergLayerConfig {
  id: string;
  zone: 'above' | 'below';
  weight: string;
  iconKey: 'layers' | 'workflow' | 'cpu' | 'shield' | 'database' | 'sparkles' | 'piggybank';
  titleVi: string;
  titleEn: string;
  shortVi: string;
  shortEn: string;
  summaryVi: string;
  summaryEn: string;
  impactVi: string;
  impactEn: string;
  bulletsVi: string[];
  bulletsEn: string[];
}

export interface FrontendMetricItemConfig {
  id: string;
  value: string;
  labelVi: string;
  labelEn: string;
  detailVi: string;
  detailEn: string;
}

export interface FrontendFaqItemConfig {
  id: string;
  qVi: string;
  qEn: string;
  aVi: string;
  aEn: string;
}

export interface FrontendCustomBlockConfig {
  id: string;
  placement: 'after_hero' | 'after_projects' | 'before_footer';
  tone: 'light' | 'navy' | 'accent';
  badgeVi: string;
  badgeEn: string;
  titleVi: string;
  titleEn: string;
  bodyVi: string;
  bodyEn: string;
  ctaLabelVi?: string;
  ctaLabelEn?: string;
  ctaHref?: string;
  imageUrl?: string;
  enabled: boolean;
}

export interface FrontendFooterLinkConfig {
  id: string;
  labelVi: string;
  labelEn: string;
  href: string;
}

export interface FrontendTrustStripConfig {
  projectCountOverride?: number | null;
  projectLabelVi?: string;
  projectLabelEn?: string;
  demoEtaVi?: string;
  demoEtaEn?: string;
  noDepositVi?: string;
  noDepositEn?: string;
  ownershipVi?: string;
  ownershipEn?: string;
  clientNames?: string[];
}

export interface FrontendPricingTierConfig {
  id: string;
  websiteType: string;
  nameVi: string;
  nameEn: string;
  priceLabelVi: string;
  priceLabelEn: string;
  timelineVi: string;
  timelineEn: string;
  featuresVi: string[];
  featuresEn: string[];
  highlighted?: boolean;
  enabled: boolean;
}

export interface FrontendTestimonialItemConfig {
  id: string;
  clientName: string;
  roleOrCompanyVi: string;
  roleOrCompanyEn: string;
  quoteVi: string;
  quoteEn: string;
  avatarUrl?: string;
  projectUrl?: string;
  projectLabel?: string;
  zaloScreenshotUrl?: string;
  enabled: boolean;
}

export interface FrontendSectionVisibility {
  showHero: boolean;
  showTrustStrip?: boolean;
  showCompletedProjects: boolean;
  showIceberg: boolean;
  showIdeaForm: boolean;
  showPricing?: boolean;
  showTestimonials?: boolean;
  showMetricsStrip: boolean;
  showDemoGallery: boolean;
  showExpertiseShowcase: boolean;
  showFaq: boolean;
  showPublicCaseStudies: boolean;
  showCustomBlocks: boolean;
}

export interface FrontendCmsConfig {
  sectionVisibility: FrontendSectionVisibility;
  heroSlides: FrontendHeroSlideConfig[];
  trustStrip?: FrontendTrustStripConfig;
  pricingTiers?: FrontendPricingTierConfig[];
  testimonials?: FrontendTestimonialItemConfig[];
  icebergHeader: {
    kickerVi: string;
    kickerEn: string;
    headingVi: string;
    headingEn: string;
    subtitleVi: string;
    subtitleEn: string;
    trustTitleVi: string;
    trustTitleEn: string;
    trustBodyVi: string;
    trustBodyEn: string;
  };
  icebergLayers: FrontendIcebergLayerConfig[];
  metrics: FrontendMetricItemConfig[];
  faqs: FrontendFaqItemConfig[];
  customBlocks: FrontendCustomBlockConfig[];
  footer: {
    taglineVi: string;
    taglineEn: string;
    copyrightNoteVi: string;
    copyrightNoteEn: string;
    links: FrontendFooterLinkConfig[];
  };
}

export interface PublicSiteSettings {
  schemaVersion: number;
  contactZalo: string;
  contactEmail: string;
  defaultLanguage: Language;
  enableImageUpload: boolean;
  enableBudgetSection: boolean;
  enableAiChatbotOption: boolean;
  enableDemoShowcase: boolean;
  maxImageSizeMB: number;
  maxReferenceLinks: number;
  compression: ImageCompressionConfig;
  security: PublicSecurityConfig;
  analytics?: PublicAnalyticsConfig;
  seasonalTheme?: SeasonalThemeConfig;
  seo?: PublicSeoConfig;
  completedProjects?: CompletedWebProject[];
  frontendCms?: FrontendCmsConfig;
  customFlags: CustomConfigEntry[];
}

export interface CatalogConfig {
  schemaVersion: number;
  websiteTypes: CatalogOptionItem[];
  primaryGoals: CatalogOptionItem[];
  timelines: CatalogOptionItem[];
  features: CatalogOptionItem[];
  visualStyles: CatalogOptionItem[];
  presetColors: PresetColorItem[];
  domainOptions: CatalogOptionItem[];
  designBudgets: CatalogOptionItem[];
  maintenanceBudgets: CatalogOptionItem[];
  industrySuggestions: LocalizedText[];
}

export interface PlaybookEntry {
  id: string;
  title: LocalizedText;
  quickSummary: LocalizedText;
  example: LocalizedText;
  tip: LocalizedText;
  demoStyleId?: DemoStyleId;
}

export interface PlaybookPageGuide {
  pageTitle: LocalizedText;
  intro: LocalizedText;
  entries: PlaybookEntry[];
}

export interface TooltipGuideItem {
  title: LocalizedText;
  explanation: LocalizedText;
  example: LocalizedText;
}

export interface PublicPlaybookConfig {
  schemaVersion: number;
  pages: Record<FrontendPlaybookKey, PlaybookPageGuide>;
  tooltips: Record<string, TooltipGuideItem>;
}

export interface AdminIntegrationsSettings {
  schemaVersion: number;
  webhookUrl: string;
  webhookDeliveryMode: WebhookDeliveryMode;
  enableAutoWebhook: boolean;
  defaultPrdLanguage: PrdLanguage;
  securityEdge: AdminSecurityEdgeConfig;
  demoFactory: DemoFactoryConfig;
  aiOrchestration: AiOrchestrationConfig;
  customConfigs: CustomConfigEntry[];
  backendPlaybook: Record<BackendTabId, PlaybookPageGuide>;
}

export interface EdgeRuntimeStatus {
  online: boolean;
  runtime: 'cloudflare-worker' | 'node-express' | 'offline';
  encryptionKeyConfigured: boolean;
  geminiKeyConfigured: boolean;
  turnstileSecretConfigured: boolean;
  webhookSecretConfigured?: boolean;
  resendKeyConfigured?: boolean;
  githubTokenConfigured?: boolean;
  cloudflareTokenConfigured?: boolean;
  cloudflareAccountConfigured?: boolean;
  cloudflareZoneConfigured?: boolean;
  antiScraperActive: boolean;
}

export const APP_DOMAIN = 'ytuongkh.duyvo.win';

export const INITIAL_FORM_DATA: IdeaFormData = {
  fullName: '',
  contactChannel: 'zalo',
  phoneZalo: '',
  email: '',
  brandName: '',
  websiteType: '',
  templateReferenceUrl: '',
  industry: '',
  primaryGoal: 'grow_leads',
  primaryGoalDetail: '',
  businessSummary: '',
  timeline: 'standard_3_4w',

  features: [],
  aiAutomationTasks: [],
  otherFeature: '',
  visualStyle: '',
  brandColors: [],
  referenceLinks: [{ id: 'ref-1', url: '', note: '' }],
  uploadedAssets: [],
  domainStatus: 'need_advice',
  existingDomain: '',
  designBudget: 'budget_unsure',
  maintenanceBudget: 'maint_unsure',

  freeformNotes: '',
  referralCode: '',
};
