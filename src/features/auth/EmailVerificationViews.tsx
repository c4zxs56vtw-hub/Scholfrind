import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { BACKEND_CAPABILITIES } from '../../api/apiConfig';
import { formatApiErrorForUser } from '../../api/errorMessages';
import { ScholarFindApiError } from '../../api/httpClient';
import { authApiService } from '../../api/services/scholarfindServices';
import { useApp } from '../../context/AppContext';
import { AuthBrandHeader } from './AuthPages';
import {
  getWorkspaceDisplayLabel,
  resolveDefaultWorkspacePathForRole,
} from './authAndPartnerLogic';
import { UserRole } from '../../types';
import {
  classifyRecoveryTokenError,
  computeCooldownRemainingSeconds,
  createInitialEmailVerificationState,
  createSingleFlightGuard,
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  extractAndSanitizeTokenFromSearch,
  GENERIC_RESEND_VERIFICATION_MESSAGE,
  maskEmailAddress,
  RecoveryTokenErrorState,
  resolveMockRecoveryTokenScenario,
  resolveNextCooldownSeconds,
  resolvePostEmailVerificationOutcome,
  validateEmailInput,
} from './authRecoveryLogic';

/**
 * 1. ÉCRAN POST-INSCRIPTION & ATTENTE DE VÉRIFICATION EMAIL
 * Réutilisé après inscription (`RegisterPage`) et lorsqu'aucun jeton n'est présent sur `/verification-email`.
 */
export const EmailVerificationPendingPanel: React.FC<{
  email: string;
  fullName?: string;
  cooldownSeconds?: number;
  targetWorkspace?: UserRole;
}> = ({
  email,
  fullName,
  cooldownSeconds = DEFAULT_RESEND_COOLDOWN_SECONDS,
  targetWorkspace,
}) => {
  const { apiConfig, currentUser, isAuthenticated } = useApp();
  const navigate = useNavigate();

  const isRealMode = apiConfig.mode === 'real';
  const isRealVerificationEnabled = BACKEND_CAPABILITIES.emailVerification;
  const maskedEmail = maskEmailAddress(email);

  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const resendGuardRef = useRef(createSingleFlightGuard());

  useEffect(() => {
    if (cooldownUntilMs === null) {
      setRemainingSeconds(0);
      return;
    }
    const tick = () => {
      const rem = computeCooldownRemainingSeconds(cooldownUntilMs, Date.now());
      setRemainingSeconds(rem);
      if (rem <= 0) {
        setCooldownUntilMs(null);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntilMs]);

  const handleResendClick = async () => {
    if (remainingSeconds > 0 || !resendGuardRef.current.tryAcquire()) return;
    setResendError(null);
    setResendFeedback(null);

    if (isRealMode && !isRealVerificationEnabled) {
      setResendError(
        'L’envoi réel d’emails de vérification sera activé lors du déploiement du lot backend SF-010C.'
      );
      resendGuardRef.current.release();
      return;
    }

    const validation = validateEmailInput(email);
    if (!validation.valid) {
      setResendError(validation.error || 'Adresse email invalide.');
      resendGuardRef.current.release();
      return;
    }

    setIsResending(true);
    try {
      if (isRealMode) {
        const res = await authApiService.resendVerificationEmail(email);
        setResendFeedback(res.message || GENERIC_RESEND_VERIFICATION_MESSAGE);
      } else {
        setResendFeedback(
          `[Simulation mode démonstration] ${GENERIC_RESEND_VERIFICATION_MESSAGE}`
        );
      }
      const nextSeconds = resolveNextCooldownSeconds(undefined, cooldownSeconds);
      setCooldownUntilMs(Date.now() + nextSeconds * 1000);
    } catch (err) {
      const formatted = formatApiErrorForUser(err);
      setResendError(formatted.message);
      if (formatted.retryAfterSeconds && formatted.retryAfterSeconds > 0) {
        const retryWait = Math.ceil(formatted.retryAfterSeconds);
        setCooldownUntilMs(Date.now() + retryWait * 1000);
      }
    } finally {
      setIsResending(false);
      resendGuardRef.current.release();
    }
  };

  const activeWorkspace: UserRole =
    targetWorkspace || currentUser?.activeWorkspace || currentUser?.role || 'STUDENT';
  const targetSpacePath = resolveDefaultWorkspacePathForRole(activeWorkspace);
  const continueButtonLabel =
    activeWorkspace === 'USER'
      ? 'Continuer vers Mon compte'
      : activeWorkspace === 'STUDENT'
      ? 'Continuer vers mon espace étudiant'
      : `Continuer vers ${getWorkspaceDisplayLabel(activeWorkspace)}`;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10 sm:px-6">
      <AuthBrandHeader />
      <div
        className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-8 shadow-sm space-y-5"
        data-testid={
          isRealMode && !isRealVerificationEnabled
            ? 'real-registration-success-screen'
            : 'email-verification-screen'
        }
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF0FF] text-[#3457D5] shrink-0">
            <Mail className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF0FF] px-2.5 py-1 text-xs font-bold text-[#3457D5]">
              {isRealMode && !isRealVerificationEnabled
                ? 'Compte créé · Vérification en attente (SF-010C)'
                : isRealMode
                ? 'Confirmation d’adresse email'
                : 'Vérification email (Simulation démo)'}
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#203454]">
              Vérifiez votre adresse email
            </h1>
          </div>
        </div>

        {isRealMode && !isRealVerificationEnabled ? (
          <div className="space-y-3 text-sm text-[#5A6E8C] leading-relaxed">
            <p className="break-words">
              {fullName ? (
                <>
                  Bienvenue sur SCHOLARFIND,{' '}
                  <strong className="text-[#203454]">{fullName}</strong>.{' '}
                </>
              ) : null}
              Votre compte personnel associé à{' '}
              <strong className="text-[#203454] break-all">
                {maskedEmail || email}
              </strong>{' '}
              a été créé avec le rôle <strong className="text-[#203454]">STUDENT</strong> et un
              profil académique privé par défaut.
            </p>
            <div className="rounded-xl border border-[#DCE6F7] bg-[#F8FAFD] p-4 text-xs text-[#5A6E8C] space-y-1.5">
              <p className="font-bold text-[#203454] flex items-center gap-1.5">
                <Info className="h-4 w-4 text-[#3457D5] shrink-0" />
                <span>Statut : adresse email non vérifiée (en attente de SF-010C)</span>
              </p>
              <p>
                Aucun email de vérification n’a encore été envoyé : l’envoi SMTP et la validation par lien seront activés dès la mise en service du lot backend <code className="font-mono text-[#203454]">SF-010C</code>. Votre accès à l’espace étudiant reste pleinement ouvert.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5 text-sm text-[#5A6E8C] leading-relaxed">
            <p className="break-words">
              {fullName ? (
                <>
                  Bienvenue, <strong className="text-[#203454]">{fullName}</strong>.{' '}
                </>
              ) : null}
              Pour sécuriser votre compte SCHOLARFIND, un lien de confirmation est destiné à{' '}
              <strong className="text-[#203454] break-all" data-testid="masked-verification-email">
                {maskedEmail}
              </strong>
              .
            </p>

            <ol className="rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] p-4 space-y-2 text-xs text-[#253047] list-decimal list-inside">
              <li>Ouvrez le message intitulé « Confirmez votre adresse email SCHOLARFIND ».</li>
              <li>Cliquez sur le lien sécurisé pour ouvrir la page de confirmation.</li>
              <li>Validez explicitement votre adresse pour débloquer les démarches sensibles.</li>
            </ol>

            <p className="text-xs text-[#5A6E8C] flex items-start gap-2">
              <Info className="h-4 w-4 text-[#3457D5] shrink-0 mt-0.5" />
              <span>
                Vous ne voyez pas le message ? Pensez à vérifier votre dossier{' '}
                <strong className="text-[#203454]">Courriers indésirables (Spam)</strong> ou{' '}
                <strong className="text-[#203454]">Promotions</strong> avant de demander un nouvel envoi.
              </span>
            </p>
          </div>
        )}

        {resendFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#B8E6D4] bg-[#DDF5EB]/70 p-3.5 text-xs font-medium text-[#14533C]"
          >
            {resendFeedback}
          </div>
        )}

        {resendError && (
          <div
            role="alert"
            className="rounded-xl border border-[#F5C2C2] bg-[#FCE8E8] p-3.5 text-xs font-medium text-[#9E2A2A] flex items-start gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{resendError}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            data-testid="verification-continue-workspace-btn"
            onClick={() => navigate(isAuthenticated ? targetSpacePath : '/connexion', { replace: true })}
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] transition-colors motion-reduce:transition-none cursor-pointer"
          >
            <span>{continueButtonLabel}</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleResendClick}
            disabled={isResending || remainingSeconds > 0 || (isRealMode && !isRealVerificationEnabled)}
            data-testid="resend-verification-btn"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F4] bg-white px-4 py-3 text-xs font-bold text-[#203454] hover:border-[#3457D5] hover:text-[#3457D5] disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none cursor-pointer"
          >
            {isResending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none shrink-0" />
                <span>Envoi en cours…</span>
              </>
            ) : remainingSeconds > 0 ? (
              <>
                <Clock className="h-4 w-4 shrink-0 text-[#3457D5]" />
                <span className="tabular-nums">Renvoyer dans {remainingSeconds} s</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 shrink-0" />
                <span>
                  {isRealMode && !isRealVerificationEnabled
                    ? 'Renvoi bientôt actif (SF-010C)'
                    : 'Renvoyer le lien'}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Zone de test explicite réservée exclusivement au mode démonstration (mock) */}
        {!isRealMode && (
          <div className="border-t border-[#E2E8F4] pt-4 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#69768C]">
              Simulation mode démonstration (aucun appel serveur)
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/verification-email?token=demo-valid"
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#EBF0FF] px-3.5 py-2 text-xs font-bold text-[#3457D5] hover:bg-[#3457D5] hover:text-white transition-colors"
              >
                <MailCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Ouvrir le lien de confirmation simulé</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

type VerificationPageStatus =
  | 'TOKEN_MISSING'
  | 'TOKEN_RECEIVED'
  | 'VERIFYING'
  | 'VERIFIED'
  | RecoveryTokenErrorState;

/**
 * 2. PAGE PUBLIQUE DE CONFIRMATION DE L'ADRESSE EMAIL (/verification-email)
 *
 * RÈGLES CRITIQUES :
 * - Extrait le jeton une seule fois et le retire immédiatement de la barre d'adresse (history.replaceState).
 * - Ne consomme JAMAIS automatiquement le jeton dans un useEffect (confirmation explicite par clic).
 * - N'authentifie JAMAIS automatiquement un visiteur sur la seule base du lien.
 */
export const EmailVerificationPage: React.FC = () => {
  const {
    apiConfig,
    isAuthenticated,
    currentUser,
    verifyCurrentStudentEmail,
    refreshCurrentUserFromApi,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const isRealMode = apiConfig.mode === 'real';
  const isRealVerificationEnabled = BACKEND_CAPABILITIES.emailVerification;

  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<VerificationPageStatus>('TOKEN_MISSING');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [verifiedCtaPath, setVerifiedCtaPath] = useState<string>('/connexion');

  // Formulaire de demande d'un nouveau lien
  const [resendEmail, setResendEmail] = useState<string>(
    isAuthenticated && currentUser?.email ? currentUser.email : ''
  );
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const tokenExtractedRef = useRef(false);
  const verifyGuardRef = useRef(createSingleFlightGuard());
  const resendGuardRef = useRef(createSingleFlightGuard());
  const statusHeadingRef = useRef<HTMLHeadingElement>(null);

  // Extraction idempotente (StrictMode-safe) + purge immédiate du `?token=` de l'URL
  useEffect(() => {
    if (tokenExtractedRef.current) return;
    tokenExtractedRef.current = true;

    const extracted = extractAndSanitizeTokenFromSearch(
      location.search,
      location.pathname
    );
    if (extracted.hadToken && typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState(null, '', extracted.cleanUrl);
    }

    const initial = createInitialEmailVerificationState(extracted.token);
    setToken(initial.token);
    setStatus(initial.status);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (cooldownUntilMs === null) {
      setRemainingSeconds(0);
      return;
    }
    const tick = () => {
      const rem = computeCooldownRemainingSeconds(cooldownUntilMs, Date.now());
      setRemainingSeconds(rem);
      if (rem <= 0) setCooldownUntilMs(null);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntilMs]);

  useEffect(() => {
    if (status !== 'TOKEN_MISSING' && status !== 'TOKEN_RECEIVED') {
      statusHeadingRef.current?.focus();
    }
  }, [status]);

  const handleConfirmVerification = async () => {
    if (!token || !verifyGuardRef.current.tryAcquire()) return;

    if (isRealMode && !isRealVerificationEnabled) {
      setStatus('SERVICE_UNAVAILABLE');
      setStatusMessage(
        'La vérification d’adresse email par jeton sera activée dès le déploiement du lot backend SF-010C. Aucune requête n’a été envoyée.'
      );
      verifyGuardRef.current.release();
      return;
    }

    setStatus('VERIFYING');
    setStatusMessage(null);

    try {
      if (isRealMode) {
        const res = await authApiService.verifyEmailAddress(token);
        const verifiedAt = res?.emailVerifiedAt || new Date().toISOString();
        const outcome = resolvePostEmailVerificationOutcome({
          hasActiveSession: isAuthenticated,
          currentUser: isAuthenticated ? currentUser : null,
          emailVerifiedAt: verifiedAt,
        });
        if (outcome.shouldRefreshAuthMe) {
          await refreshCurrentUserFromApi();
        }
        setToken(null);
        setVerifiedCtaPath(outcome.primaryCtaPath);
        setStatus('VERIFIED');
        setStatusMessage(
          res?.message || 'Votre adresse email a été confirmée avec succès.'
        );
        return;
      }

      // Mode démonstration (mock) : scénarios déterministes clairement identifiés
      const scenario = resolveMockRecoveryTokenScenario(token);
      if (scenario.outcome === 'SUCCESS') {
        const verifiedAt = new Date().toISOString();
        const outcome = resolvePostEmailVerificationOutcome({
          hasActiveSession: isAuthenticated,
          currentUser: isAuthenticated ? currentUser : null,
          emailVerifiedAt: verifiedAt,
        });
        if (isAuthenticated) {
          verifyCurrentStudentEmail();
        }
        setToken(null);
        setVerifiedCtaPath(outcome.primaryCtaPath);
        setStatus('VERIFIED');
        setStatusMessage(
          '[Simulation mode démonstration] Votre adresse email a été confirmée avec succès.'
        );
        return;
      }

      const simulatedErrorByOutcome: Record<Exclude<typeof scenario.outcome, 'SUCCESS'>, ScholarFindApiError> = {
        EXPIRED: new ScholarFindApiError({
          status: 400,
          path: '/api/v1/auth/verify-email',
          code: 'TOKEN_EXPIRED',
          message: 'Verification token has expired',
        }),
        INVALID: new ScholarFindApiError({
          status: 400,
          path: '/api/v1/auth/verify-email',
          code: 'VALIDATION_ERROR',
          message: 'Invalid verification token',
        }),
        ALREADY_USED: new ScholarFindApiError({
          status: 409,
          path: '/api/v1/auth/verify-email',
          code: 'CONFLICT',
          message: 'Verification token already used',
        }),
        RATE_LIMITED: new ScholarFindApiError({
          status: 429,
          path: '/api/v1/auth/verify-email',
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many requests',
          retryAfterSeconds: scenario.retryAfterSeconds || 60,
        }),
        SERVICE_UNAVAILABLE: new ScholarFindApiError({
          status: 503,
          path: '/api/v1/auth/verify-email',
          code: 'BACKEND_UNREACHABLE',
          message: 'Service temporarily unavailable',
          isNetworkError: true,
        }),
      };

      const classified = classifyRecoveryTokenError(simulatedErrorByOutcome[scenario.outcome]);
      setStatus(classified.state);
      setStatusMessage(classified.message);
      if (classified.retryAfterSeconds && classified.retryAfterSeconds > 0) {
        setCooldownUntilMs(Date.now() + classified.retryAfterSeconds * 1000);
      }
    } catch (err) {
      const classified = classifyRecoveryTokenError(err);
      setStatus(classified.state);
      setStatusMessage(classified.message);
      if (classified.retryAfterSeconds && classified.retryAfterSeconds > 0) {
        setCooldownUntilMs(Date.now() + classified.retryAfterSeconds * 1000);
      }
    } finally {
      verifyGuardRef.current.release();
    }
  };

  const handleRequestNewLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (remainingSeconds > 0 || !resendGuardRef.current.tryAcquire()) return;
    setResendError(null);
    setResendSuccess(null);

    if (isRealMode && !isRealVerificationEnabled) {
      setResendError(
        'Le renvoi d’emails de vérification sera disponible dès la livraison du lot backend SF-010C.'
      );
      resendGuardRef.current.release();
      return;
    }

    const validation = validateEmailInput(resendEmail);
    if (!validation.valid) {
      setResendError(validation.error || 'Veuillez saisir une adresse email valide.');
      resendGuardRef.current.release();
      return;
    }

    setIsResending(true);
    try {
      if (isRealMode) {
        const res = await authApiService.resendVerificationEmail(resendEmail);
        setResendSuccess(res.message || GENERIC_RESEND_VERIFICATION_MESSAGE);
      } else {
        setResendSuccess(
          `[Simulation mode démonstration] ${GENERIC_RESEND_VERIFICATION_MESSAGE}`
        );
      }
      const nextSeconds = resolveNextCooldownSeconds(undefined, DEFAULT_RESEND_COOLDOWN_SECONDS);
      setCooldownUntilMs(Date.now() + nextSeconds * 1000);
    } catch (err) {
      const formatted = formatApiErrorForUser(err);
      setResendError(formatted.message);
      if (formatted.retryAfterSeconds && formatted.retryAfterSeconds > 0) {
        const retryWait = Math.ceil(formatted.retryAfterSeconds);
        setCooldownUntilMs(Date.now() + retryWait * 1000);
      }
    } finally {
      setIsResending(false);
      resendGuardRef.current.release();
    }
  };

  const applyMockScenario = (demoToken: string) => {
    setToken(demoToken);
    setStatus('TOKEN_RECEIVED');
    setStatusMessage(null);
  };

  const isErrorStatus =
    status === 'EXPIRED' ||
    status === 'INVALID' ||
    status === 'ALREADY_USED' ||
    status === 'RATE_LIMITED' ||
    status === 'SERVICE_UNAVAILABLE' ||
    status === 'GENERIC_ERROR';

  const errorTitles: Record<RecoveryTokenErrorState, string> = {
    EXPIRED: 'Lien de vérification expiré',
    INVALID: 'Lien de vérification invalide',
    ALREADY_USED: 'Lien déjà utilisé',
    RATE_LIMITED: 'Limitation temporaire des tentatives',
    SERVICE_UNAVAILABLE: 'Service temporairement indisponible',
    GENERIC_ERROR: 'Vérification impossible',
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-6 sm:py-10 sm:px-6">
      <AuthBrandHeader />

      <div
        className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-8 shadow-sm space-y-5"
        data-testid="email-verification-page"
      >
        {/* État 1 : Lien reçu — Confirmation explicite requise */}
        {status === 'TOKEN_RECEIVED' && (
          <div className="space-y-4" data-testid="verification-state-received">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF0FF] text-[#3457D5]">
              <MailCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF0FF] px-2.5 py-1 text-xs font-bold text-[#3457D5]">
                <ShieldCheck className="h-3.5 w-3.5" /> Confirmation sécurisée
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#203454]">
                Confirmez votre adresse email
              </h1>
              <p className="text-sm text-[#5A6E8C] leading-relaxed">
                Votre lien de vérification a été reçu. Cliquez sur le bouton ci-dessous pour valider définitivement votre adresse email.
              </p>
            </div>

            {isRealMode && !isRealVerificationEnabled ? (
              <div
                data-testid="email-verification-unavailable-real"
                className="rounded-xl border border-[#DCE6F7] bg-[#F8FAFD] p-4 text-xs text-[#5A6E8C] space-y-1.5"
              >
                <p className="font-bold text-[#203454]">
                  Fonctionnalité en attente du lot backend SF-010C
                </p>
                <p>
                  En mode API réel, la validation serveur (<code className="font-mono text-[#203454]">POST /api/v1/auth/verify-email</code>) n’est pas encore activée. Aucune simulation n’est effectuée.
                </p>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleConfirmVerification}
              data-testid="confirm-email-token-btn"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] transition-colors motion-reduce:transition-none cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Confirmer mon adresse email</span>
            </button>
          </div>
        )}

        {/* État 2 : Vérification en cours */}
        {status === 'VERIFYING' && (
          <div
            className="py-6 text-center space-y-3"
            role="status"
            aria-live="polite"
            data-testid="verification-state-loading"
          >
            <Loader2 className="h-8 w-8 mx-auto text-[#3457D5] animate-spin motion-reduce:animate-none" />
            <h1
              ref={statusHeadingRef}
              tabIndex={-1}
              className="text-lg font-extrabold text-[#203454] focus:outline-none"
            >
              Vérification de votre adresse email en cours…
            </h1>
            <p className="text-xs text-[#5A6E8C]">
              Veuillez patienter quelques instants sans fermer cette page.
            </p>
          </div>
        )}

        {/* État 3 : Vérification réussie */}
        {status === 'VERIFIED' && (
          <div className="space-y-4" data-testid="verification-state-success">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DDF5EB] text-[#1F8A5C]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#DDF5EB] px-2.5 py-1 text-xs font-bold text-[#14533C]">
                Adresse confirmée
              </span>
              <h1
                ref={statusHeadingRef}
                tabIndex={-1}
                className="text-xl sm:text-2xl font-extrabold text-[#203454] focus:outline-none"
              >
                Votre adresse email est vérifiée
              </h1>
              <p className="text-sm text-[#5A6E8C] leading-relaxed">
                {statusMessage || 'Votre adresse email a été confirmée avec succès.'}
              </p>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => navigate(verifiedCtaPath, { replace: true })}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] transition-colors motion-reduce:transition-none cursor-pointer"
              >
                <span>
                  {isAuthenticated
                    ? 'Retourner à mon tableau de bord'
                    : 'Se connecter à mon compte'}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        )}

        {/* États 4..8 : Jeton absent ou erreurs (expiré, invalide, déjà utilisé, 429, indisponible) */}
        {(status === 'TOKEN_MISSING' || isErrorStatus) && (
          <div
            className="space-y-4"
            data-testid={
              status === 'TOKEN_MISSING'
                ? 'verification-state-missing'
                : `verification-state-${status.toLowerCase()}`
            }
          >
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                status === 'TOKEN_MISSING'
                  ? 'bg-[#EBF0FF] text-[#3457D5]'
                  : 'bg-[#FCE8E8] text-[#C93B3B]'
              }`}
            >
              {status === 'TOKEN_MISSING' ? (
                <Mail className="h-6 w-6" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              )}
            </div>

            <div className="space-y-1.5">
              <h1
                ref={statusHeadingRef}
                tabIndex={-1}
                className="text-xl sm:text-2xl font-extrabold text-[#203454] focus:outline-none"
              >
                {status === 'TOKEN_MISSING'
                  ? 'Vérifiez votre adresse email'
                  : errorTitles[status]}
              </h1>
              <p className="text-sm text-[#5A6E8C] leading-relaxed">
                {status === 'TOKEN_MISSING'
                  ? isRealMode && !isRealVerificationEnabled
                    ? 'La vérification d’adresse email par SMTP sera activée dans le lot backend SF-010C. Votre espace étudiant reste accessible.'
                    : 'Saisissez votre adresse email ci-dessous pour recevoir un nouveau lien de vérification.'
                  : statusMessage}
              </p>
            </div>

            {isRealMode && !isRealVerificationEnabled ? (
              <div
                data-testid="email-verification-unavailable-real"
                className="rounded-xl border border-[#DCE6F7] bg-[#F8FAFD] p-4 text-xs text-[#5A6E8C] space-y-1.5"
              >
                <p className="font-bold text-[#203454]">
                  Service en attente de SF-010C
                </p>
                <p>
                  Les endpoints <code className="font-mono text-[#203454]">POST /api/v1/auth/verify-email</code> et <code className="font-mono text-[#203454]">POST /api/v1/auth/resend-verification</code> ne sont pas encore activés en mode API réel.
                </p>
              </div>
            ) : (
              <form onSubmit={handleRequestNewLink} noValidate className="space-y-3.5 pt-1">
                <div>
                  <label
                    htmlFor="verify-resend-email"
                    className="block text-xs font-bold text-[#203454] mb-1.5"
                  >
                    Adresse email associée au compte
                  </label>
                  <input
                    id="verify-resend-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="prenom.nom@universite.cm"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] px-3.5 py-2.5 text-sm text-[#253047] focus:border-[#3457D5] focus:bg-white focus:outline-none"
                  />
                </div>

                {resendSuccess && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-[#B8E6D4] bg-[#DDF5EB]/70 p-3 text-xs font-medium text-[#14533C]"
                  >
                    {resendSuccess}
                  </div>
                )}

                {resendError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#F5C2C2] bg-[#FCE8E8] p-3 text-xs font-medium text-[#9E2A2A] flex items-start gap-2"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{resendError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isResending || remainingSeconds > 0}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none cursor-pointer"
                >
                  {isResending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                      <span>Envoi en cours…</span>
                    </>
                  ) : remainingSeconds > 0 ? (
                    <>
                      <Clock className="h-4 w-4" />
                      <span className="tabular-nums">
                        Renvoyer un lien dans {remainingSeconds} s
                      </span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      <span>Demander un nouveau lien</span>
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="pt-2 border-t border-[#E2E8F4] flex flex-wrap items-center justify-between gap-2 text-xs">
              <Link
                to={isAuthenticated ? '/etudiant/tableau-de-bord' : '/connexion'}
                className="min-h-[44px] inline-flex items-center gap-1.5 font-bold text-[#5A6E8C] hover:text-[#203454]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>
                  {isAuthenticated
                    ? 'Retour à mon espace étudiant'
                    : 'Retour à la connexion'}
                </span>
              </Link>
              {!isAuthenticated && (
                <Link
                  to="/inscription"
                  className="min-h-[44px] inline-flex items-center font-bold text-[#3457D5] hover:underline"
                >
                  Créer un compte
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Sélecteur de scénarios explicitement réservé au mode démonstration (mock) */}
        {!isRealMode && (
          <div className="border-t border-[#E2E8F4] pt-4 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#69768C]">
              Simulation des états (mode démonstration uniquement)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Lien valide', token: 'demo-valid' },
                { label: 'Expiré', token: 'demo-expired' },
                { label: 'Invalide', token: 'demo-invalid' },
                { label: 'Déjà utilisé', token: 'demo-used' },
                { label: '429 Limité', token: 'demo-rate-limit' },
                { label: 'Indisponible', token: 'demo-unavailable' },
              ].map((item) => (
                <button
                  key={item.token}
                  type="button"
                  onClick={() => applyMockScenario(item.token)}
                  className="min-h-[36px] rounded-lg border border-[#E2E8F4] bg-[#F8FAFD] px-2.5 py-1 text-[11px] font-semibold text-[#253047] hover:border-[#3457D5] hover:text-[#3457D5] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 3. BANNIÈRE DISCRÈTE DU TABLEAU DE BORD ÉTUDIANT (jamais bloquante)
 * Affichée uniquement lorsque l'utilisateur connecté a `emailVerified === false`.
 */
export const UnverifiedEmailBanner: React.FC = () => {
  const { apiConfig, isAuthenticated, currentUser } = useApp();

  if (!isAuthenticated || currentUser.emailVerified !== false) {
    return null;
  }

  const isRealMode = apiConfig.mode === 'real';
  const isRealVerificationEnabled = BACKEND_CAPABILITIES.emailVerification;
  const masked = maskEmailAddress(currentUser.email);

  return (
    <section
      aria-label="Statut de vérification de l’adresse email"
      data-testid="unverified-email-banner"
      className="rounded-2xl border border-[#DCE6F7] bg-[#EBF0FF]/60 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-[#DCE6F7] text-[#3457D5] shrink-0">
          <Mail className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#203454]">
            Adresse email non vérifiée ({masked})
          </p>
          <p className="text-xs text-[#5A6E8C] leading-relaxed">
            {isRealMode && !isRealVerificationEnabled
              ? 'Votre espace étudiant reste accessible. La vérification email par lien sera activée dans le lot SF-010C.'
              : 'Votre espace reste accessible. Confirmez votre adresse pour sécuriser votre compte et débloquer les démarches officielles.'}
          </p>
        </div>
      </div>

      <Link
        to="/verification-email"
        className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-[#3457D5] px-3.5 py-2 text-xs font-bold text-[#3457D5] hover:bg-[#3457D5] hover:text-white transition-colors motion-reduce:transition-none shrink-0"
      >
        <span>Vérifier mon email</span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
      </Link>
    </section>
  );
};
