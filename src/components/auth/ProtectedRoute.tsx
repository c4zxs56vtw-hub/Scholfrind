import React, { useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Loader2, Lock, Repeat, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ApiIntegrationMode } from '../../api/apiConfig';
import {
  getSelectableOrganizations,
  getSelectableWorkspaces,
} from '../../api/sessionManager';
import { UserAccount, UserRole } from '../../types';
import {
  getWorkspaceDisplayLabel,
  resolveDefaultWorkspacePathForRole,
} from '../../features/auth/authAndPartnerLogic';

export interface RouteAccessInput {
  apiMode: ApiIntegrationMode;
  isAuthenticated: boolean;
  user: UserAccount | null;
  requiredWorkspace: UserRole;
  isRestoringSession?: boolean;
}

export interface RouteAccessResult {
  decision: 'ALLOW' | 'REDIRECT_LOGIN' | 'FORBIDDEN' | 'RESTORING';
  reason?: string;
}

/**
 * Évaluateur pur des permissions de route frontend (FE-010B/D & FE-016).
 * - En mode `mock` : préserve intégralement les parcours de démonstration existants.
 * - En mode `real` :
 *   0. Pendant le bootstrap F5 (`isRestoringSession === true`), retourne `'RESTORING'`
 *      pour éviter tout écran blanc ou redirection intempestive vers `/connexion`.
 *   1. Exige une authentification active (`isAuthenticated && user`).
 *   2. Vérifie que `requiredWorkspace` figure dans `availableWorkspaces` ET `grantedRoles`.
 *   3. Vérifie que `requiredWorkspace === activeWorkspace` (aucun privilège automatique
 *      sans bascule explicite de session via `POST /api/v1/auth/workspace/switch`).
 */
export function evaluateRouteAccess(input: RouteAccessInput): RouteAccessResult {
  if (input.apiMode === 'mock') {
    return { decision: 'ALLOW' };
  }

  if (input.isRestoringSession) {
    return {
      decision: 'RESTORING',
      reason: 'Restauration sécurisée de votre session en cours...',
    };
  }

  if (!input.isAuthenticated || !input.user) {
    return {
      decision: 'REDIRECT_LOGIN',
      reason: 'Veuillez vous connecter pour accéder à cet espace.',
    };
  }

  const grantedRoles =
    input.user.grantedRoles && input.user.grantedRoles.length > 0
      ? input.user.grantedRoles
      : [input.user.role];

  const availableWorkspaces =
    input.user.availableWorkspaces && input.user.availableWorkspaces.length > 0
      ? input.user.availableWorkspaces
      : grantedRoles;

  const activeWorkspace = input.user.activeWorkspace || input.user.role;

  if (
    !grantedRoles.includes(input.requiredWorkspace) ||
    !availableWorkspaces.includes(input.requiredWorkspace)
  ) {
    return {
      decision: 'FORBIDDEN',
      reason: `Votre compte ne dispose pas des autorisations requises pour ${getWorkspaceDisplayLabel(
        input.requiredWorkspace
      )} (${input.requiredWorkspace}).`,
    };
  }

  if (activeWorkspace !== input.requiredWorkspace) {
    return {
      decision: 'FORBIDDEN',
      reason: `Votre session est actuellement positionnée sur « ${getWorkspaceDisplayLabel(
        activeWorkspace
      )} » (${activeWorkspace}). Basculez explicitement d’espace pour opérer dans « ${getWorkspaceDisplayLabel(
        input.requiredWorkspace
      )} ».`,
    };
  }

  return { decision: 'ALLOW' };
}

export const ProtectedRoute: React.FC<{ requiredWorkspace: UserRole }> = ({
  requiredWorkspace,
}) => {
  const {
    apiConfig,
    isAuthenticated,
    isRestoringSession,
    currentUser,
    realAccount,
    switchAuthorizedWorkspace,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSwitching, setIsSwitching] = useState(false);

  const evaluatedUser = apiConfig.mode === 'real' ? realAccount : currentUser;
  const result = evaluateRouteAccess({
    apiMode: apiConfig.mode,
    isAuthenticated,
    user: evaluatedUser,
    requiredWorkspace,
    isRestoringSession,
  });

  if (result.decision === 'RESTORING') {
    return (
      <div
        data-testid="protected-route-restoring"
        role="status"
        aria-live="polite"
        className="min-h-screen bg-[#F8FAFD] flex items-center justify-center px-4 py-10"
      >
        <div className="max-w-sm w-full rounded-2xl border border-[#E2E8F4] bg-white p-6 shadow-sm flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-[#EBF0FF] text-[#3457D5] flex items-center justify-center shrink-0">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#203454]">SCHOLARFIND</div>
            <p className="text-xs text-[#5A6E8C]">
              Restauration sécurisée de votre session...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (result.decision === 'REDIRECT_LOGIN') {
    return (
      <Navigate
        to="/connexion"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (result.decision === 'FORBIDDEN' && evaluatedUser) {
    const activeWorkspace = evaluatedUser.activeWorkspace || evaluatedUser.role;
    const activePath = resolveDefaultWorkspacePathForRole(activeWorkspace);
    const selectableWorkspaces = getSelectableWorkspaces(evaluatedUser);
    const canSwitchToRequired = selectableWorkspaces.includes(requiredWorkspace);
    const activeOrgs =
      requiredWorkspace === 'ORGANIZATION'
        ? getSelectableOrganizations(evaluatedUser)
        : [];

    const handleDirectSwitch = async (orgId?: string) => {
      if (isSwitching) return;
      setIsSwitching(true);
      try {
        const ok = await switchAuthorizedWorkspace(requiredWorkspace, orgId);
        if (ok) {
          navigate(`${location.pathname}${location.search}`, { replace: true });
        }
      } finally {
        setIsSwitching(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#F8FAFD] flex items-center justify-center px-4 py-10">
        <div
          role="alert"
          data-testid="protected-route-forbidden"
          className="max-w-lg w-full rounded-2xl border border-[#E2E8F4] bg-white p-6 sm:p-8 shadow-sm space-y-4"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCE8E8] text-[#C93B3B]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FCE8E8] px-2.5 py-1 text-xs font-bold text-[#9E2A2A]">
              <Lock className="h-3.5 w-3.5" /> Accès non autorisé (403)
            </span>
            <h1 className="text-xl font-extrabold text-[#203454]">
              {canSwitchToRequired
                ? 'Changement d’espace requis'
                : 'Vous n’avez pas accès à cet espace'}
            </h1>
            <p className="text-sm text-[#5A6E8C] leading-relaxed">
              {result.reason}
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F4] bg-[#F8FAFD] p-3.5 text-xs text-[#5A6E8C] space-y-1">
            <div>
              Compte connecté :{' '}
              <strong className="text-[#203454]">{evaluatedUser.fullName}</strong> (
              {evaluatedUser.email})
            </div>
            <div>
              Espace actif :{' '}
              <code className="font-mono font-bold text-[#3457D5]">
                {activeWorkspace}
              </code>
            </div>
          </div>

          {canSwitchToRequired && (
            <div className="space-y-2 pt-1">
              {requiredWorkspace === 'ORGANIZATION' && activeOrgs.length > 1 ? (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#203454]">
                    Sélectionnez l’organisme à activer :
                  </div>
                  {activeOrgs.map((org) => (
                    <button
                      key={org.organizationId}
                      type="button"
                      disabled={isSwitching}
                      onClick={() => handleDirectSwitch(org.organizationId)}
                      className="w-full min-h-[44px] inline-flex items-center justify-between gap-2 rounded-xl bg-[#14533C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0F402E] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Building2 className="h-4 w-4 shrink-0" />
                        <span className="truncate">{org.organizationName}</span>
                      </span>
                      <span className="font-mono text-[10px] bg-white/20 px-1.5 py-0.5 rounded shrink-0">
                        {org.memberRole}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="protected-route-switch-btn"
                  disabled={isSwitching}
                  onClick={() =>
                    handleDirectSwitch(activeOrgs[0]?.organizationId)
                  }
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2845B5] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isSwitching ? (
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  ) : (
                    <Repeat className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    Basculer vers {getWorkspaceDisplayLabel(requiredWorkspace)}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <Link
              to={activePath}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F4] bg-white px-4 py-2.5 text-xs font-bold text-[#203454] hover:border-[#3457D5] hover:text-[#3457D5] transition-colors"
            >
              <span>
                Retourner vers {getWorkspaceDisplayLabel(activeWorkspace)}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
            <Link
              to="/"
              className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#E2E8F4] bg-white px-4 py-2.5 text-xs font-bold text-[#203454] hover:border-[#3457D5] hover:text-[#3457D5] transition-colors"
            >
              Accueil
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
};
