import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  adaptApiAuditLogToUi,
  adaptApiPartnershipRequestToUi,
  adaptApiScholarshipDraftToUi,
  adaptApiStudentProfileToUi,
  adaptApiUserAccountToUi,
  adaptUiPartnerRequestToCreateDraft,
  mapApiPartnershipDocumentTypeToUi,
  mapUiPartnerDocumentCategoryToApi,
} from './adapters/openapiAdapters';
import {
  BACKEND_CAPABILITIES,
  getContractOperationsRegistry,
  UI_CONNECTED_CAPABILITIES,
} from './apiConfig';
import {
  buildRegisterGenericAccountRequest,
  buildRegisterStudentRequest,
  buildUpdateUserRolesRequest,
  getWorkspaceDisplayLabel,
  resolveDefaultWorkspacePathForRole,
  validateWorkspaceSwitch,
} from '../features/auth/authAndPartnerLogic';
import { parseContentDispositionFileName, ScholarFindApiError } from './httpClient';
import {
  OPENAPI_CONTRACT_OPERATIONS,
  OPENAPI_CONTRACT_SCHEMA_NAMES,
} from './openapi.generated';
import {
  adminApiService,
  authApiService,
  studentApiService,
} from './services/scholarfindServices';
import { INITIAL_USER_ACCOUNTS } from '../data/mockData';
import type {
  ApiAuditActionType,
  ApiPartnershipRequestStatus,
  ApiUserAccountDto,
  ApiUserRole,
} from './openapi.types';

const repoRoot = path.resolve(process.cwd());
const canonicalPath = path.join(repoRoot, 'contracts', 'openapi', 'scholarfind-api.yaml');
const publicMirrorPath = path.join(repoRoot, 'public', 'scholarfind-api.yaml');

test('1. Contrat canonique OpenAPI v1.2.15 : métriques exactes et synchronisation SHA-256 unique', () => {
  assert.equal(fs.existsSync(canonicalPath), true);
  assert.equal(fs.existsSync(publicMirrorPath), true);

  const canonicalBytes = fs.readFileSync(canonicalPath);
  const mirrorBytes = fs.readFileSync(publicMirrorPath);
  const canonicalSha = crypto.createHash('sha256').update(canonicalBytes).digest('hex');
  const mirrorSha = crypto.createHash('sha256').update(mirrorBytes).digest('hex');

  assert.equal(canonicalSha, mirrorSha);

  const yamlText = canonicalBytes.toString('utf8');
  const lfSha = crypto
    .createHash('sha256')
    .update(yamlText.replace(/\r\n/g, '\n'))
    .digest('hex');
  const crlfSha = crypto
    .createHash('sha256')
    .update(yamlText.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n'))
    .digest('hex');
  assert.equal(lfSha, '219d22da1448008ef17ce7ee89b0532059874e4a8ef2dc1e645569acc90a286c');
  assert.equal(crlfSha, '712f6e20c2ac5117ec54fd271eaabe46941d9d32a5a0d6b9264b88938a633a55');

  assert.match(yamlText, /^openapi:\s*3\.0\.3$/m);
  assert.match(yamlText, /^\s{2}version:\s*1\.2\.15$/m);
  assert.equal(OPENAPI_CONTRACT_OPERATIONS.length, 135);
  assert.equal(OPENAPI_CONTRACT_SCHEMA_NAMES.length, 175);
  assert.equal(yamlText.includes('      - PASSWORD_RESET'), true);
  assert.equal(yamlText.includes('      - REFRESH_TOKEN_REUSE_DETECTED'), true);
  assert.equal(yamlText.includes('      - WORKSPACE_SWITCHED'), true);

  // Vérification des routes canoniques clés et absence des anciennes routes
  assert.equal(yamlText.includes('  /auth/register:'), true);
  assert.equal(yamlText.includes('  /auth/register/student:'), true);
  assert.equal(yamlText.includes('  /auth/me:'), true);
  assert.equal(yamlText.includes('  /students/me/profile/activate:'), true);
  assert.equal(yamlText.includes('  /admin/users/{userId}/roles:'), true);
  assert.equal(yamlText.includes('  /partnership-requests:'), true);
  assert.equal(yamlText.includes('  /partnership-requests/me/{requestId}/submit:'), true);
  assert.equal(yamlText.includes('  /admin/partnership-requests/{requestId}/approve:'), true);
  assert.equal(yamlText.includes('  /admin/partnership-requests/{requestId}/reject:'), true);
  assert.equal(yamlText.includes('  /admin/partnership-requests/{requestId}/review:'), true);
  assert.equal(yamlText.includes('  /admin/partnership-requests/{requestId}/request-more-info:'), true);
  assert.equal(yamlText.includes('  /students/me/partner-organization-request:'), false);
  assert.equal(yamlText.includes('  /admin/organization-requests:'), false);
});

test('2. RegisterStudentRequest exige termsAccepted & privacyNoticeAcknowledged explicites sans valeurs fictives', () => {
  assert.throws(
    () =>
      buildRegisterStudentRequest({
        firstName: 'Amina',
        lastName: 'Ndongo',
        email: 'amina@example.cm',
        password: 'Password#2026',
        termsAccepted: false,
        privacyNoticeAcknowledged: true,
      }),
    /termsAccepted=true/
  );

  assert.throws(
    () =>
      buildRegisterStudentRequest({
        firstName: 'Amina',
        lastName: 'Ndongo',
        email: 'amina@example.cm',
        password: 'Password#2026',
        termsAccepted: true,
        privacyNoticeAcknowledged: false,
      }),
    /privacyNoticeAcknowledged=true/
  );

  const validDto = buildRegisterStudentRequest({
    firstName: '  Amina ',
    lastName: ' Ndongo ',
    email: ' amina@example.cm ',
    password: 'Password#2026',
    termsAccepted: true,
    privacyNoticeAcknowledged: true,
    nationality: '',
    residenceCountry: '',
    highestDiplomaObtained: '',
    currentStudyLevel: '',
    targetStudyLevel: '',
    studyDomain: '',
  });

  assert.equal(validDto.termsAccepted, true);
  assert.equal(validDto.privacyNoticeAcknowledged, true);
  assert.equal('nationality' in validDto, false);
  assert.equal('residenceCountry' in validDto, false);
  assert.equal('highestDiplomaObtained' in validDto, false);
  assert.equal('currentStudyLevel' in validDto, false);
  assert.equal('targetStudyLevel' in validDto, false);
  assert.equal('studyDomain' in validDto, false);
});

test('3. UserAccount v1.2.0 distingue grantedRoles, availableWorkspaces, activeWorkspace et emailVerifiedAt', () => {
  const apiDto: ApiUserAccountDto = {
    id: 'usr-100',
    fullName: 'Samuel Eto’o Ndi',
    email: 'samuel@univ-yaounde1.cm',
    emailVerified: true,
    emailVerifiedAt: '2026-12-01T10:00:00Z',
    grantedRoles: ['STUDENT', 'ADMIN'],
    availableWorkspaces: ['STUDENT', 'ADMIN'],
    activeWorkspace: 'STUDENT',
    activeOrganizationId: null,
    studentProfileId: 'stu-100',
    organizationMemberships: [
      {
        organizationId: 'org-1',
        organizationName: 'Fondation Horizon',
        memberRole: 'OWNER',
        status: 'ACTIVE',
      },
    ],
    active: true,
    createdAt: '2026-11-20T09:00:00Z',
  };

  const uiAccount = adaptApiUserAccountToUi(apiDto);
  assert.deepEqual(uiAccount.grantedRoles, ['STUDENT', 'ADMIN']);
  assert.deepEqual(uiAccount.availableWorkspaces, ['STUDENT', 'ADMIN']);
  assert.equal(uiAccount.activeWorkspace, 'STUDENT');
  assert.equal(uiAccount.emailVerified, true);
  assert.equal(uiAccount.emailVerifiedAt, '2026-12-01T10:00:00Z');
  assert.equal(uiAccount.studentProfileId, 'stu-100');
  assert.equal(uiAccount.role, 'STUDENT');
  assert.equal(uiAccount.linkedEntityId, 'stu-100');
});

test('4. validateWorkspaceSwitch gère les 4 rôles et interdit organizationId hors ORGANIZATION', () => {
  const validAdminSwitch = validateWorkspaceSwitch({
    grantedRoles: ['STUDENT', 'ADMIN'],
    availableWorkspaces: ['STUDENT', 'ADMIN'],
    organizationMemberships: [],
    targetRole: 'ADMIN',
  });
  assert.equal(validAdminSwitch.allowed, true);
  assert.equal(validAdminSwitch.resolvedOrganizationId, null);

  const invalidOrgParam = validateWorkspaceSwitch({
    grantedRoles: ['STUDENT', 'ADMIN'],
    availableWorkspaces: ['STUDENT', 'ADMIN'],
    organizationMemberships: [],
    targetRole: 'ADMIN',
    organizationId: 'org-1',
  });
  assert.equal(invalidOrgParam.allowed, false);
  assert.equal(invalidOrgParam.errorCode, 'INVALID_ORGANIZATION_PARAM');

  const ungrantedCurator = validateWorkspaceSwitch({
    grantedRoles: ['STUDENT'],
    availableWorkspaces: ['STUDENT'],
    organizationMemberships: [],
    targetRole: 'CURATOR',
  });
  assert.equal(ungrantedCurator.allowed, false);
  assert.equal(ungrantedCurator.errorCode, 'ROLE_NOT_GRANTED');
});

test('5. Adaptation des demandes de partenariat, des 6 statuts officiels et des justificatifs confidentiels', () => {
  const officialStatuses: ApiPartnershipRequestStatus[] = [
    'DRAFT',
    'SUBMITTED',
    'UNDER_REVIEW',
    'MORE_INFO_REQUIRED',
    'APPROVED',
    'REJECTED',
  ];
  assert.equal(officialStatuses.length, 6);

  assert.equal(mapUiPartnerDocumentCategoryToApi('LEGAL_EXISTENCE'), 'REGISTRATION_CERTIFICATE');
  assert.equal(mapUiPartnerDocumentCategoryToApi('REPRESENTATIVE_AUTHORIZATION'), 'MANDATE_LETTER');
  assert.equal(mapUiPartnerDocumentCategoryToApi('ADDITIONAL_INFO'), 'OTHER');
  assert.equal(mapApiPartnershipDocumentTypeToUi('OFFICIAL_STATUTES'), 'LEGAL_EXISTENCE');
  assert.equal(mapApiPartnershipDocumentTypeToUi('IDENTITY_PROOF'), 'REPRESENTATIVE_AUTHORIZATION');

  const draft = adaptUiPartnerRequestToCreateDraft({
    officialName: 'Fondation Sciences Cameroun',
    organizationType: 'Institution publique',
    country: 'Cameroun',
    legalRegistrationNumber: 'MINAT-2026-01',
    professionalEmail: 'contact@fondation.cm',
    representativeRole: 'Directeur',
  });
  assert.equal(draft.organizationType, 'Ministère');
  assert.equal(draft.registrationNumber, 'MINAT-2026-01');
  assert.equal(draft.officialEmail, 'contact@fondation.cm');
  assert.equal(draft.applicantJobTitle, 'Directeur');

  const uiReq = adaptApiPartnershipRequestToUi({
    id: 'preq-1',
    applicantUserId: 'usr-1',
    status: 'MORE_INFO_REQUIRED',
    officialName: 'Fondation Sciences Cameroun',
    organizationType: 'Fondation',
    country: 'Cameroun',
    requestedInfoDetails: 'Merci de fournir le mandat signé.',
    documents: [
      {
        id: 'doc-1',
        partnershipRequestId: 'preq-1',
        documentType: 'REGISTRATION_CERTIFICATE',
        originalFileName: 'arrete.pdf',
        contentType: 'application/pdf',
        sizeBytes: 204800,
        checksumSha256: 'abcdef1234567890',
        uploadedAt: '2026-12-01T12:00:00Z',
      },
    ],
    submissionCount: 1,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T12:00:00Z',
  });

  assert.equal(uiReq.status, 'MORE_INFO_REQUIRED');
  assert.equal(uiReq.adminFeedbackNote, 'Merci de fournir le mandat signé.');
  assert.equal(uiReq.documents[0].category, 'LEGAL_EXISTENCE');
  assert.equal(uiReq.documents[0].fileName, 'arrete.pdf');
});

test('6. UpdateUserRolesRequest préserve STUDENT et exige un motif valide pour PUT /admin/users/{userId}/roles', () => {
  const payload = buildUpdateUserRolesRequest({
    currentRoles: ['STUDENT'],
    nextRoles: ['ORGANIZATION'],
    reason: 'Validation administrative partenariat',
  });
  assert.deepEqual(payload.grantedRoles, ['ORGANIZATION', 'STUDENT']);
  assert.equal(payload.reason, 'Validation administrative partenariat');

  assert.throws(
    () =>
      buildUpdateUserRolesRequest({
        currentRoles: ['STUDENT'],
        nextRoles: ['CURATOR'],
        reason: 'abc',
      }),
    /5 caractères/
  );
});

test('7. AuditLogEntry adapter + Content-Disposition parser + garde-fou mode mock (zéro appel réseau)', async () => {
  const auditUi = adaptApiAuditLogToUi({
    id: 'aud-1',
    occurredAt: '2026-12-10T10:15:00Z',
    actorUserId: 'usr-adm-1',
    actorName: 'Clarisse Njoya',
    actorRole: 'ADMIN',
    actorRolesSnapshot: 'STUDENT,ADMIN',
    actionType: 'PARTNERSHIP_DOCUMENT_ACCESSED',
    targetType: 'PARTNERSHIP_DOCUMENT',
    targetId: 'doc-1',
    targetLabel: 'arrete.pdf',
    details: 'Consultation document',
    correlationId: 'corr-123',
  });
  assert.equal(auditUi.timestamp, '2026-12-10T10:15:00Z');
  assert.deepEqual(auditUi.actorRolesSnapshot, ['STUDENT', 'ADMIN']);

  assert.equal(
    parseContentDispositionFileName('attachment; filename="mandat_2026.pdf"'),
    'mandat_2026.pdf'
  );
  assert.equal(
    parseContentDispositionFileName("attachment; filename*=UTF-8''justificatif%20officiel.pdf"),
    'justificatif officiel.pdf'
  );

  const passwordResetAuditUi = adaptApiAuditLogToUi({
    id: 'aud-pwd-1',
    occurredAt: '2026-12-17T19:00:00Z',
    actorUserId: 'usr-stu-1',
    actorName: 'Nadine Kamga',
    actorRole: 'STUDENT',
    actorRolesSnapshot: 'STUDENT',
    actionType: 'PASSWORD_RESET',
    targetType: 'USER',
    targetId: 'usr-stu-1',
    targetLabel: 'Nadine Kamga',
    previousState: 'TOKEN_VERSION_0',
    newState: 'TOKEN_VERSION_1',
    reason: 'Single-use reset token consumed',
    details: 'Account credentials rotated via reset link and all active sessions revoked',
    correlationId: 'corr-pwd-1',
  });
  assert.equal(passwordResetAuditUi.actionType, 'PASSWORD_RESET');

  // Mode mock par défaut : GET /auth/me et /auth/login retournent null sans appel réseau
  assert.equal(await authApiService.getCurrentUser(), null);
  assert.equal(await authApiService.loginUser({ email: 'a@b.cm', password: 'Password1!' }), null);

  // En mode mock, les appels directs HTTP lèvent MOCK_MODE_ACTIVE sans jamais appeler fetch
  await assert.rejects(
    () => studentApiService.downloadMyPartnershipDocument('req-1', 'doc-1'),
    (err: unknown) => err instanceof ScholarFindApiError && err.code === 'MOCK_MODE_ACTIVE'
  );
  await assert.rejects(
    () => adminApiService.approvePartnershipRequest('req-1', { decisionNote: 'Validé' }),
    (err: unknown) => err instanceof ScholarFindApiError && err.code === 'MOCK_MODE_ACTIVE'
  );
});

test('8. Non-régression des comptes mock : activeWorkspace, availableWorkspaces et emailVerifiedAt renseignés', () => {
  assert.equal(INITIAL_USER_ACCOUNTS.length >= 8, true);
  for (const acc of INITIAL_USER_ACCOUNTS) {
    assert.ok(acc.activeWorkspace);
    assert.ok(acc.grantedRoles.length >= 1);
    assert.ok(acc.availableWorkspaces.length >= 1);
    assert.equal(acc.role, acc.activeWorkspace);
    assert.equal('emailVerifiedAt' in acc, true);
  }
  const multiOrgUser = INITIAL_USER_ACCOUNTS.find((u) => u.id === 'usr-org-1');
  assert.ok(multiOrgUser?.grantedRoles.includes('STUDENT'));
  assert.ok(multiOrgUser?.grantedRoles.includes('ORGANIZATION'));

  const genericUser = INITIAL_USER_ACCOUNTS.find((u) => u.id === 'usr-user-1');
  assert.ok(genericUser);
  assert.equal(genericUser.activeWorkspace, 'USER');
  assert.deepEqual(genericUser.grantedRoles, ['USER']);
  assert.equal(genericUser.studentProfileId, null);
});

test('9. Registre contractuel v1.2.15 : 135 déclarées, 77 backend, 12 connectées UI (LOT 1), 58 verrouillées backend & parité 135/135 services', () => {
  const registry = getContractOperationsRegistry();
  assert.equal(registry.length, 135);

  const backendImplemented = registry.filter((op) => op.implementedOnBackend);
  const uiConnected = registry.filter((op) => op.connectedToUi);
  const backendLocked = registry.filter((op) => !op.implementedOnBackend);

  assert.equal(backendImplemented.length, 77);
  assert.equal(uiConnected.length, 12);
  assert.equal(backendLocked.length, 58);

  // Invariant : aucune opération connectée à l'UI ne peut être absente du backend
  for (const op of uiConnected) {
    assert.equal(
      op.implementedOnBackend,
      true,
      `Opération UI connectée non implémentée backend: ${op.operationId}`
    );
  }

  // Vérification de la parité 135/135 des couples (method, path) dans scholarfindServices.ts
  const servicesSrc = fs.readFileSync(
    path.join(repoRoot, 'src', 'api', 'services', 'scholarfindServices.ts'),
    'utf8'
  );
  const normalizeRoute = (p: string) =>
    p.replace(/\$\{[^}]+\}/g, '{}').replace(/\{[^}]+\}/g, '{}').split('?')[0];
  const serviceOps = new Set<string>();
  const callRegex = /method:\s*'(GET|POST|PUT|PATCH|DELETE)'[\s\S]{0,140}?path:\s*(['`])([^'`]+)\2/g;
  for (const m of servicesSrc.matchAll(callRegex)) {
    serviceOps.add(`${m[1]} ${normalizeRoute(m[3])}`);
  }
  const missingInServices = OPENAPI_CONTRACT_OPERATIONS.filter(
    (op) => !serviceOps.has(`${op.method} ${normalizeRoute(op.path)}`)
  ).map((op) => `${op.method} ${op.path} (${op.operationId})`);
  assert.deepEqual(missingInServices, []);
  assert.equal(BACKEND_CAPABILITIES.authGenericRegister, true);
  assert.equal(BACKEND_CAPABILITIES.studentProfileActivation, true);
  assert.equal(UI_CONNECTED_CAPABILITIES.adminAiExtraction, false);
});

test('10. Adaptateurs OpenAPI v1.2.15 : zéro valeur fictive inventée (profil étudiant & brouillon bourse) + 5 rôles & 32 AuditActionType', () => {
  // 1) Profil étudiant vide -> aucune invention de pays, diplôme ou date
  const emptyStudentUi = adaptApiStudentProfileToUi({
    id: 'stu-empty',
    userId: 'usr-empty',
    firstName: 'Claire',
    lastName: 'Mbarga',
    email: 'claire@example.cm',
    isMinor: undefined,
    nationality: undefined,
    residenceCountry: undefined,
    city: undefined,
    highestDiplomaObtained: null,
    highestDiplomaName: undefined,
    currentStudyLevel: null,
    targetStudyLevel: null,
    studyDomain: null,
    currentInstitution: undefined,
    academicYear: undefined,
    averageGrade: null,
    gradingScale: 'SUR_20',
    normalizedGradeOut20: null,
    languages: [],
    preferredDestinationCountries: [],
    preferredFundingTypes: [],
    institutionalVisibilityEnabled: false,
    allowAcademicScoreSharing: false,
    savedScholarshipIds: [],
    academicRecords: [],
    updatedAt: '',
  });
  assert.equal(emptyStudentUi.nationality, '');
  assert.equal(emptyStudentUi.residenceCountry, '');
  assert.equal(emptyStudentUi.highestDiplomaObtained, '');
  assert.equal(emptyStudentUi.updatedAt, '');
  assert.equal(emptyStudentUi.averageGrade, null);

  // 2) Brouillon bourse minimal -> aucune invention de deadline, startDate, durationMonths ou criteria
  const emptyDraftUi = adaptApiScholarshipDraftToUi({
    id: 'draft-empty',
    title: 'Bourse Test',
    publicationStatus: 'DRAFT',
    acquisitionChannel: 'ADMIN_MANUAL',
    issuerOrganizationName: 'Fondation Test',
    hostCountry: 'Cameroun',
    fundingType: undefined,
    deadline: null,
    startDate: null,
    durationMonths: null,
    criteria: undefined,
    sourceUrl: null,
    missingPublicationFields: ['deadline', 'sourceUrl'],
    createdBy: 'Admin',
    createdAt: '2026-12-30T00:00:00Z',
    updatedAt: '2026-12-30T00:00:00Z',
    version: 1,
  });
  assert.equal(emptyDraftUi.deadline, '');
  assert.equal(emptyDraftUi.startDate, '');
  assert.equal(emptyDraftUi.fundingType, '');
  assert.equal(emptyDraftUi.durationMonths, null);
  assert.equal(emptyDraftUi.criteria, null);

  // 3) 5 rôles canoniques + RegisterAccountRequest générique (USER uniquement, 0 champ académique)
  const allRoles: ApiUserRole[] = ['USER', 'STUDENT', 'ORGANIZATION', 'CURATOR', 'ADMIN'];
  assert.equal(allRoles.length, 5);
  assert.equal(getWorkspaceDisplayLabel('USER'), 'Mon compte');
  assert.equal(resolveDefaultWorkspacePathForRole('USER'), '/account');

  const genericReq = buildRegisterGenericAccountRequest({
    firstName: ' Claire ',
    lastName: ' Mbarga ',
    email: ' CLAIRE@ORG.CM ',
    password: 'Password#2026',
    termsAccepted: true,
    privacyNoticeAcknowledged: true,
  });
  assert.deepEqual(Object.keys(genericReq).sort(), [
    'email',
    'firstName',
    'lastName',
    'password',
    'privacyNoticeAcknowledged',
    'termsAccepted',
  ]);
  assert.equal(genericReq.email, 'claire@org.cm');

  // 4) 32 valeurs AuditActionType dans le YAML canonique
  const yamlText = fs.readFileSync(canonicalPath, 'utf8');
  const auditSectionMatch = yamlText.match(/AuditActionType:\s*\n\s*type:\s*string\s*\n\s*enum:\s*\n((?:\s*-\s*[A-Z0-9_]+\s*\n)+)/);
  assert.ok(auditSectionMatch, 'Enum AuditActionType introuvable dans le contrat OpenAPI');
  const yamlAuditValues = auditSectionMatch[1]
    .split('\n')
    .map((line) => line.replace(/^\s*-\s*/, '').trim())
    .filter(Boolean) as ApiAuditActionType[];
  assert.equal(yamlAuditValues.length, 32);
  assert.ok(yamlAuditValues.includes('REFRESH_TOKEN_REUSE_DETECTED'));
  assert.ok(yamlAuditValues.includes('WORKSPACE_SWITCHED'));
  assert.ok(yamlAuditValues.includes('SESSION_REVOKED'));
});
