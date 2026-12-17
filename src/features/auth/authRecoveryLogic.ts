import { ScholarFindApiError } from '../../api/httpClient';
import { UserAccount } from '../../types';
import {
  evaluatePasswordStrength,
  resolveDefaultWorkspacePathForRole,
} from './authAndPartnerLogic';

/**
 * Logique métier pure FE-010C : vérification d'adresse email et récupération du mot de passe.
 *
 * RÈGLES DE SÉCURITÉ & CONCEPTION :
 * - Aucun accès DOM direct, aucun stockage dans localStorage/sessionStorage, aucun appel réseau.
 * - Confirmation explicite obligatoire avant consommation d'un jeton de vérification email
 *   (jamais d'auto-consommation dans useEffect).
 * - Nettoyage immédiat du paramètre `token` dans l'URL après extraction.
 * - Assainissement des chaînes susceptibles d'être journalisées.
 * - Distinction explicite des simulations en mode démonstration (mock).
 */

export const DEFAULT_RESEND_COOLDOWN_SECONDS = 60;

export const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'Si un compte est associé à cette adresse, vous recevrez un email contenant les instructions pour réinitialiser votre mot de passe.';

export const GENERIC_RESEND_VERIFICATION_MESSAGE =
  'Si un compte correspond à cette adresse et nécessite une vérification, un nouveau lien de confirmation vient d’être envoyé.';

export const SF010C_PUBLIC_HTTP_POLICY = {
  skipAuthHeader: true as const,
  skipUnauthorizedHandler: true as const,
};

export type EmailVerificationInitialStatus = 'TOKEN_MISSING' | 'TOKEN_RECEIVED';

export type RecoveryTokenErrorState =
  | 'EXPIRED'
  | 'INVALID'
  | 'ALREADY_USED'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'GENERIC_ERROR';

export interface ExtractedTokenResult {
  token: string | null;
  cleanUrl: string;
  hadToken: boolean;
}

export interface EmailValidationResult {
  valid: boolean;
  error?: string;
}

export interface PasswordResetValidationResult {
  valid: boolean;
  fieldErrors: {
    newPassword?: string;
    confirmPassword?: string;
  };
  error?: string;
}

export interface SingleFlightGuard {
  tryAcquire: () => boolean;
  release: () => void;
  isPending: () => boolean;
}

export interface ClassifiedTokenError {
  state: RecoveryTokenErrorState;
  message: string;
  retryAfterSeconds?: number;
}

export interface PostEmailVerificationOutcome {
  shouldRefreshAuthMe: boolean;
  autoAuthenticated: boolean;
  updatedUser: UserAccount | null;
  primaryCtaPath: string;
  hideVerificationBanner: boolean;
}

export interface FinalizedPasswordResetSummary {
  clearedMemorySession: boolean;
  autoReauthenticated: boolean;
  sessionsRevokedNotice: string;
  confirmationTitle: string;
  loginPath: string;
}

export interface MockRecoveryTokenScenario {
  outcome:
    | 'SUCCESS'
    | 'EXPIRED'
    | 'INVALID'
    | 'ALREADY_USED'
    | 'RATE_LIMITED'
    | 'SERVICE_UNAVAILABLE';
  isMockSimulation: true;
  retryAfterSeconds?: number;
}

/**
 * Masque partiellement la partie locale d'une adresse email pour l'affichage post-inscription
 * (ex: `nadine.kamga@scholarfind.cm` -> `n***a@scholarfind.cm`).
 */
export function maskEmailAddress(email: string): string {
  const clean = (email || '').trim();
  if (!clean) return '';
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0 || atIndex === clean.length - 1) {
    return '***';
  }
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  if (local.length === 1) {
    return `*@${domain}`;
  }
  if (local.length === 2) {
    return `${local.charAt(0)}*@${domain}`;
  }
  return `${local.charAt(0)}***${local.charAt(local.length - 1)}@${domain}`;
}

/**
 * Extrait le jeton depuis la query string et retourne l'URL nettoyée sans le paramètre `token`,
 * tout en préservant les éventuels autres paramètres non sensibles.
 */
export function extractAndSanitizeTokenFromSearch(
  search: string,
  pathname: string
): ExtractedTokenResult {
  const params = new URLSearchParams(search || '');
  const hadToken = params.has('token');
  const rawToken = params.get('token');
  const trimmed = rawToken ? rawToken.trim() : '';

  if (hadToken) {
    params.delete('token');
  }

  const remaining = params.toString();
  const basePath = pathname || '/';
  const cleanUrl = remaining ? `${basePath}?${remaining}` : basePath;

  return {
    token: trimmed.length > 0 ? trimmed : null,
    cleanUrl,
    hadToken,
  };
}

export function validateEmailInput(email: string): EmailValidationResult {
  const clean = (email || '').trim();
  if (!clean) {
    return {
      valid: false,
      error: 'Veuillez saisir votre adresse email.',
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return {
      valid: false,
      error: 'Veuillez saisir une adresse email au format valide.',
    };
  }
  return { valid: true };
}

export function validatePasswordResetForm(input: {
  newPassword: string;
  confirmPassword: string;
}): PasswordResetValidationResult {
  const fieldErrors: { newPassword?: string; confirmPassword?: string } = {};
  const newPassword = input.newPassword ?? '';
  const confirmPassword = input.confirmPassword ?? '';
  const strength = evaluatePasswordStrength(newPassword);

  if (!newPassword.trim()) {
    fieldErrors.newPassword = 'Veuillez saisir un nouveau mot de passe.';
  } else if (newPassword.length < 8) {
    fieldErrors.newPassword = 'Le mot de passe doit contenir au moins 8 caractères.';
  } else if (!strength.isAcceptable) {
    fieldErrors.newPassword =
      'Combinez au moins deux types de caractères (majuscules, minuscules, chiffres ou caractères spéciaux).';
  }

  if (!confirmPassword) {
    fieldErrors.confirmPassword = 'Veuillez confirmer votre nouveau mot de passe.';
  } else if (newPassword !== confirmPassword) {
    fieldErrors.confirmPassword =
      'La confirmation du mot de passe ne correspond pas.';
  }

  const firstError = fieldErrors.newPassword || fieldErrors.confirmPassword;
  return {
    valid: !firstError,
    fieldErrors,
    error: firstError,
  };
}

export function computeCooldownRemainingSeconds(
  cooldownUntilMs: number | null,
  nowMs: number = Date.now()
): number {
  if (cooldownUntilMs === null || !Number.isFinite(cooldownUntilMs)) {
    return 0;
  }
  const diffMs = cooldownUntilMs - nowMs;
  if (diffMs <= 0) {
    return 0;
  }
  return Math.ceil(diffMs / 1000);
}

export function resolveNextCooldownSeconds(
  retryAfterSeconds?: number,
  defaultSeconds: number = DEFAULT_RESEND_COOLDOWN_SECONDS
): number {
  const safeDefault =
    typeof defaultSeconds === 'number' && Number.isFinite(defaultSeconds) && defaultSeconds > 0
      ? Math.ceil(defaultSeconds)
      : DEFAULT_RESEND_COOLDOWN_SECONDS;

  if (
    typeof retryAfterSeconds === 'number' &&
    Number.isFinite(retryAfterSeconds) &&
    retryAfterSeconds > safeDefault
  ) {
    return Math.ceil(retryAfterSeconds);
  }
  return safeDefault;
}

/**
 * État initial d'arrivée sur `/verification-email` :
 * `autoConsumed` est TOUJOURS `false` afin de garantir une confirmation explicite par clic utilisateur.
 */
export function createInitialEmailVerificationState(token: string | null): {
  status: EmailVerificationInitialStatus;
  token: string | null;
  autoConsumed: false;
} {
  const cleanToken = token && token.trim() ? token.trim() : null;
  return {
    status: cleanToken ? 'TOKEN_RECEIVED' : 'TOKEN_MISSING',
    token: cleanToken,
    autoConsumed: false,
  };
}

/**
 * Verrou anti-double soumission / anti-double exécution React StrictMode.
 */
export function createSingleFlightGuard(): SingleFlightGuard {
  let pending = false;
  return {
    tryAcquire: () => {
      if (pending) return false;
      pending = true;
      return true;
    },
    release: () => {
      pending = false;
    },
    isPending: () => pending,
  };
}

/**
 * Classe toute erreur de vérification ou de réinitialisation de jeton sans jamais inventer
 * de signification cachée ni exposer de trace technique interne.
 */
export function classifyRecoveryTokenError(error: unknown): ClassifiedTokenError {
  if (!(error instanceof ScholarFindApiError)) {
    return {
      state: 'GENERIC_ERROR',
      message:
        'Une erreur inattendue est survenue lors du traitement de votre demande. Veuillez réessayer.',
    };
  }

  if (
    error.isNetworkError ||
    error.isTimeout ||
    error.code === 'BACKEND_UNREACHABLE' ||
    error.code === 'REQUEST_TIMEOUT' ||
    error.code === 'FEATURE_NOT_AVAILABLE_YET' ||
    error.status === 503 ||
    error.status === 504 ||
    error.status === 502 ||
    error.status === 501
  ) {
    return {
      state: 'SERVICE_UNAVAILABLE',
      message:
        error.code === 'FEATURE_NOT_AVAILABLE_YET'
          ? 'Ce service sera activé dès le déploiement du lot backend SF-010C.'
          : 'Le service de vérification est temporairement indisponible. Vérifiez votre connexion ou réessayez dans quelques instants.',
    };
  }

  if (error.status === 429 || error.code === 'TOO_MANY_REQUESTS') {
    const wait = error.retryAfterSeconds;
    const waitLabel =
      typeof wait === 'number' && wait > 0
        ? ` Veuillez patienter ${wait} seconde${wait > 1 ? 's' : ''} avant de réessayer.`
        : ' Veuillez patienter quelques instants avant de réessayer.';
    return {
      state: 'RATE_LIMITED',
      retryAfterSeconds: wait,
      message: `Trop de tentatives ont été effectuées.${waitLabel}`,
    };
  }

  const codeUpper = (error.code || '').toUpperCase();
  const msgLower = (error.message || '').toLowerCase();

  if (
    error.status === 409 ||
    codeUpper.includes('ALREADY_USED') ||
    codeUpper.includes('ALREADY_VERIFIED') ||
    codeUpper.includes('CONSUMED') ||
    /already\s*(used|verified|consumed)|déjà\s*(utilisé|vérifié|consommé)/.test(msgLower)
  ) {
    return {
      state: 'ALREADY_USED',
      message:
        'Ce lien a déjà été utilisé ou votre adresse email est déjà confirmée. Vous pouvez vous connecter ou demander un nouveau lien si nécessaire.',
    };
  }

  if (
    codeUpper.includes('EXPIRED') ||
    /expired|expiré/.test(msgLower)
  ) {
    return {
      state: 'EXPIRED',
      message:
        'Ce lien a expiré. Demandez l’envoi d’un nouveau lien pour finaliser votre démarche en toute sécurité.',
    };
  }

  if (
    error.status === 400 ||
    codeUpper.includes('INVALID') ||
    /invalid|invalide|malformed/.test(msgLower)
  ) {
    return {
      state: 'INVALID',
      message:
        'Ce lien est invalide, incomplet ou n’est plus utilisable. Veuillez demander un nouveau lien.',
    };
  }

  if (error.status === 403) {
    return {
      state: 'GENERIC_ERROR',
      message:
        'Cette requête a été refusée par la politique de sécurité du serveur.',
    };
  }

  if (error.status === 415) {
    return {
      state: 'GENERIC_ERROR',
      message:
        'Format de requête non accepté par le serveur (application/json requis).',
    };
  }

  return {
    state: 'GENERIC_ERROR',
    message:
      'Impossible de traiter ce lien pour le moment. Veuillez réessayer ou demander un nouveau lien.',
  };
}

/**
 * Calcule l'état post-vérification email :
 * - Conserve une session déjà active et demande le rafraîchissement `GET /auth/me`.
 * - N'authentifie JAMAIS automatiquement un visiteur non connecté.
 */
export function resolvePostEmailVerificationOutcome(input: {
  hasActiveSession: boolean;
  currentUser: UserAccount | null;
  emailVerifiedAt: string;
}): PostEmailVerificationOutcome {
  if (!input.hasActiveSession || !input.currentUser) {
    return {
      shouldRefreshAuthMe: false,
      autoAuthenticated: false,
      updatedUser: null,
      primaryCtaPath: '/connexion',
      hideVerificationBanner: true,
    };
  }

  const updatedUser: UserAccount = {
    ...input.currentUser,
    emailVerified: true,
    emailVerifiedAt: input.emailVerifiedAt,
  };
  const activeWorkspace = updatedUser.activeWorkspace || updatedUser.role;

  return {
    shouldRefreshAuthMe: true,
    autoAuthenticated: false,
    updatedUser,
    primaryCtaPath: resolveDefaultWorkspacePathForRole(activeWorkspace),
    hideVerificationBanner: true,
  };
}

/**
 * Finalise une réinitialisation réussie du mot de passe :
 * - Purge immédiatement le jeton en mémoire (`tokenStore`).
 * - N'effectue jamais de reconnexion automatique.
 * - Informe de la révocation de toutes les sessions antérieures.
 */
export function finalizePasswordResetSession(input: {
  clearToken: () => void;
}): FinalizedPasswordResetSummary {
  input.clearToken();
  return {
    clearedMemorySession: true,
    autoReauthenticated: false,
    confirmationTitle: 'Votre mot de passe a été modifié avec succès',
    sessionsRevokedNotice:
      'Par mesure de sécurité, toutes vos anciennes sessions actives ont été révoquées. Connectez-vous avec votre nouveau mot de passe.',
    loginPath: '/connexion',
  };
}

/**
 * Résolution déterministe des scénarios simulés en mode démonstration (`mock`) uniquement.
 */
export function resolveMockRecoveryTokenScenario(
  token: string
): MockRecoveryTokenScenario {
  const normalized = (token || '').trim().toLowerCase();
  if (!normalized || normalized.includes('invalid')) {
    return { outcome: 'INVALID', isMockSimulation: true };
  }
  if (normalized.includes('expired')) {
    return { outcome: 'EXPIRED', isMockSimulation: true };
  }
  if (normalized.includes('used')) {
    return { outcome: 'ALREADY_USED', isMockSimulation: true };
  }
  if (normalized.includes('rate-limit') || normalized.includes('429')) {
    return { outcome: 'RATE_LIMITED', isMockSimulation: true, retryAfterSeconds: 60 };
  }
  if (normalized.includes('unavailable') || normalized.includes('503')) {
    return { outcome: 'SERVICE_UNAVAILABLE', isMockSimulation: true };
  }
  return { outcome: 'SUCCESS', isMockSimulation: true };
}

/**
 * Masque tout paramètre `token=...`, jeton Bearer ou JWT avant toute journalisation éventuelle.
 */
export function sanitizeForSafeLogging(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/([?&]token=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, '$1[REDACTED]')
    .replace(/eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g, '[REDACTED_JWT]');
}
