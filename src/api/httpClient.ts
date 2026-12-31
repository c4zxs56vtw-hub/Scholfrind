import { getApiRuntimeConfig } from './apiConfig';
import { ApiErrorDto } from './openapi.types';
import {
  clearAccessToken,
  getAccessToken,
  readXsrfTokenFromCookie,
} from './tokenStore';

/**
 * Erreur typée conforme au schéma `ApiError` du contrat OpenAPI v1.2.15.
 */
export class ScholarFindApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly traceId?: string;
  public readonly path: string;
  public readonly validationErrors: { field: string; reason: string }[];
  public readonly retryAfterSeconds?: number;
  public readonly isNetworkError: boolean;
  public readonly isTimeout: boolean;

  constructor(
    dto: Partial<ApiErrorDto> & {
      message: string;
      status: number;
      path: string;
      retryAfterSeconds?: number;
      isNetworkError?: boolean;
      isTimeout?: boolean;
    }
  ) {
    super(dto.message);
    this.name = 'ScholarFindApiError';
    this.status = dto.status;
    this.code = dto.code;
    this.traceId = dto.traceId;
    this.path = dto.path;
    this.validationErrors = dto.validationErrors || [];
    this.retryAfterSeconds = dto.retryAfterSeconds;
    this.isNetworkError = Boolean(dto.isNetworkError);
    this.isTimeout = Boolean(dto.isTimeout);
  }
}

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  bodyType?: 'json' | 'multipart';
  responseType?: 'json' | 'blob' | 'void';
  headers?: Record<string, string>;
  /** Ne pas injecter Authorization: Bearer (ex: /auth/login, /auth/register*, /auth/refresh) */
  skipAuthHeader?: boolean;
  /** Ne pas déclencher le callback global de session expirée sur 401 */
  skipUnauthorizedHandler?: boolean;
  /** Ne jamais tenter de POST /auth/refresh automatique sur 401 pour cet appel */
  skipAuthRefresh?: boolean;
  /**
   * Autorise explicitement 1 unique retry après refresh sur une méthode non-GET/PUT/DELETE
   * lorsqu'elle est idempotente par contrat (ex: POST /auth/workspace/switch, POST /students/me/profile/activate).
   * Par défaut, aucun POST/PATCH métier n'est rejoué aveuglément pour éviter tout doublon.
   */
  retryOnUnauthorized?: boolean;
  /**
   * Identifiant d'organisme actif à transmettre via `X-Organization-Id`
   * EXCLUSIVEMENT sur les routes `/organizations/*` concernées (SF-015A).
   */
  organizationId?: string | null;
  /** Délai d'attente maximal en millisecondes (défaut 15000 ms) */
  timeoutMs?: number;
}

export interface HttpBinaryResponse {
  blob: Blob;
  contentType: string;
  fileName: string | null;
}

type UnauthorizedHandler = (error: ScholarFindApiError) => void;
const unauthorizedHandlers = new Set<UnauthorizedHandler>();

export function registerUnauthorizedHandler(handler: UnauthorizedHandler): () => void {
  unauthorizedHandlers.add(handler);
  return () => {
    unauthorizedHandlers.delete(handler);
  };
}

function notifyUnauthorized(error: ScholarFindApiError): void {
  clearAccessToken();
  for (const handler of unauthorizedHandlers) {
    try {
      handler(error);
    } catch {
      // Isoler les erreurs des abonnés UI
    }
  }
}

type AuthRefreshHandler = () => Promise<string | null>;
let authRefreshHandler: AuthRefreshHandler | null = null;
let inFlightHttpRefresh: Promise<string | null> | null = null;

/**
 * Enregistre le gestionnaire unique de renouvellement de JWT (FE-010D `single-flight`).
 */
export function registerAuthRefreshHandler(
  handler: AuthRefreshHandler | null
): () => void {
  authRefreshHandler = handler;
  return () => {
    if (authRefreshHandler === handler) {
      authRefreshHandler = null;
    }
  };
}

async function runSingleFlightRefresh(): Promise<string | null> {
  if (!authRefreshHandler) {
    return null;
  }
  if (!inFlightHttpRefresh) {
    const handler = authRefreshHandler;
    inFlightHttpRefresh = (async () => {
      try {
        return await handler();
      } catch {
        return null;
      } finally {
        inFlightHttpRefresh = null;
      }
    })();
  }
  return inFlightHttpRefresh;
}

const NON_REFRESHABLE_AUTH_PATHS = new Set<string>([
  '/auth/login',
  '/auth/register',
  '/auth/register/student',
  '/auth/refresh',
  '/auth/logout',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/auth/password/forgot',
  '/auth/password/reset',
]);

const MUTATING_HTTP_METHODS = new Set<string>(['POST', 'PUT', 'PATCH', 'DELETE']);
const SAFE_AUTO_RETRY_METHODS = new Set<string>(['GET', 'HEAD', 'PUT', 'DELETE']);

function canRetryAfter401(
  method: string,
  cleanPath: string,
  options: HttpRequestOptions,
  alreadyRetried: boolean
): boolean {
  if (alreadyRetried) return false;
  if (!authRefreshHandler) return false;
  if (options.skipAuthRefresh || options.skipAuthHeader) return false;
  if (NON_REFRESHABLE_AUTH_PATHS.has(cleanPath)) return false;

  if (options.retryOnUnauthorized === true) {
    return true;
  }
  return SAFE_AUTO_RETRY_METHODS.has(method);
}

export function parseRetryAfterHeader(header: string | null): number | undefined {
  if (!header) return undefined;
  const trimmed = header.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const diffSec = Math.ceil((dateMs - Date.now()) / 1000);
    return diffSec > 0 ? diffSec : 0;
  }
  return undefined;
}

export function parseContentDispositionFileName(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const basicMatch = header.match(/filename="?([^";]+)"?/i);
  return basicMatch?.[1]?.trim() || null;
}

/**
 * Client HTTP centralisé pour le backend Java Spring Boot (FE-010B/C/D & OpenAPI v1.2.15).
 *
 * GARDE-FOUS :
 * - Refuse tout appel réseau si le mode courant est 'mock'.
 * - Lit le JWT exclusivement depuis `tokenStore` en mémoire (jamais `localStorage`).
 * - Envoie `credentials: 'include'` pour les cookies sécurisés `sf_refresh` / `XSRF-TOKEN`.
 * - Relit dynamiquement `XSRF-TOKEN` et injecte `X-XSRF-TOKEN` sur les mutations (`POST/PUT/PATCH/DELETE`),
 *   y compris après rotation lors d'un refresh, sans jamais lire `sf_refresh`.
 * - Transmet `X-Organization-Id` uniquement sur les routes `/organizations/*` lorsque demandé.
 * - Intercepteur 401 `single-flight` borné à 1 tentative max et sans rejeu aveugle des POST non idempotents.
 */
export async function executeHttpRequest<TResponse>(
  options: HttpRequestOptions
): Promise<TResponse> {
  return executeHttpRequestInternal<TResponse>(options, false);
}

async function executeHttpRequestInternal<TResponse>(
  options: HttpRequestOptions,
  alreadyRetried: boolean
): Promise<TResponse> {
  const config = getApiRuntimeConfig();

  if (config.mode !== 'real') {
    throw new ScholarFindApiError({
      status: 0,
      path: options.path,
      code: 'MOCK_MODE_ACTIVE',
      message:
        'Le frontend est actuellement en mode démonstration (mock). Configurez VITE_API_MODE=real lorsque le serveur Spring Boot est démarré.',
    });
  }

  const method = (options.method || 'GET').toUpperCase();
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const cleanPath = options.path.startsWith('/') ? options.path : `/${options.path}`;
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:3000';
  const url = new URL(`${baseUrl}${cleanPath}`, origin);

  if (options.query) {
    Object.entries(options.query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const isMultipart =
    options.bodyType === 'multipart' ||
    (typeof FormData !== 'undefined' && options.body instanceof FormData);

  const headers: Record<string, string> = {
    Accept:
      options.responseType === 'blob'
        ? 'application/octet-stream, application/json'
        : 'application/json',
    ...options.headers,
  };

  if (options.body !== undefined && !isMultipart && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (!options.skipAuthHeader) {
    const inMemoryToken = getAccessToken();
    if (inMemoryToken) {
      headers['Authorization'] = `Bearer ${inMemoryToken}`;
    }
  }

  // Relecture dynamique du cookie XSRF-TOKEN à chaque mutation (prend en compte la rotation CSRF)
  if (MUTATING_HTTP_METHODS.has(method) && !headers['X-XSRF-TOKEN']) {
    const xsrfToken = readXsrfTokenFromCookie();
    if (xsrfToken) {
      headers['X-XSRF-TOKEN'] = xsrfToken;
    }
  }

  // Transmission de X-Organization-Id strictement réservée aux routes /organizations/*
  if (
    options.organizationId &&
    cleanPath.startsWith('/organizations/') &&
    !headers['X-Organization-Id']
  ) {
    headers['X-Organization-Id'] = options.organizationId;
  }

  const requestBody: BodyInit | undefined =
    options.body === undefined
      ? undefined
      : isMultipart
      ? (options.body as FormData)
      : JSON.stringify(options.body);

  const timeoutMs = options.timeoutMs ?? 15_000;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timerId =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      body: requestBody,
      credentials: 'include',
      signal: controller?.signal,
    });
  } catch (err: unknown) {
    const isAbort =
      typeof err === 'object' &&
      err !== null &&
      'name' in err &&
      (err as { name?: string }).name === 'AbortError';
    throw new ScholarFindApiError({
      status: isAbort ? 504 : 503,
      path: cleanPath,
      code: isAbort ? 'REQUEST_TIMEOUT' : 'BACKEND_UNREACHABLE',
      isNetworkError: !isAbort,
      isTimeout: isAbort,
      message: isAbort
        ? `Le serveur backend (${baseUrl}) n'a pas répondu dans le délai imparti.`
        : `Impossible de joindre le backend Java Spring Boot (${baseUrl}). Vérifiez que le serveur est démarré.`,
    });
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }

  // Intercepteur 401 contrôlé (1 unique tentative via single-flight refresh)
  if (
    response.status === 401 &&
    canRetryAfter401(method, cleanPath, options, alreadyRetried)
  ) {
    const refreshedToken = await runSingleFlightRefresh();
    if (refreshedToken) {
      return executeHttpRequestInternal<TResponse>(options, true);
    }
  }

  if (response.status === 204 || options.responseType === 'void') {
    if (response.ok) {
      return undefined as unknown as TResponse;
    }
  }

  if (response.ok && options.responseType === 'blob') {
    const blob = await response.blob();
    const binaryResult: HttpBinaryResponse = {
      blob,
      contentType:
        response.headers.get('Content-Type') || blob.type || 'application/octet-stream',
      fileName: parseContentDispositionFileName(
        response.headers.get('Content-Disposition')
      ),
    };
    return binaryResult as unknown as TResponse;
  }

  const text = await response.text();
  const trimmedText = text.trim();

  if (response.ok && trimmedText.length === 0) {
    return undefined as unknown as TResponse;
  }

  let parsed: unknown = null;
  if (trimmedText.length > 0) {
    try {
      parsed = JSON.parse(trimmedText);
    } catch {
      if (response.ok) {
        throw new ScholarFindApiError({
          status: response.status,
          path: cleanPath,
          code: 'INVALID_JSON_RESPONSE',
          message: `Réponse JSON invalide reçue du serveur lors de l'appel à ${cleanPath}.`,
        });
      }
      parsed = null;
    }
  }

  if (!response.ok) {
    const errDto = (parsed || {}) as Partial<ApiErrorDto>;
    const retryAfterSeconds = parseRetryAfterHeader(response.headers.get('Retry-After'));
    const apiError = new ScholarFindApiError({
      status: response.status,
      path: errDto.path || cleanPath,
      code: errDto.code || errDto.error || `HTTP_${response.status}`,
      traceId: errDto.traceId,
      validationErrors: errDto.validationErrors,
      retryAfterSeconds,
      message:
        errDto.message ||
        `Erreur HTTP ${response.status} lors de l'appel à ${cleanPath}.`,
    });

    if (
      response.status === 401 &&
      !options.skipUnauthorizedHandler &&
      !options.skipAuthHeader
    ) {
      notifyUnauthorized(apiError);
    }

    throw apiError;
  }

  return parsed as TResponse;
}
