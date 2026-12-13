import type { FirebaseApp } from 'firebase/app';
import type { Auth, GoogleAuthProvider, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

export interface FirebaseRuntime {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  googleProvider: GoogleAuthProvider;
  workspaceGoogleProvider: GoogleAuthProvider;
}

// Approved Google Workspace OAuth scopes (Sheets + Calendar Events)
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/calendar.events',
] as const;

const PRIOR_AUTH_HINT_KEY = 'ytuongkh_fb_auth_hint_v1';

// Security invariant: OAuth access token lives strictly in memory (never localStorage/sessionStorage)
let cachedWorkspaceAccessToken: string | null = null;
let cachedWorkspaceConnectedAt: string | null = null;

let cachedRuntime: FirebaseRuntime | null = null;
let initPromise: Promise<FirebaseRuntime> | null = null;
const loadedListeners = new Set<(rt: FirebaseRuntime) => void>();

export function hasPriorAuthHint(): boolean {
  try {
    return localStorage.getItem(PRIOR_AUTH_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setPriorAuthHint(signedIn: boolean): void {
  try {
    if (signedIn) {
      localStorage.setItem(PRIOR_AUTH_HINT_KEY, '1');
    } else {
      localStorage.removeItem(PRIOR_AUTH_HINT_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

/**
 * Determines whether Firebase Auth should initialize on page load.
 * Anonymous homepage visitors skip Firebase completely until Step 3 / submit / sign-in.
 */
export function shouldBootFirebaseAuthOnLoad(): boolean {
  if (hasPriorAuthHint()) return true;
  if (typeof window === 'undefined') return false;
  try {
    const pathname = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    if (
      pathname.startsWith('/admin') ||
      pathname.startsWith('/core') ||
      pathname.startsWith('/client') ||
      pathname.startsWith('/deal') ||
      params.get('admin') === 'true' ||
      Boolean(params.get('core')) ||
      Boolean(params.get('client')) ||
      Boolean(params.get('deal'))
    ) {
      return true;
    }
  } catch {
    // Ignore URL errors
  }
  return false;
}

export function isFirebaseLoaded(): boolean {
  return cachedRuntime !== null;
}

export function getLoadedFirebase(): FirebaseRuntime | null {
  return cachedRuntime;
}

export function onFirebaseLoaded(listener: (rt: FirebaseRuntime) => void): () => void {
  if (cachedRuntime) {
    listener(cachedRuntime);
    return () => {};
  }
  loadedListeners.add(listener);
  return () => {
    loadedListeners.delete(listener);
  };
}

/**
 * Lazy-load Firebase App + Auth + Firestore on demand and cache the singleton runtime.
 * Guarantees zero Firebase SDK bytes are loaded on anonymous homepage first paint.
 */
export async function getFirebase(): Promise<FirebaseRuntime> {
  if (cachedRuntime) return cachedRuntime;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const [appMod, authMod, fsMod, configMod] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
      import('../../firebase-applet-config.json'),
    ]);

    const firebaseConfig = configMod.default as {
      apiKey: string;
      authDomain: string;
      projectId: string;
      storageBucket?: string;
      messagingSenderId?: string;
      appId: string;
      firestoreDatabaseId?: string;
    };

    const existingApps = appMod.getApps();
    const app = existingApps.length > 0 ? existingApps[0] : appMod.initializeApp(firebaseConfig);
    const firestoreDatabaseId = firebaseConfig.firestoreDatabaseId;
    const db = firestoreDatabaseId
      ? fsMod.getFirestore(app, firestoreDatabaseId)
      : fsMod.getFirestore(app);
    const auth = authMod.getAuth(app);

    const googleProvider = new authMod.GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    const workspaceGoogleProvider = new authMod.GoogleAuthProvider();
    WORKSPACE_SCOPES.forEach((scope) => workspaceGoogleProvider.addScope(scope));
    workspaceGoogleProvider.setCustomParameters({ prompt: 'consent select_account' });

    authMod.onAuthStateChanged(auth, (u) => {
      setPriorAuthHint(Boolean(u));
      if (!u) {
        cachedWorkspaceAccessToken = null;
        cachedWorkspaceConnectedAt = null;
      }
    });

    // Non-blocking Firestore connection validation once Firebase is initialized
    void fsMod
      .getDocFromServer(fsMod.doc(db, 'test', 'connection'))
      .catch((error) => {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
        }
      });

    const runtime: FirebaseRuntime = {
      app,
      auth,
      db,
      googleProvider,
      workspaceGoogleProvider,
    };

    cachedRuntime = runtime;
    for (const listener of Array.from(loadedListeners)) {
      try {
        listener(runtime);
      } catch {
        // Ignore listener errors
      }
    }
    loadedListeners.clear();

    return runtime;
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

/**
 * Non-blocking warm-up called when a visitor reaches Step 3 of the intake form.
 */
export function prefetchFirebase(): void {
  if (cachedRuntime || initPromise) return;
  void getFirebase().catch(() => {});
}

/**
 * Retrieves current Firebase ID token without triggering SDK load for anonymous visitors
 * unless `required` is true (admin-only API actions).
 */
export async function getFirebaseIdToken(required = false): Promise<string | null> {
  if (!cachedRuntime && !required) {
    return null;
  }
  const { auth } = await getFirebase();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return null;
  }
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceAccessToken;
}

export function getWorkspaceConnectedAt(): string | null {
  return cachedWorkspaceConnectedAt;
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceAccessToken = null;
  cachedWorkspaceConnectedAt = null;
}

export const ADMIN_EMAIL = 'duyvothucduong@gmail.com';
export const AUTHORIZED_ADMIN_EMAILS = [
  'duyvothucduong@gmail.com',
  'quocduy240@gmail.com',
];

export function isAdminUser(user: User | null): boolean {
  if (!user) return false;
  return Boolean(
    user.emailVerified &&
      user.email &&
      AUTHORIZED_ADMIN_EMAILS.includes(user.email.toLowerCase())
  );
}

export function resolveUserRole(user: User | null): 'guest' | 'member' | 'admin' {
  if (!user) return 'guest';
  if (isAdminUser(user)) return 'admin';
  return user.emailVerified ? 'member' : 'guest';
}

export async function signInWithGooglePopup(): Promise<User | null> {
  const [{ auth, googleProvider }, authMod] = await Promise.all([
    getFirebase(),
    import('firebase/auth'),
  ]);
  try {
    const result = await authMod.signInWithPopup(auth, googleProvider);
    const credential = authMod.GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedWorkspaceAccessToken = credential.accessToken;
      cachedWorkspaceConnectedAt = new Date().toISOString();
    }
    setPriorAuthHint(true);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-blocked') {
      setPriorAuthHint(true);
      await authMod.signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function connectGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string;
}> {
  const [{ auth, workspaceGoogleProvider }, authMod] = await Promise.all([
    getFirebase(),
    import('firebase/auth'),
  ]);
  const result = await authMod.signInWithPopup(auth, workspaceGoogleProvider);
  const credential = authMod.GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken || '';
  if (!token) {
    throw new Error(
      'Không nhận được Google Workspace Access Token. Vui lòng cho phép quyền Google Sheets & Calendar trong cửa sổ đăng nhập Google.'
    );
  }
  cachedWorkspaceAccessToken = token;
  cachedWorkspaceConnectedAt = new Date().toISOString();
  setPriorAuthHint(true);
  return { user: result.user, accessToken: token };
}

export async function signInAdminWithGoogle(): Promise<User | null> {
  return signInWithGooglePopup();
}

export async function signOutAdmin(): Promise<void> {
  clearWorkspaceAccessToken();
  setPriorAuthHint(false);
  if (!cachedRuntime) return;
  const authMod = await import('firebase/auth');
  await authMod.signOut(cachedRuntime.auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = cachedRuntime?.auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
