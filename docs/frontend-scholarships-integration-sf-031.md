# Guide d'intégration Frontend — SF-031 (Catalogue public des bourses & détail)

Ce document décrit les **3 endpoints publics en lecture seule** du catalogue de bourses livrés dans `SF-031` sur la branche `feat/sf-031-public-scholarship-catalog`.

- **Contrat OpenAPI :** [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml)
- **Version :** `1.2.4` *(évolution rétrocompatible depuis `v1.2.3`)*
- **Empreinte SHA-256 :** `99230bd5f17108c519545be850d9d13af74a271e74b0d3263a949283898a01b5`
- **URL locale (dev) :** `http://localhost:8080/api/v1` (ou `18080` si `8080` est occupé localement)

---

## 1. Endpoints disponibles (`3/3` catalogue public)

| Méthode | Endpoint | Réponse nominale | Erreurs possibles | Description |
| :---: | :--- | :--- | :--- | :--- |
| `GET` | `/scholarships` | `200 Scholarship[]` | `400`, `429` | Liste rétrocompatible des bourses publiées (plafonnée côté serveur à `100` résultats max). |
| `GET` | `/scholarships/search` | `200 ScholarshipPage` | `400`, `429` | Recherche multicritère paginée (`content` + `page`). Point d'entrée recommandé pour le frontend. |
| `GET` | `/scholarships/{scholarshipId}` | `200 Scholarship` | `404`, `429` | Détail complet d'une bourse `PUBLISHED` avec données internes masquées. |

### Politique d'authentification, CORS et CSRF
- **Accès public (`permitAll`)** uniquement sur `GET /api/v1/scholarships`, `GET /api/v1/scholarships/search`, `GET /api/v1/scholarships/*` et `OPTIONS /api/v1/scholarships/**`.
- Fonctionne aussi bien en navigation anonyme qu'avec un JWT `Authorization: Bearer <token>` valide (utile lorsque l'utilisateur est connecté).
- **Aucun jeton CSRF** requis pour ces lectures `GET`.
- Les méthodes d'écriture (`POST`, `PUT`, `PATCH`, `DELETE`) sur `/api/v1/scholarships*` restent fermées par `default-deny` (`401` si anonyme, `403` si authentifié).

---

## 2. Paramètres de requête & valeurs wire exactes

### Paramètres communs à `/scholarships` et `/scholarships/search`

| Paramètre | Type / Défaut | Contraintes / Comportement |
| :--- | :--- | :--- |
| `q` | `string` (optionnel) | Recherche insensible à la casse sur `title`, `issuerOrganizationName`, `hostCountry`, `description` et `code`. |
| `targetLevel` | `AcademicLevel` (optionnel) | Valeur wire contractuelle (ex. `Master`, pas `MASTER`). |
| `requiredDiploma` | `AcademicLevel` (optionnel) | Valeur wire contractuelle (ex. `Licence`, pas `LICENCE`). |
| `domain` | `StudyDomain` (optionnel) | Inclut automatiquement la correspondance exacte **et** les offres ouvertes à `Tous domaines`. |
| `hostCountry` | `string` (optionnel) | Comparaison exacte insensible à la casse et aux espaces de bord. |
| `fundingType` | `FundingType` (optionnel) | Valeur wire contractuelle exacte (voir ci-dessous). |
| `onlyVerified` | `boolean` (défaut `false`) | Lorsque `true`, ne retourne que `curationStatus === "VERIFIED"`. |
| `includeExpired` | `boolean` (défaut `false`) | Lorsque `false`, exclut des listes les bourses publiées dont `deadline < today`. |
| `sortBy` | `ScholarshipSortBy` (défaut `DEADLINE_ASC`) | `DEADLINE_ASC`, `MIN_GRADE_ASC` ou `RECENTLY_VERIFIED`. |

### Paramètres spécifiques à `/scholarships/search`

| Paramètre | Type / Défaut | Contraintes |
| :--- | :--- | :--- |
| `page` | `integer` (défaut `0`) | Base `0`, minimum `0` (`400` si négatif). |
| `size` | `integer` (défaut `20`) | Compris entre `1` et `100` (`400` sinon). |

### Valeurs wire exactes des enums (`GeneratedEnumWebConfiguration`)

> **Attention :** les paramètres query acceptent les **valeurs wire OpenAPI** (avec accents/espaces, correctement encodées en URL via `URLSearchParams`) et rejettent en `400` les noms de constantes Java ou valeurs inconnues.

- **`AcademicLevel` :** `Baccalauréat`, `BTS`, `DUT`, `HND`, `Licence`, `Master`, `Doctorat`, `Formation professionnelle`, `Formation complémentaire`.
- **`StudyDomain` :** `Informatique & Systèmes`, `Génie Civil & Infrastructures`, `Santé & Sciences Biomédicales`, `Agronomie & Environnement`, `Économie, Gestion & Finance`, `Droit & Sciences Politiques`, `Énergies Renouvelables & Mines`, `Sciences de l’Éducation` *(apostrophe typographique `’`)*, `Tous domaines`.
- **`FundingType` :** `Bourse complète (Frais + Vie + Transport)`, `Exonération des frais de scolarité`, `Allocation mensuelle de subsistance`, `Cofinancement / Bourse partielle`, `Bourse de recherche & mobilité`.
- **`ScholarshipSortBy` :** `DEADLINE_ASC`, `MIN_GRADE_ASC`, `RECENTLY_VERIFIED`.
- **`OrganizationType` (retourné dans `Scholarship`, nullable) :** `Université`, `Ministère`, `Fondation`, `Ambassade`, `Coopération internationale`, `Entreprise`, `ONG`.

---

## 3. Règles métier côté affichage

1. **Filtrage de publication strict :** seules les offres avec `publicationStatus: "PUBLISHED"` sont exposées. Tout brouillon (`DRAFT`), dossier en revue (`PENDING_REVIEW`) ou offre archivée (`ARCHIVED`) est absent des listes et retourne `404 RESOURCE_NOT_FOUND` sur `/scholarships/{scholarshipId}`.
2. **Offres expirées :** exclues des listes par défaut (`includeExpired=false`). Un lien direct `GET /scholarships/{scholarshipId}` vers une bourse publiée expirée reste accessible en `200 OK` avec `status: "EXPIRED"` (utile pour les favoris/partages historiques).
3. **Statut dynamique (`status`) :** calculé côté serveur à chaque lecture par rapport à la date du jour UTC :
   - `deadline < today` → `"EXPIRED"`
   - `today <= deadline <= today + 14 jours` → `"CLOSING_SOON"`
   - `deadline > today + 14 jours` ou `deadline === null` → `"OPEN"`
4. **Émetteurs externes (`v1.2.4`) :** `organizationId` et `organizationType` peuvent valoir `null` pour une bourse publiée sans compte organisme SCHOLARFIND (ex. Campus France, DAAD).
5. **Rédaction des données internes :** `createdBy` vaut toujours `null`, `internalNotes` n'est jamais exposé, et `modificationHistory[].actorName` est systématiquement anonymisé en `"Équipe éditoriale SCHOLARFIND"`.
6. **Indicateur de démonstration (`isDemoData`) :** permet au frontend d'afficher un badge éventuel sur l'offre de démo en profil `dev`.

---

## 4. Exemples JSON exacts

### A. `GET /api/v1/scholarships/search?page=0&size=10&onlyVerified=true&sortBy=DEADLINE_ASC` (`200 ScholarshipPage`)

```json
{
  "content": [
    {
      "id": "0f8964dd-51f0-4a98-b32f-b59272f90429",
      "code": "SF-DEMO-EIFFEL",
      "title": "Bourse France Excellence Eiffel (Démo Dev)",
      "organizationId": null,
      "organizationName": "Campus France",
      "organizationType": "Coopération internationale",
      "hostCountry": "France",
      "fundingType": "Bourse complète (Frais + Vie + Transport)",
      "financialSummary": "1 181 EUR / mois",
      "deadline": "2027-03-22",
      "startDate": "2027-08-22",
      "durationMonths": 24,
      "slotsAvailable": null,
      "description": "Offre de démonstration publiée en profil dev uniquement.",
      "benefits": [
        "Allocation mensuelle",
        "Transport international"
      ],
      "requiredDocuments": [
        "CV",
        "Relevés de notes"
      ],
      "criteria": {
        "eligibleNationalities": ["Cameroun"],
        "requiredResidenceCountries": ["Cameroun"],
        "requiredDiplomaObtained": ["Licence"],
        "allowedCurrentLevels": [],
        "targetStudyLevels": ["Master"],
        "eligibleDomains": ["Informatique & Systèmes"],
        "minGradeOut20": 14.0,
        "maxAge": 27,
        "requiredLanguage": null,
        "minLanguageLevel": null,
        "requiresLanguageCertification": false,
        "specificConditions": [],
        "preferentialCriteria": []
      },
      "isDemoData": true,
      "sourceName": "Campus France",
      "sourceUrl": "https://www.campusfrance.org/fr/demo-eiffel",
      "retrievedAt": "2026-12-22",
      "lastVerifiedAt": "2026-12-22",
      "verifiedByCurator": "Équipe éditoriale SCHOLARFIND",
      "curationStatus": "VERIFIED",
      "status": "OPEN",
      "modificationHistory": [],
      "duplicateSuspectOfId": null,
      "publicationStatus": "PUBLISHED",
      "acquisitionChannel": "ADMIN_MANUAL",
      "applicationUrl": null,
      "createdBy": null,
      "updatedAt": "2026-12-22T11:25:17Z"
    }
  ],
  "page": {
    "page": 0,
    "size": 10,
    "totalElements": 1,
    "totalPages": 1
  }
}
```

### B. `GET /api/v1/scholarships/00000000-0000-4000-8000-000000000099` (`404 ApiError`)

```json
{
  "timestamp": "2026-12-22T11:30:00Z",
  "status": 404,
  "code": "RESOURCE_NOT_FOUND",
  "message": "Scholarship not found",
  "path": "/api/v1/scholarships/00000000-0000-4000-8000-000000000099",
  "traceId": "c1f2e3d4-0000-4000-8000-123456789abc",
  "violations": []
}
```

---

## 5. Matrice des codes `ApiError`

| HTTP | `code` | Cas typiques |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | `page < 0`, `size < 1` ou `size > 100`, valeur d'enum query invalide (ex. `sortBy=UNKNOWN` ou `targetLevel=MASTER`) |
| `401` | `AUTHENTICATION_REQUIRED` | Appel anonyme d'une méthode non-`GET` (ex. `POST /api/v1/scholarships`) |
| `403` | `ACCESS_DENIED` | Appel authentifié d'une méthode non-`GET` sur `/api/v1/scholarships*` |
| `404` | `RESOURCE_NOT_FOUND` | Identifiant inconnu, UUID malformé, ou bourse encore `DRAFT`/`PENDING_REVIEW`/`ARCHIVED` |
| `429` | `RATE_LIMITED` | Dépassement du quota par IP (`120` req/min par défaut) ; respecter l'en-tête HTTP `Retry-After` |

---

## 6. Démarrage local avec l'offre de démonstration (`dev` uniquement)

Le seeder `DevPublishedScholarshipSeeder` (`@Profile("dev")`, `@Order(2)`) est désactivé par défaut (`false`). Pour disposer immédiatement d'une offre publiée (`SF-DEMO-EIFFEL`) avant l'arrivée du workflow de publication `SF-032` :

```powershell
docker compose up -d

$env:SCHOLARFIND_DEV_ADMIN_EMAIL = "admin.local@scholarfind.cm"
$env:SCHOLARFIND_DEV_ADMIN_PASSWORD = "<mot_de_passe_dev_local>"
$env:SCHOLARFIND_DEV_SEED_DEMO_SCHOLARSHIP = "true"
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```

*(Si vous utilisez `SCHOLARFIND_MAIL_HOST=localhost` sur Windows et constatez une latence `/actuator/health` liée à Mailpit, définir `$env:SCHOLARFIND_MAIL_HOST = "127.0.0.1"`.)*

---

## 7. Scénarios de validation E2E frontend & fonctionnalités à venir

### Checklist frontend
1. Charger `/scholarships` sans être connecté → vérifier affichage de la liste paginée (`GET /scholarships/search?page=0&size=20&sortBy=DEADLINE_ASC`).
2. Filtrer par `targetLevel=Master`, `requiredDiploma=Licence`, `domain=Informatique & Systèmes` (vérifier l'encodage `URLSearchParams`) et confirmer que les offres `Tous domaines` restent incluses.
3. Basculer `onlyVerified=true` puis `includeExpired=true` et vérifier le rendu des badges `OPEN`, `CLOSING_SOON` et `EXPIRED`.
4. Ouvrir la fiche détail (`/scholarships/{id}`) → vérifier tolérance `organizationId: null` / `organizationType: null`, absence d'informations internes (`createdBy: null`) et affichage de l'historique anonymisé.
5. Vérifier la page d'état `404` pour un identifiant inexistant ou un brouillon ADMIN non publié.
6. Vérifier la gestion de l'erreur `429` avec message utilisateur et respect de `Retry-After`.

### Fonctionnalités encore indisponibles (prochaines stories)
- **`SF-032`** : soumission en revue, curation, publication et archivage (`/submit-review`, `/publish`, `/archive`, `/curation/scholarships*`).
- **`SF-040`** : moteur d'éligibilité déterministe critère par critère.
- **`SF-070`** : favoris et recommandations personnalisées (`/students/me/favorites*`, `/students/me/recommendations`).
