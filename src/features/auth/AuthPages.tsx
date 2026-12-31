import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { BACKEND_CAPABILITIES } from '../../api/apiConfig';
import { formatApiErrorForUser } from '../../api/errorMessages';
import { ScholarFindApiError } from '../../api/httpClient';
import { authApiService } from '../../api/services/scholarfindServices';
import { clearAccessToken } from '../../api/tokenStore';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types';
import {
  evaluatePasswordStrength,
  PasswordStrengthReport,
  resolveDefaultWorkspacePathForRole,
} from './authAndPartnerLogic';
import {
  classifyRecoveryTokenError,
  computeCooldownRemainingSeconds,
  createSingleFlightGuard,
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  extractAndSanitizeTokenFromSearch,
  finalizePasswordResetSession,
  GENERIC_FORGOT_PASSWORD_MESSAGE,
  resolveMockRecoveryTokenScenario,
  resolveNextCooldownSeconds,
  validateEmailInput,
  validatePasswordResetForm,
} from './authRecoveryLogic';
import { EmailVerificationPendingPanel } from './EmailVerificationViews';

/**
 * En-tête minimaliste réutilisable pour les écrans d'authentification
 */
export const AuthBrandHeader: React.FC = () => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <Link
      to="/"
      className="inline-flex items-center gap-2.5 text-[#203454] hover:opacity-90 transition-opacity min-h-[44px]"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3457D5] text-white shadow-sm shrink-0">
        <GraduationCap className="h-5 w-5" />
      </div>
      <div>
        <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#203454]">
          SCHOLAR<span className="text-[#3457D5]">FIND</span>
        </span>
        <span className="hidden sm:block text-[11px] font-medium text-[#5A6E8C]">
          Bourses d’études & Orientation académique
        </span>
      </div>
    </Link>
    <Link
      to="/catalogue"
      className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#E2E8F4] bg-white px-3 py-2 text-xs font-semibold text-[#5A6E8C] hover:border-[#3457D5] hover:text-[#3457D5] transition-colors shrink-0"
    >
      <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
      <span>Catalogue public</span>
    </Link>
  </div>
);

/**
 * Composant réutilisable d'indicateur de robustesse du mot de passe
 */
export const PasswordStrengthIndicator: React.FC<{
  report: PasswordStrengthReport;
}> = ({ report }) => {
  if (report.level === 'EMPTY') return null;

  const barColors: Record<number, string> = {
    1: 'bg-[#C93B3B]',
    2: 'bg-[#E58A3B]',
    3: 'bg-[#3457D5]',
    4: 'bg-[#1F8A5C]',
  };

  const textColors: Record<number, string> = {
    1: 'text-[#C93B3B]',
    2: 'text-[#B25E12]',
    3: 'text-[#3457D5]',
    4: 'text-[#1F8A5C]',
  };

  const activeColor = barColors[report.score] || 'bg-[#E2E8F4]';

  return (
    <div
      className="mt-2.5 rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] p-3"
      data-testid="password-strength-indicator"
    >
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="font-semibold text-[#5A6E8C]">
          Robustesse du mot de passe :
        </span>
        <span className={`font-bold ${textColors[report.score] || 'text-[#5A6E8C]'}`}>
          {report.label}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5 mb-2.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              report.score >= step ? activeColor : 'bg-[#E2E8F4]'
            }`}
          />
        ))}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-[#5A6E8C]">
        <li className="flex items-center gap-1.5">
          <CheckCircle2
            className={`h-3.5 w-3.5 shrink-0 ${
              report.hasMinLength ? 'text-[#1F8A5C]' : 'text-[#C5D1E5]'
            }`}
          />
          <span className={report.hasMinLength ? 'text-[#203454] font-medium' : ''}>
            8 caractères minimum
          </span>
        </li>
        <li className="flex items-center gap-1.5">
          <CheckCircle2
            className={`h-3.5 w-3.5 shrink-0 ${
              report.hasUpperAndLower ? 'text-[#1F8A5C]' : 'text-[#C5D1E5]'
            }`}
          />
          <span className={report.hasUpperAndLower ? 'text-[#203454] font-medium' : ''}>
            Majuscules et minuscules
          </span>
        </li>
        <li className="flex items-center gap-1.5">
          <CheckCircle2
            className={`h-3.5 w-3.5 shrink-0 ${
              report.hasNumber ? 'text-[#1F8A5C]' : 'text-[#C5D1E5]'
            }`}
          />
          <span className={report.hasNumber ? 'text-[#203454] font-medium' : ''}>
            Au moins un chiffre
          </span>
        </li>
        <li className="flex items-center gap-1.5">
          <CheckCircle2
            className={`h-3.5 w-3.5 shrink-0 ${
              report.hasSpecialChar ? 'text-[#1F8A5C]' : 'text-[#C5D1E5]'
            }`}
          />
          <span className={report.hasSpecialChar ? 'text-[#203454] font-medium' : ''}>
            Caractère spécial (!@#$...)
          </span>
        </li>
      </ul>
    </div>
  );
};

// ============================================================================
// 1. INTERFACE DE CONNEXION (/connexion)
// ============================================================================
export const LoginPage: React.FC = () => {
  const {
    users,
    apiConfig,
    authSessionNotice,
    clearAuthSessionNotice,
    authenticateUser,
    switchDemoUser,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const isRealMode = apiConfig.mode === 'real';

  const [email, setEmail] = useState(isRealMode ? '' : 'amina.ndongo@etudiant-demo.cm');
  const [password, setPassword] = useState(isRealMode ? '' : 'Scholar2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(!isRealMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>(
    {}
  );

  const validateFields = () => {
    const errs: { email?: string; password?: string } = {};
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      errs.email = 'Veuillez saisir votre adresse email.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errs.email = 'Le format de l’adresse email est invalide.';
    }

    if (!password) {
      errs.password = 'Veuillez saisir votre mot de passe.';
    } else if (!isRealMode && password.length < 4) {
      errs.password = 'Le mot de passe est trop court.';
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    clearAuthSessionNotice();
    if (!validateFields()) return;

    setIsSubmitting(true);
    try {
      const res = await authenticateUser(email, password, rememberMe);
      if (!res.success || !res.user) {
        if (res.fieldErrors) {
          setFieldErrors((prev) => ({
            ...prev,
            email: res.fieldErrors?.email || prev.email,
            password: res.fieldErrors?.password || prev.password,
          }));
        }
        setErrorMsg(
          res.error ||
            'Impossible de vous authentifier. Vérifiez vos identifiants.'
        );
        return;
      }

      // Redirection automatique basée exclusivement sur l'espace actif retourné
      const activeWorkspace = res.user.activeWorkspace || res.user.role;
      const defaultDestination = resolveDefaultWorkspacePathForRole(activeWorkspace);
      const requestedFrom = (location.state as { from?: string } | null)?.from;
      const prefixByWorkspace: Record<string, string[]> = {
        USER: ['/account', '/compte'],
        STUDENT: ['/etudiant'],
        ORGANIZATION: ['/organisme'],
        CURATOR: ['/curateur'],
        ADMIN: ['/admin'],
      };
      const expectedPrefixes = prefixByWorkspace[activeWorkspace] || ['/etudiant'];
      const destination =
        requestedFrom &&
        expectedPrefixes.some((prefix) => requestedFrom.startsWith(prefix))
          ? requestedFrom
          : defaultDestination;
      navigate(destination, { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDemoSelect = (targetUserId: string) => {
    const user = users.find((u) => u.id === targetUserId);
    if (!user) return;
    setEmail(user.email);
    setPassword('Scholar2026!');
    setErrorMsg(null);
    setFieldErrors({});
  };

  const handleDirectDemoOpen = (targetUserId: string) => {
    const user = users.find((u) => u.id === targetUserId);
    if (!user) return;
    switchDemoUser(user.id);
    navigate(resolveDefaultWorkspacePathForRole(user.role));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8">
      <AuthBrandHeader />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Formulaire de connexion principal */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-8 shadow-sm min-w-0">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF0FF] px-2.5 py-1 text-xs font-bold text-[#3457D5]">
              <Lock className="h-3.5 w-3.5" /> Authentification unifiée
            </span>
            <h1 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-[#203454]">
              Connexion à votre compte SCHOLARFIND
            </h1>
            <p className="mt-1 text-sm text-[#5A6E8C]">
              Saisissez vos identifiants. Votre espace de travail est déterminé automatiquement selon les permissions de votre compte.
            </p>
          </div>

          {authSessionNotice && !errorMsg && (
            <div
              role="status"
              data-testid="auth-session-notice"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#DCE6F7] bg-[#EBF0FF]/70 p-3.5 text-xs text-[#203454]"
            >
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#3457D5]" />
              <div>
                <p className="font-bold">Information de session</p>
                <p className="mt-0.5 text-[#5A6E8C]">{authSessionNotice}</p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#F5C2C2] bg-[#FCE8E8] p-3.5 text-xs text-[#9E2A2A]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Échec de connexion</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-bold text-[#203454] mb-1.5"
              >
                Adresse email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6E8C]" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  placeholder="nom.prenom@universite.cm"
                  className={`w-full min-h-[44px] rounded-xl border pl-10 pr-3.5 py-2.5 text-sm text-[#203454] focus:bg-white focus:outline-none ${
                    fieldErrors.email
                      ? 'border-[#C93B3B] bg-[#FFF8F8]'
                      : 'border-[#E2E8F4] bg-[#F8FAFD] focus:border-[#3457D5]'
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-[#C93B3B]">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-[#203454]"
                >
                  Mot de passe
                </label>
                <Link
                  to="/mot-de-passe-oublie"
                  className="text-xs font-semibold text-[#3457D5] hover:underline py-1"
                >
                  Mot de passe oublié ?
                </Link>
              </div>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6E8C]" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  placeholder="Votre mot de passe"
                  className={`w-full min-h-[44px] rounded-xl border pl-10 pr-12 py-2.5 text-sm text-[#203454] focus:bg-white focus:outline-none ${
                    fieldErrors.password
                      ? 'border-[#C93B3B] bg-[#FFF8F8]'
                      : 'border-[#E2E8F4] bg-[#F8FAFD] focus:border-[#3457D5]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? 'Masquer le mot de passe'
                      : 'Afficher le mot de passe'
                  }
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#5A6E8C] hover:bg-[#EBF0FF] hover:text-[#3457D5] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs font-medium text-[#C93B3B]">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {!isRealMode && (
              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2.5 min-h-[44px] sm:min-h-0 cursor-pointer text-xs font-medium text-[#203454]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#C5D1E5] text-[#3457D5] focus:ring-[#3457D5]"
                  />
                  Se souvenir de moi sur cet appareil
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Vérification des permissions...
                </>
              ) : (
                <>
                  Se connecter
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E2E8F4] pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-[#5A6E8C]">
              Vous n’avez pas encore de compte sur SCHOLARFIND ?
            </p>
            <Link
              to="/inscription"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#3457D5] bg-[#EBF0FF]/60 px-4 py-2 text-xs font-bold text-[#3457D5] hover:bg-[#3457D5] hover:text-white transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span>Créer un compte gratuit</span>
            </Link>
          </div>
        </div>

        {/* Panneau d'information gouvernance & comptes de démonstration */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          <div className="rounded-2xl border border-[#E2E8F4] bg-[#F8FAFD] p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#203454] mb-2">
              <ShieldCheck className="h-4 w-4 text-[#1F8A5C] shrink-0" />
              <span>Redirection pilotée par vos permissions</span>
            </div>
            <p className="text-xs text-[#5A6E8C] leading-relaxed">
              Aucun choix de rôle n’est demandé avant la connexion. Le backend identifie automatiquement votre profil (Compte générique USER, Étudiant, Organisme partenaire vérifié, Curateur ou Administrateur) et ouvre l’espace autorisé.
            </p>
            <div className="mt-3 rounded-xl border border-[#DCE6F7] bg-white p-3 text-[11px] text-[#5A6E8C]">
              <span className="font-bold text-[#203454] block mb-0.5">
                Vous représentez un organisme financeur ?
              </span>
              Choisissez <span className="font-semibold text-[#3457D5]">« Je représente un organisme »</span> lors de l’inscription pour créer un compte personnel <code className="font-mono text-[#203454]">USER</code> sans dossier académique étudiant.
            </div>
          </div>

          {isRealMode ? (
            <div className="rounded-2xl border border-[#E2E8F4] bg-white p-4 sm:p-5 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#203454]">
                  Sécurité de session active
                </h2>
                <span className="rounded bg-[#DDF5EB] px-2 py-0.5 text-[10px] font-bold text-[#14533C] shrink-0">
                  API réelle
                </span>
              </div>
              <p className="text-xs text-[#5A6E8C] leading-relaxed">
                Votre jeton d’accès JWT RS256 est conservé exclusivement en mémoire (durée 15 min) et n’est jamais stocké dans le stockage local du navigateur.
              </p>
              <p className="text-[11px] text-[#5A6E8C] leading-relaxed">
                Session persistée côté serveur via cookie <code className="font-mono">HttpOnly</code> sécurisé (<code className="font-mono">sf_refresh</code>), protection CSRF (<code className="font-mono">X-XSRF-TOKEN</code>), restauration automatique après F5 et synchronisation multi-onglets.
              </p>
            </div>
          ) : (
          <div className="rounded-2xl border border-[#E2E8F4] bg-white p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#203454]">
                Comptes de démonstration préconfigurés
              </h2>
              <span className="rounded bg-[#EBF0FF] px-2 py-0.5 text-[10px] font-bold text-[#3457D5] shrink-0">
                Sandbox
              </span>
            </div>
            <p className="text-[11px] text-[#5A6E8C] mb-3">
              Sélectionnez un compte pour pré-remplir le formulaire ou accéder directement à l’espace correspondant :
            </p>
            <div className="space-y-2.5">
              {[
                {
                  id: 'usr-user-1',
                  badge: 'Compte générique (USER / Représentant)',
                  desc: 'Claire Mbarga — Sans profil étudiant (/account)',
                },
                {
                  id: 'usr-stu-1',
                  badge: 'Étudiant (Profil complet)',
                  desc: 'Amina Ndongo — Licence Informatique (15,4/20)',
                },
                {
                  id: 'usr-stu-2',
                  badge: 'Étudiant (Demande partenaire en cours)',
                  desc: 'Cédric Tchoumi — Dossier Fondation Horizon',
                },
                {
                  id: 'usr-org-1',
                  badge: 'Organisme partenaire vérifié (Multi-org)',
                  desc: 'Dr. Hélène Mvondo — Fondation Excellence Afrique',
                },
                {
                  id: 'usr-cur-1',
                  badge: 'Curateur documentaire',
                  desc: 'Jean-Paul Mbarga — Vérification des sources',
                },
                {
                  id: 'usr-adm-1',
                  badge: 'Administrateur plateforme',
                  desc: 'Clarisse Njoya — Gouvernance & Validation organismes',
                },
              ].map((item) => {
                const u = users.find((acc) => acc.id === item.id);
                if (!u) return null;
                const isSelected = email.trim().toLowerCase() === u.email.toLowerCase();
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition-all ${
                      isSelected
                        ? 'border-[#3457D5] bg-[#EBF0FF]/40'
                        : 'border-[#E2E8F4] bg-[#F8FAFD] hover:border-[#C5D1E5]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <span className="block text-[11px] font-bold text-[#3457D5]">
                          {item.badge}
                        </span>
                        <p className="truncate text-xs font-bold text-[#203454]">
                          {item.desc}
                        </p>
                        <p className="truncate text-[11px] text-[#5A6E8C]">
                          {u.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuickDemoSelect(item.id)}
                          className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-[34px] rounded-lg border border-[#DCE6F7] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#203454] hover:border-[#3457D5] hover:text-[#3457D5] cursor-pointer"
                        >
                          Pré-remplir
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDirectDemoOpen(item.id)}
                          className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-[34px] rounded-lg bg-[#203454] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#3457D5] cursor-pointer"
                        >
                          Ouvrir
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. INTERFACE D'INSCRIPTION PUBLIQUE À DEUX PARCOURS (/inscription — FE-016)
//    - JE SUIS ÉTUDIANT           -> POST /api/v1/auth/register/student (STUDENT)
//    - JE REPRÉSENTE UN ORGANISME -> POST /api/v1/auth/register         (USER)
// ============================================================================
export const RegisterPage: React.FC = () => {
  const {
    apiConfig,
    registerPublicStudentAccount,
    registerGenericUserAccount,
  } = useApp();
  const location = useLocation();
  const isRealMode = apiConfig.mode === 'real';

  const initialChoiceFromPath = (): 'STUDENT' | 'REPRESENTATIVE' => {
    const params = new URLSearchParams(location.search);
    if (
      params.get('type') === 'representative' ||
      params.get('type') === 'user' ||
      location.pathname === '/auth/register'
    ) {
      return 'REPRESENTATIVE';
    }
    return 'STUDENT';
  };

  const [accountChoice, setAccountChoice] = useState<'STUDENT' | 'REPRESENTATIVE'>(
    initialChoiceFromPath
  );
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyNoticeAcknowledged, setPrivacyNoticeAcknowledged] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [verificationStepEmail, setVerificationStepEmail] = useState<string | null>(
    null
  );
  const [createdRealUser, setCreatedRealUser] = useState<UserAccount | null>(null);
  const [createdWorkspace, setCreatedWorkspace] = useState<'USER' | 'STUDENT'>('STUDENT');

  const strengthReport = evaluatePasswordStrength(password);
  const passwordsMatch =
    password.length > 0 &&
    confirmPassword.length > 0 &&
    password === confirmPassword;

  const isRepresentativeChoice = accountChoice === 'REPRESENTATIVE';

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setFieldErrors({});

    if (!lastName.trim() || !firstName.trim()) {
      setErrorMsg('Veuillez renseigner votre nom et votre prénom.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Veuillez saisir une adresse email valide.');
      return;
    }

    if (!strengthReport.isAcceptable) {
      setErrorMsg(
        'Votre mot de passe doit contenir au moins 8 caractères et combiner lettres, chiffres ou caractères spéciaux.'
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('La confirmation du mot de passe ne correspond pas.');
      return;
    }

    if (!termsAccepted || !privacyNoticeAcknowledged) {
      setErrorMsg(
        'Vous devez accepter les conditions générales d’utilisation et reconnaître la politique de confidentialité.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = isRepresentativeChoice
        ? await registerGenericUserAccount({
            firstName,
            lastName,
            email,
            password,
            termsAccepted,
            privacyNoticeAcknowledged,
          })
        : await registerPublicStudentAccount({
            firstName,
            lastName,
            email,
            password,
            termsAccepted,
            privacyNoticeAcknowledged,
          });

      if (!res.success) {
        if (res.fieldErrors) {
          setFieldErrors(res.fieldErrors);
        }
        setErrorMsg(res.error || 'Impossible de finaliser l’inscription.');
        return;
      }

      const resolvedWorkspace: 'USER' | 'STUDENT' =
        res.user?.activeWorkspace === 'USER' || isRepresentativeChoice
          ? 'USER'
          : 'STUDENT';
      setCreatedWorkspace(resolvedWorkspace);

      if (isRealMode && res.user) {
        setCreatedRealUser(res.user);
        return;
      }

      setVerificationStepEmail(email.trim());
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isRealMode && createdRealUser) {
    return (
      <EmailVerificationPendingPanel
        email={createdRealUser.email}
        fullName={createdRealUser.fullName}
        targetWorkspace={createdWorkspace}
      />
    );
  }

  if (verificationStepEmail) {
    return (
      <EmailVerificationPendingPanel
        email={verificationStepEmail}
        fullName={`${firstName.trim()} ${lastName.trim()}`.trim() || undefined}
        targetWorkspace={createdWorkspace}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8">
      <AuthBrandHeader />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Formulaire d'inscription à deux parcours (FE-016) */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-8 shadow-sm min-w-0">
          <div className="mb-5">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#DDF5EB] px-2.5 py-1 text-xs font-bold text-[#156341]">
              <UserCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Inscription SCHOLARFIND — 100 % Gratuit</span>
            </span>
            <h1 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-[#203454]">
              Créer votre compte SCHOLARFIND
            </h1>
            <p className="mt-1 text-sm text-[#5A6E8C]">
              Sélectionnez votre profil d’entrée pour créer votre compte unique sans saisie inutile.
            </p>
          </div>

          {/* Sélecteur 2 choix obligatoires FE-016 */}
          <div
            role="radiogroup"
            aria-label="Choisissez votre parcours d’inscription"
            className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <button
              type="button"
              role="radio"
              aria-checked={accountChoice === 'STUDENT'}
              data-testid="register-choice-student"
              onClick={() => {
                setAccountChoice('STUDENT');
                setErrorMsg(null);
              }}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer min-h-[44px] ${
                accountChoice === 'STUDENT'
                  ? 'border-[#3457D5] bg-[#EBF0FF]/60 ring-2 ring-[#3457D5]/20'
                  : 'border-[#E2E8F4] bg-[#F8FAFD] hover:border-[#C5D1E5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#3457D5] text-white shrink-0">
                  <GraduationCap className="h-4 w-4" />
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    accountChoice === 'STUDENT'
                      ? 'bg-[#3457D5] text-white'
                      : 'bg-white text-[#5A6E8C] border border-[#E2E8F4]'
                  }`}
                >
                  STUDENT
                </span>
              </div>
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#203454]">
                JE SUIS ÉTUDIANT
              </div>
              <ul className="mt-2 space-y-1 text-[11px] text-[#5A6E8C]">
                <li>• Trouver des bourses</li>
                <li>• Vérifier mon éligibilité</li>
                <li>• Recevoir des recommandations</li>
              </ul>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={accountChoice === 'REPRESENTATIVE'}
              data-testid="register-choice-representative"
              onClick={() => {
                setAccountChoice('REPRESENTATIVE');
                setErrorMsg(null);
              }}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer min-h-[44px] ${
                accountChoice === 'REPRESENTATIVE'
                  ? 'border-[#3457D5] bg-[#EBF0FF]/60 ring-2 ring-[#3457D5]/20'
                  : 'border-[#E2E8F4] bg-[#F8FAFD] hover:border-[#C5D1E5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#203454] text-white shrink-0">
                  <Building2 className="h-4 w-4" />
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    accountChoice === 'REPRESENTATIVE'
                      ? 'bg-[#3457D5] text-white'
                      : 'bg-white text-[#5A6E8C] border border-[#E2E8F4]'
                  }`}
                >
                  USER
                </span>
              </div>
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#203454]">
                JE REPRÉSENTE UN ORGANISME
              </div>
              <ul className="mt-2 space-y-1 text-[11px] text-[#5A6E8C]">
                <li>• Préparer une demande de partenariat</li>
                <li>• Rejoindre une équipe institutionnelle</li>
                <li>• Gérer des opportunités après autorisation</li>
              </ul>
            </button>
          </div>

          {isRepresentativeChoice && (
            <div
              data-testid="representative-no-direct-org-notice"
              className="mb-5 rounded-xl border border-[#DCE6F7] bg-[#F8FAFD] p-3.5 text-xs text-[#5A6E8C] flex items-start gap-2.5"
            >
              <Info className="h-4 w-4 text-[#3457D5] shrink-0 mt-0.5" />
              <p>
                Ce parcours crée votre compte personnel <strong className="text-[#203454]">USER</strong> sans aucun renseignement académique. L’accès <code className="font-mono text-[#203454]">ORGANIZATION</code> n’est attribué qu’après approbation administrative de votre demande de partenariat ou acceptation d’une invitation officielle.
              </p>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#F5C2C2] bg-[#FCE8E8] p-3.5 text-xs text-[#9E2A2A]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Vérifiez votre saisie</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-lastname"
                  className="block text-xs font-bold text-[#203454] mb-1.5"
                >
                  Nom *
                </label>
                <input
                  id="reg-lastname"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ex: Ndam"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] px-3.5 py-2.5 text-sm text-[#203454] focus:border-[#3457D5] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-firstname"
                  className="block text-xs font-bold text-[#203454] mb-1.5"
                >
                  Prénom *
                </label>
                <input
                  id="reg-firstname"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ex: Amina"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] px-3.5 py-2.5 text-sm text-[#203454] focus:border-[#3457D5] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-bold text-[#203454] mb-1.5"
              >
                Adresse email *
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6E8C]" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@universite.cm"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] pl-10 pr-3.5 py-2.5 text-sm text-[#203454] focus:border-[#3457D5] focus:bg-white focus:outline-none"
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-[#C93B3B]">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-bold text-[#203454] mb-1.5"
              >
                Mot de passe *
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6E8C]" />
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Au moins 8 caractères"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] pl-10 pr-12 py-2.5 text-sm text-[#203454] focus:border-[#3457D5] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? 'Masquer le mot de passe'
                      : 'Afficher le mot de passe'
                  }
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#5A6E8C] hover:bg-[#EBF0FF] hover:text-[#3457D5] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <PasswordStrengthIndicator report={strengthReport} />
            </div>

            <div>
              <label
                htmlFor="reg-confirm-password"
                className="block text-xs font-bold text-[#203454] mb-1.5"
              >
                Confirmation du mot de passe *
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6E8C]" />
                <input
                  id="reg-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ressaisissez votre mot de passe"
                  className={`w-full min-h-[44px] rounded-xl border pl-10 pr-3.5 py-2.5 text-sm text-[#203454] focus:bg-white focus:outline-none ${
                    confirmPassword.length > 0 && !passwordsMatch
                      ? 'border-[#C93B3B] bg-[#FFF8F8]'
                      : 'border-[#E2E8F4] bg-[#F8FAFD] focus:border-[#3457D5]'
                  }`}
                />
              </div>
              {confirmPassword.length > 0 && !passwordsMatch && (
                <p className="mt-1 text-xs font-medium text-[#C93B3B]">
                  Les deux mots de passe ne correspondent pas.
                </p>
              )}
            </div>

            <div className="space-y-2.5 rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] p-3.5">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#203454]">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C5D1E5] text-[#3457D5] focus:ring-[#3457D5]"
                />
                <span>
                  J’accepte les{' '}
                  <span className="font-bold text-[#3457D5]">
                    conditions générales d’utilisation
                  </span>{' '}
                  de la plateforme SCHOLARFIND. *
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#203454]">
                <input
                  type="checkbox"
                  checked={privacyNoticeAcknowledged}
                  onChange={(e) => setPrivacyNoticeAcknowledged(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C5D1E5] text-[#3457D5] focus:ring-[#3457D5]"
                />
                <span>
                  J’accepte la{' '}
                  <span className="font-bold text-[#3457D5]">
                    politique de confidentialité
                  </span>{' '}
                  (mon profil académique est créé en mode strictement privé par défaut, conformément à la Loi n° 2024/017). *
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Création du compte en cours...
                </>
              ) : (
                <>
                  Créer mon compte
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E2E8F4] pt-5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#5A6E8C]">
              Vous possédez déjà un compte ?
            </span>
            <Link
              to="/connexion"
              className="min-h-[40px] inline-flex items-center text-xs font-bold text-[#3457D5] hover:underline"
            >
              Se connecter →
            </Link>
          </div>
        </div>

        {/* Encadré de gouvernance des rôles et procédure Organisme Partenaire */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          <div className="rounded-2xl border border-[#E2E8F4] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-[#203454] mb-2">
              <ShieldCheck className="h-4 w-4 text-[#3457D5] shrink-0" />
              <span>Règles de sécurité & Attribution des rôles</span>
            </div>
            <p className="text-xs text-[#5A6E8C] leading-relaxed">
              Selon le parcours choisi, le backend attribue exclusivement{' '}
              <span className="font-bold text-[#203454]">STUDENT</span> (avec profil académique privé par défaut) ou{' '}
              <span className="font-bold text-[#203454]">USER</span> (compte générique représentant d’organisme, sans profil étudiant).
            </p>
            <ul className="mt-3 space-y-2 text-xs text-[#5A6E8C]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1F8A5C] shrink-0 mt-0.5" />
                <span>
                  Un compte <code className="font-mono text-[11px] text-[#203454]">USER</code> peut activer volontairement son profil étudiant à tout moment après vérification email.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1F8A5C] shrink-0 mt-0.5" />
                <span>
                  Aucune inscription publique directe n’est autorisée pour les rôles{' '}
                  <code className="font-mono text-[11px] text-[#203454]">ORGANIZATION</code>,{' '}
                  <code className="font-mono text-[11px] text-[#203454]">CURATOR</code> ou{' '}
                  <code className="font-mono text-[11px] text-[#203454]">ADMIN</code>.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#DCE6F7] bg-[#F8FAFD] p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#203454] mb-2">
              <Building2 className="h-4 w-4 text-[#3457D5] shrink-0" />
              <span>Devenir un organisme partenaire</span>
            </div>
            <p className="text-xs text-[#5A6E8C] leading-relaxed">
              Les universités, fondations, entreprises, ONG et institutions publiques qui souhaitent publier des bourses ou présélectionner des candidats doivent :
            </p>
            <ol className="mt-2.5 space-y-1.5 text-xs text-[#203454] font-medium list-decimal list-inside">
              <li>Créer leur compte personnel ci-contre.</li>
              <li>
                Ouvrir la section{' '}
                <span className="font-bold text-[#3457D5]">
                  « Devenir un organisme partenaire »
                </span>{' '}
                dans leur profil.
              </li>
              <li>
                Soumettre les justificatifs légaux pour validation par un administrateur SCHOLARFIND.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. RÉCUPÉRATION DU MOT DE PASSE (/mot-de-passe-oublie & /reinitialiser-mot-de-passe)
// ============================================================================
export const ForgotPasswordPage: React.FC<{
  initialStep?: 'REQUEST' | 'RESET';
}> = ({ initialStep = 'REQUEST' }) => {
  const { apiConfig, clearAuthAfterPasswordReset } = useApp();
  const location = useLocation();
  const isRealMode = apiConfig.mode === 'real';
  const isRealResetEnabled = BACKEND_CAPABILITIES.passwordReset;

  const [step, setStep] = useState<
    'REQUEST_FORM' | 'LINK_SENT' | 'NEW_PASSWORD_FORM' | 'RESET_CONFIRMED'
  >(initialStep === 'RESET' ? 'NEW_PASSWORD_FORM' : 'REQUEST_FORM');

  const [resetToken, setResetToken] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [confirmationTitle, setConfirmationTitle] = useState(
    'Votre mot de passe a été modifié avec succès'
  );
  const [sessionsRevokedNotice, setSessionsRevokedNotice] = useState(
    'Par mesure de sécurité, toutes vos anciennes sessions actives ont été révoquées. Connectez-vous avec votre nouveau mot de passe.'
  );

  const tokenExtractedRef = useRef(false);
  const forgotGuardRef = useRef(createSingleFlightGuard());
  const resetGuardRef = useRef(createSingleFlightGuard());
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);

  // Extraction idempotente + nettoyage immédiat du `?token=` de l'URL (zéro stockage persistant)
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

    if (extracted.token) {
      setResetToken(extracted.token);
      setStep('NEW_PASSWORD_FORM');
    } else if (initialStep === 'RESET') {
      setStep('NEW_PASSWORD_FORM');
    }
  }, [initialStep, location.pathname, location.search]);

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
    if (step === 'LINK_SENT' || step === 'RESET_CONFIRMED') {
      stepHeadingRef.current?.focus();
    }
  }, [step]);

  const strengthReport = evaluatePasswordStrength(newPassword);
  const passwordsMatch =
    newPassword.length > 0 &&
    confirmPassword.length > 0 &&
    newPassword === confirmPassword;

  // En mode API réel tant que SF-010C n'est pas activé : aucune requête réseau, aucun succès simulé
  if (isRealMode && !isRealResetEnabled) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8 sm:py-10 sm:px-6">
        <AuthBrandHeader />
        <div
          data-testid="password-reset-unavailable-real"
          className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-8 shadow-sm space-y-4"
        >
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF0FF] px-2.5 py-1 text-xs font-bold text-[#3457D5]">
            <Info className="h-3.5 w-3.5" /> Fonctionnalité en attente de SF-010C
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#203454]">
            Récupération du mot de passe bientôt activée
          </h1>
          <p className="text-sm text-[#5A6E8C] leading-relaxed">
            L’envoi d’emails de réinitialisation (<code className="font-mono text-xs text-[#203454]">POST /api/v1/auth/password/forgot</code>) et la définition d’un nouveau mot de passe par jeton (<code className="font-mono text-xs text-[#203454]">POST /api/v1/auth/password/reset</code>) seront activés avec le lot backend <strong className="text-[#203454]">SF-010C</strong>.
          </p>
          <p className="text-xs text-[#5A6E8C]">
            En mode API réel, aucun email fictif n’est simulé. Contactez un administrateur si vous avez besoin d’assistance sur votre compte.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <Link
              to="/connexion"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2845B5] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Retour à la connexion</span>
            </Link>
            <Link
              to="/inscription"
              className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#E2E8F4] bg-white px-4 py-2.5 text-xs font-bold text-[#203454] hover:border-[#3457D5] hover:text-[#3457D5] transition-colors"
            >
              Créer un compte étudiant
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const executeForgotPasswordRequest = async () => {
    if (remainingSeconds > 0 || !forgotGuardRef.current.tryAcquire()) return;
    setErrorMsg(null);

    const validation = validateEmailInput(email);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Veuillez saisir une adresse email valide.');
      forgotGuardRef.current.release();
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRealMode) {
        await authApiService.requestPasswordReset(email.trim());
      }
      const nextSec = resolveNextCooldownSeconds(undefined, DEFAULT_RESEND_COOLDOWN_SECONDS);
      setCooldownUntilMs(Date.now() + nextSec * 1000);
      setStep('LINK_SENT');
    } catch (err) {
      const formatted = formatApiErrorForUser(err);
      setErrorMsg(formatted.message);
      if (formatted.retryAfterSeconds && formatted.retryAfterSeconds > 0) {
        const retryWait = Math.ceil(formatted.retryAfterSeconds);
        setCooldownUntilMs(Date.now() + retryWait * 1000);
      }
    } finally {
      setIsSubmitting(false);
      forgotGuardRef.current.release();
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeForgotPasswordRequest();
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetGuardRef.current.tryAcquire()) return;
    setErrorMsg(null);
    setFieldErrors({});

    if (!resetToken) {
      setErrorMsg(
        'Le lien de réinitialisation est incomplet ou expiré. Veuillez effectuer une nouvelle demande.'
      );
      resetGuardRef.current.release();
      return;
    }

    const validation = validatePasswordResetForm({ newPassword, confirmPassword });
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setErrorMsg(validation.error || 'Veuillez vérifier votre nouveau mot de passe.');
      resetGuardRef.current.release();
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRealMode) {
        await authApiService.resetPassword(resetToken, newPassword);
      } else {
        const scenario = resolveMockRecoveryTokenScenario(resetToken);
        if (scenario.outcome !== 'SUCCESS') {
          const mockErrors: Record<Exclude<typeof scenario.outcome, 'SUCCESS'>, ScholarFindApiError> = {
            EXPIRED: new ScholarFindApiError({
              status: 400,
              path: '/api/v1/auth/password/reset',
              code: 'TOKEN_EXPIRED',
              message: 'Password reset token has expired',
            }),
            INVALID: new ScholarFindApiError({
              status: 400,
              path: '/api/v1/auth/password/reset',
              code: 'VALIDATION_ERROR',
              message: 'Invalid password reset token',
            }),
            ALREADY_USED: new ScholarFindApiError({
              status: 400,
              path: '/api/v1/auth/password/reset',
              code: 'TOKEN_ALREADY_USED',
              message: 'Password reset token already consumed',
            }),
            RATE_LIMITED: new ScholarFindApiError({
              status: 429,
              path: '/api/v1/auth/password/reset',
              code: 'TOO_MANY_REQUESTS',
              message: 'Too many requests',
              retryAfterSeconds: scenario.retryAfterSeconds || 60,
            }),
            SERVICE_UNAVAILABLE: new ScholarFindApiError({
              status: 503,
              path: '/api/v1/auth/password/reset',
              code: 'BACKEND_UNREACHABLE',
              message: 'Service unavailable',
              isNetworkError: true,
            }),
          };
          throw mockErrors[scenario.outcome];
        }
      }

      // Nettoyage immédiat de la session mémoire (jamais de reconnexion automatique)
      const finalized = finalizePasswordResetSession({
        clearToken: clearAccessToken,
      });
      clearAuthAfterPasswordReset();
      setResetToken(null);
      setNewPassword('');
      setConfirmPassword('');
      setConfirmationTitle(finalized.confirmationTitle);
      setSessionsRevokedNotice(finalized.sessionsRevokedNotice);
      setStep('RESET_CONFIRMED');
    } catch (err) {
      const classified = classifyRecoveryTokenError(err);
      setErrorMsg(classified.message);
    } finally {
      setIsSubmitting(false);
      resetGuardRef.current.release();
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-6 sm:py-10 sm:px-6">
      <AuthBrandHeader />

      <div className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-8 shadow-sm">
        {/* ÉTAPE 1 : Demande de réinitialisation (/mot-de-passe-oublie) */}
        {step === 'REQUEST_FORM' && (
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF0FF] px-2.5 py-1 text-xs font-bold text-[#3457D5]">
              <KeyRound className="h-3.5 w-3.5" /> Récupération de compte
            </span>
            <h1 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-[#203454]">
              Mot de passe oublié ?
            </h1>
            <p className="mt-1 text-sm text-[#5A6E8C]">
              Saisissez l’adresse email associée à votre compte pour recevoir les instructions de réinitialisation.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-[#F5C2C2] bg-[#FCE8E8] p-3 text-xs text-[#9E2A2A]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleRequestSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-xs font-bold text-[#203454] mb-1.5"
                >
                  Adresse email *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6E8C]" />
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="votre.email@universite.cm"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] pl-10 pr-3.5 py-2.5 text-sm text-[#253047] focus:border-[#3457D5] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || remainingSeconds > 0}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                    <span>Envoi de la demande…</span>
                  </>
                ) : remainingSeconds > 0 ? (
                  <>
                    <Clock className="h-4 w-4" />
                    <span className="tabular-nums">
                      Patienter {remainingSeconds} s
                    </span>
                  </>
                ) : (
                  <>
                    <span>Envoyer le lien de réinitialisation</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-[#E2E8F4] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <Link
                to="/connexion"
                className="min-h-[44px] inline-flex items-center gap-1.5 font-bold text-[#5A6E8C] hover:text-[#203454]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Retour à la connexion</span>
              </Link>
              <Link
                to="/inscription"
                className="min-h-[44px] inline-flex items-center font-bold text-[#3457D5] hover:underline"
              >
                Créer un compte
              </Link>
            </div>
          </div>
        )}

        {/* ÉTAPE 2 : Confirmation générique anti-énumération */}
        {step === 'LINK_SENT' && (
          <div data-testid="password-reset-link-sent" className="space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DDF5EB] text-[#1F8A5C]">
              <Mail className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              {!isRealMode && (
                <span className="inline-flex items-center rounded-md bg-[#EBF0FF] px-2.5 py-1 text-[11px] font-bold text-[#3457D5]">
                  Simulation mode démonstration
                </span>
              )}
              <h1
                ref={stepHeadingRef}
                tabIndex={-1}
                className="text-xl font-extrabold text-[#203454] focus:outline-none"
              >
                Demande prise en compte
              </h1>
              <p className="text-sm text-[#5A6E8C] leading-relaxed">
                {GENERIC_FORGOT_PASSWORD_MESSAGE}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#F5C2C2] bg-[#FCE8E8] p-3 text-xs text-[#9E2A2A]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] p-3.5 text-xs text-[#5A6E8C]">
              Pensez à vérifier votre dossier <strong className="text-[#203454]">Courriers indésirables (Spam)</strong> si le message n’apparaît pas sous quelques minutes.
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={executeForgotPasswordRequest}
                disabled={isSubmitting || remainingSeconds > 0}
                data-testid="resend-forgot-password-btn"
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F4] bg-white px-4 py-2.5 text-xs font-bold text-[#203454] hover:border-[#3457D5] hover:text-[#3457D5] disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none cursor-pointer"
              >
                {remainingSeconds > 0 ? (
                  <>
                    <Clock className="h-4 w-4 text-[#3457D5]" />
                    <span className="tabular-nums">
                      Renvoyer la demande dans {remainingSeconds} s
                    </span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    <span>Renvoyer la demande</span>
                  </>
                )}
              </button>

              {!isRealMode && (
                <button
                  type="button"
                  onClick={() => {
                    setResetToken('demo-valid');
                    setErrorMsg(null);
                    setStep('NEW_PASSWORD_FORM');
                  }}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#2845B5] transition-colors cursor-pointer"
                >
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>Ouvrir le formulaire de réinitialisation (simulation)</span>
                </button>
              )}

              <Link
                to="/connexion"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] px-4 py-2.5 text-xs font-bold text-[#5A6E8C] hover:text-[#203454]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Retour à la connexion</span>
              </Link>
            </div>
          </div>
        )}

        {/* ÉTAPE 3 : Réinitialisation du mot de passe (/reinitialiser-mot-de-passe) */}
        {step === 'NEW_PASSWORD_FORM' && (
          <div data-testid="new-password-form" className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF0FF] px-2.5 py-1 text-xs font-bold text-[#3457D5]">
                <Lock className="h-3.5 w-3.5" /> Nouveau mot de passe
              </span>
              <h1 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-[#203454]">
                Réinitialiser votre mot de passe
              </h1>
              <p className="mt-1 text-sm text-[#5A6E8C]">
                Choisissez un mot de passe robuste d’au moins 8 caractères.
              </p>
            </div>

            {!resetToken && (
              <div
                role="alert"
                data-testid="reset-token-missing-alert"
                className="rounded-xl border border-[#F5C2C2] bg-[#FCE8E8] p-3.5 text-xs text-[#9E2A2A] space-y-2"
              >
                <div className="flex items-start gap-2 font-bold">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Lien de réinitialisation manquant ou invalide</span>
                </div>
                <p>
                  Pour définir un nouveau mot de passe, ouvrez le lien reçu par email ou demandez un nouveau lien.
                </p>
                <Link
                  to="/mot-de-passe-oublie"
                  className="inline-flex items-center gap-1 font-bold text-[#3457D5] hover:underline"
                >
                  <span>Demander un nouveau lien</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#F5C2C2] bg-[#FCE8E8] p-3 text-xs text-[#9E2A2A]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form
              onSubmit={handleResetPasswordSubmit}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="block text-xs font-bold text-[#203454] mb-1.5"
                >
                  Nouveau mot de passe *
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6E8C]" />
                  <input
                    id="reset-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (fieldErrors.newPassword) {
                        setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                      }
                    }}
                    placeholder="Au moins 8 caractères"
                    className={`w-full min-h-[44px] rounded-xl border pl-10 pr-12 py-2.5 text-sm text-[#253047] focus:bg-white focus:outline-none ${
                      fieldErrors.newPassword
                        ? 'border-[#C93B3B] bg-[#FFF8F8]'
                        : 'border-[#E2E8F4] bg-[#F8FAFD] focus:border-[#3457D5]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword
                        ? 'Masquer le nouveau mot de passe'
                        : 'Afficher le nouveau mot de passe'
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#5A6E8C] hover:bg-[#EBF0FF] hover:text-[#3457D5] cursor-pointer"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.newPassword && (
                  <p className="mt-1 text-xs font-medium text-[#C93B3B]">
                    {fieldErrors.newPassword}
                  </p>
                )}
                <PasswordStrengthIndicator report={strengthReport} />
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-xs font-bold text-[#203454] mb-1.5"
                >
                  Confirmer le nouveau mot de passe *
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6E8C]" />
                  <input
                    id="reset-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (fieldErrors.confirmPassword) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          confirmPassword: undefined,
                        }));
                      }
                    }}
                    placeholder="Ressaisissez le nouveau mot de passe"
                    className={`w-full min-h-[44px] rounded-xl border pl-10 pr-12 py-2.5 text-sm text-[#253047] focus:bg-white focus:outline-none ${
                      fieldErrors.confirmPassword ||
                      (confirmPassword.length > 0 && !passwordsMatch)
                        ? 'border-[#C93B3B] bg-[#FFF8F8]'
                        : 'border-[#E2E8F4] bg-[#F8FAFD] focus:border-[#3457D5]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? 'Masquer la confirmation du mot de passe'
                        : 'Afficher la confirmation du mot de passe'
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#5A6E8C] hover:bg-[#EBF0FF] hover:text-[#3457D5] cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {(fieldErrors.confirmPassword ||
                  (confirmPassword.length > 0 && !passwordsMatch)) && (
                  <p className="mt-1 text-xs font-medium text-[#C93B3B]">
                    {fieldErrors.confirmPassword ||
                      'La confirmation du mot de passe ne correspond pas.'}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !resetToken}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                    <span>Réinitialisation en cours…</span>
                  </>
                ) : (
                  <>
                    <span>Réinitialiser mon mot de passe</span>
                    <CheckCircle2 className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {!isRealMode && (
              <div className="border-t border-[#E2E8F4] pt-4 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#69768C]">
                  Simulation de jeton (mode démonstration uniquement)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Jeton valide', token: 'demo-valid' },
                    { label: 'Expiré', token: 'demo-expired' },
                    { label: 'Invalide', token: 'demo-invalid' },
                    { label: 'Déjà utilisé', token: 'demo-used' },
                    { label: '429 Limité', token: 'demo-rate-limit' },
                  ].map((item) => (
                    <button
                      key={item.token}
                      type="button"
                      onClick={() => {
                        setResetToken(item.token);
                        setErrorMsg(null);
                      }}
                      className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        resetToken === item.token
                          ? 'border-[#3457D5] bg-[#EBF0FF] text-[#3457D5]'
                          : 'border-[#E2E8F4] bg-[#F8FAFD] text-[#253047] hover:border-[#3457D5]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-[#E2E8F4] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <Link
                to="/connexion"
                className="min-h-[44px] inline-flex items-center gap-1.5 font-bold text-[#5A6E8C] hover:text-[#203454]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Retour à la connexion</span>
              </Link>
              <Link
                to="/mot-de-passe-oublie"
                className="min-h-[44px] inline-flex items-center font-bold text-[#3457D5] hover:underline"
              >
                Demander un nouveau lien
              </Link>
            </div>
          </div>
        )}

        {/* ÉTAPE 4 : Confirmation finale du changement de mot de passe */}
        {step === 'RESET_CONFIRMED' && (
          <div data-testid="password-reset-confirmed" className="space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DDF5EB] text-[#1F8A5C]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1
                ref={stepHeadingRef}
                tabIndex={-1}
                className="text-xl font-extrabold text-[#203454] focus:outline-none"
              >
                {confirmationTitle}
              </h1>
              <p className="text-sm text-[#5A6E8C] leading-relaxed">
                {sessionsRevokedNotice}
              </p>
            </div>
            <div className="pt-2">
              <Link
                to="/connexion"
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#2845B5] transition-colors motion-reduce:transition-none"
              >
                <span>Se connecter</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
