import React from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight, Lock, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ApiIntegrationMode } from '../../api/apiConfig';
import { UserAccount, UserRole } from '../../types';
import { resolveDefaultWorkspacePathForRole } from '../../features/auth/authAndPartnerLogic';

export interface RouteAccessInput {
  apiMode: ApiIntegrationMode;
  isAuthenticated: boolean;
  user: UserAccount | null;
  requiredWorkspace: UserRole;
}

export interface RouteAccessResult {
  decision: 'ALLOW' | 'REDIRECT_LOGIN' | 'FORBIDDEN';
  reason?: string;
}

/**
 * Évaluateur pur des permissions de route frontend (FE-010B).
 * - En mode `mock` : préserve intégralement les parcours de démonstration existants.
 * - En mode `real` :
 *   1. Exige une authentification active (`isAuthenticated && user`).
 *   2. Vérifie que `requiredWorkspace` figure dans `availableWorkspaces` ET `grantedRoles`.
 *   3. Vérifie que `requiredWorkspace === activeWorkspace` (un compte multi-rôle STUDENT+ADMIN
 *      dans l'espace STUDENT ne bénéficie jamais des privilèges ADMIN sans switch serveur SF-010D).
 */
export function evaluateRouteAccess(input: RouteAccessInput): RouteAccessResult {
  if (input.apiMode === 'mock') {
    return { decision: 'ALLOW' };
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
      reason: `Votre compte ne dispose pas des autorisations requises pour l’espace ${input.requiredWorkspace}.`,
    };
  }

  if (activeWorkspace !== input.requiredWorkspace) {
    return {
      decision: 'FORBIDDEN',
      reason: `Votre session est actuellement active dans l’espace ${activeWorkspace}. Le basculement d’espace côté serveur sera activé dans le lot SF-010D.`,
    };
  }

  return { decision: 'ALLOW' };
}

export const ProtectedRoute: React.FC<{ requiredWorkspace: UserRole }> = ({
  requiredWorkspace,
}) => {
  const { apiConfig, isAuthenticated, currentUser, realAccount } = useApp();
  const location = useLocation();

  const evaluatedUser = apiConfig.mode === 'real' ? realAccount : currentUser;
  const result = evaluateRouteAccess({
    apiMode: apiConfig.mode,
    isAuthenticated,
    user: evaluatedUser,
    requiredWorkspace,
  });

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
              Vous n’avez pas accès à cet espace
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

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <Link
              to={activePath}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3457D5] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2845B5] transition-colors"
            >
              <span>Retourner vers mon espace ({activeWorkspace})</span>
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
