import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKEND_CAPABILITIES,
  getApiRuntimeConfig,
  resolveApiConfigFromEnv,
  saveApiRuntimeConfig,
} from './apiConfig';
import {
  executeHttpRequest,
  registerUnauthorizedHandler,
  ScholarFindApiError,
} from './httpClient';
import {
  clearAccessToken,
  getAccessToken,
  isAccessTokenExpired,
  setAccessToken,
} from './tokenStore';
import { formatApiErrorForUser } from './errorMessages';
import {
  adminApiService,
  authApiService,
  studentApiService,
} from './services/scholarfindServices';
import { evaluateRouteAccess } from '../components/auth/ProtectedRoute';
import type { ApiAuthResponse, ApiUserAccountDto } from './openapi.types';
import type { UserAccount } from '../types';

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

function installMockBrowserGlobals() {
  const localStorage = new MemoryStorage();
  const sessionStorage = new MemoryStorage();
  const prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = {
    location: { origin: 'http://localhost:3000' },
    localStorage,
    sessionStorage,
  };
  return {
    localStorage,
    sessionStorage,
    restore: () => {
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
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

const SAMPLE_STUDENT_ACCOUNT_DTO: ApiUserAccountDto = {
  id: '00000000-0000-0000-0000-000000000001',
  fullName: 'Amina Ndi',
  email: 'student.demo@scholarfind.cm',
  emailVerified: false,
  emailVerifiedAt: null,
  grantedRoles: ['STUDENT'],
  availableWorkspaces: ['STUDENT'],
  activeWorkspace: 'STUDENT',
  activeOrganizationId: null,
  studentProfileId: '00000000-0000-0000-0000-000000000002',
  organizationMemberships: [],
  active: true,
  createdAt: '2026-12-17T12:48:00Z',
  role: 'STUDENT',
  linkedEntityId: '00000000-0000-0000-0000-000000000002',
};

const SAMPLE_JWT =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTAwMDAtMDAwMC0wMDAwMDAwMDAwMDEifQ.signature';

test('FE-010B-1. tokenStore conserve le JWT uniquement en mémoire, gère l’expiration stricte et ne fuit jamais dans storage', () => {
  const env = installMockBrowserGlobals();
  try {
    clearAccessToken();
    assert.equal(getAccessToken(), null);
    assert.equal(isAccessTokenExpired(), true);

    setAccessToken(SAMPLE_JWT, 900, 1_000_000);
    assert.equal(getAccessToken(1_000_000), SAMPLE_JWT);
    assert.equal(isAccessTokenExpired(1_000_000 + 899_999), false);
    // Expiration exacte à 900s (aligné avec Duration.ZERO côté Spring Boot)
    assert.equal(isAccessTokenExpired(1_000_000 + 900_000), true);
    assert.equal(getAccessToken(1_000_000 + 900_000), null);

    // Aucun jeton dans localStorage ni sessionStorage
    assert.equal(env.localStorage.dumpAll().includes('eyJ'), false);
    assert.equal(env.sessionStorage.dumpAll().includes('eyJ'), false);
    assert.equal(env.localStorage.dumpAll().includes('accessToken'), false);

    clearAccessToken();
    assert.equal(getAccessToken(), null);
  } finally {
    clearAccessToken();
    env.restore();
  }
});

test('FE-010B-2. apiConfig lit VITE_API_MODE/VITE_API_BASE_URL, ne persiste jamais accessToken et expose BACKEND_CAPABILITIES', () => {
  const env = installMockBrowserGlobals();
  try {
    const resolvedMock = resolveApiConfigFromEnv({});
    assert.equal(resolvedMock.mode, 'mock');
    assert.equal(resolvedMock.baseUrl, '/api/v1');

    const resolvedReal = resolveApiConfigFromEnv({
      VITE_API_MODE: 'real',
      VITE_API_BASE_URL: 'http://localhost:28080/api/v1',
    });
    assert.equal(resolvedReal.mode, 'real');
    assert.equal(resolvedReal.baseUrl, 'http://localhost:28080/api/v1');

    // Même si une ancienne version a écrit un accessToken dans localStorage, il est purgé/ignoré
    env.localStorage.setItem(
      'scholarfind_api_runtime_config_v1',
      JSON.stringify({
        mode: 'real',
        baseUrl: '/api/v1',
        accessToken: SAMPLE_JWT,
      })
    );
    const runtime = getApiRuntimeConfig();
    assert.equal('accessToken' in runtime, false);
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    assert.equal(env.localStorage.dumpAll().includes('eyJ'), false);
    assert.equal(env.localStorage.dumpAll().includes('accessToken'), false);

    // Vérification stricte des capacités par lot backend (LOT 1 : SF-010B/C/D + SF-016 actifs ; denyAll verrouillés)
    assert.equal(BACKEND_CAPABILITIES.authRegister, true);
    assert.equal(BACKEND_CAPABILITIES.authGenericRegister, true);
    assert.equal(BACKEND_CAPABILITIES.authLogin, true);
    assert.equal(BACKEND_CAPABILITIES.authMe, true);
    assert.equal(BACKEND_CAPABILITIES.emailVerification, true);
    assert.equal(BACKEND_CAPABILITIES.passwordReset, true);
    assert.equal(BACKEND_CAPABILITIES.sessionRefresh, true);
    assert.equal(BACKEND_CAPABILITIES.serverLogout, true);
    assert.equal(BACKEND_CAPABILITIES.workspaceSwitch, true);
    assert.equal(BACKEND_CAPABILITIES.studentProfileActivation, true);
    assert.equal(BACKEND_CAPABILITIES.partnershipRequests, false);
    assert.equal(BACKEND_CAPABILITIES.adminGovernanceAndBilling, false);
  } finally {
    env.restore();
  }
});

test('FE-010B-3. Inscription réussie (201) + GET /auth/me : payload strict, credentials include, zéro fuite JWT', async () => {
  const env = installMockBrowserGlobals();
  const prevFetch = globalThis.fetch;
  const calls: Array<{ url: string; init?: RequestInit }> = [];

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    // Un ancien jeton ne doit pas être envoyé sur /auth/register/student
    setAccessToken('eyJ.stale.token', 900);

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, init });
      if (url.endsWith('/api/v1/auth/register/student')) {
        const authRes: ApiAuthResponse = {
          accessToken: SAMPLE_JWT,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: SAMPLE_STUDENT_ACCOUNT_DTO,
        };
        return makeJsonResponse(201, authRes);
      }
      if (url.endsWith('/api/v1/auth/me')) {
        return makeJsonResponse(200, SAMPLE_STUDENT_ACCOUNT_DTO);
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    const regResponse = await authApiService.registerPublicStudent({
      firstName: 'Amina',
      lastName: 'Ndi',
      email: 'student.demo@scholarfind.cm',
      password: 'ExamplePass#2026!',
      termsAccepted: true,
      privacyNoticeAcknowledged: true,
    });

    assert.ok(regResponse);
    assert.equal(regResponse.accessToken, SAMPLE_JWT);
    assert.equal(regResponse.expiresIn, 900);
    assert.equal(regResponse.user.emailVerified, false);

    // Vérifier l'appel HTTP /register/student
    assert.equal(calls.length, 1);
    assert.equal(calls[0].init?.method, 'POST');
    assert.equal(calls[0].init?.credentials, 'include');
    const regHeaders = calls[0].init?.headers as Record<string, string>;
    assert.equal(regHeaders['Content-Type'], 'application/json');
    assert.equal(regHeaders['Authorization'], undefined);
    const sentBody = JSON.parse(String(calls[0].init?.body));
    assert.equal(sentBody.termsAccepted, true);
    assert.equal(sentBody.privacyNoticeAcknowledged, true);
    assert.equal('role' in sentBody, false);
    assert.equal('nationality' in sentBody, false);

    // Stockage mémoire + appel /auth/me
    setAccessToken(regResponse.accessToken, regResponse.expiresIn);
    const me = await authApiService.getCurrentUser();
    assert.ok(me);
    assert.equal(me.id, SAMPLE_STUDENT_ACCOUNT_DTO.id);
    assert.deepEqual(me.grantedRoles, ['STUDENT']);
    assert.equal(me.activeWorkspace, 'STUDENT');

    const meHeaders = calls[1].init?.headers as Record<string, string>;
    assert.equal(meHeaders['Authorization'], `Bearer ${SAMPLE_JWT}`);
    assert.equal(calls[1].init?.credentials, 'include');

    // Zéro fuite dans localStorage / sessionStorage
    assert.equal(env.localStorage.dumpAll().includes(SAMPLE_JWT), false);
    assert.equal(env.sessionStorage.dumpAll().includes(SAMPLE_JWT), false);
    assert.equal(env.localStorage.dumpAll().includes('sf_refresh'), false);
  } finally {
    globalThis.fetch = prevFetch;
    clearAccessToken();
    env.restore();
  }
});

test('FE-010B-4. Email déjà utilisé (409 CONFLICT) : erreur explicite sans token ni bascule mock', async () => {
  const env = installMockBrowserGlobals();
  const prevFetch = globalThis.fetch;
  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    clearAccessToken();

    globalThis.fetch = (async () =>
      makeJsonResponse(409, {
        timestamp: '2026-12-17T12:48:10Z',
        status: 409,
        error: 'Conflict',
        message: 'An account with this email already exists',
        path: '/api/v1/auth/register/student',
        code: 'CONFLICT',
        traceId: 'trace-409',
      })) as typeof fetch;

    await assert.rejects(
      () =>
        authApiService.registerPublicStudent({
          firstName: 'Amina',
          lastName: 'Ndi',
          email: 'student.demo@scholarfind.cm',
          password: 'ExamplePass#2026!',
          termsAccepted: true,
          privacyNoticeAcknowledged: true,
        }),
      (err: unknown) => {
        assert.ok(err instanceof ScholarFindApiError);
        assert.equal(err.status, 409);
        assert.equal(err.code, 'CONFLICT');
        const formatted = formatApiErrorForUser(err);
        assert.match(formatted.message, /existe déjà/i);
        return true;
      }
    );

    assert.equal(getAccessToken(), null);
  } finally {
    globalThis.fetch = prevFetch;
    clearAccessToken();
    env.restore();
  }
});

test('FE-010B-5. Connexion réussie (200) et identifiants incorrects (401 INVALID_CREDENTIALS)', async () => {
  const env = installMockBrowserGlobals();
  const prevFetch = globalThis.fetch;
  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    clearAccessToken();

    // 5a. Identifiants incorrects -> 401 INVALID_CREDENTIALS
    globalThis.fetch = (async () =>
      makeJsonResponse(401, {
        timestamp: '2026-12-17T12:49:12Z',
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid email or password',
        path: '/api/v1/auth/login',
        code: 'INVALID_CREDENTIALS',
        traceId: 'trace-401-login',
      })) as typeof fetch;

    await assert.rejects(
      () =>
        authApiService.loginUser({
          email: 'student.demo@scholarfind.cm',
          password: 'WrongPassword!',
        }),
      (err: unknown) => {
        assert.ok(err instanceof ScholarFindApiError);
        assert.equal(err.status, 401);
        assert.equal(err.code, 'INVALID_CREDENTIALS');
        const formatted = formatApiErrorForUser(err);
        assert.match(formatted.message, /Email ou mot de passe incorrect/i);
        return true;
      }
    );
    assert.equal(getAccessToken(), null);

    // 5b. Connexion réussie -> 200 OK
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      assert.equal(headers['Authorization'], undefined);
      assert.equal(init?.credentials, 'include');
      const authRes: ApiAuthResponse = {
        accessToken: SAMPLE_JWT,
        tokenType: 'Bearer',
        expiresIn: 900,
        user: SAMPLE_STUDENT_ACCOUNT_DTO,
      };
      return makeJsonResponse(200, authRes);
    }) as typeof fetch;

    const loginRes = await authApiService.loginUser({
      email: 'student.demo@scholarfind.cm',
      password: 'ExamplePass#2026!',
    });
    assert.ok(loginRes);
    assert.equal(loginRes.accessToken, SAMPLE_JWT);
    assert.equal(loginRes.user.activeWorkspace, 'STUDENT');
  } finally {
    globalThis.fetch = prevFetch;
    clearAccessToken();
    env.restore();
  }
});

test('FE-010B-6. JWT expiré (401 AUTHENTICATION_REQUIRED sur /auth/me) : purge mémoire + callback onUnauthorized', async () => {
  const env = installMockBrowserGlobals();
  const prevFetch = globalThis.fetch;
  let unauthorizedTriggered = false;
  const unregister = registerUnauthorizedHandler(() => {
    unauthorizedTriggered = true;
  });

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken(SAMPLE_JWT, 900);

    globalThis.fetch = (async () =>
      makeJsonResponse(401, {
        timestamp: '2026-12-17T13:05:00Z',
        status: 401,
        error: 'Unauthorized',
        message: 'Authentication is required',
        path: '/api/v1/auth/me',
        code: 'AUTHENTICATION_REQUIRED',
        traceId: 'trace-401-me',
      })) as typeof fetch;

    await assert.rejects(
      () => authApiService.getCurrentUser(),
      (err: unknown) => {
        assert.ok(err instanceof ScholarFindApiError);
        assert.equal(err.status, 401);
        assert.equal(err.code, 'AUTHENTICATION_REQUIRED');
        const formatted = formatApiErrorForUser(err);
        assert.match(formatted.message, /session.*expiré|reconnecter/i);
        return true;
      }
    );

    assert.equal(getAccessToken(), null);
    assert.equal(unauthorizedTriggered, true);
  } finally {
    unregister();
    globalThis.fetch = prevFetch;
    clearAccessToken();
    env.restore();
  }
});

test('FE-010B-7. Limitation des tentatives (429 + Retry-After), erreurs 400/403/415/500 et backend indisponible', async () => {
  const env = installMockBrowserGlobals();
  const prevFetch = globalThis.fetch;

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });

    // 429 avec Retry-After
    globalThis.fetch = (async () =>
      makeJsonResponse(
        429,
        {
          status: 429,
          error: 'Too Many Requests',
          message: 'Too many authentication attempts',
          path: '/api/v1/auth/login',
          code: 'TOO_MANY_REQUESTS',
        },
        { 'Retry-After': '45' }
      )) as typeof fetch;

    await assert.rejects(
      () => authApiService.loginUser({ email: 'a@b.cm', password: 'Password1!' }),
      (err: unknown) => {
        assert.ok(err instanceof ScholarFindApiError);
        assert.equal(err.status, 429);
        assert.equal(err.retryAfterSeconds, 45);
        const formatted = formatApiErrorForUser(err);
        assert.match(formatted.message, /45/);
        return true;
      }
    );

    // 400 avec validationErrors[] + message global
    const err400 = new ScholarFindApiError({
      status: 400,
      path: '/api/v1/auth/register/student',
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      validationErrors: [{ field: 'email', reason: 'must be a well-formed email address' }],
    });
    const formatted400 = formatApiErrorForUser(err400);
    assert.equal(Boolean(formatted400.fieldErrors.email), true);

    // 403, 415, 500
    const formatted403 = formatApiErrorForUser(
      new ScholarFindApiError({
        status: 403,
        path: '/api/v1/auth/login',
        code: 'ACCESS_DENIED',
        message: 'Access denied',
      })
    );
    assert.match(formatted403.message, /refusé|autorisé/i);

    const formatted415 = formatApiErrorForUser(
      new ScholarFindApiError({
        status: 415,
        path: '/api/v1/auth/login',
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Unsupported Media Type',
      })
    );
    assert.match(formatted415.message, /format|JSON/i);

    const formatted500 = formatApiErrorForUser(
      new ScholarFindApiError({
        status: 500,
        path: '/api/v1/auth/login',
        code: 'INTERNAL_ERROR',
        message: 'java.sql.SQLException: secret internal details',
      })
    );
    // Ne doit jamais exposer de trace Java/SQL
    assert.equal(formatted500.message.includes('SQLException'), false);

    // Backend indisponible (erreur réseau) -> zéro bascule mock
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;

    await assert.rejects(
      () => executeHttpRequest({ method: 'GET', path: '/auth/me' }),
      (err: unknown) => {
        assert.ok(err instanceof ScholarFindApiError);
        assert.equal(err.code, 'BACKEND_UNREACHABLE');
        assert.equal(err.isNetworkError, true);
        return true;
      }
    );
  } finally {
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010B-8. Garde-fous backend verrouillés : zéro appel fetch vers les endpoints denyAll (SF-080/SF-120) en mode real', async () => {
  const env = installMockBrowserGlobals();
  const prevFetch = globalThis.fetch;
  let fetchCallCount = 0;

  try {
    assert.equal(BACKEND_CAPABILITIES.sessionRefresh, true);
    assert.equal(BACKEND_CAPABILITIES.serverLogout, true);
    assert.equal(BACKEND_CAPABILITIES.workspaceSwitch, true);
    assert.equal(BACKEND_CAPABILITIES.authGenericRegister, true);
    assert.equal(BACKEND_CAPABILITIES.studentProfileActivation, true);
    assert.equal(BACKEND_CAPABILITIES.partnershipRequests, false);
    assert.equal(BACKEND_CAPABILITIES.adminGovernanceAndBilling, false);

    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    globalThis.fetch = (async () => {
      fetchCallCount += 1;
      return makeJsonResponse(200, {});
    }) as typeof fetch;

    const blockedCalls: Array<() => Promise<unknown>> = [
      () => studentApiService.listMyPartnershipRequests(),
      () => adminApiService.getAuditLogs(),
      () => adminApiService.listAllUsers(),
    ];

    for (const call of blockedCalls) {
      await assert.rejects(call, (err: unknown) => {
        assert.ok(err instanceof ScholarFindApiError);
        assert.equal(err.code, 'FEATURE_NOT_AVAILABLE_YET');
        return true;
      });
    }

    assert.equal(fetchCallCount, 0);
  } finally {
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010B-9. Protection des routes (evaluateRouteAccess) : unauthenticated, permissions insuffisantes et isolation activeWorkspace', () => {
  const studentOnly: UserAccount = {
    id: 'u-1',
    fullName: 'Amina Ndi',
    email: 'amina@scholarfind.cm',
    role: 'STUDENT',
    activeWorkspace: 'STUDENT',
    grantedRoles: ['STUDENT'],
    availableWorkspaces: ['STUDENT'],
    activeOrganizationId: null,
    studentProfileId: 's-1',
    organizationMemberships: [],
    active: true,
    createdAt: '2026-12-17T12:00:00Z',
    lastLoginAt: '2026-12-17T12:00:00Z',
    linkedEntityId: 's-1',
    emailVerified: false,
    emailVerifiedAt: null,
  };

  const dualStudentAdminInStudentSpace: UserAccount = {
    ...studentOnly,
    grantedRoles: ['STUDENT', 'ADMIN'],
    availableWorkspaces: ['STUDENT', 'ADMIN'],
    activeWorkspace: 'STUDENT',
  };

  // Mode mock : accès démo préservé
  assert.equal(
    evaluateRouteAccess({
      apiMode: 'mock',
      isAuthenticated: false,
      user: null,
      requiredWorkspace: 'ADMIN',
    }).decision,
    'ALLOW'
  );

  // Mode real non connecté -> redirection /connexion
  assert.equal(
    evaluateRouteAccess({
      apiMode: 'real',
      isAuthenticated: false,
      user: null,
      requiredWorkspace: 'STUDENT',
    }).decision,
    'REDIRECT_LOGIN'
  );

  // Mode real STUDENT -> /etudiant autorisé, /admin refusé
  assert.equal(
    evaluateRouteAccess({
      apiMode: 'real',
      isAuthenticated: true,
      user: studentOnly,
      requiredWorkspace: 'STUDENT',
    }).decision,
    'ALLOW'
  );
  assert.equal(
    evaluateRouteAccess({
      apiMode: 'real',
      isAuthenticated: true,
      user: studentOnly,
      requiredWorkspace: 'ADMIN',
    }).decision,
    'FORBIDDEN'
  );

  // Mode real STUDENT+ADMIN avec activeWorkspace=STUDENT -> /admin refusé (pas d'escalade implicite)
  assert.equal(
    evaluateRouteAccess({
      apiMode: 'real',
      isAuthenticated: true,
      user: dualStudentAdminInStudentSpace,
      requiredWorkspace: 'ADMIN',
    }).decision,
    'FORBIDDEN'
  );
});
