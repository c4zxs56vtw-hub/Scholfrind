# Correspondance OpenAPI v1.1.0 → v1.2.15 & Plan de migration Frontend (Google AI Studio)

Ce document établit la correspondance contractuelle entre la baseline `v1.1.0` et le contrat canonique promu [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml) (`OpenAPI 3.0.3`, `info.version: 1.2.15` depuis `SF-016`), ainsi que les adaptations requises côté frontend React / Google AI Studio.

> Le contrat OpenAPI backend [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml) (`v1.2.15`, SHA-256 : `712f6e20c2ac5117ec54fd271eaabe46941d9d32a5a0d6b9264b88938a633a55`) est l'**unique source de vérité contractuelle** partagée entre le backend Spring Boot et le frontend React. Le fichier candidat temporaire de GATE A/B a été retiré après promotion.

> **Raffinements `v1.2.14 → v1.2.15` (`SF-016` — additif, Option B2 rôle technique `USER` & activation volontaire du profil étudiant) :**
> - **Rôle technique de base `USER`** : ajouté à `UserRole` (`USER`, `STUDENT`, `ORGANIZATION`, `CURATOR`, `ADMIN`) et `AuditActorRole` (`USER`, `STUDENT`, `ORGANIZATION`, `CURATOR`, `ADMIN`, `SYSTEM`). `grantedRoles` (`minItems: 1`) et `activeWorkspace` (non-null) conservent leurs invariants contractuels. Aucun backfill sur les comptes `STUDENT` existants.
> - **Nouvelle opération `AuthApi`** : `POST /auth/register` (`operationId: registerAccount`, public, `RegisterAccountRequest` sans rôle ni champ académique) → `201 AuthResponse` avec `grantedRoles: ["USER"]`, `availableWorkspaces: ["USER"]`, `activeWorkspace: "USER"`, `studentProfileId: null`, `activeOrganizationId: null`. `POST /auth/register/student` reste strictement inchangé.
> - **Nouvelle opération `StudentsApi`** : `POST /students/me/profile/activate` (`operationId: activateStudentProfile`, `x-required-roles: ["USER", "STUDENT"]`) → `200 StudentProfileActivationResponse` (`studentProfileId`, `newlyActivated`, `user`). Exige `emailVerified=true` pour toute nouvelle activation, un `activeWorkspace` dans `{USER, STUDENT}` (un compte `USER+ORGANIZATION` active depuis `USER`), ne bascule pas automatiquement d'espace et est idempotent.
> - **Alignement `x-required-roles`** : ajout de `USER` sur `/auth/me`, `/auth/logout`, `/auth/workspace/switch`, les `8` routes `/partnership-requests/**` (`SF-080`, encore verrouillées côté serveur) et les `3` routes `/notifications/**` (`SF-100`, encore verrouillées côté serveur). Convention future `SF-015B` actée : `/api/v1/me/organization-invitations`.
> - **Guide détaillé + exemples JSON réels** : [frontend-account-integration-sf-016.md](file:///d:/scholarfind-backend/docs/frontend-account-integration-sf-016.md).

> **Raffinements `v1.2.10 → v1.2.11` (`SF-051C` — additif, 100 % rétrocompatible) :**
> - **Activation des routes `IngestionApi`** : `POST /admin/ingestion/jobs` (`202 Accepted`), `GET /admin/ingestion/jobs` (`200 OK`), `GET /admin/ingestion/jobs/{jobId}` (`200 OK`) ouverts à `ADMIN` et `CURATOR`.
> - **Enrichissements additifs** : `IngestionJobRequest` (`targetUrls`, `triggerAiExtraction` défaut `false`, `autoCreateDraft` défaut `false`) et `IngestionJob` (`triggerAiExtraction`, `aiExtractionIds`, `createdDraftIds`).
> - **Guide détaillé** : [frontend-ingestion-jobs-integration-sf-051c.md](file:///d:/scholarfind-backend/docs/frontend-ingestion-jobs-integration-sf-051c.md).

> **Raffinements `v1.2.9 → v1.2.10` (`SF-051B` — additif, 100 % rétrocompatible) :**
> - **Nouvelle opération `IngestionApi`** : `POST /admin/ingestion/documents/preview` (`operationId: previewIngestionDocument`, réservé `ADMIN`/`CURATOR`, `STUDENT`/`ORGANIZATION` → `403`, anonyme → `401`). `POST /admin/ingestion/preview` (HTML) reste strictement inchangé.
> - **8 nouveaux schémas** : `DocumentType` (`PDF`, `DOCX`), `DocumentExtractionStatus` (`EXTRACTED`, `PARTIAL`, `OCR_REQUIRED`, `EMPTY`), `DocumentKindHint` (`REGULATION`, `PROGRAM_DESCRIPTION`, `APPLICATION_FORM`, `GUIDELINES`, `UNKNOWN`), `DocumentPreviewRequest` (URL HTTPS `<= 1000` chars validés côté serveur), `DocumentTextSegment` (`pageNumber: number | null`), `ExtractedDocumentTable`, `DocumentExtractionMetadata`, `DocumentPreviewResponse` (`pageCount: number | null`, `binarySha256`, `contentSha256`, `requiresOcr`, `requiresHumanReview`).
> - **Guide détaillé + 8 exemples JSON** : [frontend-document-integration-sf-051b.md](file:///d:/scholarfind-backend/docs/frontend-document-integration-sf-051b.md).

> **Raffinements `v1.2.8 → v1.2.9` (`SF-051A` — additif, rétrocompatible) :**
> - **Nouvelles opérations `IngestionApi`** : `POST /admin/ingestion/preview` (`ADMIN`/`CURATOR`), `GET /admin/ingestion/sources` (`ADMIN`/`CURATOR`), `PATCH /admin/ingestion/sources/{sourceId}` (`ADMIN` uniquement). Les routes `/admin/ingestion/jobs*` restent fermées par `default-deny` (`403`) jusqu'à `SF-051C/D`.
> - **Nouveaux schémas & réponses** : `IngestionFetchStrategy` (`HTTP_HTML`, `PDF_DIRECT`, `API_RSS`), `IngestionPreviewRequest` (`url` HTTPS `<= 1000` caractères validés côté serveur, `languageHint` optionnel), `IngestionPreviewResponse` (`duplicateDetected: boolean | null`), `IngestionSourcePolicy`, `UpdateIngestionSourcePolicyRequest`, `BadGateway` (`502`) et `GatewayTimeout` (`504`).
> - **Audit** : `AuditActionType` passe de `27` à **`32`** valeurs (`INGESTION_PREVIEW_FETCHED`, `INGESTION_SOURCE_POLICY_UPDATED`, `INGESTION_JOB_STARTED`, `INGESTION_JOB_COMPLETED`, `INGESTION_JOB_FAILED`).
> - **Guide détaillé** : [frontend-ingestion-integration-sf-051a.md](file:///d:/scholarfind-backend/docs/frontend-ingestion-integration-sf-051a.md).

> **Raffinements `v1.2.7 → v1.2.8` (`SF-050`) :**
> - **Extraction structurée & preuves** : ajout de `AiEvidenceVerificationStatus` (`6` statuts), `AiTokenUsage` (`promptTokens`, `outputTokens`, `totalTokens`), `contentHash`/`cached`/`tokenUsage` sur `AiExtractionResult`, et champs brouillon complémentaires (`organizationType`, `benefits`, `requiredDocuments`, `startDate`, `durationMonths`, `applicationUrl`) sur `AiExtractedScholarshipDraft`.
> - **Nullabilité assouplie** : `AiExtractionEvidence.sourceUrl` retiré de `required` et passé en `nullable: true` (tolérer `string | null` côté TypeScript).
> - **Origine & audit** : ajout de `AI_ASSISTED` à `ScholarshipAcquisitionChannel` et de `AI_EXTRACTION_COMPLETED`/`AI_DRAFT_CREATED` à `AuditActionType` (`25 → 27` valeurs).
> - **Restriction `SF-050`** : `sourceUrl` fourni sans `sourceText` retourne `422` (`SF-051` pour la récupération HTTP/scraping).

> **Raffinements `v1.2.6 → v1.2.7` (`SF-070` — ruptures mineures identifiées) :**
> - **Déplacement de tag (`Students` → `StudentDiscovery`)** : les 4 opérations `/students/me/favorites*` et `/students/me/recommendations` sont regroupées dans `StudentDiscoveryApi` (sans changement de chemin HTTP, afin d'éliminer tout cycle `profile ↔ recommendation`).
> - **Changement d'échelle `preferenceScore`** : passage de l'échelle historique simulée frontend `0..3` à **`0..100`** (`50` neutre en l'absence de préférences explicites).
> - **Contrats de retour favoris alignés** : `GET /students/me/favorites` retourne `EvaluatedScholarshipItem[]` (avec `savedAt`), `POST` et `DELETE /students/me/favorites/{scholarshipId}` retournent `string[]` (liste à jour des identifiants favoris).
> - **Idempotence `DELETE`** : `DELETE /students/me/favorites/{scholarshipId}` retourne `200 OK` même si le favori était déjà absent ou supprimé (`400` uniquement sur UUID malformé).
> - **Enrichissements additifs** : champs `savedAt` (sur `EvaluatedScholarshipItem`), `recommendationScore`, `saved`, `algorithmVersion`, `evaluatedAt`, `coldStart`, `totalCandidatesEvaluated` (sur `RecommendationResponse`), paramètres de requête `includeExpired`, `limit`, `offset`, et réponses `400`.

> **Raffinements rétrocompatibles `v1.2.5 → v1.2.6` (`SF-040`) :**
> - Conservation intégrale des `4` verdicts `EligibilityGlobalVerdict` (`POTENTIALLY_COMPATIBLE`, `TO_COMPLETE`, `TO_VERIFY`, `INCOMPATIBLE`), `4` libellés `EligibilityVerdictLabel` et `4` statuts `CriterionEvaluationStatus` (`SATISFIED`, `NOT_SATISFIED`, `MISSING_INFO`, `AMBIGUOUS_TO_VERIFY`).
> - Nouveau schéma `HypotheticalStudentProfile` (zéro champ `required`) utilisé par `SimulateEligibilityRequest` afin de permettre la simulation de profils incomplets (`200 TO_COMPLETE`).
> - Ajout de la réponse `404` sur `POST /eligibility/simulate` pour toute bourse inconnue ou non publiée.
> - Champs optionnels d'explicabilité sur `CriterionEvaluationItem` (`ruleCode`, `blocking`, `recommendedAction`) et sur `EligibilityReport` (`ruleSetVersion`, `compatibilityScore`, `dataCompletenessRate`).

> **Raffinements `v1.2.4 → v1.2.5` (`SF-032`) :**
> - `CurateScholarshipRequest.updatedFields` référence désormais `UpdateScholarshipDraftRequest` (correction partielle en curation) au lieu de `UpsertScholarshipRequest`.
> - `ScholarshipDraft` expose en option `curationStatus`, `lastVerifiedAt` (`nullable: true`) et `verifiedByCurator` (`nullable: true`).
> - `PATCH /curation/scholarships/{id}` ajoute `409`/`422`, `POST /curation/duplicates/{id}/resolve` ajoute `409`, et `GET /curation/scholarships` ajoute le filtre optionnel `curationStatus` + `400`.
> - `AuditActionType` passe de `20` à `25` valeurs (`SCHOLARSHIP_SUBMITTED_FOR_REVIEW`, `SCHOLARSHIP_PUBLISHED`, `SCHOLARSHIP_ARCHIVED`, `OFFICIAL_SOURCE_UPDATED`, `DUPLICATE_RESOLVED`).

> **Raffinements rétrocompatibles `v1.2.3 → v1.2.4` (`SF-031`) :**
> - `Scholarship.organizationId` et `Scholarship.organizationType` marqués `nullable: true` afin de représenter fidèlement les émetteurs externes sans compte plateforme SCHOLARFIND (ex. Campus France, DAAD).
> - `CreateScholarshipDraftRequest` enrichi avec deux champs optionnels : `organizationType` (`OrganizationType`) et `slotsAvailable` (`integer`, `minimum: 0`, `nullable: true`).

> **Raffinements rétrocompatibles `v1.2.2 → v1.2.3` (`SF-020`) :**
> - `StudentProfile.isMinor`, `nationality`, `residenceCountry` marqués `nullable: true` (reflet exact du profil minimal créé à l'inscription sans valeurs factices).
> - `UpdateStudentProfileRequest` enrichi avec `minLength: 1` / `maxLength: 100` (`firstName`, `lastName`, `nationality`, `residenceCountry`), `maxLength: 120` (`city`), `minimum: 1920` / `maximum: 2100` (`birthYear`), `maxLength: 200` (`highestDiplomaName`, `currentInstitution`), `maxLength: 32` (`academicYear`).
> - `PATCH /students/me/privacy` : blocage `403` explicité lorsqu'un étudiant mineur (`isMinor=true`) tente d'activer la visibilité sans consentement parental vérifié (`guardianConsentVerified=true`), révocation (`false`) toujours autorisée.

---

## 1. Correspondance des routes (`paths`)

| Ancienne route (`v1.1`) | Nouvelle route (`v1.2`) | État | Rupture | Modification frontend requise |
| :--- | :--- | :--- | :---: | :--- |
| `POST /auth/register/organization` (`registerOrganization`) | *(Supprimée — flux remplacé par `/partnership-requests`)* | **Supprimée** | **Oui** | Supprimer toute inscription publique directe d'organisme. Orienter les futurs partenaires vers l'inscription étudiant puis le formulaire « Devenir organisme partenaire » (`/partnership-requests`). |
| `POST /auth/register/student` (`registerStudent`) | `POST /auth/register/student` (`registerStudent`) | **Modifiée** | **Mineure** | Route conservée. Ajouter `termsAccepted: true` et `privacyNoticeAcknowledged: true` requis (distincts du consentement de partage) ; les champs académiques/pays deviennent optionnels ; supprimer tout choix de rôle. |
| `POST /auth/login` (`loginUser`) | `POST /auth/login` (`loginUser`) | **Conservée** | Non | Connexion unique pour tous les rôles. Gérer `emailVerified === false` après connexion (afficher bannière de vérification et bloquer les actions restreintes). |
| `GET /auth/me` (`getCurrentUser`) | `GET /auth/me` (`getCurrentUser`) | **Modifiée** | **Oui** | Lire `grantedRoles`, `availableWorkspaces`, `activeWorkspace`, `activeOrganizationId`, `emailVerified`, `organizationMemberships` au lieu de `role` et `linkedEntityId`. |
| — *(absente)* | `POST /auth/verify-email` (`verifyEmail`) | **Ajoutée** | Non | Brancher la page/route de validation de lien email (`{ token }`). |
| — *(absente)* | `POST /auth/resend-verification` (`resendVerificationEmail`) | **Ajoutée** | Non | Brancher le bouton « Renvoyer l'email de vérification » (gère réponse générique `202` et `429`). |
| — *(absente)* | `POST /auth/workspace/switch` (`switchWorkspace`) | **Ajoutée (`SF-010D`)** | Non | `Authorization: Bearer` obligatoire (aucun fallback cookie), contrôle d'origine, `{ targetRole, organizationId }` (`400`/`403`/`429`), audit `WORKSPACE_SWITCHED`. |
| `POST /auth/refresh`, `/auth/logout` | Identiques (`v1.2.2` : `403`/`429` explicites, logout Option A session courante) | **Conservées (`SF-010D`)** | **Mineure** *(comportement logout & CSRF)* | `credentials: 'include'` + `XSRF-TOKEN` / `X-XSRF-TOKEN` signés et liés à la session (`403` si absents/invalides). `/auth/logout` révoque uniquement la session courante (les autres appareils restent connectés). Coordonner `/auth/refresh` en `single-flight` / multi-onglets (rotation stricte `0s`). |
| `POST /auth/password/forgot`, `/auth/password/reset` | Identiques (`v1.2.1` : `202` vide / `204` vide + audit `PASSWORD_RESET`) | **Conservées (`SF-010C`)** | Non | Réponses sans corps JSON : `/forgot` retourne toujours `202`, `/reset` retourne `204` ou `400` et révoque toutes les sessions actives. |
| `GET /scholarships` (`searchScholarships`) | `GET /scholarships` (`searchScholarships`), `GET /scholarships/search` (`searchScholarshipsPage`), `GET /scholarships/{scholarshipId}` (`getScholarshipById`) | **Enrichie (`SF-031`)** | Non | Tolérer `organizationId: null` et `organizationType: null` pour les émetteurs externes (`v1.2.4`) ; utiliser `/scholarships/search` pour la pagination et envoyer les valeurs wire exactes des enums (`Master`, `Informatique & Systèmes`, etc.). |
| — *(workflow éditorial)* | `POST /admin/scholarships/{id}/submit-review`, `/publish`, `/archive` & `/curation/scholarships*`, `/curation/sources*`, `/curation/duplicates*` | **Implémentées (`SF-032`)** | **Mineure** | `CurateScholarshipRequest.updatedFields` utilise désormais `UpdateScholarshipDraftRequest` (patch partiel). Respecter la règle des quatre yeux (`403` si l'auteur vérifie son propre brouillon) et `expectedVersion` sur `/publish`. |
| `GET /eligibility/evaluate/{id}`, `POST /eligibility/simulate` | Identiques (`v1.2.6` : `HypotheticalStudentProfile`, `404` sur bourse non publiée, `ruleSetVersion`/`compatibilityScore`/`dataCompletenessRate`, `ruleCode`/`blocking`/`recommendedAction`) | **Implémentées (`SF-040`)** | Non *(additif)* | Brancher le frontend sur l'évaluation serveur (`GET` persiste le dernier snapshot ; `POST` est 100 % sans état). Afficher obligatoirement `legalDisclaimer` et ne jamais présenter `compatibilityScore` comme une probabilité d'admission. |
| `GET/POST/DELETE /students/me/favorites*`, `GET /students/me/recommendations` | Identiques (`v1.2.7` : tag `StudentDiscovery`, `includeExpired`/`limit`/`offset`, `DELETE` idempotent `200`, `preferenceScore 0..100`) | **Implémentées (`SF-070`)** | **Mineure** *(types TS & échelle `0..100`)* | Adapter `scholarfindServices.ts` : `GET /favorites` retourne `EvaluatedScholarshipItem[]`, `POST`/`DELETE` retournent `string[]`, afficher le bandeau `coldStart` et le badge `EXPIRED` sur les favoris expirés. Voir [frontend-recommendation-integration-sf-070.md](file:///d:/scholarfind-backend/docs/frontend-recommendation-integration-sf-070.md). |
| `PATCH /admin/users/{userId}/role` (`changeUserRole`) | `PUT /admin/users/{userId}/roles` (`updateUserRoles`) | **Remplacée** | **Oui** | Écran Admin Utilisateurs : passer de `{ role }` à `{ grantedRoles: UserRole[], reason }` ; interdire l'écrasement de `STUDENT` lors de l'ajout de `ORGANIZATION`. |
| `POST /organizations/me/evaluators` | `POST /organizations/me/evaluators` | **Dépréciée** | Non | Conservée en façade vers `OrganizationMembership(EVALUATOR)`. Migrer l'UI vers `/organizations/me/members`. |
| — *(absente)* | `GET/POST /organizations/me/members`, `PATCH/DELETE /organizations/me/members/{memberId}` | **Ajoutées** | Non | Écran Équipe organisme : gérer `OWNER`, `ORG_ADMIN`, `MANAGER`, `EVALUATOR` et statuts `INVITED`/`ACTIVE`/`SUSPENDED`/`REVOKED`. |
| — *(absente)* | `POST /partnership-requests`, `GET/PUT /partnership-requests/me/{id}`, `/documents*`, `/submit` | **Ajoutées** | Non | Brancher le tunnel étudiant multi-étapes (brouillon souple, upload sécurisé PDF/JPEG/PNG, soumission définitive, suivi statuts & demandes d'infos). |
| — *(absente)* | `GET /admin/partnership-requests*`, `/review`, `/request-more-info`, `/approve`, `/reject` | **Ajoutées** | Non | Brancher la console d'instruction Admin des demandes de partenariat et téléchargement sécurisé des justificatifs. |

---

## 2. Correspondance des schémas / DTO

| Ancien DTO / champ (`v1.1`) | Nouveau DTO / champ (`v1.2`) | Rupture | Impact & action frontend / backend |
| :--- | :--- | :---: | :--- |
| `RegisterOrganizationRequest` | *(Supprimé)* | **Oui** | Remplacé par `CreatePartnershipRequestDraft` + `UpdatePartnershipRequestDraft`. |
| `RegisterStudentRequest` (`nationality` & `residenceCountry` requis) | `RegisterStudentRequest` (`termsAccepted`, `privacyNoticeAcknowledged` requis ; pays/niveaux optionnels) | **Oui** | Adapter le validateur de formulaire d'inscription ; conserver la distinction avec le consentement de visibilité institutionnelle. |
| `UserAccount.role`, `UserAccount.linkedEntityId` | `UserAccount.grantedRoles`, `availableWorkspaces`, `activeWorkspace`, `activeOrganizationId`, `emailVerified`, `emailVerifiedAt`, `studentProfileId`, `organizationMemberships` (`role`/`linkedEntityId` dépréciés readOnly) | **Oui** | **`grantedRoles` est l'unique source de vérité.** Mettre à jour le store d'authentification React pour lire `grantedRoles` et `organizationMemberships`, et ne plus s'appuyer sur `role`/`linkedEntityId`. |
| `ChangeUserRoleRequest { role }` | `UpdateUserRolesRequest { grantedRoles, reason }` | **Oui** | Adapter la modale admin d'édition des rôles. |
| `OrganizationProfile.userId` (1-1 requis) & `evaluators` | `OrganizationProfile.members` (`OrganizationMembership[]`), `userId` (`nullable, deprecated`), `evaluators` (`deprecated`) | **Oui** | Lire `organization.members` pour afficher les représentants et évaluateurs. |
| `AuditLogEntry` (`timestamp`, `actorRole: UserRole`, 6 `AuditActionType`) | `AuditLogEntry` aligné `AuditLogEntity` (`occurredAt` `date-time`, `actorUserId`, `actorRole: AuditActorRole` 5 valeurs dont `SYSTEM`, `actorRolesSnapshot`, `actionType` 25 valeurs dont `PASSWORD_RESET`, `REFRESH_TOKEN_REUSE_DETECTED`, `AUTH_LOGOUT`, `WORKSPACE_SWITCHED`, `SESSION_REVOKED`, `SCHOLARSHIP_SUBMITTED_FOR_REVIEW`, `SCHOLARSHIP_PUBLISHED`, `SCHOLARSHIP_ARCHIVED`, `OFFICIAL_SOURCE_UPDATED`, `DUPLICATE_RESOLVED`, `targetType` 8 valeurs, `targetId`, `previousState`, `newState`, `reason`, `correlationId`) | **Oui** | Adapter la table Admin « Journal d'audit » et tout `switch` TypeScript exhaustif sur `occurredAt` et les 25 valeurs de `AuditActionType`. |
| `ApplicationRecordPage`, `CandidateProfilePage`, `PublicScholarshipFilters` | *(Supprimés)* | **Non** | Schémas provisoires jamais utilisés ni référencés dans aucun endpoint. |
| `EligibilityReport`, `CriterionEvaluationItem`, `SimulateEligibilityRequest` | Enrichis (`ruleSetVersion`, `compatibilityScore`, `dataCompletenessRate`, `ruleCode`, `blocking`, `recommendedAction`) + `HypotheticalStudentProfile` (`SF-040`, `v1.2.6`) | **Non** *(additif)* | Les nouveaux champs sont optionnels côté schéma ; mettre à jour les types TypeScript pour exploiter `compatibilityScore`, `dataCompletenessRate`, `ruleCode`, `blocking` et `recommendedAction` sans modifier les 4 verdicts ni les 4 statuts par critère. |
| `EvaluatedScholarshipItem`, `RecommendationResponse` | Enrichis (`savedAt`, `recommendationScore`, `saved`, `algorithmVersion`, `evaluatedAt`, `coldStart`, `totalCandidatesEvaluated`) + `preferenceScore` normalisé `0..100` (`SF-070`, `v1.2.7`) | **Oui** *(échelle `preferenceScore` & retours favoris)* | Migrer l'échelle `0..3` vers `0..100` (`50` neutre si préférences absentes), typer `GET /favorites` en `EvaluatedScholarshipItem[]` et `POST`/`DELETE` en `string[]`. |

---

## 3. Matrice d'autorisation et politique `emailVerified=false`

### A. Politique `emailVerified=false`
| Opération | Autorisée si `emailVerified=false` ? | Statut HTTP attendu |
| :--- | :---: | :--- |
| `POST /auth/login`, `GET /auth/me`, `POST /auth/refresh`, `POST /auth/logout` | **Oui** | `200` / `204` |
| `POST /auth/verify-email`, `POST /auth/resend-verification` | **Oui** | `200` / `202` |
| `GET /scholarships`, `GET /scholarships/search`, `GET /scholarships/{id}`, `GET /public/plans` | **Oui** | `200` |
| `GET/PUT /students/me/profile`, `/academic-records*`, `/preferences`, `/dashboard`, `/profile-completion` | **Oui** | `200` / `201` / `204` |
| `GET/POST/DELETE /students/me/favorites*`, `GET /students/me/recommendations`, `/eligibility/*` | **Oui** | `200` / `201` / `204` |
| `POST /partnership-requests`, `GET/PUT /partnership-requests/me*`, `GET/DELETE /documents*` | **Oui** | `200` / `201` / `204` |
| `POST /partnership-requests/me/{id}/documents` (téléversement justificatifs, `<= 10 Mo` / `10 485 760` octets) | **NON** | **`403 Forbidden`** (`413`/`415` si taille `> 10 Mo` ou type invalide) |
| `POST /partnership-requests/me/{id}/submit` (soumission partenariat) | **NON** | **`403 Forbidden`** |
| `POST /students/me/applications` (soumission candidature) | **NON** | **`403 Forbidden`** |
| `PATCH /students/me/privacy` (activation partage institutionnel à `true`) | **NON** | **`403 Forbidden`** |
| `PATCH /students/me/privacy` (révocation partage institutionnel à `false`, Loi n° 2024/017) | **Oui** *(toujours autorisée)* | `200 OK` |

### B. Politique multi-rôles, bascule d'espace & justificatifs
- **`grantedRoles` vs `availableWorkspaces` / `activeWorkspace` (`UserRole` réutilisé)** : le contrat réutilise l'enum `UserRole` (`STUDENT`, `ORGANIZATION`, `CURATOR`, `ADMIN`) plutôt qu'un enum dupliqué `WorkspaceType`, tout en préservant strictement la distinction logique entre les rôles attribués au compte (`grantedRoles`, source de vérité unique sans doublon ni tableau vide), les espaces réellement ouverts à la session (`availableWorkspaces`), et l'espace courant (`activeWorkspace`, avec `activeOrganizationId`).
- **`POST /auth/workspace/switch`** : `SwitchWorkspaceRequest.targetRole` n'est accepté que s'il appartient aux espaces accessibles du compte (`availableWorkspaces`/`grantedRoles`, sinon `403 Forbidden`). Lorsque `targetRole=ORGANIZATION`, `organizationId` est obligatoire et vérifié contre un `OrganizationMembership(ACTIVE)` sur un organisme `VERIFIED` ; lorsque `targetRole` vaut `STUDENT`, `CURATOR` ou `ADMIN`, `organizationId` doit être absent ou `null` (`400 BadRequest` sinon). **La bascule ne crée ni rôle ni permission.**
- **Header `X-Organization-Id`** : optionnel sur `/organizations/me/*`, strictement validé contre `activeOrganizationId` en session (tout écart → `403`).
- **`/organizations/me/members*`** : lecture par tout membre `ACTIVE` ; ajout/modification/révocation réservés à `OWNER` ou `ORG_ADMIN` ; révocation ou rétrogradation du dernier `OWNER` actif interdite (`409`).
- **`/admin/partnership-requests/*`** : rôle `ADMIN` requis ; auto-instruction / auto-validation strictement interdites (`applicantUserId == currentAdminId` → `403`, sans imposer de procédure à deux administrateurs distincts).
- **Téléchargement justificatifs (`<= 10 Mo` / `10 485 760` octets, PDF/JPEG/PNG)** : réservé au demandeur propriétaire (`/partnership-requests/me/.../download`) ou à un `ADMIN` (`/admin/partnership-requests/.../download`, audité `PARTNERSHIP_DOCUMENT_ACCESSED`) ; contrôle réel par magic bytes ; aucune URL publique permanente.

### C. Distinction brouillon (`DRAFT`) vs soumission définitive (`/submit`)
- **`POST /partnership-requests` & `PUT /partnership-requests/me/{requestId}`** : créent ou mettent à jour un **brouillon souple (`DRAFT` ou `MORE_INFO_REQUIRED`)** sans champs obligatoires exhaustifs, autorisé même si `emailVerified=false` afin que l'utilisateur puisse préparer son dossier progressivement dans le tunnel frontend.
- **`POST /partnership-requests/me/{requestId}/documents`** : exige `emailVerified=true` (`403` sinon), contrôle type MIME + magic bytes (`PDF`/`JPEG`/`PNG`) et taille maximale de **`10 Mo` (`10 485 760` octets)** (`413`/`415` sinon).
- **`POST /partnership-requests/me/{requestId}/submit`** : exige `emailVerified=true` (`403` sinon), déclenche la validation métier complète (coordonnées officielles, SIRET/identifiant légal, justificatif requis selon le type d'organisme), verrouille la demande en `SUBMITTED` et interdit l'ouverture parallèle d'une autre demande active.

### D. Politique JWT, cookies `HttpOnly`, CORS et CSRF
- **Jetons d'accès JWT courts** : transmis en en-tête `Authorization: Bearer <token>`, portant le contexte utilisateur et `tokenVersion`, avec révocation effective immédiate côté serveur en cas de déconnexion, changement de rôles, réinitialisation de mot de passe ou révocation de `OrganizationMembership`.
- **Rotation et révocation des refresh tokens** : `POST /auth/refresh` opère par **rotation stricte sans fenêtre de grâce (`0s`)** (invalidation atomique de l'ancien refresh token, détection de réutilisation entraînant la révocation persistée de la famille de sessions + `REFRESH_TOKEN_REUSE_DETECTED` avant réponse `401`) ; `POST /auth/logout` révoque uniquement la session courante et sa famille (`LOGOUT`, `AUTH_LOGOUT`, préservant les autres appareils ; l'incrément global `tokenVersion` reste réservé à `PASSWORD_RESET`, désactivation de compte ou future déconnexion globale).
- **Mode cookie `HttpOnly` (recommandé en navigateur)** : `HttpOnly; Secure; SameSite=Lax`, envoyé automatiquement avec `credentials: 'include'` sur `/auth/refresh` et `/auth/logout`. Le mode corps JSON reste toléré pour les clients non-navigateurs (Postman/CLI).
- **CORS & protection CSRF** : origines explicitement autorisées par liste blanche stricte (jamais `*` avec `Allow-Credentials: true`), vérification serveur `Origin`/`Referer` + mécanisme anti-CSRF requis sur les mutations reposant sur cookies (`/auth/refresh`, `/auth/logout`).

### E. Frontière entre validation contractuelle OpenAPI (SF-005) et règles métier runtime (`SF-010` / `SF-015`)
- **Vérifiable au niveau du schéma OpenAPI (`SF-005`)** : présence et structure des routes/opérations/codes HTTP (`200/201/202/204/400/401/403/404/409/413/415/422/429`), propriétés obligatoires vs optionnelles, valeurs d'enums (`UserRole`, `OrganizationMemberRole`, `OrganizationMembershipStatus`, `PartnershipRequestStatus`, `PartnershipDocumentType`, `AuditActionType`, `AuditActorRole`, `AuditTargetType`), contraintes syntaxiques (`minLength`, `minItems`, `uniqueItems`, `maximum: 10485760`), dépréciations et génération des DTO/API Java.
- **Règles métier runtime (tests dédiés en `SF-010` / `SF-015`)** : unicité `(user_id, organization_id)` en BDD, maintien d'au moins un `OWNER` actif, blocage effectif `403` si `emailVerified=false`, contrôle des magic bytes, unicité des brouillons/demandes actives et prévention des doubles organismes, atomicité transactionnelle de l'approbation, hachage SHA-256 des tokens email et rotation/révocation JWT/cookies.

### F. Évolution additive `v1.2.12` (`SF-051D` — Planification d'ingestion & Tableau de bord)
- **Opérations ajoutées** : `GET /api/v1/admin/ingestion/schedules` (`ADMIN`/`CURATOR`), `PUT /api/v1/admin/ingestion/schedules/{sourceId}` (`ADMIN`), `POST /api/v1/admin/ingestion/schedules/{sourceId}/trigger` (`ADMIN`), `GET /api/v1/admin/ingestion/dashboard` (`ADMIN`/`CURATOR`).
- **Schémas ajoutés** : `IngestionScheduleState`, `UpsertIngestionScheduleRequest`, `IngestionSchedule`, `IngestionDashboardCostMetrics`, `IngestionDashboard`.
- **Rétrocompatibilité** : 100 % additive, zéro champ supprimé ou renommé ; SHA-256 : `39fa335889a9b8c354e772ff9169ce96d02bff3cd3907799be6de32e605e6d55`.

### G. Évolution additive `v1.2.13` (`SF-051E` — Moteur de découverte automatique)
- **Opérations ajoutées (`DiscoveryApi`)** : `GET/POST/PATCH /admin/discovery/sources*`, `GET/POST /admin/discovery/runs*`, `GET /admin/discovery/candidates*`, `POST /admin/discovery/candidates/{candidateId}/accept|reject|ingest`, `GET /admin/discovery/dashboard`.
- **Rétrocompatibilité** : 100 % additive, zéro champ supprimé ou renommé ; SHA-256 : `189a5ccb5509469d6784a86c838650fac1bc801bc1309867b6695ef5636831c5`.

### H. Évolution additive `v1.2.14` (`SF-015A` — Fondation Organismes & Multi-Espaces)
- **Opérations activées (`OrganizationsApi` / `AdminApi`)** : `GET/PUT /organizations/me` (avec contrôle strict `X-Organization-Id`), `GET /admin/organizations`, `PATCH /admin/organizations/{organizationId}/verify` (`VerifyOrganizationRequest.reason`, réponse `409`).
- **Rétrocompatibilité** : 100 % additive ; SHA-256 : `e3175b4b1d0ad9ba50d1d971682e44acef11354d4b47129296050331a9175828`.

### I. Évolution additive `v1.2.15` (`SF-016` — Rôle technique `USER` & Profil étudiant optionnel)
- **Opérations ajoutées** : `POST /auth/register` (`registerAccount`, `RegisterAccountRequest`, public → `201 AuthResponse` avec `USER` seul et `studentProfileId: null`) et `POST /students/me/profile/activate` (`activateStudentProfile`, `x-required-roles: [USER, STUDENT]`, `emailVerified=true` requis pour toute nouvelle activation → `200 StudentProfileActivationResponse` idempotent sans bascule automatique d'espace).
- **Enums étendues** : `UserRole` (`USER`, `STUDENT`, `ORGANIZATION`, `CURATOR`, `ADMIN`) et `AuditActorRole` (`USER`, `STUDENT`, `ORGANIZATION`, `CURATOR`, `ADMIN`, `SYSTEM`).
- **Alignements `x-required-roles`** : `USER` ajouté sur `/auth/me`, `/auth/logout`, `/auth/workspace/switch`, `/partnership-requests/**` (`SF-080`) et `/notifications/**` (`SF-100`). Convention future `SF-015B` : `/api/v1/me/organization-invitations`.
- **Rétrocompatibilité** : 100 % additive sur `POST /auth/register/student` et les comptes étudiants existants ; SHA-256 : `712f6e20c2ac5117ec54fd271eaabe46941d9d32a5a0d6b9264b88938a633a55`. Guide : [frontend-account-integration-sf-016.md](file:///d:/scholarfind-backend/docs/frontend-account-integration-sf-016.md).
