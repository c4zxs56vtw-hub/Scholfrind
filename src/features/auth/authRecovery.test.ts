import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKEND_CAPABILITIES,
  saveApiRuntimeConfig,
} from '../../api/apiConfig';
import {
  executeHttpRequest,
  registerUnauthorizedHandler,
  ScholarFindApiError,
} from '../../api/httpClient';
import { authApiService } from '../../api/services/scholarfindServices';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '../../api/tokenStore';
import type { UserAccount } from '../../types';

/**
 * FE-010C — GATE B (TESTS RED)
 *
 * Couvre les 6 axes :
 * A. Vérification email
 * B. Renvoi du lien
 * C. Mot de passe oublié
 * D. Réinitialisation du mot de passe
 * E. Client HTTP (202 JSON, 202 sans corps, 204 sans corps, Retry-After, endpoints publics)
 * F. Sécurité & isolation stricte mock / real
 *
 * Aucun appel au backend réel n'est déclenché : tous les tests utilisent des modules purs
 * ou un `fetch` mocké isolé.
 */

type RecoveryLogicModule = {
  DEFAULT_RESEND_COOLDOWN_SECONDS: number;
  GENERIC_FORGOT_PASSWORD_MESSAGE: string;
  GENERIC_RESEND_VERIFICATION_MESSAGE: string;
  maskEmailAddress: (email: string) => string;
  extractAndSanitizeTokenFromSearch: (
    search: string,
    pathname: string
  ) => { token: string | null; cleanUrl: string; hadToken: boolean };
  validateEmailInput: (email: string) => { valid: boolean; error?: string };
  validatePasswordResetForm: (input: {
    newPassword: string;
    confirmPassword: string;
  }) => { valid: boolean; fieldErrors: { newPassword?: string; confirmPassword?: string }; error?: string };
  computeCooldownRemainingSeconds: (cooldownUntilMs: number | null, nowMs?: number) => number;
  resolveNextCooldownSeconds: (retryAfterSeconds?: number, defaultSeconds?: number) => number;
  createInitialEmailVerificationState: (token: string | null) => {
    status: 'TOKEN_MISSING' | 'TOKEN_RECEIVED';
    token: string | null;
    autoConsumed: boolean;
  };
  createSingleFlightGuard: () => {
    tryAcquire: () => boolean;
    release: () => void;
    isPending: () => boolean;
  };
  classifyRecoveryTokenError: (error: unknown) => {
    state:
      | 'EXPIRED'
      | 'INVALID'
      | 'ALREADY_USED'
      | 'RATE_LIMITED'
      | 'SERVICE_UNAVAILABLE'
      | 'GENERIC_ERROR';
    message: string;
    retryAfterSeconds?: number;
  };
  resolvePostEmailVerificationOutcome: (input: {
    hasActiveSession: boolean;
    currentUser: UserAccount | null;
    emailVerifiedAt: string;
  }) => {
    shouldRefreshAuthMe: boolean;
    autoAuthenticated: boolean;
    updatedUser: UserAccount | null;
    primaryCtaPath: string;
    hideVerificationBanner: boolean;
  };
  finalizePasswordResetSession: (input: {
    clearToken: () => void;
  }) => {
    clearedMemorySession: boolean;
    autoReauthenticated: boolean;
    sessionsRevokedNotice: string;
    confirmationTitle: string;
    loginPath: string;
  };
  resolveMockRecoveryTokenScenario: (token: string) => {
    outcome: 'SUCCESS' | 'EXPIRED' | 'INVALID' | 'ALREADY_USED' | 'RATE_LIMITED' | 'SERVICE_UNAVAILABLE';
    isMockSimulation: true;
    retryAfterSeconds?: number;
  };
  sanitizeForSafeLogging: (raw: string) => string;
  SF010C_PUBLIC_HTTP_POLICY: {
    skipAuthHeader: true;
    skipUnauthorizedHandler: true;
  };
};

async function loadRecoveryLogic(): Promise<RecoveryLogicModule> {
  // Chargement dynamique volontaire en GATE B afin que chaque test échoue individuellement en RED
  const modPath = './authRecoveryLogic';
  return (await import(modPath)) as RecoveryLogicModule;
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

function installMockBrowserEnv() {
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

const SAMPLE_UNVERIFIED_STUDENT: UserAccount = {
  id: 'usr-e2e-1',
  fullName: 'Nadine Kamga',
  email: 'nadine.kamga@scholarfind.cm',
  role: 'STUDENT',
  activeWorkspace: 'STUDENT',
  grantedRoles: ['STUDENT'],
  availableWorkspaces: ['STUDENT'],
  activeOrganizationId: null,
  studentProfileId: 'stu-e2e-1',
  organizationMemberships: [],
  active: true,
  createdAt: '2026-12-17T12:00:00Z',
  lastLoginAt: '2026-12-17T12:00:00Z',
  linkedEntityId: 'stu-e2e-1',
  emailVerified: false,
  emailVerifiedAt: null,
};

// ============================================================================
// SECTION A — VÉRIFICATION EMAIL
// ============================================================================

test('FE-010C-A1. Extraction du jeton depuis URL, jeton absent et nettoyage immédiat de l’URL', async () => {
  const logic = await loadRecoveryLogic();

  const extracted = logic.extractAndSanitizeTokenFromSearch(
    '?token=verif_secret_abc123&source=mail',
    '/verification-email'
  );
  assert.equal(extracted.token, 'verif_secret_abc123');
  assert.equal(extracted.hadToken, true);
  assert.equal(extracted.cleanUrl, '/verification-email?source=mail');
  assert.equal(extracted.cleanUrl.includes('verif_secret_abc123'), false);

  const missing = logic.extractAndSanitizeTokenFromSearch('', '/verification-email');
  assert.equal(missing.token, null);
  assert.equal(missing.hadToken, false);
  assert.equal(missing.cleanUrl, '/verification-email');

  const blank = logic.extractAndSanitizeTokenFromSearch('?token=%20%20', '/verification-email');
  assert.equal(blank.token, null);
  assert.equal(blank.hadToken, true);
  assert.equal(blank.cleanUrl, '/verification-email');
});

test('FE-010C-A2. Classification des erreurs de jeton : invalide, expiré, déjà utilisé, 429 Retry-After et service indisponible', async () => {
  const logic = await loadRecoveryLogic();

  const expired = logic.classifyRecoveryTokenError(
    new ScholarFindApiError({
      status: 400,
      path: '/api/v1/auth/verify-email',
      code: 'TOKEN_EXPIRED',
      message: 'Verification token has expired',
    })
  );
  assert.equal(expired.state, 'EXPIRED');

  const invalid = logic.classifyRecoveryTokenError(
    new ScholarFindApiError({
      status: 400,
      path: '/api/v1/auth/verify-email',
      code: 'VALIDATION_ERROR',
      message: 'Invalid verification token',
    })
  );
  assert.equal(invalid.state, 'INVALID');

  const used = logic.classifyRecoveryTokenError(
    new ScholarFindApiError({
      status: 409,
      path: '/api/v1/auth/verify-email',
      code: 'CONFLICT',
      message: 'Verification token already used',
    })
  );
  assert.equal(used.state, 'ALREADY_USED');

  const rateLimited = logic.classifyRecoveryTokenError(
    new ScholarFindApiError({
      status: 429,
      path: '/api/v1/auth/verify-email',
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests',
      retryAfterSeconds: 45,
    })
  );
  assert.equal(rateLimited.state, 'RATE_LIMITED');
  assert.equal(rateLimited.retryAfterSeconds, 45);

  const unavailable = logic.classifyRecoveryTokenError(
    new ScholarFindApiError({
      status: 503,
      path: '/api/v1/auth/verify-email',
      code: 'BACKEND_UNREACHABLE',
      message: 'Network error',
      isNetworkError: true,
    })
  );
  assert.equal(unavailable.state, 'SERVICE_UNAVAILABLE');
});

test('FE-010C-A3. Confirmation explicite requise (zéro auto-consommation au montage) et verrou anti-double soumission', async () => {
  const logic = await loadRecoveryLogic();

  const initialWithToken = logic.createInitialEmailVerificationState('tok_explicit_123');
  assert.equal(initialWithToken.status, 'TOKEN_RECEIVED');
  assert.equal(initialWithToken.autoConsumed, false);

  const initialWithoutToken = logic.createInitialEmailVerificationState(null);
  assert.equal(initialWithoutToken.status, 'TOKEN_MISSING');
  assert.equal(initialWithoutToken.autoConsumed, false);

  const guard = logic.createSingleFlightGuard();
  assert.equal(guard.tryAcquire(), true);
  assert.equal(guard.isPending(), true);
  // Deuxième clic / StrictMode bloqué
  assert.equal(guard.tryAcquire(), false);
  guard.release();
  assert.equal(guard.isPending(), false);
  assert.equal(guard.tryAcquire(), true);
});

test('FE-010C-A4. Actualisation emailVerified avec conservation session existante et absence d’auto-connexion visiteur', async () => {
  const logic = await loadRecoveryLogic();
  const verifiedAt = '2026-12-17T18:00:00Z';

  // Cas 1 : utilisateur déjà connecté -> conservation session + rafraîchissement /auth/me + suppression bannière
  const withSession = logic.resolvePostEmailVerificationOutcome({
    hasActiveSession: true,
    currentUser: SAMPLE_UNVERIFIED_STUDENT,
    emailVerifiedAt: verifiedAt,
  });
  assert.equal(withSession.shouldRefreshAuthMe, true);
  assert.equal(withSession.autoAuthenticated, false);
  assert.equal(withSession.hideVerificationBanner, true);
  assert.equal(withSession.updatedUser?.emailVerified, true);
  assert.equal(withSession.updatedUser?.emailVerifiedAt, verifiedAt);
  assert.equal(withSession.primaryCtaPath, '/etudiant/tableau-de-bord');

  // Cas 2 : visiteur non connecté -> JAMAIS d'authentification automatique
  const guestOutcome = logic.resolvePostEmailVerificationOutcome({
    hasActiveSession: false,
    currentUser: null,
    emailVerifiedAt: verifiedAt,
  });
  assert.equal(guestOutcome.shouldRefreshAuthMe, false);
  assert.equal(guestOutcome.autoAuthenticated, false);
  assert.equal(guestOutcome.updatedUser, null);
  assert.equal(guestOutcome.primaryCtaPath, '/connexion');
});

test('FE-010C-A5. Masquage partiel sécurisé de l’adresse email affichée après inscription', async () => {
  const logic = await loadRecoveryLogic();

  assert.equal(logic.maskEmailAddress('nadine.kamga@scholarfind.cm'), 'n***a@scholarfind.cm');
  assert.equal(logic.maskEmailAddress('ab@univ.cm'), 'a*@univ.cm');
  assert.equal(logic.maskEmailAddress('a@univ.cm'), '*@univ.cm');
  assert.equal(logic.maskEmailAddress(''), '');
});

// ============================================================================
// SECTION B — RENVOI DU LIEN DE VÉRIFICATION
// ============================================================================

test('FE-010C-B1. Validation email et réponse générique anti-énumération sur renvoi du lien', async () => {
  const logic = await loadRecoveryLogic();

  assert.equal(logic.validateEmailInput('').valid, false);
  assert.equal(logic.validateEmailInput('not-an-email').valid, false);
  assert.equal(logic.validateEmailInput('  nadine.kamga@scholarfind.cm ').valid, true);
  assert.match(logic.GENERIC_RESEND_VERIFICATION_MESSAGE, /si un compte|si cette adresse/i);
});

test('FE-010C-B2. Compte à rebours configurable 60 s, respect de Retry-After et blocage des soumissions multiples', async () => {
  const logic = await loadRecoveryLogic();

  assert.equal(logic.DEFAULT_RESEND_COOLDOWN_SECONDS, 60);
  assert.equal(logic.resolveNextCooldownSeconds(undefined), 60);
  assert.equal(logic.resolveNextCooldownSeconds(90), 90);
  assert.equal(logic.resolveNextCooldownSeconds(30, 60), 60);

  const now = 1_700_000_000_000;
  assert.equal(logic.computeCooldownRemainingSeconds(now + 60_000, now), 60);
  assert.equal(logic.computeCooldownRemainingSeconds(now + 14_200, now), 15);
  assert.equal(logic.computeCooldownRemainingSeconds(now - 500, now), 0);
  assert.equal(logic.computeCooldownRemainingSeconds(null, now), 0);
});

// ============================================================================
// SECTION C — MOT DE PASSE OUBLIÉ
// ============================================================================

test('FE-010C-C1. Mot de passe oublié : message générique anti-énumération exact et gestion erreur réseau', async () => {
  const logic = await loadRecoveryLogic();

  assert.equal(
    logic.GENERIC_FORGOT_PASSWORD_MESSAGE,
    'Si un compte est associé à cette adresse, vous recevrez un email contenant les instructions pour réinitialiser votre mot de passe.'
  );

  const netErr = logic.classifyRecoveryTokenError(
    new ScholarFindApiError({
      status: 503,
      path: '/api/v1/auth/password/forgot',
      code: 'BACKEND_UNREACHABLE',
      message: 'Failed to fetch',
      isNetworkError: true,
    })
  );
  assert.equal(netErr.state, 'SERVICE_UNAVAILABLE');
});

test('FE-010C-C2. POST /auth/password/forgot : HTTP 202 sans corps accepté sans erreur JSON', async () => {
  const env = installMockBrowserEnv();
  const prevFetch = globalThis.fetch;
  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    globalThis.fetch = (async () => new Response(null, { status: 202 })) as typeof fetch;

    const result = await executeHttpRequest<void>({
      method: 'POST',
      path: '/auth/password/forgot',
      body: { email: 'nadine.kamga@scholarfind.cm' },
      skipAuthHeader: true,
      skipUnauthorizedHandler: true,
    });

    // Un 202 sans corps doit retourner undefined (jamais null ni exception JSON)
    assert.equal(result, undefined);
  } finally {
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

// ============================================================================
// SECTION D — RÉINITIALISATION DU MOT DE PASSE
// ============================================================================

test('FE-010C-D1. Validation du nouveau mot de passe et correspondance stricte de la confirmation', async () => {
  const logic = await loadRecoveryLogic();

  const tooShort = logic.validatePasswordResetForm({
    newPassword: 'Ab1!',
    confirmPassword: 'Ab1!',
  });
  assert.equal(tooShort.valid, false);
  assert.ok(tooShort.fieldErrors.newPassword);

  const mismatch = logic.validatePasswordResetForm({
    newPassword: 'StrongPass#2026!',
    confirmPassword: 'OtherPass#2026!',
  });
  assert.equal(mismatch.valid, false);
  assert.ok(mismatch.fieldErrors.confirmPassword);

  const ok = logic.validatePasswordResetForm({
    newPassword: 'StrongPass#2026!',
    confirmPassword: 'StrongPass#2026!',
  });
  assert.equal(ok.valid, true);
});

test('FE-010C-D2. Réinitialisation mot de passe : HTTP 204 sans corps et jeton invalide/expiré (400)', async () => {
  const logic = await loadRecoveryLogic();
  const env = installMockBrowserEnv();
  const prevFetch = globalThis.fetch;
  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;

    const res204 = await executeHttpRequest<void>({
      method: 'POST',
      path: '/auth/password/reset',
      body: { token: 'reset_tok_valid', newPassword: 'StrongPass#2026!' },
      skipAuthHeader: true,
      skipUnauthorizedHandler: true,
    });
    assert.equal(res204, undefined);

    const errExpired = logic.classifyRecoveryTokenError(
      new ScholarFindApiError({
        status: 400,
        path: '/api/v1/auth/password/reset',
        code: 'VALIDATION_ERROR',
        message: 'Password reset token is invalid or expired',
      })
    );
    assert.equal(errExpired.state === 'EXPIRED' || errExpired.state === 'INVALID', true);
  } finally {
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010C-D3. Après reset réussi : purge mémoire tokenStore, mention révocation sessions, retour /connexion sans auto-reconnexion', async () => {
  const logic = await loadRecoveryLogic();
  setAccessToken('eyJhbGciOiJSUzI1NiJ9.payload.sig', 900);
  assert.ok(getAccessToken());

  const summary = logic.finalizePasswordResetSession({
    clearToken: clearAccessToken,
  });

  assert.equal(getAccessToken(), null);
  assert.equal(summary.clearedMemorySession, true);
  assert.equal(summary.autoReauthenticated, false);
  assert.equal(summary.confirmationTitle, 'Votre mot de passe a été modifié avec succès');
  assert.match(summary.sessionsRevokedNotice, /sessions.*révoquées/i);
  assert.equal(summary.loginPath, '/connexion');
});

// ============================================================================
// SECTION E — CLIENT HTTP (202 JSON, 202 VIDE, 204 VIDE, RETRY-AFTER, PUBLIC)
// ============================================================================

test('FE-010C-E1. Client HTTP gère 202 avec JSON, 202 sans corps, 204 sans corps et Retry-After sur 429', async () => {
  const env = installMockBrowserEnv();
  const prevFetch = globalThis.fetch;
  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });

    // 202 avec JSON (GenericAcceptedResponse)
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ message: 'Accepted' }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const res202Json = await executeHttpRequest<{ message: string }>({
      method: 'POST',
      path: '/auth/resend-verification',
      body: { email: 'nadine@scholarfind.cm' },
      skipAuthHeader: true,
    });
    assert.equal(res202Json?.message, 'Accepted');

    // 202 sans corps -> undefined (sans crash JSON)
    globalThis.fetch = (async () => new Response('', { status: 202 })) as typeof fetch;
    const res202Empty = await executeHttpRequest<void>({
      method: 'POST',
      path: '/auth/password/forgot',
      body: { email: 'nadine@scholarfind.cm' },
      skipAuthHeader: true,
    });
    assert.equal(res202Empty, undefined);

    // 204 sans corps -> undefined
    globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;
    const res204 = await executeHttpRequest<void>({
      method: 'POST',
      path: '/auth/password/reset',
      body: { token: 't', newPassword: 'StrongPass#2026!' },
      skipAuthHeader: true,
    });
    assert.equal(res204, undefined);

    // 429 + Retry-After
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ status: 429, code: 'TOO_MANY_REQUESTS', message: 'Rate limited' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Retry-After': '60' },
      })) as typeof fetch;
    await assert.rejects(
      () =>
        executeHttpRequest({
          method: 'POST',
          path: '/auth/resend-verification',
          body: { email: 'nadine@scholarfind.cm' },
          skipAuthHeader: true,
        }),
      (err: unknown) => {
        assert.ok(err instanceof ScholarFindApiError);
        assert.equal(err.status, 429);
        assert.equal(err.retryAfterSeconds, 60);
        return true;
      }
    );
  } finally {
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010C-E2. Endpoints publics SF-010C : aucun header Authorization et aucune purge injustifiée de la session active', async () => {
  const logic = await loadRecoveryLogic();
  const env = installMockBrowserEnv();
  const prevFetch = globalThis.fetch;
  let unauthorizedCalled = false;
  const unregister = registerUnauthorizedHandler(() => {
    unauthorizedCalled = true;
  });

  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    const activeJwt = 'eyJhbGciOiJSUzI1NiJ9.active_session.sig';
    setAccessToken(activeJwt, 900);

    assert.equal(logic.SF010C_PUBLIC_HTTP_POLICY.skipAuthHeader, true);
    assert.equal(logic.SF010C_PUBLIC_HTTP_POLICY.skipUnauthorizedHandler, true);

    const capturedAuthHeaders: Array<string | undefined> = [];
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      capturedAuthHeaders.push(headers['Authorization']);
      return new Response(JSON.stringify({ status: 401, code: 'INVALID_TOKEN', message: 'Rejected' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    await assert.rejects(() =>
      executeHttpRequest({
        method: 'POST',
        path: '/auth/verify-email',
        body: { token: 'bad_tok' },
        ...logic.SF010C_PUBLIC_HTTP_POLICY,
      })
    );

    // Aucun header Authorization envoyé et session active intacte (non purgée)
    assert.deepEqual(capturedAuthHeaders, [undefined]);
    assert.equal(unauthorizedCalled, false);
    assert.equal(getAccessToken(), activeJwt);
  } finally {
    unregister();
    clearAccessToken();
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

// ============================================================================
// SECTION F — SÉCURITÉ & ISOLATION STRICTE MOCK / REAL
// ============================================================================

test('FE-010C-F1. Sécurité : zéro jeton/mot de passe dans localStorage, sessionStorage et les logs', async () => {
  const logic = await loadRecoveryLogic();
  const env = installMockBrowserEnv();
  try {
    const rawToken = 'reset_token_top_secret_987654';
    const extracted = logic.extractAndSanitizeTokenFromSearch(
      `?token=${rawToken}`,
      '/reinitialiser-mot-de-passe'
    );
    assert.equal(extracted.token, rawToken);
    assert.equal(extracted.cleanUrl, '/reinitialiser-mot-de-passe');

    // Aucune persistance dans localStorage ni sessionStorage
    assert.equal(env.localStorage.dumpAll().includes(rawToken), false);
    assert.equal(env.sessionStorage.dumpAll().includes(rawToken), false);

    // Assainissement de journaux : masque tout token ou Bearer JWT
    const safeLog = logic.sanitizeForSafeLogging(
      `url=/verification-email?token=${rawToken} Authorization=Bearer eyJhbGciOiJSUzI1NiJ9.abc.def`
    );
    assert.equal(safeLog.includes(rawToken), false);
    assert.equal(safeLog.includes('eyJhbGci'), false);
  } finally {
    env.restore();
  }
});

test('FE-010C-F2. Isolation mock/real : 0 fetch en mock, intégration active des 4 endpoints SF-010C en real (SF-010D verrouillé)', async () => {
  const logic = await loadRecoveryLogic();
  const env = installMockBrowserEnv();
  const prevFetch = globalThis.fetch;
  const realCalls: Array<{ url: string; authHeader?: string }> = [];

  try {
    // 1. Capacités backend synchronisées (LOT 1 : SF-010C, SF-010D & SF-016 actifs ; denyAll verrouillés)
    assert.equal(BACKEND_CAPABILITIES.emailVerification, true);
    assert.equal(BACKEND_CAPABILITIES.passwordReset, true);
    assert.equal(BACKEND_CAPABILITIES.sessionRefresh, true);
    assert.equal(BACKEND_CAPABILITIES.serverLogout, true);
    assert.equal(BACKEND_CAPABILITIES.workspaceSwitch, true);
    assert.equal(BACKEND_CAPABILITIES.partnershipRequests, false);
    assert.equal(BACKEND_CAPABILITIES.adminGovernanceAndBilling, false);

    // 2. Mode mock : 0 appel fetch et scénarios simulés déterministes intacts
    saveApiRuntimeConfig({ mode: 'mock', baseUrl: '/api/v1' });
    let mockFetchCount = 0;
    globalThis.fetch = (async () => {
      mockFetchCount += 1;
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    assert.equal(await authApiService.verifyEmailAddress('demo-valid'), null);
    await authApiService.resendVerificationEmail('a@b.cm');
    await authApiService.requestPasswordReset('a@b.cm');
    await authApiService.resetPassword('demo-valid', 'StrongPass#2026!');
    assert.equal(mockFetchCount, 0);

    assert.equal(logic.resolveMockRecoveryTokenScenario('demo-valid').outcome, 'SUCCESS');
    assert.equal(logic.resolveMockRecoveryTokenScenario('demo-valid').isMockSimulation, true);
    assert.equal(logic.resolveMockRecoveryTokenScenario('demo-expired').outcome, 'EXPIRED');
    assert.equal(logic.resolveMockRecoveryTokenScenario('demo-invalid').outcome, 'INVALID');
    assert.equal(logic.resolveMockRecoveryTokenScenario('demo-used').outcome, 'ALREADY_USED');
    assert.equal(logic.resolveMockRecoveryTokenScenario('demo-rate-limit').outcome, 'RATE_LIMITED');
    assert.equal(logic.resolveMockRecoveryTokenScenario('demo-unavailable').outcome, 'SERVICE_UNAVAILABLE');

    // 3. Mode real : les 4 opérations SF-010C appellent les routes exactes sans Authorization
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });
    setAccessToken('eyJhbGciOiJSUzI1NiJ9.existing_session.sig', 900);
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers || {}) as Record<string, string>;
      realCalls.push({ url, authHeader: headers['Authorization'] });
      if (url.endsWith('/auth/verify-email')) {
        return new Response(
          JSON.stringify({
            verified: true,
            emailVerifiedAt: '2026-12-17T19:00:00Z',
            message: 'Adresse email vérifiée avec succès.',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/auth/resend-verification')) {
        return new Response(
          JSON.stringify({ message: 'Si ce compte existe, un email a été envoyé.' }),
          { status: 202, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/auth/password/forgot')) {
        return new Response(null, { status: 202 });
      }
      if (url.endsWith('/auth/password/reset')) {
        return new Response(null, { status: 204 });
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const verifyRes = await authApiService.verifyEmailAddress('tok_43_chars_abcdefghijklmnopqrstuvwxyz123');
    assert.equal(verifyRes?.verified, true);
    const resendRes = await authApiService.resendVerificationEmail('nadine@scholarfind.cm');
    assert.match(resendRes.message, /email/i);
    assert.equal(await authApiService.requestPasswordReset('nadine@scholarfind.cm'), undefined);
    assert.equal(await authApiService.resetPassword('tok_reset_123', 'StrongPass#2026!'), undefined);

    assert.equal(realCalls.length, 4);
    assert.equal(realCalls.every((c) => c.authHeader === undefined), true);
  } finally {
    clearAccessToken();
    saveApiRuntimeConfig({ mode: 'mock', baseUrl: '/api/v1' });
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010C-E3. Client HTTP ne masque jamais un JSON invalide sur 2xx et préserve 200/201 JSON', async () => {
  const env = installMockBrowserEnv();
  const prevFetch = globalThis.fetch;
  try {
    saveApiRuntimeConfig({ mode: 'real', baseUrl: '/api/v1' });

    // 200 JSON valide conservé
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ verified: true, emailVerifiedAt: '2026-12-17T18:00:00Z', message: 'OK' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const ok200 = await executeHttpRequest<{ verified: boolean }>({
      method: 'POST',
      path: '/auth/verify-email',
      body: { token: 't' },
      skipAuthHeader: true,
    });
    assert.equal(ok200.verified, true);

    // 200 avec contenu JSON corrompu -> erreur INVALID_JSON_RESPONSE (non masquée)
    globalThis.fetch = (async () =>
      new Response('{corrupted-json', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    await assert.rejects(
      () =>
        executeHttpRequest({
          method: 'POST',
          path: '/auth/verify-email',
          body: { token: 't' },
          skipAuthHeader: true,
        }),
      (err: unknown) => {
        assert.ok(err instanceof ScholarFindApiError);
        assert.equal(err.code, 'INVALID_JSON_RESPONSE');
        return true;
      }
    );
  } finally {
    globalThis.fetch = prevFetch;
    env.restore();
  }
});

test('FE-010C-E4. Gestion générique des erreurs inconnues sans inventer leur signification', async () => {
  const logic = await loadRecoveryLogic();

  const unknown500 = logic.classifyRecoveryTokenError(
    new ScholarFindApiError({
      status: 500,
      path: '/api/v1/auth/verify-email',
      code: 'FUTURE_UNKNOWN_CODE',
      message: 'java.lang.IllegalStateException: hidden details',
    })
  );
  assert.equal(unknown500.state, 'GENERIC_ERROR');
  assert.equal(unknown500.message.includes('IllegalStateException'), false);

  const denied403 = logic.classifyRecoveryTokenError(
    new ScholarFindApiError({
      status: 403,
      path: '/api/v1/auth/password/reset',
      code: 'ACCESS_DENIED',
      message: 'Origin rejected',
    })
  );
  assert.equal(denied403.state, 'GENERIC_ERROR');
  assert.match(denied403.message, /refusée/i);
});
