# Guide d'intégration Frontend — SF-030 (Création & gestion manuelle des brouillons de bourses ADMIN)

Ce document décrit les **4 endpoints d'administration des brouillons de bourses** livrés dans `SF-030` sur la branche `feat/sf-030-admin-scholarship-manual`.

- **Contrat OpenAPI :** [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml) *(inchangé depuis `SF-020`)*
- **Version :** `1.2.3`
- **Empreinte SHA-256 :** `5338773ede1487cfa009db7fe04d170798aa4b44a06ceefd166a4fa3c2bc2316`
- **URL locale (dev) :** `http://localhost:8080/api/v1` (ou `18080` si `8080` est occupé localement)

---

## 1. Prérequis d'authentification & bascule vers l'espace `ADMIN`

Tous les endpoints `/api/v1/admin/scholarships*` exigent :
1. `Authorization: Bearer <accessToken>` **obligatoire** (aucun fallback cookie).
2. **`activeWorkspace === "ADMIN"`** dans la session courante.

> **Important :** `POST /api/v1/auth/login` ouvre toujours une nouvelle session dans l'espace par défaut `STUDENT`. Même si le compte possède `grantedRoles: ["STUDENT", "ADMIN"]`, le frontend **doit** appeler `POST /api/v1/auth/workspace/switch` avec `{ "targetRole": "ADMIN" }` avant d'interroger `/api/v1/admin/**`, sinon le backend répond `403 ACCESS_DENIED`.

---

## 2. Endpoints disponibles (`4/4` brouillons ADMIN)

| Méthode | Endpoint | Codes HTTP | Rôle |
| :---: | :--- | :--- | :--- |
| `POST` | `/admin/scholarships` | `201`, `400`, `401`, `403`, `409` | Crée un brouillon manuel (`publicationStatus: "DRAFT"`, `acquisitionChannel: "ADMIN_MANUAL"`, `version: 0`) |
| `GET` | `/admin/scholarships` | `200`, `401`, `403` | Liste paginée filtrable (`page`, `size`, `publicationStatus`, `q`) → `ScholarshipDraftPage` |
| `GET` | `/admin/scholarships/{scholarshipId}` | `200`, `401`, `403`, `404` | Détail d'un brouillon + `missingPublicationFields` |
| `PATCH` | `/admin/scholarships/{scholarshipId}` | `200`, `400`, `401`, `403`, `404`, `409` | Mise à jour partielle d'un brouillon non publié/archivé, incrémente `version` |

> **Routes encore indisponibles (bloquées en `403 ACCESS_DENIED`) :**
> - Workflow éditorial `SF-032` : `POST /admin/scholarships/{id}/submit-review`, `/publish`, `/archive`, ainsi que `/curation/scholarships*`.
> - Catalogue public `SF-031` : `GET /scholarships`, `GET /scholarships/search`, `GET /scholarships/{id}`.
> - Extraction IA `SF-051` : `POST /admin/ai/scholarships/extract`.

---

## 3. Payloads JSON exacts & exemples

### A. `POST /api/v1/admin/scholarships` (`CreateScholarshipDraftRequest` → `201 ScholarshipDraft`)

Un brouillon peut être enregistré progressivement (champs optionnels), mais toute valeur fournie est strictement validée :

```json
{
  "title": "Bourse d'Excellence Eiffel — Volet Master",
  "issuerOrganizationName": "Campus France",
  "hostCountry": "France",
  "fundingType": "Bourse complète (Frais + Vie + Transport)",
  "financialSummary": "1 181 EUR / mois + transport international + protection sociale",
  "deadline": "2027-01-10",
  "startDate": "2027-09-01",
  "durationMonths": 24,
  "description": "Programme du Ministère de l'Europe et des Affaires étrangères destiné aux futurs décideurs.",
  "benefits": [
    "Allocation mensuelle de 1 181 EUR",
    "Prise en charge du billet d'avion international A/R"
  ],
  "requiredDocuments": [
    "CV académique détaillé",
    "Relevés de notes des 3 dernières années",
    "Projet professionnel motivé"
  ],
  "criteria": {
    "eligibleNationalities": ["Cameroun"],
    "requiredResidenceCountries": ["Cameroun"],
    "requiredDiplomaObtained": ["Licence"],
    "allowedCurrentLevels": ["Licence", "Master"],
    "targetStudyLevels": ["Master"],
    "eligibleDomains": ["Informatique & Systèmes", "Génie Civil & Infrastructures"],
    "minGradeOut20": 14.0,
    "maxAge": 27,
    "requiredLanguage": "Français",
    "minLanguageLevel": "B2",
    "requiresLanguageCertification": false,
    "specificConditions": ["Première candidature au programme Eiffel"],
    "preferentialCriteria": ["Excellence du classement académique"]
  },
  "sourceName": "Campus France",
  "sourceUrl": "https://www.campusfrance.org/fr/le-programme-de-bourses-france-excellence-eiffel",
  "applicationUrl": "https://www.campusfrance.org/fr/candidature-eiffel",
  "internalNotes": "Vérifier la date limite établissement partenaire."
}
```

### B. Réponse `ScholarshipDraft` (`201` / `200`)

```json
{
  "id": "a7f8c3d2-4c8e-4e6a-9c5d-1b2e3f4a5b6c",
  "title": "Bourse d'Excellence Eiffel — Volet Master",
  "publicationStatus": "DRAFT",
  "acquisitionChannel": "ADMIN_MANUAL",
  "issuerOrganizationId": null,
  "issuerOrganizationName": "Campus France",
  "hostCountry": "France",
  "fundingType": "Bourse complète (Frais + Vie + Transport)",
  "financialSummary": "1 181 EUR / mois + transport international + protection sociale",
  "deadline": "2027-01-10",
  "startDate": "2027-09-01",
  "durationMonths": 24,
  "description": "Programme du Ministère de l'Europe et des Affaires étrangères destiné aux futurs décideurs.",
  "benefits": [
    "Allocation mensuelle de 1 181 EUR",
    "Prise en charge du billet d'avion international A/R"
  ],
  "requiredDocuments": [
    "CV académique détaillé",
    "Relevés de notes des 3 dernières années",
    "Projet professionnel motivé"
  ],
  "criteria": {
    "eligibleNationalities": ["Cameroun"],
    "requiredResidenceCountries": ["Cameroun"],
    "requiredDiplomaObtained": ["Licence"],
    "allowedCurrentLevels": ["Licence", "Master"],
    "targetStudyLevels": ["Master"],
    "eligibleDomains": ["Informatique & Systèmes", "Génie Civil & Infrastructures"],
    "minGradeOut20": 14.0,
    "maxAge": 27,
    "requiredLanguage": "Français",
    "minLanguageLevel": "B2",
    "requiresLanguageCertification": false,
    "specificConditions": ["Première candidature au programme Eiffel"],
    "preferentialCriteria": ["Excellence du classement académique"]
  },
  "sourceName": "Campus France",
  "sourceUrl": "https://www.campusfrance.org/fr/le-programme-de-bourses-france-excellence-eiffel",
  "applicationUrl": "https://www.campusfrance.org/fr/candidature-eiffel",
  "missingPublicationFields": [],
  "createdBy": "4d12f8e9-1111-4222-8333-999988887777",
  "createdAt": "2026-12-20T15:00:00Z",
  "updatedAt": "2026-12-20T15:00:00Z",
  "version": 0
}
```

### C. `PATCH /api/v1/admin/scholarships/{scholarshipId}` (sémantique de fusion partielle)
- Seuls les champs scalaires non `null` fournis dans le corps JSON sont modifiés ; les champs absents restent intacts.
- En raison de `openApiNullable=false`, l'omission ou l'envoi d'un tableau vide `[]` sur `benefits` ou `requiredDocuments` **conserve** la liste existante ; envoyer une liste non vide remplace la liste correspondante.
- Fournir un objet `criteria` remplace l'objet `criteria` du brouillon.
- Chaque `PATCH` réussi incrémente `version` (`0 → 1 → 2...`) et ajoute une trace dans l'historique éditorial.

### D. `GET /api/v1/admin/scholarships` (`ScholarshipDraftPage`)
Paramètres query optionnels :
- `page` (défaut `0`, base 0)
- `size` (défaut `20`, `1..100`)
- `publicationStatus` : `"DRAFT"` | `"PENDING_REVIEW"` | `"PUBLISHED"` | `"ARCHIVED"`
- `q` : recherche plein-texte insensible à la casse sur `title`, `issuerOrganizationName`, `hostCountry` et `code`. Tri par `updatedAt DESC`.

---

## 4. Règles métier & codes `ApiError`

### `missingPublicationFields` (14 contrôles déterministes)
Clés possibles retournées par le serveur pour guider le formulaire admin :
- Champs racine : `title`, `issuerOrganizationName`, `hostCountry`, `fundingType`, `financialSummary`, `deadline`, `startDate`, `durationMonths`, `description`, `benefits`, `requiredDocuments`, `criteria`, `sourceName`, `sourceUrl`.
- Si `criteria` est présent mais incomplet : `criteria.eligibleNationalities`, `criteria.requiredResidenceCountries`, `criteria.requiredDiplomaObtained`, `criteria.targetStudyLevels`, `criteria.eligibleDomains`.

### Codes d'erreur `ApiError`

| HTTP | `code` | Cas typiques |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Champ texte blanc (`"   "`), `sourceUrl`/`applicationUrl` hors `http`/`https` ou sans hôte, `durationMonths < 1`, `startDate < deadline`, `minGradeOut20` hors `[0, 20]`, `maxAge < 10`, `issuerOrganizationId` UUID invalide |
| `400` | `MALFORMED_REQUEST` | JSON malformé, date ISO invalide ou valeur d'enum inconnue |
| `401` | `AUTHENTICATION_REQUIRED` | JWT manquant, expiré ou session révoquée |
| `403` | `ACCESS_DENIED` | Rôle `ADMIN` absent, session restée dans l'espace `STUDENT`, ou appel d'une route `SF-032` (`/submit-review`, `/publish`, `/archive`) |
| `404` | `RESOURCE_NOT_FOUND` | `scholarshipId` introuvable ou UUID invalide |
| `409` | `CONFLICT` | Doublon actif sur `(title, sourceUrl)` (insensible à la casse/espaces, hors `ARCHIVED`), ou tentative de `PATCH` sur une offre déjà `PUBLISHED` ou `ARCHIVED` |

---

## 5. Procédure de démarrage local avec compte `ADMIN` de développement

`POST /auth/register/student` n'accorde jamais le rôle `ADMIN`. En profil `dev` uniquement (`@Profile("dev")`), définir `SCHOLARFIND_DEV_ADMIN_EMAIL` et `SCHOLARFIND_DEV_ADMIN_PASSWORD` avant le démarrage crée idempotemment un compte `ADMIN` vérifié :

```powershell
docker compose up -d

$env:SCHOLARFIND_DEV_ADMIN_EMAIL = "admin.local@scholarfind.cm"
$env:SCHOLARFIND_DEV_ADMIN_PASSWORD = "<mot_de_passe_dev_local>"
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```

Scénario de test frontend console Admin :
1. Se connecter via `POST /api/v1/auth/login` avec le compte admin local.
2. Basculer l'espace actif via `POST /api/v1/auth/workspace/switch` (`{ "targetRole": "ADMIN" }`).
3. Créer un brouillon minimal via `POST /api/v1/admin/scholarships` → observer `201`, `publicationStatus: "DRAFT"`, `missingPublicationFields` non vide.
4. Compléter le brouillon via `PATCH /api/v1/admin/scholarships/{id}` → observer `version: 1` et `missingPublicationFields: []`.
5. Vérifier la pagination et la recherche `q` via `GET /api/v1/admin/scholarships`.
