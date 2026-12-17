# Correspondance OpenAPI v1.1.0 → v1.2.1 & Plan de migration Frontend (Google AI Studio)

Ce document établit la correspondance contractuelle entre la baseline `v1.1.0` et le contrat canonique promu [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml) (`OpenAPI 3.0.3`, `info.version: 1.2.1` depuis `SF-010C`), ainsi que les adaptations requises côté frontend React / Google AI Studio.

> Le contrat OpenAPI backend [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml) (`v1.2.1`, SHA-256 : `cbc31171a65cdf1811aac91206991921c7f1e6806baf2faee8922c961966ab96`) est l'**unique source de vérité contractuelle** partagée entre le backend Spring Boot et le frontend React. Le fichier candidat temporaire de GATE A/B a été retiré après promotion.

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
| — *(absente)* | `POST /auth/workspace/switch` (`switchWorkspace`) | **Ajoutée** | Non | Appeler `{ targetRole, organizationId }` lors du changement d'espace (`STUDENT` sans `organizationId`, `ORGANIZATION` avec `organizationId`). |
| `POST /auth/refresh`, `/auth/logout` | Identiques | **Conservées (`SF-010D`)** | Non | En mode cookie refresh (`HttpOnly`), envoyer `credentials: 'include'` et jeton CSRF/origine autorisée. |
| `POST /auth/password/forgot`, `/auth/password/reset` | Identiques (`v1.2.1` : `202` vide / `204` vide + audit `PASSWORD_RESET`) | **Conservées (`SF-010C`)** | Non | Réponses sans corps JSON : `/forgot` retourne toujours `202`, `/reset` retourne `204` ou `400` et révoque toutes les sessions actives. |
| `GET /scholarships` (`searchScholarships`) | `GET /scholarships` (`searchScholarships`) | **Enrichie** | Non | Ajout de la réponse `400 BadRequest` pour paramètres/enums invalides. |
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
| `AuditLogEntry` (`timestamp`, `actorRole: UserRole`, 6 `AuditActionType`) | `AuditLogEntry` aligné `AuditLogEntity` (`occurredAt` `date-time`, `actorUserId`, `actorRole: AuditActorRole` 5 valeurs dont `SYSTEM`, `actorRolesSnapshot`, `actionType` 16 valeurs dont `PASSWORD_RESET`, `targetType` 8 valeurs, `targetId`, `previousState`, `newState`, `reason`, `correlationId`) | **Oui** | Adapter la table Admin « Journal d'audit » sur `occurredAt` et les 16 valeurs de `AuditActionType` (`EMAIL_VERIFIED` et `PASSWORD_RESET`). |
| `ApplicationRecordPage`, `CandidateProfilePage`, `PublicScholarshipFilters` | *(Supprimés)* | **Non** | Schémas provisoires jamais utilisés ni référencés dans aucun endpoint. |

---

## 3. Matrice d'autorisation et politique `emailVerified=false`

### A. Politique `emailVerified=false`
| Opération | Autorisée si `emailVerified=false` ? | Statut HTTP attendu |
| :--- | :---: | :--- |
| `POST /auth/login`, `GET /auth/me`, `POST /auth/refresh`, `POST /auth/logout` | **Oui** | `200` / `204` |
| `POST /auth/verify-email`, `POST /auth/resend-verification` | **Oui** | `200` / `202` |
| `GET /scholarships`, `GET /scholarships/page`, `GET /scholarships/{id}`, `GET /public/plans` | **Oui** | `200` |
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
- **Rotation et révocation des refresh tokens** : `POST /auth/refresh` opère par **rotation** (invalidation de l'ancien refresh token, détection de réutilisation entraînant la révocation de la famille de sessions) ; `POST /auth/logout` révoque immédiatement les refresh tokens de la session/compte et incrémente `tokenVersion`.
- **Mode cookie `HttpOnly` (recommandé en navigateur)** : `HttpOnly; Secure; SameSite=Lax`, envoyé automatiquement avec `credentials: 'include'` sur `/auth/refresh` et `/auth/logout`. Le mode corps JSON reste toléré pour les clients non-navigateurs (Postman/CLI).
- **CORS & protection CSRF** : origines explicitement autorisées par liste blanche stricte (jamais `*` avec `Allow-Credentials: true`), vérification serveur `Origin`/`Referer` + mécanisme anti-CSRF requis sur les mutations reposant sur cookies (`/auth/refresh`, `/auth/logout`).

### E. Frontière entre validation contractuelle OpenAPI (SF-005) et règles métier runtime (`SF-010` / `SF-015`)
- **Vérifiable au niveau du schéma OpenAPI (`SF-005`)** : présence et structure des routes/opérations/codes HTTP (`200/201/202/204/400/401/403/404/409/413/415/422/429`), propriétés obligatoires vs optionnelles, valeurs d'enums (`UserRole`, `OrganizationMemberRole`, `OrganizationMembershipStatus`, `PartnershipRequestStatus`, `PartnershipDocumentType`, `AuditActionType`, `AuditActorRole`, `AuditTargetType`), contraintes syntaxiques (`minLength`, `minItems`, `uniqueItems`, `maximum: 10485760`), dépréciations et génération des DTO/API Java.
- **Règles métier runtime (tests dédiés en `SF-010` / `SF-015`)** : unicité `(user_id, organization_id)` en BDD, maintien d'au moins un `OWNER` actif, blocage effectif `403` si `emailVerified=false`, contrôle des magic bytes, unicité des brouillons/demandes actives et prévention des doubles organismes, atomicité transactionnelle de l'approbation, hachage SHA-256 des tokens email et rotation/révocation JWT/cookies.
