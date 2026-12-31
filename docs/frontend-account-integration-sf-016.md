# Guide d'intégration Frontend — `SF-016` (Identité générique `USER` & Activation volontaire du profil étudiant)

- **Contrat OpenAPI de référence** : `contracts/openapi/scholarfind-api.yaml` — **`v1.2.15`**
- **SHA-256 du contrat** : `712f6e20c2ac5117ec54fd271eaabe46941d9d32a5a0d6b9264b88938a633a55`
- **Migration Liquibase associée** : `018-decouple-user-identity-from-student.yaml`
- **ADR de référence** : [ADR-013](adr/ADR-013-account-identity-and-optional-student-profile.md)

---

## 1. Nouveautés contractuelles (`v1.2.15`) et 5e espace `USER`

Le type `UserRole` évolue de manière additive pour intégrer le rôle technique de base **`USER`** :

```ts
export type UserRole = 'USER' | 'STUDENT' | 'ORGANIZATION' | 'CURATOR' | 'ADMIN';
```

### Invariants garantis côté backend
- `UserAccount.grantedRoles` : toujours non vide (`minItems: 1`). Source de vérité unique des droits cumulés.
- `UserAccount.availableWorkspaces` : toujours non vide (`minItems: 1`). Contient uniquement les espaces **réellement accessibles** (`ORGANIZATION` est masqué dès que l'utilisateur n'a plus de membership `ACTIVE` sur un organisme `VERIFIED`).
- `UserAccount.activeWorkspace` : toujours **non null** (`UserRole`). Détermine l'espace actif et les permissions de la session courante.
- `UserAccount.studentProfileId` : **`string | null`** (`null` pour tout compte non-étudiant `USER` ou `USER + ORGANIZATION`).
- **Comptes étudiants historiques préservés** : un étudiant inscrit via `POST /api/v1/auth/register/student` conserve `grantedRoles: ["STUDENT"]` et `activeWorkspace: "STUDENT"` (aucun `USER` ajouté).

### Précédence de l'espace actif à la connexion (`POST /api/v1/auth/login`)
`STUDENT > CURATOR > ADMIN > ORGANIZATION > USER`

Le backend ne sélectionne jamais un espace inaccessible :
- Compte `USER` seul → connexion directe sur `USER`.
- Compte `USER + ORGANIZATION` (avec organisme `VERIFIED` et membership `ACTIVE`) → connexion sur `ORGANIZATION`.
- Compte `USER + ORGANIZATION` ayant perdu son dernier organisme vérifié → connexion automatique sur **`USER`** (`studentProfileId: null`, zéro erreur `401`, aucun profil étudiant créé).

---

## 2. Tableau de bord compte générique & sélecteur d'espace

### 2.1 Écran dédié `activeWorkspace === 'USER'` (« Mon compte »)
Lorsqu'un utilisateur arrive sur `activeWorkspace === 'USER'`, le frontend doit afficher un **tableau de bord compte générique** (sans aucun écran académique étudiant) proposant :
1. **Statut du compte & vérification email** (`emailVerified`, bouton « Renvoyer l'email de vérification » si `false`).
2. **Espace Partenaire / Organisme** :
   - Lien vers la future demande de partenariat (`POST /api/v1/partnership-requests` — `SF-080`, actuellement `403` jusqu'à livraison `SF-080`).
   - Lien vers les futures invitations d'équipe organisme sous **`/api/v1/me/organization-invitations`** (`SF-015B`, non encore implémenté — ne pas appeler tant que `SF-015B` n'est pas activé).
3. **Activation volontaire de l'espace étudiant (opt-in)** :
   - Affiché uniquement si `!user.grantedRoles.includes('STUDENT')`.
   - Désactivé avec message explicatif tant que `!user.emailVerified`.
   - Appelle `POST /api/v1/students/me/profile/activate` puis propose un bouton explicite « Basculer vers mon espace Étudiant » (`POST /api/v1/auth/workspace/switch` avec `{ "targetRole": "STUDENT" }`).

### 2.2 Sélecteur d'espace (Workspace Switcher) — Règle critique pour `USER + ORGANIZATION`
> **IMPORTANT** : Ne masquez **PAS** `'USER'` dans le sélecteur d'espace lorsqu'il figure dans `user.availableWorkspaces` !
>
> Un représentant institutionnel (`grantedRoles: ["ORGANIZATION", "USER"]`) connecté sur `activeWorkspace: "ORGANIZATION"` **doit pouvoir revenir sur son espace `"USER"`** (« Mon compte ») pour :
> - activer volontairement son profil étudiant (`POST /api/v1/students/me/profile/activate` retourne **`403`** si appelé depuis l'espace `ORGANIZATION` et exige `activeWorkspace === 'USER'`),
> - gérer son compte personnel ou consulter ses futures invitations d'autres organismes (`/api/v1/me/organization-invitations`).

### 2.3 Checklist d'adaptation TypeScript / React
- Mettre à jour tout `Record<UserRole, ...>` et `switch (role)` exhaustif pour inclure `'USER'` (ex. libellé `Mon compte`, route `/account`).
- Guards de routes :
  - `/students/**` et `/eligibility/**` : exiger `activeWorkspace === 'STUDENT'` (jamais `'USER'`).
  - `/organizations/**` : exiger `activeWorkspace === 'ORGANIZATION'`.
  - `/account` & bouton d'activation étudiante : autoriser `activeWorkspace === 'USER'`.
- Ne jamais basculer automatiquement de workspace après `POST /api/v1/students/me/profile/activate` : lire `response.user` et laisser l'utilisateur déclencher `POST /api/v1/auth/workspace/switch`.

---

## 3. Parcours et exemples JSON réels anonymisés

> Tous les payloads ci-dessous ont été capturés directement contre le backend `SF-016` en fonctionnement (PostgreSQL 17 + Mailpit), avec uniquement le JWT remplacé par `<RS256_JWT_ACCESS_TOKEN>`.

### 3.1 Inscription générique (`POST /api/v1/auth/register` → `201 Created`)
**Requête** (aucun champ de rôle ni champ académique) :
```json
{
  "firstName": "Claire",
  "lastName": "Mbarga",
  "email": "claire.mbarga@institution.example.org",
  "password": "PartnerPass#2026!",
  "termsAccepted": true,
  "privacyNoticeAcknowledged": true
}
```
**Réponse réelle (`201 Created` + cookies `sf_refresh` HttpOnly et `XSRF-TOKEN`)** :
```json
{
  "accessToken": "<RS256_JWT_ACCESS_TOKEN>",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "499c1d38-21e4-4270-8023-678e5e8978bf",
    "fullName": "Claire Mbarga",
    "email": "claire.mbarga@institution.example.org",
    "emailVerified": false,
    "emailVerifiedAt": null,
    "grantedRoles": [
      "USER"
    ],
    "availableWorkspaces": [
      "USER"
    ],
    "activeWorkspace": "USER",
    "activeOrganizationId": null,
    "studentProfileId": null,
    "organizationMemberships": [],
    "active": true,
    "createdAt": "2026-12-30T16:41:16.0318755Z",
    "linkedEntityId": null,
    "role": "USER"
  }
}
```

### 3.2 Inscription étudiante conservée (`POST /api/v1/auth/register/student` → `201 Created`)
**Réponse réelle (`201 Created` — `STUDENT` uniquement, sans `USER`, avec `studentProfileId`)** :
```json
{
  "accessToken": "<RS256_JWT_ACCESS_TOKEN>",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "92bc8b97-c02e-4cde-8e62-7eada8c2fa12",
    "fullName": "Paul Tchinda",
    "email": "paul.tchinda@etudiant.example.cm",
    "emailVerified": false,
    "emailVerifiedAt": null,
    "grantedRoles": [
      "STUDENT"
    ],
    "availableWorkspaces": [
      "STUDENT"
    ],
    "activeWorkspace": "STUDENT",
    "activeOrganizationId": null,
    "studentProfileId": "c422a393-a904-48f9-a315-3b7cf99fd031",
    "organizationMemberships": [],
    "active": true,
    "createdAt": "2026-12-30T16:41:35.729006Z",
    "linkedEntityId": "c422a393-a904-48f9-a315-3b7cf99fd031",
    "role": "STUDENT"
  }
}
```

### 3.3 Connexion `USER` (`POST /api/v1/auth/login` → `200 OK`)
```json
{
  "accessToken": "<RS256_JWT_ACCESS_TOKEN>",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "499c1d38-21e4-4270-8023-678e5e8978bf",
    "fullName": "Claire Mbarga",
    "email": "claire.mbarga@institution.example.org",
    "emailVerified": false,
    "emailVerifiedAt": null,
    "grantedRoles": [
      "USER"
    ],
    "availableWorkspaces": [
      "USER"
    ],
    "activeWorkspace": "USER",
    "activeOrganizationId": null,
    "studentProfileId": null,
    "organizationMemberships": [],
    "active": true,
    "createdAt": "2026-12-30T16:41:16.031876Z",
    "linkedEntityId": null,
    "role": "USER"
  }
}
```

### 3.4 Profil de session courant (`GET /api/v1/auth/me` → `200 OK`)
```json
{
  "id": "499c1d38-21e4-4270-8023-678e5e8978bf",
  "fullName": "Claire Mbarga",
  "email": "claire.mbarga@institution.example.org",
  "emailVerified": false,
  "emailVerifiedAt": null,
  "grantedRoles": [
    "USER"
  ],
  "availableWorkspaces": [
    "USER"
  ],
  "activeWorkspace": "USER",
  "activeOrganizationId": null,
  "studentProfileId": null,
  "organizationMemberships": [],
  "active": true,
  "createdAt": "2026-12-30T16:41:16.031876Z",
  "linkedEntityId": null,
  "role": "USER"
}
```

### 3.5 Activation volontaire du profil étudiant — 1er appel (`POST /api/v1/students/me/profile/activate` → `200 OK`)
*(Requiert `Authorization: Bearer`, `activeWorkspace` dans `USER`/`STUDENT` et `emailVerified: true`. Noter que `activeWorkspace` reste `"USER"`.)*
```json
{
  "studentProfileId": "a1d6d4d1-5fe8-49ed-9d28-a0f71fd7af58",
  "newlyActivated": true,
  "user": {
    "id": "499c1d38-21e4-4270-8023-678e5e8978bf",
    "fullName": "Claire Mbarga",
    "email": "claire.mbarga@institution.example.org",
    "emailVerified": true,
    "emailVerifiedAt": "2026-12-30T16:41:55.387556Z",
    "grantedRoles": [
      "STUDENT",
      "USER"
    ],
    "availableWorkspaces": [
      "STUDENT",
      "USER"
    ],
    "activeWorkspace": "USER",
    "activeOrganizationId": null,
    "studentProfileId": "a1d6d4d1-5fe8-49ed-9d28-a0f71fd7af58",
    "organizationMemberships": [],
    "active": true,
    "createdAt": "2026-12-30T16:41:16.031876Z",
    "linkedEntityId": "a1d6d4d1-5fe8-49ed-9d28-a0f71fd7af58",
    "role": "USER"
  }
}
```

### 3.6 Activation répétée idempotente (`POST /api/v1/students/me/profile/activate` → `200 OK`)
```json
{
  "studentProfileId": "a1d6d4d1-5fe8-49ed-9d28-a0f71fd7af58",
  "newlyActivated": false,
  "user": {
    "id": "499c1d38-21e4-4270-8023-678e5e8978bf",
    "fullName": "Claire Mbarga",
    "email": "claire.mbarga@institution.example.org",
    "emailVerified": true,
    "emailVerifiedAt": "2026-12-30T16:41:55.387556Z",
    "grantedRoles": [
      "STUDENT",
      "USER"
    ],
    "availableWorkspaces": [
      "STUDENT",
      "USER"
    ],
    "activeWorkspace": "USER",
    "activeOrganizationId": null,
    "studentProfileId": "a1d6d4d1-5fe8-49ed-9d28-a0f71fd7af58",
    "organizationMemberships": [],
    "active": true,
    "createdAt": "2026-12-30T16:41:16.031876Z",
    "linkedEntityId": "a1d6d4d1-5fe8-49ed-9d28-a0f71fd7af58",
    "role": "USER"
  }
}
```

### 3.7 Bascule explicite `USER` → `STUDENT` (`POST /api/v1/auth/workspace/switch` → `200 OK`)
**Requête** (`Authorization: Bearer <token>`, `Origin: http://localhost:5173`) :
```json
{
  "targetRole": "STUDENT"
}
```
**Réponse réelle (`200 OK`)** :
```json
{
  "activeWorkspace": "STUDENT",
  "activeOrganizationId": null,
  "user": {
    "id": "499c1d38-21e4-4270-8023-678e5e8978bf",
    "fullName": "Claire Mbarga",
    "email": "claire.mbarga@institution.example.org",
    "emailVerified": true,
    "emailVerifiedAt": "2026-12-30T16:41:55.387556Z",
    "grantedRoles": [
      "STUDENT",
      "USER"
    ],
    "availableWorkspaces": [
      "STUDENT",
      "USER"
    ],
    "activeWorkspace": "STUDENT",
    "activeOrganizationId": null,
    "studentProfileId": "a1d6d4d1-5fe8-49ed-9d28-a0f71fd7af58",
    "organizationMemberships": [],
    "active": true,
    "createdAt": "2026-12-30T16:41:16.031876Z",
    "linkedEntityId": "a1d6d4d1-5fe8-49ed-9d28-a0f71fd7af58",
    "role": "STUDENT"
  }
}
```

---

## 4. Réponses d'erreurs réelles (`ApiError`)

### `400 Bad Request` (validation de formulaire sur `POST /api/v1/auth/register`)
```json
{
  "timestamp": "2026-12-30T16:41:55.0718334Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Request validation failed",
  "path": "/api/v1/auth/register",
  "code": "VALIDATION_ERROR",
  "traceId": "a822a253-c0fa-47a5-947f-1ea342958ebd",
  "validationErrors": [
    {
      "field": "password",
      "reason": "la taille doit être comprise entre 8 et 2147483647"
    },
    {
      "field": "email",
      "reason": "doit être une adresse électronique syntaxiquement correcte"
    }
  ]
}
```

### `401 Unauthorized` (absence de JWT sur `POST /api/v1/students/me/profile/activate`)
```json
{
  "timestamp": "2026-12-30T16:41:55.2925141Z",
  "status": 401,
  "error": "Unauthorized",
  "message": "Authentication is required",
  "path": "/api/v1/students/me/profile/activate",
  "code": "AUTHENTICATION_REQUIRED",
  "traceId": "f0cf0171-d7c6-4f76-8ecb-260a7e6956fb",
  "validationErrors": []
}
```

### `403 Forbidden` (email non vérifié, espace actif `ORGANIZATION`/`CURATOR`/`ADMIN`, ou accès `USER` sur route métier)
```json
{
  "timestamp": "2026-12-30T16:41:55.3571424Z",
  "status": 403,
  "error": "Forbidden",
  "message": "Access denied",
  "path": "/api/v1/students/me/profile/activate",
  "code": "ACCESS_DENIED",
  "traceId": "0b458ddc-5740-4673-9d43-e5e95b51bd28",
  "validationErrors": []
}
```

### `409 Conflict` (email déjà utilisé par un compte `USER` ou `STUDENT`)
```json
{
  "timestamp": "2026-12-30T16:41:54.9932304Z",
  "status": 409,
  "error": "Conflict",
  "message": "An account with this email already exists",
  "path": "/api/v1/auth/register",
  "code": "CONFLICT",
  "traceId": "f3f506f4-7dff-4e7c-8a4a-1362f768736b",
  "validationErrors": []
}
```

### `429 Too Many Requests` (quota IP partagé entre `/auth/register` et `/auth/register/student` dépassé, accompagné de l'en-tête `Retry-After`)
```json
{
  "timestamp": "2026-12-30T16:41:55.0184588Z",
  "status": 429,
  "error": "Too Many Requests",
  "message": "Too many authentication attempts from this network address",
  "path": "/api/v1/auth/register",
  "code": "TOO_MANY_REQUESTS",
  "traceId": "a106eb68-ba6f-4f4f-9ec3-0028dc2f1b9a",
  "validationErrors": []
}
```

---

## 5. Conventions futures (non implémentées dans `SF-016`)

- **Invitations d'équipe organisme (`SF-015B`, à venir)** : seront exposées sur des routes indépendantes du profil étudiant sous **`/api/v1/me/organization-invitations`** (`GET`, `/{invitationId}/accept`, `/{invitationId}/decline`). Ne pas confondre avec `/api/v1/students/me/invitations` (invitations étudiantes à candidater depuis le vivier de talents, strictement réservées à `STUDENT`).
- **Demandes de partenariat (`SF-080`, à venir)** : `POST /api/v1/partnership-requests` et ses sous-routes autorisent déjà contractuellement `USER` dans OpenAPI `v1.2.15`, tout en restant verrouillées (`403`) côté backend jusqu'à l'implémentation de `SF-080`.
- **Notifications (`SF-100`, à venir)** : `/api/v1/notifications*` autorise contractuellement `USER` et reste verrouillé (`403`) jusqu'à `SF-100`.
