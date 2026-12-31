import {
  ApiAcademicLevel,
  ApiOrganizationType,
  ApiRegisterAccountRequest,
  ApiRegisterStudentRequest,
  ApiStudyDomain,
  ApiUpdateUserRolesRequest,
} from '../../api/openapi.types';
import {
  OrganizationMembership,
  PartnerOrganizationUiType,
  PartnerRequestStatus,
  UserAccount,
  UserRole,
} from '../../types';

export type { PartnerOrganizationUiType, PartnerRequestStatus };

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
 * (ré-exportés depuis `../../types` sans duplication).
 */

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
 * - Ne confère JAMAIS de nouveaux droits : `targetRole` doit figurer dans `availableWorkspaces` / `grantedRoles`.
 * - Si `targetRole === 'ORGANIZATION'`, `organizationId` est requis (ou résolu parmi les appartenances `ACTIVE`).
 * - Si `targetRole` vaut `'STUDENT' | 'CURATOR' | 'ADMIN'`, `organizationId` doit être absent ou `null`.
 */
export function validateWorkspaceSwitch(params: {
  grantedRoles: UserRole[];
  availableWorkspaces?: UserRole[];
  organizationMemberships: OrganizationMembership[];
  targetRole: UserRole;
  organizationId?: string | null;
}): {
  allowed: boolean;
  resolvedOrganizationId?: string | null;
  resolvedMembership?: OrganizationMembership;
  errorCode?:
    | 'ROLE_NOT_GRANTED'
    | 'INVALID_ORGANIZATION_PARAM'
    | 'NO_ACTIVE_ORG_MEMBERSHIP'
    | 'ORG_MEMBERSHIP_NOT_FOUND';
  reason?: string;
} {
  const allowedSpaces =
    params.availableWorkspaces && params.availableWorkspaces.length > 0
      ? params.availableWorkspaces
      : params.grantedRoles;

  if (!allowedSpaces.includes(params.targetRole) || !params.grantedRoles.includes(params.targetRole)) {
    return {
      allowed: false,
      errorCode: 'ROLE_NOT_GRANTED',
      reason: `L’espace ${params.targetRole} ne figure pas dans vos rôles attribués (grantedRoles).`,
    };
  }

  if (params.targetRole !== 'ORGANIZATION') {
    if (params.organizationId !== undefined && params.organizationId !== null && params.organizationId !== '') {
      return {
        allowed: false,
        errorCode: 'INVALID_ORGANIZATION_PARAM',
        reason: `organizationId doit être absent ou null lorsque targetRole vaut ${params.targetRole}.`,
      };
    }
    return { allowed: true, resolvedOrganizationId: null };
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
 * Construit le DTO strict `RegisterAccountRequest` (`POST /api/v1/auth/register` — SF-016) :
 * - Crée un compte utilisateur générique (`USER` uniquement, aucun profil académique).
 * - Exige `termsAccepted === true` et `privacyNoticeAcknowledged === true`.
 */
export function buildRegisterGenericAccountRequest(input: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
  privacyNoticeAcknowledged: boolean;
}): ApiRegisterAccountRequest {
  if (input.termsAccepted !== true || input.privacyNoticeAcknowledged !== true) {
    throw new Error(
      'Acceptation explicite des CGU (termsAccepted=true) et de la notice de confidentialité (privacyNoticeAcknowledged=true) requise.'
    );
  }
  return {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: input.email.trim().toLowerCase(),
    password: input.password,
    termsAccepted: true,
    privacyNoticeAcknowledged: true,
  };
}

/**
 * Construit le DTO strict `RegisterStudentRequest` conforme à OpenAPI v1.2.0 :
 * - Exige `termsAccepted === true` et `privacyNoticeAcknowledged === true` (jamais forcés).
 * - N'injecte jamais de pays, diplôme ou niveau fictif lorsque non renseignés.
 */
export function buildRegisterStudentRequest(input: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
  privacyNoticeAcknowledged: boolean;
  nationality?: string;
  residenceCountry?: string;
  highestDiplomaObtained?: ApiAcademicLevel | '';
  currentStudyLevel?: ApiAcademicLevel | '';
  targetStudyLevel?: ApiAcademicLevel | '';
  studyDomain?: ApiStudyDomain | '';
}): ApiRegisterStudentRequest {
  if (input.termsAccepted !== true || input.privacyNoticeAcknowledged !== true) {
    throw new Error(
      'Acceptation explicite des CGU (termsAccepted=true) et de la notice de confidentialité (privacyNoticeAcknowledged=true) requise.'
    );
  }

  const request: ApiRegisterStudentRequest = {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: input.email.trim(),
    password: input.password,
    termsAccepted: true,
    privacyNoticeAcknowledged: true,
  };

  if (input.nationality?.trim()) request.nationality = input.nationality.trim();
  if (input.residenceCountry?.trim()) request.residenceCountry = input.residenceCountry.trim();
  if (input.highestDiplomaObtained) request.highestDiplomaObtained = input.highestDiplomaObtained;
  if (input.currentStudyLevel) request.currentStudyLevel = input.currentStudyLevel;
  if (input.targetStudyLevel) request.targetStudyLevel = input.targetStudyLevel;
  if (input.studyDomain) request.studyDomain = input.studyDomain;

  return request;
}

/**
 * Construit le DTO `UpdateUserRolesRequest` (`PUT /admin/users/{userId}/roles`) :
 * - Préserve le rôle `STUDENT` si déjà attribué au compte.
 * - Exige un tableau non vide unique et un motif d'au moins 5 caractères.
 */
export function buildUpdateUserRolesRequest(params: {
  currentRoles: UserRole[];
  nextRoles: UserRole[];
  reason: string;
}): ApiUpdateUserRolesRequest {
  const merged = new Set<UserRole>(params.nextRoles);
  if (params.currentRoles.includes('STUDENT')) {
    merged.add('STUDENT');
  }
  const grantedRoles = Array.from(merged);
  if (grantedRoles.length === 0) {
    throw new Error('Un compte utilisateur doit disposer d’au moins un rôle dans grantedRoles.');
  }
  const trimmedReason = params.reason.trim();
  if (trimmedReason.length < 5) {
    throw new Error('Un motif d’au moins 5 caractères est requis pour modifier les rôles.');
  }
  return {
    grantedRoles,
    reason: trimmedReason,
  };
}

/**
 * Synchronise les champs dépréciés `role` et `linkedEntityId` à partir de `activeWorkspace`, `studentProfileId` et `activeOrganizationId`.
 */
export function deriveLegacyUserAccountFields<
  T extends Pick<
    UserAccount,
    'activeWorkspace' | 'studentProfileId' | 'activeOrganizationId'
  > & { role?: UserRole; linkedEntityId?: string }
>(account: T): T & { role: UserRole; linkedEntityId: string } {
  const effectiveWorkspace: UserRole = account.activeWorkspace || account.role || 'STUDENT';
  const derivedLinkedEntityId =
    effectiveWorkspace === 'ORGANIZATION'
      ? account.activeOrganizationId ?? account.linkedEntityId
      : effectiveWorkspace === 'STUDENT'
      ? account.studentProfileId ?? account.linkedEntityId
      : account.linkedEntityId;

  return {
    ...account,
    role: effectiveWorkspace,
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

export function enforceGenericAccountRegistrationRole(): UserRole {
  return 'USER';
}

/**
 * Libellé français lisible pour chacun des 5 espaces de travail OpenAPI v1.2.15.
 */
export function getWorkspaceDisplayLabel(role: UserRole): string {
  switch (role) {
    case 'USER':
      return 'Mon compte';
    case 'STUDENT':
      return 'Espace Étudiant';
    case 'ORGANIZATION':
      return 'Espace Organisme';
    case 'CURATOR':
      return 'Espace Curateur';
    case 'ADMIN':
      return 'Espace Administrateur';
  }
}

/**
 * Détermine la route d'accueil par défaut selon l'espace actif retourné par le backend.
 */
export function resolveDefaultWorkspacePathForRole(role: UserRole): string {
  switch (role) {
    case 'USER':
      return '/account';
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
