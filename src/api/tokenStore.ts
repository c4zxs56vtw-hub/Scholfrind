/**
 * Stockage exclusivement en mémoire de l'access token JWT RS256 (FE-010B).
 *
 * RÈGLES DE SÉCURITÉ STRICTES :
 * - Aucun jeton d'accès n'est jamais écrit dans localStorage, sessionStorage ou window.
 * - Le refresh token (`sf_refresh`) est un cookie HttpOnly géré exclusivement par le navigateur
 *   et le backend Spring Boot : ce module ne tente jamais de le lire.
 * - Tolérance d'expiration stricte (`Duration.ZERO` côté backend : 900 s exactes).
 * - Un rechargement complet de page (F5) vide naturellement ce module tant que
 *   `POST /api/v1/auth/refresh` (SF-010D) n'est pas disponible.
 */

interface InMemoryTokenState {
  accessToken: string | null;
  expiresAtMs: number | null;
}

const tokenState: InMemoryTokenState = {
  accessToken: null,
  expiresAtMs: null,
};

export function setAccessToken(
  token: string,
  expiresInSeconds = 900,
  nowMs: number = Date.now()
): void {
  const cleanToken = token.trim();
  if (!cleanToken) {
    clearAccessToken();
    return;
  }
  const safeTtlSeconds =
    typeof expiresInSeconds === 'number' && Number.isFinite(expiresInSeconds) && expiresInSeconds > 0
      ? expiresInSeconds
      : 900;
  tokenState.accessToken = cleanToken;
  tokenState.expiresAtMs = nowMs + safeTtlSeconds * 1000;
}

export function isAccessTokenExpired(nowMs: number = Date.now()): boolean {
  if (!tokenState.accessToken || tokenState.expiresAtMs === null) {
    return true;
  }
  return nowMs >= tokenState.expiresAtMs;
}

export function getAccessToken(nowMs: number = Date.now()): string | null {
  if (!tokenState.accessToken) {
    return null;
  }
  if (isAccessTokenExpired(nowMs)) {
    clearAccessToken();
    return null;
  }
  return tokenState.accessToken;
}

export function getAccessTokenExpiresAtMs(): number | null {
  return tokenState.expiresAtMs;
}

export function clearAccessToken(): void {
  tokenState.accessToken = null;
  tokenState.expiresAtMs = null;
}

/**
 * Utilitaire de lecture du cookie non-HttpOnly `XSRF-TOKEN` (préparation SF-010D).
 * Ne lit jamais `sf_refresh` (HttpOnly) et n'appelle jamais de route fictive `/auth/csrf`.
 */
export function readXsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }
  const cookies = document.cookie.split(';');
  for (const part of cookies) {
    const [rawName, ...rest] = part.trim().split('=');
    if (rawName === 'XSRF-TOKEN') {
      const rawValue = rest.join('=');
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }
  return null;
}
