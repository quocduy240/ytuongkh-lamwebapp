/**
 * Phase 0 Payload-First Security Test Suite Blueprint for ytuongkh.duyvo.win
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected by firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: 'public' | 'non_admin_user' | 'spoofed_unverified_admin' | 'verified_admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'PII Blanket Read by public visitor',
    actor: 'public',
    operation: 'get',
    path: 'submissions/sub_001',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'PII List Scraping by non-admin authenticated user',
    actor: 'non_admin_user',
    operation: 'list',
    path: 'submissions',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Admin Email Spoofing without email_verified == true',
    actor: 'spoofed_unverified_admin',
    operation: 'get',
    path: 'admin_settings/integrations',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Submission create',
    actor: 'public',
    operation: 'create',
    path: 'submissions/sub_shadow',
    payload: { isVerified: true, status: 'new' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'State Shortcutting on Submission create (status != new)',
    actor: 'public',
    operation: 'create',
    path: 'submissions/sub_shortcut',
    payload: { status: 'completed', adminNotes: 'bypass' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Temporal Forgery (client timestamp != request.time)',
    actor: 'public',
    operation: 'create',
    path: 'submissions/sub_time',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Document ID Poisoning (invalid characters / > 128 chars)',
    actor: 'public',
    operation: 'create',
    path: `submissions/${'a'.repeat(140)}`,
    payload: { status: 'new' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Resource Exhaustion (freeformNotes > 4000 chars)',
    actor: 'public',
    operation: 'create',
    path: 'submissions/sub_dos',
    payload: { freeformNotes: 'x'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Array Element Type Poisoning (brandColors contains number)',
    actor: 'public',
    operation: 'create',
    path: 'submissions/sub_arr',
    payload: { brandColors: [999999] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Public Config Tampering by non-admin user',
    actor: 'non_admin_user',
    operation: 'update',
    path: 'public_config/site_settings',
    payload: { schemaVersion: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Webhook Secret Exfiltration by public visitor',
    actor: 'public',
    operation: 'get',
    path: 'admin_settings/integrations',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable Field Modification (changing createdAt/requestCode on update)',
    actor: 'verified_admin',
    operation: 'update',
    path: 'submissions/sub_001',
    payload: { requestCode: 'YTK-FORGED' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Analytics Event PII / Shadow Field Injection on create',
    actor: 'public',
    operation: 'create',
    path: 'analytics_events/evt_shadow',
    payload: {
      eventType: 'demo_style_view',
      pagePath: '/',
      styleId: 'minimal_modern',
      viewport: 'desktop',
      language: 'vi',
      source: 'modal',
      sessionHash: 'anon_1234',
      email: 'leak@example.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Analytics Event Scraping or Tampering by public visitor',
    actor: 'public',
    operation: 'list',
    path: 'analytics_events',
    expected: 'PERMISSION_DENIED',
  },
];
