# Guide d'Intégration Frontend — Jobs d'Ingestion & Pont Gemini (`SF-051C`)

- **Contrat OpenAPI canonique** : `contracts/openapi/scholarfind-api.yaml` — **`v1.2.11`**
- **SHA-256 du contrat** : `eb3ab7e1b7f588f8817ced60b0b5adc64f68896932a3ff5735fe19ad9b6f6eed`
- **Opérations exposées (`ADMIN` et `CURATOR` uniquement ; `STUDENT`/`ORGANIZATION` → `403`, Anonyme → `401`)** :
  - `POST /api/v1/admin/ingestion/jobs` (`202 Accepted` → `IngestionJob`)
  - `GET /api/v1/admin/ingestion/jobs?page=0&size=20` (`200 OK` → `IngestionJobPage`)
  - `GET /api/v1/admin/ingestion/jobs/{jobId}` (`200 OK` → `IngestionJob`, `404` si inconnu)

---

## 1. Démarrer un job d'ingestion (`POST /api/v1/admin/ingestion/jobs`)

### Mode simulation sans dépense IA (défaut sécurisé)
```json
{
  "targetUrls": [
    "https://www.wbi.be/sites/default/files/2026-01/Description%20EXCELLENCE%20WBI.WORLD%20-%20EN.pdf"
  ],
  "dryRun": true,
  "triggerAiExtraction": false,
  "autoCreateDraft": false
}
```

### Mode pont complet vers Gemini (`SF-050`) + brouillon `DRAFT` / `AI_ASSISTED`
```json
{
  "targetUrls": [
    "https://www.wbi.be/sites/default/files/2026-01/Description%20EXCELLENCE%20WBI.WORLD%20-%20EN.pdf"
  ],
  "dryRun": false,
  "triggerAiExtraction": true,
  "autoCreateDraft": true
}
```

### Règles de garde UI
- `dryRun` vaut `true` par défaut et `triggerAiExtraction` vaut `false` par défaut : afficher une confirmation explicite avant d'activer `triggerAiExtraction: true`.
- `autoCreateDraft: true` sans `dryRun: false` et `triggerAiExtraction: true` retourne **`400 VALIDATION_ERROR`**.
- Tout brouillon listé dans `createdDraftIds` est créé exclusivement en **`DRAFT` / `AI_ASSISTED`** et nécessite une vérification humaine dans l'écran Curation (`SF-032`) avant toute publication.
- Si l'URL et son empreinte SHA-256 ont déjà été ingérées, le backend incrémente `duplicateCount` et **n'appelle pas Gemini**.

---

## 2. Exemple de réponse `202 Accepted` (`IngestionJob`)

```json
{
  "jobId": "19e466a2-ef73-409f-b9e1-171546c49634",
  "status": "COMPLETED",
  "requestedBy": "admin@scholarfind.cm",
  "createdAt": "2026-12-29T09:50:00Z",
  "startedAt": "2026-12-29T09:50:00Z",
  "completedAt": "2026-12-29T09:50:01Z",
  "scannedCount": 1,
  "importedDraftCount": 1,
  "duplicateCount": 0,
  "failedCount": 0,
  "warnings": [],
  "dryRun": false,
  "triggerAiExtraction": true,
  "aiExtractionIds": ["88888888-8888-4888-8888-888888888888"],
  "createdDraftIds": ["99999999-9999-4999-8999-999999999999"]
}
```
