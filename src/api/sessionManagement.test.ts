import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKEND_CAPABILITIES,
  saveApiRuntimeConfig,
} from './apiConfig';
import {
  executeHttpRequest,
  HttpRequestOptions,
  registerUnauthorizedHandler,
  ScholarFindApiError,
} from './httpClient';
import {
  adminApiService,
  authApiService,
  studentApiService,
} from './services/scholarfindServices';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from './tokenStore';
import {
  evaluateRouteAccess,
  RouteAccessInput,
} from '../components/auth/ProtectedRoute';
import { adaptApiUserAccountToUi } from './adapters/openapiAdapters';
import type {
  ApiAuthResponse,
  ApiUserAccountDto,
  ApiUserRole,
  ApiWorkspaceSwitchResponse,
} from './openapi.types';
import type { OrganizationMembership, UserAccount } from '../types';

/**
 * FE-010D — GATE B (TESTS RED)
 *
 * Couvre l'intégralité du cahier des charges FE-010D & SF-010D :
 * - E1 : Lecture du cookie XSRF-TOKEN & injection X-XSRF-TOKEN sur les mutations (sans jamais lire sf_refresh)
 * - E2 : Intercepteur HTTP 401 avec verrou single-flight intra-onglet (5 GET parallèles -> 1 seul refresh)
 * - E3 : Prévention stricte des boucles infinies (max 1 retry par requête + exclusion des endpoints /auth/*)
 * - E4 : Garde anti-doublons (aucun renvoi automatique aveugle d'un POST non idempotent sur 401)
 * - U1 : ProtectedRoute pendant la restauration F5 (decision === 'RESTORING', zéro redirection intempestive)
 * - S1 : Bootstrap F5 sans cookie XSRF-TOKEN -> 0 requête réseau inutile
 * - S2 : Bootstrap F5 avec cookie XSRF-TOKEN -> restauration mémoire JWT (200) + déduplication StrictMode + zéro storage
 * - S3 : Bootstrap F5 sur session expirée/révoquée (401/403) -> purge propre sans blocage
 * - S4 : Coordination inter-onglets (navigator.locks + BroadcastChannel('scholarfind-auth')) -> zéro REUSE_DETECTED
 * - S5 : Propagation inter-onglets d'une révocation/expiration de session (401 sur refresh)
 * - L1 : Déconnexion serveur réelle (POST /auth/logout -> 204, résilience 401, sync onglets, préservation autres appareils)
 * - W1 : Bascule d'espace serveur (STUDENT, ORGANIZATION multi-organismes, CURATOR, ADMIN) & conservation du rôle STUDENT
 * - S6 : Gestion 429 Retry-After sans faux logout + verrouillage BACKEND_CAPABILITIES avant GATE D & isolation mock/real
 */

type AuthBroadcastMessage =
  | {
      type: 'SESSION_REFRESHED';
      tabId: string;
      accessToken: string;
      expiresIn: number;
      user: UserAccount;
      timestamp: number;
    }
  | {
      type: 'SESSION_LOGGED_OUT';
      tabId: string;
      reason: 'USER_LOGOUT' | 'SESSION_EXPIRED';
      timestamp: number;
    }
  | {
      type: 'WORKSPACE_SWITCHED';
      tabId: string;
      user: UserAccount;
      activeWorkspace: ApiUserRole;
      activeOrganizationId: string | null;
      timestamp: number;
    };

type LockRunner = <T>(name: string, fn: () => Promise<T>) => Promise<T>;

type SessionBootstrapResult = {
  status: 'AUTHENTICATED' | 'UNAUTHENTICATED';
  user: UserAccount | null;
};

type SessionCoordinatorOptions = {
  tabId?: string;
  capabilities?: {
    sessionRefresh: boolean;
    serverLogout: boolean;
    workspaceSwitch: boolean;
  };
  runWithLock?: LockRunner;
  createChannel?: (name: string) => BroadcastChannelLike | null;
  onSessionRestored?: (user: UserAccount) => void;
  onSessionCleared?: (reason: 'USER_LOGOUT' | 'SESSION_EXPIRED') => void;
  onWorkspaceSwitched?: (user: UserAccount) => void;
};

interface BroadcastChannelLike {
  postMessage: (msg: AuthBroadcastMessage) => void;
  onmessage: ((ev: { data: AuthBroadcastMessage }) => void) | null;
  close: () => void;
}

interface SessionCoordinator {
  readonly tabId: string;
  bootstrapSession: () => Promise<SessionBootstrapResult>;
  refreshAccessToken: () => Promise<string | null>;
  logoutSession: () => Promise<void>;
  switchWorkspace: (
    currentUser: UserAccount,
    targetRole: ApiUserRole,
    organizationId?: string | null
  ) => Promise<UserAccount>;
  installHttpInterceptor: () => () => void;
  dispose: () => void;
}

type SessionManagerModule = {
  AUTH_BROADCAST_CHANNEL_NAME: string;
  AUTH_REFRESH_LOCK_NAME: string;
  createSessionCoordinator: (options?: SessionCoordinatorOptions) => SessionCoordinator;
  getSelectableWorkspaces: (user: UserAccount | null) => ApiUserRole[];
  getSelectableOrganizations: (user: UserAccount | null) => OrganizationMembership[];
  runWithFallbackStorageLeaseLock: <T>(
    tabId: string,
    fn: () => Promise<T>,
    leaseDurationMs?: number,
    maxWaitMs?: number
  ) => Promise<T>;
};

type ExtendedHttpRequestOptions = HttpRequestOptions & {
  retryOnUnauthorized?: boolean;
  skipAuthRefresh?: boolean;
};

type HttpClientModuleWithRefresh = {
  executeHttpRequest: <T>(options: ExtendedHttpRequestOptions) => Promise<T>;
  registerAuthRefreshHandler?: (
    handler: (() => Promise<string | null>) | null
  ) => () => void;
};

async function loadSessionManager(): Promise<SessionManagerModule> {
  const modPath = './sessionManager';
  return (await import(modPath)) as SessionManagerModule;
}

async function loadHttpClientWithRefresh(): Promise<HttpClientModuleWithRefresh> {
  const modPath = './httpClient';
  return (await import(modPath)) as HttpClientModuleWithRefresh;
}

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  dumpAll(): string {
    return JSON.stringify(Object.fromEntries(this.store.entries()));
  }
}

/**
 * Simule fidèlement `navigator.locks.request(name, callback)` (FIFO exclusif par nom)
 * et un bus `BroadcastChannel` en mémoire entre plusieurs onglets du même navigateur.
 */
function createMultiTabHarness() {
  const lockQueues = new Map<string, Promise<unknown>>();
  const channelsByName = new Map<string, Set<MockBroadcastChannel>>();

  class MockBroadcastChannel implements BroadcastChannelLike {
    public onmessage: ((ev: { data: AuthBroadcastMessage }) => void) | null = null;
    private closed = false;
    constructor(private readonly name: string) {
      let peers = channelsByName.get(name);
      if (!peers) {
        peers = new Set();
        channelsByName.set(name, peers);
      }
      peers.add(this);
    }
    postMessage(msg: AuthBroadcastMessage): void {
      if (this.closed) return;
      const peers = channelsByName.get(this.name);
      if (!peers) return;
      const cloned = JSON.parse(JSON.stringify(msg)) as AuthBroadcastMessage;
      for (const peer of peers) {
        if (peer !== this && !peer.closed && peer.onmessage) {
          peer.onmessage({ data: cloned });
        }
      }
    }
    close(): void {
      this.closed = true;
      channelsByName.get(this.name)?.delete(this);
    }
  }

  const runWithLock: LockRunner = async <T>(
    name: string,
    fn: () => Promise<T>
  ): Promise<T> => {
    const prev = lockQueues.get(name) ?? Promise.resolve();
    let release!: () => void;
    const currentGate = new Promise<void>((res) => {
      release = res;
    });
    const chained = prev.then(() => currentGate);
    lockQueues.set(name, chained);

    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  };

  return {
    runWithLock,
    createChannel: (name: string): BroadcastChannelLike =>
      new MockBroadcastChannel(name),
  };
}

function installBrowserEnv(initialCookie = '') {
  const localStorage = new MemoryStorage();
  const sessionStorage = new MemoryStorage();
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevDocument = (globalThis as Record<string, unknown>).document;
  const prevNavigator = (globalThis as Record<string, unknown>).navigator;
  const multiTab = createMultiTabHarness();

  const docObj = {
    cookie: initialCookie,
  };

  (globalThis as Record<string, unknown>).window = {
    location: { origin: 'http://localhost:3000' },
    localStorage,
    sessionStorage,
  };
  (globalThis as Record<string, unknown>).document = docObj;
  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: {
        locks: {
          request: <T>(name: string, cb: () => Promise<T>) =>
            multiTab.runWithLock(name, cb),
        },
      },
    });
  } catch {
    // Si navigator est en lecture seule dans cet environnement Node, les tests injectent aussi runWithLock.
  }

  return {
    localStorage,
    sessionStorage,
    document: docObj,
    multiTab,
    restore: () => {
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
      if (prevDocument === undefined) {
        delete (globalThis as Record<string, unknown>).document;
      } else {
        (globalThis as Record<string, unknown>).document = prevDocument;
      }
      if (prevNavigator !== undefined) {
        try {
          Object.defineProperty(globalThis, 'navigator', {
            configurable: true,
            writable: true,
            value: prevNavigator,
          });
        } catch {
          // ignore
        }
      }
    },
  };
}

function makeJsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {}
): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}

const JWT_OLD =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3ItMSIsImV4cCI6MTcwMDAwMDAwMH0.oldsig';
const JWT_FRESH =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3ItMSIsImV4cCI6MTcwMDAwMDkwMH0.freshsig';

const MULTI_ROLE_USER_DTO: ApiUserAccountDto = {
  id: '00000000-0000-0000-0000-000000000099',
  fullName: 'Amina Ndi',
  email: 'amina.ndi@scholarfind.cm',
  emailVerified: true,
  emailVerifiedAt: '2026-12-18T10:00:00Z',
  grantedRoles: ['STUDENT', 'ORGANIZATION', 'CURATOR', 'ADMIN'],
  availableWorkspaces: ['STUDENT', 'ORGANIZATION', 'CURATOR', 'ADMIN'],
  activeWorkspace: 'STUDENT',
  activeOrganizationId: null,
  studentProfileId: 'stu-0001',
  organizationMemberships: [
    {
      organizationId: 'org-horizon',
      organizationName: 'Fondation Horizon Cameroun',
      memberRole: 'OWNER',
      status: 'ACTIVE',
    },
    {
      organizationId: 'org-auf',
      organizationName: 'AUF Afrique Centrale',
      memberRole: 'EVALUATOR',
      status: 'ACTIVE',
    },
    {
      organizationId: 'org-suspended',
      organizationName: 'Organisme Suspendu',
      memberRole: 'MANAGER',
      status: 'SUSPENDED',
    },
  ],
  active: true,
  createdAt: '2026-11-01T08:00:00Z',
  role: 'STUDENT',
  linkedEntityId: 'stu-0001',
};

const ENABLED_SF010D_CAPABILITIES = {
  sessionRefresh: true,
  serverLogout: true,
  workspaceSwitch: true,
};

// ============================================================================
// E. CLIENT HTTP : CSRF X-XSRF-TOKEN, INTERCEPTEUR 401, SINGLE-FLIGHT & ANTI-DOUBLONS
// ============================================================================

test('FE-010D-E1. executeHttpRequest injecte X-XSRF-TOKEN décodé sur les mutations, jamais sur GET, sans lire sf_refresh', async () => {
  const env = installBrowserEnv(
    'other_cookie=1; XSRF-TOKEN=sid-01.nonce-99.sig%3D%3D'
  );
  const prevFetch = globalThis.fetch;
  const recordedCalls: Array<{ method: string; headers: Headers; credentials?: RequestCredentials }> = [];

  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    recordedCalls.push({
      method: (init?.method || 'GET').toUpperCase(),
      headers: new Headers(init?.headers),
      credentials: init?.credentials,
    });
    return makeJsonResponse(200, { ok: true });
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(JWT_FRESH, 900);

    await executeHttpRequest({
      method: 'GET',
      path: '/scholarships',
    });
    assert.equal(recordedCalls[0]?.method, 'GET');
    assert.equal(recordedCalls[0]?.headers.get('X-XSRF-TOKEN'), null);

    await executeHttpRequest({
      method: 'POST',
      path: '/auth/workspace/switch',
      body: { targetRole: 'ADMIN' },
    });
    assert.equal(recordedCalls[1]?.method, 'POST');
    assert.equal(recordedCalls[1]?.credentials, 'include');
    assert.equal(
      recordedCalls[1]?.headers.get('X-XSRF-TOKEN'),
      'sid-01.nonce-99.sig=='
    );
    assert.equal(recordedCalls[1]?.headers.get('sf_refresh'), null);
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010D-E2. Intercepteur HTTP 401 single-flight : 5 requêtes GET simultanées déclenchent exactement 1 seul refresh puis réussissent', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-live-token');
  const prevFetch = globalThis.fetch;
  const httpMod = await loadHttpClientWithRefresh();
  assert.equal(
    typeof httpMod.registerAuthRefreshHandler,
    'function',
    'registerAuthRefreshHandler doit être exposé par httpClient.ts'
  );

  let refreshCallCount = 0;
  let protectedGetCount = 0;
  let unauthorizedCount = 0;

  const unregisterUnauth = registerUnauthorizedHandler(() => {
    unauthorizedCount += 1;
  });

  const unregisterRefresh = httpMod.registerAuthRefreshHandler!(async () => {
    refreshCallCount += 1;
    await new Promise((r) => setTimeout(r, 15));
    setAccessToken(JWT_FRESH, 900);
    return JWT_FRESH;
  });

  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const auth = new Headers(init?.headers).get('Authorization');
    protectedGetCount += 1;
    if (auth !== `Bearer ${JWT_FRESH}`) {
      return makeJsonResponse(401, {
        status: 401,
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Access token expired',
        path: '/api/v1/students/me/profile',
      });
    }
    return makeJsonResponse(200, { restoredWith: 'fresh-jwt' });
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(JWT_OLD, 900);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        httpMod.executeHttpRequest<{ restoredWith: string }>({
          method: 'GET',
          path: '/students/me/profile',
        })
      )
    );

    assert.equal(refreshCallCount, 1, 'Un seul refresh doit être exécuté (single-flight)');
    assert.equal(protectedGetCount, 10, '5 appels initiaux + 5 retries uniques');
    assert.equal(unauthorizedCount, 0, 'Aucun événement session expirée si le refresh réussit');
    for (const r of results) {
      assert.equal(r.restoredWith, 'fresh-jwt');
    }
  } finally {
    unregisterRefresh();
    unregisterUnauth();
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010D-E3. Prévention des boucles infinies : max 1 retry sur double 401 et 0 refresh sur les routes /auth/*', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-loop-guard');
  const prevFetch = globalThis.fetch;
  const httpMod = await loadHttpClientWithRefresh();
  assert.equal(typeof httpMod.registerAuthRefreshHandler, 'function');

  let refreshCallCount = 0;
  let meCallCount = 0;
  let unauthorizedNotified = 0;

  const unregisterUnauth = registerUnauthorizedHandler(() => {
    unauthorizedNotified += 1;
  });

  const unregisterRefresh = httpMod.registerAuthRefreshHandler!(async () => {
    refreshCallCount += 1;
    setAccessToken(JWT_FRESH, 900);
    return JWT_FRESH;
  });

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = String(input);
    if (urlStr.includes('/auth/me')) {
      meCallCount += 1;
    }
    return makeJsonResponse(401, {
      status: 401,
      code: 'AUTHENTICATION_REQUIRED',
      message: 'Session revoked',
      path: urlStr,
    });
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(JWT_OLD, 900);

    await assert.rejects(
      () =>
        httpMod.executeHttpRequest({
          method: 'GET',
          path: '/auth/me',
        }),
      (err: unknown) => err instanceof ScholarFindApiError && err.status === 401
    );

    assert.equal(refreshCallCount, 1, 'Exactement 1 tentative de refresh, zéro boucle infinie');
    assert.equal(meCallCount, 2, '1 appel initial + 1 unique retry');
    assert.equal(unauthorizedNotified, 1);
    assert.equal(getAccessToken(), null, 'Le JWT doit être purgé après échec du retry');

    // Aucun refresh ne doit être déclenché sur /auth/login, /auth/refresh ou /auth/logout
    refreshCallCount = 0;
    for (const authPath of ['/auth/login', '/auth/refresh', '/auth/logout']) {
      await assert.rejects(() =>
        httpMod.executeHttpRequest({
          method: 'POST',
          path: authPath,
          skipAuthHeader: authPath !== '/auth/logout',
          skipAuthRefresh: true,
          skipUnauthorizedHandler: true,
        })
      );
    }
    assert.equal(refreshCallCount, 0, 'Aucun refresh sur les routes d’authentification');
  } finally {
    unregisterRefresh();
    unregisterUnauth();
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010D-E4. Garde anti-doublons : un POST métier non idempotent en 401 n’est jamais renvoyé aveuglément', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-no-dup');
  const prevFetch = globalThis.fetch;
  const httpMod = await loadHttpClientWithRefresh();
  assert.equal(typeof httpMod.registerAuthRefreshHandler, 'function');

  let refreshCallCount = 0;
  let postMutationCalls = 0;
  let putIdempotentCalls = 0;

  const unregisterRefresh = httpMod.registerAuthRefreshHandler!(async () => {
    refreshCallCount += 1;
    setAccessToken(JWT_FRESH, 900);
    return JWT_FRESH;
  });

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = String(input);
    const auth = new Headers(init?.headers).get('Authorization');
    if (urlStr.includes('/applications')) {
      postMutationCalls += 1;
      return makeJsonResponse(401, {
        status: 401,
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Expired',
        path: '/api/v1/applications',
      });
    }
    if (urlStr.includes('/students/me/preferences')) {
      putIdempotentCalls += 1;
      if (auth !== `Bearer ${JWT_FRESH}`) {
        return makeJsonResponse(401, {
          status: 401,
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Expired',
          path: '/api/v1/students/me/preferences',
        });
      }
      return makeJsonResponse(200, { saved: true });
    }
    return makeJsonResponse(200, {});
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(JWT_OLD, 900);

    // 1) POST non idempotent : ne JAMAIS rejouer automatiquement la soumission
    await assert.rejects(() =>
      httpMod.executeHttpRequest({
        method: 'POST',
        path: '/applications',
        body: { scholarshipId: 'sch-100' },
      })
    );
    assert.equal(
      postMutationCalls,
      1,
      'Le POST non idempotent ne doit jamais être envoyé une 2e fois automatiquement'
    );

    // 2) PUT idempotent : rejoué 1 seule fois avec succès après refresh
    setAccessToken(JWT_OLD, 900);
    const putRes = await httpMod.executeHttpRequest<{ saved: boolean }>({
      method: 'PUT',
      path: '/students/me/preferences',
      body: { targetCountry: 'Canada' },
    });
    assert.equal(putRes.saved, true);
    assert.equal(putIdempotentCalls, 2);
    assert.ok(refreshCallCount >= 1);
  } finally {
    unregisterRefresh();
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

// ============================================================================
// U. EXPÉRIENCE UTILISATEUR & ROUTES PROTÉGÉES PENDANT LA RESTAURATION F5
// ============================================================================

test('FE-010D-U1. evaluateRouteAccess retourne RESTORING pendant le bootstrap F5 sans rediriger prématurément vers /connexion', () => {
  const restoringInput = {
    apiMode: 'real',
    isAuthenticated: false,
    user: null,
    requiredWorkspace: 'STUDENT',
    isRestoringSession: true,
  } as unknown as RouteAccessInput;

  const restoringDecision = evaluateRouteAccess(restoringInput);
  assert.equal(
    restoringDecision.decision as string,
    'RESTORING',
    'Pendant F5, ProtectedRoute doit attendre (RESTORING) au lieu de rediriger vers /connexion'
  );

  const settledUnauth = evaluateRouteAccess({
    apiMode: 'real',
    isAuthenticated: false,
    user: null,
    requiredWorkspace: 'STUDENT',
  });
  assert.equal(settledUnauth.decision, 'REDIRECT_LOGIN');
});

// ============================================================================
// S. BOOTSTRAP F5, ROTATION STRICTE & COORDINATION MULTI-ONGLETS
// ============================================================================

test('FE-010D-S1. Bootstrap F5 visiteur sans cookie XSRF-TOKEN : 0 appel réseau vers /auth/refresh', async () => {
  const env = installBrowserEnv('');
  const prevFetch = globalThis.fetch;
  let fetchCount = 0;

  globalThis.fetch = (async () => {
    fetchCount += 1;
    return makeJsonResponse(401, {});
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    const sessionMod = await loadSessionManager();
    const coordinator = sessionMod.createSessionCoordinator({
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });

    const res = await coordinator.bootstrapSession();
    assert.equal(res.status, 'UNAUTHENTICATED');
    assert.equal(res.user, null);
    assert.equal(fetchCount, 0, 'Aucun POST /auth/refresh inutile sans cookie XSRF-TOKEN');
    coordinator.dispose();
  } finally {
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010D-S2. Bootstrap F5 avec XSRF-TOKEN : restaure la session (200), déduplique StrictMode et ne persiste aucun JWT', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-f5-valid');
  const prevFetch = globalThis.fetch;
  let refreshFetchCount = 0;
  let receivedXsrfHeader: string | null = null;
  let receivedAuthHeader: string | null = null;

  const refreshPayload: ApiAuthResponse = {
    accessToken: JWT_FRESH,
    tokenType: 'Bearer',
    expiresIn: 900,
    user: MULTI_ROLE_USER_DTO,
  };

  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    refreshFetchCount += 1;
    const h = new Headers(init?.headers);
    receivedXsrfHeader = h.get('X-XSRF-TOKEN');
    receivedAuthHeader = h.get('Authorization');
    await new Promise((r) => setTimeout(r, 10));
    return makeJsonResponse(200, refreshPayload);
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    clearAccessToken();

    const sessionMod = await loadSessionManager();
    const coordinator = sessionMod.createSessionCoordinator({
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });

    // Double appel concurrent simulant React 19 StrictMode au montage
    const [r1, r2] = await Promise.all([
      coordinator.bootstrapSession(),
      coordinator.bootstrapSession(),
    ]);

    assert.equal(refreshFetchCount, 1, 'StrictMode ne doit émettre qu’un seul POST /auth/refresh');
    assert.equal(receivedXsrfHeader, 'xsrf-f5-valid');
    assert.equal(receivedAuthHeader, null, '/auth/refresh ne doit pas envoyer Authorization: Bearer');
    assert.equal(r1.status, 'AUTHENTICATED');
    assert.equal(r2.status, 'AUTHENTICATED');
    assert.equal(r1.user?.email, 'amina.ndi@scholarfind.cm');
    assert.equal(getAccessToken(), JWT_FRESH);
    assert.equal(env.localStorage.dumpAll().includes('eyJ'), false);
    assert.equal(env.sessionStorage.dumpAll().includes('eyJ'), false);
    coordinator.dispose();
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010D-S3. Bootstrap F5 avec session expirée ou révoquée (401) : purge mémoire et état invité propre', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-stale');
  const prevFetch = globalThis.fetch;

  globalThis.fetch = (async () =>
    makeJsonResponse(401, {
      status: 401,
      code: 'AUTHENTICATION_REQUIRED',
      message: 'Refresh session expired',
      path: '/api/v1/auth/refresh',
    })) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(JWT_OLD, 900);

    const sessionMod = await loadSessionManager();
    const coordinator = sessionMod.createSessionCoordinator({
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });

    const res = await coordinator.bootstrapSession();
    assert.equal(res.status, 'UNAUTHENTICATED');
    assert.equal(res.user, null);
    assert.equal(getAccessToken(), null);
    coordinator.dispose();
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010D-S4. Coordination multi-onglets (navigator.locks + BroadcastChannel) : 2 onglets rafraîchissant en parallèle -> 1 seul POST /auth/refresh (zéro REUSE_DETECTED)', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-multitab');
  const prevFetch = globalThis.fetch;
  let refreshFetchCount = 0;

  globalThis.fetch = (async () => {
    refreshFetchCount += 1;
    await new Promise((r) => setTimeout(r, 20));
    const payload: ApiAuthResponse = {
      accessToken: JWT_FRESH,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: MULTI_ROLE_USER_DTO,
    };
    return makeJsonResponse(200, payload);
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    clearAccessToken();

    const sessionMod = await loadSessionManager();
    assert.equal(sessionMod.AUTH_BROADCAST_CHANNEL_NAME, 'scholarfind-auth');
    assert.equal(sessionMod.AUTH_REFRESH_LOCK_NAME, 'scholarfind-auth-refresh');

    let tabBRestoredUser: UserAccount | null = null;

    const tabA = sessionMod.createSessionCoordinator({
      tabId: 'tab-A',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });
    const tabB = sessionMod.createSessionCoordinator({
      tabId: 'tab-B',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
      onSessionRestored: (u) => {
        tabBRestoredUser = u;
      },
    });

    const [tokA, tokB] = await Promise.all([
      tabA.refreshAccessToken(),
      tabB.refreshAccessToken(),
    ]);

    assert.equal(
      refreshFetchCount,
      1,
      'Un seul POST /auth/refresh doit partir grâce au verrou + BroadcastChannel'
    );
    assert.equal(tokA, JWT_FRESH);
    assert.equal(tokB, JWT_FRESH);
    assert.equal((tabBRestoredUser as UserAccount | null)?.email, 'amina.ndi@scholarfind.cm');
    assert.equal(env.localStorage.dumpAll().includes('eyJ'), false);
    assert.equal(env.sessionStorage.dumpAll().includes('eyJ'), false);

    tabA.dispose();
    tabB.dispose();
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010D-S5. Session révoquée (401 sur refresh) : purge immédiate et diffusion SESSION_LOGGED_OUT aux autres onglets', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-revoked');
  const prevFetch = globalThis.fetch;

  globalThis.fetch = (async () =>
    makeJsonResponse(401, {
      status: 401,
      code: 'AUTHENTICATION_REQUIRED',
      message: 'Refresh token family revoked',
      path: '/api/v1/auth/refresh',
    })) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(JWT_OLD, 900);

    const sessionMod = await loadSessionManager();
    let tabBClearedReason: string | null = null;

    const tabA = sessionMod.createSessionCoordinator({
      tabId: 'tab-A',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });
    const tabB = sessionMod.createSessionCoordinator({
      tabId: 'tab-B',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
      onSessionCleared: (reason) => {
        tabBClearedReason = reason;
      },
    });

    const tok = await tabA.refreshAccessToken();
    assert.equal(tok, null);
    assert.equal(getAccessToken(), null);
    assert.equal(tabBClearedReason, 'SESSION_EXPIRED');

    tabA.dispose();
    tabB.dispose();
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

// ============================================================================
// L. DÉCONNEXION SERVEUR RÉELLE (OPTION A) & SYNCHRONISATION INTER-ONGLETS
// ============================================================================

test('FE-010D-L1. Déconnexion réelle (POST /auth/logout -> 204) : envoie Bearer + X-XSRF-TOKEN, purge mémoire même sur 401 et synchronise les onglets', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-logout-1');
  const prevFetch = globalThis.fetch;
  const logoutCalls: Array<{ auth: string | null; xsrf: string | null }> = [];
  let nextLogoutStatus = 204;

  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const h = new Headers(init?.headers);
    logoutCalls.push({
      auth: h.get('Authorization'),
      xsrf: h.get('X-XSRF-TOKEN'),
    });
    if (nextLogoutStatus === 204) {
      return new Response(null, { status: 204 });
    }
    return makeJsonResponse(401, {
      status: 401,
      code: 'AUTHENTICATION_REQUIRED',
      message: 'Already expired',
      path: '/api/v1/auth/logout',
    });
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(JWT_FRESH, 900);

    const sessionMod = await loadSessionManager();
    let tabBLoggedOutReason: string | null = null;

    const tabA = sessionMod.createSessionCoordinator({
      tabId: 'tab-A',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });
    const tabB = sessionMod.createSessionCoordinator({
      tabId: 'tab-B',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
      onSessionCleared: (reason) => {
        tabBLoggedOutReason = reason;
      },
    });

    await tabA.logoutSession();
    assert.equal(logoutCalls.length, 1);
    assert.equal(logoutCalls[0]?.auth, `Bearer ${JWT_FRESH}`);
    assert.equal(logoutCalls[0]?.xsrf, 'xsrf-logout-1');
    assert.equal(getAccessToken(), null);
    assert.equal(tabBLoggedOutReason, 'USER_LOGOUT');

    // Même si le JWT était déjà expiré côté serveur (401), logoutSession ne doit pas planter et doit purger localement
    nextLogoutStatus = 401;
    setAccessToken(JWT_OLD, 900);
    await tabA.logoutSession();
    assert.equal(getAccessToken(), null);

    tabA.dispose();
    tabB.dispose();
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

// ============================================================================
// W. BASCULE DES 4 ESPACES (STUDENT / ORGANIZATION / CURATOR / ADMIN) & MULTI-ORGANISMES
// ============================================================================

test('FE-010D-W1. Bascule serveur des 4 espaces + sélecteur multi-organismes + conservation du rôle STUDENT + sync inter-onglets', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-switch-1');
  const prevFetch = globalThis.fetch;
  const switchBodies: Array<Record<string, unknown>> = [];

  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const parsedBody = JSON.parse(String(init?.body || '{}')) as {
      targetRole: ApiUserRole;
      organizationId?: string | null;
    };
    switchBodies.push(parsedBody);

    const responseDto: ApiWorkspaceSwitchResponse = {
      activeWorkspace: parsedBody.targetRole,
      activeOrganizationId:
        parsedBody.targetRole === 'ORGANIZATION'
          ? parsedBody.organizationId ?? null
          : null,
      user: {
        ...MULTI_ROLE_USER_DTO,
        activeWorkspace: parsedBody.targetRole,
        activeOrganizationId:
          parsedBody.targetRole === 'ORGANIZATION'
            ? parsedBody.organizationId ?? null
            : null,
      },
    };
    return makeJsonResponse(200, responseDto);
  }) as typeof fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(JWT_FRESH, 900);

    const sessionMod = await loadSessionManager();
    let tabBSwitchedUser: UserAccount | null = null;

    const tabA = sessionMod.createSessionCoordinator({
      tabId: 'tab-A',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });
    const tabB = sessionMod.createSessionCoordinator({
      tabId: 'tab-B',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
      onWorkspaceSwitched: (u) => {
        tabBSwitchedUser = u;
      },
    });

    const initialUser: UserAccount = adaptApiUserAccountToUi(MULTI_ROLE_USER_DTO);

    // Vérifie le filtrage strict des espaces et des appartenances organismes ACTIVES uniquement
    assert.deepEqual(sessionMod.getSelectableWorkspaces(initialUser), [
      'STUDENT',
      'ORGANIZATION',
      'CURATOR',
      'ADMIN',
    ]);
    const activeOrgs = sessionMod.getSelectableOrganizations(initialUser);
    assert.equal(activeOrgs.length, 2, 'L’organisme SUSPENDED doit être exclu du sélecteur');
    assert.deepEqual(
      activeOrgs.map((m) => m.organizationId),
      ['org-horizon', 'org-auf']
    );

    // 1) Bascule vers ORGANIZATION sur le 2e organisme (EVALUATOR) -> organizationId obligatoire
    // En multi-organismes, l'omission d'organizationId doit être refusée avant même l'appel réseau
    await assert.rejects(() =>
      tabA.switchWorkspace(initialUser, 'ORGANIZATION', null)
    );

    const afterOrg = await tabA.switchWorkspace(
      initialUser,
      'ORGANIZATION',
      'org-auf'
    );
    assert.equal(afterOrg.activeWorkspace, 'ORGANIZATION');
    assert.equal(afterOrg.activeOrganizationId, 'org-auf');
    assert.ok(
      afterOrg.grantedRoles?.includes('STUDENT'),
      'Le rôle STUDENT doit toujours être conservé après partenariat'
    );
    assert.equal(switchBodies[0]?.targetRole, 'ORGANIZATION');
    assert.equal(switchBodies[0]?.organizationId, 'org-auf');

    // 2) Bascule vers ADMIN puis CURATOR puis retour STUDENT -> organizationId doit être null/absent
    const afterAdmin = await tabA.switchWorkspace(afterOrg, 'ADMIN', 'org-auf');
    assert.equal(afterAdmin.activeWorkspace, 'ADMIN');
    assert.equal(afterAdmin.activeOrganizationId, null);
    assert.equal(
      switchBodies[1]?.organizationId ?? null,
      null,
      'Aucun organizationId ne doit être envoyé pour ADMIN/CURATOR/STUDENT'
    );

    const afterCurator = await tabA.switchWorkspace(afterAdmin, 'CURATOR');
    assert.equal(afterCurator.activeWorkspace, 'CURATOR');

    const afterStudent = await tabA.switchWorkspace(afterCurator, 'STUDENT');
    assert.equal(afterStudent.activeWorkspace, 'STUDENT');
    assert.equal((tabBSwitchedUser as UserAccount | null)?.activeWorkspace, 'STUDENT');

    // 3) Compte uniquement STUDENT : refus immédiat d'une tentative de bascule vers ADMIN
    const studentOnlyUser: UserAccount = {
      ...initialUser,
      grantedRoles: ['STUDENT'],
      availableWorkspaces: ['STUDENT'],
      organizationMemberships: [],
    };
    await assert.rejects(() => tabA.switchWorkspace(studentOnlyUser, 'ADMIN'));

    tabA.dispose();
    tabB.dispose();
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

// ============================================================================
// S6. GESTION 429 RETRY-AFTER & VERROUILLAGE PAR DÉFAUT AVANT GATE D
// ============================================================================

test('FE-010D-S6. Capacités LOT 1 actives, endpoints denyAll verrouillés (0 fetch), mode mock isolé & 429 Retry-After sans faux logout', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-429');
  const prevFetch = globalThis.fetch;
  let realModeLockedFetchCount = 0;

  try {
    // 1) En LOT 1, les capacités SF-010D & SF-016 sont actives, mais les opérations denyAll restent verrouillées
    assert.equal(BACKEND_CAPABILITIES.sessionRefresh, true);
    assert.equal(BACKEND_CAPABILITIES.serverLogout, true);
    assert.equal(BACKEND_CAPABILITIES.workspaceSwitch, true);
    assert.equal(BACKEND_CAPABILITIES.authGenericRegister, true);
    assert.equal(BACKEND_CAPABILITIES.studentProfileActivation, true);
    assert.equal(BACKEND_CAPABILITIES.partnershipRequests, false);
    assert.equal(BACKEND_CAPABILITIES.organizationMembersAndTeam, false);
    assert.equal(BACKEND_CAPABILITIES.adminGovernanceAndBilling, false);

    globalThis.fetch = (async () => {
      realModeLockedFetchCount += 1;
      return makeJsonResponse(200, {});
    }) as typeof fetch;

    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    await assert.rejects(
      () => studentApiService.listMyPartnershipRequests(),
      (err: unknown) =>
        err instanceof ScholarFindApiError && err.code === 'FEATURE_NOT_AVAILABLE_YET'
    );
    await assert.rejects(
      () => adminApiService.getAuditLogs(),
      (err: unknown) =>
        err instanceof ScholarFindApiError && err.code === 'FEATURE_NOT_AVAILABLE_YET'
    );
    assert.equal(
      realModeLockedFetchCount,
      0,
      'Aucun appel réseau ne doit partir vers une route verrouillée (denyAll)'
    );

    // 2) En mode mock, 0 appel réseau
    saveApiRuntimeConfig({ mode: 'mock', baseUrl: '/api/v1' });
    assert.equal(await authApiService.refreshSession(), null);
    await authApiService.logoutUser();
    assert.equal(await authApiService.switchActiveWorkspace('STUDENT'), null);
    assert.equal(realModeLockedFetchCount, 0);

    // 3) Sur 429 Too Many Requests avec Retry-After: 45, pas de diffusion abusive SESSION_LOGGED_OUT
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    globalThis.fetch = (async () =>
      makeJsonResponse(
        429,
        {
          status: 429,
          code: 'TOO_MANY_REQUESTS',
          message: 'Rate limit exceeded',
          path: '/api/v1/auth/refresh',
        },
        { 'Retry-After': '45' }
      )) as typeof fetch;

    const sessionMod = await loadSessionManager();
    let falseLogoutBroadcasted = false;

    const tabA = sessionMod.createSessionCoordinator({
      tabId: 'tab-A',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });
    const tabB = sessionMod.createSessionCoordinator({
      tabId: 'tab-B',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
      onSessionCleared: () => {
        falseLogoutBroadcasted = true;
      },
    });

    await assert.rejects(
      () => tabA.refreshAccessToken(),
      (err: unknown) =>
        err instanceof ScholarFindApiError &&
        err.status === 429 &&
        err.retryAfterSeconds === 45
    );
    assert.equal(
      falseLogoutBroadcasted,
      false,
      'Un 429 transitoire ne doit pas déconnecter les autres onglets'
    );

    tabA.dispose();
    tabB.dispose();
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

// ============================================================================
// S7 & FE-016 : FALLBACK WEB LOCKS, INSCRIPTION REPRÉSENTANT USER, ACTIVATION
// VOLONTAIRE ÉTUDIANT, VISIBILITÉ USER & PORTÉE X-Organization-Id
// ============================================================================

test('FE-010D-S7. Repli runWithFallbackStorageLeaseLock sans Web Locks : sérialisation sans aucun secret dans localStorage', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-fallback');
  try {
    const sessionMod = await loadSessionManager();
    const order: string[] = [];

    const p1 = sessionMod.runWithFallbackStorageLeaseLock('tab-1', async () => {
      order.push('start-1');
      await new Promise((r) => setTimeout(r, 40));
      order.push('end-1');
      return 'ok-1';
    });
    const p2 = sessionMod.runWithFallbackStorageLeaseLock('tab-2', async () => {
      order.push('start-2');
      order.push('end-2');
      return 'ok-2';
    });

    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(r1, 'ok-1');
    assert.equal(r2, 'ok-2');
    assert.deepEqual(order, ['start-1', 'end-1', 'start-2', 'end-2']);

    const dumped = env.localStorage.dumpAll();
    assert.equal(dumped.includes('eyJ'), false);
    assert.equal(dumped.includes('sf_refresh'), false);
    assert.equal(dumped.includes('xsrf-fallback'), false);
  } finally {
    env.restore();
  }
});

test('FE-016-1. Inscription représentant POST /api/v1/auth/register crée exclusivement USER sans studentProfileId ni champ académique', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-reg');
  const prevFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedBody: Record<string, unknown> | null = null;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedBody = init?.body ? JSON.parse(String(init.body)) : null;
      return makeJsonResponse(201, {
        tokenType: 'Bearer',
        accessToken: 'jwt-user-reg-1',
        expiresIn: 900,
        user: {
          id: 'usr-rep-1',
          fullName: 'Claire Mbarga',
          email: 'claire.rep@org.cm',
          emailVerified: false,
          emailVerifiedAt: null,
          grantedRoles: ['USER'],
          availableWorkspaces: ['USER'],
          activeWorkspace: 'USER',
          activeOrganizationId: null,
          studentProfileId: null,
          organizationMemberships: [],
          active: true,
          createdAt: '2026-12-30T10:00:00Z',
        },
      });
    }) as typeof fetch;

    const authRes = await authApiService.registerGenericAccount({
      firstName: 'Claire',
      lastName: 'Mbarga',
      email: 'claire.rep@org.cm',
      password: 'Password#2026',
      termsAccepted: true,
      privacyNoticeAcknowledged: true,
    });

    assert.equal(capturedUrl.endsWith('/api/v1/auth/register'), true);
    assert.deepEqual(Object.keys(capturedBody || {}).sort(), [
      'email',
      'firstName',
      'lastName',
      'password',
      'privacyNoticeAcknowledged',
      'termsAccepted',
    ]);
    assert.equal(authRes?.user.activeWorkspace, 'USER');
    assert.deepEqual(authRes?.user.grantedRoles, ['USER']);
    assert.equal(authRes?.user.studentProfileId, null);
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-016-2. Activation volontaire POST /students/me/profile/activate préserve USER, sans bascule auto, puis bascule explicite vers STUDENT', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-act');
  const prevFetch = globalThis.fetch;
  const calledPaths: string[] = [];

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken('jwt-verified-user', 900);

    const activatedUserDto: ApiUserAccountDto = {
      id: 'usr-rep-2',
      fullName: 'Claire Mbarga',
      email: 'claire.rep@org.cm',
      emailVerified: true,
      emailVerifiedAt: '2026-12-30T10:15:00Z',
      grantedRoles: ['USER', 'STUDENT'],
      availableWorkspaces: ['USER', 'STUDENT'],
      activeWorkspace: 'USER',
      activeOrganizationId: null,
      studentProfileId: 'stu-new-2',
      organizationMemberships: [],
      active: true,
      createdAt: '2026-12-30T10:00:00Z',
    };

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calledPaths.push(url);
      if (url.endsWith('/students/me/profile/activate')) {
        return makeJsonResponse(200, {
          studentProfileId: 'stu-new-2',
          newlyActivated: true,
          user: activatedUserDto,
        });
      }
      if (url.endsWith('/auth/workspace/switch')) {
        return makeJsonResponse(200, {
          activeWorkspace: 'STUDENT',
          activeOrganizationId: null,
          user: { ...activatedUserDto, activeWorkspace: 'STUDENT' },
        });
      }
      return makeJsonResponse(404, {});
    }) as typeof fetch;

    const activationRes = await studentApiService.activateStudentProfile();
    assert.equal(activationRes?.newlyActivated, true);
    assert.equal(activationRes?.studentProfileId, 'stu-new-2');
    assert.equal(activationRes?.user.activeWorkspace, 'USER');
    assert.deepEqual(activationRes?.user.grantedRoles, ['USER', 'STUDENT']);

    const sessionMod = await loadSessionManager();
    const uiUserAfterActivation = adaptApiUserAccountToUi(activationRes!.user);
    assert.equal(uiUserAfterActivation.activeWorkspace, 'USER');

    const tab = sessionMod.createSessionCoordinator({
      tabId: 'tab-act',
      capabilities: ENABLED_SF010D_CAPABILITIES,
      runWithLock: env.multiTab.runWithLock,
      createChannel: env.multiTab.createChannel,
    });
    const switched = await tab.switchWorkspace(uiUserAfterActivation, 'STUDENT');
    assert.equal(switched.activeWorkspace, 'STUDENT');
    assert.deepEqual(
      calledPaths.map((u) => new URL(u, 'http://localhost:3000').pathname),
      [
        '/api/v1/students/me/profile/activate',
        '/api/v1/auth/workspace/switch',
      ]
    );
    tab.dispose();
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-016-3 & FE-016-4. getSelectableWorkspaces ne masque jamais USER & X-Organization-Id strictement limité à /organizations/*', async () => {
  const env = installBrowserEnv('XSRF-TOKEN=xsrf-org');
  const prevFetch = globalThis.fetch;
  const capturedOrgHeaders: Array<{ url: string; orgHeader: string | null }> = [];

  try {
    const sessionMod = await loadSessionManager();
    const multiRoleUser: UserAccount = {
      id: 'usr-multi',
      fullName: 'Alain Fokou',
      email: 'alain@org.cm',
      role: 'ORGANIZATION',
      activeWorkspace: 'ORGANIZATION',
      grantedRoles: ['USER', 'STUDENT', 'ORGANIZATION'],
      availableWorkspaces: ['USER', 'STUDENT', 'ORGANIZATION'],
      activeOrganizationId: 'org-1',
      studentProfileId: 'stu-1',
      organizationMemberships: [
        {
          membershipId: 'm-1',
          userId: 'usr-multi',
          organizationId: 'org-1',
          organizationName: 'Fondation Test',
          memberRole: 'OWNER',
          status: 'ACTIVE',
          roleTitle: 'Directeur',
          isPrimaryRepresentative: true,
          joinedAt: '2026-12-01T00:00:00Z',
        },
      ],
      active: true,
      createdAt: '2026-12-01T00:00:00Z',
      lastLoginAt: '2026-12-30T00:00:00Z',
      linkedEntityId: 'org-1',
      emailVerified: true,
      emailVerifiedAt: '2026-12-01T01:00:00Z',
    };

    const selectable = sessionMod.getSelectableWorkspaces(multiRoleUser);
    assert.deepEqual(selectable, ['USER', 'STUDENT', 'ORGANIZATION']);
    assert.equal(selectable.includes('USER'), true);

    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken('jwt-org-scope', 900);

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      capturedOrgHeaders.push({
        url: String(input),
        orgHeader: headers.get('X-Organization-Id'),
      });
      return makeJsonResponse(200, { ok: true });
    }) as typeof fetch;

    await executeHttpRequest({
      method: 'GET',
      path: '/organizations/me',
      organizationId: 'org-1',
    });
    await executeHttpRequest({
      method: 'GET',
      path: '/auth/me',
      organizationId: 'org-1',
    });
    await executeHttpRequest({
      method: 'GET',
      path: '/students/me/profile',
      organizationId: 'org-1',
    });
    await executeHttpRequest({
      method: 'GET',
      path: '/admin/scholarships',
      organizationId: 'org-1',
    });

    assert.equal(capturedOrgHeaders[0]?.orgHeader, 'org-1');
    assert.equal(capturedOrgHeaders[1]?.orgHeader, null);
    assert.equal(capturedOrgHeaders[2]?.orgHeader, null);
    assert.equal(capturedOrgHeaders[3]?.orgHeader, null);
  } finally {
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});
