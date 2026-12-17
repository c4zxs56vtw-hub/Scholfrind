import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  adaptApiAuditLogToUi,
  adaptApiPartnershipRequestToUi,
  adaptApiUserAccountToUi,
  adaptUiPartnerRequestToCreateDraft,
  mapApiPartnershipDocumentTypeToUi,
  mapUiPartnerDocumentCategoryToApi,
} from './adapters/openapiAdapters';
import {
  buildRegisterStudentRequest,
  buildUpdateUserRolesRequest,
  validateWorkspaceSwitch,
} from '../features/auth/authAndPartnerLogic';
import { parseContentDispositionFileName, ScholarFindApiError } from './httpClient';
import {
  adminApiService,
  authApiService,
  studentApiService,
} from './services/scholarfindServices';
import { INITIAL_USER_ACCOUNTS } from '../data/mockData';
import type { ApiPartnershipRequestStatus, ApiUserAccountDto } from './openapi.types';

const repoRoot = path.resolve(process.cwd());
const canonicalPath = path.join(repoRoot, 'contracts', 'openapi', 'scholarfind-api.yaml');
const publicMirrorPath = path.join(repoRoot, 'public', 'scholarfind-api.yaml');

test('1. Contrat canonique OpenAPI v1.2.1 : métriques exactes et synchronisation SHA-256 unique', () => {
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
  assert.equal(lfSha, 'e94b8914279d772fb614927b7a226fa0f1f534651471af07e46defc673655327');
  assert.equal(crlfSha, 'cbc31171a65cdf1811aac91206991921c7f1e6806baf2faee8922c961966ab96');

  assert.match(yamlText, /^openapi:\s*3\.0\.3$/m);
  assert.match(yamlText, /^\s{2}version:\s*1\.2\.1$/m);
  assert.equal(yamlText.includes('      - PASSWORD_RESET'), true);

  // Vérification des routes canoniques clés et absence des anciennes routes
  assert.equal(yamlText.includes('  /auth/me:'), true);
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
});
