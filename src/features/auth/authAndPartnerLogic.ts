import { ApiOrganizationType } from '../../api/openapi.types';
import { OrganizationMembership, UserAccount, UserRole } from '../../types';

/**
 * Niveau de robustesse d'un mot de passe pour l'inscription et la réinitialisation
 */
export type PasswordStrengthLevel = 'EMPTY' | 'WEAK' | 'FAIR' | 'GOOD' | 'STRONG';

export interface PasswordStrengthReport {
  score: 0 | 1 | 2 | 3 | 4;
  level: PasswordStrengthLevel;
  label: string;
  hasMinLength: boolean;
  hasUpperAndLower: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
  isAcceptable: boolean;
}

/**
 * Évalue de manière déterministe la robustesse d'un mot de passe.
 */
export function evaluatePasswordStrength(password: string): PasswordStrengthReport {
  if (!password) {
    return {
      score: 0,
      level: 'EMPTY',
      label: 'Aucun mot de passe saisi',
      hasMinLength: false,
      hasUpperAndLower: false,
      hasNumber: false,
      hasSpecialChar: false,
      isAcceptable: false,
    };
  }

  const hasMinLength = password.length >= 8;
  const hasUpperAndLower = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

  const checks = [hasMinLength, hasUpperAndLower, hasNumber, hasSpecialChar];
  const rawScore = checks.filter(Boolean).length as 0 | 1 | 2 | 3 | 4;

  if (!hasMinLength || rawScore <= 1) {
    return {
      score: 1,
      level: 'WEAK',
      label: 'Faible (8 caractères minimum requis)',
      hasMinLength,
      hasUpperAndLower,
      hasNumber,
      hasSpecialChar,
      isAcceptable: false,
    };
  }

  if (rawScore === 2) {
    return {
      score: 2,
      level: 'FAIR',
      label: 'Moyen (ajoutez chiffres, majuscules ou symboles)',
      hasMinLength,
      hasUpperAndLower,
      hasNumber,
      hasSpecialChar,
      isAcceptable: true,
    };
  }

  if (rawScore === 3) {
    return {
      score: 3,
      level: 'GOOD',
      label: 'Robuste',
      hasMinLength,
      hasUpperAndLower,
      hasNumber,
      hasSpecialChar,
      isAcceptable: true,
    };
  }

  return {
    score: 4,
    level: 'STRONG',
    label: 'Très robuste',
    hasMinLength,
    hasUpperAndLower,
    hasNumber,
    hasSpecialChar,
    isAcceptable: true,
  };
}

/**
 * Statuts du cycle de vie d'une demande de création de compte organisme partenaire
 */
export type PartnerRequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'MORE_INFO_REQUIRED'
  | 'APPROVED'
  | 'REJECTED';

export type PartnerOrganizationUiType =
  | 'Entreprise'
  | 'Université'
  | 'Fondation'
  | 'ONG'
  | 'Institution publique'
  | 'Autre';

/**
 * Adaptateur bidirectionnel entre le type d'organisme du formulaire UI
 * et l'énumération OpenAPI 1.1 `OrganizationType`.
 */
export function adaptPartnerUiTypeToOpenApi(
  uiType: PartnerOrganizationUiType
): ApiOrganizationType {
  switch (uiType) {
    case 'Université':
      return 'Université';
    case 'Fondation':
      return 'Fondation';
    case 'ONG':
      return 'ONG';
    case 'Entreprise':
      return 'Entreprise';
    case 'Institution publique':
      return 'Ministère';
    case 'Autre':
      return 'Coopération internationale';
  }
}

/**
 * Adaptateur entre le statut détaillé de demande partenaire et le `verificationStatus` OpenAPI 1.1
 * (`VERIFIED` | `PENDING` | `SUSPENDED` | `REJECTED`).
 */
export function adaptPartnerStatusToOpenApiVerification(
  status: PartnerRequestStatus
): 'VERIFIED' | 'PENDING' | 'SUSPENDED' | 'REJECTED' {
  switch (status) {
    case 'APPROVED':
      return 'VERIFIED';
    case 'REJECTED':
      return 'REJECTED';
    case 'DRAFT':
    case 'SUBMITTED':
    case 'UNDER_REVIEW':
    case 'MORE_INFO_REQUIRED':
      return 'PENDING';
  }
}

/**
 * Libellé français lisible pour chaque statut de demande organisme
 */
export function getPartnerRequestStatusLabel(status: PartnerRequestStatus): string {
  switch (status) {
    case 'DRAFT':
      return 'Brouillon';
    case 'SUBMITTED':
      return 'Soumise';
    case 'UNDER_REVIEW':
      return 'En cours de vérification';
    case 'MORE_INFO_REQUIRED':
      return 'Informations complémentaires requises';
    case 'APPROVED':
      return 'Approuvée';
    case 'REJECTED':
      return 'Refusée';
  }
}

/**
 * Indique si une nouvelle soumission est bloquée pour la demande courante
 * (empêche les soumissions multiples lorsqu'une demande est déjà soumise, en cours de vérification ou approuvée).
 */
export function isPartnerSubmissionLocked(status?: PartnerRequestStatus): boolean {
  if (!status) return false;
  return (
    status === 'SUBMITTED' ||
    status === 'UNDER_REVIEW' ||
    status === 'APPROVED'
  );
}

/**
 * Vérifie les prérequis métier de soumission finale d'une demande de partenariat (OpenAPI v1.2.0) :
 * 1. L'adresse email de l'utilisateur DOIT être vérifiée (`emailVerified === true`).
 * 2. Empêche les doublons de soumission active ou déjà approuvée pour le même organisme (`legalRegistrationNumber`).
 * 3. Autorise une nouvelle demande corrigée après un refus (`REJECTED`).
 * 4. Autorise la soumission d'une demande pour représenter un AUTRE organisme même si un premier organisme est déjà `APPROVED`.
 */
export function canSubmitPartnerOrganizationRequest(params: {
  emailVerified: boolean;
  existingRequests: {
    id?: string;
    status: PartnerRequestStatus;
    legalRegistrationNumber: string;
    organizationName?: string;
  }[];
  currentRequestId?: string;
  targetLegalRegistrationNumber?: string;
}): {
  allowed: boolean;
  code?: 'EMAIL_NOT_VERIFIED' | 'DUPLICATE_ACTIVE_REQUEST' | 'ALREADY_REPRESENTING_ORG';
  reason?: string;
} {
  if (!params.emailVerified) {
    return {
      allowed: false,
      code: 'EMAIL_NOT_VERIFIED',
      reason:
        'Veuillez vérifier votre adresse email avant de soumettre officiellement une demande de partenariat (la sauvegarde en brouillon reste autorisée).',
    };
  }

  const normalizedReg = (params.targetLegalRegistrationNumber || '').trim().toLowerCase();

  for (const req of params.existingRequests) {
    const sameId = params.currentRequestId && req.id === params.currentRequestId;
    const sameOrg =
      normalizedReg.length > 0 &&
      req.legalRegistrationNumber.trim().toLowerCase() === normalizedReg;

    if (sameId) {
      if (req.status === 'SUBMITTED' || req.status === 'UNDER_REVIEW') {
        return {
          allowed: false,
          code: 'DUPLICATE_ACTIVE_REQUEST',
          reason: 'Cette demande est déjà soumise et en cours d’examen.',
        };
      }
      if (req.status === 'APPROVED') {
        return {
          allowed: false,
          code: 'ALREADY_REPRESENTING_ORG',
          reason: 'Cette demande a déjà été approuvée.',
        };
      }
    } else if (sameOrg) {
      if (
        req.status === 'SUBMITTED' ||
        req.status === 'UNDER_REVIEW' ||
        req.status === 'MORE_INFO_REQUIRED'
      ) {
        return {
          allowed: false,
          code: 'DUPLICATE_ACTIVE_REQUEST',
          reason:
            'Vous avez déjà une demande en cours de traitement pour cet organisme.',
        };
      }
      if (req.status === 'APPROVED') {
        return {
          allowed: false,
          code: 'ALREADY_REPRESENTING_ORG',
          reason: 'Vous êtes déjà rattaché comme représentant actif de cet organisme.',
        };
      }
    }
  }

  return { allowed: true };
}

/**
 * Valide le changement d'espace de travail (`POST /auth/workspace/switch` - OpenAPI v1.2.0).
 * - Ne confère JAMAIS de nouveaux droits : `targetRole` doit figurer dans `grantedRoles`.
 * - Si `targetRole === 'ORGANIZATION'`, résout ou vérifie l'appartenance active (`OrganizationMembership` avec `status === 'ACTIVE'`).
 */
export function validateWorkspaceSwitch(params: {
  grantedRoles: UserRole[];
  organizationMemberships: OrganizationMembership[];
  targetRole: 'STUDENT' | 'ORGANIZATION';
  organizationId?: string;
}): {
  allowed: boolean;
  resolvedOrganizationId?: string;
  resolvedMembership?: OrganizationMembership;
  errorCode?: 'ROLE_NOT_GRANTED' | 'NO_ACTIVE_ORG_MEMBERSHIP' | 'ORG_MEMBERSHIP_NOT_FOUND';
  reason?: string;
} {
  if (!params.grantedRoles.includes(params.targetRole)) {
    return {
      allowed: false,
      errorCode: 'ROLE_NOT_GRANTED',
      reason: `Le rôle ${params.targetRole} ne figure pas dans vos rôles attribués (grantedRoles).`,
    };
  }

  if (params.targetRole === 'STUDENT') {
    return { allowed: true };
  }

  const activeMemberships = params.organizationMemberships.filter(
    (m) => m.status === 'ACTIVE'
  );

  if (activeMemberships.length === 0) {
    return {
      allowed: false,
      errorCode: 'NO_ACTIVE_ORG_MEMBERSHIP',
      reason: 'Aucune appartenance active à un organisme partenaire n’est rattachée à votre compte.',
    };
  }

  if (params.organizationId) {
    const found = activeMemberships.find(
      (m) => m.organizationId === params.organizationId
    );
    if (!found) {
      return {
        allowed: false,
        errorCode: 'ORG_MEMBERSHIP_NOT_FOUND',
        reason: `Vous ne disposez d'aucune appartenance active pour l'organisme ${params.organizationId}.`,
      };
    }
    return {
      allowed: true,
      resolvedOrganizationId: found.organizationId,
      resolvedMembership: found,
    };
  }

  return {
    allowed: true,
    resolvedOrganizationId: activeMemberships[0].organizationId,
    resolvedMembership: activeMemberships[0],
  };
}

/**
 * Synchronise les champs dépréciés `role` et `linkedEntityId` à partir de `activeRole`, `studentProfileId` et `activeOrganizationId`.
 */
export function deriveLegacyUserAccountFields<
  T extends Pick<
    UserAccount,
    'activeRole' | 'studentProfileId' | 'activeOrganizationId'
  > & { role?: UserRole; linkedEntityId?: string }
>(account: T): T & { role: UserRole; linkedEntityId: string } {
  const effectiveRole: UserRole = account.activeRole || account.role || 'STUDENT';
  const derivedLinkedEntityId =
    effectiveRole === 'ORGANIZATION'
      ? account.activeOrganizationId ?? account.linkedEntityId
      : effectiveRole === 'STUDENT'
      ? account.studentProfileId ?? account.linkedEntityId
      : account.linkedEntityId;

  return {
    ...account,
    role: effectiveRole,
    linkedEntityId: derivedLinkedEntityId || '',
  };
}

/**
 * Garantit que toute inscription publique crée exclusivement un compte STUDENT.
 * Ne permet jamais l'auto-attribution de ORGANIZATION, CURATOR ou ADMIN.
 */
export function enforcePublicRegistrationRole(): UserRole {
  return 'STUDENT';
}

/**
 * Détermine la route d'accueil par défaut selon le rôle principal retourné par le backend.
 */
export function resolveDefaultWorkspacePathForRole(role: UserRole): string {
  switch (role) {
    case 'STUDENT':
      return '/etudiant/tableau-de-bord';
    case 'ORGANIZATION':
      return '/organisme/tableau-de-bord';
    case 'CURATOR':
      return '/curateur/tableau-de-bord';
    case 'ADMIN':
      return '/admin/tableau-de-bord';
  }
}
