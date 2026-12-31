# Guide d'intégration Frontend — Extraction assistée Gemini (`SF-050`)

Ce guide permet à l'agent frontend React / Vite d'intégrer l'extraction structurée assistée par IA pour les espaces **`ADMIN`** et **`CURATOR`**.

---

## 1. Référence contractuelle

- **Contrat OpenAPI** : `contracts/openapi/scholarfind-api.yaml`
- **Version** : **`v1.2.8`** (`OpenAPI 3.0.3`)
- **Empreinte SHA-256** : `b15a3b53469a4b365d0ab2d3b5c3320d7ac981d54288fbd1fe0238674cd24b0f`
- **Version de prompt** : `sf-extract-1.2.0` (normalisation `sf-norm-1.1.0`, `schema_version = 1.2.8+sf-norm-1.1.0`)
- **Base URL locale** : `http://localhost:8080/api/v1` (ou proxy Vite `/api/v1`)

---

## 2. Les 3 endpoints disponibles (`ADMIN` / `CURATOR` uniquement)

| Méthode & Route | Réponse nominale | Description |
|---|---|---|
| `POST /api/v1/admin/ai/scholarships/extract` | `200 OK` — `AiExtractionResult` | Analyse un `sourceText` (`30..120 000` caractères, `fr|en|de|es`) et retourne une proposition structurée + preuves vérifiées (`requiresHumanReview: true`). **Ne crée et ne publie jamais de bourse.** |
| `GET /api/v1/admin/ai/extractions/{extractionId}` | `200 OK` — `AiExtractionResult` | Consulte une extraction déjà enregistrée et ses preuves vérifiées. |
| `POST /api/v1/admin/ai/extractions/{extractionId}/create-draft` | `201 Created` — `ScholarshipDraft` | Crée un brouillon **`DRAFT`** d'origine **`AI_ASSISTED`** après **confirmation humaine explicite** (réutilise les validations et doublons `SF-032`). |

### Sécurité & restrictions
- **`Authorization: Bearer <accessToken>`** obligatoire (`401`).
- Espace actif **`ADMIN` ou `CURATOR`** requis (`403` pour `STUDENT` / `ORGANIZATION`).
- **`sourceUrl` seul sans `sourceText` → `422 Unprocessable Entity`** (la récupération web automatique relève de `SF-051`).
- **Aucune clé API Gemini côté frontend** : tout transite par le backend.
- **Zéro donnée personnelle étudiante** à envoyer dans `sourceText`.

---

## 3. Codes d'erreur (`ApiError`)

| Code HTTP | `ApiError.code` | Situations typiques |
|---:|---|---|
| `400` | `VALIDATION_ERROR` | `sourceText` vide, `< 30` chars ou `> maxInputSize`, langue invalide |
| `401` | `AUTHENTICATION_REQUIRED` | JWT absent, expiré ou révoqué |
| `403` | `ACCESS_DENIED` | Rôle actif différent de `ADMIN`/`CURATOR` |
| `404` | `RESOURCE_NOT_FOUND` | `extractionId` inconnu ou UUID malformé |
| `409` | `CONFLICT` | `idempotencyKey` déjà utilisée avec un contenu différent, ou doublon actif sur `create-draft` |
| `422` | `BUSINESS_RULE_VIOLATION` | `sourceUrl` fourni sans `sourceText`, ou `create-draft` sur extraction non `COMPLETED` |
| `429` | `TOO_MANY_REQUESTS` | Limite RPM, quota journalier ou budget USD atteint |
| `503` | `SERVICE_UNAVAILABLE` | `SCHOLARFIND_AI_MODE=DISABLED`, fournisseur indisponible ou timeout |

---

## 4. Nouveaux champs & statuts (`v1.2.8`)

- **`AiExtractionEvidence`** : `sourceUrl` est désormais **`nullable`** (`string | null`) ; nouveaux champs optionnels `extractedValue`, `sourceLocation`, `extractionStatus` (`VERIFIED_EXACT`, `VERIFIED_NORMALIZED`, `UNVERIFIED_EXCERPT`, `AMBIGUOUS`, `CONFLICTING`, `MISSING`), `warnings[]`.
- **`AiExtractedScholarshipDraft`** : champs ajoutés `organizationType`, `benefits[]`, `requiredDocuments[]`, `startDate`, `durationMonths`, `applicationUrl`.
- **`AiExtractionResult`** : champs ajoutés `contentHash`, `cached` (`boolean`), `tokenUsage` (`promptTokens`, `outputTokens`, `totalTokens`).
- **`ScholarshipAcquisitionChannel`** : nouvelle valeur **`AI_ASSISTED`**.
- **`AuditActionType`** : nouvelles valeurs `AI_EXTRACTION_COMPLETED`, `AI_DRAFT_CREATED`.

---

## 5. Exemple JSON simulé anonymisé (mode **`MOCK`**)

> **Important** : Cet exemple provient du mode **`MOCK`** (`model: "mock-gemini-3.5-flash-lite"`). En mode **`REAL`**, `model` vaudra `gemini-3.5-flash-lite`.

### Requête `POST /api/v1/admin/ai/scholarships/extract`
```json
{
  "sourceName": "Campus France (MOCK)",
  "language": "fr",
  "sourceText": "Bourse Excellence Master France 2027. Pays hôte : France. Ouverte aux ressortissants du Cameroun titulaires d'une Licence. Moyenne minimale : 14/20. Date limite : 2027-05-15."
}
```

### Réponse `200 OK`
```json
{
  "extractionId": "2ba11254-5cd8-4fb4-9687-056170a945e0",
  "status": "COMPLETED",
  "createdAt": "2026-12-27T14:54:32.194387Z",
  "requiresHumanReview": true,
  "cached": false,
  "contentHash": "cc74dafa8f6650de3259f5c80550483802672a24012d7ffbbf981a1b5ea51eae",
  "model": "mock-gemini-3.5-flash-lite",
  "promptVersion": "sf-extract-1.0.0",
  "draft": {
    "title": "Bourse Excellence Master France 2027",
    "hostCountry": "France",
    "deadline": "2027-05-15",
    "targetStudyLevels": ["Master"],
    "criteria": {
      "eligibleNationalities": ["Cameroun"],
      "requiredDiplomaObtained": ["Licence"],
      "minGradeOut20": 14.0
    }
  },
  "evidence": [
    {
      "field": "hostCountry",
      "extractedValue": "France",
      "excerpt": "Bourse Excellence Master France 2027. Pays hôte : France",
      "extractionStatus": "VERIFIED_EXACT",
      "sourceLocation": "chars:0..56",
      "sourceUrl": null,
      "confidenceLabel": "MEDIUM",
      "warnings": []
    }
  ],
  "missingFields": ["issuerOrganizationName", "maxAge", "fundingType"],
  "tokenUsage": { "promptTokens": 92, "outputTokens": 343, "totalTokens": 435 },
  "warnings": []
}
```

---

## 6. Recommandations d'affichage UX (définitives `SF-050.2`)

1. **Badge de mode** : si `model.startsWith("mock-")`, afficher un bandeau « Extraction simulée (mode MOCK) ».
2. **Revue côte à côte & distinction des preuves** :
   - `VERIFIED_EXACT` (vert) : extrait exact + correspondance directe dans `sourceText`.
   - `VERIFIED_NORMALIZED` (bleu) : extrait exact + équivalence sémantique vérifiée (`SUR_20 ↔ /20`, `COMPLETE ↔ financement complet`, `LICENCE ↔ Bachelor degree`, etc.) — **toujours afficher l'extrait source et la valeur brute à côté du code canonique**.
   - `UNVERIFIED_EXCERPT` / `AMBIGUOUS` / `CONFLICTING` (orange/rouge) : preuve insuffisante, exclue ou contradictoire — **exiger une décision humaine explicite**.
3. **Règle critique `eligibleDomains: []`** : **ne jamais** afficher ni interpréter une liste vide `[]` comme « Tous domaines » (`TOUS_DOMAINES`). Afficher « Non précisé / À confirmer par le curateur » et relayer les avertissements de `warnings[]`.
4. **Champs manquants & avertissements** : mettre en évidence `missingFields[]` et `warnings[]` (incluant `OU/OR`, devises ambiguës `$`, bornes d'âge strictes `< N` vs inclusives `≤ N`, et domaines retirés faute de preuve).
5. **Action explicite obligatoire (`requiresHumanReview: true`)** : ne jamais appeler `create-draft` automatiquement après `extract` ; afficher un bouton « Créer le brouillon (vérification humaine) » qui soumet les champs relus et corrigés.
6. **Gestion `503`** : si l'IA est désactivée (`DISABLED`) ou temporairement indisponible (`HTTP 503` fournisseur), masquer/griser le bouton d'extraction IA avec un message clair et proposer la saisie manuelle (`SF-030`).
