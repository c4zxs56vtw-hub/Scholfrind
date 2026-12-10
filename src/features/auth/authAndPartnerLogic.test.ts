import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptPartnerStatusToOpenApiVerification,
  adaptPartnerUiTypeToOpenApi,
  canSubmitPartnerOrganizationRequest,
  deriveLegacyUserAccountFields,
  enforcePublicRegistrationRole,
  evaluatePasswordStrength,
  getPartnerRequestStatusLabel,
  isPartnerSubmissionLocked,
  resolveDefaultWorkspacePathForRole,
  validateWorkspaceSwitch,
} from './authAndPartnerLogic';

test('1. evaluatePasswordStrength evaluates weak, fair, good, and strong passwords accurately', () => {
  const empty = evaluatePasswordStrength('');
  assert.equal(empty.level, 'EMPTY');
  assert.equal(empty.isAcceptable, false);

  const shortWeak = evaluatePasswordStrength('abc123');
  assert.equal(shortWeak.level, 'WEAK');
  assert.equal(shortWeak.isAcceptable, false);

  const fair = evaluatePasswordStrength('scholarfind2026');
  assert.equal(fair.level, 'FAIR');
  assert.equal(fair.isAcceptable, true);

  const strong = evaluatePasswordStrength('ScholarFind#2026');
  assert.equal(strong.level, 'STRONG');
  assert.equal(strong.score, 4);
  assert.equal(strong.isAcceptable, true);
});

test('2. enforcePublicRegistrationRole strictly returns STUDENT and never privileges roles', () => {
  assert.equal(enforcePublicRegistrationRole(), 'STUDENT');
  assert.equal(resolveDefaultWorkspacePathForRole('STUDENT'), '/etudiant/tableau-de-bord');
  assert.equal(resolveDefaultWorkspacePathForRole('ORGANIZATION'), '/organisme/tableau-de-bord');
  assert.equal(resolveDefaultWorkspacePathForRole('CURATOR'), '/curateur/tableau-de-bord');
  assert.equal(resolveDefaultWorkspacePathForRole('ADMIN'), '/admin/tableau-de-bord');
});

test('3. isPartnerSubmissionLocked prevents multiple submissions while SUBMITTED, UNDER_REVIEW, or APPROVED', () => {
  assert.equal(isPartnerSubmissionLocked(undefined), false);
  assert.equal(isPartnerSubmissionLocked('DRAFT'), false);
  assert.equal(isPartnerSubmissionLocked('MORE_INFO_REQUIRED'), false);
  assert.equal(isPartnerSubmissionLocked('REJECTED'), false);

  assert.equal(isPartnerSubmissionLocked('SUBMITTED'), true);
  assert.equal(isPartnerSubmissionLocked('UNDER_REVIEW'), true);
  assert.equal(isPartnerSubmissionLocked('APPROVED'), true);
});

test('4. Partner organization adapters map UI types and statuses to OpenAPI 1.1 enums', () => {
  assert.equal(adaptPartnerUiTypeToOpenApi('Institution publique'), 'Ministère');
  assert.equal(adaptPartnerUiTypeToOpenApi('Autre'), 'Coopération internationale');
  assert.equal(adaptPartnerUiTypeToOpenApi('Université'), 'Université');

  assert.equal(adaptPartnerStatusToOpenApiVerification('SUBMITTED'), 'PENDING');
  assert.equal(adaptPartnerStatusToOpenApiVerification('UNDER_REVIEW'), 'PENDING');
  assert.equal(adaptPartnerStatusToOpenApiVerification('MORE_INFO_REQUIRED'), 'PENDING');
  assert.equal(adaptPartnerStatusToOpenApiVerification('APPROVED'), 'VERIFIED');
  assert.equal(adaptPartnerStatusToOpenApiVerification('REJECTED'), 'REJECTED');

  assert.equal(getPartnerRequestStatusLabel('MORE_INFO_REQUIRED'), 'Informations complémentaires requises');
});

test('5. canSubmitPartnerOrganizationRequest enforces emailVerified, allows resubmission after REJECTED, and supports multi-org requests', () => {
  // Unverified email blocks final submission
  const unverified = canSubmitPartnerOrganizationRequest({
    emailVerified: false,
    existingRequests: [],
    targetLegalRegistrationNumber: 'RC/DLA/2026/B/100',
  });
  assert.equal(unverified.allowed, false);
  assert.equal(unverified.code, 'EMAIL_NOT_VERIFIED');

  // Verified email + no conflicting requests -> allowed
  const firstRequest = canSubmitPartnerOrganizationRequest({
    emailVerified: true,
    existingRequests: [],
    targetLegalRegistrationNumber: 'RC/DLA/2026/B/100',
  });
  assert.equal(firstRequest.allowed, true);

  // Resubmission after REJECTED for the same organization -> allowed
  const afterRejected = canSubmitPartnerOrganizationRequest({
    emailVerified: true,
    existingRequests: [
      {
        id: 'req-old',
        status: 'REJECTED',
        legalRegistrationNumber: 'RC/DLA/2026/B/100',
      },
    ],
    targetLegalRegistrationNumber: 'RC/DLA/2026/B/100',
  });
  assert.equal(afterRejected.allowed, true);

  // Duplicate submission for the same already APPROVED organization -> blocked
  const duplicateApprovedSameOrg = canSubmitPartnerOrganizationRequest({
    emailVerified: true,
    existingRequests: [
      {
        id: 'req-approved',
        status: 'APPROVED',
        legalRegistrationNumber: 'RC/DLA/2026/B/100',
      },
    ],
    targetLegalRegistrationNumber: 'RC/DLA/2026/B/100',
  });
  assert.equal(duplicateApprovedSameOrg.allowed, false);
  assert.equal(duplicateApprovedSameOrg.code, 'ALREADY_REPRESENTING_ORG');

  // Request to represent a DIFFERENT organization while first org is APPROVED -> allowed
  const secondDifferentOrg = canSubmitPartnerOrganizationRequest({
    emailVerified: true,
    existingRequests: [
      {
        id: 'req-approved',
        status: 'APPROVED',
        legalRegistrationNumber: 'RC/DLA/2026/B/100',
      },
    ],
    targetLegalRegistrationNumber: 'RC/YDE/2026/B/999',
  });
  assert.equal(secondDifferentOrg.allowed, true);
});

test('6. validateWorkspaceSwitch and deriveLegacyUserAccountFields enforce grantedRoles and multi-organization selection', () => {
  const memberships = [
    {
      membershipId: 'mem-1',
      userId: 'usr-1',
      organizationId: 'org-1',
      organizationName: 'Fondation Horizon',
      memberRole: 'OWNER' as const,
      status: 'ACTIVE' as const,
      isPrimaryRepresentative: true,
      joinedAt: '2026-10-01T10:00:00Z',
    },
    {
      membershipId: 'mem-2',
      userId: 'usr-1',
      organizationId: 'org-2',
      organizationName: 'Institut Panafricain',
      memberRole: 'ORG_ADMIN' as const,
      status: 'ACTIVE' as const,
      isPrimaryRepresentative: false,
      joinedAt: '2026-11-01T10:00:00Z',
    },
  ];

  // Cannot switch to ORGANIZATION if not in grantedRoles
  const deniedRole = validateWorkspaceSwitch({
    grantedRoles: ['STUDENT'],
    organizationMemberships: memberships,
    targetRole: 'ORGANIZATION',
    organizationId: 'org-1',
  });
  assert.equal(deniedRole.allowed, false);
  assert.equal(deniedRole.errorCode, 'ROLE_NOT_GRANTED');

  // Can switch to specific organization when ORGANIZATION is granted
  const allowedSpecificOrg = validateWorkspaceSwitch({
    grantedRoles: ['STUDENT', 'ORGANIZATION'],
    organizationMemberships: memberships,
    targetRole: 'ORGANIZATION',
    organizationId: 'org-2',
  });
  assert.equal(allowedSpecificOrg.allowed, true);
  assert.equal(allowedSpecificOrg.resolvedOrganizationId, 'org-2');
  assert.equal(allowedSpecificOrg.resolvedMembership?.memberRole, 'ORG_ADMIN');

  // Derived legacy fields match active workspace
  const asOrg = deriveLegacyUserAccountFields({
    activeWorkspace: 'ORGANIZATION',
    studentProfileId: 'stu-1',
    activeOrganizationId: 'org-2',
  });
  assert.equal(asOrg.role, 'ORGANIZATION');
  assert.equal(asOrg.linkedEntityId, 'org-2');

  const asStudent = deriveLegacyUserAccountFields({
    activeWorkspace: 'STUDENT',
    studentProfileId: 'stu-1',
    activeOrganizationId: 'org-2',
  });
  assert.equal(asStudent.role, 'STUDENT');
  assert.equal(asStudent.linkedEntityId, 'stu-1');
});
