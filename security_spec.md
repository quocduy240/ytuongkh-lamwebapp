# Security Specification — ytuongkh.duyvo.win

## 1. Data Invariants
1. **Default-Deny Baseline:** Every unknown or unlisted collection/document path is denied by `match /{document=**} { allow read, write: if false; }`.
2. **Verified Admin Identity:** Admin privileges belong strictly to the bootstrapped owner (`duyvothucduong@gmail.com`) with `request.auth.token.email_verified == true` OR an explicitly provisioned document in `/admins/{uid}` (never client-controlled claims).
3. **PII Isolation on Submissions:** `/submissions/{submissionId}` contains client PII (`fullName`, `phoneZalo`, `email`). Public visitors may ONLY `create` a new submission with initial `status == 'new'`, empty `adminNotes == ''`, empty `deliveredDemoUrl == ''`, and exact server timestamps (`createdAt == request.time && updatedAt == request.time`). Reading, listing, updating, or deleting `/submissions` is strictly restricted to verified Admin.
4. **Sensitive Backend Config Isolation:** `/admin_settings/{settingId}` (containing `webhookUrl` and internal backend operational settings) is strictly Admin-only for all operations (`get`, `list`, `create`, `update`, `delete`).
5. **Public Config Integrity:** `/public_config/{configId}` (non-PII bilingual UI catalog, public feature flags, demo showcase links, and frontend contextual playbooks) is publicly readable (`get` on allowed IDs `site_settings`, `catalog`, `playbook`) and strictly Admin-only for writes.
6. **Strict Schema & Anti-Poisoning:** Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string has explicit `.size()` bounds, every array has explicit `.size()` bounds + first-element type check when non-empty, and all keys are strictly gated with `hasAll` and `hasOnly`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **PII Blanket Read:** Unauthenticated or non-admin user calls `getDoc('/submissions/sub-1')` -> DENIED.
2. **PII Query Scraping:** Non-admin authenticated user calls `getDocs('/submissions')` -> DENIED.
3. **Admin Email Spoofing:** Authenticated user with `email: 'duyvothucduong@gmail.com'` and `email_verified: false` tries to read `/submissions` or `/admin_settings/integrations` -> DENIED.
4. **Shadow Field Injection on Create:** Public visitor creates `/submissions/sub-1` with extra ghost field `isVerified: true` -> DENIED by `hasOnly`.
5. **State Shortcutting on Create:** Public visitor creates `/submissions/sub-1` with `status: 'completed'` or non-empty `adminNotes: 'hacked'` -> DENIED.
6. **Temporal Forgery:** Public visitor creates `/submissions/sub-1` with backdated client `createdAt` (`!= request.time`) -> DENIED.
7. **ID Poisoning:** Public visitor creates `/submissions/../../../etc/passwd` or a 200-char ID -> DENIED by `isValidId`.
8. **Resource Exhaustion / Value Poisoning:** Public visitor submits `freeformNotes` of 100KB or `features` array with 50 items -> DENIED by `.size()` limits.
9. **Array Element Type Poisoning:** Public visitor submits `brandColors: [12345]` (number instead of string) -> DENIED by first-element type check.
10. **Public Config Tampering:** Non-admin authenticated user attempts to overwrite `/public_config/site_settings` -> DENIED.
11. **Webhook Secret Exfiltration:** Public visitor or non-admin attempts to read `/admin_settings/integrations` -> DENIED.
12. **Immutable Field Modification:** Admin attempts to mutate `createdAt` or `requestCode` on `/submissions/sub-1` during an update -> DENIED by immutability & `affectedKeys().hasOnly(...)` checks.
13. **Analytics PII / Shadow Injection:** Public visitor creates `/analytics_events/evt_1` with arbitrary PII field (`email` or `ip`) or invalid `styleId` -> DENIED by `isValidAnalyticsEvent` (`hasOnly` + strict enums).
14. **Analytics Enumeration / Tampering:** Public visitor or non-admin calls `list` or `update` on `/analytics_events` -> DENIED (Admin-only read/list/delete; updates always `false`).
