import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  LogOut,
  Mail,
  Repeat,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatApiErrorForUser } from '../../api/errorMessages';
import {
  getSelectableOrganizations,
  getSelectableWorkspaces,
} from '../../api/sessionManager';
import { authApiService } from '../../api/services/scholarfindServices';
import {
  computeCooldownRemainingSeconds,
  createSingleFlightGuard,
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  resolveNextCooldownSeconds,
} from './authRecoveryLogic';
import {
  getWorkspaceDisplayLabel,
  resolveDefaultWorkspacePathForRole,
} from './authAndPartnerLogic';
import { UserRole } from '../../types';

/**
 * Espace compte générique `/account` (alias `/compte`) — FE-016 (OpenAPI v1.2.15).
 *
 * - Dédié aux comptes `activeWorkspace === 'USER'` (représentant institutionnel avant partenariat,
 *   membre invité d'organisme ou utilisateur sans profil académique étudiant).
 * - N'invente AUCUNE donnée académique (`studentProfileId` reste `null` tant que non activé).
 * - Permet la vérification email, l'activation volontaire opt-in du profil étudiant
 *   (`POST /api/v1/students/me/profile/activate` sans bascule automatique), la bascule réelle
 *   vers les espaces autorisés (`POST /api/v1/auth/workspace/switch`) et la déconnexion réelle.
 */
export const UserAccountWorkspacePage: React.FC = () => {
  const {
    apiConfig,
    currentUser,
    activateVoluntaryStudentProfile,
    switchAuthorizedWorkspace,
    logoutUser,
  } = useApp();
  const navigate = useNavigate();
  const isRealMode = apiConfig.mode === 'real';

  const [cooldownUntilMs, setCooldownUntilMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const resendGuardRef = useRef(createSingleFlightGuard());

  const [confirmActivation, setConfirmActivation] = useState(false);
  const [isActivatingStudent, setIsActivatingStudent] = useState(false);
  const [activationResult, setActivationResult] = useState<{
    newlyActivated: boolean;
    studentProfileId: string;
  } | null>(null);
  const [activationError, setActivationError] = useState<string | null>(null);
  const activationGuardRef = useRef(createSingleFlightGuard());

  const [switchingKey, setSwitchingKey] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const hasStudentRole = Boolean(currentUser.grantedRoles?.includes('STUDENT'));
  const selectableWorkspaces = getSelectableWorkspaces(currentUser);
  const selectableOrgs = getSelectableOrganizations(currentUser);

  useEffect(() => {
    if (!cooldownUntilMs) {
      setRemainingSeconds(0);
      return;
    }
    const tick = () => {
      const rem = computeCooldownRemainingSeconds(cooldownUntilMs);
      setRemainingSeconds(rem);
      if (rem <= 0) {
        setCooldownUntilMs(null);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntilMs]);

  const handleResendVerification = async () => {
    if (remainingSeconds > 0 || !resendGuardRef.current.tryAcquire()) return;
    setIsResending(true);
    setResendFeedback(null);
    try {
      const res = await authApiService.resendVerificationEmail(currentUser.email);
      setCooldownUntilMs(Date.now() + DEFAULT_RESEND_COOLDOWN_SECONDS * 1000);
      setResendFeedback({
        type: 'success',
        message:
          res.message ||
          'Si votre adresse est en attente de vérification, un nouveau lien vient d’être envoyé.',
      });
    } catch (err) {
      const formatted = formatApiErrorForUser(err);
      if (formatted.status === 429) {
        const waitSec =
          formatted.retryAfterSeconds && formatted.retryAfterSeconds > 0
            ? Math.ceil(formatted.retryAfterSeconds)
            : resolveNextCooldownSeconds(
                formatted.retryAfterSeconds,
                DEFAULT_RESEND_COOLDOWN_SECONDS
              );
        setCooldownUntilMs(Date.now() + waitSec * 1000);
      }
      setResendFeedback({
        type: 'error',
        message: formatted.message,
      });
    } finally {
      setIsResending(false);
      resendGuardRef.current.release();
    }
  };

  const handleActivateStudentProfile = async () => {
    if (
      !currentUser.emailVerified ||
      !confirmActivation ||
      !activationGuardRef.current.tryAcquire()
    ) {
      return;
    }
    setIsActivatingStudent(true);
    setActivationError(null);
    try {
      const res = await activateVoluntaryStudentProfile();
      if (!res.success) {
        setActivationError(
          res.error || 'Impossible d’activer votre profil étudiant pour le moment.'
        );
        return;
      }
      setActivationResult({
        newlyActivated: Boolean(res.newlyActivated),
        studentProfileId: res.studentProfileId || '',
      });
    } finally {
      setIsActivatingStudent(false);
      activationGuardRef.current.release();
    }
  };

  const handleWorkspaceSwitch = async (
    targetRole: UserRole,
    organizationId?: string
  ) => {
    const key = organizationId ? `${targetRole}:${organizationId}` : targetRole;
    if (switchingKey) return;
    setSwitchingKey(key);
    try {
      const ok = await switchAuthorizedWorkspace(targetRole, organizationId);
      if (ok) {
        navigate(resolveDefaultWorkspacePathForRole(targetRole));
      }
    } finally {
      setSwitchingKey(null);
    }
  };

  const handleRealLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logoutUser();
      navigate(isRealMode ? '/connexion' : '/');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div
      data-testid="user-account-workspace-page"
      className="max-w-5xl mx-auto space-y-6"
    >
      {/* En-tête Mon compte */}
      <div className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#EBF0FF] px-3 py-1 text-[11px] font-bold text-[#3457D5]">
            <User className="h-3.5 w-3.5" />
            <span>MON COMPTE · ESPACE GÉNÉRIQUE (USER)</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#203454]">
            Bienvenue, {currentUser.fullName}
          </h1>
          <p className="text-xs sm:text-sm text-[#5A6E8C]">
            Gérez votre identité SCHOLARFIND, la vérification de votre adresse
            email et l’accès à vos espaces autorisés sans création forcée de
            dossier académique.
          </p>
        </div>

        <button
          type="button"
          data-testid="account-logout-btn"
          disabled={isLoggingOut}
          onClick={handleRealLogout}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#F3D2D2] bg-[#FFF8F8] px-4 py-2.5 text-xs font-bold text-[#B42318] hover:bg-[#FCE8E8] disabled:opacity-60 transition-colors cursor-pointer shrink-0"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          <span>Se déconnecter</span>
        </button>
      </div>

      {/* Grille 1 : Informations personnelles & Vérification email */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#EBF0FF] text-[#3457D5] flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#203454]">
                Informations personnelles du compte
              </h2>
              <p className="text-xs text-[#5A6E8C]">
                Identité synchronisée avec votre session active
              </p>
            </div>
          </div>

          <dl className="divide-y divide-[#EEF2F8] text-xs">
            <div className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5A6E8C]">Nom complet</dt>
              <dd className="font-semibold text-[#203454]">
                {currentUser.fullName}
              </dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5A6E8C]">Adresse email</dt>
              <dd className="font-mono font-semibold text-[#203454] break-all">
                {currentUser.email}
              </dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5A6E8C]">Espace actif</dt>
              <dd>
                <span className="inline-flex items-center rounded-md bg-[#EBF0FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#3457D5]">
                  {currentUser.activeWorkspace}
                </span>
              </dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5A6E8C]">Rôles attribués (grantedRoles)</dt>
              <dd className="flex flex-wrap gap-1.5 sm:justify-end">
                {(currentUser.grantedRoles || [currentUser.role]).map((r) => (
                  <span
                    key={r}
                    className="rounded-md border border-[#E2E8F4] bg-[#F8FAFD] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#203454]"
                  >
                    {r}
                  </span>
                ))}
              </dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5A6E8C]">Profil académique étudiant</dt>
              <dd className="font-semibold text-[#203454]">
                {currentUser.studentProfileId
                  ? 'Activé sur ce compte'
                  : 'Aucun profil étudiant rattaché'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#EBF0FF] text-[#3457D5] flex items-center justify-center">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#203454]">
                  Statut de vérification email
                </h2>
                <p className="text-xs text-[#5A6E8C]">
                  Requis pour les opérations sensibles et l’activation étudiante
                </p>
              </div>
            </div>

            {currentUser.emailVerified ? (
              <span
                data-testid="account-email-verified-badge"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#DDF5EB] px-3 py-1 text-xs font-bold text-[#14533C]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Vérifiée
              </span>
            ) : (
              <span
                data-testid="account-email-unverified-badge"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92400E]"
              >
                <Clock className="h-3.5 w-3.5" /> Non vérifiée
              </span>
            )}
          </div>

          {currentUser.emailVerified ? (
            <div className="rounded-xl border border-[#14533C]/20 bg-[#DDF5EB]/50 p-3.5 text-xs text-[#14533C] leading-relaxed">
              Votre adresse email est confirmée. Vous pouvez activer
              volontairement votre espace étudiant ou accéder à vos espaces
              institutionnels autorisés.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#F59E0B]/30 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] leading-relaxed">
                Votre adresse email n’est pas encore vérifiée. Consultez votre
                boîte de réception (et vos courriers indésirables) puis ouvrez
                le lien de confirmation envoyé par SCHOLARFIND.
              </div>

              {resendFeedback && (
                <div
                  role="status"
                  className={`rounded-xl border p-3 text-xs font-medium ${
                    resendFeedback.type === 'success'
                      ? 'border-[#14533C]/20 bg-[#DDF5EB]/60 text-[#14533C]'
                      : 'border-[#F3D2D2] bg-[#FFF8F8] text-[#B42318]'
                  }`}
                >
                  {resendFeedback.message}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  data-testid="account-resend-verification-btn"
                  disabled={isResending || remainingSeconds > 0}
                  onClick={handleResendVerification}
                  className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2845B5] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isResending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {remainingSeconds > 0
                      ? `Renvoyer l’email dans ${remainingSeconds} s`
                      : 'Renvoyer l’email de vérification'}
                  </span>
                </button>
                <Link
                  to="/auth/verify-email"
                  className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#E2E8F4] bg-white px-4 py-2.5 text-xs font-bold text-[#203454] hover:border-[#3457D5] hover:text-[#3457D5] transition-colors"
                >
                  Page de vérification
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Section 2 : Activation volontaire du profil étudiant (POST /api/v1/students/me/profile/activate) */}
      <section
        data-testid="voluntary-student-activation-section"
        className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#EBF0FF] text-[#3457D5] flex items-center justify-center shrink-0">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#203454]">
              Espace Étudiant (activation volontaire opt-in)
            </h2>
            <p className="text-xs sm:text-sm text-[#5A6E8C] leading-relaxed">
              Si vous souhaitez également rechercher des bourses à titre
              personnel et évaluer votre éligibilité, vous pouvez activer un
              profil étudiant sur ce même compte tout en conservant vos rôles
              existants. Aucune donnée académique fictive n’est pré-remplie.
            </p>
          </div>
        </div>

        {hasStudentRole || activationResult ? (
          <div className="rounded-xl border border-[#14533C]/25 bg-[#DDF5EB]/45 p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-[#14533C]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  {activationResult
                    ? activationResult.newlyActivated
                      ? 'Votre profil étudiant a été activé avec succès.'
                      : 'Votre profil étudiant était déjà actif sur ce compte.'
                    : 'Votre profil étudiant est actif sur ce compte.'}
                </p>
                <p>
                  Conformément aux règles de sécurité SCHOLARFIND, votre session
                  est restée dans « Mon compte » (`USER`). Cliquez ci-dessous
                  pour basculer explicitement vers votre espace étudiant.
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="switch-to-student-workspace-btn"
              disabled={Boolean(switchingKey)}
              onClick={() => handleWorkspaceSwitch('STUDENT')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2845B5] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {switchingKey === 'STUDENT' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              <span>Accéder à mon espace étudiant</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {!currentUser.emailVerified && (
              <div
                data-testid="student-activation-email-required"
                className="rounded-xl border border-[#F59E0B]/30 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex items-start gap-2.5"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Vous devez d’abord vérifier votre adresse email avant de
                  pouvoir activer volontairement un profil étudiant.
                </span>
              </div>
            )}

            {activationError && (
              <div
                role="alert"
                className="rounded-xl border border-[#F3D2D2] bg-[#FFF8F8] p-3.5 text-xs font-medium text-[#B42318]"
              >
                {activationError}
              </div>
            )}

            <label className="flex items-start gap-2.5 text-xs text-[#253047] cursor-pointer select-none">
              <input
                type="checkbox"
                data-testid="confirm-student-activation-checkbox"
                disabled={!currentUser.emailVerified || isActivatingStudent}
                checked={confirmActivation}
                onChange={(e) => setConfirmActivation(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#3457D5] focus:ring-[#3457D5]"
              />
              <span>
                Je confirme souhaiter activer volontairement un profil étudiant
                vide (privé par défaut conformément à la loi n° 2024/017) sur
                mon compte SCHOLARFIND.
              </span>
            </label>

            <button
              type="button"
              data-testid="activate-student-profile-btn"
              disabled={
                !currentUser.emailVerified ||
                !confirmActivation ||
                isActivatingStudent
              }
              onClick={handleActivateStudentProfile}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2845B5] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isActivatingStudent && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>Activer mon profil étudiant</span>
            </button>
          </div>
        )}
      </section>

      {/* Section 3 : Espaces réellement accessibles sur ce compte */}
      <section className="rounded-2xl border border-[#E2E8F4] bg-white p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#203454]">
            Mes espaces de travail disponibles
          </h2>
          <p className="text-xs text-[#5A6E8C]">
            Seuls les espaces expressément autorisés par le serveur
            (`availableWorkspaces`) sont proposés ci-dessous.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {selectableWorkspaces
            .filter((role) => role !== 'ORGANIZATION')
            .map((role) => {
              const isCurrent = currentUser.activeWorkspace === role;
              return (
                <div
                  key={role}
                  className="rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#203454]">
                      {getWorkspaceDisplayLabel(role)}
                    </div>
                    <div className="font-mono text-[11px] text-[#5A6E8C]">
                      {role}
                    </div>
                  </div>
                  {isCurrent ? (
                    <span className="rounded-lg bg-[#3457D5] px-2.5 py-1 text-[11px] font-bold text-white">
                      Actif
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(switchingKey)}
                      onClick={() => handleWorkspaceSwitch(role)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#3457D5] bg-white px-3 py-1.5 text-xs font-bold text-[#3457D5] hover:bg-[#EBF0FF] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <Repeat className="h-3.5 w-3.5" />
                      <span>Ouvrir</span>
                    </button>
                  )}
                </div>
              );
            })}

          {selectableWorkspaces.includes('ORGANIZATION') &&
            selectableOrgs.map((org) => {
              const isCurrentOrg =
                currentUser.activeWorkspace === 'ORGANIZATION' &&
                currentUser.activeOrganizationId === org.organizationId;
              return (
                <div
                  key={org.organizationId}
                  className="rounded-xl border border-[#14533C]/25 bg-[#DDF5EB]/35 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#14533C] truncate flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{org.organizationName}</span>
                    </div>
                    <div className="font-mono text-[11px] text-[#14533C]/80 mt-0.5">
                      Rôle interne : {org.memberRole}
                    </div>
                  </div>
                  {isCurrentOrg ? (
                    <span className="rounded-lg bg-[#14533C] px-2.5 py-1 text-[11px] font-bold text-white shrink-0">
                      Actif
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(switchingKey)}
                      onClick={() =>
                        handleWorkspaceSwitch('ORGANIZATION', org.organizationId)
                      }
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#14533C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0F402E] disabled:opacity-60 transition-colors cursor-pointer shrink-0"
                    >
                      <Repeat className="h-3.5 w-3.5" />
                      <span>Sélectionner</span>
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      </section>

      {/* Section 4 : Démarches institutionnelles futures clairement identifiées */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#E2E8F4] bg-white p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#203454]">
              <Building2 className="h-4 w-4 text-[#3457D5]" />
              <span>Demande de partenariat organisme</span>
            </div>
            <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
              Lot SF-080 (verrouillé)
            </span>
          </div>
          <p className="text-xs text-[#5A6E8C] leading-relaxed">
            La soumission réelle d’un dossier de partenariat institutionnel
            (`POST /api/v1/partnership-requests`) sera activée lors de la
            livraison du module `SF-080`.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F4] bg-white p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#203454]">
              <Users className="h-4 w-4 text-[#3457D5]" />
              <span>Invitations d’équipe institutionnelle</span>
            </div>
            <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
              Lot SF-015B (verrouillé)
            </span>
          </div>
          <p className="text-xs text-[#5A6E8C] leading-relaxed">
            La réception et l’acceptation d’invitations à rejoindre une équipe
            partenaire (`/api/v1/me/organization-invitations`) seront ouvertes
            dans le lot `SF-015B`.
          </p>
        </div>
      </div>
    </div>
  );
};
