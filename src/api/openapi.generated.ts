/* eslint-disable */
/**
 * FICHIER GÉNÉRÉ AUTOMATIQUEMENT — NE PAS MODIFIER MANUELLEMENT.
 * Source unique de vérité : contracts/openapi/scholarfind-api.yaml
 * OpenAPI : 3.0.3 | Version contrat : 1.2.15 | SHA-256 : 712f6e20c2ac5117ec54fd271eaabe46941d9d32a5a0d6b9264b88938a633a55
 * Schémas générés : 175 | Opérations générées : 135
 * Commande : npm run openapi:types
 */

export const OPENAPI_GENERATED_META = {
  openapiVersion: "3.0.3",
  contractVersion: "1.2.15",
  sha256: "712f6e20c2ac5117ec54fd271eaabe46941d9d32a5a0d6b9264b88938a633a55",
  schemaCount: 175,
  operationCount: 135,
} as const;

export const OPENAPI_CONTRACT_SCHEMA_NAMES = [
  "UserRole",
  "AcademicLevel",
  "StudyDomain",
  "FundingType",
  "GradingScale",
  "LanguageLevel",
  "CurationStatus",
  "ScholarshipStatus",
  "EligibilityGlobalVerdict",
  "CriterionEvaluationStatus",
  "PlanTierId",
  "ApplicationStatus",
  "UserAccount",
  "RegisterAccountRequest",
  "StudentProfileActivationResponse",
  "RegisterStudentRequest",
  "LoginRequest",
  "AuthResponse",
  "LanguageSkill",
  "StudentProfile",
  "UpdateStudentProfileRequest",
  "PrivacyConsentUpdateRequest",
  "ScholarshipCriteria",
  "ModificationRecord",
  "Scholarship",
  "UpsertScholarshipRequest",
  "CriterionEvaluationItem",
  "EligibilityReport",
  "EvaluatedScholarshipItem",
  "RecommendationItem",
  "RecommendationsResponse",
  "AnonymizedCandidateProfile",
  "Invitation",
  "SendInvitationRequest",
  "RespondInvitationRequest",
  "ApplicationRecord",
  "SubmitApplicationRequest",
  "EvaluateApplicationRequest",
  "EvaluatorMember",
  "AddEvaluatorRequest",
  "OrganizationProfile",
  "UpdateOrganizationProfileRequest",
  "CommercialSubscription",
  "CurateScholarshipRequest",
  "OfficialSource",
  "DuplicateCandidate",
  "AppNotification",
  "AuditLogEntry",
  "ApiError",
  "PublicationStatus",
  "ScholarshipAcquisitionChannel",
  "AcademicRecord",
  "UpsertAcademicRecordRequest",
  "ProfileCompletion",
  "StudentPreferences",
  "UpdateStudentPreferencesRequest",
  "StudentDashboardResponse",
  "PageInfo",
  "ScholarshipPage",
  "CreateScholarshipDraftRequest",
  "UpdateScholarshipDraftRequest",
  "ScholarshipDraft",
  "ScholarshipDraftPage",
  "PublishScholarshipRequest",
  "AiExtractionRequest",
  "AiEvidenceVerificationStatus",
  "AiTokenUsage",
  "AiExtractionEvidence",
  "AiExtractedScholarshipDraft",
  "AiExtractionStatus",
  "AiExtractionResult",
  "IngestionJobRequest",
  "IngestionJobStatus",
  "IngestionJob",
  "IngestionJobPage",
  "IngestionScheduleState",
  "UpsertIngestionScheduleRequest",
  "IngestionSchedule",
  "IngestionDashboardCostMetrics",
  "IngestionDashboard",
  "DiscoverySourceType",
  "DiscoveryRunStatus",
  "DiscoveryRelevanceBand",
  "DiscoveryCandidateStatus",
  "DiscoveryDeduplicationOutcome",
  "CreateDiscoverySourceRequest",
  "UpdateDiscoverySourceRequest",
  "DiscoverySource",
  "StartDiscoveryRunRequest",
  "DiscoveryRun",
  "DiscoveryCandidateDocument",
  "DiscoveryCandidate",
  "DiscoveryCandidatePage",
  "DiscoveryDecisionRequest",
  "DiscoveryIngestRequest",
  "DiscoveryDashboard",
  "OrganizationPlan",
  "OrganizationPlanCatalog",
  "SubscriptionRequest",
  "RequestSubscriptionChange",
  "DecideSubscriptionRequest",
  "OrganizationCampaignStatus",
  "OrganizationCampaign",
  "UpsertOrganizationCampaignRequest",
  "AdminOverviewResponse",
  "PasswordResetRequest",
  "PasswordResetConfirmRequest",
  "UpdateUserStatusRequest",
  "CreateOfficialSourceRequest",
  "OrganizationProfilePage",
  "FieldViolation",
  "OrganizationType",
  "SupportedLanguage",
  "EligibilityVerdictLabel",
  "LegacyBillingCycle",
  "LegacySubscriptionStatus",
  "EvaluatorPermissionLevel",
  "OrganizationVerificationStatus",
  "SourceReliabilityStatus",
  "InvitationStatus",
  "DuplicateResolutionAction",
  "DuplicateCandidateStatus",
  "NotificationCategory",
  "AuditActionType",
  "IngestionFetchStrategy",
  "IngestionPreviewRequest",
  "IngestionPreviewResponse",
  "DocumentType",
  "DocumentExtractionStatus",
  "DocumentKindHint",
  "DocumentPreviewRequest",
  "DocumentTextSegment",
  "ExtractedDocumentTable",
  "DocumentExtractionMetadata",
  "DocumentPreviewResponse",
  "IngestionSourcePolicy",
  "UpdateIngestionSourcePolicyRequest",
  "ScholarshipSortBy",
  "AiExtractionLanguage",
  "AiConfidenceLabel",
  "PlanBillingCycle",
  "SubscriptionRequestStatus",
  "AppliedCriteriaSummary",
  "HypotheticalStudentProfile",
  "SimulateEligibilityRequest",
  "ChangeOrganizationPlanRequest",
  "UpdateSourceReliabilityRequest",
  "ResolveDuplicateRequest",
  "VerifyOrganizationRequest",
  "VerifyEmailRequest",
  "EmailVerificationResponse",
  "ResendVerificationRequest",
  "GenericAcceptedResponse",
  "SwitchWorkspaceRequest",
  "WorkspaceSwitchResponse",
  "UpdateUserRolesRequest",
  "OrganizationMemberRole",
  "OrganizationMembershipStatus",
  "OrganizationMembershipSummary",
  "OrganizationMembership",
  "AddOrganizationMemberRequest",
  "UpdateOrganizationMemberRequest",
  "PartnershipRequestStatus",
  "PartnershipDocumentType",
  "PartnershipRequestDocument",
  "PartnershipRequest",
  "CreatePartnershipRequestDraft",
  "UpdatePartnershipRequestDraft",
  "StartPartnershipReviewRequest",
  "PartnershipRequestMoreInfoRequest",
  "ApprovePartnershipRequest",
  "PartnershipDecisionReasonRequest",
  "PartnershipRequestPage",
  "AuditActorRole",
  "AuditTargetType",
] as const;

export type OpenApiSchemaName = (typeof OPENAPI_CONTRACT_SCHEMA_NAMES)[number];

export type OpenApiUserRole = "USER" | "STUDENT" | "ORGANIZATION" | "CURATOR" | "ADMIN";

export type OpenApiAcademicLevel = "Baccalauréat" | "BTS" | "DUT" | "HND" | "Licence" | "Master" | "Doctorat" | "Formation professionnelle" | "Formation complémentaire";

export type OpenApiStudyDomain = "Informatique & Systèmes" | "Génie Civil & Infrastructures" | "Santé & Sciences Biomédicales" | "Agronomie & Environnement" | "Économie, Gestion & Finance" | "Droit & Sciences Politiques" | "Énergies Renouvelables & Mines" | "Sciences de l’Éducation" | "Tous domaines";

export type OpenApiFundingType = "Bourse complète (Frais + Vie + Transport)" | "Exonération des frais de scolarité" | "Allocation mensuelle de subsistance" | "Cofinancement / Bourse partielle" | "Bourse de recherche & mobilité";

export type OpenApiGradingScale = "SUR_20" | "GPA_4" | "POURCENTAGE_100";

export type OpenApiLanguageLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2" | "Natif";

export type OpenApiCurationStatus = "VERIFIED" | "PENDING_REVIEW" | "REJECTED" | "ARCHIVED";

export type OpenApiScholarshipStatus = "OPEN" | "CLOSING_SOON" | "EXPIRED" | "DRAFT";

export type OpenApiEligibilityGlobalVerdict = "POTENTIALLY_COMPATIBLE" | "TO_COMPLETE" | "TO_VERIFY" | "INCOMPATIBLE";

export type OpenApiCriterionEvaluationStatus = "SATISFIED" | "NOT_SATISFIED" | "MISSING_INFO" | "AMBIGUOUS_TO_VERIFY";

export type OpenApiPlanTierId = "STUDENT_FREE" | "ORG_DISCOVERY" | "ORG_PRO" | "ORG_PREMIUM" | "ORG_SINGLE_CAMPAIGN";

export type OpenApiApplicationStatus = "Candidature reçue" | "En cours d’examen" | "Présélectionnée" | "Retenue" | "Non retenue";

export type OpenApiUserAccount = {
  id: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  emailVerifiedAt: (string) | null;
  grantedRoles: OpenApiUserRole[];
  availableWorkspaces: OpenApiUserRole[];
  activeWorkspace: OpenApiUserRole;
  activeOrganizationId: (string) | null;
  studentProfileId: (string) | null;
  organizationMemberships: OpenApiOrganizationMembershipSummary[];
  active: boolean;
  createdAt: string;
  role?: OpenApiUserRole;
  linkedEntityId?: (string) | null;
};

export type OpenApiRegisterAccountRequest = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
  privacyNoticeAcknowledged: boolean;
};

export type OpenApiStudentProfileActivationResponse = {
  studentProfileId: string;
  newlyActivated: boolean;
  user: OpenApiUserAccount;
};

export type OpenApiRegisterStudentRequest = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
  privacyNoticeAcknowledged: boolean;
  nationality?: string;
  residenceCountry?: string;
  highestDiplomaObtained?: OpenApiAcademicLevel;
  currentStudyLevel?: OpenApiAcademicLevel;
  targetStudyLevel?: OpenApiAcademicLevel;
  studyDomain?: OpenApiStudyDomain;
};

export type OpenApiLoginRequest = {
  email: string;
  password: string;
};

export type OpenApiAuthResponse = {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: OpenApiUserAccount;
};

export type OpenApiLanguageSkill = {
  language: OpenApiSupportedLanguage;
  level: OpenApiLanguageLevel;
  certification?: (string) | null;
};

export type OpenApiStudentProfile = {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  birthYear?: number;
  isMinor: (boolean) | null;
  guardianConsentVerified?: (boolean) | null;
  nationality: (string) | null;
  residenceCountry: (string) | null;
  city?: string;
  highestDiplomaObtained?: (OpenApiAcademicLevel) | null;
  highestDiplomaName?: string;
  currentStudyLevel?: (OpenApiAcademicLevel) | null;
  targetStudyLevel?: (OpenApiAcademicLevel) | null;
  studyDomain?: (OpenApiStudyDomain) | null;
  currentInstitution?: string;
  academicYear?: string;
  averageGrade?: (number) | null;
  gradingScale?: (OpenApiGradingScale) | null;
  normalizedGradeOut20?: (number) | null;
  languages: OpenApiLanguageSkill[];
  preferredDestinationCountries: string[];
  preferredFundingTypes: OpenApiFundingType[];
  institutionalVisibilityEnabled: boolean;
  visibilityConsentDate?: (string) | null;
  allowAcademicScoreSharing: boolean;
  savedScholarshipIds: string[];
  updatedAt: string;
  academicRecords?: OpenApiAcademicRecord[];
  profileCompletion?: OpenApiProfileCompletion;
  visibilityConsentAt?: (string) | null;
  visibilityRevokedAt?: (string) | null;
};

export type OpenApiUpdateStudentProfileRequest = {
  firstName: string;
  lastName: string;
  nationality: string;
  residenceCountry: string;
  city?: string;
  birthYear?: number;
  highestDiplomaObtained?: OpenApiAcademicLevel;
  highestDiplomaName?: string;
  currentStudyLevel?: OpenApiAcademicLevel;
  targetStudyLevel?: OpenApiAcademicLevel;
  studyDomain?: OpenApiStudyDomain;
  currentInstitution?: string;
  academicYear?: string;
  averageGrade?: (number) | null;
  gradingScale?: OpenApiGradingScale;
  languages?: OpenApiLanguageSkill[];
  preferredDestinationCountries?: string[];
  preferredFundingTypes?: OpenApiFundingType[];
};

export type OpenApiPrivacyConsentUpdateRequest = {
  institutionalVisibilityEnabled: boolean;
  allowAcademicScoreSharing?: boolean;
};

export type OpenApiScholarshipCriteria = {
  eligibleNationalities: string[];
  requiredResidenceCountries: string[];
  requiredDiplomaObtained: OpenApiAcademicLevel[];
  allowedCurrentLevels?: OpenApiAcademicLevel[];
  targetStudyLevels: OpenApiAcademicLevel[];
  eligibleDomains: OpenApiStudyDomain[];
  minGradeOut20?: (number) | null;
  maxAge?: (number) | null;
  requiredLanguage?: (OpenApiSupportedLanguage) | null;
  minLanguageLevel?: OpenApiLanguageLevel;
  requiresLanguageCertification: boolean;
  specificConditions?: string[];
  preferentialCriteria?: string[];
};

export type OpenApiModificationRecord = {
  id: string;
  date: string;
  actorName: string;
  actorRole: OpenApiUserRole;
  summary: string;
};

export type OpenApiScholarship = {
  id: string;
  code: string;
  title: string;
  organizationId: (string) | null;
  organizationName: string;
  organizationType: (OpenApiOrganizationType) | null;
  hostCountry: string;
  fundingType: OpenApiFundingType;
  financialSummary: string;
  deadline: string;
  startDate: string;
  durationMonths: number;
  slotsAvailable?: (number) | null;
  description: string;
  benefits: string[];
  requiredDocuments: string[];
  criteria: OpenApiScholarshipCriteria;
  isDemoData?: boolean;
  sourceName: string;
  sourceUrl: string;
  retrievedAt: string;
  lastVerifiedAt?: (string) | null;
  verifiedByCurator?: (string) | null;
  curationStatus: OpenApiCurationStatus;
  status: OpenApiScholarshipStatus;
  modificationHistory: OpenApiModificationRecord[];
  duplicateSuspectOfId?: (string) | null;
  publicationStatus?: OpenApiPublicationStatus;
  acquisitionChannel?: OpenApiScholarshipAcquisitionChannel;
  applicationUrl?: (string) | null;
  createdBy?: string;
  updatedAt?: string;
};

export type OpenApiUpsertScholarshipRequest = {
  title: string;
  hostCountry: string;
  fundingType: OpenApiFundingType;
  financialSummary: string;
  deadline: string;
  startDate: string;
  durationMonths: number;
  slotsAvailable?: number;
  description: string;
  benefits: string[];
  requiredDocuments: string[];
  criteria: OpenApiScholarshipCriteria;
  sourceName: string;
  sourceUrl: string;
};

export type OpenApiCriterionEvaluationItem = {
  id: string;
  label: string;
  isMandatory: boolean;
  expectedValue: string;
  studentValue: string;
  status: OpenApiCriterionEvaluationStatus;
  explanation: string;
  missingFieldKey?: (string) | null;
  ruleCode?: string;
  blocking?: boolean;
  recommendedAction?: (string) | null;
};

export type OpenApiEligibilityReport = {
  scholarshipId: string;
  studentId: string;
  evaluatedAt: string;
  verdict: OpenApiEligibilityGlobalVerdict;
  verdictLabel: OpenApiEligibilityVerdictLabel;
  summaryExplanation: string;
  legalDisclaimer: string;
  satisfiedCount: number;
  totalMandatoryCount: number;
  items: OpenApiCriterionEvaluationItem[];
  warnings: string[];
  ruleSetVersion?: string;
  compatibilityScore?: number;
  dataCompletenessRate?: number;
};

export type OpenApiEvaluatedScholarshipItem = {
  scholarship: OpenApiScholarship;
  report: OpenApiEligibilityReport;
  savedAt?: (string) | null;
};

export type OpenApiRecommendationItem = {
  scholarship: OpenApiScholarship;
  report: OpenApiEligibilityReport;
  reasons: string[];
  preferenceScore: number;
  recommendationScore?: number;
  saved?: boolean;
};

export type OpenApiRecommendationsResponse = {
  appliedCriteriaSummary: OpenApiAppliedCriteriaSummary;
  strongMatches: OpenApiRecommendationItem[];
  toCompleteOrVerify: OpenApiRecommendationItem[];
  algorithmVersion?: string;
  evaluatedAt?: string;
  coldStart?: boolean;
  totalCandidatesEvaluated?: number;
};

export type OpenApiAnonymizedCandidateProfile = {
  studentId: string;
  anonymizedCode: string;
  highestDiplomaObtained: OpenApiAcademicLevel;
  currentStudyLevel: OpenApiAcademicLevel;
  targetStudyLevel: OpenApiAcademicLevel;
  studyDomain: OpenApiStudyDomain;
  nationality: string;
  residenceCountry: string;
  normalizedGradeOut20?: (number) | null;
  languages: OpenApiLanguageSkill[];
  candidatePublicId?: string;
};

export type OpenApiInvitation = {
  id: string;
  organizationId: string;
  organizationName: string;
  scholarshipId: string;
  scholarshipTitle: string;
  studentId: string;
  studentAnonymizedCode: string;
  studentDisplayName?: (string) | null;
  message: string;
  sentAt: string;
  respondedAt?: (string) | null;
  status: OpenApiInvitationStatus;
  studentResponseNote?: (string) | null;
  consentToShareDossier: boolean;
};

export type OpenApiSendInvitationRequest = {
  studentId: string;
  scholarshipId: string;
  message: string;
  candidatePublicId?: string;
};

export type OpenApiRespondInvitationRequest = {
  accept: boolean;
  note?: string;
  consentToShareDossier?: boolean;
};

export type OpenApiApplicationRecord = {
  id: string;
  referenceCode: string;
  scholarshipId: string;
  scholarshipTitle: string;
  organizationId: string;
  organizationName: string;
  studentId: string;
  studentName: string;
  studentHighestDiploma: OpenApiAcademicLevel;
  studentCurrentLevel: OpenApiAcademicLevel;
  studentTargetLevel: OpenApiAcademicLevel;
  studentDomain: OpenApiStudyDomain;
  studentGradeOut20?: (number) | null;
  studentNationality: string;
  submittedAt: string;
  updatedAt: string;
  status: OpenApiApplicationStatus;
  evaluatorNotes: string;
  evaluatorScoreOut100?: (number) | null;
  decisionRecordedAt?: (string) | null;
  decisionJustification?: (string) | null;
  originatedFromInvitationId?: (string) | null;
};

export type OpenApiSubmitApplicationRequest = {
  scholarshipId: string;
  motivationNote?: string;
};

export type OpenApiEvaluateApplicationRequest = {
  status: OpenApiApplicationStatus;
  evaluatorNotes?: string;
  evaluatorScoreOut100?: number;
  decisionJustification?: string;
};

export type OpenApiEvaluatorMember = {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  permissionLevel: OpenApiEvaluatorPermissionLevel;
  active: boolean;
};

export type OpenApiAddEvaluatorRequest = {
  name: string;
  email: string;
  roleTitle: string;
  permissionLevel: OpenApiEvaluatorPermissionLevel;
};

export type OpenApiOrganizationProfile = {
  id: string;
  userId?: (string) | null;
  officialName: string;
  type: OpenApiOrganizationType;
  country: string;
  address?: string;
  website?: string;
  contactEmail: string;
  contactPersonName: string;
  contactPersonRole?: string;
  description?: string;
  registrationNumber: string;
  isVerified: boolean;
  verificationStatus: OpenApiOrganizationVerificationStatus;
  verifiedAt?: (string) | null;
  activePlan: OpenApiPlanTierId;
  evaluators: OpenApiEvaluatorMember[];
  members: OpenApiOrganizationMembership[];
};

export type OpenApiUpdateOrganizationProfileRequest = {
  officialName?: string;
  address?: string;
  website?: string;
  contactEmail?: string;
  contactPersonName?: string;
  contactPersonRole?: string;
  description?: string;
};

export type OpenApiCommercialSubscription = {
  id: string;
  organizationId: string;
  organizationName: string;
  planId: OpenApiPlanTierId;
  planName: string;
  amountFcfa: number;
  billingCycle: OpenApiLegacyBillingCycle;
  status: OpenApiLegacySubscriptionStatus;
  startedAt: string;
  nextRenewalAt?: (string) | null;
};

export type OpenApiCurateScholarshipRequest = {
  curationStatus: OpenApiCurationStatus;
  summaryNote?: string;
  updatedFields?: OpenApiUpdateScholarshipDraftRequest;
};

export type OpenApiOfficialSource = {
  id: string;
  name: string;
  institutionType: string;
  country: string;
  officialUrl: string;
  reliabilityStatus: OpenApiSourceReliabilityStatus;
  lastCheckedAt: string;
  activeAnnouncementsCount: number;
  notes: string;
};

export type OpenApiDuplicateCandidate = {
  id: string;
  primaryScholarshipId: string;
  duplicateScholarshipId: string;
  similarityScore: number;
  detectedReasons: string[];
  status: OpenApiDuplicateCandidateStatus;
};

export type OpenApiAppNotification = {
  id: string;
  userId: string;
  role: OpenApiUserRole;
  category: OpenApiNotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  linkTo: string;
};

export type OpenApiAuditLogEntry = {
  id: string;
  occurredAt: string;
  actorUserId?: (string) | null;
  actorName: string;
  actorRole: OpenApiAuditActorRole;
  actorRolesSnapshot?: (string) | null;
  actionType: OpenApiAuditActionType;
  targetType: OpenApiAuditTargetType;
  targetId: string;
  targetLabel: string;
  previousState?: (string) | null;
  newState?: (string) | null;
  reason?: (string) | null;
  details: string;
  correlationId?: (string) | null;
};

export type OpenApiApiError = {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  code?: string;
  traceId?: string;
  validationErrors?: OpenApiFieldViolation[];
};

export type OpenApiPublicationStatus = "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "ARCHIVED";

export type OpenApiScholarshipAcquisitionChannel = "ADMIN_MANUAL" | "ORGANIZATION_SUBMISSION" | "AUTOMATED_IMPORT" | "AI_ASSISTED";

export type OpenApiAcademicRecord = {
  id: string;
  diplomaLevel: OpenApiAcademicLevel;
  diplomaName: string;
  institutionName: string;
  institutionCountry?: string;
  obtained: boolean;
  completionYear?: number;
  gradingScale?: OpenApiGradingScale;
  grade?: (number) | null;
  normalizedGradeOut20?: (number) | null;
  officialEquivalenceVerified?: boolean;
  notes?: string;
};

export type OpenApiUpsertAcademicRecordRequest = {
  diplomaLevel: OpenApiAcademicLevel;
  diplomaName: string;
  institutionName: string;
  institutionCountry?: string;
  obtained: boolean;
  completionYear?: number;
  gradingScale?: OpenApiGradingScale;
  grade?: (number) | null;
  notes?: string;
};

export type OpenApiProfileCompletion = {
  percentage: number;
  missingFields: string[];
  readyForEligibility: boolean;
  instructions?: string[];
};

export type OpenApiStudentPreferences = {
  preferredDestinationCountries: string[];
  preferredFundingTypes: OpenApiFundingType[];
  preferredStudyDomains?: OpenApiStudyDomain[];
  alertNewScholarships?: boolean;
  alertDeadlines?: boolean;
};

export type OpenApiUpdateStudentPreferencesRequest = {
  preferredDestinationCountries?: string[];
  preferredFundingTypes?: OpenApiFundingType[];
  preferredStudyDomains?: OpenApiStudyDomain[];
  alertNewScholarships?: boolean;
  alertDeadlines?: boolean;
};

export type OpenApiStudentDashboardResponse = {
  displayName: string;
  recommendations: OpenApiRecommendationItem[];
  favoriteCount: number;
  unreadInvitationCount: number;
  unreadNotificationCount: number;
  upcomingDeadlines?: OpenApiScholarship[];
  profileCompletion: OpenApiProfileCompletion;
};

export type OpenApiPageInfo = {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type OpenApiScholarshipPage = {
  content: OpenApiScholarship[];
  page: OpenApiPageInfo;
};

export type OpenApiCreateScholarshipDraftRequest = {
  title?: string;
  issuerOrganizationId?: string;
  issuerOrganizationName?: string;
  organizationType?: OpenApiOrganizationType;
  hostCountry?: string;
  fundingType?: OpenApiFundingType;
  financialSummary?: string;
  deadline?: (string) | null;
  startDate?: (string) | null;
  durationMonths?: (number) | null;
  slotsAvailable?: (number) | null;
  description?: string;
  benefits?: string[];
  requiredDocuments?: string[];
  criteria?: OpenApiScholarshipCriteria;
  sourceName?: string;
  sourceUrl?: string;
  applicationUrl?: string;
  internalNotes?: string;
};

export type OpenApiUpdateScholarshipDraftRequest = OpenApiCreateScholarshipDraftRequest;

export type OpenApiScholarshipDraft = {
  id: string;
  title?: (string) | null;
  publicationStatus: OpenApiPublicationStatus;
  curationStatus?: OpenApiCurationStatus;
  lastVerifiedAt?: (string) | null;
  verifiedByCurator?: (string) | null;
  acquisitionChannel: OpenApiScholarshipAcquisitionChannel;
  issuerOrganizationId?: (string) | null;
  issuerOrganizationName?: (string) | null;
  hostCountry?: (string) | null;
  fundingType?: OpenApiFundingType;
  financialSummary?: (string) | null;
  deadline?: (string) | null;
  startDate?: (string) | null;
  durationMonths?: (number) | null;
  description?: (string) | null;
  benefits?: string[];
  requiredDocuments?: string[];
  criteria?: OpenApiScholarshipCriteria;
  sourceName?: (string) | null;
  sourceUrl?: (string) | null;
  applicationUrl?: (string) | null;
  missingPublicationFields?: string[];
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
  version: number;
};

export type OpenApiScholarshipDraftPage = {
  content: OpenApiScholarshipDraft[];
  page: OpenApiPageInfo;
};

export type OpenApiPublishScholarshipRequest = {
  expectedVersion?: number;
  editorialNote?: string;
  acknowledgeSourceVerified?: boolean;
};

export type OpenApiAiExtractionRequest = {
  sourceText?: string;
  sourceUrl?: string;
  sourceName?: string;
  language?: OpenApiAiExtractionLanguage;
  idempotencyKey?: string;
};

export type OpenApiAiEvidenceVerificationStatus = "VERIFIED_EXACT" | "VERIFIED_NORMALIZED" | "UNVERIFIED_EXCERPT" | "AMBIGUOUS" | "CONFLICTING" | "MISSING";

export type OpenApiAiTokenUsage = {
  promptTokens?: (number) | null;
  outputTokens?: (number) | null;
  totalTokens?: (number) | null;
};

export type OpenApiAiExtractionEvidence = {
  field: string;
  sourceUrl?: (string) | null;
  excerpt: string;
  extractedValue?: (string) | null;
  sourceLocation?: (string) | null;
  extractionStatus?: OpenApiAiEvidenceVerificationStatus;
  warnings?: string[];
  confidenceLabel?: OpenApiAiConfidenceLabel;
};

export type OpenApiAiExtractedScholarshipDraft = {
  title?: (string) | null;
  issuerOrganizationName?: (string) | null;
  organizationType?: (OpenApiOrganizationType) | null;
  hostCountry?: (string) | null;
  targetStudyLevels?: OpenApiAcademicLevel[];
  fundingType?: OpenApiFundingType;
  deadline?: (string) | null;
  startDate?: (string) | null;
  durationMonths?: (number) | null;
  benefits?: string[];
  requiredDocuments?: string[];
  criteria?: OpenApiScholarshipCriteria;
  financialSummary?: (string) | null;
  description?: (string) | null;
  sourceUrl?: (string) | null;
  applicationUrl?: (string) | null;
};

export type OpenApiAiExtractionStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";

export type OpenApiAiExtractionResult = {
  extractionId: string;
  status: OpenApiAiExtractionStatus;
  draft?: OpenApiAiExtractedScholarshipDraft;
  evidence?: OpenApiAiExtractionEvidence[];
  missingFields?: string[];
  warnings?: string[];
  model?: string;
  promptVersion?: string;
  contentHash?: (string) | null;
  cached?: boolean;
  tokenUsage?: OpenApiAiTokenUsage;
  createdAt: string;
  completedAt?: (string) | null;
  requiresHumanReview: boolean;
};

export type OpenApiIngestionJobRequest = {
  sourceIds?: string[];
  targetUrls?: string[];
  query?: string;
  maxAnnouncements?: number;
  dryRun?: boolean;
  triggerAiExtraction?: boolean;
  autoCreateDraft?: boolean;
};

export type OpenApiIngestionJobStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "PARTIALLY_COMPLETED" | "FAILED" | "CANCELLED";

export type OpenApiIngestionJob = {
  jobId: string;
  status: OpenApiIngestionJobStatus;
  requestedBy?: string;
  createdAt: string;
  startedAt?: (string) | null;
  completedAt?: (string) | null;
  scannedCount?: number;
  importedDraftCount: number;
  duplicateCount?: number;
  failedCount: number;
  warnings?: string[];
  dryRun?: boolean;
  triggerAiExtraction?: boolean;
  aiExtractionIds?: string[];
  createdDraftIds?: string[];
};

export type OpenApiIngestionJobPage = {
  content: OpenApiIngestionJob[];
  page: OpenApiPageInfo;
};

export type OpenApiIngestionScheduleState = "PAUSED" | "ACTIVE" | "BACKOFF" | "SUSPENDED";

export type OpenApiUpsertIngestionScheduleRequest = {
  enabled: boolean;
  cronExpression: string;
  timezone: string;
  watchedUrls?: string[];
  maxDocumentsPerRun?: number;
  aiExtractionEnabled?: boolean;
  autoCreateDraft?: boolean;
  maxAiCallsPerRun?: number;
  dailyAiBudgetUsd?: number;
  maxConsecutiveFailures?: number;
};

export type OpenApiIngestionSchedule = {
  id: string;
  officialSourceId: string;
  sourceName: string;
  enabled: boolean;
  state: OpenApiIngestionScheduleState;
  cronExpression: string;
  timezone: string;
  watchedUrls: string[];
  maxDocumentsPerRun: number;
  aiExtractionEnabled: boolean;
  autoCreateDraft: boolean;
  maxAiCallsPerRun: number;
  dailyAiBudgetUsd: number;
  consecutiveFailures: number;
  maxConsecutiveFailures: number;
  nextRunAt?: (string) | null;
  lastRunAt?: (string) | null;
  lastOutcome?: (string) | null;
  backoffUntil?: (string) | null;
  updatedAt: string;
};

export type OpenApiIngestionDashboardCostMetrics = {
  measuredTotalTokensToday: number;
  estimatedSavedTokensTotal: number;
  estimatedCostTodayUsd: number;
  configuredDailyBudgetUsd: number;
  remainingDailyBudgetUsd: number;
};

export type OpenApiIngestionDashboard = {
  schedulerGloballyEnabled: boolean;
  ingestionMode: string;
  aiMode: string;
  watchedSourcesCount: number;
  activeSchedulesCount: number;
  suspendedSchedulesCount: number;
  runningJobsCount: number;
  succeededJobsCount: number;
  failedJobsCount: number;
  modifiedDocumentsCount: number;
  duplicatesAvoidedCount: number;
  draftsCreatedCount: number;
  nextScheduledRunAt?: (string) | null;
  lastRunAt?: (string) | null;
  costMetrics: OpenApiIngestionDashboardCostMetrics;
  generatedAt: string;
};

export type OpenApiDiscoverySourceType = "HTML_CATALOG" | "RSS" | "ATOM" | "SITEMAP_XML" | "PUBLIC_API";

export type OpenApiDiscoveryRunStatus = "RUNNING" | "COMPLETED" | "PARTIALLY_COMPLETED" | "FAILED";

export type OpenApiDiscoveryRelevanceBand = "HIGH_RELEVANCE" | "REVIEW_REQUIRED" | "LOW_RELEVANCE";

export type OpenApiDiscoveryCandidateStatus = "DISCOVERED" | "CLASSIFIED" | "REVIEW_REQUIRED" | "ACCEPTED" | "DUPLICATE" | "REJECTED" | "QUEUED_FOR_INGESTION" | "INGESTED" | "FAILED";

export type OpenApiDiscoveryDeduplicationOutcome = "NEW" | "KNOWN" | "NEW_EDITION" | "MODIFIED" | "PROBABLE_DUPLICATE" | "CONFIRMED_DUPLICATE";

export type OpenApiCreateDiscoverySourceRequest = {
  officialSourceId: string;
  name: string;
  discoveryType: OpenApiDiscoverySourceType;
  entryUrl: string;
  enabled?: boolean;
  maxDepth?: number;
  maxPagesPerRun?: number;
  maxCandidatesPerRun?: number;
  selectorConfig?: Record<string, string>;
};

export type OpenApiUpdateDiscoverySourceRequest = {
  name?: string;
  enabled?: boolean;
  maxDepth?: number;
  maxPagesPerRun?: number;
  maxCandidatesPerRun?: number;
  selectorConfig?: Record<string, string>;
};

export type OpenApiDiscoverySource = {
  id: string;
  officialSourceId: string;
  name: string;
  discoveryType: OpenApiDiscoverySourceType;
  entryUrl: string;
  enabled: boolean;
  maxDepth: number;
  maxPagesPerRun: number;
  maxCandidatesPerRun: number;
  selectorConfig?: Record<string, string>;
  updatedAt: string;
};

export type OpenApiStartDiscoveryRunRequest = {
  discoverySourceId: string;
};

export type OpenApiDiscoveryRun = {
  id: string;
  discoverySourceId: string;
  status: OpenApiDiscoveryRunStatus;
  pagesScanned: number;
  linksAnalyzed: number;
  newCandidatesCount: number;
  knownCandidatesCount: number;
  duplicatesCount: number;
  lowRelevanceCount: number;
  errorsCount: number;
  warnings: string[];
  startedAt: string;
  finishedAt?: (string) | null;
};

export type OpenApiDiscoveryCandidateDocument = {
  id: string;
  documentUrl: string;
  documentType: string;
  linkLabel?: (string) | null;
  contentSha256?: (string) | null;
};

export type OpenApiDiscoveryCandidate = {
  id: string;
  discoverySourceId: string;
  officialSourceId: string;
  discoveryRunId?: (string) | null;
  canonicalUrl: string;
  externalId?: (string) | null;
  title: string;
  summary?: (string) | null;
  detectedLanguage?: (string) | null;
  publishedAt?: (string) | null;
  detectedDeadline?: (string) | null;
  campaignYear?: (number) | null;
  contentSha256?: (string) | null;
  discoveryScore: number;
  relevanceBand: OpenApiDiscoveryRelevanceBand;
  discoveryStatus: OpenApiDiscoveryCandidateStatus;
  deduplicationOutcome: OpenApiDiscoveryDeduplicationOutcome;
  algorithmVersion: string;
  positiveFactors: string[];
  negativeFactors: string[];
  classificationReasons: string[];
  attachedDocuments: OpenApiDiscoveryCandidateDocument[];
  ingestionJobId?: (string) | null;
  reviewNote?: (string) | null;
  firstSeenAt: string;
  lastSeenAt: string;
};

export type OpenApiDiscoveryCandidatePage = {
  content: OpenApiDiscoveryCandidate[];
  page: OpenApiPageInfo;
};

export type OpenApiDiscoveryDecisionRequest = {
  note?: string;
};

export type OpenApiDiscoveryIngestRequest = {
  triggerAiExtraction?: boolean;
  autoCreateDraft?: boolean;
};

export type OpenApiDiscoveryDashboard = {
  discoveryMode: string;
  configuredSourcesCount: number;
  enabledSourcesCount: number;
  totalRunsCount: number;
  totalLinksAnalyzed: number;
  newCandidatesCount: number;
  reviewRequiredCount: number;
  acceptedCandidatesCount: number;
  duplicateCandidatesCount: number;
  rejectedCandidatesCount: number;
  ingestedCandidatesCount: number;
  discoveredDocumentsCount: number;
  estimatedGeminiCallsAvoided: number;
  estimatedSavedTokensTotal: number;
  lastRunAt?: (string) | null;
  generatedAt: string;
};

export type OpenApiOrganizationPlan = {
  id: OpenApiPlanTierId;
  displayName: string;
  priceFcfa: number;
  billingCycle: OpenApiPlanBillingCycle;
  features: string[];
  studentFree: boolean;
  illustrativePricing?: boolean;
};

export type OpenApiOrganizationPlanCatalog = {
  plans: OpenApiOrganizationPlan[];
  studentEssentialFeaturesAreFree: boolean;
  disclaimer?: string;
};

export type OpenApiSubscriptionRequest = {
  id: string;
  organizationId: string;
  requestedPlan: OpenApiPlanTierId;
  status: OpenApiSubscriptionRequestStatus;
  requestedAt: string;
  decidedAt?: (string) | null;
  activationConfirmed?: boolean;
};

export type OpenApiRequestSubscriptionChange = {
  planId: OpenApiPlanTierId;
  requestNote?: string;
};

export type OpenApiDecideSubscriptionRequest = {
  approve: boolean;
  reason?: string;
  paymentConfirmed?: boolean;
};

export type OpenApiOrganizationCampaignStatus = "DRAFT" | "PENDING_REVIEW" | "ACTIVE" | "CLOSED" | "ARCHIVED";

export type OpenApiOrganizationCampaign = {
  id: string;
  scholarshipId: string;
  organizationId: string;
  title: string;
  status: OpenApiOrganizationCampaignStatus;
  applicationDeadline?: (string) | null;
  slotsAvailable?: number;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
};

export type OpenApiUpsertOrganizationCampaignRequest = {
  scholarshipId: string;
  title: string;
  applicationDeadline?: (string) | null;
  slotsAvailable?: number;
  notes?: string;
};

export type OpenApiAdminOverviewResponse = {
  totalUsers: number;
  totalPublishedScholarships: number;
  pendingReviewScholarships: number;
  pendingOrganizationVerifications: number;
  activeIngestionJobs?: number;
  totalOrganizations?: number;
};

export type OpenApiPasswordResetRequest = {
  email: string;
};

export type OpenApiPasswordResetConfirmRequest = {
  token: string;
  newPassword: string;
};

export type OpenApiUpdateUserStatusRequest = {
  active: boolean;
};

export type OpenApiCreateOfficialSourceRequest = {
  name: string;
  country: string;
  officialUrl: string;
  institutionType?: string;
  notes?: string;
};

export type OpenApiOrganizationProfilePage = {
  content: OpenApiOrganizationProfile[];
  page: OpenApiPageInfo;
};

export type OpenApiFieldViolation = {
  field: string;
  reason: string;
};

export type OpenApiOrganizationType = "Université" | "Ministère" | "Fondation" | "Ambassade" | "Coopération internationale" | "Entreprise" | "ONG";

export type OpenApiSupportedLanguage = "Français" | "Anglais" | "Allemand" | "Espagnol" | "Mandarin";

export type OpenApiEligibilityVerdictLabel = "Potentiellement compatible" | "À compléter" | "À vérifier" | "Incompatible";

export type OpenApiLegacyBillingCycle = "Mensuel" | "Campagne ponctuelle" | "Gratuit";

export type OpenApiLegacySubscriptionStatus = "ACTIF_SIMULE" | "EN_ATTENTE_SIMULE" | "EXPIRE";

export type OpenApiEvaluatorPermissionLevel = "LECTURE_SEULE" | "EVALUATION_DOSSIERS" | "DECISION_FINALE";

export type OpenApiOrganizationVerificationStatus = "VERIFIED" | "PENDING" | "SUSPENDED" | "REJECTED";

export type OpenApiSourceReliabilityStatus = "FIABLE" | "A_SURVEILLER" | "SUSPECTE";

export type OpenApiInvitationStatus = "PENDING" | "ACCEPTED" | "DECLINED";

export type OpenApiDuplicateResolutionAction = "MERGED_ARCHIVED" | "DISMISSED";

export type OpenApiDuplicateCandidateStatus = "PENDING" | "MERGED_ARCHIVED" | "DISMISSED";

export type OpenApiNotificationCategory = "DEADLINE" | "INVITATION" | "NEW_SCHOLARSHIP" | "CURATION" | "SYSTEM";

export type OpenApiAuditActionType = "CURATION_DECISION" | "ORG_VERIFICATION" | "PRIVACY_CONSENT" | "CAMPAIGN_PUBLISHED" | "AWARD_DECISION" | "ACCOUNT_STATUS" | "EMAIL_VERIFIED" | "PASSWORD_RESET" | "REFRESH_TOKEN_REUSE_DETECTED" | "AUTH_LOGOUT" | "WORKSPACE_SWITCHED" | "SESSION_REVOKED" | "PARTNERSHIP_SUBMITTED" | "PARTNERSHIP_REVIEW_STARTED" | "PARTNERSHIP_MORE_INFO_REQUESTED" | "PARTNERSHIP_APPROVED" | "PARTNERSHIP_REJECTED" | "PARTNERSHIP_DOCUMENT_ACCESSED" | "USER_ROLE_CHANGED" | "ORG_MEMBERSHIP_CHANGED" | "SCHOLARSHIP_SUBMITTED_FOR_REVIEW" | "SCHOLARSHIP_PUBLISHED" | "SCHOLARSHIP_ARCHIVED" | "OFFICIAL_SOURCE_UPDATED" | "DUPLICATE_RESOLVED" | "AI_EXTRACTION_COMPLETED" | "AI_DRAFT_CREATED" | "INGESTION_PREVIEW_FETCHED" | "INGESTION_SOURCE_POLICY_UPDATED" | "INGESTION_JOB_STARTED" | "INGESTION_JOB_COMPLETED" | "INGESTION_JOB_FAILED";

export type OpenApiIngestionFetchStrategy = "HTTP_HTML" | "PDF_DIRECT" | "API_RSS";

export type OpenApiIngestionPreviewRequest = {
  url: string;
  languageHint?: ("fr" | "en" | "de" | "es") | null;
};

export type OpenApiIngestionPreviewResponse = {
  requestedUrl: string;
  canonicalUrl: string;
  finalUrl: string;
  title?: (string) | null;
  description?: (string) | null;
  cleanedText: string;
  detectedLanguage?: (string) | null;
  metadata?: Record<string, string>;
  applicationLinks: string[];
  pdfLinks: string[];
  contentSha256: string;
  fetchedAt: string;
  httpStatus: number;
  contentType: string;
  bytesDownloaded: number;
  duplicateDetected?: (boolean) | null;
  warnings: string[];
};

export type OpenApiDocumentType = "PDF" | "DOCX";

export type OpenApiDocumentExtractionStatus = "EXTRACTED" | "PARTIAL" | "OCR_REQUIRED" | "EMPTY";

export type OpenApiDocumentKindHint = "REGULATION" | "PROGRAM_DESCRIPTION" | "APPLICATION_FORM" | "GUIDELINES" | "UNKNOWN";

export type OpenApiDocumentPreviewRequest = {
  url: string;
  languageHint?: ("fr" | "en" | "de" | "es") | null;
};

export type OpenApiDocumentTextSegment = {
  sourceLocation: string;
  pageNumber?: (number) | null;
  sectionTitle?: (string) | null;
  text: string;
};

export type OpenApiExtractedDocumentTable = {
  tableIndex: number;
  sourceLocation: string;
  headers: string[];
  rows: string[][];
};

export type OpenApiDocumentExtractionMetadata = {
  parserName: string;
  parserVersion: string;
  originalFileName?: (string) | null;
  rawWireBytes: number;
  decompressedBytes: number;
  extractionDurationMs: number;
};

export type OpenApiDocumentPreviewResponse = {
  requestedUrl: string;
  canonicalUrl: string;
  finalUrl: string;
  documentType: OpenApiDocumentType;
  mimeType: string;
  fileSizeBytes: number;
  pageCount?: (number) | null;
  detectedLanguage?: (string) | null;
  documentKindHint: OpenApiDocumentKindHint;
  extractionStatus: OpenApiDocumentExtractionStatus;
  requiresOcr: boolean;
  requiresHumanReview: boolean;
  extractedText: string;
  cleanedText: string;
  segments: OpenApiDocumentTextSegment[];
  extractedTables: OpenApiExtractedDocumentTable[];
  applicationLinks: string[];
  pdfLinks: string[];
  binarySha256: string;
  contentSha256: string;
  fetchedAt: string;
  httpStatus: number;
  metadata: OpenApiDocumentExtractionMetadata;
  warnings: string[];
};

export type OpenApiIngestionSourcePolicy = {
  id: string;
  officialSourceId: string;
  sourceName?: (string) | null;
  normalizedHost: string;
  collectionEnabled: boolean;
  allowedPathPrefixes?: string[];
  fetchStrategy: OpenApiIngestionFetchStrategy;
  respectRobotsTxt: boolean;
  minRequestIntervalMs: number;
  scheduleCron?: (string) | null;
  updatedAt?: (string) | null;
};

export type OpenApiUpdateIngestionSourcePolicyRequest = {
  collectionEnabled?: boolean;
  allowedPathPrefixes?: string[];
  fetchStrategy?: OpenApiIngestionFetchStrategy;
  respectRobotsTxt?: boolean;
  minRequestIntervalMs?: number;
};

export type OpenApiScholarshipSortBy = "DEADLINE_ASC" | "MIN_GRADE_ASC" | "RECENTLY_VERIFIED";

export type OpenApiAiExtractionLanguage = "fr" | "en" | "de" | "es";

export type OpenApiAiConfidenceLabel = "HIGH" | "MEDIUM" | "LOW";

export type OpenApiPlanBillingCycle = "MONTHLY" | "SINGLE_CAMPAIGN" | "FREE";

export type OpenApiSubscriptionRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export type OpenApiAppliedCriteriaSummary = {
  highestDiplomaObtained?: (OpenApiAcademicLevel) | null;
  targetStudyLevel?: (OpenApiAcademicLevel) | null;
  studyDomain?: (OpenApiStudyDomain) | null;
  preferredDestinationCountries?: string[];
};

export type OpenApiHypotheticalStudentProfile = {
  firstName?: (string) | null;
  lastName?: (string) | null;
  nationality?: (string) | null;
  residenceCountry?: (string) | null;
  city?: (string) | null;
  birthYear?: (number) | null;
  highestDiplomaObtained?: OpenApiAcademicLevel;
  highestDiplomaName?: (string) | null;
  currentStudyLevel?: OpenApiAcademicLevel;
  targetStudyLevel?: OpenApiAcademicLevel;
  studyDomain?: OpenApiStudyDomain;
  currentInstitution?: (string) | null;
  academicYear?: (string) | null;
  averageGrade?: (number) | null;
  gradingScale?: OpenApiGradingScale;
  languages?: OpenApiLanguageSkill[];
  preferredDestinationCountries?: string[];
  preferredFundingTypes?: OpenApiFundingType[];
};

export type OpenApiSimulateEligibilityRequest = {
  scholarshipId: string;
  studentProfile: OpenApiHypotheticalStudentProfile;
};

export type OpenApiChangeOrganizationPlanRequest = {
  planId: OpenApiPlanTierId;
};

export type OpenApiUpdateSourceReliabilityRequest = {
  reliabilityStatus: OpenApiSourceReliabilityStatus;
  notes?: string;
};

export type OpenApiResolveDuplicateRequest = {
  action: OpenApiDuplicateResolutionAction;
};

export type OpenApiVerifyOrganizationRequest = {
  verificationStatus: OpenApiOrganizationVerificationStatus;
  reason?: (string) | null;
};

export type OpenApiVerifyEmailRequest = {
  token: string;
};

export type OpenApiEmailVerificationResponse = {
  verified: boolean;
  emailVerifiedAt: string;
  message: string;
};

export type OpenApiResendVerificationRequest = {
  email: string;
};

export type OpenApiGenericAcceptedResponse = {
  message: string;
};

export type OpenApiSwitchWorkspaceRequest = {
  targetRole: OpenApiUserRole;
  organizationId?: (string) | null;
};

export type OpenApiWorkspaceSwitchResponse = {
  activeWorkspace: OpenApiUserRole;
  activeOrganizationId: (string) | null;
  user: OpenApiUserAccount;
};

export type OpenApiUpdateUserRolesRequest = {
  grantedRoles: OpenApiUserRole[];
  reason: string;
};

export type OpenApiOrganizationMemberRole = "OWNER" | "ORG_ADMIN" | "MANAGER" | "EVALUATOR";

export type OpenApiOrganizationMembershipStatus = "INVITED" | "ACTIVE" | "SUSPENDED" | "REVOKED";

export type OpenApiOrganizationMembershipSummary = {
  organizationId: string;
  organizationName: string;
  memberRole: OpenApiOrganizationMemberRole;
  status: OpenApiOrganizationMembershipStatus;
};

export type OpenApiOrganizationMembership = {
  id: string;
  organizationId: string;
  userId: string;
  fullName: string;
  email: string;
  jobTitle?: (string) | null;
  memberRole: OpenApiOrganizationMemberRole;
  permissionLevel?: (OpenApiEvaluatorPermissionLevel) | null;
  status: OpenApiOrganizationMembershipStatus;
  invitedByUserId?: (string) | null;
  joinedAt?: (string) | null;
  createdAt: string;
};

export type OpenApiAddOrganizationMemberRequest = {
  email: string;
  memberRole: OpenApiOrganizationMemberRole;
  jobTitle?: string;
  permissionLevel?: OpenApiEvaluatorPermissionLevel;
};

export type OpenApiUpdateOrganizationMemberRequest = {
  memberRole?: OpenApiOrganizationMemberRole;
  permissionLevel?: OpenApiEvaluatorPermissionLevel;
  status?: OpenApiOrganizationMembershipStatus;
  jobTitle?: string;
  reason?: string;
};

export type OpenApiPartnershipRequestStatus = "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "MORE_INFO_REQUIRED" | "APPROVED" | "REJECTED";

export type OpenApiPartnershipDocumentType = "REGISTRATION_CERTIFICATE" | "MANDATE_LETTER" | "IDENTITY_PROOF" | "OFFICIAL_STATUTES" | "OTHER";

export type OpenApiPartnershipRequestDocument = {
  id: string;
  partnershipRequestId: string;
  documentType: OpenApiPartnershipDocumentType;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  checksumSha256: string;
  uploadedAt: string;
};

export type OpenApiPartnershipRequest = {
  id: string;
  applicantUserId: string;
  status: OpenApiPartnershipRequestStatus;
  officialName?: (string) | null;
  organizationType?: (OpenApiOrganizationType) | null;
  country?: (string) | null;
  city?: (string) | null;
  address?: (string) | null;
  registrationNumber?: (string) | null;
  website?: (string) | null;
  officialEmail?: (string) | null;
  phoneNumber?: (string) | null;
  description?: (string) | null;
  applicantJobTitle?: (string) | null;
  mandateJustification?: (string) | null;
  requestedInfoDetails?: (string) | null;
  requestedDocumentTypes?: OpenApiPartnershipDocumentType[];
  decisionReason?: (string) | null;
  decidedByAdminId?: (string) | null;
  createdOrganizationId?: (string) | null;
  documents: OpenApiPartnershipRequestDocument[];
  submissionCount: number;
  createdAt: string;
  updatedAt: string;
  submittedAt?: (string) | null;
  decidedAt?: (string) | null;
};

export type OpenApiCreatePartnershipRequestDraft = {
  officialName?: string;
  organizationType?: OpenApiOrganizationType;
  country?: string;
  city?: string;
  address?: string;
  registrationNumber?: string;
  website?: string;
  officialEmail?: string;
  phoneNumber?: string;
  description?: string;
  applicantJobTitle?: string;
  mandateJustification?: string;
};

export type OpenApiUpdatePartnershipRequestDraft = {
  officialName?: string;
  organizationType?: OpenApiOrganizationType;
  country?: string;
  city?: string;
  address?: string;
  registrationNumber?: string;
  website?: string;
  officialEmail?: string;
  phoneNumber?: string;
  description?: string;
  applicantJobTitle?: string;
  mandateJustification?: string;
};

export type OpenApiStartPartnershipReviewRequest = {
  note?: string;
};

export type OpenApiPartnershipRequestMoreInfoRequest = {
  reason: string;
  requestedDocumentTypes?: OpenApiPartnershipDocumentType[];
};

export type OpenApiApprovePartnershipRequest = {
  decisionNote?: string;
  existingOrganizationId?: (string) | null;
};

export type OpenApiPartnershipDecisionReasonRequest = {
  reason: string;
};

export type OpenApiPartnershipRequestPage = {
  content: OpenApiPartnershipRequest[];
  page: OpenApiPageInfo;
};

export type OpenApiAuditActorRole = "USER" | "STUDENT" | "ORGANIZATION" | "CURATOR" | "ADMIN" | "SYSTEM";

export type OpenApiAuditTargetType = "USER" | "ORGANIZATION" | "ORGANIZATION_MEMBERSHIP" | "PARTNERSHIP_REQUEST" | "PARTNERSHIP_DOCUMENT" | "SCHOLARSHIP" | "APPLICATION" | "SYSTEM";

export interface OpenApiContractOperationMeta {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';
  path: string;
  operationId: string;
  tag: string;
  requiredRoles: readonly string[];
  publicEndpoint: boolean;
}

export const OPENAPI_CONTRACT_OPERATIONS: readonly OpenApiContractOperationMeta[] = [
  { method: "POST", path: "/auth/register", operationId: "registerAccount", tag: "Auth", requiredRoles: [], publicEndpoint: true },
  { method: "POST", path: "/auth/register/student", operationId: "registerStudent", tag: "Auth", requiredRoles: [], publicEndpoint: true },
  { method: "POST", path: "/auth/login", operationId: "loginUser", tag: "Auth", requiredRoles: [], publicEndpoint: true },
  { method: "GET", path: "/auth/me", operationId: "getCurrentUser", tag: "Auth", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/scholarships", operationId: "searchScholarships", tag: "Scholarships", requiredRoles: [], publicEndpoint: true },
  { method: "GET", path: "/scholarships/{scholarshipId}", operationId: "getScholarshipById", tag: "Scholarships", requiredRoles: [], publicEndpoint: true },
  { method: "GET", path: "/students/me/profile", operationId: "getMyStudentProfile", tag: "Students", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "PUT", path: "/students/me/profile", operationId: "updateMyStudentProfile", tag: "Students", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "POST", path: "/students/me/profile/activate", operationId: "activateStudentProfile", tag: "Students", requiredRoles: ["USER","STUDENT"], publicEndpoint: false },
  { method: "PATCH", path: "/students/me/privacy", operationId: "updateStudentPrivacyConsent", tag: "Students", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/students/me/favorites", operationId: "getMyFavoriteScholarships", tag: "StudentDiscovery", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "POST", path: "/students/me/favorites/{scholarshipId}", operationId: "addFavoriteScholarship", tag: "StudentDiscovery", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "DELETE", path: "/students/me/favorites/{scholarshipId}", operationId: "removeFavoriteScholarship", tag: "StudentDiscovery", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/students/me/recommendations", operationId: "getMyRecommendations", tag: "StudentDiscovery", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/eligibility/evaluate/{scholarshipId}", operationId: "evaluateEligibilityForCurrentStudent", tag: "Eligibility", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "POST", path: "/eligibility/simulate", operationId: "simulateEligibility", tag: "Eligibility", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/students/me/invitations", operationId: "getMyStudentInvitations", tag: "Invitations & Applications", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "POST", path: "/students/me/invitations/{invitationId}/respond", operationId: "respondToInvitation", tag: "Invitations & Applications", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/students/me/applications", operationId: "getMyApplications", tag: "Invitations & Applications", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "POST", path: "/students/me/applications", operationId: "submitApplication", tag: "Invitations & Applications", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/notifications", operationId: "getMyNotifications", tag: "Invitations & Applications", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "PATCH", path: "/notifications/{notificationId}/read", operationId: "markNotificationRead", tag: "Invitations & Applications", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/notifications/read-all", operationId: "markAllNotificationsRead", tag: "Invitations & Applications", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me", operationId: "getMyOrganizationProfile", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "PUT", path: "/organizations/me", operationId: "updateMyOrganizationProfile", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/scholarships", operationId: "getOrganizationScholarships", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "POST", path: "/organizations/me/scholarships", operationId: "createOrganizationScholarship", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/scholarships/{scholarshipId}", operationId: "getOrganizationScholarship", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "PUT", path: "/organizations/me/scholarships/{scholarshipId}", operationId: "updateOrganizationScholarship", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/talent-pool", operationId: "searchAnonymizedTalentPool", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/invitations", operationId: "getOrganizationSentInvitations", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "POST", path: "/organizations/me/invitations", operationId: "sendInvitationToStudent", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/applications", operationId: "getOrganizationApplications", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "PATCH", path: "/organizations/me/applications/{applicationId}/evaluate", operationId: "evaluateApplication", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "POST", path: "/organizations/me/evaluators", operationId: "addOrganizationEvaluator", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/subscription", operationId: "getOrganizationSubscription", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "PUT", path: "/organizations/me/subscription", operationId: "changeOrganizationPlan", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/curation/scholarships/{scholarshipId}", operationId: "getCurationScholarship", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "PATCH", path: "/curation/scholarships/{scholarshipId}", operationId: "curateScholarship", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/curation/sources", operationId: "getOfficialSources", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/curation/sources", operationId: "createOfficialSource", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/curation/sources/{sourceId}", operationId: "getOfficialSourceById", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "PATCH", path: "/curation/sources/{sourceId}", operationId: "updateSourceReliability", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/curation/duplicates", operationId: "getDuplicateCandidates", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/curation/duplicates/{duplicateId}/resolve", operationId: "resolveDuplicateCandidate", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/users", operationId: "listAllUsers", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "PATCH", path: "/admin/users/{userId}/status", operationId: "toggleUserActiveStatus", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "PATCH", path: "/admin/organizations/{organizationId}/verify", operationId: "verifyOrganizationAccount", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/audit-logs", operationId: "getAuditLogs", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/auth/refresh", operationId: "refreshSession", tag: "Auth", requiredRoles: [], publicEndpoint: true },
  { method: "POST", path: "/auth/logout", operationId: "logoutUser", tag: "Auth", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/auth/password/forgot", operationId: "requestPasswordReset", tag: "Auth", requiredRoles: [], publicEndpoint: true },
  { method: "POST", path: "/auth/password/reset", operationId: "resetPassword", tag: "Auth", requiredRoles: [], publicEndpoint: true },
  { method: "GET", path: "/students/me/dashboard", operationId: "getMyStudentDashboard", tag: "Dashboard", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/students/me/profile/completion", operationId: "getMyProfileCompletion", tag: "Students", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/students/me/academic-records", operationId: "getMyAcademicRecords", tag: "AcademicRecords", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "POST", path: "/students/me/academic-records", operationId: "createMyAcademicRecord", tag: "AcademicRecords", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "PATCH", path: "/students/me/academic-records/{recordId}", operationId: "updateMyAcademicRecord", tag: "AcademicRecords", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "DELETE", path: "/students/me/academic-records/{recordId}", operationId: "removeMyAcademicRecord", tag: "AcademicRecords", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/students/me/preferences", operationId: "getMyStudentPreferences", tag: "Students", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "PUT", path: "/students/me/preferences", operationId: "updateMyStudentPreferences", tag: "Students", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/students/me/applications/{applicationId}", operationId: "getMyApplicationById", tag: "Invitations & Applications", requiredRoles: ["STUDENT"], publicEndpoint: false },
  { method: "GET", path: "/scholarships/search", operationId: "searchScholarshipsPage", tag: "Scholarships", requiredRoles: [], publicEndpoint: true },
  { method: "GET", path: "/public/plans", operationId: "getPublicOrganizationPlans", tag: "Plans", requiredRoles: [], publicEndpoint: true },
  { method: "GET", path: "/admin/overview", operationId: "getAdminOverview", tag: "Dashboard", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/scholarships", operationId: "listAdminScholarships", tag: "AdminScholarships", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/scholarships", operationId: "createAdminScholarshipDraft", tag: "AdminScholarships", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/scholarships/{scholarshipId}", operationId: "getAdminScholarshipDraft", tag: "AdminScholarships", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "PATCH", path: "/admin/scholarships/{scholarshipId}", operationId: "updateAdminScholarshipDraft", tag: "AdminScholarships", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/scholarships/{scholarshipId}/submit-review", operationId: "submitAdminScholarshipForReview", tag: "AdminScholarships", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/scholarships/{scholarshipId}/publish", operationId: "publishAdminScholarship", tag: "AdminScholarships", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/scholarships/{scholarshipId}/archive", operationId: "archiveAdminScholarship", tag: "AdminScholarships", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/ai/scholarships/extract", operationId: "extractScholarshipWithGemini", tag: "AI", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/admin/ai/extractions/{extractionId}", operationId: "getAiExtraction", tag: "AI", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/ai/extractions/{extractionId}/create-draft", operationId: "createDraftFromAiExtraction", tag: "AI", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/ingestion/preview", operationId: "previewIngestionUrl", tag: "Ingestion", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/ingestion/documents/preview", operationId: "previewIngestionDocument", tag: "Ingestion", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/admin/ingestion/sources", operationId: "listIngestionSourcePolicies", tag: "Ingestion", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "PATCH", path: "/admin/ingestion/sources/{sourceId}", operationId: "updateIngestionSourcePolicy", tag: "Ingestion", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/ingestion/jobs", operationId: "listIngestionJobs", tag: "Ingestion", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/ingestion/jobs", operationId: "startIngestionJob", tag: "Ingestion", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/admin/ingestion/jobs/{jobId}", operationId: "getIngestionJob", tag: "Ingestion", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/admin/ingestion/schedules", operationId: "listIngestionSchedules", tag: "Ingestion", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "PUT", path: "/admin/ingestion/schedules/{sourceId}", operationId: "upsertIngestionSchedule", tag: "Ingestion", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/ingestion/schedules/{sourceId}/trigger", operationId: "triggerIngestionScheduleNow", tag: "Ingestion", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/ingestion/dashboard", operationId: "getIngestionDashboard", tag: "Ingestion", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/admin/discovery/sources", operationId: "listDiscoverySources", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/discovery/sources", operationId: "createDiscoverySource", tag: "Discovery", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "PATCH", path: "/admin/discovery/sources/{sourceId}", operationId: "updateDiscoverySource", tag: "Discovery", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/discovery/runs", operationId: "listDiscoveryRuns", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/discovery/runs", operationId: "startDiscoveryRun", tag: "Discovery", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/discovery/runs/{runId}", operationId: "getDiscoveryRun", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/admin/discovery/candidates", operationId: "listDiscoveryCandidates", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/admin/discovery/candidates/{candidateId}", operationId: "getDiscoveryCandidate", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/discovery/candidates/{candidateId}/accept", operationId: "acceptDiscoveryCandidate", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/discovery/candidates/{candidateId}/reject", operationId: "rejectDiscoveryCandidate", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "POST", path: "/admin/discovery/candidates/{candidateId}/ingest", operationId: "ingestDiscoveryCandidate", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/admin/discovery/dashboard", operationId: "getDiscoveryDashboard", tag: "Discovery", requiredRoles: ["ADMIN","CURATOR"], publicEndpoint: false },
  { method: "GET", path: "/curation/scholarships", operationId: "getCurationQueue", tag: "Curation", requiredRoles: ["CURATOR","ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/organizations/me/scholarships/{scholarshipId}/submit", operationId: "submitOrganizationScholarshipForCuration", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/campaigns", operationId: "getMyOrganizationCampaigns", tag: "Campaigns", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "POST", path: "/organizations/me/campaigns", operationId: "createOrganizationCampaign", tag: "Campaigns", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/campaigns/{campaignId}", operationId: "getOrganizationCampaign", tag: "Campaigns", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "PATCH", path: "/organizations/me/campaigns/{campaignId}", operationId: "updateOrganizationCampaign", tag: "Campaigns", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "POST", path: "/organizations/me/campaigns/{campaignId}/activate", operationId: "activateOrganizationCampaign", tag: "Campaigns", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/applications/{applicationId}", operationId: "getOrganizationApplicationById", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/talent-pool/{candidatePublicId}", operationId: "getPseudonymizedCandidateProfile", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/subscription/requests", operationId: "listOrganizationSubscriptionRequests", tag: "Plans", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "POST", path: "/organizations/me/subscription/requests", operationId: "requestOrganizationPlanChange", tag: "Plans", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "GET", path: "/admin/organizations", operationId: "listAdminOrganizations", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/subscription-requests", operationId: "listAdminSubscriptionRequests", tag: "Plans", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/subscription-requests/{requestId}/decide", operationId: "decideOrganizationSubscriptionRequest", tag: "Plans", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/auth/verify-email", operationId: "verifyEmail", tag: "Auth", requiredRoles: [], publicEndpoint: true },
  { method: "POST", path: "/auth/resend-verification", operationId: "resendVerificationEmail", tag: "Auth", requiredRoles: [], publicEndpoint: true },
  { method: "POST", path: "/auth/workspace/switch", operationId: "switchWorkspace", tag: "Auth", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "PUT", path: "/admin/users/{userId}/roles", operationId: "updateUserRoles", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/organizations/me/members", operationId: "listOrganizationMembers", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "POST", path: "/organizations/me/members", operationId: "addOrganizationMember", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "PATCH", path: "/organizations/me/members/{memberId}", operationId: "updateOrganizationMember", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "DELETE", path: "/organizations/me/members/{memberId}", operationId: "revokeOrganizationMember", tag: "Organizations", requiredRoles: ["ORGANIZATION"], publicEndpoint: false },
  { method: "POST", path: "/partnership-requests", operationId: "createPartnershipRequestDraft", tag: "PartnershipRequests", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/partnership-requests/me", operationId: "listMyPartnershipRequests", tag: "PartnershipRequests", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/partnership-requests/me/{requestId}", operationId: "getMyPartnershipRequest", tag: "PartnershipRequests", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "PUT", path: "/partnership-requests/me/{requestId}", operationId: "updateMyPartnershipRequestDraft", tag: "PartnershipRequests", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/partnership-requests/me/{requestId}/documents", operationId: "uploadPartnershipRequestDocument", tag: "PartnershipRequests", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/partnership-requests/me/{requestId}/documents/{documentId}/download", operationId: "downloadMyPartnershipDocument", tag: "PartnershipRequests", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "DELETE", path: "/partnership-requests/me/{requestId}/documents/{documentId}", operationId: "deleteMyPartnershipDocument", tag: "PartnershipRequests", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/partnership-requests/me/{requestId}/submit", operationId: "submitPartnershipRequest", tag: "PartnershipRequests", requiredRoles: ["USER","STUDENT","ORGANIZATION","CURATOR","ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/partnership-requests", operationId: "listAdminPartnershipRequests", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/partnership-requests/{requestId}", operationId: "getAdminPartnershipRequest", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "GET", path: "/admin/partnership-requests/{requestId}/documents/{documentId}/download", operationId: "downloadAdminPartnershipDocument", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/partnership-requests/{requestId}/review", operationId: "startPartnershipRequestReview", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/partnership-requests/{requestId}/request-more-info", operationId: "requestPartnershipMoreInfo", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/partnership-requests/{requestId}/approve", operationId: "approvePartnershipRequest", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
  { method: "POST", path: "/admin/partnership-requests/{requestId}/reject", operationId: "rejectPartnershipRequest", tag: "Admin", requiredRoles: ["ADMIN"], publicEndpoint: false },
] as const;
