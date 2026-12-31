import { adaptApiUserAccountToUi } from './adapters/openapiAdapters';
import { BACKEND_CAPABILITIES, getApiRuntimeConfig } from './apiConfig';
import {
  executeHttpRequest,
  registerAuthRefreshHandler,
  ScholarFindApiError,
} from './httpClient';
import type {
  ApiAuthResponse,
  ApiUserRole,
  ApiWorkspaceSwitchResponse,
} from './openapi.types';
import {
  clearAccessToken,
  getAccessToken,
  readXsrfTokenFromCookie,
  setAccessToken,
} from './tokenStore';
import type { OrganizationMembership, UserAccount } from '../types';

/**
 * Gestionnaire centralisé du cycle de vie des sessions (FE-010D & FE-016 — OpenAPI v1.2.15).
 *
 * GARANTIES DE SÉCURITÉ :
 * - `accessToken` conservé exclusivement en mémoire (`tokenStore.ts`).
 * - Aucun JWT ni refresh token n'est JAMAIS écrit dans `localStorage` ou `sessionStorage`.
 * - Restauration F5 optimisée : vérifie la présence du cookie `XSRF-TOKEN` avant tout appel `/auth/refresh`.
 * - Single-flight intra-onglet + sérialisation inter-onglets via Web Locks (`navigator.locks`)
 *   avec repli par bail temporaire sans secret lorsque `navigator.locks` est indisponible.
 * - Synchronisation inter-onglets via `BroadcastChannel('scholarfind-auth')` (avec repli `storage`
 *   véhiculant uniquement des événements non sensibles `SESSION_LOGGED_OUT` / `WORKSPACE_SWITCHED`).
 */

export const AUTH_BROADCAST_CHANNEL_NAME = 'scholarfind-auth';
export const AUTH_REFRESH_LOCK_NAME = 'scholarfind-auth-refresh';

const FALLBACK_LOCK_STORAGE_KEY = 'scholarfind_refresh_lock_lease_v1';
const FALLBACK_EVENT_STORAGE_KEY = 'scholarfind_auth_sync_event_v1';

export type SessionClearReason = 'USER_LOGOUT' | 'SESSION_EXPIRED';

export type AuthBroadcastMessage =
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
      reason: SessionClearReason;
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

export interface BroadcastChannelLike {
  postMessage: (msg: AuthBroadcastMessage) => void;
  onmessage: ((ev: { data: AuthBroadcastMessage }) => void) | null;
  close: () => void;
}

export type LockRunner = <T>(name: string, fn: () => Promise<T>) => Promise<T>;

export interface SessionBootstrapResult {
  status: 'AUTHENTICATED' | 'UNAUTHENTICATED';
  user: UserAccount | null;
}

export interface SessionCoordinatorCapabilities {
  sessionRefresh: boolean;
  serverLogout: boolean;
  workspaceSwitch: boolean;
}

export interface SessionCoordinatorOptions {
  tabId?: string;
  capabilities?: SessionCoordinatorCapabilities;
  runWithLock?: LockRunner;
  createChannel?: (name: string) => BroadcastChannelLike | null;
  onSessionRestored?: (user: UserAccount) => void;
  onSessionCleared?: (reason: SessionClearReason) => void;
  onWorkspaceSwitched?: (user: UserAccount) => void;
}

export interface SessionCoordinator {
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

const CANONICAL_ROLE_ORDER: readonly ApiUserRole[] = [
  'USER',
  'STUDENT',
  'ORGANIZATION',
  'CURATOR',
  'ADMIN',
];

/**
 * Retourne uniquement les appartenances organismes en statut `ACTIVE`.
 */
export function getSelectableOrganizations(
  user: UserAccount | null
): OrganizationMembership[] {
  if (!user || !Array.isArray(user.organizationMemberships)) {
    return [];
  }
  return user.organizationMemberships.filter((m) => m.status === 'ACTIVE');
}

/**
 * Retourne les espaces réellement accessibles selon les données autoritaires du backend
 * (`availableWorkspaces` ∩ `grantedRoles`).
 * RÈGLE CRITIQUE SF-016 §2.2 : ne masque JAMAIS `'USER'` lorsqu'il figure dans `availableWorkspaces`.
 */
export function getSelectableWorkspaces(
  user: UserAccount | null
): ApiUserRole[] {
  if (!user) return [];
  const granted =
    Array.isArray(user.grantedRoles) && user.grantedRoles.length > 0
      ? user.grantedRoles
      : [user.role];
  const available =
    Array.isArray(user.availableWorkspaces) && user.availableWorkspaces.length > 0
      ? user.availableWorkspaces
      : granted;

  const grantedSet = new Set<ApiUserRole>(granted);
  const availableSet = new Set<ApiUserRole>(available);

  const ordered: ApiUserRole[] = [];
  for (const role of available) {
    if (grantedSet.has(role) && !ordered.includes(role)) {
      ordered.push(role);
    }
  }
  // Conserver un ordre stable canonique si nécessaire tout en respectant exclusivement l'intersection autorisée
  if (ordered.length === 0) {
    for (const role of CANONICAL_ROLE_ORDER) {
      if (grantedSet.has(role) && availableSet.has(role)) {
        ordered.push(role);
      }
    }
  }
  return ordered;
}

function generateTabId(): string {
  const rnd = Math.random().toString(36).slice(2, 10);
  return `tab-${Date.now().toString(36)}-${rnd}`;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Repli sécurisé par bail court dans `localStorage` lorsque `navigator.locks` (Web Locks API)
 * n'est pas disponible dans l'environnement navigateur.
 * Ne stocke AUCUN jeton ni donnée personnelle (uniquement `{ ownerTabId, expiresAtMs }`).
 */
export async function runWithFallbackStorageLeaseLock<T>(
  tabId: string,
  fn: () => Promise<T>,
  leaseDurationMs = 5_000,
  maxWaitMs = 4_000
): Promise<T> {
  const storage =
    typeof window !== 'undefined' && window.localStorage
      ? window.localStorage
      : null;
  if (!storage) {
    return fn();
  }

  const deadline = Date.now() + maxWaitMs;
  let acquired = false;

  while (Date.now() < deadline) {
    const now = Date.now();
    let currentLease: { ownerTabId?: string; expiresAtMs?: number } | null = null;
    try {
      const raw = storage.getItem(FALLBACK_LOCK_STORAGE_KEY);
      if (raw) {
        currentLease = JSON.parse(raw) as {
          ownerTabId?: string;
          expiresAtMs?: number;
        };
      }
    } catch {
      currentLease = null;
    }

    if (
      !currentLease ||
      typeof currentLease.expiresAtMs !== 'number' ||
      currentLease.expiresAtMs <= now ||
      currentLease.ownerTabId === tabId
    ) {
      const claim = JSON.stringify({
        ownerTabId: tabId,
        expiresAtMs: now + leaseDurationMs,
      });
      try {
        storage.setItem(FALLBACK_LOCK_STORAGE_KEY, claim);
        // Relecture immédiate pour réduire la fenêtre de collision inter-onglets
        const verifyRaw = storage.getItem(FALLBACK_LOCK_STORAGE_KEY);
        const verified = verifyRaw
          ? (JSON.parse(verifyRaw) as { ownerTabId?: string })
          : null;
        if (verified?.ownerTabId === tabId) {
          acquired = true;
          break;
        }
      } catch {
        break;
      }
    }
    await sleepMs(35 + Math.floor(Math.random() * 40));
  }

  try {
    return await fn();
  } finally {
    if (acquired) {
      try {
        const raw = storage.getItem(FALLBACK_LOCK_STORAGE_KEY);
        const parsed = raw
          ? (JSON.parse(raw) as { ownerTabId?: string })
          : null;
        if (parsed?.ownerTabId === tabId) {
          storage.removeItem(FALLBACK_LOCK_STORAGE_KEY);
        }
      } catch {
        // Ignore storage cleanup errors
      }
    }
  }
}

function createDefaultLockRunner(tabId: string): LockRunner {
  return async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    const nav =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & {
            locks?: {
              request: <R>(lockName: string, cb: () => Promise<R>) => Promise<R>;
            };
          })
        : undefined;
    if (nav?.locks && typeof nav.locks.request === 'function') {
      return nav.locks.request(name, fn);
    }
    return runWithFallbackStorageLeaseLock(tabId, fn);
  };
}

function createDefaultBroadcastChannel(
  name: string
): BroadcastChannelLike | null {
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      return new BroadcastChannel(name) as unknown as BroadcastChannelLike;
    } catch {
      return null;
    }
  }
  return null;
}

export function createSessionCoordinator(
  options: SessionCoordinatorOptions = {}
): SessionCoordinator {
  const tabId = options.tabId || generateTabId();
  const resolveCaps = (): SessionCoordinatorCapabilities =>
    options.capabilities ?? {
      sessionRefresh: BACKEND_CAPABILITIES.sessionRefresh,
      serverLogout: BACKEND_CAPABILITIES.serverLogout,
      workspaceSwitch: BACKEND_CAPABILITIES.workspaceSwitch,
    };

  const runWithLock = options.runWithLock ?? createDefaultLockRunner(tabId);
  const channel = (options.createChannel ?? createDefaultBroadcastChannel)(
    AUTH_BROADCAST_CHANNEL_NAME
  );

  let disposed = false;
  let inFlightRefresh: Promise<{
    accessToken: string | null;
    user: UserAccount | null;
  }> | null = null;
  let inFlightBootstrap: Promise<SessionBootstrapResult> | null = null;

  let peerRefreshedSession: {
    accessToken: string;
    user: UserAccount;
    receivedAtMs: number;
  } | null = null;

  const handleIncomingBroadcast = (msg: AuthBroadcastMessage | null | undefined) => {
    if (disposed || !msg || msg.tabId === tabId) return;

    if (msg.type === 'SESSION_REFRESHED') {
      setAccessToken(msg.accessToken, msg.expiresIn);
      peerRefreshedSession = {
        accessToken: msg.accessToken,
        user: msg.user,
        receivedAtMs: Date.now(),
      };
      options.onSessionRestored?.(msg.user);
      return;
    }

    if (msg.type === 'SESSION_LOGGED_OUT') {
      peerRefreshedSession = null;
      clearAccessToken();
      options.onSessionCleared?.(msg.reason);
      return;
    }

    if (msg.type === 'WORKSPACE_SWITCHED') {
      options.onWorkspaceSwitched?.(msg.user);
    }
  };

  if (channel) {
    channel.onmessage = (ev) => {
      handleIncomingBroadcast(ev?.data);
    };
  }

  // Repli storage (sans AUCUN jeton) lorsque BroadcastChannel est indisponible
  const storageEventListener = (ev: StorageEvent) => {
    if (disposed || ev.key !== FALLBACK_EVENT_STORAGE_KEY || !ev.newValue) {
      return;
    }
    try {
      const parsed = JSON.parse(ev.newValue) as AuthBroadcastMessage;
      // Sécurité : refuser tout message fallback qui contiendrait accidentellement SESSION_REFRESHED
      if (parsed.type === 'SESSION_LOGGED_OUT' || parsed.type === 'WORKSPACE_SWITCHED') {
        handleIncomingBroadcast(parsed);
      }
    } catch {
      // Ignore malformed storage events
    }
  };

  if (
    !channel &&
    typeof window !== 'undefined' &&
    typeof window.addEventListener === 'function'
  ) {
    window.addEventListener('storage', storageEventListener);
  }

  const broadcastMessage = (msg: AuthBroadcastMessage): void => {
    if (disposed) return;
    if (channel) {
      try {
        channel.postMessage(msg);
        return;
      } catch {
        // Fallback below for non-sensitive messages
      }
    }
    // Ne JAMAIS écrire de JWT (SESSION_REFRESHED) dans localStorage
    if (
      msg.type !== 'SESSION_REFRESHED' &&
      typeof window !== 'undefined' &&
      window.localStorage
    ) {
      try {
        window.localStorage.setItem(FALLBACK_EVENT_STORAGE_KEY, JSON.stringify(msg));
        window.localStorage.removeItem(FALLBACK_EVENT_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const executeRefreshWithCoordination = async (): Promise<{
    accessToken: string | null;
    user: UserAccount | null;
  }> => {
    const caps = resolveCaps();
    if (!caps.sessionRefresh || getApiRuntimeConfig().mode !== 'real') {
      return { accessToken: null, user: null };
    }

    if (inFlightRefresh) {
      return inFlightRefresh;
    }

    const waitStartedAtMs = Date.now();
    inFlightRefresh = (async () => {
      try {
        return await runWithLock(AUTH_REFRESH_LOCK_NAME, async () => {
          // Si un autre onglet vient tout juste de rafraîchir pendant notre attente du verrou,
          // réutiliser le jeton reçu en mémoire via BroadcastChannel sans consommer le nouveau sf_refresh !
          if (
            peerRefreshedSession &&
            peerRefreshedSession.receivedAtMs >= waitStartedAtMs
          ) {
            const existingToken = getAccessToken();
            if (existingToken) {
              return {
                accessToken: existingToken,
                user: peerRefreshedSession.user,
              };
            }
          }

          try {
            const authRes = await executeHttpRequest<ApiAuthResponse>({
              method: 'POST',
              path: '/auth/refresh',
              skipAuthHeader: true,
              skipAuthRefresh: true,
              skipUnauthorizedHandler: true,
            });

            if (!authRes?.accessToken || !authRes.user) {
              clearAccessToken();
              return { accessToken: null, user: null };
            }

            setAccessToken(authRes.accessToken, authRes.expiresIn);
            const adaptedUser = adaptApiUserAccountToUi(authRes.user);
            options.onSessionRestored?.(adaptedUser);

            broadcastMessage({
              type: 'SESSION_REFRESHED',
              tabId,
              accessToken: authRes.accessToken,
              expiresIn: authRes.expiresIn,
              user: adaptedUser,
              timestamp: Date.now(),
            });

            return {
              accessToken: authRes.accessToken,
              user: adaptedUser,
            };
          } catch (err: unknown) {
            if (
              err instanceof ScholarFindApiError &&
              (err.status === 401 || err.status === 403)
            ) {
              peerRefreshedSession = null;
              clearAccessToken();
              options.onSessionCleared?.('SESSION_EXPIRED');
              broadcastMessage({
                type: 'SESSION_LOGGED_OUT',
                tabId,
                reason: 'SESSION_EXPIRED',
                timestamp: Date.now(),
              });
              return { accessToken: null, user: null };
            }
            // Erreur transitoire (ex: 429 Retry-After ou 503 réseau) : ne PAS déconnecter les autres onglets
            throw err;
          }
        });
      } finally {
        inFlightRefresh = null;
      }
    })();

    return inFlightRefresh;
  };

  const refreshAccessToken = async (): Promise<string | null> => {
    const res = await executeRefreshWithCoordination();
    return res.accessToken;
  };

  const bootstrapSession = async (): Promise<SessionBootstrapResult> => {
    const caps = resolveCaps();
    if (!caps.sessionRefresh || getApiRuntimeConfig().mode !== 'real') {
      return { status: 'UNAUTHENTICATED', user: null };
    }

    // Optimisation SF-010D §3 : sans cookie XSRF-TOKEN, aucun appel réseau inutile au chargement visiteur
    const xsrf = readXsrfTokenFromCookie();
    if (!xsrf) {
      clearAccessToken();
      return { status: 'UNAUTHENTICATED', user: null };
    }

    if (inFlightBootstrap) {
      return inFlightBootstrap;
    }

    inFlightBootstrap = (async () => {
      try {
        const res = await executeRefreshWithCoordination();
        if (res.accessToken && res.user) {
          return {
            status: 'AUTHENTICATED' as const,
            user: res.user,
          };
        }
        clearAccessToken();
        return {
          status: 'UNAUTHENTICATED' as const,
          user: null,
        };
      } catch {
        clearAccessToken();
        return {
          status: 'UNAUTHENTICATED' as const,
          user: null,
        };
      } finally {
        inFlightBootstrap = null;
      }
    })();

    return inFlightBootstrap;
  };

  const logoutSession = async (): Promise<void> => {
    const caps = resolveCaps();
    try {
      if (caps.serverLogout && getApiRuntimeConfig().mode === 'real') {
        await executeHttpRequest<void>({
          method: 'POST',
          path: '/auth/logout',
          responseType: 'void',
          skipAuthRefresh: true,
          skipUnauthorizedHandler: true,
        });
      }
    } catch (err: unknown) {
      // Résilience SF-010D §5 : un 401/403 (session déjà expirée) ne doit jamais bloquer le nettoyage local
      if (
        !(err instanceof ScholarFindApiError) ||
        (err.status !== 401 && err.status !== 403)
      ) {
        // On garantit malgré tout la purge locale ci-dessous
      }
    } finally {
      peerRefreshedSession = null;
      clearAccessToken();
      options.onSessionCleared?.('USER_LOGOUT');
      broadcastMessage({
        type: 'SESSION_LOGGED_OUT',
        tabId,
        reason: 'USER_LOGOUT',
        timestamp: Date.now(),
      });
    }
  };

  const switchWorkspace = async (
    currentUser: UserAccount,
    targetRole: ApiUserRole,
    organizationId?: string | null
  ): Promise<UserAccount> => {
    const caps = resolveCaps();
    if (!caps.workspaceSwitch) {
      throw new ScholarFindApiError({
        status: 501,
        path: '/auth/workspace/switch',
        code: 'FEATURE_NOT_AVAILABLE_YET',
        message: 'La bascule d’espace serveur n’est pas activée.',
      });
    }

    const selectableRoles = getSelectableWorkspaces(currentUser);
    if (!selectableRoles.includes(targetRole)) {
      throw new ScholarFindApiError({
        status: 403,
        path: '/auth/workspace/switch',
        code: 'ACCESS_DENIED',
        message: `Votre compte ne dispose pas d’un accès actif à l’espace ${targetRole}.`,
      });
    }

    let resolvedOrganizationId: string | null = null;
    if (targetRole === 'ORGANIZATION') {
      const activeOrgs = getSelectableOrganizations(currentUser);
      if (activeOrgs.length === 0) {
        throw new ScholarFindApiError({
          status: 403,
          path: '/auth/workspace/switch',
          code: 'ACCESS_DENIED',
          message:
            'Aucune appartenance active à un organisme vérifié n’est disponible sur votre compte.',
        });
      }
      if (organizationId) {
        const matched = activeOrgs.find((m) => m.organizationId === organizationId);
        if (!matched) {
          throw new ScholarFindApiError({
            status: 403,
            path: '/auth/workspace/switch',
            code: 'ACCESS_DENIED',
            message:
              'Vous ne disposez pas d’une appartenance active sur l’organisme sélectionné.',
          });
        }
        resolvedOrganizationId = matched.organizationId;
      } else if (activeOrgs.length === 1) {
        resolvedOrganizationId = activeOrgs[0].organizationId;
      } else {
        throw new ScholarFindApiError({
          status: 400,
          path: '/auth/workspace/switch',
          code: 'VALIDATION_ERROR',
          message:
            'Veuillez sélectionner explicitement l’organisme cible pour basculer vers l’espace Organisme.',
        });
      }
    }

    const bodyPayload: { targetRole: ApiUserRole; organizationId?: string | null } =
      targetRole === 'ORGANIZATION'
        ? { targetRole, organizationId: resolvedOrganizationId }
        : { targetRole };

    const dto = await executeHttpRequest<ApiWorkspaceSwitchResponse>({
      method: 'POST',
      path: '/auth/workspace/switch',
      body: bodyPayload,
      retryOnUnauthorized: true,
    });

    const updatedUser = adaptApiUserAccountToUi(dto.user);
    options.onWorkspaceSwitched?.(updatedUser);
    broadcastMessage({
      type: 'WORKSPACE_SWITCHED',
      tabId,
      user: updatedUser,
      activeWorkspace: dto.activeWorkspace,
      activeOrganizationId: dto.activeOrganizationId ?? null,
      timestamp: Date.now(),
    });

    return updatedUser;
  };

  const installHttpInterceptor = (): (() => void) => {
    return registerAuthRefreshHandler(() => refreshAccessToken());
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    if (channel) {
      channel.onmessage = null;
      try {
        channel.close();
      } catch {
        // ignore
      }
    }
    if (
      typeof window !== 'undefined' &&
      typeof window.removeEventListener === 'function'
    ) {
      window.removeEventListener('storage', storageEventListener);
    }
  };

  return {
    tabId,
    bootstrapSession,
    refreshAccessToken,
    logoutSession,
    switchWorkspace,
    installHttpInterceptor,
    dispose,
  };
}
