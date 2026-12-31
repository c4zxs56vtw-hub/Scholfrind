# Guide d'intégration Frontend — Favoris et recommandations personnalisées (`SF-070`)

Ce document est directement exploitable par l'agent frontend React / Vite pour remplacer les favoris et recommandations simulés côté client par l'API réelle SCHOLARFIND.

---

## 1. Référence contractuelle

- **Contrat OpenAPI** : `contracts/openapi/scholarfind-api.yaml`
- **Version** : **`v1.2.7`** (`OpenAPI 3.0.3`)
- **Empreinte SHA-256** : `c8a790ef03dfc89ea037fbde4bf2769db488361710ce68d4b9ee2f7251d22455`
- **Algorithme de recommandation** : `sf-rec-1.0.0`
- **Jeu de règles d'éligibilité réutilisé** : `sf-elig-1.0.0` (`SF-040`)
- **Tag OpenAPI / interface générée** : `StudentDiscovery` (`StudentDiscoveryApi`)
- **Base URL locale** : `http://localhost:8080/api/v1` (ou proxy Vite `/api/v1`)

---

## 2. Les 4 endpoints disponibles

| Méthode & Route | Paramètres | Réponse nominale | Rôle & effet serveur |
|---|---|---|---|
| `GET /api/v1/students/me/favorites` | `includeExpired` (booléen, défaut `true`), `limit` (défaut `50`), `offset` (défaut `0`) | `200 OK` — `EvaluatedScholarshipItem[]` | Liste les favoris encore `PUBLISHED` (y compris `EXPIRED` si `includeExpired=true`) triés par échéance croissante, `savedAt` décroissant, puis `id`. Chaque élément inclut son évaluation `SF-040` sans persistance. |
| `POST /api/v1/students/me/favorites/{scholarshipId}` | `scholarshipId` (UUID) | `200 OK` — `string[]` | Ajout idempotent (`ON CONFLICT DO NOTHING`) d'une bourse `PUBLISHED` (même `EXPIRED`). Retourne la liste à jour des IDs favoris publiés. |
| `DELETE /api/v1/students/me/favorites/{scholarshipId}` | `scholarshipId` (UUID) | `200 OK` — `string[]` | Suppression idempotente du favori de l'étudiant connecté (`200` même si déjà supprimé ou absent). Retourne la liste à jour des IDs favoris publiés. |
| `GET /api/v1/students/me/recommendations` | `limit` (défaut `20`, appliqué à chaque groupe) | `200 OK` — `RecommendationsResponse` | Classement déterministe et explicable des offres `PUBLISHED` non expirées et non `INCOMPATIBLE` (zéro écriture dans `eligibility_evaluations`). |

### Sécurité & contrôle d'accès
- **`Authorization: Bearer <accessToken>`** obligatoire (`401 AUTHENTICATION_REQUIRED`).
- **Espace actif `STUDENT`** obligatoire (`403 ACCESS_DENIED` si `activeWorkspace` vaut `ADMIN`, `CURATOR` ou `ORGANIZATION`).
- **Autorisé avant vérification email** (`emailVerified = false` → `200 OK`).
- **Isolation stricte** : l'étudiant est toujours résolu depuis le JWT (`CurrentUserProvider`), aucun `studentId` n'est envoyé par le client.
- **Bourses non publiées** (`DRAFT`, `PENDING_REVIEW`, `ARCHIVED`) : invisibles dans les listes, `404` sur `POST /favorites/{id}`.

---

## 3. Codes d'erreur (`ApiError`)

| Code HTTP | `ApiError.code` | Cas typiques |
|---:|---|---|
| `400` | `VALIDATION_ERROR` | `scholarshipId` non UUID sur `POST`/`DELETE`, paramètres `limit`/`offset` hors bornes |
| `401` | `AUTHENTICATION_REQUIRED` | JWT absent, expiré ou session révoquée |
| `403` | `ACCESS_DENIED` | Espace actif différent de `STUDENT` |
| `404` | `RESOURCE_NOT_FOUND` | `POST /favorites/{id}` sur bourse inconnue ou non `PUBLISHED`, ou profil étudiant absent |

---

## 4. Distinction des scores et métadonnées

| Champ | Échelle / Type | Signification exacte |
|---|---|---|
| `report.verdict` | Enum `EligibilityGlobalVerdict` | Verdict réglementaire `SF-040` : `POTENTIALLY_COMPATIBLE`, `TO_VERIFY`, `TO_COMPLETE`, `INCOMPATIBLE` |
| `report.compatibilityScore` | `0..100` (entier) | Alignement déterministe `SF-040`. **Jamais une probabilité d'admission.** |
| `report.dataCompletenessRate` | `0..100` (entier) | Taux de complétude des données requises pour évaluer la bourse |
| `preferenceScore` | **`0..100`** (entier) | Alignement sur les préférences explicites (destination, financement, domaine spécifique, langue). **`50` neutre** si aucune préférence applicable n'est déclarée. |
| `recommendationScore` | **`0..100`** (entier) | Score composite de classement `sf-rec-1.0.0` (plafonné à `79` pour `TO_VERIFY`, `69` pour `TO_COMPLETE`, `0` en `coldStart`). **Jamais une probabilité d'obtention.** |
| `saved` | `boolean` | `true` si la bourse figure déjà dans les favoris de l'étudiant |
| `savedAt` | `string (ISO-8601 UTC)` | Date/heure exacte d'enregistrement (sur `GET /favorites` uniquement) |
| `algorithmVersion` | `string` | Identifiant de version du moteur (`"sf-rec-1.0.0"`) |
| `evaluatedAt` | `string (YYYY-MM-DD)` | Date de référence de l'évaluation |
| `coldStart` | `boolean` | `true` lorsque diplôme obtenu, niveau visé et domaine sont tous absents |
| `totalCandidatesEvaluated` | `integer` | Nombre de candidats publiés actifs évalués (plafonné à `500` côté MVP) |

---

## 5. Migration depuis l'ancien client simulé (`scholarfindServices.ts`)

| Élément | Ancien client simulé frontend | Contrat backend `v1.2.7` (`SF-070`) | Action requise |
|---|---|---|---|
| `listMyFavorites()` | `Promise<Scholarship[]>` | **`Promise<EvaluatedScholarshipItem[]>`** | Lire `item.scholarship`, `item.report` et `item.savedAt` |
| `addMyFavorite(id)` | `Promise<void>` | **`Promise<string[]>`** | Mettre à jour le store des IDs favoris directement avec la réponse |
| `removeMyFavorite(id)` | `Promise<void>` | **`Promise<string[]>`** | Mettre à jour le store des IDs favoris directement avec la réponse (`200` idempotent) |
| `preferenceScore` | Échelle locale `0..3` | **Échelle `0..100`** (`50` neutre si aucune préférence) | Supprimer tout calcul ou affichage basé sur `/3` |
| Nouvelles métadonnées | Absentes | `recommendationScore`, `saved`, `algorithmVersion`, `coldStart`, `evaluatedAt`, `totalCandidatesEvaluated` | Mettre à jour les types TypeScript et composants de cartes |

---

## 6. Recommandations d'affichage UX

1. **Ne jamais présenter un score comme une probabilité d'obtention** : afficher `report.legalDisclaimer` et préférer les libellés « Score de compatibilité indicatif » / « Pertinence recommandée ».
2. **Mode démarrage à froid (`coldStart === true`)** : afficher une bannière invitant l'étudiant à compléter son diplôme obtenu, son niveau visé et son domaine d'études. Ne pas afficher de badge `0/100` trompeur comme une mauvaise correspondance.
3. **Groupes distincts** : afficher `strongMatches` (« Meilleures correspondances ») avant `toCompleteOrVerify` (« À compléter ou à vérifier »).
4. **Favoris expirés** : si `item.scholarship.status === "EXPIRED"`, afficher un badge explicite « Campagne expirée » tout en conservant l'action de retrait et `savedAt` (utile pour suivre une prochaine édition).
5. **Filtrage rapide** : exploiter `includeExpired=false` lorsqu'un onglet « Favoris ouverts uniquement » est sélectionné.
6. **Explications transparentes** : afficher la liste `reasons[]` telle que retournée par le serveur sans inventer de justification supplémentaire.

---

## 7. Exemples JSON réels anonymisés (UTF-8)

Capturés contre le backend Spring Boot réel (`SF-DEMO-EIFFEL`, profil `dev`, date de référence `2026-12-27`).

### 7.1 `POST /api/v1/students/me/favorites/{scholarshipId}` (`200 OK`)

```json
["<scholarship-uuid>"]
```

### 7.2 `GET /api/v1/students/me/favorites` (`200 OK`)

```json
[
  {
    "scholarship": {
      "id": "<scholarship-uuid>",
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
      "description": "Offre de démonstration publiée en profil dev uniquement.",
      "benefits": ["Allocation mensuelle", "Transport international"],
      "requiredDocuments": ["CV", "Relevés de notes"],
      "criteria": {
        "eligibleNationalities": ["Cameroun"],
        "requiredResidenceCountries": ["Cameroun"],
        "requiredDiplomaObtained": ["Licence"],
        "targetStudyLevels": ["Master"],
        "eligibleDomains": ["Informatique & Systèmes"],
        "requiresLanguageCertification": false,
        "allowedCurrentLevels": [],
        "maxAge": 27,
        "minGradeOut20": 14.0,
        "minLanguageLevel": null,
        "preferentialCriteria": [],
        "requiredLanguage": null,
        "specificConditions": []
      },
      "sourceName": "Campus France",
      "sourceUrl": "https://www.campusfrance.org/fr/demo-eiffel",
      "retrievedAt": "2026-12-22",
      "curationStatus": "VERIFIED",
      "status": "OPEN",
      "modificationHistory": [],
      "acquisitionChannel": "ADMIN_MANUAL",
      "applicationUrl": null,
      "createdBy": null,
      "duplicateSuspectOfId": null,
      "isDemoData": true,
      "lastVerifiedAt": "2026-12-22",
      "publicationStatus": "PUBLISHED",
      "slotsAvailable": null,
      "updatedAt": "2026-12-22T11:25:17.089058Z",
      "verifiedByCurator": "Équipe éditoriale SCHOLARFIND"
    },
    "report": {
      "scholarshipId": "<scholarship-uuid>",
      "studentId": "<student-uuid>",
      "evaluatedAt": "2026-12-27",
      "verdict": "TO_COMPLETE",
      "verdictLabel": "À compléter",
      "summaryExplanation": "1 sur 8 critère(s) obligatoire(s) sont déjà satisfaits, mais 7 information(s) essentielle(s) restent à compléter pour conclure l'évaluation.",
      "legalDisclaimer": "Cette évaluation déterministe et le score de compatibilité associé sont strictement indicatifs. Ils ne constituent ni une décision officielle, ni une garantie d'admission ou d'obtention de la bourse. Seul l'organisme financeur est habilité à prononcer l'éligibilité finale.",
      "satisfiedCount": 1,
      "totalMandatoryCount": 8,
      "items": [
        {
          "id": "crit-deadline",
          "label": "Date limite de candidature",
          "isMandatory": true,
          "expectedValue": "Au plus tard le 2027-03-22",
          "studentValue": "2026-12-27",
          "status": "SATISFIED",
          "explanation": "La campagne de candidature est ouverte à la date de référence (2026-12-27, échéance le 2027-03-22).",
          "blocking": true,
          "missingFieldKey": null,
          "recommendedAction": null,
          "ruleCode": "ELIG_CAMPAIGN_DEADLINE"
        },
        {
          "id": "crit-nationality",
          "label": "Nationalité éligible",
          "isMandatory": true,
          "expectedValue": "Cameroun",
          "studentValue": "Non renseignée",
          "status": "MISSING_INFO",
          "explanation": "Votre nationalité est requise pour vérifier votre éligibilité à cette bourse.",
          "blocking": true,
          "missingFieldKey": "nationality",
          "recommendedAction": "Renseignez votre nationalité dans votre profil étudiant.",
          "ruleCode": "ELIG_NATIONALITY_MATCH"
        }
      ],
      "warnings": [],
      "compatibilityScore": 22,
      "dataCompletenessRate": 13,
      "ruleSetVersion": "sf-elig-1.0.0"
    },
    "savedAt": "2026-12-27T09:29:04.302928Z"
  }
]
```

*(Extrait raccourci à 2 items dans `report.items` pour lisibilité ; la réponse réelle retourne l'intégralité des 8 critères `SF-040`.)*

### 7.3 `DELETE /api/v1/students/me/favorites/{scholarshipId}` (`200 OK`)

```json
[]
```

### 7.4 `GET /api/v1/students/me/recommendations` — Démarrage à froid (`coldStart: true`)

```json
{
  "appliedCriteriaSummary": {
    "highestDiplomaObtained": null,
    "preferredDestinationCountries": [],
    "studyDomain": null,
    "targetStudyLevel": null
  },
  "strongMatches": [],
  "toCompleteOrVerify": [
    {
      "scholarship": {
        "id": "<scholarship-uuid>",
        "code": "SF-DEMO-EIFFEL",
        "title": "Bourse France Excellence Eiffel (Démo Dev)",
        "hostCountry": "France",
        "fundingType": "Bourse complète (Frais + Vie + Transport)",
        "deadline": "2027-03-22",
        "curationStatus": "VERIFIED",
        "status": "OPEN"
      },
      "report": {
        "verdict": "TO_COMPLETE",
        "verdictLabel": "À compléter",
        "satisfiedCount": 1,
        "totalMandatoryCount": 8,
        "compatibilityScore": 22,
        "dataCompletenessRate": 13,
        "ruleSetVersion": "sf-elig-1.0.0"
      },
      "reasons": [
        "Découverte générique — complétez votre profil académique pour activer le classement personnalisé.",
        "Campagne ouverte jusqu'au 2027-03-22."
      ],
      "preferenceScore": 50,
      "recommendationScore": 0,
      "saved": false
    }
  ],
  "algorithmVersion": "sf-rec-1.0.0",
  "coldStart": true,
  "evaluatedAt": "2026-12-27",
  "totalCandidatesEvaluated": 1
}
```

### 7.5 `GET /api/v1/students/me/recommendations` — Profil incomplet (`TO_COMPLETE`, sans préférences)

```json
{
  "appliedCriteriaSummary": {
    "highestDiplomaObtained": null,
    "preferredDestinationCountries": [],
    "studyDomain": "Informatique & Systèmes",
    "targetStudyLevel": "Master"
  },
  "strongMatches": [],
  "toCompleteOrVerify": [
    {
      "scholarship": {
        "id": "<scholarship-uuid>",
        "code": "SF-DEMO-EIFFEL",
        "title": "Bourse France Excellence Eiffel (Démo Dev)",
        "hostCountry": "France",
        "deadline": "2027-03-22",
        "status": "OPEN"
      },
      "report": {
        "verdict": "TO_COMPLETE",
        "verdictLabel": "À compléter",
        "satisfiedCount": 5,
        "totalMandatoryCount": 8,
        "compatibilityScore": 59,
        "dataCompletenessRate": 63,
        "ruleSetVersion": "sf-elig-1.0.0"
      },
      "reasons": [
        "Correspond à votre domaine d'études.",
        "Correspond à votre niveau académique visé.",
        "3 information(s) complémentaire(s) restent à renseigner pour confirmer l'éligibilité."
      ],
      "preferenceScore": 50,
      "recommendationScore": 61,
      "saved": true
    }
  ],
  "algorithmVersion": "sf-rec-1.0.0",
  "coldStart": false,
  "evaluatedAt": "2026-12-27",
  "totalCandidatesEvaluated": 1
}
```

### 7.6 `GET /api/v1/students/me/recommendations` — Recommandations personnalisées (`POTENTIALLY_COMPATIBLE`)

```json
{
  "appliedCriteriaSummary": {
    "highestDiplomaObtained": "Licence",
    "preferredDestinationCountries": ["France"],
    "studyDomain": "Informatique & Systèmes",
    "targetStudyLevel": "Master"
  },
  "strongMatches": [
    {
      "scholarship": {
        "id": "<scholarship-uuid>",
        "code": "SF-DEMO-EIFFEL",
        "title": "Bourse France Excellence Eiffel (Démo Dev)",
        "hostCountry": "France",
        "fundingType": "Bourse complète (Frais + Vie + Transport)",
        "deadline": "2027-03-22",
        "curationStatus": "VERIFIED",
        "status": "OPEN"
      },
      "report": {
        "verdict": "POTENTIALLY_COMPATIBLE",
        "verdictLabel": "Potentiellement compatible",
        "satisfiedCount": 8,
        "totalMandatoryCount": 8,
        "compatibilityScore": 100,
        "dataCompletenessRate": 100,
        "ruleSetVersion": "sf-elig-1.0.0"
      },
      "reasons": [
        "Correspond à votre domaine d'études.",
        "Correspond à votre niveau académique visé.",
        "Votre moyenne satisfait le seuil académique demandé.",
        "Cette destination (France) figure dans vos préférences.",
        "Le type de financement correspond à vos préférences."
      ],
      "preferenceScore": 100,
      "recommendationScore": 99,
      "saved": true
    }
  ],
  "toCompleteOrVerify": [],
  "algorithmVersion": "sf-rec-1.0.0",
  "coldStart": false,
  "evaluatedAt": "2026-12-27",
  "totalCandidatesEvaluated": 1
}
```
