# Guide d'intégration Frontend — Éligibilité déterministe (`SF-040`)

Ce document est directement exploitable par l'agent frontend React / Vite pour remplacer le moteur d'éligibilité simulé côté client par le backend SCHOLARFIND.

---

## 1. Référence contractuelle

- **Contrat OpenAPI** : `contracts/openapi/scholarfind-api.yaml`
- **Version** : **`v1.2.6`** (`OpenAPI 3.0.3`)
- **Empreinte SHA-256** : `08f5808026f106b81f63c92df94829d906cf88a8d6b0285f1d78de50a0b36f41`
- **Version du jeu de règles** : `sf-elig-1.0.0`
- **Base URL locale** : `http://localhost:8080/api/v1` (ou proxy Vite `/api/v1`)

---

## 2. Endpoints disponibles & différence métier

| Méthode & Route | Effet côté serveur | Cas d'usage frontend |
|---|---|---|
| `GET /api/v1/eligibility/evaluate/{scholarshipId}` | **Persiste** (upsert atomique) le dernier résultat dans `eligibility_evaluations` | Page détail d'une bourse pour l'étudiant connecté (sur son profil réel) |
| `POST /api/v1/eligibility/simulate` | **100 % sans état** (aucune écriture BDD, ne modifie jamais le profil) | Simulateur « Et si ? » / test d'un profil hypothétique complet ou incomplet |

### Sécurité et contrôle d'accès
- Authentification **`Authorization: Bearer <accessToken>`** obligatoire (`401 AUTHENTICATION_REQUIRED` sinon).
- **Espace actif `STUDENT` obligatoire** (`403 ACCESS_DENIED` si `activeWorkspace` vaut `ADMIN`, `CURATOR` ou `ORGANIZATION`).
- **Autorisé avant vérification email** (`emailVerified = false` → `200 OK`).
- **Isolation anti-IDOR** : `GET /evaluate/{scholarshipId}` résout toujours l'étudiant depuis le JWT côté serveur (aucun `studentId` envoyé en paramètre).
- **Bourses visibles uniquement** : les bourses `DRAFT`, `PENDING_REVIEW`, `ARCHIVED` ou inconnues retournent `404 RESOURCE_NOT_FOUND` sur les deux endpoints.
- **Bourse publiée mais expirée** : retourne **`200 OK`** avec `verdict = "INCOMPATIBLE"` et `compatibilityScore = 0` (résultat métier, pas une erreur HTTP).

---

## 3. Codes d'erreur (`ApiError`)

| Code HTTP | `ApiError.code` | Situations typiques |
|---:|---|---|
| `400` | `VALIDATION_ERROR` | `averageGrade` fourni sans `gradingScale`, note hors bornes (`SUR_20`: `0..20`, `GPA_4`: `0..4`, `POURCENTAGE_100`: `0..100`), valeur enum invalide |
| `401` | `AUTHENTICATION_REQUIRED` | JWT absent, expiré ou session révoquée |
| `403` | `ACCESS_DENIED` | Espace actif différent de `STUDENT` |
| `404` | `RESOURCE_NOT_FOUND` | Bourse inconnue, UUID malformé ou bourse non publiée (`DRAFT`/`PENDING_REVIEW`/`ARCHIVED`) |

---

## 4. Structure de `EligibilityReport` & énumérations

### Les 4 verdicts globaux (`verdict` / `verdictLabel`)

| `verdict` (`EligibilityGlobalVerdict`) | `verdictLabel` (`EligibilityVerdictLabel`) | Signification |
|---|---|---|
| `POTENTIALLY_COMPATIBLE` | `Potentiellement compatible` | Tous les critères obligatoires sont satisfaits et la source est vérifiée (`VERIFIED`). |
| `TO_COMPLETE` | `À compléter` | Aucun échec éliminatoire, mais au moins 1 information obligatoire manque (`missingFieldKey`). |
| `TO_VERIFY` | `À vérifier` | Aucun échec ni manque, mais au moins 1 point ambigu (`HND/BTS/DUT`, âge limite, source non `VERIFIED`). |
| `INCOMPATIBLE` | `Incompatible` | Au moins 1 critère obligatoire éliminatoire n'est pas satisfait (non compensable). |

### Les 4 statuts par critère (`items[].status` — `CriterionEvaluationStatus`)
- `SATISFIED` : critère satisfait.
- `NOT_SATISFIED` : critère non satisfait (bloquant si `blocking === true`).
- `MISSING_INFO` : information absente dans le profil étudiant (utiliser `missingFieldKey` + `recommendedAction`).
- `AMBIGUOUS_TO_VERIFY` : équivalence, âge limite ou vérification éditoriale à confirmer manuellement.

### Champs clés de `EligibilityReport` et `CriterionEvaluationItem`

| Champ | Type | Description |
|---|---|---|
| `compatibilityScore` | `integer (0..100)` | Score indicatif d'alignement (plafonds : `0` si expirée, `<=35` `INCOMPATIBLE`, `<=79` `TO_COMPLETE`, `<=89` `TO_VERIFY`). **Jamais une probabilité d'admission.** |
| `dataCompletenessRate` | `integer (0..100)` | Pourcentage des critères obligatoires applicables pour lesquels la donnée étudiante est renseignée. |
| `ruleSetVersion` | `string` | Identifiant de version des règles (`"sf-elig-1.0.0"`). |
| `warnings` | `string[]` | Avertissements importants (conversion indicative `GPA_4`/`POURCENTAGE_100`, conditions particulières, source non `VERIFIED`). |
| `legalDisclaimer` | `string` | Mention légale obligatoire de non-garantie d'admission. |
| `items[].ruleCode` | `string` | Code machine stable (ex. `ELIG_MINIMUM_GRADE`) pour l'i18n future. |
| `items[].blocking` | `boolean` | `true` si le critère est obligatoire et peut bloquer l'éligibilité. |
| `items[].missingFieldKey` | `string \| null` | Clé de champ profil à compléter (`nationality`, `residenceCountry`, `highestDiplomaObtained`, `currentStudyLevel`, `targetStudyLevel`, `studyDomain`, `averageGrade`, `gradingScale`, `languages`, `birthYear`). |
| `items[].recommendedAction` | `string \| null` | Action concrète recommandée à l'étudiant en français. |

---

## 5. Exemple réel #1 — `GET /api/v1/eligibility/evaluate/{scholarshipId}` (`TO_COMPLETE`)

Réponse réelle anonymisée (encodage UTF-8, `SF-DEMO-EIFFEL`, profil étudiant minimal, `2026-12-27`) :

```json
{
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
    },
    {
      "id": "crit-residence",
      "label": "Pays de résidence",
      "isMandatory": true,
      "expectedValue": "Cameroun",
      "studentValue": "Non renseigné",
      "status": "MISSING_INFO",
      "explanation": "Votre pays de résidence est requis pour vérifier ce critère.",
      "blocking": true,
      "missingFieldKey": "residenceCountry",
      "recommendedAction": "Renseignez votre pays de résidence actuel dans votre profil étudiant.",
      "ruleCode": "ELIG_RESIDENCE_COUNTRY_MATCH"
    },
    {
      "id": "crit-diploma",
      "label": "Diplôme requis obtenu",
      "isMandatory": true,
      "expectedValue": "Licence",
      "studentValue": "Non renseigné",
      "status": "MISSING_INFO",
      "explanation": "Votre diplôme le plus élevé déjà obtenu est nécessaire pour évaluer ce critère.",
      "blocking": true,
      "missingFieldKey": "highestDiplomaObtained",
      "recommendedAction": "Indiquez le diplôme le plus élevé que vous avez déjà obtenu (distinct de votre niveau en cours).",
      "ruleCode": "ELIG_REQUIRED_DIPLOMA"
    },
    {
      "id": "crit-target-level",
      "label": "Niveau d'études visé",
      "isMandatory": true,
      "expectedValue": "Master",
      "studentValue": "Non renseigné",
      "status": "MISSING_INFO",
      "explanation": "Le niveau d'études que vous visez est requis pour vérifier ce critère.",
      "blocking": true,
      "missingFieldKey": "targetStudyLevel",
      "recommendedAction": "Renseignez le niveau d'études visé dans votre profil étudiant.",
      "ruleCode": "ELIG_TARGET_STUDY_LEVEL"
    },
    {
      "id": "crit-domain",
      "label": "Domaine d'études",
      "isMandatory": true,
      "expectedValue": "Informatique & Systèmes",
      "studentValue": "Non renseigné",
      "status": "MISSING_INFO",
      "explanation": "Votre domaine d'études est nécessaire pour vérifier votre éligibilité.",
      "blocking": true,
      "missingFieldKey": "studyDomain",
      "recommendedAction": "Renseignez votre domaine d'études principal dans votre profil étudiant.",
      "ruleCode": "ELIG_STUDY_DOMAIN"
    },
    {
      "id": "crit-grade",
      "label": "Moyenne académique minimale",
      "isMandatory": true,
      "expectedValue": "≥ 14.00/20",
      "studentValue": "Non renseignée",
      "status": "MISSING_INFO",
      "explanation": "Votre moyenne académique est requise pour comparer votre dossier au seuil exigé (≥ 14.00/20).",
      "blocking": true,
      "missingFieldKey": "averageGrade",
      "recommendedAction": "Renseignez votre moyenne académique et son échelle de notation dans votre profil.",
      "ruleCode": "ELIG_MINIMUM_GRADE"
    },
    {
      "id": "crit-age",
      "label": "Limite d'âge",
      "isMandatory": true,
      "expectedValue": "≤ 27 ans",
      "studentValue": "Année de naissance non renseignée",
      "status": "MISSING_INFO",
      "explanation": "Votre année de naissance est nécessaire pour vérifier la limite d'âge (≤ 27 ans).",
      "blocking": true,
      "missingFieldKey": "birthYear",
      "recommendedAction": "Renseignez votre année de naissance dans votre profil étudiant.",
      "ruleCode": "ELIG_MAXIMUM_AGE"
    }
  ],
  "warnings": [],
  "compatibilityScore": 22,
  "dataCompletenessRate": 13,
  "ruleSetVersion": "sf-elig-1.0.0"
}
```

---

## 6. Exemple réel #2 — `POST /api/v1/eligibility/simulate` (`GPA_4`, `POTENTIALLY_COMPATIBLE`)

### Requête JSON (`Content-Type: application/json; charset=utf-8`)
Tous les champs de `studentProfile` (`HypotheticalStudentProfile`) sont **optionnels** pour autoriser la simulation de profils incomplets :

```json
{
  "scholarshipId": "<scholarship-uuid>",
  "studentProfile": {
    "nationality": "Cameroun",
    "residenceCountry": "Cameroun",
    "birthYear": 2003,
    "highestDiplomaObtained": "Licence",
    "currentStudyLevel": "Master",
    "targetStudyLevel": "Master",
    "studyDomain": "Informatique & Systèmes",
    "averageGrade": 3.2,
    "gradingScale": "GPA_4",
    "preferredDestinationCountries": ["France"],
    "preferredFundingTypes": ["Bourse complète (Frais + Vie + Transport)"]
  }
}
```

### Réponse réelle anonymisée (`200 OK`, encodage UTF-8, `2026-12-27`)

```json
{
  "scholarshipId": "<scholarship-uuid>",
  "studentId": "<student-uuid>",
  "evaluatedAt": "2026-12-27",
  "verdict": "POTENTIALLY_COMPATIBLE",
  "verdictLabel": "Potentiellement compatible",
  "summaryExplanation": "Votre profil satisfait l'ensemble des 8 critère(s) obligatoire(s) évalué(s). Vous êtes potentiellement compatible avec cette bourse.",
  "legalDisclaimer": "Cette évaluation déterministe et le score de compatibilité associé sont strictement indicatifs. Ils ne constituent ni une décision officielle, ni une garantie d'admission ou d'obtention de la bourse. Seul l'organisme financeur est habilité à prononcer l'éligibilité finale.",
  "satisfiedCount": 8,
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
      "studentValue": "Cameroun",
      "status": "SATISFIED",
      "explanation": "Votre nationalité (Cameroun) figure parmi les nationalités éligibles.",
      "blocking": true,
      "missingFieldKey": null,
      "recommendedAction": null,
      "ruleCode": "ELIG_NATIONALITY_MATCH"
    },
    {
      "id": "crit-residence",
      "label": "Pays de résidence",
      "isMandatory": true,
      "expectedValue": "Cameroun",
      "studentValue": "Cameroun",
      "status": "SATISFIED",
      "explanation": "Votre pays de résidence (Cameroun) est accepté pour cette bourse.",
      "blocking": true,
      "missingFieldKey": null,
      "recommendedAction": null,
      "ruleCode": "ELIG_RESIDENCE_COUNTRY_MATCH"
    },
    {
      "id": "crit-diploma",
      "label": "Diplôme requis obtenu",
      "isMandatory": true,
      "expectedValue": "Licence",
      "studentValue": "Licence",
      "status": "SATISFIED",
      "explanation": "Votre diplôme obtenu correspond au niveau requis (Licence).",
      "blocking": true,
      "missingFieldKey": null,
      "recommendedAction": null,
      "ruleCode": "ELIG_REQUIRED_DIPLOMA"
    },
    {
      "id": "crit-target-level",
      "label": "Niveau d'études visé",
      "isMandatory": true,
      "expectedValue": "Master",
      "studentValue": "Master",
      "status": "SATISFIED",
      "explanation": "Le niveau d'études que vous visez (Master) est couvert par cette bourse.",
      "blocking": true,
      "missingFieldKey": null,
      "recommendedAction": null,
      "ruleCode": "ELIG_TARGET_STUDY_LEVEL"
    },
    {
      "id": "crit-domain",
      "label": "Domaine d'études",
      "isMandatory": true,
      "expectedValue": "Informatique & Systèmes",
      "studentValue": "Informatique & Systèmes",
      "status": "SATISFIED",
      "explanation": "Votre domaine d'études (Informatique & Systèmes) est éligible à cette bourse.",
      "blocking": true,
      "missingFieldKey": null,
      "recommendedAction": null,
      "ruleCode": "ELIG_STUDY_DOMAIN"
    },
    {
      "id": "crit-grade",
      "label": "Moyenne académique minimale",
      "isMandatory": true,
      "expectedValue": "≥ 14.00/20",
      "studentValue": "3.20/4 (GPA) (≈ 16.00/20 indicatif)",
      "status": "SATISFIED",
      "explanation": "Votre moyenne (3.20/4 (GPA) (≈ 16.00/20 indicatif)) atteint ou dépasse le seuil minimal requis (≥ 14.00/20). Attention : la conversion linéaire vers /20 est strictement indicative et ne constitue pas une équivalence académique officielle.",
      "blocking": true,
      "missingFieldKey": null,
      "recommendedAction": null,
      "ruleCode": "ELIG_MINIMUM_GRADE"
    },
    {
      "id": "crit-age",
      "label": "Limite d'âge",
      "isMandatory": true,
      "expectedValue": "≤ 27 ans",
      "studentValue": "Né(e) en 2003 (écart annuel : 23 ans en 2026)",
      "status": "SATISFIED",
      "explanation": "Votre âge (au plus 23 ans en 2026) respecte la limite maximale de 27 ans.",
      "blocking": true,
      "missingFieldKey": null,
      "recommendedAction": null,
      "ruleCode": "ELIG_MAXIMUM_AGE"
    }
  ],
  "warnings": [
    "Conversion linéaire indicative appliquée depuis l'échelle GPA_4 vers /20 : ce calcul ne constitue pas une équivalence académique officielle."
  ],
  "compatibilityScore": 100,
  "dataCompletenessRate": 100,
  "ruleSetVersion": "sf-elig-1.0.0"
}
```

---

## 7. Recommandations d'affichage UX frontend

1. **Toujours afficher `legalDisclaimer`** sous le verdict global et le score.
2. **Ne jamais présenter `compatibilityScore` comme « X % de chances d'obtenir la bourse »** : utiliser un libellé du type *« Indice de compatibilité du profil : 100/100 »*.
3. **Séparer visuellement** : (a) le badge `verdictLabel`, (b) la barre `dataCompletenessRate` (*complétude des informations*) et (c) l'indice `compatibilityScore`.
4. **Afficher `warnings[]` même lorsque `verdict === "POTENTIALLY_COMPATIBLE"`** (conversions indicatives `GPA_4`/`POURCENTAGE_100`, conditions particulières à vérifier).
5. **Liens profonds sur `missingFieldKey`** : sur chaque item `MISSING_INFO`, proposer un bouton « Compléter » redirigeant vers la section correspondante de `/students/me/profile` en affichant `recommendedAction`.
6. **Toujours envoyer les requêtes `POST /simulate` en UTF-8** (`Content-Type: application/json; charset=utf-8`) afin de préserver les accents des enums (`Informatique & Systèmes`, `Bourse complète (Frais + Vie + Transport)`).
7. **Ne plus exécuter `eligibilityEngine.ts` localement** pour calculer les verdicts : consommer directement les réponses du backend.
