# Guide d'intégration Frontend — `SF-015A` (Fondation Organismes & Multi-Espaces)

- **Contrat OpenAPI de référence** : `contracts/openapi/scholarfind-api.yaml` — **`v1.2.14`**
- **SHA-256 du contrat** : `e3175b4b1d0ad9ba50d1d971682e44acef11354d4b47129296050331a9175828`
- **Migration Liquibase associée** : `017-create-organizations-and-memberships.yaml`

---

## 1. Parcours multi-espaces & bascule vers un organisme

Le backend expose désormais les appartenances réelles dans `GET /api/v1/auth/me` et `POST /api/v1/auth/login` :

- `user.grantedRoles` : contient `["STUDENT", "ORGANIZATION"]` dès qu'un utilisateur est rattaché à au moins un organisme vérifié (le rôle `STUDENT` est **toujours conservé**).
- `user.availableWorkspaces` : contient `"ORGANIZATION"` uniquement tant que l'utilisateur détient au moins un membership `ACTIVE` sur un organisme `VERIFIED`.
- `user.organizationMemberships` : liste des organismes accessibles (`organizationId`, `organizationName`, `memberRole`, `status`).

### Basculer la session courante vers un organisme
```http
POST /api/v1/auth/workspace/switch
Authorization: Bearer <accessToken>
Origin: http://localhost:5173
Content-Type: application/json

{
  "targetRole": "ORGANIZATION",
  "organizationId": "<uuid-organisme>"
}
```
- **Effet** : met à jour uniquement la session courante (`activeWorkspace = "ORGANIZATION"`, `activeOrganizationId = "<uuid>"`). Les autres onglets/appareils avec d'autres sessions ne sont pas modifiés.
- Pour changer d'organisme (Org A → Org B), rappeler `POST /api/v1/auth/workspace/switch` avec le nouvel `organizationId`.

---

## 2. Endpoints activés en `SF-015A`

### 2.1 Espace `ORGANIZATION` (session basculée sur `ORGANIZATION`)

| Méthode & Route | Responsabilités autorisées | En-tête `X-Organization-Id` | Réponses |
|---|---|---|---|
| `GET /api/v1/organizations/me` | Tous les membres `ACTIVE` (`OWNER`, `ORG_ADMIN`, `MANAGER`, `EVALUATOR`) d'un organisme `VERIFIED` | Optionnel ; si fourni : UUID valide (`400` sinon) **strictement égal** à `activeOrganizationId` (`403` sinon) | `200 OrganizationProfile`, `400`, `401`, `403` |
| `PUT /api/v1/organizations/me` | **`OWNER` et `ORG_ADMIN` uniquement** (`MANAGER`/`EVALUATOR` → `403`) | Identique | `200 OrganizationProfile`, `400`, `401`, `403` |

Champs modifiables via `PUT /api/v1/organizations/me` (`UpdateOrganizationProfileRequest`) :
- `officialName` (`2..200`), `address` (`<= 300`), `website` (`<= 500`, `http://` ou `https://` uniquement), `contactEmail` (`email <= 255`), `contactPersonName` (`2..150`), `contactPersonRole` (`<= 150`), `description` (`<= 4000`).

### 2.2 Espace `ADMIN` (session basculée sur `ADMIN`)

| Méthode & Route | Rôle requis | Paramètres / Corps | Réponses |
|---|---|---|---|
| `GET /api/v1/admin/organizations` | `ADMIN` | `?page=0&size=20&verificationStatus=VERIFIED\|PENDING\|SUSPENDED\|REJECTED` | `200 OrganizationProfilePage`, `401`, `403` |
| `PATCH /api/v1/admin/organizations/{organizationId}/verify` | `ADMIN` | `{ "verificationStatus": "SUSPENDED", "reason": "Motif d'audit optionnel (<= 500 car.)" }` | `200 OrganizationProfile`, `400`, `401`, `403`, `404`, `409` |

### Gestion côté UI lors d'une suspension d'organisme (`401`)
Lorsqu'un administrateur suspend ou rejette un organisme `VERIFIED` :
- Toutes les sessions actives positionnées sur cet organisme sont **immédiatement révoquées** (`ORG_ACCESS_REVOKED`) et reçoivent **`401 Unauthorized`** au prochain appel.
- Le frontend doit nettoyer l'état de session de cet onglet et rediriger vers la reconnexion (l'utilisateur conserve néanmoins l'accès à son espace `STUDENT` et à ses autres organismes).

---

## 3. Endpoints volontairement fermés (`403`) jusqu'aux lots suivants

Conformément à la politique `default-deny`, les routes suivantes retournent **`403 Forbidden`** en `SF-015A` et seront ouvertes dans les lots dédiés :
- **Lot `SF-015B` (à venir)** : `/api/v1/organizations/me/members*`, `/api/v1/organizations/me/evaluators`, futur `/api/v1/organizations/me/leave`, futures invitations côté étudiant.
- **Lots Phase 3 (`SF-081` / `SF-090` / `SF-110`)** : `/organizations/me/scholarships*`, `/talent-pool*`, `/invitations*`, `/applications*`, `/campaigns*`, `/subscription*`.
