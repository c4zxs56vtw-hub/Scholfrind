/**
 * Types et DTOs alignés sur le contrat canonique OpenAPI 3.0.3 :
 * contracts/openapi/scholarfind-api.yaml (version 1.2.15 — source unique de vérité)
 *
 * Les 175 schémas et 135 opérations sont générés de façon reproductible dans
 * `./openapi.generated` (`npm run openapi:types`) et ré-exportés ici.
 */

export * from './openapi.generated';

export type ApiUserRole = 'USER' | 'STUDENT' | 'ORGANIZATION' | 'CURATOR' | 'ADMIN';

export type ApiAcademicLevel =
  | 'Baccalauréat'
  | 'BTS'
  | 'DUT'
  | 'HND'
  | 'Licence'
  | 'Master'
  | 'Doctorat'
  | 'Formation professionnelle'
  | 'Formation complémentaire';

export type ApiStudyDomain =
  | 'Informatique & Systèmes'
  | 'Génie Civil & Infrastructures'
  | 'Santé & Sciences Biomédicales'
  | 'Agronomie & Environnement'
  | 'Économie, Gestion & Finance'
  | 'Droit & Sciences Politiques'
  | 'Énergies Renouvelables & Mines'
  | 'Sciences de l’Éducation'
  | 'Tous domaines';

export type ApiFundingType =
  | 'Bourse complète (Frais + Vie + Transport)'
  | 'Exonération des frais de scolarité'
  | 'Allocation mensuelle de subsistance'
  | 'Cofinancement / Bourse partielle'
  | 'Bourse de recherche & mobilité';

export type ApiGradingScale = 'SUR_20' | 'GPA_4' | 'POURCENTAGE_100';

export type ApiLanguageLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'Natif';

/**
 * Distinction stricte des 4 types de statuts du contrat OpenAPI 1.1 :
 * 1. ApiPublicationStatus : Cycle éditorial (DRAFT -> PENDING_REVIEW -> PUBLISHED -> ARCHIVED)
 * 2. ApiCurationStatus : Statut de validation documentaire (VERIFIED, PENDING_REVIEW, REJECTED, ARCHIVED)
 * 3. ApiScholarshipStatus : Disponibilité calendaire héritée (OPEN, CLOSING_SOON, EXPIRED, DRAFT)
 * 4. ApiEligibilityGlobalVerdict : Verdict déterministe d'éligibilité (4 valeurs)
 */
export type ApiPublicationStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'ARCHIVED';

export type ApiCurationStatus = 'VERIFIED' | 'PENDING_REVIEW' | 'REJECTED' | 'ARCHIVED';

export type ApiScholarshipStatus = 'OPEN' | 'CLOSING_SOON' | 'EXPIRED' | 'DRAFT';

export type ApiScholarshipAcquisitionChannel =
  | 'ADMIN_MANUAL'
  | 'AI_ASSISTED'
  | 'ORGANIZATION_SUBMISSION'
  | 'AUTOMATED_IMPORT';

export type ApiEligibilityGlobalVerdict =
  | 'POTENTIALLY_COMPATIBLE'
  | 'TO_COMPLETE'
  | 'TO_VERIFY'
  | 'INCOMPATIBLE';

export type ApiCriterionEvaluationStatus =
  | 'SATISFIED'
  | 'NOT_SATISFIED'
  | 'MISSING_INFO'
  | 'AMBIGUOUS_TO_VERIFY';

export type ApiPlanTierId =
  | 'STUDENT_FREE'
  | 'ORG_DISCOVERY'
  | 'ORG_PRO'
  | 'ORG_PREMIUM'
  | 'ORG_SINGLE_CAMPAIGN';

/**
 * Note d'audit : Sur le fil JSON OpenAPI 1.1, ApplicationStatus comporte 5 valeurs.
 * La valeur UI "Informations complémentaires demandées" est gérée par l'adaptateur.
 */
export type ApiApplicationStatus =
  | 'Candidature reçue'
  | 'En cours d’examen'
  | 'Présélectionnée'
  | 'Retenue'
  | 'Non retenue';

export type ApiOrganizationType =
  | 'Université'
  | 'Ministère'
  | 'Fondation'
  | 'Ambassade'
  | 'Coopération internationale'
  | 'Entreprise'
  | 'ONG';

export interface ApiFieldViolation {
  field: string;
  reason: string;
}

export interface ApiErrorDto {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  code?: string;
  traceId?: string;
  validationErrors?: ApiFieldViolation[];
}

export interface ApiPageInfo {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type ApiOrganizationMemberRole = 'OWNER' | 'ORG_ADMIN' | 'MANAGER' | 'EVALUATOR';

export type ApiOrganizationMembershipStatus = 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'REVOKED';

export type ApiEvaluatorPermissionLevel = 'LECTURE_SEULE' | 'EVALUATION_DOSSIERS' | 'DECISION_FINALE';

export interface ApiOrganizationMembershipSummaryDto {
  organizationId: string;
  organizationName: string;
  memberRole: ApiOrganizationMemberRole;
  status: ApiOrganizationMembershipStatus;
}

export interface ApiOrganizationMembershipDto {
  id: string;
  organizationId: string;
  userId: string;
  fullName: string;
  email: string;
  jobTitle?: string | null;
  memberRole: ApiOrganizationMemberRole;
  permissionLevel?: ApiEvaluatorPermissionLevel | null;
  status: ApiOrganizationMembershipStatus;
  invitedByUserId?: string | null;
  joinedAt?: string | null;
  createdAt: string;
}

export interface ApiAddOrganizationMemberRequest {
  email: string;
  memberRole: ApiOrganizationMemberRole;
  jobTitle?: string;
  permissionLevel?: ApiEvaluatorPermissionLevel;
}

export interface ApiUpdateOrganizationMemberRequest {
  memberRole?: ApiOrganizationMemberRole;
  permissionLevel?: ApiEvaluatorPermissionLevel;
  status?: ApiOrganizationMembershipStatus;
  jobTitle?: string;
  reason?: string;
}

export interface ApiUserAccountDto {
  id: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  /** Source de vérité contractuelle unique des rôles attribués par le backend */
  grantedRoles: ApiUserRole[];
  /** Espaces accessibles dans la session courante */
  availableWorkspaces: ApiUserRole[];
  /** Espace de travail actuellement actif */
  activeWorkspace: ApiUserRole;
  /** Identifiant de l'organisme actuellement sélectionné (nullable) */
  activeOrganizationId: string | null;
  /** Identifiant du profil étudiant associé (nullable) */
  studentProfileId: string | null;
  /** Appartenances résumées aux organismes partenaires */
  organizationMemberships: ApiOrganizationMembershipSummaryDto[];
  active: boolean;
  createdAt: string;
  /** @deprecated Dérivé côté serveur depuis `activeWorkspace` pour compatibilité transitoire uniquement */
  readonly role?: ApiUserRole;
  /** @deprecated Dérivé côté serveur depuis `activeOrganizationId` ou `studentProfileId` */
  readonly linkedEntityId?: string | null;
}

export interface ApiRegisterAccountRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
  privacyNoticeAcknowledged: boolean;
}

export interface ApiStudentProfileActivationResponse {
  studentProfileId: string;
  newlyActivated: boolean;
  user: ApiUserAccountDto;
}

export interface ApiRegisterStudentRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
  privacyNoticeAcknowledged: boolean;
  nationality?: string;
  residenceCountry?: string;
  highestDiplomaObtained?: ApiAcademicLevel;
  currentStudyLevel?: ApiAcademicLevel;
  targetStudyLevel?: ApiAcademicLevel;
  studyDomain?: ApiStudyDomain;
}

export interface ApiLoginRequest {
  email: string;
  password: string;
}

export interface ApiRefreshTokenRequest {
  refreshToken?: string;
}

export interface ApiAuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: ApiUserAccountDto;
}

export interface ApiPasswordResetRequest {
  email: string;
}

export interface ApiPasswordResetConfirmRequest {
  token: string;
  newPassword: string;
}

export interface ApiLanguageSkillDto {
  language: 'Français' | 'Anglais' | 'Allemand' | 'Espagnol' | 'Mandarin';
  level: ApiLanguageLevel;
  certification?: string | null;
}

export interface ApiAcademicRecordDto {
  id: string;
  diplomaLevel: ApiAcademicLevel;
  diplomaName: string;
  institutionName: string;
  institutionCountry?: string;
  obtained: boolean;
  completionYear?: number;
  gradingScale?: ApiGradingScale;
  grade?: number | null;
  normalizedGradeOut20?: number | null;
  officialEquivalenceVerified?: boolean;
  notes?: string;
}

export interface ApiUpsertAcademicRecordRequest {
  diplomaLevel: ApiAcademicLevel;
  diplomaName: string;
  institutionName: string;
  institutionCountry?: string;
  obtained: boolean;
  completionYear?: number;
  gradingScale?: ApiGradingScale;
  grade?: number | null;
  notes?: string;
}

export interface ApiProfileCompletionDto {
  percentage: number;
  missingFields: string[];
  readyForEligibility: boolean;
  instructions?: string[];
}

export interface ApiStudentPreferencesDto {
  preferredDestinationCountries: string[];
  preferredFundingTypes: ApiFundingType[];
  preferredStudyDomains?: ApiStudyDomain[];
  alertNewScholarships?: boolean;
  alertDeadlines?: boolean;
}

export interface ApiUpdateStudentPreferencesRequest {
  preferredDestinationCountries?: string[];
  preferredFundingTypes?: ApiFundingType[];
  preferredStudyDomains?: ApiStudyDomain[];
  alertNewScholarships?: boolean;
  alertDeadlines?: boolean;
}

export interface ApiStudentProfileDto {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  birthYear?: number | null;
  isMinor?: boolean | null;
  guardianConsentVerified?: boolean | null;
  nationality?: string | null;
  residenceCountry?: string | null;
  city?: string | null;
  // Supporte les profils incomplets à l'inscription sans inventer de faux diplômes
  highestDiplomaObtained: ApiAcademicLevel | '' | null;
  highestDiplomaName?: string;
  currentStudyLevel: ApiAcademicLevel | '' | null;
  targetStudyLevel: ApiAcademicLevel | '' | null;
  studyDomain: ApiStudyDomain | '' | null;
  currentInstitution?: string;
  academicYear?: string;
  averageGrade?: number | null;
  gradingScale: ApiGradingScale;
  normalizedGradeOut20?: number | null;
  languages: ApiLanguageSkillDto[];
  preferredDestinationCountries: string[];
  preferredFundingTypes: ApiFundingType[];
  institutionalVisibilityEnabled: boolean;
  visibilityConsentDate?: string | null;
  visibilityConsentAt?: string | null;
  visibilityRevokedAt?: string | null;
  allowAcademicScoreSharing: boolean;
  savedScholarshipIds: string[];
  updatedAt: string;
  academicRecords?: ApiAcademicRecordDto[];
  profileCompletion?: ApiProfileCompletionDto;
}

export interface ApiUpdateStudentProfileRequest {
  firstName: string;
  lastName: string;
  nationality: string;
  residenceCountry: string;
  city?: string;
  birthYear?: number;
  highestDiplomaObtained?: ApiAcademicLevel;
  highestDiplomaName?: string;
  currentStudyLevel?: ApiAcademicLevel;
  targetStudyLevel?: ApiAcademicLevel;
  studyDomain?: ApiStudyDomain;
  currentInstitution?: string;
  academicYear?: string;
  averageGrade?: number | null;
  gradingScale?: ApiGradingScale;
  languages?: ApiLanguageSkillDto[];
  preferredDestinationCountries?: string[];
  preferredFundingTypes?: ApiFundingType[];
}

export interface ApiPrivacyConsentUpdateRequest {
  institutionalVisibilityEnabled: boolean;
  allowAcademicScoreSharing?: boolean;
}

export interface ApiScholarshipCriteriaDto {
  eligibleNationalities: string[];
  requiredResidenceCountries: string[];
  requiredDiplomaObtained: ApiAcademicLevel[];
  allowedCurrentLevels?: ApiAcademicLevel[];
  targetStudyLevels: ApiAcademicLevel[];
  eligibleDomains: ApiStudyDomain[];
  minGradeOut20?: number | null;
  maxAge?: number | null;
  requiredLanguage?: 'Français' | 'Anglais' | 'Allemand' | 'Espagnol' | 'Mandarin' | null;
  minLanguageLevel?: ApiLanguageLevel;
  requiresLanguageCertification: boolean;
  specificConditions?: string[];
  preferentialCriteria?: string[];
}

export interface ApiModificationRecordDto {
  id: string;
  date: string;
  actorName: string;
  actorRole: ApiUserRole;
  summary: string;
}

export interface ApiScholarshipDto {
  id: string;
  code: string;
  title: string;
  organizationId: string;
  organizationName: string;
  organizationType: ApiOrganizationType;
  hostCountry: string;
  fundingType: ApiFundingType;
  financialSummary: string;
  deadline: string;
  startDate: string;
  durationMonths: number;
  slotsAvailable?: number | null;
  description: string;
  benefits: string[];
  requiredDocuments: string[];
  criteria: ApiScholarshipCriteriaDto;
  isDemoData?: boolean;
  sourceName: string;
  sourceUrl: string;
  retrievedAt: string;
  lastVerifiedAt?: string | null;
  verifiedByCurator?: string | null;
  curationStatus: ApiCurationStatus;
  status: ApiScholarshipStatus;
  modificationHistory: ApiModificationRecordDto[];
  duplicateSuspectOfId?: string | null;
  // Champs additifs v1.1
  publicationStatus?: ApiPublicationStatus;
  acquisitionChannel?: ApiScholarshipAcquisitionChannel;
  applicationUrl?: string | null;
  createdBy?: string;
  updatedAt?: string;
}

export interface ApiScholarshipPageDto {
  content: ApiScholarshipDto[];
  page: ApiPageInfo;
}

export interface ApiPublicScholarshipFilters {
  q?: string;
  targetLevel?: ApiAcademicLevel;
  requiredDiploma?: ApiAcademicLevel;
  domain?: ApiStudyDomain;
  hostCountry?: string;
  fundingType?: ApiFundingType;
  includeExpired?: boolean;
  onlyVerified?: boolean;
  sortBy?: 'DEADLINE_ASC' | 'MIN_GRADE_ASC' | 'RECENTLY_VERIFIED';
  page?: number;
  size?: number;
}

export interface ApiUpsertScholarshipRequest {
  title: string;
  hostCountry: string;
  fundingType: ApiFundingType;
  financialSummary: string;
  deadline: string;
  startDate: string;
  durationMonths: number;
  slotsAvailable?: number;
  description: string;
  benefits: string[];
  requiredDocuments: string[];
  criteria: ApiScholarshipCriteriaDto;
  sourceName: string;
  sourceUrl: string;
}

export interface ApiCreateScholarshipDraftRequest {
  title?: string;
  issuerOrganizationId?: string;
  issuerOrganizationName?: string;
  hostCountry?: string;
  fundingType?: ApiFundingType;
  financialSummary?: string;
  deadline?: string | null;
  startDate?: string | null;
  durationMonths?: number | null;
  description?: string;
  benefits?: string[];
  requiredDocuments?: string[];
  criteria?: ApiScholarshipCriteriaDto;
  sourceName?: string;
  sourceUrl?: string;
  applicationUrl?: string;
  internalNotes?: string;
}

export type ApiUpdateScholarshipDraftRequest = Partial<ApiCreateScholarshipDraftRequest>;

export interface ApiScholarshipDraftDto {
  id: string;
  title?: string | null;
  publicationStatus: ApiPublicationStatus;
  acquisitionChannel: ApiScholarshipAcquisitionChannel;
  issuerOrganizationId?: string | null;
  issuerOrganizationName?: string | null;
  hostCountry?: string | null;
  fundingType?: ApiFundingType;
  financialSummary?: string | null;
  deadline?: string | null;
  startDate?: string | null;
  durationMonths?: number | null;
  description?: string | null;
  benefits?: string[];
  requiredDocuments?: string[];
  criteria?: ApiScholarshipCriteriaDto;
  sourceName?: string | null;
  sourceUrl?: string | null;
  applicationUrl?: string | null;
  missingPublicationFields?: string[];
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
  version: number;
}

export interface ApiScholarshipDraftPageDto {
  content: ApiScholarshipDraftDto[];
  page: ApiPageInfo;
}

export interface ApiPublishScholarshipRequest {
  expectedVersion?: number;
  editorialNote?: string;
  acknowledgeSourceVerified?: boolean;
}

export interface ApiAiExtractionRequest {
  sourceText?: string;
  sourceUrl?: string;
  sourceName?: string;
  language?: 'fr' | 'en' | 'de' | 'es';
  idempotencyKey?: string;
}

export interface ApiAiExtractionEvidence {
  field: string;
  sourceUrl: string;
  excerpt: string;
  confidenceLabel?: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface ApiAiExtractedScholarshipDraft {
  title?: string | null;
  issuerOrganizationName?: string | null;
  hostCountry?: string | null;
  targetStudyLevels?: ApiAcademicLevel[];
  fundingType?: ApiFundingType;
  deadline?: string | null;
  criteria?: ApiScholarshipCriteriaDto;
  financialSummary?: string | null;
  description?: string | null;
  sourceUrl?: string | null;
}

export type ApiAiExtractionStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface ApiAiExtractionResultDto {
  extractionId: string;
  status: ApiAiExtractionStatus;
  draft?: ApiAiExtractedScholarshipDraft;
  evidence?: ApiAiExtractionEvidence[];
  missingFields?: string[];
  warnings?: string[];
  model?: string;
  promptVersion?: string;
  createdAt: string;
  completedAt?: string | null;
  requiresHumanReview: true;
}

export interface ApiIngestionJobRequest {
  sourceIds?: string[];
  query?: string;
  maxAnnouncements?: number;
  dryRun?: boolean;
}

export type ApiIngestionJobStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'PARTIALLY_COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export interface ApiIngestionJobDto {
  jobId: string;
  status: ApiIngestionJobStatus;
  requestedBy?: string;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  scannedCount?: number;
  importedDraftCount: number;
  duplicateCount?: number;
  failedCount: number;
  warnings?: string[];
  dryRun?: boolean;
}

export interface ApiIngestionJobPageDto {
  content: ApiIngestionJobDto[];
  page: ApiPageInfo;
}

export interface ApiCriterionEvaluationItemDto {
  id: string;
  label: string;
  isMandatory: boolean;
  expectedValue: string;
  studentValue: string;
  status: ApiCriterionEvaluationStatus;
  explanation: string;
  missingFieldKey?: string | null;
}

export interface ApiEligibilityReportDto {
  scholarshipId: string;
  studentId: string;
  evaluatedAt: string;
  verdict: ApiEligibilityGlobalVerdict;
  verdictLabel: 'Potentiellement compatible' | 'À compléter' | 'À vérifier' | 'Incompatible';
  summaryExplanation: string;
  legalDisclaimer: string;
  satisfiedCount: number;
  totalMandatoryCount: number;
  items: ApiCriterionEvaluationItemDto[];
  warnings: string[];
}

export interface ApiEvaluatedScholarshipItemDto {
  scholarship: ApiScholarshipDto;
  report: ApiEligibilityReportDto;
}

export interface ApiRecommendationItemDto {
  scholarship: ApiScholarshipDto;
  report: ApiEligibilityReportDto;
  reasons: string[];
  preferenceScore: number;
}

export interface ApiRecommendationsResponseDto {
  appliedCriteriaSummary: {
    highestDiplomaObtained?: ApiAcademicLevel;
    targetStudyLevel?: ApiAcademicLevel;
    studyDomain?: ApiStudyDomain;
    preferredDestinationCountries?: string[];
  };
  strongMatches: ApiRecommendationItemDto[];
  toCompleteOrVerify: ApiRecommendationItemDto[];
}

export interface ApiStudentDashboardResponseDto {
  displayName: string;
  recommendations: ApiRecommendationItemDto[];
  favoriteCount: number;
  unreadInvitationCount: number;
  unreadNotificationCount: number;
  upcomingDeadlines?: ApiScholarshipDto[];
  profileCompletion: ApiProfileCompletionDto;
}

export interface ApiAnonymizedCandidateProfileDto {
  /**
   * LEGACY property name: value MUST be a public opaque candidate token,
   * never an internal user/student DB id.
   */
  studentId: string;
  candidatePublicId?: string;
  anonymizedCode: string;
  highestDiplomaObtained: ApiAcademicLevel;
  currentStudyLevel: ApiAcademicLevel;
  targetStudyLevel: ApiAcademicLevel;
  studyDomain: ApiStudyDomain;
  nationality: string;
  residenceCountry: string;
  normalizedGradeOut20?: number | null;
  languages: ApiLanguageSkillDto[];
}

export interface ApiInvitationDto {
  id: string;
  organizationId: string;
  organizationName: string;
  scholarshipId: string;
  scholarshipTitle: string;
  studentId: string;
  studentAnonymizedCode: string;
  studentDisplayName?: string;
  message: string;
  sentAt: string;
  respondedAt?: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  studentResponseNote?: string | null;
  consentToShareDossier: boolean;
}

export interface ApiSendInvitationRequest {
  studentId: string;
  scholarshipId: string;
  message: string;
}

export interface ApiRespondInvitationRequest {
  accept: boolean;
  note?: string;
}

export interface ApiApplicationRecordDto {
  id: string;
  referenceCode: string;
  scholarshipId: string;
  scholarshipTitle: string;
  organizationId: string;
  organizationName: string;
  studentId: string;
  studentName: string;
  studentHighestDiploma: ApiAcademicLevel;
  studentCurrentLevel: ApiAcademicLevel;
  studentTargetLevel: ApiAcademicLevel;
  studentDomain: ApiStudyDomain;
  studentGradeOut20?: number | null;
  studentNationality: string;
  submittedAt: string;
  updatedAt: string;
  status: ApiApplicationStatus;
  evaluatorNotes: string;
  evaluatorScoreOut100?: number | null;
  decisionRecordedAt?: string | null;
  decisionJustification?: string | null;
  originatedFromInvitationId?: string | null;
}

export interface ApiSubmitApplicationRequest {
  scholarshipId: string;
  motivationNote?: string;
}

export interface ApiEvaluateApplicationRequest {
  status: ApiApplicationStatus;
  evaluatorNotes?: string;
  evaluatorScoreOut100?: number;
  decisionJustification?: string;
}

export interface ApiEvaluatorMemberDto {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  permissionLevel: 'LECTURE_SEULE' | 'EVALUATION_DOSSIERS' | 'DECISION_FINALE';
  active: boolean;
}

export interface ApiAddEvaluatorRequest {
  name: string;
  email: string;
  roleTitle: string;
  permissionLevel: 'LECTURE_SEULE' | 'EVALUATION_DOSSIERS' | 'DECISION_FINALE';
}

export interface ApiOrganizationProfileDto {
  id: string;
  /** @deprecated Dérivé du `OWNER` actif principal dans `members` */
  readonly userId?: string | null;
  officialName: string;
  type: ApiOrganizationType;
  country: string;
  address?: string;
  website?: string;
  contactEmail: string;
  contactPersonName: string;
  contactPersonRole?: string;
  description?: string;
  registrationNumber: string;
  isVerified: boolean;
  verificationStatus: 'VERIFIED' | 'PENDING' | 'SUSPENDED' | 'REJECTED';
  verifiedAt?: string | null;
  activePlan: ApiPlanTierId;
  /** @deprecated Projection en lecture seule des membres `EVALUATOR` issus de `members` */
  readonly evaluators: ApiEvaluatorMemberDto[];
  members: ApiOrganizationMembershipDto[];
}

export interface ApiUpdateOrganizationProfileRequest {
  officialName?: string;
  address?: string;
  website?: string;
  contactEmail?: string;
  contactPersonName?: string;
  contactPersonRole?: string;
  description?: string;
}

export type ApiOrganizationCampaignStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'ACTIVE'
  | 'CLOSED'
  | 'ARCHIVED';

export interface ApiOrganizationCampaignDto {
  id: string;
  scholarshipId: string;
  organizationId: string;
  title: string;
  status: ApiOrganizationCampaignStatus;
  applicationDeadline?: string | null;
  slotsAvailable?: number;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
}

export interface ApiUpsertOrganizationCampaignRequest {
  scholarshipId: string;
  title: string;
  applicationDeadline?: string | null;
  slotsAvailable?: number;
  notes?: string;
}

export interface ApiCommercialSubscriptionDto {
  id: string;
  organizationId: string;
  organizationName: string;
  planId: ApiPlanTierId;
  planName: string;
  amountFcfa: number;
  billingCycle: 'Mensuel' | 'Campagne ponctuelle' | 'Gratuit';
  status: 'ACTIF_SIMULE' | 'EN_ATTENTE_SIMULE' | 'EXPIRE';
  startedAt: string;
  nextRenewalAt?: string | null;
}

export interface ApiOrganizationPlanDto {
  id: ApiPlanTierId;
  displayName: string;
  priceFcfa: number;
  billingCycle: 'MONTHLY' | 'SINGLE_CAMPAIGN' | 'FREE';
  features: string[];
  studentFree: boolean;
  illustrativePricing?: boolean;
}

export interface ApiOrganizationPlanCatalogDto {
  plans: ApiOrganizationPlanDto[];
  studentEssentialFeaturesAreFree: true;
  disclaimer?: string;
}

export interface ApiSubscriptionRequestDto {
  id: string;
  organizationId: string;
  requestedPlan: ApiPlanTierId;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  requestedAt: string;
  decidedAt?: string | null;
  activationConfirmed?: boolean;
  requestNote?: string;
}

export interface ApiRequestSubscriptionChange {
  planId: ApiPlanTierId;
  requestNote?: string;
}

export interface ApiDecideSubscriptionRequest {
  approve: boolean;
  reason?: string;
  paymentConfirmed?: boolean;
}

export interface ApiCurateScholarshipRequest {
  curationStatus: ApiCurationStatus;
  summaryNote?: string;
  updatedFields?: ApiUpsertScholarshipRequest;
}

export interface ApiOfficialSourceDto {
  id: string;
  name: string;
  institutionType: string;
  country: string;
  officialUrl: string;
  reliabilityStatus: 'FIABLE' | 'A_SURVEILLER' | 'SUSPECTE';
  lastCheckedAt: string;
  activeAnnouncementsCount: number;
  notes: string;
}

export interface ApiCreateOfficialSourceRequest {
  name: string;
  country: string;
  officialUrl: string;
  institutionType?: string;
  notes?: string;
}

export interface ApiDuplicateCandidateDto {
  id: string;
  primaryScholarshipId: string;
  duplicateScholarshipId: string;
  similarityScore: number;
  detectedReasons: string[];
  status: 'PENDING' | 'MERGED_ARCHIVED' | 'DISMISSED';
}

export interface ApiAppNotificationDto {
  id: string;
  userId: string;
  role: ApiUserRole;
  category: 'DEADLINE' | 'INVITATION' | 'NEW_SCHOLARSHIP' | 'CURATION' | 'SYSTEM';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  linkTo: string;
}

export type ApiAuditActorRole = 'STUDENT' | 'ORGANIZATION' | 'CURATOR' | 'ADMIN' | 'SYSTEM';

export type ApiAuditActionType =
  | 'CURATION_DECISION'
  | 'ORG_VERIFICATION'
  | 'PRIVACY_CONSENT'
  | 'CAMPAIGN_PUBLISHED'
  | 'AWARD_DECISION'
  | 'ACCOUNT_STATUS'
  | 'EMAIL_VERIFIED'
  | 'PASSWORD_RESET'
  | 'REFRESH_TOKEN_REUSE_DETECTED'
  | 'AUTH_LOGOUT'
  | 'WORKSPACE_SWITCHED'
  | 'SESSION_REVOKED'
  | 'PARTNERSHIP_SUBMITTED'
  | 'PARTNERSHIP_REVIEW_STARTED'
  | 'PARTNERSHIP_MORE_INFO_REQUESTED'
  | 'PARTNERSHIP_APPROVED'
  | 'PARTNERSHIP_REJECTED'
  | 'PARTNERSHIP_DOCUMENT_ACCESSED'
  | 'USER_ROLE_CHANGED'
  | 'ORG_MEMBERSHIP_CHANGED'
  | 'SCHOLARSHIP_SUBMITTED_FOR_REVIEW'
  | 'SCHOLARSHIP_PUBLISHED'
  | 'SCHOLARSHIP_ARCHIVED'
  | 'OFFICIAL_SOURCE_UPDATED'
  | 'DUPLICATE_RESOLVED'
  | 'AI_EXTRACTION_COMPLETED'
  | 'AI_DRAFT_CREATED'
  | 'INGESTION_PREVIEW_FETCHED'
  | 'INGESTION_SOURCE_POLICY_UPDATED'
  | 'INGESTION_JOB_STARTED'
  | 'INGESTION_JOB_COMPLETED'
  | 'INGESTION_JOB_FAILED';

export type ApiAuditTargetType =
  | 'USER'
  | 'ORGANIZATION'
  | 'ORGANIZATION_MEMBERSHIP'
  | 'PARTNERSHIP_REQUEST'
  | 'PARTNERSHIP_DOCUMENT'
  | 'SCHOLARSHIP'
  | 'APPLICATION'
  | 'SYSTEM';

export interface ApiAuditLogEntryDto {
  id: string;
  occurredAt: string;
  actorUserId?: string | null;
  actorName: string;
  actorRole: ApiAuditActorRole;
  actorRolesSnapshot?: string | null;
  actionType: ApiAuditActionType;
  targetType: ApiAuditTargetType;
  targetId: string;
  targetLabel: string;
  previousState?: string | null;
  newState?: string | null;
  reason?: string | null;
  correlationId?: string | null;
  details: string;
}

export interface ApiAuditLogQueryFilters {
  actionType?: ApiAuditActionType;
  targetType?: ApiAuditTargetType;
  actorRole?: ApiAuditActorRole;
  actorUserId?: string;
  targetId?: string;
  correlationId?: string;
  page?: number;
  size?: number;
}

export interface ApiAdminOverviewResponseDto {
  totalUsers: number;
  totalPublishedScholarships: number;
  pendingReviewScholarships: number;
  pendingOrganizationVerifications: number;
  activeIngestionJobs?: number;
  totalOrganizations?: number;
}

// ============================================================================
// SCHÉMAS CANONIQUES OPENAPI 1.2.0 : VÉRIFICATION EMAIL, ESPACES, RÔLES & PARTENARIATS
// ============================================================================

export interface ApiVerifyEmailRequest {
  token: string;
}

export interface ApiEmailVerificationResponse {
  verified: boolean;
  emailVerifiedAt: string;
  message: string;
}

export interface ApiResendVerificationRequest {
  email: string;
}

export interface ApiGenericAcceptedResponse {
  message: string;
}

export interface ApiSwitchWorkspaceRequest {
  targetRole: ApiUserRole;
  organizationId?: string | null;
}

export interface ApiWorkspaceSwitchResponse {
  activeWorkspace: ApiUserRole;
  activeOrganizationId: string | null;
  user: ApiUserAccountDto;
}

export interface ApiUpdateUserRolesRequest {
  grantedRoles: ApiUserRole[];
  reason: string;
}

export type ApiPartnershipRequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'MORE_INFO_REQUIRED'
  | 'APPROVED'
  | 'REJECTED';

export type ApiPartnershipDocumentType =
  | 'REGISTRATION_CERTIFICATE'
  | 'MANDATE_LETTER'
  | 'IDENTITY_PROOF'
  | 'OFFICIAL_STATUTES'
  | 'OTHER';

export interface ApiPartnershipRequestDocumentDto {
  id: string;
  partnershipRequestId: string;
  documentType: ApiPartnershipDocumentType;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  checksumSha256: string;
  uploadedAt: string;
}

export interface ApiPartnershipRequestDto {
  id: string;
  applicantUserId: string;
  status: ApiPartnershipRequestStatus;
  officialName?: string | null;
  organizationType?: ApiOrganizationType | null;
  country?: string | null;
  city?: string | null;
  address?: string | null;
  registrationNumber?: string | null;
  website?: string | null;
  officialEmail?: string | null;
  phoneNumber?: string | null;
  description?: string | null;
  applicantJobTitle?: string | null;
  mandateJustification?: string | null;
  requestedInfoDetails?: string | null;
  requestedDocumentTypes?: ApiPartnershipDocumentType[];
  decisionReason?: string | null;
  decidedByAdminId?: string | null;
  createdOrganizationId?: string | null;
  documents: ApiPartnershipRequestDocumentDto[];
  submissionCount: number;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string | null;
  decidedAt?: string | null;
}

export interface ApiCreatePartnershipRequestDraft {
  officialName?: string;
  organizationType?: ApiOrganizationType;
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
}

export type ApiUpdatePartnershipRequestDraft = ApiCreatePartnershipRequestDraft;

export interface ApiStartPartnershipReviewRequest {
  note?: string;
}

export interface ApiPartnershipRequestMoreInfoRequest {
  reason: string;
  requestedDocumentTypes?: ApiPartnershipDocumentType[];
}

export interface ApiApprovePartnershipRequest {
  decisionNote?: string;
  existingOrganizationId?: string | null;
}

export interface ApiPartnershipDecisionReasonRequest {
  reason: string;
}

export interface ApiPartnershipRequestPageDto {
  content: ApiPartnershipRequestDto[];
  page: ApiPageInfo;
}

export interface ApiUploadPartnershipDocumentRequest {
  documentType: ApiPartnershipDocumentType;
  file: File | Blob;
  fileName?: string;
}

export interface ApiBinaryDocumentDownload {
  blob: Blob;
  contentType: string;
  fileName: string | null;
}
