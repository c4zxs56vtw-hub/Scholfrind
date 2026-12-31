# Guide d'intégration Frontend — SF-032 (Workflow de curation, sources officielles, doublons, publication & archivage)

Ce document décrit les **12 endpoints éditoriaux** livrés dans `SF-032` sur la branche `feat/sf-032-curation-publication-workflow`.

- **Contrat OpenAPI :** [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml)
- **Version :** `1.2.5`
- **Empreinte SHA-256 :** `8983b9ebd659479688af18f0151b0724b67a627954ebf75b40187999e5063da9`
- **URL locale (dev) :** `http://localhost:8080/api/v1` (ou `18080` si `8080` est occupé localement)

---

## 1. Prérequis d'authentification, espaces & règle des quatre yeux

- `Authorization: Bearer <accessToken>` **obligatoire** sur les 12 endpoints (aucun fallback cookie).
- Bascule explicite via `POST /api/v1/auth/workspace/switch` :
  - `/api/v1/admin/scholarships/{id}/submit-review|publish|archive` exige **`activeWorkspace === "ADMIN"`**.
  - `/api/v1/curation/**` accepte **`activeWorkspace === "CURATOR"`** ou **`activeWorkspace === "ADMIN"`**.
- **Règle des quatre yeux stricte :** l'utilisateur qui a créé un brouillon (`createdBy`) **ne peut jamais** valider lui-même `curationStatus: "VERIFIED"` sur ce dossier (`403 ACCESS_DENIED`). Un `CURATOR` ou un autre `ADMIN` doit effectuer la vérification avant publication.

---

## 2. Endpoints disponibles (`12/12`)

### A. Transitions `ADMIN` (`AdminScholarshipsApi`)

| Méthode | Endpoint | Codes HTTP | Effet |
| :---: | :--- | :--- | :--- |
| `POST` | `/admin/scholarships/{scholarshipId}/submit-review` | `200`, `401`, `403`, `404`, `409`, `422` | Soumet un brouillon complet (`DRAFT` → `PENDING_REVIEW`), détecte les quasi-doublons, bloque si source `SUSPECTE`. |
| `POST` | `/admin/scholarships/{scholarshipId}/publish` | `200`, `400`, `401`, `403`, `404`, `409`, `422` | Publie une offre `PENDING_REVIEW` **et** `VERIFIED` dans le catalogue public (`200 Scholarship`). |
| `POST` | `/admin/scholarships/{scholarshipId}/archive` | `200`, `401`, `403`, `404`, `409` | Archive l'offre (`ARCHIVED`) et la retire immédiatement du catalogue public (`404`). |

### B. Curation, provenance & doublons (`CurationApi`, `CURATOR` ou `ADMIN`)

| Méthode | Endpoint | Codes HTTP | Effet |
| :---: | :--- | :--- | :--- |
| `GET` | `/curation/scholarships` | `200`, `400`, `401`, `403` | File paginée (`page`, `size`, `publicationStatus`, `curationStatus`). Défaut `PENDING_REVIEW` si aucun filtre fourni. |
| `GET` | `/curation/scholarships/{scholarshipId}` | `200`, `401`, `403`, `404` | Détail complet du dossier (`ScholarshipDraft` avec `curationStatus`, `lastVerifiedAt`, `verifiedByCurator`, `missingPublicationFields`). |
| `PATCH` | `/curation/scholarships/{scholarshipId}` | `200`, `400`, `401`, `403`, `404`, `409`, `422` | Applique des corrections partielles (`updatedFields`) puis `curationStatus` (`VERIFIED`, `REJECTED`, `ARCHIVED`, `PENDING_REVIEW`) **sans jamais auto-publier**. |
| `GET` | `/curation/sources` | `200`, `401`, `403` | Liste des sources officielles triées par nom, avec `activeAnnouncementsCount` calculé dynamiquement. |
| `POST` | `/curation/sources` | `201`, `400`, `401`, `403`, `409` | Enregistre une source (`reliabilityStatus: "FIABLE"` par défaut, `409` si URL déjà existante). |
| `GET` | `/curation/sources/{sourceId}` | `200`, `401`, `403`, `404` | Détail d'une source officielle. |
| `PATCH` | `/curation/sources/{sourceId}` | `200`, `400`, `401`, `403`, `404` | Met à jour `reliabilityStatus` (`FIABLE`, `A_SURVEILLER`, `SUSPECTE`) et `notes`. |
| `GET` | `/curation/duplicates` | `200`, `401`, `403` | Liste des paires suspectées de doublon (`PENDING` en tête puis `similarityScore DESC`). |
| `POST` | `/curation/duplicates/{duplicateId}/resolve` | `200`, `400`, `401`, `403`, `404`, `409` | Résout une paire `PENDING` via `MERGED_ARCHIVED` (archive `duplicateScholarshipId`) ou `DISMISSED`. |

---

## 3. Machine à états éditoriale (`PublicationStatus` × `CurationStatus`)

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> PENDING_REVIEW: POST /submit-review (complet & source != SUSPECTE)
    PENDING_REVIEW --> VERIFIED: PATCH /curation (CURATOR != auteur, 0 doublon PENDING)
    PENDING_REVIEW --> DRAFT: PATCH /curation (REJECTED + summaryNote)
    VERIFIED --> PENDING_REVIEW: PATCH /admin/scholarships/{id} (anti-dérive)
    VERIFIED --> PUBLISHED: POST /publish (ADMIN, deadline >= today, expectedVersion OK)
    DRAFT --> ARCHIVED: POST /archive
    PENDING_REVIEW --> ARCHIVED: POST /archive ou curation ARCHIVED
    PUBLISHED --> ARCHIVED: POST /archive (retiré du catalogue public → 404)
```

---

## 4. Exemples JSON exacts

### A. `PATCH /api/v1/curation/scholarships/{id}` (`CurateScholarshipRequest`)

```json
{
  "curationStatus": "VERIFIED",
  "summaryNote": "Source officielle vérifiée et montants confirmés.",
  "updatedFields": {
    "financialSummary": "1 250 EUR / mois"
  }
}
```

### B. `POST /api/v1/admin/scholarships/{id}/publish` (`PublishScholarshipRequest`)

```json
{
  "expectedVersion": 2,
  "editorialNote": "Validé pour publication dans le catalogue public.",
  "acknowledgeSourceVerified": true
}
```

### C. `POST /api/v1/curation/sources` → `201 OfficialSource`

```json
{
  "name": "Agence E2E SF-032",
  "country": "France",
  "officialUrl": "https://www.campusfrance.org/fr/bourses",
  "institutionType": "Coopération internationale",
  "notes": "Source officielle surveillée."
}
```

### D. `POST /api/v1/curation/duplicates/{duplicateId}/resolve`

```json
{
  "action": "MERGED_ARCHIVED"
}
```

---

## 5. Matrice des codes `ApiError`

| HTTP | `code` | Cas typiques |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | `REJECTED`/`ARCHIVED` sans `summaryNote`, `acknowledgeSourceVerified: false`, URL non `http`/`https`, champs invalides |
| `401` | `AUTHENTICATION_REQUIRED` | JWT manquant, expiré ou session révoquée |
| `403` | `ACCESS_DENIED` | Rôle/workspace incorrect, auto-vérification (règle des quatre yeux), ou appel de `/api/v1/admin/ai/**` |
| `404` | `RESOURCE_NOT_FOUND` | Bourse, source ou doublon introuvable (ou UUID malformé) |
| `409` | `CONFLICT` | Publication prématurée (pas `VERIFIED`), `expectedVersion` différent, doublon `PENDING` non résolu, source URL dupliquée, doublon déjà résolu, archivage d'une offre déjà `ARCHIVED` |
| `422` | `BUSINESS_RULE_VIOLATION` | Champs obligatoires manquants (`missingPublicationFields`), source officielle `SUSPECTE`, ou `deadline < today` au moment de la publication |

---

## 6. Démarrage local à deux acteurs (`ADMIN` + `CURATOR`, profil `dev`)

```powershell
docker compose up -d

$env:SCHOLARFIND_DEV_ADMIN_EMAIL = "admin.local@scholarfind.cm"
$env:SCHOLARFIND_DEV_ADMIN_PASSWORD = "<mot_de_passe_admin_dev>"
$env:SCHOLARFIND_DEV_CURATOR_EMAIL = "curator.local@scholarfind.cm"
$env:SCHOLARFIND_DEV_CURATOR_PASSWORD = "<mot_de_passe_curator_dev>"
$env:SCHOLARFIND_DEV_SEED_DEMO_SCHOLARSHIP = "true"
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```

### Scénarios E2E frontend recommandés
1. En tant qu'`ADMIN`, créer un brouillon incomplet → vérifier blocage `422` sur `submit-review`.
2. Compléter le brouillon, le soumettre (`PENDING_REVIEW`) → vérifier qu'il reste `404` sur le catalogue public et que `publish` retourne `409`.
3. Vérifier que le même `ADMIN` reçoit `403` s'il tente `PATCH /curation/scholarships/{id}` avec `VERIFIED`.
4. Se connecter en `CURATOR`, basculer vers `CURATOR`, vérifier le dossier (`VERIFIED`) → vérifier `200`, toujours `404` en public.
5. Revenir en `ADMIN`, publier (`expectedVersion` courant) → vérifier `200` et visibilité publique `200`.
6. Archiver l'offre → vérifier `200` et disparition publique `404`.
7. Tester le blocage d'une source marquée `SUSPECTE` (`422`) et la résolution d'un quasi-doublon (`MERGED_ARCHIVED` / `DISMISSED`).

### Fonctionnalités à venir (hors `SF-032`)
- **`SF-040`** : moteur d'éligibilité déterministe critère par critère.
- **`SF-050` / `SF-051`** : extraction assistée par IA (Spring AI / Gemini — `/api/v1/admin/ai/**` reste bloqué en `403`).
- **`SF-060`** : pipeline d'ingestion automatisée depuis sources officielles.
