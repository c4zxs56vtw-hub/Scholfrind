/**
 * Configuration du mode d'intégration API (FE-010B — SCHOLARFIND OpenAPI v1.2.0)
 *
 * RÈGLES STRICTES :
 * - Piloté prioritairement par `VITE_API_MODE` ('mock' | 'real') et `VITE_API_BASE_URL` (défaut '/api/v1').
 * - Le mode par défaut reste 'mock' afin de préserver les données de démonstration locales.
 * - SÉCURITÉ : aucun `accessToken` JWT n'est JAMAIS stocké dans `localStorage` ou `sessionStorage`.
 *   Le jeton d'accès réside exclusivement en mémoire dans `src/api/tokenStore.ts`.
 * - Aucun faux succès silencieux ni bascule silencieuse vers 'mock' en cas d'erreur réseau en mode 'real'.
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
 * Capacités effectivement livrées côté backend Spring Boot (SF-010B — commit bbf02ef).
 * Les fonctionnalités non livrées (SF-010C, SF-010D, SF-015, SF-020) sont explicitement
 * désactivées en mode 'real' afin d'interdire tout appel réseau vers des endpoints default-deny.
 */
export const BACKEND_CAPABILITIES = {
  // SF-010B — Actifs
  authRegister: true,
  authLogin: true,
  authMe: true,
  // SF-010C — Actifs (GATE D : SMTP/Mailpit + vérification email + reset mot de passe)
  emailVerification: true,
  passwordReset: true,
  // SF-010D — Indisponibles (refresh / révocation serveur / changement d'espace serveur)
  sessionRefresh: false,
  serverLogout: false,
  workspaceSwitch: false,
  // SF-015 / SF-020 — Indisponibles (organismes, partenariats, profil académique complet)
  partnershipRequests: false,
  studentAcademicProfile: false,
} as const;

export type BackendCapabilityKey = keyof typeof BACKEND_CAPABILITIES;

const API_CONFIG_STORAGE_KEY = 'scholarfind_api_runtime_config_v1';

export function resolveApiConfigFromEnv(env: ApiEnvLike): ApiRuntimeConfig {
  const rawMode = (env.VITE_API_MODE || '').trim().toLowerCase();
  const mode: ApiIntegrationMode = rawMode === 'real' ? 'real' : 'mock';
  const rawBaseUrl = (env.VITE_API_BASE_URL || '').trim();
  const baseUrl = rawBaseUrl || '/api/v1';
  return { mode, baseUrl };
}

/**
 * Lecture directe des propriétés `import.meta.env.VITE_*` pour garantir
 * le remplacement statique par Vite en dev et en build production.
 */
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

    // Nettoyage défensif : supprimer immédiatement un éventuel ancien `accessToken` hérité
    const hadLegacyToken = 'accessToken' in parsed;

    // Si l'environnement courant impose explicitement `VITE_API_MODE=real` et qu'une ancienne
    // préférence locale venait d'un autre mode d'environnement (ex: mock), l'environnement gagne.
    if (
      envResolved.mode === 'real' &&
      storedForEnvMode !== 'real'
    ) {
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
