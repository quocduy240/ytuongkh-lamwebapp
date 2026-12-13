import type { Unsubscribe } from 'firebase/firestore';
import {
  AGENCY_SCHEMA_VERSION,
  mergeAgencyCommerceConfig,
} from '../data/agencyDefaults';
import { getFirebase, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  deleteCfRecord,
  fetchCfPublicClientPortal,
  patchCfPublicClientPortal,
  saveCfConfig,
  upsertCfRecord,
} from './cloudflareDataService';
import {
  AgencyClientRecord,
  AgencyCommerceConfig,
  AgencyContractRecord,
  AgencyInvoiceRecord,
  AgencyReferralRecord,
  ClientPortalSnapshot,
} from '../types/agency';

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

export function subscribeAgencyCommerceConfig(
  onConfig: (config: AgencyCommerceConfig) => void
): Unsubscribe {
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      unsub = fs.onSnapshot(
        fs.doc(db, 'agency_config', 'commerce'),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data() as { payload?: Partial<AgencyCommerceConfig> };
            onConfig(mergeAgencyCommerceConfig(d.payload));
          } else {
            onConfig(mergeAgencyCommerceConfig(null));
          }
        },
        (error) => {
          console.warn('Fallback to default agency_config/commerce:', error.message);
          onConfig(mergeAgencyCommerceConfig(null));
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Agency commerce config subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function saveAgencyCommerceConfigDoc(
  config: AgencyCommerceConfig,
  adminUid: string
): Promise<void> {
  const path = 'agency_config/commerce';
  let cfSaved = false;
  try {
    await saveCfConfig('agency_commerce', config);
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 agency_commerce save fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.setDoc(fs.doc(db, 'agency_config', 'commerce'), {
      schemaVersion: AGENCY_SCHEMA_VERSION,
      payload: config,
      updatedAt: fs.serverTimestamp(),
      updatedBy: clampString(adminUid, 128),
    });
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export function subscribeAgencyClients(
  onClients: (clients: AgencyClientRecord[]) => void
): Unsubscribe {
  const path = 'agency_clients';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      const q = fs.query(
        fs.collection(db, path),
        fs.orderBy('updatedAt', 'desc'),
        fs.limit(200)
      );
      unsub = fs.onSnapshot(
        q,
        (snapshot) => {
          const list: AgencyClientRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            const payload = (d.payload || {}) as Partial<AgencyClientRecord>;
            return {
              ...(payload as AgencyClientRecord),
              id: docSnap.id,
              clientCode: String(d.clientCode || payload.clientCode || docSnap.id),
              fullName: String(d.fullName || payload.fullName || ''),
              brandName: String(d.brandName || payload.brandName || ''),
              stage:
                d.stage === 'demo_viewed' || d.stage === 'purchased' || d.stage === 'expansion'
                  ? d.stage
                  : 'lead',
              portalToken: String(d.portalToken || payload.portalToken || ''),
              referralCode: String(d.referralCode || payload.referralCode || ''),
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
              source: 'firestore',
            };
          });
          onClients(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Agency clients subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function saveAgencyClientToFirestore(
  client: AgencyClientRecord,
  adminUid: string
): Promise<void> {
  const safeId = client.id.replace(/[^a-zA-Z0-9_-]/g, '') || `cli_${Date.now()}`;
  const path = `agency_clients/${safeId}`;
  const payloadCopy = { ...client, id: safeId, source: 'firestore' as const };
  let cfSaved = false;
  try {
    await upsertCfRecord('agency_clients', safeId, payloadCopy as unknown as Record<string, unknown>, client.portalToken);
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 agency_clients save fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    const existing = await fs.getDoc(fs.doc(db, 'agency_clients', safeId));
    if (existing.exists()) {
      await fs.updateDoc(fs.doc(db, 'agency_clients', safeId), {
        clientCode: clampString(client.clientCode, 32),
        fullName: clampString(client.fullName, 160),
        brandName: clampString(client.brandName, 160),
        stage: client.stage,
        portalToken: clampString(client.portalToken, 96),
        referralCode: clampString(client.referralCode, 32),
        payload: payloadCopy,
        updatedAt: fs.serverTimestamp(),
        updatedBy: clampString(adminUid, 128),
      });
    } else {
      await fs.setDoc(fs.doc(db, 'agency_clients', safeId), {
        clientCode: clampString(client.clientCode, 32),
        fullName: clampString(client.fullName, 160),
        brandName: clampString(client.brandName, 160),
        stage: client.stage,
        portalToken: clampString(client.portalToken, 96),
        referralCode: clampString(client.referralCode, 32),
        payload: payloadCopy,
        createdAt: fs.serverTimestamp(),
        updatedAt: fs.serverTimestamp(),
        updatedBy: clampString(adminUid, 128),
      });
    }
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function deleteAgencyClientFromFirestore(clientId: string): Promise<void> {
  const path = `agency_clients/${clientId}`;
  let cfDeleted = false;
  try {
    await deleteCfRecord('agency_clients', clientId);
    cfDeleted = true;
  } catch {
    // Fallback
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.deleteDoc(fs.doc(db, 'agency_clients', clientId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export function subscribeAgencyContracts(
  onContracts: (contracts: AgencyContractRecord[]) => void
): Unsubscribe {
  const path = 'agency_contracts';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      const q = fs.query(
        fs.collection(db, path),
        fs.orderBy('updatedAt', 'desc'),
        fs.limit(200)
      );
      unsub = fs.onSnapshot(
        q,
        (snapshot) => {
          const list: AgencyContractRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            const payload = (d.payload || {}) as Partial<AgencyContractRecord>;
            return {
              ...(payload as AgencyContractRecord),
              id: docSnap.id,
              contractNumber: String(d.contractNumber || payload.contractNumber || docSnap.id),
              clientId: String(d.clientId || payload.clientId || ''),
              status:
                d.status === 'sent' ||
                d.status === 'accepted' ||
                d.status === 'completed' ||
                d.status === 'cancelled'
                  ? d.status
                  : 'draft',
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
              source: 'firestore',
            };
          });
          onContracts(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Agency contracts subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function saveAgencyContractToFirestore(
  contract: AgencyContractRecord,
  adminUid: string
): Promise<void> {
  const safeId = contract.id.replace(/[^a-zA-Z0-9_-]/g, '') || `ctr_${Date.now()}`;
  const path = `agency_contracts/${safeId}`;
  const payloadCopy = { ...contract, id: safeId, source: 'firestore' as const };
  let cfSaved = false;
  try {
    await upsertCfRecord('agency_contracts', safeId, payloadCopy);
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 contract write fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    const existing = await fs.getDoc(fs.doc(db, 'agency_contracts', safeId));
    if (existing.exists()) {
      await fs.updateDoc(fs.doc(db, 'agency_contracts', safeId), {
        contractNumber: clampString(contract.contractNumber, 32),
        clientId: clampString(contract.clientId, 128),
        status: contract.status,
        payload: payloadCopy,
        updatedAt: fs.serverTimestamp(),
        updatedBy: clampString(adminUid, 128),
      });
    } else {
      await fs.setDoc(fs.doc(db, 'agency_contracts', safeId), {
        contractNumber: clampString(contract.contractNumber, 32),
        clientId: clampString(contract.clientId, 128),
        status: contract.status,
        payload: payloadCopy,
        createdAt: fs.serverTimestamp(),
        updatedAt: fs.serverTimestamp(),
        updatedBy: clampString(adminUid, 128),
      });
    }
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function deleteAgencyContractFromFirestore(contractId: string): Promise<void> {
  const path = `agency_contracts/${contractId}`;
  let cfDeleted = false;
  try {
    await deleteCfRecord('agency_contracts', contractId);
    cfDeleted = true;
  } catch {
    // Fallback
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.deleteDoc(fs.doc(db, 'agency_contracts', contractId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export function subscribeAgencyInvoices(
  onInvoices: (invoices: AgencyInvoiceRecord[]) => void
): Unsubscribe {
  const path = 'agency_invoices';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      const q = fs.query(
        fs.collection(db, path),
        fs.orderBy('updatedAt', 'desc'),
        fs.limit(250)
      );
      unsub = fs.onSnapshot(
        q,
        (snapshot) => {
          const list: AgencyInvoiceRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            const payload = (d.payload || {}) as Partial<AgencyInvoiceRecord>;
            return {
              ...(payload as AgencyInvoiceRecord),
              id: docSnap.id,
              invoiceNumber: String(d.invoiceNumber || payload.invoiceNumber || docSnap.id),
              clientId: String(d.clientId || payload.clientId || ''),
              contractId: String(d.contractId || payload.contractId || ''),
              status:
                d.status === 'issued' ||
                d.status === 'deposit_paid' ||
                d.status === 'paid' ||
                d.status === 'overdue' ||
                d.status === 'void'
                  ? d.status
                  : 'draft',
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
              source: 'firestore',
            };
          });
          onInvoices(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Agency invoices subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function saveAgencyInvoiceToFirestore(
  invoice: AgencyInvoiceRecord,
  adminUid: string
): Promise<void> {
  const safeId = invoice.id.replace(/[^a-zA-Z0-9_-]/g, '') || `inv_${Date.now()}`;
  const path = `agency_invoices/${safeId}`;
  const payloadCopy = { ...invoice, id: safeId, source: 'firestore' as const };
  let cfSaved = false;
  try {
    await upsertCfRecord('agency_invoices', safeId, payloadCopy);
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 invoice write fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    const existing = await fs.getDoc(fs.doc(db, 'agency_invoices', safeId));
    if (existing.exists()) {
      await fs.updateDoc(fs.doc(db, 'agency_invoices', safeId), {
        invoiceNumber: clampString(invoice.invoiceNumber, 32),
        clientId: clampString(invoice.clientId, 128),
        contractId: clampString(invoice.contractId, 128),
        status: invoice.status,
        payload: payloadCopy,
        updatedAt: fs.serverTimestamp(),
        updatedBy: clampString(adminUid, 128),
      });
    } else {
      await fs.setDoc(fs.doc(db, 'agency_invoices', safeId), {
        invoiceNumber: clampString(invoice.invoiceNumber, 32),
        clientId: clampString(invoice.clientId, 128),
        contractId: clampString(invoice.contractId, 128),
        status: invoice.status,
        payload: payloadCopy,
        createdAt: fs.serverTimestamp(),
        updatedAt: fs.serverTimestamp(),
        updatedBy: clampString(adminUid, 128),
      });
    }
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function deleteAgencyInvoiceFromFirestore(invoiceId: string): Promise<void> {
  const path = `agency_invoices/${invoiceId}`;
  let cfDeleted = false;
  try {
    await deleteCfRecord('agency_invoices', invoiceId);
    cfDeleted = true;
  } catch {
    // Fallback
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.deleteDoc(fs.doc(db, 'agency_invoices', invoiceId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export function subscribeAgencyReferrals(
  onReferrals: (referrals: AgencyReferralRecord[]) => void
): Unsubscribe {
  const path = 'agency_referrals';
  let cancelled = false;
  let unsub: Unsubscribe | null = null;

  void loadFirestoreRuntime()
    .then(({ db, fs }) => {
      if (cancelled) return;
      const q = fs.query(
        fs.collection(db, path),
        fs.orderBy('updatedAt', 'desc'),
        fs.limit(200)
      );
      unsub = fs.onSnapshot(
        q,
        (snapshot) => {
          const list: AgencyReferralRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            const payload = (d.payload || {}) as Partial<AgencyReferralRecord>;
            return {
              ...(payload as AgencyReferralRecord),
              id: docSnap.id,
              referralCode: String(d.referralCode || payload.referralCode || ''),
              referrerClientId: String(d.referrerClientId || payload.referrerClientId || ''),
              status:
                d.status === 'demo_viewed' ||
                d.status === 'converted_paid' ||
                d.status === 'reward_settled'
                  ? d.status
                  : 'lead_submitted',
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
              source: 'firestore',
            };
          });
          onReferrals(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    })
    .catch((err) => {
      if (!cancelled) console.warn('Agency referrals subscription skipped:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function saveAgencyReferralToFirestore(
  referral: AgencyReferralRecord,
  adminUid: string
): Promise<void> {
  const safeId = referral.id.replace(/[^a-zA-Z0-9_-]/g, '') || `ref_${Date.now()}`;
  const path = `agency_referrals/${safeId}`;
  const payloadCopy = { ...referral, id: safeId, source: 'firestore' as const };
  let cfSaved = false;
  try {
    await upsertCfRecord('agency_referrals', safeId, payloadCopy);
    cfSaved = true;
  } catch (err) {
    console.warn('Cloudflare D1 referral write fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    const existing = await fs.getDoc(fs.doc(db, 'agency_referrals', safeId));
    if (existing.exists()) {
      await fs.updateDoc(fs.doc(db, 'agency_referrals', safeId), {
        referralCode: clampString(referral.referralCode, 32),
        referrerClientId: clampString(referral.referrerClientId, 128),
        status: referral.status,
        payload: payloadCopy,
        updatedAt: fs.serverTimestamp(),
        updatedBy: clampString(adminUid, 128),
      });
    } else {
      await fs.setDoc(fs.doc(db, 'agency_referrals', safeId), {
        referralCode: clampString(referral.referralCode, 32),
        referrerClientId: clampString(referral.referrerClientId, 128),
        status: referral.status,
        payload: payloadCopy,
        createdAt: fs.serverTimestamp(),
        updatedAt: fs.serverTimestamp(),
        updatedBy: clampString(adminUid, 128),
      });
    }
  } catch (error) {
    if (!cfSaved) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function deleteAgencyReferralFromFirestore(referralId: string): Promise<void> {
  const path = `agency_referrals/${referralId}`;
  let cfDeleted = false;
  try {
    await deleteCfRecord('agency_referrals', referralId);
    cfDeleted = true;
  } catch {
    // Fallback
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.deleteDoc(fs.doc(db, 'agency_referrals', referralId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

// =========================================================================
// SPLIT-COLLECTION CLIENT PORTAL (/client_portals/{portalToken})
// =========================================================================

export async function syncClientPortalSnapshotToFirestore(
  snapshot: ClientPortalSnapshot,
  adminUid: string
): Promise<void> {
  const safeToken = snapshot.portalToken.replace(/[^a-zA-Z0-9_-]/g, '');
  if (safeToken.length < 24) return;
  try {
    await upsertCfRecord(
      'client_portals',
      safeToken,
      {
        id: safeToken,
        portalToken: safeToken,
        clientId: clampString(snapshot.clientId, 128),
        brandName: clampString(snapshot.brandName, 160),
        snapshot,
        clientAcceptedContract: Boolean(snapshot.clientAcceptedContract),
        clientAcceptedAt: clampString(snapshot.clientAcceptedAt || '', 64),
        clientAcceptedName: clampString(snapshot.clientAcceptedName || '', 120),
        clientUpgradeRequestNote: clampString(snapshot.clientUpgradeRequestNote || '', 1500),
        clientUpgradeRequestedAt: clampString(snapshot.clientUpgradeRequestedAt || '', 64),
      },
      safeToken
    );
  } catch (err) {
    console.warn('Cloudflare D1 client portal sync fallback:', err);
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    const existingSnap = await fs.getDoc(fs.doc(db, 'client_portals', safeToken));
    const prevData = existingSnap.exists() ? existingSnap.data() : null;
    await fs.setDoc(fs.doc(db, 'client_portals', safeToken), {
      portalToken: safeToken,
      clientId: clampString(snapshot.clientId, 128),
      brandName: clampString(snapshot.brandName, 160),
      snapshot,
      clientAcceptedContract:
        Boolean(snapshot.clientAcceptedContract) || Boolean(prevData?.clientAcceptedContract),
      clientAcceptedAt: clampString(
        snapshot.clientAcceptedAt || String(prevData?.clientAcceptedAt || ''),
        64
      ),
      clientAcceptedName: clampString(
        snapshot.clientAcceptedName || String(prevData?.clientAcceptedName || ''),
        120
      ),
      clientUpgradeRequestNote: clampString(
        String(prevData?.clientUpgradeRequestNote || snapshot.clientUpgradeRequestNote || ''),
        1500
      ),
      clientUpgradeRequestedAt: clampString(
        String(prevData?.clientUpgradeRequestedAt || snapshot.clientUpgradeRequestedAt || ''),
        64
      ),
      updatedAt: fs.serverTimestamp(),
      updatedBy: clampString(adminUid, 128),
    });
  } catch (error) {
    console.warn('Unable to sync client portal snapshot:', error);
  }
}

export async function getClientPortalFromFirestore(
  portalToken: string
): Promise<ClientPortalSnapshot | null> {
  const safeToken = portalToken.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (safeToken.length < 24) return null;
  try {
    const cfRec = await fetchCfPublicClientPortal(safeToken);
    if (cfRec) {
      const base = (cfRec.snapshot || {}) as ClientPortalSnapshot;
      return {
        ...base,
        portalToken: safeToken,
        clientAcceptedContract: Boolean(cfRec.clientAcceptedContract || base.clientAcceptedContract),
        clientAcceptedAt: String(cfRec.clientAcceptedAt || base.clientAcceptedAt || ''),
        clientAcceptedName: String(cfRec.clientAcceptedName || base.clientAcceptedName || ''),
        clientUpgradeRequestNote: String(
          cfRec.clientUpgradeRequestNote || base.clientUpgradeRequestNote || ''
        ),
        clientUpgradeRequestedAt: String(
          cfRec.clientUpgradeRequestedAt || base.clientUpgradeRequestedAt || ''
        ),
        updatedAt: String(cfRec.updatedAt || new Date().toISOString()),
      };
    }
  } catch {
    // Fallback to Firestore
  }
  try {
    const { db, fs } = await loadFirestoreRuntime();
    const snap = await fs.getDoc(fs.doc(db, 'client_portals', safeToken));
    if (!snap.exists()) return null;
    const d = snap.data();
    const base = (d.snapshot || {}) as ClientPortalSnapshot;
    return {
      ...base,
      portalToken: safeToken,
      clientAcceptedContract: Boolean(d.clientAcceptedContract || base.clientAcceptedContract),
      clientAcceptedAt: String(d.clientAcceptedAt || base.clientAcceptedAt || ''),
      clientAcceptedName: String(d.clientAcceptedName || base.clientAcceptedName || ''),
      clientUpgradeRequestNote: String(
        d.clientUpgradeRequestNote || base.clientUpgradeRequestNote || ''
      ),
      clientUpgradeRequestedAt: String(
        d.clientUpgradeRequestedAt || base.clientUpgradeRequestedAt || ''
      ),
      updatedAt: timestampToIso(d.updatedAt),
    };
  } catch (err) {
    console.warn('Unable to read client portal document:', err);
    return null;
  }
}

export async function submitClientPortalAcceptance(
  portalToken: string,
  signerName: string
): Promise<boolean> {
  const safeToken = portalToken.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (safeToken.length < 24) return false;
  const cfOk = await patchCfPublicClientPortal(safeToken, {
    action: 'accept_contract',
    signerName: clampString(signerName, 120),
  });
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.updateDoc(fs.doc(db, 'client_portals', safeToken), {
      clientAcceptedContract: true,
      clientAcceptedAt: new Date().toISOString(),
      clientAcceptedName: clampString(signerName, 120),
      updatedAt: fs.serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('Client portal contract acceptance fallback:', err);
    return cfOk;
  }
}

export async function submitClientPortalUpgradeRequest(
  portalToken: string,
  note: string
): Promise<boolean> {
  const safeToken = portalToken.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (safeToken.length < 24) return false;
  const cfOk = await patchCfPublicClientPortal(safeToken, {
    action: 'upgrade_note',
    note: clampString(note, 1500),
  });
  try {
    const { db, fs } = await loadFirestoreRuntime();
    await fs.updateDoc(fs.doc(db, 'client_portals', safeToken), {
      clientUpgradeRequestNote: clampString(note, 1500),
      clientUpgradeRequestedAt: new Date().toISOString(),
      updatedAt: fs.serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('Client portal upgrade note fallback:', err);
    return cfOk;
  }
}
