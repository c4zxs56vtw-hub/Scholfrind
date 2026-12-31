import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AcademicLevel,
  AcademicRecord,
  ApplicationRecord,
  ApplicationStatus,
  AppNotification,
  AuditActionType,
  AuditLogEntry,
  AuditTargetType,
  CommercialSubscription,
  CurationStatus,
  DuplicateCandidate,
  EligibilityReport,
  IngestionJob,
  Invitation,
  OfficialSource,
  OrganizationCampaign,
  OrganizationMemberRole,
  OrganizationMembership,
  OrganizationProfile,
  PartnerOrganizationRequest,
  PartnerRequestStatus,
  PartnerSupportingDocument,
  PlanTierId,
  Scholarship,
  ScholarshipDraft,
  StudentProfile,
  StudyDomain,
  SubscriptionRequest,
  UserAccount,
  UserRole,
} from '../types';
import {
  INITIAL_APPLICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_DUPLICATE_CANDIDATES,
  INITIAL_INVITATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OFFICIAL_SOURCES,
  INITIAL_ORGANIZATIONS,
  INITIAL_SCHOLARSHIPS,
  INITIAL_STUDENT_PROFILES,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_USER_ACCOUNTS,
} from '../data/mockData';
import { evaluateScholarshipEligibility, normalizeGradeTo20 } from '../features/eligibility/eligibilityEngine';
import {
  ApiIntegrationMode,
  ApiRuntimeConfig,
  BACKEND_CAPABILITIES,
  getApiRuntimeConfig,
  resetToMockMode,
  saveApiRuntimeConfig,
} from '../api/apiConfig';
import {
  adaptApiUserAccountToUi,
  buildPseudonymizedCandidateToken,
  computeMissingPublicationFields,
  computeStudentProfileCompletion,
  inferPublicationStatus,
} from '../api/adapters/openapiAdapters';
import { formatApiErrorForUser } from '../api/errorMessages';
import { registerUnauthorizedHandler } from '../api/httpClient';
import {
  createSessionCoordinator,
  SessionCoordinator,
} from '../api/sessionManager';
import {
  authApiService,
  studentApiService,
} from '../api/services/scholarfindServices';
import {
  clearAccessToken,
  readXsrfTokenFromCookie,
  setAccessToken,
} from '../api/tokenStore';
import {
  adaptPartnerUiTypeToOpenApi,
  canSubmitPartnerOrganizationRequest,
  deriveLegacyUserAccountFields,
  enforceGenericAccountRegistrationRole,
  enforcePublicRegistrationRole,
  getPartnerRequestStatusLabel,
  getWorkspaceDisplayLabel,
  validateWorkspaceSwitch,
} from '../features/auth/authAndPartnerLogic';

const STORAGE_KEY = 'scholarfind_demo_state_v1';

const INITIAL_MOCK_INGESTION_JOBS: IngestionJob[] = [
  {
    jobId: 'job-demo-2026-01',
    status: 'COMPLETED',
    requestedBy: 'Dr. Hélène Mvondo (Curateur)',
    createdAt: '2026-11-22T09:15:00Z',
    startedAt: '2026-11-22T09:15:02Z',
    completedAt: '2026-11-22T09:16:18Z',
    scannedCount: 14,
    importedDraftCount: 2,
    duplicateCount: 1,
    failedCount: 0,
    warnings: [
      'Les 2 annonces importées ont été placées en statut BROUILLON / EN ATTENTE DE REVUE (aucune publication automatique).',
    ],
    dryRun: true,
    isMockSimulation: true,
  },
];

const INITIAL_PARTNER_ORGANIZATION_REQUESTS: PartnerOrganizationRequest[] = [
  {
    id: 'preq-demo-101',
    applicantUserId: 'usr-stu-2',
    applicantStudentId: 'stu-2',
    applicantFullName: 'Samuel Eto’o Ndi',
    applicantEmail: 'samuel.ndi@univ-yaounde1.cm',
    status: 'UNDER_REVIEW',
    officialName: 'Fondation Horizon Sciences & Technologies Cameroun',
    organizationType: 'Fondation',
    country: 'Cameroun',
    city: 'Yaoundé',
    address: 'Avenue Kennedy, Immeuble Horizon, BP 1420 Yaoundé',
    website: 'https://fondation-horizon-sciences.cm',
    description:
      'Fondation reconnue d’utilité publique dédiée au financement de bourses d’études en ingénierie numérique, énergies renouvelables et santé publique pour les diplômés d’Afrique Centrale.',
    professionalEmail: 'direction@fondation-horizon-sciences.cm',
    professionalPhone: '+237 699 42 18 05',
    representativeName: 'Samuel Eto’o Ndi',
    representativeRole: 'Chargé des Programmes Académiques & Bourses',
    requestMotivation:
      'Ouverture de la campagne annuelle de 15 bourses de Master 2027-2028 et présélection de candidats qualifiés via SCHOLARFIND.',
    legalRegistrationNumber: 'MINAT-FOND-2024-0892-CM',
    documents: [
      {
        id: 'doc-preq-101-1',
        category: 'LEGAL_EXISTENCE',
        fileName: 'Arrete_Reconnaissance_MINAT_Horizon_2024.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 428500,
        uploadedAt: '2026-11-20',
        confidentialPreviewSummary:
          'Arrêté ministériel n° 0892/MINAT attestant l’existence légale de la Fondation Horizon Sciences & Technologies Cameroun (Signé le 14/03/2024).',
      },
      {
        id: 'doc-preq-101-2',
        category: 'REPRESENTATIVE_AUTHORIZATION',
        fileName: 'Mandat_Representation_Samuel_Ndi_2026.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 215400,
        uploadedAt: '2026-11-20',
        confidentialPreviewSummary:
          'Délégation officielle de signature du Conseil d’Administration autorisant M. Samuel Eto’o Ndi à administrer l’espace partenaire SCHOLARFIND.',
      },
    ],
    createdAt: '2026-11-20T10:15:00Z',
    updatedAt: '2026-11-21T14:30:00Z',
    submittedAt: '2026-11-20T10:30:00Z',
    decisionHistory: [
      {
        id: 'dec-101-1',
        decidedAt: '2026-11-20 10:30',
        actorName: 'Samuel Eto’o Ndi',
        actorRole: 'STUDENT',
        previousStatus: 'DRAFT',
        newStatus: 'SUBMITTED',
        note: 'Soumission initiale du dossier et des justificatifs légaux.',
      },
      {
        id: 'dec-101-2',
        decidedAt: '2026-11-21 14:30',
        actorName: 'Jean-Paul Mbarga (Admin)',
        actorRole: 'ADMIN',
        previousStatus: 'SUBMITTED',
        newStatus: 'UNDER_REVIEW',
        note: 'Prise en charge du dossier pour contrôle du numéro d’enregistrement MINAT.',
      },
    ],
  },
  {
    id: 'preq-demo-102',
    applicantUserId: 'usr-stu-3',
    applicantStudentId: 'stu-3',
    applicantFullName: 'Clarisse Biya Tchoumi',
    applicantEmail: 'clarisse.tchoumi@essec-douala.cm',
    status: 'MORE_INFO_REQUIRED',
    officialName: 'Consortium Africain pour l’AgriTech Durable (CAAD)',
    organizationType: 'ONG',
    country: 'Cameroun',
    city: 'Douala',
    address: 'Rue Joss, Bonanjo, BP 3310 Douala',
    website: 'https://caad-agritech.org',
    description:
      'Organisation non gouvernementale accompagnant les étudiants chercheurs en agronomie tropicale et résilience climatique.',
    professionalEmail: 'bourses@caad-agritech.org',
    professionalPhone: '+237 677 88 12 90',
    representativeName: 'Clarisse Biya Tchoumi',
    representativeRole: 'Coordinatrice Régionale des Partenariats Universitaires',
    requestMotivation:
      'Publication de 8 bourses de recherche appliquée en agronomie et gestion durable des sols.',
    legalRegistrationNumber: 'ONG-LT-2023-4410',
    documents: [
      {
        id: 'doc-preq-102-1',
        category: 'LEGAL_EXISTENCE',
        fileName: 'Recepisse_Declaration_CAAD_Douala.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 312000,
        uploadedAt: '2026-11-18',
        confidentialPreviewSummary:
          'Récépissé de déclaration d’association n° 4410 délivré par la Préfecture du Wouri.',
      },
    ],
    createdAt: '2026-11-18T09:00:00Z',
    updatedAt: '2026-11-19T16:45:00Z',
    submittedAt: '2026-11-18T09:20:00Z',
    adminFeedbackNote:
      'Merci de joindre le justificatif d’autorisation ou mandat nominatif signé par la Direction Générale du CAAD désignant Mme Clarisse Biya Tchoumi comme représentante.',
    decisionHistory: [
      {
        id: 'dec-102-1',
        decidedAt: '2026-11-18 09:20',
        actorName: 'Clarisse Biya Tchoumi',
        actorRole: 'STUDENT',
        previousStatus: 'DRAFT',
        newStatus: 'SUBMITTED',
        note: 'Soumission de la demande partenaire.',
      },
      {
        id: 'dec-102-2',
        decidedAt: '2026-11-19 16:45',
        actorName: 'Jean-Paul Mbarga (Admin)',
        actorRole: 'ADMIN',
        previousStatus: 'SUBMITTED',
        newStatus: 'MORE_INFO_REQUIRED',
        note: 'Merci de joindre le justificatif d’autorisation ou mandat nominatif signé par la Direction Générale du CAAD.',
      },
    ],
  },
];

interface PersistedState {
  currentUserId: string;
  isAuthenticated?: boolean;
  users: UserAccount[];
  students: StudentProfile[];
  organizations: OrganizationProfile[];
  scholarships: Scholarship[];
  invitations: Invitation[];
  applications: ApplicationRecord[];
  sources: OfficialSource[];
  duplicates: DuplicateCandidate[];
  notifications: AppNotification[];
  subscriptions: CommercialSubscription[];
  auditLogs: AuditLogEntry[];
  // Collections additives OpenAPI 1.1 & Gouvernance Partenaires
  adminDrafts?: ScholarshipDraft[];
  ingestionJobs?: IngestionJob[];
  organizationCampaigns?: OrganizationCampaign[];
  subscriptionRequests?: SubscriptionRequest[];
  partnerRequests?: PartnerOrganizationRequest[];
}

interface AppContextValue extends PersistedState {
  isAuthenticated: boolean;
  isRestoringSession: boolean;
  currentUser: UserAccount;
  currentStudent: StudentProfile;
  currentOrganization: OrganizationProfile;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  switchDemoUser: (userId: string) => void;
  switchDemoRole: (role: UserRole) => void;
  logoutUser: () => Promise<void>;
  resetDemoData: () => void;

  // Configuration d'intégration API (OpenAPI 1.2.15 : 'mock' par défaut vs 'real')
  apiConfig: ApiRuntimeConfig;
  setApiMode: (mode: ApiIntegrationMode, baseUrl?: string) => void;
  fallbackToMockMode: () => void;
  realAccount: UserAccount | null;
  authSessionNotice: string | null;
  clearAuthSessionNotice: () => void;
  refreshCurrentUserFromApi: () => Promise<{
    success: boolean;
    user?: UserAccount;
    error?: string;
  }>;

  // Authentification professionnelle, Double parcours d'inscription (STUDENT / USER) & Basculement d'espace
  authenticateUser: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{
    success: boolean;
    user?: UserAccount;
    error?: string;
    fieldErrors?: Record<string, string>;
    retryAfterSeconds?: number;
    status?: number;
  }>;
  registerPublicStudentAccount: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    termsAccepted: boolean;
    privacyNoticeAcknowledged: boolean;
    nationality?: string;
    residenceCountry?: string;
  }) => Promise<{
    success: boolean;
    user?: UserAccount;
    requiresEmailVerification: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
    retryAfterSeconds?: number;
    status?: number;
  }>;
  registerGenericUserAccount: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    termsAccepted: boolean;
    privacyNoticeAcknowledged: boolean;
  }) => Promise<{
    success: boolean;
    user?: UserAccount;
    requiresEmailVerification: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
    retryAfterSeconds?: number;
    status?: number;
  }>;
  activateVoluntaryStudentProfile: () => Promise<{
    success: boolean;
    newlyActivated?: boolean;
    studentProfileId?: string;
    user?: UserAccount;
    error?: string;
    status?: number;
  }>;
  verifyCurrentStudentEmail: () => void;
  clearAuthAfterPasswordReset: () => void;
  switchAuthorizedWorkspace: (
    targetRole: UserRole,
    organizationId?: string
  ) => Promise<boolean>;

  // Demande de création d'un compte organisme partenaire (Espace Étudiant & Admin)
  partnerRequests: PartnerOrganizationRequest[];
  savePartnerOrganizationRequestDraft: (
    patch: Partial<PartnerOrganizationRequest>
  ) => PartnerOrganizationRequest;
  submitPartnerOrganizationRequest: (
    patch: Partial<PartnerOrganizationRequest>
  ) => { success: boolean; request?: PartnerOrganizationRequest; error?: string };
  startNewPartnerOrganizationRequest: () => PartnerOrganizationRequest;
  decidePartnerOrganizationRequest: (
    requestId: string,
    newStatus: 'UNDER_REVIEW' | 'MORE_INFO_REQUIRED' | 'APPROVED' | 'REJECTED',
    note: string
  ) => void;
  recordAdminDocumentAccess: (
    requestId: string,
    doc: PartnerSupportingDocument,
    mode: 'PREVIEW' | 'DOWNLOAD'
  ) => void;
  addOrganizationMemberRole: (
    orgId: string,
    userId: string,
    memberRole: OrganizationMemberRole,
    roleTitle?: string
  ) => void;

  // Inscription conforme OpenAPI 1.2 (profil étudiant autorisé même si parcours académique incomplet)

  // Services Étudiant
  updateStudentProfile: (studentId: string, patch: Partial<StudentProfile>) => boolean;
  addStudentAcademicRecord: (record: Omit<AcademicRecord, 'id' | 'normalizedGradeOut20'>) => void;
  removeStudentAcademicRecord: (recordId: string) => void;
  toggleSavedScholarship: (scholarshipId: string) => void;
  toggleInstitutionalVisibility: (enabled: boolean, allowScoreSharing?: boolean) => void;
  respondToInvitation: (invitationId: string, accept: boolean, note?: string) => void;
  submitApplication: (scholarshipId: string, motivationNote?: string) => void;
  evaluateForCurrentStudent: (scholarship: Scholarship) => EligibilityReport;

  // Services Organisme
  updateOrganizationProfile: (orgId: string, patch: Partial<OrganizationProfile>) => void;
  createOrUpdateScholarship: (scholarship: Scholarship) => void;
  submitOrganizationScholarshipForCuration: (scholarshipId: string) => void;
  sendInvitationToStudent: (studentOrPublicTokenId: string, scholarshipId: string, message: string) => void;
  updateApplicationStatus: (
    applicationId: string,
    status: ApplicationStatus,
    notes?: string,
    score?: number,
    decisionJustification?: string
  ) => void;
  addOrganizationEvaluator: (
    orgId: string,
    name: string,
    email: string,
    roleTitle: string,
    permissionLevel: 'LECTURE_SEULE' | 'EVALUATION_DOSSIERS' | 'DECISION_FINALE'
  ) => void;
  changeOrganizationPlan: (orgId: string, planId: PlanTierId) => void;
  requestOrganizationPlanChange: (orgId: string, planId: PlanTierId, requestNote?: string) => void;

  // Services Curateur
  curateScholarship: (
    scholarshipId: string,
    status: CurationStatus,
    updatedFields?: Partial<Scholarship>,
    summaryNote?: string
  ) => void;
  createOfficialSource: (payload: {
    name: string;
    institutionType: string;
    country: string;
    officialUrl: string;
    notes?: string;
  }) => void;
  updateSourceReliability: (
    sourceId: string,
    status: OfficialSource['reliabilityStatus'],
    notes?: string
  ) => void;
  resolveDuplicate: (duplicateId: string, action: 'MERGED_ARCHIVED' | 'DISMISSED') => void;

  // Services Administrateur (Gouvernance + Brouillons + Demandes d'abonnement)
  toggleUserActiveStatus: (userId: string, explicitActive?: boolean) => void;
  changeUserRole: (userId: string, newRole: UserRole) => void;
  verifyOrganizationAccount: (orgId: string, status: OrganizationProfile['verificationStatus']) => void;
  decideSubscriptionRequest: (requestId: string, approve: boolean, reason?: string) => void;
  createAdminScholarshipDraft: (draftInput: Partial<ScholarshipDraft>) => ScholarshipDraft;
  updateAdminScholarshipDraft: (draftId: string, patch: Partial<ScholarshipDraft>) => void;
  submitAdminDraftForReview: (draftId: string) => void;
  publishAdminScholarshipDraft: (draftId: string, editorialNote?: string) => void;
  archiveAdminScholarship: (idOrDraftId: string) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
}

const enrichStudentsWithCompletion = (students: StudentProfile[]): StudentProfile[] =>
  students.map((stu) => {
    const defaultRecords: AcademicRecord[] =
      stu.academicRecords && stu.academicRecords.length > 0
        ? stu.academicRecords
        : stu.highestDiplomaObtained
        ? [
            {
              id: `rec-${stu.id}-1`,
              diplomaLevel: stu.highestDiplomaObtained,
              diplomaName: stu.highestDiplomaName || stu.highestDiplomaObtained,
              institutionName: stu.currentInstitution || 'Établissement déclaré',
              institutionCountry: stu.residenceCountry,
              obtained: true,
              completionYear: 2025,
              gradingScale: stu.gradingScale,
              grade: stu.averageGrade,
              normalizedGradeOut20: stu.normalizedGradeOut20,
              officialEquivalenceVerified: true,
            },
          ]
        : [];
    return {
      ...stu,
      academicRecords: defaultRecords,
      profileCompletion: computeStudentProfileCompletion(stu),
    };
  });

const enrichScholarshipsWithPublicationStatus = (scholarships: Scholarship[]): Scholarship[] =>
  scholarships.map((s) => ({
    ...s,
    publicationStatus: inferPublicationStatus(s),
    acquisitionChannel: s.acquisitionChannel || 'ADMIN_MANUAL',
  }));

const enrichUsersWithPermissions = (
  users: (UserAccount & { activeRole?: UserRole })[],
  organizations: OrganizationProfile[] = INITIAL_ORGANIZATIONS
): UserAccount[] =>
  users.map((u) => {
    const grantedRoles: UserRole[] =
      u.grantedRoles && u.grantedRoles.length > 0 ? u.grantedRoles : [u.role];
    const availableWorkspaces: UserRole[] =
      u.availableWorkspaces && u.availableWorkspaces.length > 0
        ? u.availableWorkspaces
        : grantedRoles;
    const activeWorkspace: UserRole = u.activeWorkspace || u.activeRole || u.role;
    const studentProfileId =
      u.studentProfileId !== undefined
        ? u.studentProfileId
        : u.linkedStudentId || (u.role === 'STUDENT' ? u.linkedEntityId : null) || null;
    const fallbackOrgId =
      u.activeOrganizationId ||
      u.linkedOrganizationId ||
      (u.role === 'ORGANIZATION' ? u.linkedEntityId : null) ||
      null;
    const defaultMemberships: OrganizationMembership[] =
      u.organizationMemberships && u.organizationMemberships.length > 0
        ? u.organizationMemberships
        : fallbackOrgId
        ? [
            {
              membershipId: `mem-${u.id}-${fallbackOrgId}`,
              userId: u.id,
              organizationId: fallbackOrgId,
              organizationName:
                organizations.find((o) => o.id === fallbackOrgId)?.officialName ||
                'Organisme Partenaire',
              memberRole: 'OWNER',
              status: 'ACTIVE',
              roleTitle: 'Représentant principal',
              isPrimaryRepresentative: true,
              joinedAt: '2026-09-01T08:00:00Z',
            },
          ]
        : [];
    const activeOrganizationId =
      u.activeOrganizationId !== undefined
        ? u.activeOrganizationId
        : activeWorkspace === 'ORGANIZATION'
        ? defaultMemberships[0]?.organizationId || fallbackOrgId
        : null;

    const emailVerified = u.emailVerified !== undefined ? u.emailVerified : true;
    const emailVerifiedAt =
      u.emailVerifiedAt !== undefined
        ? u.emailVerifiedAt
        : emailVerified
        ? u.createdAt
        : null;

    const { activeRole: _legacyActiveRole, ...restUser } = u;

    return deriveLegacyUserAccountFields({
      ...restUser,
      grantedRoles,
      availableWorkspaces,
      activeWorkspace,
      studentProfileId,
      organizationMemberships: defaultMemberships,
      activeOrganizationId,
      linkedStudentId: studentProfileId || undefined,
      linkedOrganizationId:
        activeOrganizationId || defaultMemberships[0]?.organizationId || undefined,
      emailVerified,
      emailVerifiedAt,
    });
  });

const getInitialState = (): PersistedState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.users && parsed.scholarships && parsed.students) {
        const sanitizedScholarships = enrichScholarshipsWithPublicationStatus(
          (parsed.scholarships as Scholarship[]).map((s) =>
            s.id === 'sch-6'
              ? {
                  ...s,
                  criteria: {
                    ...s.criteria,
                    eligibleDomains: ['Santé & Sciences Biomédicales' as const],
                  },
                }
              : s
          )
        );
        const parsedUsers = parsed.users as UserAccount[];
        const existingUserIds = new Set(parsedUsers.map((u) => u.id));
        const missingDemoUsers = INITIAL_USER_ACCOUNTS.filter(
          (u) => !existingUserIds.has(u.id)
        );
        return {
          ...parsed,
          users: enrichUsersWithPermissions([
            ...missingDemoUsers,
            ...parsedUsers,
          ]),
          students: enrichStudentsWithCompletion(parsed.students as StudentProfile[]),
          scholarships: sanitizedScholarships,
          isAuthenticated: parsed.isAuthenticated !== undefined ? parsed.isAuthenticated : true,
          adminDrafts: parsed.adminDrafts || [],
          ingestionJobs: parsed.ingestionJobs || INITIAL_MOCK_INGESTION_JOBS,
          organizationCampaigns: parsed.organizationCampaigns || [],
          subscriptionRequests: parsed.subscriptionRequests || [],
          partnerRequests: parsed.partnerRequests || INITIAL_PARTNER_ORGANIZATION_REQUESTS,
        };
      }
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return {
    currentUserId: 'usr-stu-1',
    isAuthenticated: true,
    users: enrichUsersWithPermissions(INITIAL_USER_ACCOUNTS),
    students: enrichStudentsWithCompletion(INITIAL_STUDENT_PROFILES),
    organizations: INITIAL_ORGANIZATIONS,
    scholarships: enrichScholarshipsWithPublicationStatus(INITIAL_SCHOLARSHIPS),
    invitations: INITIAL_INVITATIONS,
    applications: INITIAL_APPLICATIONS,
    sources: INITIAL_OFFICIAL_SOURCES,
    duplicates: INITIAL_DUPLICATE_CANDIDATES,
    notifications: INITIAL_NOTIFICATIONS,
    subscriptions: INITIAL_SUBSCRIPTIONS,
    auditLogs: INITIAL_AUDIT_LOGS,
    adminDrafts: [],
    ingestionJobs: INITIAL_MOCK_INGESTION_JOBS,
    organizationCampaigns: [],
    subscriptionRequests: [],
    partnerRequests: INITIAL_PARTNER_ORGANIZATION_REQUESTS,
  };
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

const EMPTY_REAL_UNAUTHENTICATED_USER: UserAccount = {
  id: '',
  email: '',
  fullName: '',
  role: 'USER',
  activeWorkspace: 'USER',
  grantedRoles: [],
  availableWorkspaces: [],
  studentProfileId: null,
  organizationMemberships: [],
  activeOrganizationId: null,
  emailVerified: false,
  emailVerifiedAt: null,
  active: false,
  createdAt: '',
  lastLoginAt: '',
  linkedEntityId: '',
};

const EMPTY_REAL_STUDENT_PROFILE: StudentProfile = {
  id: '',
  userId: '',
  firstName: '',
  lastName: '',
  email: '',
  isMinor: false,
  nationality: '',
  residenceCountry: '',
  city: '',
  highestDiplomaObtained: '',
  highestDiplomaName: '',
  currentStudyLevel: '',
  targetStudyLevel: '',
  studyDomain: '',
  currentInstitution: '',
  academicYear: '',
  averageGrade: null,
  gradingScale: 'SUR_20',
  normalizedGradeOut20: null,
  languages: [],
  preferredDestinationCountries: [],
  preferredFundingTypes: [],
  institutionalVisibilityEnabled: false,
  allowAcademicScoreSharing: false,
  savedScholarshipIds: [],
  updatedAt: '',
  academicRecords: [],
};

function buildRealOrganizationProfileFromAccount(
  account: UserAccount | null
): OrganizationProfile {
  const activeMembership =
    account?.activeOrganizationId
      ? account.organizationMemberships?.find(
          (m) => m.organizationId === account.activeOrganizationId
        )
      : account?.organizationMemberships?.find((m) => m.status === 'ACTIVE');

  if (!activeMembership) {
    return {
      id: '',
      userId: account?.id || '',
      officialName: '',
      type: 'Fondation',
      country: '',
      address: '',
      website: '',
      contactEmail: '',
      contactPersonName: '',
      contactPersonRole: '',
      description: '',
      registrationNumber: '',
      isVerified: false,
      verificationStatus: 'PENDING',
      activePlan: 'ORG_DISCOVERY',
      evaluators: [],
    };
  }

  return {
    id: activeMembership.organizationId,
    userId: account?.id || '',
    officialName: activeMembership.organizationName,
    type: 'Fondation',
    country: '',
    address: '',
    website: '',
    contactEmail: account?.email || '',
    contactPersonName: account?.fullName || '',
    contactPersonRole: activeMembership.roleTitle || activeMembership.memberRole,
    description: '',
    registrationNumber: '',
    isVerified: activeMembership.status === 'ACTIVE',
    verificationStatus:
      activeMembership.status === 'ACTIVE' ? 'VERIFIED' : 'PENDING',
    activePlan: 'ORG_DISCOVERY',
    evaluators: [],
  };
}

function buildRealStudentProfileFromAccount(account: UserAccount): StudentProfile {
  const parts = account.fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] || account.fullName.trim() || 'Étudiant';
  const lastName = parts.slice(1).join(' ');
  const profile: StudentProfile = {
    id: account.studentProfileId || account.id,
    userId: account.id,
    firstName,
    lastName,
    email: account.email,
    isMinor: false,
    nationality: '',
    residenceCountry: '',
    city: '',
    highestDiplomaObtained: '',
    highestDiplomaName: '',
    currentStudyLevel: '',
    targetStudyLevel: '',
    studyDomain: '',
    currentInstitution: '',
    academicYear: '',
    averageGrade: null,
    gradingScale: 'SUR_20',
    normalizedGradeOut20: null,
    languages: [],
    preferredDestinationCountries: [],
    preferredFundingTypes: [],
    institutionalVisibilityEnabled: false,
    allowAcademicScoreSharing: false,
    savedScholarshipIds: [],
    updatedAt: (account.createdAt || new Date().toISOString()).slice(0, 10),
    academicRecords: [],
  };
  profile.profileCompletion = computeStudentProfileCompletion(profile);
  return profile;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(getInitialState);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [apiConfig, setApiConfigState] = useState<ApiRuntimeConfig>(getApiRuntimeConfig);
  // État d'authentification réel (strictement en mémoire, jamais persisté dans localStorage)
  const [realAccount, setRealAccount] = useState<UserAccount | null>(null);
  const [authSessionNotice, setAuthSessionNotice] = useState<string | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(() => {
    const cfg = getApiRuntimeConfig();
    return Boolean(
      cfg.mode === 'real' &&
        BACKEND_CAPABILITIES.sessionRefresh &&
        readXsrfTokenFromCookie()
    );
  });
  const sessionCoordinatorRef = useRef<SessionCoordinator | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore write errors
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4200);
  };

  useEffect(() => {
    if (apiConfig.mode !== 'real') {
      setIsRestoringSession(false);
      return;
    }

    let cancelled = false;
    const coordinator = createSessionCoordinator({
      onSessionRestored: (user) => {
        if (cancelled) return;
        setRealAccount(user);
        setAuthSessionNotice(null);
      },
      onSessionCleared: (reason) => {
        if (cancelled) return;
        setRealAccount(null);
        const notice =
          reason === 'USER_LOGOUT'
            ? 'Votre session a été fermée sur un autre onglet.'
            : 'Votre session a expiré ou a été révoquée côté serveur. Veuillez vous reconnecter.';
        setAuthSessionNotice(notice);
        showToast(notice);
      },
      onWorkspaceSwitched: (user) => {
        if (cancelled) return;
        setRealAccount(user);
      },
    });
    sessionCoordinatorRef.current = coordinator;

    const uninstallInterceptor = coordinator.installHttpInterceptor();
    const unregisterUnauthorized = registerUnauthorizedHandler(() => {
      if (cancelled) return;
      clearAccessToken();
      setRealAccount(null);
      const notice =
        'Votre session a expiré ou a été révoquée côté serveur. Veuillez vous reconnecter.';
      setAuthSessionNotice(notice);
      showToast(notice);
    });

    if (BACKEND_CAPABILITIES.sessionRefresh && readXsrfTokenFromCookie()) {
      setIsRestoringSession(true);
      coordinator
        .bootstrapSession()
        .then((res) => {
          if (cancelled) return;
          if (res.status === 'AUTHENTICATED' && res.user) {
            setRealAccount(res.user);
            setAuthSessionNotice(null);
          } else {
            setRealAccount(null);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setRealAccount(null);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsRestoringSession(false);
          }
        });
    } else {
      setIsRestoringSession(false);
    }

    return () => {
      cancelled = true;
      uninstallInterceptor();
      unregisterUnauthorized();
      coordinator.dispose();
      sessionCoordinatorRef.current = null;
    };
  }, [apiConfig.mode]);

  const clearAuthSessionNotice = () => {
    setAuthSessionNotice(null);
  };

  const setApiMode = (mode: ApiIntegrationMode, baseUrl?: string) => {
    clearAccessToken();
    setRealAccount(null);
    setAuthSessionNotice(null);
    setIsRestoringSession(false);
    const updated = saveApiRuntimeConfig({
      mode,
      baseUrl: baseUrl ?? apiConfig.baseUrl,
    });
    setApiConfigState(updated);
    showToast(
      mode === 'mock'
        ? 'Mode Démonstration (Mock) actif : données locales utilisées.'
        : `Mode API Réel activé (${updated.baseUrl}). Connectez-vous avec un compte backend.`
    );
  };

  const fallbackToMockMode = () => {
    clearAccessToken();
    setRealAccount(null);
    setAuthSessionNotice(null);
    setIsRestoringSession(false);
    const updated = resetToMockMode();
    setApiConfigState(updated);
    showToast('Retour au mode Démonstration (Mock) effectué.');
  };

  const isAuthenticated =
    apiConfig.mode === 'real' ? Boolean(realAccount) : state.isAuthenticated ?? true;

  const currentUser = useMemo(() => {
    if (apiConfig.mode === 'real') {
      return realAccount || EMPTY_REAL_UNAUTHENTICATED_USER;
    }
    return state.users.find((u) => u.id === state.currentUserId) || state.users[0];
  }, [apiConfig.mode, realAccount, state.users, state.currentUserId]);

  const currentStudent = useMemo(() => {
    if (apiConfig.mode === 'real') {
      return realAccount?.studentProfileId
        ? buildRealStudentProfileFromAccount(realAccount)
        : EMPTY_REAL_STUDENT_PROFILE;
    }
    return (
      state.students.find(
        (s) =>
          s.id === currentUser.studentProfileId ||
          s.id === currentUser.linkedStudentId ||
          s.id === currentUser.linkedEntityId ||
          s.userId === currentUser.id
      ) || state.students[0]
    );
  }, [apiConfig.mode, realAccount, state.students, currentUser]);

  const currentOrganization = useMemo(() => {
    if (apiConfig.mode === 'real') {
      return buildRealOrganizationProfileFromAccount(realAccount);
    }
    return (
      state.organizations.find(
        (o) =>
          o.id === currentUser.activeOrganizationId ||
          o.id === currentUser.linkedOrganizationId ||
          o.id === currentUser.linkedEntityId ||
          o.userId === currentUser.id
      ) || state.organizations[0]
    );
  }, [apiConfig.mode, realAccount, state.organizations, currentUser]);

  const guardRealModeUnconnectedMutation = (
    featureLabel: string,
    lotLabel = 'les lots suivants (Lots 2–4)'
  ): boolean => {
    if (apiConfig.mode !== 'real') return false;
    showToast(
      `Fonctionnalité non connectée au backend dans le LOT 1 : « ${featureLabel} » sera activée dans ${lotLabel}. Aucune donnée n’a été enregistrée.`
    );
    return true;
  };

  const appendAuditLog = (
    prev: PersistedState,
    actionType: AuditActionType,
    targetLabel: string,
    details: string,
    extra?: {
      targetType?: AuditTargetType;
      targetId?: string;
      previousState?: string | null;
      newState?: string | null;
      reason?: string | null;
      actorRoleOverride?: AuditLogEntry['actorRole'];
    }
  ): AuditLogEntry[] => {
    const actor = prev.users.find((u) => u.id === prev.currentUserId) || prev.users[0];
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      timestamp: '2026-11-24 ' + new Date().toTimeString().slice(0, 5),
      actorUserId: extra?.actorRoleOverride === 'SYSTEM' ? null : actor.id,
      actorName:
        extra?.actorRoleOverride === 'SYSTEM'
          ? 'Automate Sécurité Spring Boot (SYSTEM)'
          : actor.fullName,
      actorRole: extra?.actorRoleOverride || actor.activeWorkspace || actor.role,
      actorRolesSnapshot:
        extra?.actorRoleOverride === 'SYSTEM'
          ? []
          : actor.grantedRoles || [actor.role],
      actionType,
      targetType: extra?.targetType || 'SYSTEM',
      targetId: extra?.targetId || targetLabel,
      targetLabel,
      previousState: extra?.previousState ?? null,
      newState: extra?.newState ?? null,
      reason: extra?.reason ?? null,
      details,
      correlationId: `corr-${actionType.toLowerCase().slice(0, 8)}-${Date.now().toString().slice(-6)}`,
    };
    return [entry, ...prev.auditLogs];
  };

  const switchDemoUser = (userId: string) => {
    if (apiConfig.mode === 'real') return;
    const target = state.users.find((u) => u.id === userId);
    if (!target) return;
    setState((prev) => ({ ...prev, currentUserId: userId, isAuthenticated: true }));
    showToast(`Session de démonstration active : ${target.fullName}`);
  };

  const switchDemoRole = (role: UserRole) => {
    if (apiConfig.mode === 'real') return;
    const target = state.users.find((u) => u.role === role);
    if (target) {
      switchDemoUser(target.id);
    }
  };

  const logoutUser = async (): Promise<void> => {
    if (apiConfig.mode === 'real') {
      try {
        if (sessionCoordinatorRef.current) {
          await sessionCoordinatorRef.current.logoutSession();
        } else {
          await authApiService.logoutUser();
          clearAccessToken();
        }
      } catch {
        clearAccessToken();
      }
      setRealAccount(null);
      setAuthSessionNotice('Vous avez été déconnecté en toute sécurité.');
      showToast('Déconnexion effectuée avec succès.');
      return;
    }
    setState((prev) => ({ ...prev, isAuthenticated: false }));
    showToast('Vous êtes déconnecté. Navigation en mode visiteur.');
  };

  const refreshCurrentUserFromApi: AppContextValue['refreshCurrentUserFromApi'] = async () => {
    if (apiConfig.mode !== 'real') {
      return { success: true, user: currentUser };
    }
    try {
      const meDto = await authApiService.getCurrentUser();
      if (!meDto) {
        return { success: false, error: 'Impossible de charger votre compte.' };
      }
      const adapted = adaptApiUserAccountToUi(meDto);
      setRealAccount(adapted);
      return { success: true, user: adapted };
    } catch (err) {
      const formatted = formatApiErrorForUser(err);
      return { success: false, error: formatted.message };
    }
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    const updatedCfg = resetToMockMode();
    setApiConfigState(updatedCfg);
    setState({
      currentUserId: 'usr-stu-1',
      isAuthenticated: true,
      users: enrichUsersWithPermissions(INITIAL_USER_ACCOUNTS),
      students: enrichStudentsWithCompletion(INITIAL_STUDENT_PROFILES),
      organizations: INITIAL_ORGANIZATIONS,
      scholarships: enrichScholarshipsWithPublicationStatus(INITIAL_SCHOLARSHIPS),
      invitations: INITIAL_INVITATIONS,
      applications: INITIAL_APPLICATIONS,
      sources: INITIAL_OFFICIAL_SOURCES,
      duplicates: INITIAL_DUPLICATE_CANDIDATES,
      notifications: INITIAL_NOTIFICATIONS,
      subscriptions: INITIAL_SUBSCRIPTIONS,
      auditLogs: INITIAL_AUDIT_LOGS,
      adminDrafts: [],
      ingestionJobs: INITIAL_MOCK_INGESTION_JOBS,
      organizationCampaigns: [],
      subscriptionRequests: [],
      partnerRequests: INITIAL_PARTNER_ORGANIZATION_REQUESTS,
    });
    showToast('Données de démonstration réinitialisées à leur état initial.');
  };

  /**
   * Connexion professionnelle (POST /auth/login) :
   * - Aucune sélection de rôle avant connexion.
   * - Le rôle et les permissions (`grantedRoles`) sont résolus depuis le compte retourné.
   */
  const authenticateUser: AppContextValue['authenticateUser'] = async (
    email,
    password,
    _rememberMe
  ) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      return {
        success: false,
        error: 'Veuillez renseigner votre adresse email et votre mot de passe.',
      };
    }

    // MODE API RÉEL (FE-010B : POST /api/v1/auth/login + GET /api/v1/auth/me)
    // Aucune bascule silencieuse vers les mocks en cas d'erreur.
    if (apiConfig.mode === 'real') {
      try {
        const authRes = await authApiService.loginUser({
          email: normalizedEmail,
          password,
        });
        if (!authRes?.accessToken) {
          clearAccessToken();
          return {
            success: false,
            error: 'Réponse d’authentification incomplète reçue du serveur.',
          };
        }
        setAccessToken(authRes.accessToken, authRes.expiresIn);
        const meDto = await authApiService.getCurrentUser();
        const authoritativeUser = adaptApiUserAccountToUi(meDto || authRes.user);
        setRealAccount(authoritativeUser);
        setAuthSessionNotice(null);
        showToast(`Bienvenue, ${authoritativeUser.fullName}.`);
        return {
          success: true,
          user: authoritativeUser,
        };
      } catch (err) {
        clearAccessToken();
        setRealAccount(null);
        const formatted = formatApiErrorForUser(err);
        return {
          success: false,
          error: formatted.message,
          fieldErrors: formatted.fieldErrors,
          retryAfterSeconds: formatted.retryAfterSeconds,
          status: formatted.status,
        };
      }
    }

    const matchedUser = state.users.find(
      (u) => u.email.trim().toLowerCase() === normalizedEmail
    );

    if (!matchedUser || password.length < 4) {
      return {
        success: false,
        error:
          'Identifiants incorrects. Vérifiez votre adresse email et votre mot de passe.',
      };
    }

    if (!matchedUser.active) {
      return {
        success: false,
        error:
          'Ce compte est actuellement suspendu par un administrateur. Contactez le support SCHOLARFIND.',
      };
    }

    const updatedUser: UserAccount = deriveLegacyUserAccountFields({
      ...matchedUser,
      lastLoginAt: new Date().toISOString(),
      grantedRoles:
        matchedUser.grantedRoles && matchedUser.grantedRoles.length > 0
          ? matchedUser.grantedRoles
          : [matchedUser.role],
      availableWorkspaces:
        matchedUser.availableWorkspaces && matchedUser.availableWorkspaces.length > 0
          ? matchedUser.availableWorkspaces
          : matchedUser.grantedRoles && matchedUser.grantedRoles.length > 0
          ? matchedUser.grantedRoles
          : [matchedUser.role],
      activeWorkspace: matchedUser.activeWorkspace || matchedUser.role,
    });

    setState((prev) => ({
      ...prev,
      currentUserId: updatedUser.id,
      isAuthenticated: true,
      users: prev.users.map((u) => (u.id === updatedUser.id ? updatedUser : u)),
    }));

    showToast(`Bienvenue, ${updatedUser.fullName}.`);
    return {
      success: true,
      user: updatedUser,
    };
  };

  /**
   * Inscription publique unique (POST /auth/register/student - OpenAPI v1.2.0) :
   * - Attribue TOUJOURS le rôle STUDENT (via enforcePublicRegistrationRole()).
   * - Exige termsAccepted=true et privacyNoticeAcknowledged=true.
   * - N'injecte jamais de pays, langues ou données académiques fictifs lorsque non renseignés.
   */
  const registerPublicStudentAccount: AppContextValue['registerPublicStudentAccount'] = async (
    payload
  ) => {
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!payload.firstName.trim() || !payload.lastName.trim() || !cleanEmail) {
      return {
        success: false,
        requiresEmailVerification: false,
        error: 'Veuillez remplir votre nom, prénom et adresse email.',
      };
    }

    if (payload.termsAccepted !== true || payload.privacyNoticeAcknowledged !== true) {
      return {
        success: false,
        requiresEmailVerification: false,
        error:
          'Vous devez accepter les conditions d’utilisation et reconnaître la notice de confidentialité.',
      };
    }

    // MODE API RÉEL (FE-010B : POST /api/v1/auth/register/student + GET /api/v1/auth/me)
    // Aucune bascule silencieuse vers les mocks ni fausse confirmation d'envoi d'email.
    if (apiConfig.mode === 'real') {
      try {
        const authRes = await authApiService.registerPublicStudent({
          firstName: payload.firstName,
          lastName: payload.lastName,
          email: cleanEmail,
          password: payload.password,
          termsAccepted: true,
          privacyNoticeAcknowledged: true,
          nationality: payload.nationality,
          residenceCountry: payload.residenceCountry,
        });
        if (!authRes?.accessToken) {
          clearAccessToken();
          return {
            success: false,
            requiresEmailVerification: false,
            error: 'Réponse d’inscription incomplète reçue du serveur.',
          };
        }
        setAccessToken(authRes.accessToken, authRes.expiresIn);
        const meDto = await authApiService.getCurrentUser();
        const authoritativeUser = adaptApiUserAccountToUi(meDto || authRes.user);
        setRealAccount(authoritativeUser);
        setAuthSessionNotice(null);
        showToast(`Compte étudiant créé avec succès. Bienvenue, ${authoritativeUser.fullName}.`);
        return {
          success: true,
          user: authoritativeUser,
          requiresEmailVerification: !authoritativeUser.emailVerified,
        };
      } catch (err) {
        clearAccessToken();
        setRealAccount(null);
        const formatted = formatApiErrorForUser(err);
        return {
          success: false,
          requiresEmailVerification: false,
          error: formatted.message,
          fieldErrors: formatted.fieldErrors,
          retryAfterSeconds: formatted.retryAfterSeconds,
          status: formatted.status,
        };
      }
    }

    const emailAlreadyExists = state.users.some(
      (u) => u.email.trim().toLowerCase() === cleanEmail
    );
    if (emailAlreadyExists) {
      return {
        success: false,
        requiresEmailVerification: false,
        error:
          'Un compte existe déjà avec cette adresse email. Connectez-vous ou réinitialisez votre mot de passe.',
      };
    }

    const assignedRole = enforcePublicRegistrationRole(); // Toujours 'STUDENT'
    const nowIso = new Date().toISOString();
    const newStuId = `stu-${Date.now()}`;
    const newUserId = `usr-stu-${Date.now()}`;

    const newStudent: StudentProfile = {
      id: newStuId,
      userId: newUserId,
      firstName: payload.firstName.trim(),
      lastName: payload.lastName.trim(),
      email: payload.email.trim(),
      isMinor: false,
      nationality: payload.nationality?.trim() || '',
      residenceCountry: payload.residenceCountry?.trim() || '',
      city: '',
      highestDiplomaObtained: '',
      highestDiplomaName: '',
      currentStudyLevel: '',
      targetStudyLevel: '',
      studyDomain: '',
      currentInstitution: '',
      academicYear: '',
      averageGrade: null,
      gradingScale: 'SUR_20',
      normalizedGradeOut20: null,
      languages: [],
      preferredDestinationCountries: [],
      preferredFundingTypes: [],
      institutionalVisibilityEnabled: false,
      allowAcademicScoreSharing: false,
      savedScholarshipIds: [],
      updatedAt: nowIso.slice(0, 10),
      academicRecords: [],
    };
    newStudent.profileCompletion = computeStudentProfileCompletion(newStudent);

    const newUser: UserAccount = {
      id: newUserId,
      email: payload.email.trim(),
      fullName: `${payload.firstName.trim()} ${payload.lastName.trim()}`,
      role: assignedRole,
      activeWorkspace: assignedRole,
      grantedRoles: [assignedRole],
      availableWorkspaces: [assignedRole],
      studentProfileId: newStuId,
      organizationMemberships: [],
      activeOrganizationId: null,
      active: true,
      createdAt: nowIso,
      lastLoginAt: nowIso,
      linkedEntityId: newStuId,
      linkedStudentId: newStuId,
      emailVerified: false,
      emailVerifiedAt: null,
    };

    setState((prev) => ({
      ...prev,
      currentUserId: newUserId,
      isAuthenticated: true,
      users: [newUser, ...prev.users],
      students: [newStudent, ...prev.students],
    }));

    return {
      success: true,
      user: newUser,
      requiresEmailVerification: true,
    };
  };

  /**
   * Inscription compte générique représentant d'organisme (POST /auth/register - OpenAPI v1.2.15 / SF-016) :
   * - Attribue EXCLUSIVEMENT le rôle USER (`studentProfileId: null`).
   * - N'attribue JAMAIS le rôle ORGANIZATION directement.
   * - N'exige ni ne crée aucune donnée académique.
   */
  const registerGenericUserAccount: AppContextValue['registerGenericUserAccount'] = async (
    payload
  ) => {
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!payload.firstName.trim() || !payload.lastName.trim() || !cleanEmail) {
      return {
        success: false,
        requiresEmailVerification: false,
        error: 'Veuillez remplir votre nom, prénom et adresse email.',
      };
    }

    if (payload.termsAccepted !== true || payload.privacyNoticeAcknowledged !== true) {
      return {
        success: false,
        requiresEmailVerification: false,
        error:
          'Vous devez accepter les conditions d’utilisation et reconnaître la notice de confidentialité.',
      };
    }

    if (apiConfig.mode === 'real') {
      try {
        const authRes = await authApiService.registerGenericAccount({
          firstName: payload.firstName,
          lastName: payload.lastName,
          email: cleanEmail,
          password: payload.password,
          termsAccepted: true,
          privacyNoticeAcknowledged: true,
        });
        if (!authRes?.accessToken) {
          clearAccessToken();
          return {
            success: false,
            requiresEmailVerification: false,
            error: 'Réponse d’inscription incomplète reçue du serveur.',
          };
        }
        setAccessToken(authRes.accessToken, authRes.expiresIn);
        const meDto = await authApiService.getCurrentUser();
        const authoritativeUser = adaptApiUserAccountToUi(meDto || authRes.user);
        setRealAccount(authoritativeUser);
        setAuthSessionNotice(null);
        showToast(
          `Compte personnel créé avec succès (USER). Bienvenue, ${authoritativeUser.fullName}.`
        );
        return {
          success: true,
          user: authoritativeUser,
          requiresEmailVerification: !authoritativeUser.emailVerified,
        };
      } catch (err) {
        clearAccessToken();
        setRealAccount(null);
        const formatted = formatApiErrorForUser(err);
        return {
          success: false,
          requiresEmailVerification: false,
          error: formatted.message,
          fieldErrors: formatted.fieldErrors,
          retryAfterSeconds: formatted.retryAfterSeconds,
          status: formatted.status,
        };
      }
    }

    const emailAlreadyExists = state.users.some(
      (u) => u.email.trim().toLowerCase() === cleanEmail
    );
    if (emailAlreadyExists) {
      return {
        success: false,
        requiresEmailVerification: false,
        error:
          'Un compte existe déjà avec cette adresse email. Connectez-vous ou réinitialisez votre mot de passe.',
      };
    }

    const assignedRole = enforceGenericAccountRegistrationRole(); // Toujours 'USER'
    const nowIso = new Date().toISOString();
    const newUserId = `usr-user-${Date.now()}`;

    const newUser: UserAccount = {
      id: newUserId,
      email: cleanEmail,
      fullName: `${payload.firstName.trim()} ${payload.lastName.trim()}`,
      role: assignedRole,
      activeWorkspace: assignedRole,
      grantedRoles: [assignedRole],
      availableWorkspaces: [assignedRole],
      studentProfileId: null,
      organizationMemberships: [],
      activeOrganizationId: null,
      active: true,
      createdAt: nowIso,
      lastLoginAt: nowIso,
      linkedEntityId: '',
      emailVerified: false,
      emailVerifiedAt: null,
    };

    setState((prev) => ({
      ...prev,
      currentUserId: newUserId,
      isAuthenticated: true,
      users: [newUser, ...prev.users],
    }));

    return {
      success: true,
      user: newUser,
      requiresEmailVerification: true,
    };
  };

  /**
   * Activation volontaire du profil étudiant (POST /api/v1/students/me/profile/activate — SF-016) :
   * - Exige emailVerified === true.
   * - Exige activeWorkspace ∈ { USER, STUDENT }.
   * - Conserve tous les rôles existants et N'effectue JAMAIS de bascule automatique d'espace.
   */
  const activateVoluntaryStudentProfile: AppContextValue['activateVoluntaryStudentProfile'] = async () => {
    if (!currentUser.emailVerified) {
      return {
        success: false,
        error:
          'Veuillez d’abord vérifier votre adresse email avant d’activer votre profil étudiant.',
      };
    }

    const currentWorkspace = currentUser.activeWorkspace || currentUser.role;
    if (currentWorkspace !== 'USER' && currentWorkspace !== 'STUDENT') {
      return {
        success: false,
        error:
          'L’activation du profil étudiant doit être effectuée depuis votre espace Mon compte (USER).',
      };
    }

    if (apiConfig.mode === 'real') {
      try {
        const res = await studentApiService.activateStudentProfile();
        if (!res?.user) {
          return {
            success: false,
            error: 'Réponse incomplète reçue lors de l’activation du profil étudiant.',
          };
        }
        const updatedUser = adaptApiUserAccountToUi(res.user);
        setRealAccount(updatedUser);
        showToast(
          res.newlyActivated
            ? 'Votre profil étudiant a été activé. Vous pouvez maintenant accéder à votre espace étudiant.'
            : 'Votre profil étudiant était déjà actif.'
        );
        return {
          success: true,
          newlyActivated: res.newlyActivated,
          studentProfileId: res.studentProfileId,
          user: updatedUser,
        };
      } catch (err) {
        const formatted = formatApiErrorForUser(err);
        return {
          success: false,
          error: formatted.message,
          status: formatted.status,
        };
      }
    }

    if (
      currentUser.studentProfileId &&
      currentUser.grantedRoles?.includes('STUDENT')
    ) {
      return {
        success: true,
        newlyActivated: false,
        studentProfileId: currentUser.studentProfileId,
        user: currentUser,
      };
    }

    const nowIso = new Date().toISOString();
    const newStuId = currentUser.studentProfileId || `stu-${Date.now()}`;
    const nameParts = currentUser.fullName.trim().split(/\s+/).filter(Boolean);
    const emptyStudent: StudentProfile = {
      id: newStuId,
      userId: currentUser.id,
      firstName: nameParts[0] || currentUser.fullName,
      lastName: nameParts.slice(1).join(' '),
      email: currentUser.email,
      isMinor: false,
      nationality: '',
      residenceCountry: '',
      city: '',
      highestDiplomaObtained: '',
      highestDiplomaName: '',
      currentStudyLevel: '',
      targetStudyLevel: '',
      studyDomain: '',
      currentInstitution: '',
      academicYear: '',
      averageGrade: null,
      gradingScale: 'SUR_20',
      normalizedGradeOut20: null,
      languages: [],
      preferredDestinationCountries: [],
      preferredFundingTypes: [],
      institutionalVisibilityEnabled: false,
      allowAcademicScoreSharing: false,
      savedScholarshipIds: [],
      updatedAt: nowIso.slice(0, 10),
      academicRecords: [],
    };
    emptyStudent.profileCompletion = computeStudentProfileCompletion(emptyStudent);

    const updatedRoles: UserRole[] = Array.from(
      new Set([...(currentUser.grantedRoles || [currentUser.role]), 'USER', 'STUDENT'])
    );
    const updatedWorkspaces: UserRole[] = Array.from(
      new Set([
        ...(currentUser.availableWorkspaces || currentUser.grantedRoles || [currentUser.role]),
        'USER',
        'STUDENT',
      ])
    );

    const updatedUser: UserAccount = deriveLegacyUserAccountFields({
      ...currentUser,
      grantedRoles: updatedRoles,
      availableWorkspaces: updatedWorkspaces,
      activeWorkspace: currentUser.activeWorkspace || currentUser.role, // Zéro bascule automatique
      studentProfileId: newStuId,
      linkedStudentId: newStuId,
    });

    setState((prev) => {
      const students = prev.students.some((s) => s.id === newStuId)
        ? prev.students
        : [emptyStudent, ...prev.students];
      const users = prev.users.map((u) => (u.id === currentUser.id ? updatedUser : u));
      const auditLogs = appendAuditLog(
        prev,
        'ACCOUNT_STATUS',
        `Compte ${currentUser.fullName} (${currentUser.email})`,
        'Activation volontaire du profil étudiant depuis l’espace Mon compte (USER). Aucun changement automatique d’espace actif.',
        {
          targetType: 'USER',
          targetId: newStuId,
          previousState: 'NO_STUDENT_PROFILE',
          newState: 'STUDENT_PROFILE_ACTIVE',
          reason: 'Activation volontaire opt-in par l’utilisateur.',
        }
      );
      return { ...prev, users, students, auditLogs };
    });

    showToast(
      'Votre profil étudiant a été activé (mode démonstration). Vous restez dans Mon compte tant que vous ne basculez pas.'
    );
    return {
      success: true,
      newlyActivated: true,
      studentProfileId: newStuId,
      user: updatedUser,
    };
  };

  const verifyCurrentStudentEmail = () => {
    if (apiConfig.mode === 'real') {
      showToast(
        'Utilisez le lien reçu par email ou le bouton « Renvoyer le lien » pour vérifier votre adresse.'
      );
      return;
    }
    const verifiedAt = new Date().toISOString();
    setState((prev) => {
      const target = prev.users.find((u) => u.id === prev.currentUserId);
      const users = prev.users.map((u) =>
        u.id === prev.currentUserId
          ? { ...u, emailVerified: true, emailVerifiedAt: verifiedAt }
          : u
      );
      const auditLogs = appendAuditLog(
        prev,
        'EMAIL_VERIFIED',
        `Compte ${target?.fullName || prev.currentUserId} (${target?.email || ''})`,
        'Confirmation de l’adresse email de l’utilisateur et déblocage des soumissions officielles (partenariat, candidatures).',
        {
          targetType: 'USER',
          targetId: prev.currentUserId,
          previousState: 'EMAIL_UNVERIFIED',
          newState: 'EMAIL_VERIFIED',
          reason: 'Vérification du jeton email confirmée.',
        }
      );
      return {
        ...prev,
        users,
        auditLogs,
      };
    });
    showToast('Adresse email vérifiée avec succès. Toutes les fonctionnalités de soumission sont débloquées.');
  };

  /**
   * Nettoyage complet de la session en mémoire après réinitialisation réussie du mot de passe (FE-010C).
   * Ne reconnecte jamais automatiquement l'utilisateur.
   */
  const clearAuthAfterPasswordReset = () => {
    clearAccessToken();
    setRealAccount(null);
    setAuthSessionNotice(
      'Votre mot de passe a été modifié et vos anciennes sessions ont été révoquées. Connectez-vous avec votre nouveau mot de passe.'
    );
    if (apiConfig.mode === 'mock') {
      setState((prev) => ({ ...prev, isAuthenticated: false }));
    }
  };

  /**
   * Basculement d'espace de travail (POST /auth/workspace/switch - OpenAPI v1.2.0) :
   * - Vérifie strictement `grantedRoles`, `availableWorkspaces` et `organizationMemberships` via `validateWorkspaceSwitch`.
   * - Permet de sélectionner un organisme précis (`organizationId`) si l'utilisateur représente plusieurs organismes.
   * - N'accorde jamais de nouveaux droits.
   */
  const switchAuthorizedWorkspace = async (
    targetRole: UserRole,
    organizationId?: string
  ): Promise<boolean> => {
    if (apiConfig.mode === 'real') {
      if (!realAccount) {
        showToast('Veuillez vous connecter pour changer d’espace.');
        return false;
      }
      try {
        let updated: UserAccount;
        if (sessionCoordinatorRef.current) {
          updated = await sessionCoordinatorRef.current.switchWorkspace(
            realAccount,
            targetRole,
            targetRole === 'ORGANIZATION' ? (organizationId ?? null) : null
          );
        } else {
          const switchRes = await authApiService.switchActiveWorkspace(
            targetRole,
            targetRole === 'ORGANIZATION' ? (organizationId ?? null) : null
          );
          if (!switchRes?.user) {
            showToast('Impossible de confirmer le changement d’espace auprès du serveur.');
            return false;
          }
          updated = adaptApiUserAccountToUi(switchRes.user);
        }
        setRealAccount(updated);
        showToast(
          `Espace actif : ${getWorkspaceDisplayLabel(updated.activeWorkspace)}.`
        );
        return true;
      } catch (err) {
        const formatted = formatApiErrorForUser(err);
        showToast(formatted.message);
        return false;
      }
    }
    const validation = validateWorkspaceSwitch({
      grantedRoles: currentUser.grantedRoles || [currentUser.role],
      availableWorkspaces: currentUser.availableWorkspaces,
      organizationMemberships: currentUser.organizationMemberships || [],
      targetRole,
      organizationId: targetRole === 'ORGANIZATION' ? organizationId : null,
    });

    if (!validation.allowed) {
      showToast(
        validation.reason ||
          'Accès refusé : votre compte ne dispose pas des permissions requises pour cet espace.'
      );
      return false;
    }

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== prev.currentUserId) return u;
        const resolvedOrgId =
          targetRole === 'ORGANIZATION'
            ? validation.resolvedOrganizationId || u.activeOrganizationId || u.linkedOrganizationId || null
            : null;
        return deriveLegacyUserAccountFields({
          ...u,
          activeWorkspace: targetRole,
          activeOrganizationId: resolvedOrgId,
          linkedOrganizationId: resolvedOrgId || u.linkedOrganizationId,
        });
      }),
    }));

    const orgLabel = validation.resolvedMembership?.organizationName;
    showToast(
      targetRole === 'ORGANIZATION'
        ? `Espace Organisme actif${orgLabel ? ` : ${orgLabel}` : ''}.`
        : `Basculement vers ${getWorkspaceDisplayLabel(targetRole)} effectué.`
    );
    return true;
  };

  /**
   * Permet d'initialiser un nouveau brouillon de demande partenaire :
   * - soit après un refus (REJECTED) pour soumettre un dossier corrigé ;
   * - soit après une approbation (APPROVED) lorsque l'utilisateur souhaite représenter un AUTRE organisme.
   */
  const startNewPartnerOrganizationRequest: AppContextValue['startNewPartnerOrganizationRequest'] = () => {
    if (guardRealModeUnconnectedMutation('Demande de partenariat', 'le LOT 2 / SF-080')) {
      return {
        id: '',
        applicantUserId: currentUser.id,
        applicantStudentId: currentStudent.id,
        applicantFullName: currentUser.fullName,
        applicantEmail: currentUser.email,
        status: 'DRAFT',
        officialName: '',
        organizationType: 'Fondation',
        country: '',
        city: '',
        address: '',
        website: '',
        description: '',
        professionalEmail: '',
        professionalPhone: '',
        representativeName: currentUser.fullName,
        representativeRole: '',
        requestMotivation: '',
        legalRegistrationNumber: '',
        documents: [],
        createdAt: '',
        updatedAt: '',
        decisionHistory: [],
      };
    }
    const nowIso = '2026-11-24T10:00:00Z';
    const newDraft: PartnerOrganizationRequest = {
      id: `preq-${Date.now()}`,
      applicantUserId: currentUser.id,
      applicantStudentId: currentStudent.id,
      applicantFullName: currentUser.fullName,
      applicantEmail: currentUser.email,
      status: 'DRAFT',
      officialName: '',
      organizationType: 'Fondation',
      country: 'Cameroun',
      city: '',
      address: '',
      website: '',
      description: '',
      professionalEmail: '',
      professionalPhone: '',
      representativeName: currentUser.fullName,
      representativeRole: '',
      requestMotivation: '',
      legalRegistrationNumber: '',
      documents: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      decisionHistory: [],
    };

    setState((prev) => ({
      ...prev,
      partnerRequests: [newDraft, ...(prev.partnerRequests || [])],
    }));

    showToast('Nouveau brouillon de demande partenaire initialisé.');
    return newDraft;
  };

  /**
   * Enregistrement en brouillon d'une demande de création de compte organisme partenaire
   * (POST /partnership-requests & PUT /partnership-requests/me/{requestId} — OpenAPI v1.2.0).
   * Autorisé même avant vérification de l'adresse email.
   */
  const savePartnerOrganizationRequestDraft: AppContextValue['savePartnerOrganizationRequestDraft'] = (
    patch
  ) => {
    if (guardRealModeUnconnectedMutation('Sauvegarde de demande de partenariat', 'le LOT 2 / SF-080')) {
      return {
        id: patch.id || '',
        applicantUserId: currentUser.id,
        applicantStudentId: currentStudent.id,
        applicantFullName: currentUser.fullName,
        applicantEmail: currentUser.email,
        status: 'DRAFT',
        officialName: patch.officialName || '',
        organizationType: patch.organizationType || 'Fondation',
        country: patch.country || '',
        city: patch.city || '',
        address: patch.address || '',
        website: patch.website || '',
        description: patch.description || '',
        professionalEmail: patch.professionalEmail || '',
        professionalPhone: patch.professionalPhone || '',
        representativeName: patch.representativeName || currentUser.fullName,
        representativeRole: patch.representativeRole || '',
        requestMotivation: patch.requestMotivation || '',
        legalRegistrationNumber: patch.legalRegistrationNumber || '',
        documents: patch.documents || [],
        createdAt: '',
        updatedAt: '',
        decisionHistory: [],
      };
    }
    const myRequests = (state.partnerRequests || []).filter(
      (r) => r.applicantUserId === currentUser.id
    );
    const editableExisting = myRequests.find(
      (r) =>
        (patch.id && r.id === patch.id) ||
        r.status === 'DRAFT' ||
        r.status === 'MORE_INFO_REQUIRED'
    );
    const nowIso = '2026-11-24T10:00:00Z';

    const draftRequest: PartnerOrganizationRequest = editableExisting
      ? {
          ...editableExisting,
          ...patch,
          status:
            editableExisting.status === 'MORE_INFO_REQUIRED'
              ? 'MORE_INFO_REQUIRED'
              : 'DRAFT',
          updatedAt: nowIso,
        }
      : {
          id: patch.id || `preq-${Date.now()}`,
          applicantUserId: currentUser.id,
          applicantStudentId: currentStudent.id,
          applicantFullName: currentUser.fullName,
          applicantEmail: currentUser.email,
          status: 'DRAFT',
          officialName: patch.officialName || '',
          organizationType: patch.organizationType || 'Fondation',
          country: patch.country || 'Cameroun',
          city: patch.city || '',
          address: patch.address || '',
          website: patch.website || '',
          description: patch.description || '',
          professionalEmail: patch.professionalEmail || '',
          professionalPhone: patch.professionalPhone || '',
          representativeName: patch.representativeName || currentUser.fullName,
          representativeRole: patch.representativeRole || '',
          requestMotivation: patch.requestMotivation || '',
          legalRegistrationNumber: patch.legalRegistrationNumber || '',
          documents: patch.documents || [],
          createdAt: nowIso,
          updatedAt: nowIso,
          decisionHistory: [],
        };

    setState((prev) => {
      const others = (prev.partnerRequests || []).filter(
        (r) => r.id !== draftRequest.id
      );
      return {
        ...prev,
        partnerRequests: [draftRequest, ...others],
      };
    });

    showToast('Brouillon de votre demande organisme partenaire sauvegardé.');
    return draftRequest;
  };

  /**
   * Soumission officielle d'une demande de création de compte organisme partenaire
   * (POST /partnership-requests/me/{requestId}/submit — OpenAPI v1.2.0) :
   * - EXIGE `currentUser.emailVerified === true` (403 sinon côté backend).
   * - Bloque les soumissions multiples en doublon pour le même organisme.
   * - Autorise une nouvelle demande après REJECTED ou pour représenter un AUTRE organisme.
   * - Enregistre l'événement d'audit `PARTNERSHIP_SUBMITTED`.
   */
  const submitPartnerOrganizationRequest: AppContextValue['submitPartnerOrganizationRequest'] = (
    patch
  ) => {
    if (guardRealModeUnconnectedMutation('Soumission de demande de partenariat', 'le LOT 2 / SF-080')) {
      return {
        success: false,
        error: 'Les demandes de partenariat seront connectées au backend dans SF-080.',
      };
    }
    const myRequests = (state.partnerRequests || []).filter(
      (r) => r.applicantUserId === currentUser.id
    );
    const editableExisting = myRequests.find(
      (r) =>
        (patch.id && r.id === patch.id) ||
        r.status === 'DRAFT' ||
        r.status === 'MORE_INFO_REQUIRED'
    );

    const targetRegNumber = (
      patch.legalRegistrationNumber ??
      editableExisting?.legalRegistrationNumber ??
      ''
    ).trim();

    const check = canSubmitPartnerOrganizationRequest({
      emailVerified: currentUser.emailVerified !== false,
      existingRequests: myRequests.map((r) => ({
        id: r.id,
        status: r.status,
        legalRegistrationNumber: r.legalRegistrationNumber,
        organizationName: r.officialName,
      })),
      currentRequestId: editableExisting?.id,
      targetLegalRegistrationNumber: targetRegNumber,
    });

    if (!check.allowed) {
      const msg =
        check.reason ||
        'Impossible de soumettre la demande de partenariat.';
      showToast(msg);
      return {
        success: false,
        error: msg,
      };
    }

    const nowIso = '2026-11-24T10:15:00Z';
    const prevStatus: PartnerRequestStatus = editableExisting
      ? editableExisting.status
      : 'DRAFT';
    const merged: PartnerOrganizationRequest = {
      id: editableExisting?.id || `preq-${Date.now()}`,
      applicantUserId: currentUser.id,
      applicantStudentId: currentStudent.id,
      applicantFullName: currentUser.fullName,
      applicantEmail: currentUser.email,
      status: 'SUBMITTED',
      officialName: (
        patch.officialName ??
        editableExisting?.officialName ??
        ''
      ).trim(),
      organizationType:
        patch.organizationType ??
        editableExisting?.organizationType ??
        'Fondation',
      country: (
        patch.country ??
        editableExisting?.country ??
        'Cameroun'
      ).trim(),
      city: (patch.city ?? editableExisting?.city ?? '').trim(),
      address: (patch.address ?? editableExisting?.address ?? '').trim(),
      website: (patch.website ?? editableExisting?.website ?? '').trim(),
      description: (
        patch.description ??
        editableExisting?.description ??
        ''
      ).trim(),
      professionalEmail: (
        patch.professionalEmail ??
        editableExisting?.professionalEmail ??
        ''
      ).trim(),
      professionalPhone: (
        patch.professionalPhone ??
        editableExisting?.professionalPhone ??
        ''
      ).trim(),
      representativeName: (
        patch.representativeName ??
        editableExisting?.representativeName ??
        currentUser.fullName
      ).trim(),
      representativeRole: (
        patch.representativeRole ??
        editableExisting?.representativeRole ??
        ''
      ).trim(),
      requestMotivation: (
        patch.requestMotivation ??
        editableExisting?.requestMotivation ??
        ''
      ).trim(),
      legalRegistrationNumber: targetRegNumber,
      documents: patch.documents ?? editableExisting?.documents ?? [],
      createdAt: editableExisting?.createdAt || nowIso,
      updatedAt: nowIso,
      submittedAt: nowIso,
      adminFeedbackNote: editableExisting?.adminFeedbackNote,
      decisionHistory: [
        {
          id: `dec-${Date.now()}`,
          decidedAt: '2026-11-24 10:15',
          actorName: currentUser.fullName,
          actorRole: 'STUDENT',
          previousStatus: prevStatus,
          newStatus: 'SUBMITTED',
          note:
            prevStatus === 'MORE_INFO_REQUIRED'
              ? 'Transmission des informations et justificatifs complémentaires demandés.'
              : 'Soumission initiale de la demande de création d’un compte organisme partenaire.',
        },
        ...(editableExisting?.decisionHistory || []),
      ],
    };

    setState((prev) => {
      const others = (prev.partnerRequests || []).filter(
        (r) => r.id !== merged.id
      );
      const auditLogs = appendAuditLog(
        prev,
        'PARTNERSHIP_SUBMITTED',
        merged.officialName,
        `Soumission officielle d’une demande de partenariat par ${currentUser.fullName} (N° légal : ${merged.legalRegistrationNumber}, ${merged.documents.length} pièce(s) jointe(s)).`,
        {
          targetType: 'PARTNERSHIP_REQUEST',
          targetId: merged.id,
          previousState: prevStatus,
          newState: 'SUBMITTED',
          reason: merged.requestMotivation || 'Soumission initiale.',
        }
      );
      return {
        ...prev,
        partnerRequests: [merged, ...others],
        auditLogs,
      };
    });

    showToast(
      'Demande soumise avec succès (PARTNERSHIP_SUBMITTED). Elle sera examinée par un administrateur SCHOLARFIND.'
    );
    return {
      success: true,
      request: merged,
    };
  };

  /**
   * Décision administrative sur une demande d'organisme partenaire :
   * - UNDER_REVIEW -> audit `PARTNERSHIP_REVIEW_STARTED`
   * - MORE_INFO_REQUIRED -> audit `PARTNERSHIP_MORE_INFO_REQUESTED`
   * - APPROVED -> création de l'organisme vérifié, création d'un `OrganizationMembership` (`memberRole: 'OWNER'`, `status: 'ACTIVE'`),
   *   ajout de `'ORGANIZATION'` dans `grantedRoles` tout en conservant `'STUDENT'`, et audits `PARTNERSHIP_APPROVED` + `ORG_MEMBERSHIP_CHANGED` + `USER_ROLE_CHANGED`
   * - REJECTED -> audit `PARTNERSHIP_REJECTED`
   */
  const decidePartnerOrganizationRequest: AppContextValue['decidePartnerOrganizationRequest'] = (
    requestId,
    newStatus,
    note
  ) => {
    if (guardRealModeUnconnectedMutation('Décision sur demande partenaire', 'SF-080')) return;
    setState((prev) => {
      const target = (prev.partnerRequests || []).find((r) => r.id === requestId);
      if (!target) return prev;

      const cleanNote =
        note.trim() ||
        `Décision administrative : ${getPartnerRequestStatusLabel(newStatus)}.`;
      const decisionEntry = {
        id: `dec-${Date.now()}`,
        decidedAt: '2026-11-24 ' + new Date().toTimeString().slice(0, 5),
        actorName: currentUser.fullName,
        actorRole: currentUser.role,
        previousStatus: target.status,
        newStatus,
        note: cleanNote,
      };

      let createdOrgId = target.createdOrganizationId;
      let organizations = prev.organizations;
      let users = prev.users;
      let auditLogs = prev.auditLogs;

      if (newStatus === 'APPROVED') {
        createdOrgId = target.createdOrganizationId || `org-partner-${Date.now()}`;
        const existingOrg = prev.organizations.find((o) => o.id === createdOrgId);
        const newOrgProfile: OrganizationProfile = existingOrg || {
          id: createdOrgId,
          userId: target.applicantUserId,
          officialName: target.officialName,
          type: adaptPartnerUiTypeToOpenApi(target.organizationType),
          country: target.country,
          address: `${target.address}${target.city ? `, ${target.city}` : ''}`,
          website: target.website,
          contactEmail: target.professionalEmail,
          contactPersonName: target.representativeName,
          contactPersonRole: target.representativeRole,
          description: target.description,
          registrationNumber:
            target.legalRegistrationNumber || 'VERIF-ADMIN-2026',
          isVerified: true,
          verificationStatus: 'VERIFIED',
          verifiedAt: '2026-11-24',
          activePlan: 'ORG_DISCOVERY',
          evaluators: [
            {
              id: `eval-${Date.now()}`,
              name: target.representativeName,
              email: target.professionalEmail,
              roleTitle: target.representativeRole || 'Représentant habilité (OWNER)',
              permissionLevel: 'DECISION_FINALE',
              active: true,
            },
          ],
        };

        if (!existingOrg) {
          organizations = [newOrgProfile, ...prev.organizations];
        } else {
          organizations = prev.organizations.map((o) =>
            o.id === createdOrgId
              ? {
                  ...o,
                  isVerified: true,
                  verificationStatus: 'VERIFIED',
                  verifiedAt: '2026-11-24',
                }
              : o
          );
        }

        const newMembershipId = `mem-${target.applicantUserId}-${createdOrgId}`;

        // Octroi de la permission ORGANIZATION + création de OrganizationMembership (OWNER) tout en conservant STUDENT
        users = prev.users.map((u) => {
          if (u.id !== target.applicantUserId) return u;
          const existingRoles = u.grantedRoles || [u.role];
          const updatedRoles: UserRole[] = Array.from(
            new Set([...existingRoles, 'STUDENT', 'ORGANIZATION'])
          );
          const existingMemberships = u.organizationMemberships || [];
          const hasMembership = existingMemberships.some(
            (m) => m.organizationId === createdOrgId
          );
          const newMembership: OrganizationMembership = {
            membershipId: newMembershipId,
            userId: u.id,
            organizationId: createdOrgId!,
            organizationName: target.officialName,
            memberRole: 'OWNER',
            status: 'ACTIVE',
            roleTitle: target.representativeRole || 'Représentant principal',
            isPrimaryRepresentative: true,
            joinedAt: '2026-11-24T11:00:00Z',
          };
          const updatedMemberships = hasMembership
            ? existingMemberships.map((m) =>
                m.organizationId === createdOrgId
                  ? { ...m, status: 'ACTIVE' as const, memberRole: 'OWNER' as const }
                  : m
              )
            : [...existingMemberships, newMembership];

          return deriveLegacyUserAccountFields({
            ...u,
            grantedRoles: updatedRoles,
            studentProfileId: u.studentProfileId || u.linkedStudentId || target.applicantStudentId,
            organizationMemberships: updatedMemberships,
            activeOrganizationId: u.activeOrganizationId || createdOrgId!,
            linkedStudentId: u.linkedStudentId || target.applicantStudentId,
            linkedOrganizationId: createdOrgId,
          });
        });

        auditLogs = appendAuditLog(
          { ...prev, auditLogs },
          'ORG_MEMBERSHIP_CHANGED',
          `${target.applicantFullName} -> ${target.officialName} (OWNER)`,
          `Création de l’appartenance OrganizationMembership (rôle interne : OWNER, statut : ACTIVE) pour l’organisme ${createdOrgId}.`,
          {
            targetType: 'ORGANIZATION_MEMBERSHIP',
            targetId: newMembershipId,
            previousState: 'NONE',
            newState: 'ACTIVE:OWNER',
            reason: cleanNote,
          }
        );

        auditLogs = appendAuditLog(
          { ...prev, auditLogs },
          'USER_ROLE_CHANGED',
          `Compte ${target.applicantFullName} (${target.applicantEmail})`,
          `Attribution du rôle plateforme ORGANIZATION dans grantedRoles ([STUDENT, ORGANIZATION]). Le rôle STUDENT est conservé.`,
          {
            targetType: 'USER',
            targetId: target.applicantUserId,
            previousState: '[STUDENT]',
            newState: '[STUDENT, ORGANIZATION]',
            reason: `Approbation de la demande partenaire ${target.id}.`,
          }
        );
      }

      const auditActionMap: Record<
        'UNDER_REVIEW' | 'MORE_INFO_REQUIRED' | 'APPROVED' | 'REJECTED',
        AuditActionType
      > = {
        UNDER_REVIEW: 'PARTNERSHIP_REVIEW_STARTED',
        MORE_INFO_REQUIRED: 'PARTNERSHIP_MORE_INFO_REQUESTED',
        APPROVED: 'PARTNERSHIP_APPROVED',
        REJECTED: 'PARTNERSHIP_REJECTED',
      };

      auditLogs = appendAuditLog(
        { ...prev, auditLogs },
        auditActionMap[newStatus],
        `Demande partenaire : ${target.officialName}`,
        `Transition de statut ${target.status} -> ${newStatus} (${getPartnerRequestStatusLabel(newStatus)}). Motif : ${cleanNote}`,
        {
          targetType: 'PARTNERSHIP_REQUEST',
          targetId: target.id,
          previousState: target.status,
          newState: newStatus,
          reason: cleanNote,
        }
      );

      const partnerRequests = (prev.partnerRequests || []).map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: newStatus,
              updatedAt: '2026-11-24T11:00:00Z',
              decidedAt:
                newStatus === 'APPROVED' || newStatus === 'REJECTED'
                  ? '2026-11-24T11:00:00Z'
                  : r.decidedAt,
              adminFeedbackNote:
                newStatus === 'MORE_INFO_REQUIRED' || newStatus === 'UNDER_REVIEW'
                  ? cleanNote
                  : r.adminFeedbackNote,
              rejectionReason:
                newStatus === 'REJECTED' ? cleanNote : r.rejectionReason,
              createdOrganizationId: createdOrgId,
              decisionHistory: [decisionEntry, ...r.decisionHistory],
            }
          : r
      );

      const applicantNotif: AppNotification = {
        id: `notif-preq-${Date.now()}`,
        userId: target.applicantUserId,
        role: 'STUDENT',
        category: 'SYSTEM',
        title: `Demande Organisme Partenaire : ${getPartnerRequestStatusLabel(newStatus)}`,
        message: `${target.officialName} — ${cleanNote}`,
        createdAt: '2026-11-24',
        read: false,
        linkTo: '/etudiant/devenir-partenaire',
      };

      return {
        ...prev,
        partnerRequests,
        organizations,
        users,
        notifications: [applicantNotif, ...prev.notifications],
        auditLogs,
      };
    });

    showToast(
      `Décision enregistrée : ${getPartnerRequestStatusLabel(newStatus)}.`
    );
  };

  /**
   * Traçabilité obligatoire des accès aux pièces justificatives confidentielles
   * (GET /admin/partnership-requests/{requestId}/documents/{documentId}/download) :
   * Chaque consultation ou téléchargement par un administrateur génère une entrée d'audit `PARTNERSHIP_DOCUMENT_ACCESSED`.
   */
  const recordAdminDocumentAccess: AppContextValue['recordAdminDocumentAccess'] = (
    requestId,
    doc,
    mode
  ) => {
    if (guardRealModeUnconnectedMutation('Accès justificatif confidentiel', 'SF-080')) return;
    setState((prev) => {
      const req = (prev.partnerRequests || []).find((r) => r.id === requestId);
      const auditLogs = appendAuditLog(
        prev,
        'PARTNERSHIP_DOCUMENT_ACCESSED',
        `${doc.fileName} (${req?.officialName || requestId})`,
        mode === 'DOWNLOAD'
          ? `Téléchargement sécurisé du document justificatif confidentiel (${doc.category}) via /admin/partnership-requests/${requestId}/documents/${doc.id}/download.`
          : `Consultation sécurisée de la pièce justificative confidentielle (${doc.category}) sur /admin/partnership-requests/${requestId}.`,
        {
          targetType: 'PARTNERSHIP_DOCUMENT',
          targetId: doc.id,
          previousState: null,
          newState: mode === 'DOWNLOAD' ? 'ACCESSED_DOWNLOAD' : 'ACCESSED_PREVIEW',
          reason: `Instruction administrative de la demande ${requestId}.`,
        }
      );
      return {
        ...prev,
        auditLogs,
      };
    });
  };

  /**
   * Ajout ou mise à jour d'un représentant dans `OrganizationMembership` (OWNER, ORG_ADMIN, MANAGER, EVALUATOR)
   * avec traçabilité `ORG_MEMBERSHIP_CHANGED`.
   */
  const addOrganizationMemberRole: AppContextValue['addOrganizationMemberRole'] = (
    orgId,
    userId,
    memberRole,
    roleTitle
  ) => {
    if (guardRealModeUnconnectedMutation('Gestion des membres organisme', 'SF-015B')) return;
    setState((prev) => {
      const org = prev.organizations.find((o) => o.id === orgId);
      const targetUser = prev.users.find((u) => u.id === userId);
      if (!org || !targetUser) return prev;

      const membershipId = `mem-${userId}-${orgId}`;
      const users = prev.users.map((u) => {
        if (u.id !== userId) return u;
        const existingRoles = u.grantedRoles || [u.role];
        const grantedRoles: UserRole[] = Array.from(
          new Set([...existingRoles, 'ORGANIZATION'])
        );
        const existingMemberships = u.organizationMemberships || [];
        const newMembership: OrganizationMembership = {
          membershipId,
          userId: u.id,
          organizationId: org.id,
          organizationName: org.officialName,
          memberRole,
          status: 'ACTIVE',
          roleTitle: roleTitle || `Représentant (${memberRole})`,
          isPrimaryRepresentative: memberRole === 'OWNER',
          joinedAt: '2026-11-24T12:00:00Z',
        };
        const updatedMemberships = existingMemberships.some(
          (m) => m.organizationId === org.id
        )
          ? existingMemberships.map((m) =>
              m.organizationId === org.id
                ? { ...m, memberRole, roleTitle: newMembership.roleTitle, status: 'ACTIVE' as const }
                : m
            )
          : [...existingMemberships, newMembership];

        return deriveLegacyUserAccountFields({
          ...u,
          grantedRoles,
          organizationMemberships: updatedMemberships,
          activeOrganizationId: u.activeOrganizationId || org.id,
        });
      });

      const auditLogs = appendAuditLog(
        prev,
        'ORG_MEMBERSHIP_CHANGED',
        `${targetUser.fullName} -> ${org.officialName} (${memberRole})`,
        `Rattachement ou mise à jour du rôle interne OrganizationMembership (${memberRole}) pour ${targetUser.email}.`,
        {
          targetType: 'ORGANIZATION_MEMBERSHIP',
          targetId: membershipId,
          previousState: 'NONE',
          newState: `ACTIVE:${memberRole}`,
          reason: `Gestion des représentants de l'organisme ${org.officialName}.`,
        }
      );

      return {
        ...prev,
        users,
        auditLogs,
      };
    });
    showToast(`Rattachement OrganizationMembership (${memberRole}) enregistré.`);
  };

  // Legacy registerStudentAccount removed in FE-005 (replaced by registerPublicStudentAccount)

  const updateStudentProfile = (studentId: string, patch: Partial<StudentProfile>): boolean => {
    if (guardRealModeUnconnectedMutation('Mise à jour du profil académique', 'le LOT 2 (SF-020)')) {
      return false;
    }
    setState((prev) => {
      const students = prev.students.map((stu) => {
        if (stu.id !== studentId) return stu;
        const merged: StudentProfile = { ...stu, ...patch, updatedAt: '2026-11-23' };
        merged.normalizedGradeOut20 = normalizeGradeTo20(merged.averageGrade, merged.gradingScale);
        merged.profileCompletion = computeStudentProfileCompletion(merged);
        return merged;
      });
      return { ...prev, students };
    });
    showToast('Profil académique mis à jour et sauvegardé localement.');
    return true;
  };

  const addStudentAcademicRecord: AppContextValue['addStudentAcademicRecord'] = (record) => {
    if (guardRealModeUnconnectedMutation('Ajout de diplôme / parcours académique', 'le LOT 2 (SF-020)')) return;
    setState((prev) => {
      const stuId = currentStudent.id;
      const students = prev.students.map((stu) => {
        if (stu.id !== stuId) return stu;
        const scale = record.gradingScale || 'SUR_20';
        const grade = record.grade ?? null;
        const newRec: AcademicRecord = {
          ...record,
          id: `rec-${Date.now()}`,
          gradingScale: scale,
          grade,
          normalizedGradeOut20: normalizeGradeTo20(grade, scale),
        };
        const updatedRecords = [newRec, ...(stu.academicRecords || [])];
        const updatedStu: StudentProfile = {
          ...stu,
          academicRecords: updatedRecords,
          // Si aucun diplôme principal n'était renseigné et que celui-ci est obtenu, on synchronise sans écraser un diplôme existant
          highestDiplomaObtained:
            stu.highestDiplomaObtained || (newRec.obtained ? newRec.diplomaLevel : ''),
          highestDiplomaName:
            stu.highestDiplomaName || (newRec.obtained ? newRec.diplomaName : ''),
          updatedAt: '2026-11-24',
        };
        updatedStu.profileCompletion = computeStudentProfileCompletion(updatedStu);
        return updatedStu;
      });
      return { ...prev, students };
    });
    showToast('Diplôme / parcours ajouté à ton historique académique.');
  };

  const removeStudentAcademicRecord = (recordId: string) => {
    if (guardRealModeUnconnectedMutation('Suppression d’un diplôme', 'le LOT 2 (SF-020)')) return;
    setState((prev) => {
      const stuId = currentStudent.id;
      const students = prev.students.map((stu) => {
        if (stu.id !== stuId) return stu;
        return {
          ...stu,
          academicRecords: (stu.academicRecords || []).filter((r) => r.id !== recordId),
          updatedAt: '2026-11-24',
        };
      });
      return { ...prev, students };
    });
    showToast('Entrée retirée de ton historique académique.');
  };

  const toggleSavedScholarship = (scholarshipId: string) => {
    if (guardRealModeUnconnectedMutation('Sauvegarde de bourse en favori', 'le LOT 2 (SF-031)')) return;
    setState((prev) => {
      const stuId = currentStudent.id;
      let added = false;
      const students = prev.students.map((stu) => {
        if (stu.id !== stuId) return stu;
        const exists = stu.savedScholarshipIds.includes(scholarshipId);
        added = !exists;
        return {
          ...stu,
          savedScholarshipIds: exists
            ? stu.savedScholarshipIds.filter((id) => id !== scholarshipId)
            : [...stu.savedScholarshipIds, scholarshipId],
        };
      });
      showToast(added ? 'Bourse enregistrée dans vos favoris.' : 'Bourse retirée de vos favoris.');
      return { ...prev, students };
    });
  };

  const toggleInstitutionalVisibility = (enabled: boolean, allowScoreSharing?: boolean) => {
    if (guardRealModeUnconnectedMutation('Confidentialité & visibilité institutionnelle', 'le LOT 2 (SF-020)')) return;
    setState((prev) => {
      const stuId = currentStudent.id;
      const nowIso = '2026-11-24T08:00:00Z';
      const students = prev.students.map((stu) => {
        if (stu.id !== stuId) return stu;
        return {
          ...stu,
          institutionalVisibilityEnabled: enabled,
          visibilityConsentDate: enabled ? '2026-11-24' : undefined,
          visibilityConsentAt: enabled ? nowIso : stu.visibilityConsentAt,
          visibilityRevokedAt: !enabled ? nowIso : undefined,
          allowAcademicScoreSharing:
            allowScoreSharing !== undefined ? allowScoreSharing : stu.allowAcademicScoreSharing,
        };
      });
      const auditLogs = appendAuditLog(
        prev,
        'PRIVACY_CONSENT',
        `Profil étudiant ${currentStudent.firstName} ${currentStudent.lastName}`,
        enabled
          ? 'Activation volontaire de la visibilité institutionnelle auprès des organismes vérifiés (Loi n° 2024/017).'
          : 'Retrait de l’autorisation de visibilité institutionnelle (profil repassé en mode privé).'
      );
      return { ...prev, students, auditLogs };
    });
    showToast(
      enabled
        ? 'Visibilité institutionnelle activée : seuls les organismes vérifiés peuvent voir votre profil pseudonymisé.'
        : 'Votre profil est désormais strictement privé.'
    );
  };

  const respondToInvitation = (invitationId: string, accept: boolean, note?: string) => {
    if (guardRealModeUnconnectedMutation('Réponse aux invitations', 'le LOT 3')) return;
    setState((prev) => {
      const targetInv = prev.invitations.find((i) => i.id === invitationId);
      if (!targetInv) return prev;

      const invitations = prev.invitations.map((inv) =>
        inv.id === invitationId
          ? {
              ...inv,
              status: accept ? ('ACCEPTED' as const) : ('DECLINED' as const),
              respondedAt: '2026-11-23',
              studentResponseNote:
                note ||
                (accept
                  ? 'Invitation acceptée avec consentement de partage.'
                  : 'Invitation déclinée.'),
              consentToShareDossier: accept,
            }
          : inv
      );

      let applications = prev.applications;
      if (accept) {
        const student = prev.students.find((s) => s.id === targetInv.studentId) || currentStudent;
        const alreadyExists = prev.applications.some(
          (a) => a.scholarshipId === targetInv.scholarshipId && a.studentId === student.id
        );
        if (!alreadyExists) {
          const newApp: ApplicationRecord = {
            id: `app-${Date.now()}`,
            referenceCode: `DOS-2027-${Math.floor(1000 + Math.random() * 9000)}`,
            scholarshipId: targetInv.scholarshipId,
            scholarshipTitle: targetInv.scholarshipTitle,
            organizationId: targetInv.organizationId,
            organizationName: targetInv.organizationName,
            studentId: student.id,
            studentName: `${student.firstName} ${student.lastName}`,
            studentHighestDiploma: student.highestDiplomaObtained,
            studentCurrentLevel: student.currentStudyLevel,
            studentTargetLevel: student.targetStudyLevel,
            studentDomain: student.studyDomain,
            studentGradeOut20: student.normalizedGradeOut20,
            studentNationality: student.nationality,
            submittedAt: '2026-11-23',
            updatedAt: '2026-11-23',
            status: 'Candidature reçue',
            evaluatorNotes:
              'Dossier transmis suite à l’acceptation d’une invitation institutionnelle.',
            originatedFromInvitationId: invitationId,
          };
          applications = [newApp, ...prev.applications];
        }
      }

      const auditLogs = appendAuditLog(
        prev,
        'PRIVACY_CONSENT',
        `Invitation ${invitationId} (${targetInv.scholarshipTitle})`,
        accept
          ? 'Acceptation de l’invitation et consentement spécifique de transmission du dossier académique à l’organisme.'
          : 'Refus de l’invitation par l’étudiant (aucune donnée personnelle transmise).'
      );

      return { ...prev, invitations, applications, auditLogs };
    });

    showToast(
      accept
        ? 'Invitation acceptée : votre dossier de candidature a été transmis à l’organisme.'
        : 'Invitation refusée : vos coordonnées restent confidentielles.'
    );
  };

  const submitApplication = (scholarshipId: string, motivationNote?: string) => {
    if (guardRealModeUnconnectedMutation('Dépôt de candidature', 'le LOT 3')) return;
    const scholarship = state.scholarships.find((s) => s.id === scholarshipId);
    if (!scholarship) return;

    const existing = state.applications.find(
      (a) => a.scholarshipId === scholarshipId && a.studentId === currentStudent.id
    );
    if (existing) {
      showToast('Vous avez déjà enregistré une candidature simulée pour ce programme.');
      return;
    }

    setState((prev) => {
      const newApp: ApplicationRecord = {
        id: `app-${Date.now()}`,
        referenceCode: `DOS-2027-${Math.floor(1000 + Math.random() * 9000)}`,
        scholarshipId: scholarship.id,
        scholarshipTitle: scholarship.title,
        organizationId: scholarship.organizationId,
        organizationName: scholarship.organizationName,
        studentId: currentStudent.id,
        studentName: `${currentStudent.firstName} ${currentStudent.lastName}`,
        studentHighestDiploma: currentStudent.highestDiplomaObtained,
        studentCurrentLevel: currentStudent.currentStudyLevel,
        studentTargetLevel: currentStudent.targetStudyLevel,
        studentDomain: currentStudent.studyDomain,
        studentGradeOut20: currentStudent.normalizedGradeOut20,
        studentNationality: currentStudent.nationality,
        submittedAt: '2026-11-23',
        updatedAt: '2026-11-23',
        status: 'Candidature reçue',
        evaluatorNotes: motivationNote
          ? `Note de motivation candidat : ${motivationNote}`
          : 'Candidature soumise par l’étudiant via SCHOLARFIND (simulation).',
      };
      return {
        ...prev,
        applications: [newApp, ...prev.applications],
      };
    });
    showToast('Candidature simulée enregistrée dans l’espace de l’organisme financeur.');
  };

  const evaluateForCurrentStudent = (scholarship: Scholarship): EligibilityReport => {
    return evaluateScholarshipEligibility(currentStudent, scholarship, '2026-11-23');
  };

  const updateOrganizationProfile = (orgId: string, patch: Partial<OrganizationProfile>) => {
    if (guardRealModeUnconnectedMutation('Mise à jour profil organisme', 'le LOT 3 (SF-015A)')) return;
    setState((prev) => ({
      ...prev,
      organizations: prev.organizations.map((o) => (o.id === orgId ? { ...o, ...patch } : o)),
    }));
    showToast('Profil institutionnel mis à jour.');
  };

  const createOrUpdateScholarship = (scholarship: Scholarship) => {
    if (guardRealModeUnconnectedMutation('Création / édition de programme organisme', 'le LOT 3')) return;
    setState((prev) => {
      const exists = prev.scholarships.some((s) => s.id === scholarship.id);
      const enriched: Scholarship = {
        ...scholarship,
        publicationStatus: inferPublicationStatus(scholarship),
        acquisitionChannel: scholarship.acquisitionChannel || 'ORGANIZATION_SUBMISSION',
      };
      const scholarships = exists
        ? prev.scholarships.map((s) => (s.id === scholarship.id ? enriched : s))
        : [enriched, ...prev.scholarships];

      const auditLogs = appendAuditLog(
        prev,
        'CAMPAIGN_PUBLISHED',
        scholarship.title,
        exists
          ? 'Mise à jour des paramètres et critères de la campagne.'
          : `Soumission d’un programme de bourse (${enriched.publicationStatus} / ${enriched.curationStatus}).`
      );
      return { ...prev, scholarships, auditLogs };
    });
    showToast(
      scholarship.curationStatus === 'PENDING_REVIEW'
        ? 'Programme enregistré et soumis à la curation avant publication publique.'
        : 'Programme de bourse enregistré avec succès.'
    );
  };

  const submitOrganizationScholarshipForCuration = (scholarshipId: string) => {
    if (guardRealModeUnconnectedMutation('Soumission à curation', 'le LOT 3')) return;
    setState((prev) => ({
      ...prev,
      scholarships: prev.scholarships.map((s) =>
        s.id === scholarshipId
          ? {
              ...s,
              curationStatus: 'PENDING_REVIEW',
              publicationStatus: 'PENDING_REVIEW',
            }
          : s
      ),
    }));
    showToast('Offre soumise à la revue documentaire du curateur.');
  };

  /**
   * Envoi d'invitation supportant à la fois le jeton public opaque `candidatePublicId`
   * (conforme OpenAPI 1.1) et l'identifiant interne en fallback de démonstration.
   */
  const sendInvitationToStudent = (
    studentOrPublicTokenId: string,
    scholarshipId: string,
    message: string
  ) => {
    if (guardRealModeUnconnectedMutation('Envoi d’invitation candidat', 'le LOT 3')) return;
    const student = state.students.find(
      (s) =>
        s.id === studentOrPublicTokenId ||
        buildPseudonymizedCandidateToken(s.id) === studentOrPublicTokenId
    );
    const scholarship = state.scholarships.find((s) => s.id === scholarshipId);
    if (!student || !scholarship) return;

    if (!student.institutionalVisibilityEnabled) {
      showToast('Action refusée : ce profil étudiant est privé.');
      return;
    }

    setState((prev) => {
      const newInv: Invitation = {
        id: `inv-${Date.now()}`,
        organizationId: currentOrganization.id,
        organizationName: currentOrganization.officialName,
        scholarshipId: scholarship.id,
        scholarshipTitle: scholarship.title,
        studentId: student.id,
        studentAnonymizedCode: `CAND-CM-2026-0${student.id.replace('stu-', '')}`,
        studentDisplayName: `${student.firstName} ${student.lastName}`,
        message,
        sentAt: '2026-11-23',
        status: 'PENDING',
        consentToShareDossier: false,
      };

      const newNotif: AppNotification = {
        id: `notif-${Date.now()}`,
        userId: student.userId,
        role: 'STUDENT',
        category: 'INVITATION',
        title: `Invitation reçue : ${currentOrganization.officialName}`,
        message: `Votre profil correspond au programme « ${scholarship.title} ». Consultez l’invitation pour accepter ou refuser.`,
        createdAt: '2026-11-23',
        read: false,
        linkTo: '/etudiant/invitations',
      };

      return {
        ...prev,
        invitations: [newInv, ...prev.invitations],
        notifications: [newNotif, ...prev.notifications],
      };
    });

    showToast('Invitation simulée transmise au candidat volontaire pseudonymisé.');
  };

  const updateApplicationStatus = (
    applicationId: string,
    status: ApplicationStatus,
    notes?: string,
    score?: number,
    decisionJustification?: string
  ) => {
    if (guardRealModeUnconnectedMutation('Mise à jour de candidature', 'le LOT 3')) return;
    setState((prev) => {
      const targetApp = prev.applications.find((a) => a.id === applicationId);
      const applications = prev.applications.map((app) => {
        if (app.id !== applicationId) return app;
        return {
          ...app,
          status,
          updatedAt: '2026-11-23',
          evaluatorNotes: notes !== undefined ? notes : app.evaluatorNotes,
          evaluatorScoreOut100: score !== undefined ? score : app.evaluatorScoreOut100,
          decisionRecordedAt:
            status === 'Retenue' || status === 'Non retenue' ? '2026-11-23' : app.decisionRecordedAt,
          decisionJustification:
            decisionJustification !== undefined ? decisionJustification : app.decisionJustification,
        };
      });

      const auditLogs =
        status === 'Retenue' || status === 'Non retenue'
          ? appendAuditLog(
              prev,
              'AWARD_DECISION',
              `Candidature ${targetApp?.referenceCode || applicationId}`,
              `Enregistrement de la décision finale : ${status}.`
            )
          : prev.auditLogs;

      return { ...prev, applications, auditLogs };
    });
    showToast(`Statut de la candidature mis à jour : « ${status} ».`);
  };

  const addOrganizationEvaluator = (
    orgId: string,
    name: string,
    email: string,
    roleTitle: string,
    permissionLevel: 'LECTURE_SEULE' | 'EVALUATION_DOSSIERS' | 'DECISION_FINALE'
  ) => {
    if (guardRealModeUnconnectedMutation('Ajout d’un évaluateur', 'SF-015B')) return;
    setState((prev) => ({
      ...prev,
      organizations: prev.organizations.map((org) =>
        org.id === orgId
          ? {
              ...org,
              evaluators: [
                ...org.evaluators,
                {
                  id: `eval-${Date.now()}`,
                  name,
                  email,
                  roleTitle,
                  permissionLevel,
                  active: true,
                },
              ],
            }
          : org
      ),
    }));
    showToast(`Collaborateur évaluateur « ${name} » ajouté à l'équipe.`);
  };

  const planDetails: Record<
    PlanTierId,
    { name: string; amount: number; cycle: CommercialSubscription['billingCycle'] }
  > = {
    STUDENT_FREE: { name: 'Étudiant Gratuit', amount: 0, cycle: 'Gratuit' },
    ORG_DISCOVERY: { name: 'Organisme Découverte', amount: 0, cycle: 'Gratuit' },
    ORG_PRO: { name: 'Organisme Pro', amount: 50000, cycle: 'Mensuel' },
    ORG_PREMIUM: { name: 'Organisme Premium', amount: 150000, cycle: 'Mensuel' },
    ORG_SINGLE_CAMPAIGN: {
      name: 'Campagne ponctuelle',
      amount: 75000,
      cycle: 'Campagne ponctuelle',
    },
  };

  const changeOrganizationPlan = (orgId: string, planId: PlanTierId) => {
    if (guardRealModeUnconnectedMutation('Changement d’abonnement', 'le LOT 3')) return;
    setState((prev) => {
      const organizations = prev.organizations.map((o) =>
        o.id === orgId ? { ...o, activePlan: planId } : o
      );
      const org = prev.organizations.find((o) => o.id === orgId);
      const info = planDetails[planId];
      const newSub: CommercialSubscription = {
        id: `sub-${Date.now()}`,
        organizationId: orgId,
        organizationName: org?.officialName || 'Organisme',
        planId,
        planName: info.name,
        amountFcfa: info.amount,
        billingCycle: info.cycle,
        status: 'ACTIF_SIMULE',
        startedAt: '2026-11-23',
        nextRenewalAt: info.cycle === 'Mensuel' ? '2026-12-23' : undefined,
      };
      const subscriptions = [
        newSub,
        ...prev.subscriptions.filter((s) => s.organizationId !== orgId),
      ];
      return { ...prev, organizations, subscriptions };
    });
    showToast(
      `Formule simulée en mode Sandbox : ${planDetails[planId].name} (aucun paiement réel effectué).`
    );
  };

  /**
   * Nouveau flux OpenAPI 1.1 : POST /organizations/me/subscription/requests
   * Crée une demande de changement de plan soumise à validation administrative
   * sans débloquer automatiquement de droits payants sur simple requête client.
   */
  const requestOrganizationPlanChange = (
    orgId: string,
    planId: PlanTierId,
    requestNote?: string
  ) => {
    if (guardRealModeUnconnectedMutation('Demande d’abonnement organisme', 'le LOT 3')) return;
    setState((prev) => {
      const org = prev.organizations.find((o) => o.id === orgId);
      const newReq: SubscriptionRequest = {
        id: `subreq-${Date.now()}`,
        organizationId: orgId,
        organizationName: org?.officialName || 'Organisme',
        requestedPlan: planId,
        status: 'PENDING',
        requestedAt: '2026-11-24T08:00:00Z',
        activationConfirmed: false,
        requestNote:
          requestNote ||
          `Demande de souscription à la formule ${planDetails[planId].name}.`,
      };
      return {
        ...prev,
        subscriptionRequests: [newReq, ...(prev.subscriptionRequests || [])],
      };
    });
    showToast(
      `Demande de passage à « ${planDetails[planId].name} » enregistrée (en attente de validation administrative).`
    );
  };

  const decideSubscriptionRequest = (
    requestId: string,
    approve: boolean,
    reason?: string
  ) => {
    if (guardRealModeUnconnectedMutation('Décision abonnement', 'le LOT 3')) return;
    setState((prev) => {
      const target = (prev.subscriptionRequests || []).find((r) => r.id === requestId);
      if (!target) return prev;

      const subscriptionRequests = (prev.subscriptionRequests || []).map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: approve ? ('APPROVED' as const) : ('REJECTED' as const),
              decidedAt: '2026-11-24T08:30:00Z',
              activationConfirmed: approve,
              decisionReason:
                reason ||
                (approve
                  ? 'Demande approuvée par l’administrateur (simulation sandbox).'
                  : 'Demande refusée.'),
            }
          : r
      );

      if (!approve) {
        return { ...prev, subscriptionRequests };
      }

      const info = planDetails[target.requestedPlan];
      const organizations = prev.organizations.map((o) =>
        o.id === target.organizationId
          ? { ...o, activePlan: target.requestedPlan }
          : o
      );
      const newSub: CommercialSubscription = {
        id: `sub-${Date.now()}`,
        organizationId: target.organizationId,
        organizationName: target.organizationName || 'Organisme',
        planId: target.requestedPlan,
        planName: info.name,
        amountFcfa: info.amount,
        billingCycle: info.cycle,
        status: 'ACTIF_SIMULE',
        startedAt: '2026-11-24',
        nextRenewalAt: info.cycle === 'Mensuel' ? '2026-12-24' : undefined,
      };
      const subscriptions = [
        newSub,
        ...prev.subscriptions.filter((s) => s.organizationId !== target.organizationId),
      ];

      return { ...prev, subscriptionRequests, organizations, subscriptions };
    });
    showToast(
      approve
        ? 'Demande d’abonnement approuvée et activée en mode simulation.'
        : 'Demande d’abonnement rejetée.'
    );
  };

  const curateScholarship = (
    scholarshipId: string,
    curationStatus: CurationStatus,
    updatedFields?: Partial<Scholarship>,
    summaryNote?: string
  ) => {
    if (guardRealModeUnconnectedMutation('Décision de curation', 'le LOT 4 (SF-032)')) return;
    setState((prev) => {
      const scholarships = prev.scholarships.map((sch) => {
        if (sch.id !== scholarshipId) return sch;
        const newMod = {
          id: `mod-${Date.now()}`,
          date: '2026-11-23',
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          summary:
            summaryNote ||
            `Décision de curation : passage au statut ${curationStatus}.`,
        };
        const nextPubStatus =
          curationStatus === 'VERIFIED'
            ? ('PUBLISHED' as const)
            : curationStatus === 'ARCHIVED' || curationStatus === 'REJECTED'
            ? ('ARCHIVED' as const)
            : ('PENDING_REVIEW' as const);

        return {
          ...sch,
          ...updatedFields,
          curationStatus,
          publicationStatus: nextPubStatus,
          lastVerifiedAt: curationStatus === 'VERIFIED' ? '2026-11-23' : sch.lastVerifiedAt,
          verifiedByCurator:
            curationStatus === 'VERIFIED' ? currentUser.fullName : sch.verifiedByCurator,
          status: curationStatus === 'ARCHIVED' ? ('EXPIRED' as const) : sch.status,
          modificationHistory: [newMod, ...sch.modificationHistory],
        };
      });

      const auditLogs = appendAuditLog(
        prev,
        'CURATION_DECISION',
        `Annonce ${scholarshipId}`,
        summaryNote || `Statut de curation modifié vers ${curationStatus}.`
      );

      return { ...prev, scholarships, auditLogs };
    });
    showToast(`Annonce mise à jour avec le statut de curation : ${curationStatus}.`);
  };

  const createOfficialSource: AppContextValue['createOfficialSource'] = (payload) => {
    if (guardRealModeUnconnectedMutation('Création de source officielle', 'le LOT 4 (SF-051A)')) return;
    setState((prev) => {
      const newSrc: OfficialSource = {
        id: `src-${Date.now()}`,
        name: payload.name.trim(),
        institutionType: payload.institutionType.trim() || 'Institution officielle',
        country: payload.country.trim() || 'Cameroun',
        officialUrl: payload.officialUrl.trim(),
        reliabilityStatus: 'A_CONTROLER',
        lastCheckedAt: '2026-11-24',
        activeAnnouncementsCount: 0,
        notes:
          payload.notes?.trim() ||
          'Nouvelle source enregistrée dans le répertoire officiel.',
      };
      return {
        ...prev,
        sources: [newSrc, ...prev.sources],
      };
    });
    showToast(`Source officielle « ${payload.name} » ajoutée au répertoire.`);
  };

  const updateSourceReliability = (
    sourceId: string,
    reliabilityStatus: OfficialSource['reliabilityStatus'],
    notes?: string
  ) => {
    if (guardRealModeUnconnectedMutation('Mise à jour de fiabilité source', 'le LOT 4')) return;
    setState((prev) => ({
      ...prev,
      sources: prev.sources.map((src) =>
        src.id === sourceId
          ? {
              ...src,
              reliabilityStatus,
              lastCheckedAt: '2026-11-23',
              notes: notes !== undefined ? notes : src.notes,
            }
          : src
      ),
    }));
    showToast('Statut de fiabilité de la source mis à jour.');
  };

  const resolveDuplicate = (
    duplicateId: string,
    action: 'MERGED_ARCHIVED' | 'DISMISSED'
  ) => {
    if (guardRealModeUnconnectedMutation('Résolution de doublon', 'le LOT 4')) return;
    setState((prev) => {
      const dup = prev.duplicates.find((d) => d.id === duplicateId);
      const duplicates = prev.duplicates.map((d) =>
        d.id === duplicateId ? { ...d, status: action } : d
      );
      let scholarships = prev.scholarships;
      if (action === 'MERGED_ARCHIVED' && dup) {
        scholarships = prev.scholarships.map((s) =>
          s.id === dup.duplicateScholarshipId
            ? {
                ...s,
                curationStatus: 'ARCHIVED' as const,
                publicationStatus: 'ARCHIVED' as const,
              }
            : s
        );
      }
      return { ...prev, duplicates, scholarships };
    });
    showToast(
      action === 'MERGED_ARCHIVED'
        ? 'Doublon confirmé : l’annonce redondante a été archivée.'
        : 'Signalement de doublon écarté : les deux annonces sont distinctes.'
    );
  };

  const toggleUserActiveStatus = (userId: string, explicitActive?: boolean) => {
    if (guardRealModeUnconnectedMutation('Activation / désactivation de compte', 'le LOT 4')) return;
    setState((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      const nextActive = explicitActive !== undefined ? explicitActive : !target?.active;
      const users = prev.users.map((u) =>
        u.id === userId ? { ...u, active: nextActive } : u
      );
      const auditLogs = appendAuditLog(
        prev,
        'ACCOUNT_STATUS',
        `Compte ${target?.fullName || userId}`,
        nextActive
          ? 'Réactivation administrative du compte.'
          : 'Désactivation administrative du compte.'
      );
      return { ...prev, users, auditLogs };
    });
    showToast('Statut du compte utilisateur mis à jour.');
  };

  const changeUserRole = (userId: string, newRole: UserRole) => {
    if (guardRealModeUnconnectedMutation('Modification des rôles utilisateur', 'le LOT 4')) return;
    setState((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      const prevRoles = target?.grantedRoles || (target ? [target.role] : []);
      const users = prev.users.map((u) => {
        if (u.id !== userId) return u;
        const nextGranted: UserRole[] = Array.from(
          new Set([...(u.grantedRoles || [u.role]), newRole])
        );
        return deriveLegacyUserAccountFields({
          ...u,
          role: newRole,
          activeWorkspace: newRole,
          grantedRoles: nextGranted,
          availableWorkspaces: nextGranted,
        });
      });
      const auditLogs = appendAuditLog(
        prev,
        'USER_ROLE_CHANGED',
        `Compte ${target?.fullName || userId}`,
        `Modification administrative des rôles attribués : [${prevRoles.join(', ')}] -> ajout/activation de ${newRole}.`,
        {
          targetType: 'USER',
          targetId: userId,
          previousState: `[${prevRoles.join(', ')}]`,
          newState: newRole,
          reason: 'Modification administrative du rôle.',
        }
      );
      return {
        ...prev,
        users,
        auditLogs,
      };
    });
    showToast(`Rôle utilisateur modifié vers ${newRole} (USER_ROLE_CHANGED).`);
  };

  const verifyOrganizationAccount = (
    orgId: string,
    verificationStatus: OrganizationProfile['verificationStatus']
  ) => {
    if (guardRealModeUnconnectedMutation('Vérification d’organisme', 'SF-080')) return;
    setState((prev) => {
      const org = prev.organizations.find((o) => o.id === orgId);
      const isVerified = verificationStatus === 'VERIFIED';
      const organizations = prev.organizations.map((o) =>
        o.id === orgId
          ? {
              ...o,
              isVerified,
              verificationStatus,
              verifiedAt: isVerified ? '2026-11-23' : o.verifiedAt,
            }
          : o
      );
      const auditLogs = appendAuditLog(
        prev,
        'ORG_VERIFICATION',
        org?.officialName || orgId,
        `Décision administrative sur le compte organisme : ${verificationStatus}.`
      );
      return { ...prev, organizations, auditLogs };
    });
    showToast(`Statut de l'organisme mis à jour : ${verificationStatus}.`);
  };

  /**
   * Cycle éditorial des bourses côté Administrateur (OpenAPI 1.1 : /admin/scholarships)
   * RÈGLE ABSOLUE : La création d'une bourse ne déclenche JAMAIS sa publication immédiate.
   * Elle commence en statut `DRAFT` (non visible dans le catalogue public).
   */
  const createAdminScholarshipDraft: AppContextValue['createAdminScholarshipDraft'] = (
    draftInput
  ) => {
    if (guardRealModeUnconnectedMutation('Création de brouillon de bourse', 'le LOT 4 (SF-030)')) {
      return {
        id: '',
        title: draftInput.title?.trim() || '',
        publicationStatus: 'DRAFT',
        acquisitionChannel: draftInput.acquisitionChannel || 'ADMIN_MANUAL',
        issuerOrganizationId: draftInput.issuerOrganizationId,
        issuerOrganizationName: draftInput.issuerOrganizationName?.trim() || '',
        hostCountry: draftInput.hostCountry?.trim() || '',
        fundingType: draftInput.fundingType || '',
        financialSummary: draftInput.financialSummary?.trim() || '',
        deadline: draftInput.deadline || '',
        startDate: draftInput.startDate || '',
        durationMonths: draftInput.durationMonths ?? null,
        description: draftInput.description?.trim() || '',
        benefits: draftInput.benefits || [],
        requiredDocuments: draftInput.requiredDocuments || [],
        criteria: draftInput.criteria ?? null,
        sourceName: draftInput.sourceName?.trim() || '',
        sourceUrl: draftInput.sourceUrl?.trim() || '',
        applicationUrl: draftInput.applicationUrl?.trim() || undefined,
        internalNotes: draftInput.internalNotes?.trim() || '',
        missingPublicationFields: [],
        createdBy: currentUser.fullName,
        createdAt: '',
        updatedAt: '',
        version: 0,
      };
    }
    const newDraft: ScholarshipDraft = {
      id: `draft-${Date.now()}`,
      title: draftInput.title?.trim() || 'Nouveau brouillon de bourse',
      publicationStatus: 'DRAFT',
      acquisitionChannel: draftInput.acquisitionChannel || 'ADMIN_MANUAL',
      issuerOrganizationId: draftInput.issuerOrganizationId,
      issuerOrganizationName: draftInput.issuerOrganizationName?.trim() || '',
      hostCountry: draftInput.hostCountry?.trim() || 'France',
      fundingType:
        draftInput.fundingType || 'Bourse complète (Frais + Vie + Transport)',
      financialSummary: draftInput.financialSummary?.trim() || '',
      deadline: draftInput.deadline || '2027-06-30',
      startDate: draftInput.startDate || '2027-09-15',
      durationMonths: draftInput.durationMonths || 12,
      description: draftInput.description?.trim() || '',
      benefits: draftInput.benefits || [
        'Prise en charge académique selon les conditions officielles',
      ],
      requiredDocuments: draftInput.requiredDocuments || [
        'Diplôme certifié conforme',
        'Relevés de notes',
        'Lettre de motivation',
      ],
      criteria: draftInput.criteria || {
        eligibleNationalities: ['Cameroun', 'Toutes'],
        requiredResidenceCountries: ['Tous'],
        requiredDiplomaObtained: ['Licence'],
        targetStudyLevels: ['Master'],
        eligibleDomains: ['Informatique & Systèmes'],
        minGradeOut20: 14,
        maxAge: 28,
        requiredLanguage: 'Français',
        minLanguageLevel: 'B2',
        requiresLanguageCertification: false,
        specificConditions: [],
        preferentialCriteria: [],
      },
      sourceName: draftInput.sourceName?.trim() || '',
      sourceUrl: draftInput.sourceUrl?.trim() || '',
      applicationUrl: draftInput.applicationUrl?.trim() || undefined,
      internalNotes: draftInput.internalNotes?.trim() || '',
      missingPublicationFields: [],
      createdBy: currentUser.fullName,
      createdAt: '2026-11-24T08:00:00Z',
      updatedAt: '2026-11-24T08:00:00Z',
      version: 1,
    };
    newDraft.missingPublicationFields = computeMissingPublicationFields(newDraft);

    setState((prev) => ({
      ...prev,
      adminDrafts: [newDraft, ...(prev.adminDrafts || [])],
    }));

    showToast(
      'Brouillon enregistré (statut DRAFT). Il n’est pas encore publié dans le catalogue étudiant.'
    );
    return newDraft;
  };

  const updateAdminScholarshipDraft = (
    draftId: string,
    patch: Partial<ScholarshipDraft>
  ) => {
    if (guardRealModeUnconnectedMutation('Modification de brouillon de bourse', 'le LOT 4 (SF-030)')) return;
    setState((prev) => ({
      ...prev,
      adminDrafts: (prev.adminDrafts || []).map((d) => {
        if (d.id !== draftId) return d;
        const merged: ScholarshipDraft = {
          ...d,
          ...patch,
          updatedAt: '2026-11-24T08:15:00Z',
          version: d.version + 1,
        };
        merged.missingPublicationFields = computeMissingPublicationFields(merged);
        return merged;
      }),
    }));
    showToast('Modifications du brouillon enregistrées.');
  };

  const submitAdminDraftForReview = (draftId: string) => {
    if (guardRealModeUnconnectedMutation('Soumission d’un brouillon à validation', 'le LOT 4 (SF-032)')) return;
    setState((prev) => ({
      ...prev,
      adminDrafts: (prev.adminDrafts || []).map((d) =>
        d.id === draftId
          ? {
              ...d,
              publicationStatus: 'PENDING_REVIEW',
              updatedAt: '2026-11-24T08:20:00Z',
              version: d.version + 1,
            }
          : d
      ),
    }));
    showToast('Brouillon soumis pour validation éditoriale (PENDING_REVIEW).');
  };

  const publishAdminScholarshipDraft = (draftId: string, editorialNote?: string) => {
    if (guardRealModeUnconnectedMutation('Publication de bourse vérifiée', 'le LOT 4 (SF-032)')) return;
    const targetDraft = (state.adminDrafts || []).find((d) => d.id === draftId);
    if (!targetDraft) return;

    const missing = computeMissingPublicationFields(targetDraft);
    if (missing.length > 0) {
      showToast(
        `Publication refusée : veuillez compléter les champs obligatoires (${missing.join(', ')}).`
      );
      return;
    }

    const publishedScholarship: Scholarship = {
      id: `sch-${Date.now()}`,
      code: `ADM-2027-${Math.floor(100 + Math.random() * 900)}`,
      title: targetDraft.title,
      organizationId: targetDraft.issuerOrganizationId || 'org-1',
      organizationName: targetDraft.issuerOrganizationName,
      organizationType: 'Coopération internationale',
      hostCountry: targetDraft.hostCountry,
      fundingType:
        targetDraft.fundingType || 'Bourse complète (Frais + Vie + Transport)',
      financialSummary: targetDraft.financialSummary,
      deadline: targetDraft.deadline,
      startDate: targetDraft.startDate,
      durationMonths: targetDraft.durationMonths ?? 12,
      description: targetDraft.description,
      benefits: targetDraft.benefits,
      requiredDocuments: targetDraft.requiredDocuments,
      criteria: targetDraft.criteria || {
        eligibleNationalities: ['Toutes'],
        requiredResidenceCountries: ['Tous'],
        requiredDiplomaObtained: [],
        targetStudyLevels: [],
        eligibleDomains: ['Tous domaines'],
        minGradeOut20: null,
        maxAge: null,
        requiredLanguage: 'Français',
        minLanguageLevel: 'B2',
        requiresLanguageCertification: false,
        specificConditions: [],
        preferentialCriteria: [],
      },
      isDemoData: true,
      sourceName: targetDraft.sourceName,
      sourceUrl: targetDraft.sourceUrl,
      retrievedAt: '2026-11-24',
      lastVerifiedAt: '2026-11-24',
      verifiedByCurator: currentUser.fullName,
      curationStatus: 'VERIFIED',
      status: 'OPEN',
      publicationStatus: 'PUBLISHED',
      acquisitionChannel: targetDraft.acquisitionChannel,
      applicationUrl: targetDraft.applicationUrl,
      createdBy: targetDraft.createdBy,
      updatedAt: '2026-11-24T08:30:00Z',
      version: targetDraft.version + 1,
      modificationHistory: [
        {
          id: `mod-${Date.now()}`,
          date: '2026-11-24',
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          summary:
            editorialNote ||
            'Vérification de la source officielle et publication dans le catalogue public.',
        },
      ],
    };

    setState((prev) => {
      const adminDrafts = (prev.adminDrafts || []).map((d) =>
        d.id === draftId
          ? { ...d, publicationStatus: 'PUBLISHED' as const, version: d.version + 1 }
          : d
      );
      const auditLogs = appendAuditLog(
        prev,
        'CAMPAIGN_PUBLISHED',
        publishedScholarship.title,
        editorialNote || 'Publication d’une offre vérifiée depuis un brouillon administrateur.'
      );
      return {
        ...prev,
        adminDrafts,
        scholarships: [publishedScholarship, ...prev.scholarships],
        auditLogs,
      };
    });

    showToast('Offre vérifiée et publiée dans le catalogue public des bourses.');
  };

  const archiveAdminScholarship = (idOrDraftId: string) => {
    if (guardRealModeUnconnectedMutation('Archivage de bourse', 'le LOT 4 (SF-032)')) return;
    setState((prev) => {
      const adminDrafts = (prev.adminDrafts || []).map((d) =>
        d.id === idOrDraftId
          ? { ...d, publicationStatus: 'ARCHIVED' as const, version: d.version + 1 }
          : d
      );
      const scholarships = prev.scholarships.map((s) =>
        s.id === idOrDraftId
          ? {
              ...s,
              curationStatus: 'ARCHIVED' as const,
              publicationStatus: 'ARCHIVED' as const,
              status: 'EXPIRED' as const,
            }
          : s
      );
      return { ...prev, adminDrafts, scholarships };
    });
    showToast('Offre archivée et retirée de la liste publique.');
  };

  const markNotificationRead = (notificationId: string) => {
    if (guardRealModeUnconnectedMutation('Notifications serveur', 'les lots suivants')) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    if (guardRealModeUnconnectedMutation('Notifications serveur', 'les lots suivants')) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    showToast('Toutes vos notifications ont été marquées comme lues.');
  };

  const isRealModeActive = apiConfig.mode === 'real';

  return (
    <AppContext.Provider
      value={{
        ...state,
        users: isRealModeActive ? (realAccount ? [realAccount] : []) : state.users,
        students: isRealModeActive
          ? realAccount?.studentProfileId
            ? [currentStudent]
            : []
          : state.students,
        organizations: isRealModeActive
          ? currentOrganization.id
            ? [currentOrganization]
            : []
          : state.organizations,
        scholarships: isRealModeActive ? [] : state.scholarships,
        invitations: isRealModeActive ? [] : state.invitations,
        applications: isRealModeActive ? [] : state.applications,
        sources: isRealModeActive ? [] : state.sources,
        duplicates: isRealModeActive ? [] : state.duplicates,
        notifications: isRealModeActive ? [] : state.notifications,
        subscriptions: isRealModeActive ? [] : state.subscriptions,
        auditLogs: isRealModeActive ? [] : state.auditLogs,
        adminDrafts: isRealModeActive ? [] : state.adminDrafts || [],
        ingestionJobs: isRealModeActive ? [] : state.ingestionJobs || [],
        organizationCampaigns: isRealModeActive ? [] : state.organizationCampaigns || [],
        subscriptionRequests: isRealModeActive ? [] : state.subscriptionRequests || [],
        isAuthenticated,
        isRestoringSession,
        currentUser,
        currentStudent,
        currentOrganization,
        toastMessage,
        showToast,
        switchDemoUser,
        switchDemoRole,
        logoutUser,
        resetDemoData,
        apiConfig,
        setApiMode,
        fallbackToMockMode,
        realAccount,
        authSessionNotice,
        clearAuthSessionNotice,
        refreshCurrentUserFromApi,
        authenticateUser,
        registerPublicStudentAccount,
        registerGenericUserAccount,
        activateVoluntaryStudentProfile,
        verifyCurrentStudentEmail,
        clearAuthAfterPasswordReset,
        switchAuthorizedWorkspace,
        partnerRequests: isRealModeActive ? [] : state.partnerRequests || [],
        savePartnerOrganizationRequestDraft,
        submitPartnerOrganizationRequest,
        startNewPartnerOrganizationRequest,
        decidePartnerOrganizationRequest,
        recordAdminDocumentAccess,
        addOrganizationMemberRole,
        updateStudentProfile,
        addStudentAcademicRecord,
        removeStudentAcademicRecord,
        toggleSavedScholarship,
        toggleInstitutionalVisibility,
        respondToInvitation,
        submitApplication,
        evaluateForCurrentStudent,
        updateOrganizationProfile,
        createOrUpdateScholarship,
        submitOrganizationScholarshipForCuration,
        sendInvitationToStudent,
        updateApplicationStatus,
        addOrganizationEvaluator,
        changeOrganizationPlan,
        requestOrganizationPlanChange,
        curateScholarship,
        createOfficialSource,
        updateSourceReliability,
        resolveDuplicate,
        toggleUserActiveStatus,
        changeUserRole,
        verifyOrganizationAccount,
        decideSubscriptionRequest,
        createAdminScholarshipDraft,
        updateAdminScholarshipDraft,
        submitAdminDraftForReview,
        publishAdminScholarshipDraft,
        archiveAdminScholarship,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextValue => {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp doit être utilisé à l’intérieur d’un AppProvider');
  }
  return ctx;
};

