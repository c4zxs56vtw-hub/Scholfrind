import {
  OPENAPI_CONTRACT_OPERATIONS,
  OpenApiContractOperationMeta,
} from './openapi.generated';

/**
 * Configuration du mode d'intégration API & Matrice des capacités backend
 * (LOT 1 — OpenAPI v1.2.15, référence backend `12e821b` + `SecurityConfiguration.java`).
 *
 * RÈGLES STRICTES :
 * - Piloté par `VITE_API_MODE` ('mock' | 'real') et `VITE_API_BASE_URL` (défaut '/api/v1').
 * - Le mode par défaut reste 'mock' afin de préserver les démonstrations locales.
 * - SÉCURITÉ : aucun `accessToken` JWT n'est JAMAIS stocké dans `localStorage` ou `sessionStorage`.
 * - Une opération simplement déclarée dans OpenAPI n'est JAMAIS considérée comme disponible :
 *   seules les routes réellement implémentées dans les 13 contrôleurs Spring Boot et autorisées
 *   par `SecurityConfiguration.java` ont `BACKEND_CAPABILITIES[key] === true`.
 */

export type ApiIntegrationMode = 'mock' | 'real';

export interface ApiRuntimeConfig {
  mode: ApiIntegrationMode;
  baseUrl: string;
}

export interface ApiEnvLike {
  VITE_API_MODE?: string;
  VITE_API_BASE_URL?: string;
}

/**
 * Capacités effectivement implémentées et exposées côté backend Spring Boot (`12e821b`).
 * - `true`  : Contrôleur implémenté ET route ouverte dans `SecurityConfiguration.java` (77 opérations).
 * - `false` : Route fermée par `.denyAll()` ou `throw notEnabled()` (58 opérations).
 */
export const BACKEND_CAPABILITIES = {
  // --- LOT 1 : Auth, Sessions & Identité générique USER (12 opérations ACTIVES & CONNECTÉES UI) ---
  authRegister: true, // POST /auth/register/student (SF-010B)
  authGenericRegister: true, // POST /auth/register (SF-016)
  authLogin: true, // POST /auth/login (SF-010B)
  authMe: true, // GET /auth/me (SF-010B)
  emailVerification: true, // POST /auth/verify-email, /auth/resend-verification (SF-010C)
  passwordReset: true, // POST /auth/password/forgot, /auth/password/reset (SF-010C)
  sessionRefresh: true, // POST /auth/refresh (SF-010D)
  serverLogout: true, // POST /auth/logout (SF-010D)
  workspaceSwitch: true, // POST /auth/workspace/switch (SF-010D)
  studentProfileActivation: true, // POST /students/me/profile/activate (SF-016)

  // --- LOTS 2, 3, 4 : Implémentés côté backend (`12e821b`), branchement UI réservé aux Lots 2–4 (65 opérations) ---
  studentAcademicProfile: true, // SF-020 : 10 opérations /students/me/{profile,privacy,preferences,academic-records*}
  publicCatalog: true, // SF-031 : 3 opérations GET /scholarships*
  eligibilityEngine: true, // SF-040 : 2 opérations /eligibility/{evaluate,simulate}
  studentFavoritesAndRecommendations: true, // SF-070 : 4 opérations /students/me/{favorites*,recommendations}
  organizationFoundation: true, // SF-015A : 4 opérations GET/PUT /organizations/me, GET /admin/organizations, PATCH /admin/organizations/{id}/verify
  adminScholarshipDrafts: true, // SF-030 : 4 opérations CRUD /admin/scholarships*
  adminScholarshipWorkflow: true, // SF-032 : 3 opérations /admin/scholarships/{id}/{submit-review,publish,archive}
  curationWorkspace: true, // SF-032 : 9 opérations /curation/**
  adminAiExtraction: true, // SF-050 : 3 opérations /admin/ai/**
  adminIngestion: true, // SF-051A/B/C/D : 11 opérations /admin/ingestion/**
  adminDiscovery: true, // SF-051E : 12 opérations /admin/discovery/**

  // --- OPÉRATIONS TEMPORAIREMENT VERROUILLÉES (`denyAll()` / `notEnabled()` côté backend : 58 opérations) ---
  publicPlans: false, // GET /public/plans (SF-110)
  studentApplicationsAndInvitations: false, // /students/me/{dashboard,invitations*,applications*} (SF-090)
  notificationsApi: false, // /notifications* (SF-100)
  partnershipRequests: false, // /partnership-requests*, /admin/partnership-requests* (SF-080)
  organizationMembersAndTeam: false, // /organizations/me/{members*,evaluators,leave} (SF-015B)
  organizationPhase3: false, // /organizations/me/{scholarships*,campaigns*,talent-pool*,invitations*,applications*,subscription*} (SF-081/090/110)
  adminGovernanceAndBilling: false, // /admin/{overview,users*,subscription-requests*,audit-logs} (SF-110/120)
} as const;

export type BackendCapabilityKey = keyof typeof BACKEND_CAPABILITIES;

/**
 * Capacités effectivement branchées aux composants visuels React à l'issue du LOT 1.
 * Les Lots 2, 3 et 4 restent à `false` ici afin d'interdire tout faux succès local en mode `real`
 * tant que leurs écrans respectifs ne consomment pas directement l'API réelle.
 */
export const UI_CONNECTED_CAPABILITIES: Readonly<Record<BackendCapabilityKey, boolean>> = {
  authRegister: true,
  authGenericRegister: true,
  authLogin: true,
  authMe: true,
  emailVerification: true,
  passwordReset: true,
  sessionRefresh: true,
  serverLogout: true,
  workspaceSwitch: true,
  studentProfileActivation: true,

  studentAcademicProfile: false,
  publicCatalog: false,
  eligibilityEngine: false,
  studentFavoritesAndRecommendations: false,
  organizationFoundation: false,
  adminScholarshipDrafts: false,
  adminScholarshipWorkflow: false,
  curationWorkspace: false,
  adminAiExtraction: false,
  adminIngestion: false,
  adminDiscovery: false,

  publicPlans: false,
  studentApplicationsAndInvitations: false,
  notificationsApi: false,
  partnershipRequests: false,
  organizationMembersAndTeam: false,
  organizationPhase3: false,
  adminGovernanceAndBilling: false,
} as const;

export interface ContractualOperationStatus extends OpenApiContractOperationMeta {
  capability: BackendCapabilityKey;
  /** 1. Opération contractuellement déclarée dans scholarfind-api.yaml */
  declaredInContract: true;
  /** 2. Opération réellement implémentée et ouverte côté backend Spring Boot */
  implementedOnBackend: boolean;
  /** 3. Opération réellement connectée à l'interface utilisateur React (LOT 1) */
  connectedToUi: boolean;
  /** 4. Opération temporairement verrouillée (non disponible côté backend ou en attente de lot UI) */
  temporarilyLocked: boolean;
}

/**
 * Résout la capacité gouvernant chacune des 135 opérations du contrat OpenAPI v1.2.15.
 */
export function resolveCapabilityForOperation(
  method: string,
  path: string
): BackendCapabilityKey {
  const m = method.toUpperCase();

  // 1. Authentification (/auth/*)
  if (path === '/auth/register' && m === 'POST') return 'authGenericRegister';
  if (path === '/auth/register/student' && m === 'POST') return 'authRegister';
  if (path === '/auth/login' && m === 'POST') return 'authLogin';
  if (path === '/auth/me' && m === 'GET') return 'authMe';
  if (path === '/auth/verify-email' || path === '/auth/resend-verification') {
    return 'emailVerification';
  }
  if (path === '/auth/password/forgot' || path === '/auth/password/reset') {
    return 'passwordReset';
  }
  if (path === '/auth/refresh') return 'sessionRefresh';
  if (path === '/auth/logout') return 'serverLogout';
  if (path === '/auth/workspace/switch') return 'workspaceSwitch';

  // 2. Activation volontaire du profil étudiant (SF-016)
  if (path === '/students/me/profile/activate' && m === 'POST') {
    return 'studentProfileActivation';
  }

  // 3. Profil académique étudiant, confidentialité, préférences & diplômes (SF-020)
  if (
    path === '/students/me/profile' ||
    path === '/students/me/profile/completion' ||
    path === '/students/me/privacy' ||
    path === '/students/me/preferences' ||
    path.startsWith('/students/me/academic-records')
  ) {
    return 'studentAcademicProfile';
  }

  // 4. Favoris & recommandations étudiant (SF-070)
  if (
    path.startsWith('/students/me/favorites') ||
    path === '/students/me/recommendations'
  ) {
    return 'studentFavoritesAndRecommendations';
  }

  // 5. Autres routes étudiant fermées (SF-090)
  if (path.startsWith('/students/me/')) {
    return 'studentApplicationsAndInvitations';
  }

  // 6. Catalogue public & plans publics
  if (path.startsWith('/scholarships')) return 'publicCatalog';
  if (path === '/public/plans') return 'publicPlans';

  // 7. Moteur d'éligibilité (SF-040)
  if (path.startsWith('/eligibility/')) return 'eligibilityEngine';

  // 8. Notifications (SF-100)
  if (path.startsWith('/notifications')) return 'notificationsApi';

  // 9. Demandes de partenariat (SF-080)
  if (
    path.startsWith('/partnership-requests') ||
    path.startsWith('/admin/partnership-requests')
  ) {
    return 'partnershipRequests';
  }

  // 10. Organismes (SF-015A vs SF-015B vs Phase 3)
  if (path === '/organizations/me') return 'organizationFoundation';
  if (
    path === '/admin/organizations' ||
    /^\/admin\/organizations\/[^/]+\/verify$/.test(path)
  ) {
    return 'organizationFoundation';
  }
  if (
    path.startsWith('/organizations/me/members') ||
    path === '/organizations/me/evaluators' ||
    path === '/organizations/me/leave'
  ) {
    return 'organizationMembersAndTeam';
  }
  if (path.startsWith('/organizations/')) return 'organizationPhase3';

  // 11. Brouillons & workflow bourses Admin (SF-030 & SF-032)
  if (
    /^\/admin\/scholarships\/[^/]+\/(submit-review|publish|archive)$/.test(path)
  ) {
    return 'adminScholarshipWorkflow';
  }
  if (path.startsWith('/admin/scholarships')) return 'adminScholarshipDrafts';

  // 12. Curation (SF-032)
  if (path.startsWith('/curation/')) return 'curationWorkspace';

  // 13. Extraction IA, Ingestion & Découverte (SF-050, SF-051A-E)
  if (path.startsWith('/admin/ai/')) return 'adminAiExtraction';
  if (path.startsWith('/admin/ingestion/')) return 'adminIngestion';
  if (path.startsWith('/admin/discovery/')) return 'adminDiscovery';

  // 14. Gouvernance & facturation Admin restantes
  return 'adminGovernanceAndBilling';
}

/**
 * Registre exhaustif des 135 opérations contractuelles et de leurs 4 états explicites.
 */
export function getContractOperationsRegistry(): ContractualOperationStatus[] {
  return OPENAPI_CONTRACT_OPERATIONS.map((op) => {
    const capability = resolveCapabilityForOperation(op.method, op.path);
    const implementedOnBackend = BACKEND_CAPABILITIES[capability];
    const connectedToUi = UI_CONNECTED_CAPABILITIES[capability];
    return {
      ...op,
      capability,
      declaredInContract: true,
      implementedOnBackend,
      connectedToUi,
      temporarilyLocked: !implementedOnBackend,
    };
  });
}

const API_CONFIG_STORAGE_KEY = 'scholarfind_api_runtime_config_v1';

export function resolveApiConfigFromEnv(env: ApiEnvLike): ApiRuntimeConfig {
  const rawMode = (env.VITE_API_MODE || '').trim().toLowerCase();
  const mode: ApiIntegrationMode = rawMode === 'real' ? 'real' : 'mock';
  const rawBaseUrl = (env.VITE_API_BASE_URL || '').trim();
  const baseUrl = rawBaseUrl || '/api/v1';
  return { mode, baseUrl };
}

function readViteImportMetaEnv(): ApiEnvLike {
  const viteApiMode =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_API_MODE
      : undefined;
  const viteApiBaseUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_API_BASE_URL
      : undefined;
  return {
    VITE_API_MODE: viteApiMode,
    VITE_API_BASE_URL: viteApiBaseUrl,
  };
}

interface StoredRuntimeConfig {
  mode: ApiIntegrationMode;
  baseUrl: string;
  forEnvMode?: ApiIntegrationMode;
}

function sanitizeStoredConfig(
  raw: string,
  envResolved: ApiRuntimeConfig
): ApiRuntimeConfig | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const storedForEnvMode =
      parsed.forEnvMode === 'real' || parsed.forEnvMode === 'mock'
        ? parsed.forEnvMode
        : undefined;

    const hadLegacyToken = 'accessToken' in parsed;

    if (envResolved.mode === 'real' && storedForEnvMode !== 'real') {
      if (hadLegacyToken && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(API_CONFIG_STORAGE_KEY);
      }
      return null;
    }

    const clean: StoredRuntimeConfig = {
      mode: parsed.mode === 'real' ? 'real' : 'mock',
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
          ? parsed.baseUrl.trim()
          : envResolved.baseUrl,
      forEnvMode: storedForEnvMode ?? envResolved.mode,
    };

    if (hadLegacyToken && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(API_CONFIG_STORAGE_KEY, JSON.stringify(clean));
    }

    return { mode: clean.mode, baseUrl: clean.baseUrl };
  } catch {
    return null;
  }
}

export const getApiRuntimeConfig = (): ApiRuntimeConfig => {
  const envResolved = resolveApiConfigFromEnv(readViteImportMetaEnv());
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(API_CONFIG_STORAGE_KEY);
      if (raw) {
        const sanitized = sanitizeStoredConfig(raw, envResolved);
        if (sanitized) {
          return sanitized;
        }
      }
    }
  } catch {
    // Fallback to env config
  }
  return { ...envResolved };
};

export const saveApiRuntimeConfig = (
  patch: Partial<ApiRuntimeConfig>
): ApiRuntimeConfig => {
  const envResolved = resolveApiConfigFromEnv(readViteImportMetaEnv());
  const current = getApiRuntimeConfig();
  const next: ApiRuntimeConfig = {
    mode:
      patch.mode === 'real'
        ? 'real'
        : patch.mode === 'mock'
        ? 'mock'
        : current.mode,
    baseUrl: (patch.baseUrl ?? current.baseUrl).trim() || envResolved.baseUrl,
  };
  const stored: StoredRuntimeConfig = {
    ...next,
    forEnvMode: envResolved.mode,
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(API_CONFIG_STORAGE_KEY, JSON.stringify(stored));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
};

export const resetToMockMode = (): ApiRuntimeConfig => {
  return saveApiRuntimeConfig({ mode: 'mock' });
};
