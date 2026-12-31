# Guide d'Intégration Frontend — Prévisualisation Documentaire PDF & DOCX (`SF-051B`)

- **Contrat OpenAPI canonique** : `contracts/openapi/scholarfind-api.yaml` — **`v1.2.10`**
- **SHA-256 du contrat** : `84b511ccc205d11f605b2f511fafa9556fe15f00028bffd6e4e5b1761fa13610`
- **Endpoint** : `POST /api/v1/admin/ingestion/documents/preview` (`operationId: previewIngestionDocument`)
- **Autorisations** : `ADMIN` et `CURATOR` uniquement (`STUDENT` → `403`, `ORGANIZATION` → `403`, Anonyme → `401`).
- **Rétrocompatibilité** : `POST /api/v1/admin/ingestion/preview` (HTML `SF-051A`) reste 100 % inchangé.

---

## 1. Requête

```json
{
  "url": "https://www.campusfrance.org/docs/guide-bourse-2027.pdf",
  "languageHint": "fr"
}
```
- `url` *(requis)* : URL `https://` absolue, **max `1000` caractères** (validé côté serveur ; `1001+` → HTTP `422`), sans credentials ni fragment.
- `languageHint` *(optionnel)* : `fr`, `en`, `de`, `es`.

---

## 2. Matrice UI des statuts d'extraction (`extractionStatus`)

| `extractionStatus` | HTTP | `requiresOcr` | Comportement recommandé dans l'UI Admin/Curateur |
|---|---:|:---:|---|
| **`EXTRACTED`** | `200` | `false` | Afficher le texte nettoyé, les segments avec badges de provenance (`Page N` pour PDF, `Section / Tableau` pour DOCX), les tableaux structurés et les liens extraits. Proposer un bouton manuel « Envoyer vers l'extraction IA (`SF-050`) » (jamais automatique). |
| **`PARTIAL`** | `200` | `true` ou `false` | Afficher un bandeau d'avertissement orange listant `warnings[]` (pages scannées non extraites, limite de pages `100` ou limite `150 000` caractères atteinte). Le texte disponible reste consultable et vérifiable manuellement. |
| **`OCR_REQUIRED`** | `200` | `true` | Afficher un bandeau explicite : *« Document scanné sans couche texte exploitable — OCR requis (non disponible actuellement). Vérification manuelle nécessaire. »* Ne pas lancer d'extraction IA sur un texte vide. |
| **`EMPTY`** | `200` | `false` | Afficher un message neutre : *« Document vide : aucun texte ni image exploitable détecté. »* Ne pas afficher d'alerte OCR (`requiresOcr=false`). |

**Points d'attention TypeScript** :
- `pageCount` et `segments[i].pageNumber` sont **`number | null`** : toujours `null` pour un document `DOCX` (ne pas afficher « 0 pages », afficher « Pagination non applicable (DOCX) »).
- Si `documentKindHint === "APPLICATION_FORM"`, afficher un avertissement indiquant que le document est un **formulaire vierge** et ne contient pas nécessairement de critères d'éligibilité.
- Toujours afficher `requiresHumanReview: true` (aucune publication automatique).

---

## 3. Exemples JSON anonymisés (8 cas contractuels)

### 3.1 PDF extrait correctement (`200 OK — EXTRACTED`)
```json
{
  "requestedUrl": "https://www.campusfrance.org/docs/guide-bourse-2027.pdf",
  "canonicalUrl": "https://www.campusfrance.org/docs/guide-bourse-2027.pdf",
  "finalUrl": "https://www.campusfrance.org/docs/guide-bourse-2027.pdf",
  "documentType": "PDF",
  "mimeType": "application/pdf",
  "fileSizeBytes": 1114,
  "pageCount": 2,
  "detectedLanguage": "fr",
  "documentKindHint": "GUIDELINES",
  "extractionStatus": "EXTRACTED",
  "requiresOcr": false,
  "requiresHumanReview": true,
  "extractedText": "Bourse Excellence 2027...",
  "cleanedText": "Bourse Excellence 2027\nMoyenne >= 14.5/20 | Age <= 27 ans | 1181 EUR | Date limite : 2027-03-31.",
  "segments": [
    { "sourceLocation": "Page 1", "pageNumber": 1, "sectionTitle": null, "text": "Bourse Excellence 2027..." },
    { "sourceLocation": "Page 2", "pageNumber": 2, "sectionTitle": null, "text": "Pieces justificatives..." }
  ],
  "extractedTables": [],
  "applicationLinks": ["https://www.campusfrance.org/fr/candidature-2027"],
  "pdfLinks": [],
  "binarySha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "contentSha256": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "fetchedAt": "2026-12-29T06:00:00Z",
  "httpStatus": 200,
  "metadata": {
    "parserName": "apache-pdfbox",
    "parserVersion": "3.0.8",
    "originalFileName": "guide-bourse-2027.pdf",
    "rawWireBytes": 1114,
    "decompressedBytes": 1114,
    "extractionDurationMs": 5
  },
  "warnings": []
}
```

### 3.2 DOCX extrait correctement (`200 OK — EXTRACTED`, `pageCount: null`)
```json
{
  "requestedUrl": "https://www.wbi.be/docs/reglement-2027.docx",
  "canonicalUrl": "https://www.wbi.be/docs/reglement-2027.docx",
  "finalUrl": "https://www.wbi.be/docs/reglement-2027.docx",
  "documentType": "DOCX",
  "mimeType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "fileSizeBytes": 2666,
  "pageCount": null,
  "detectedLanguage": "fr",
  "documentKindHint": "REGULATION",
  "extractionStatus": "EXTRACTED",
  "requiresOcr": false,
  "requiresHumanReview": true,
  "extractedText": "Règlement Bourse Excellence 2027...",
  "cleanedText": "Règlement Bourse Excellence 2027\nAllocation mensuelle | 2 120 EUR\nDate limite | 2027-02-01",
  "segments": [
    { "sourceLocation": "Section 1 — Règlement Bourse Excellence 2027", "pageNumber": null, "sectionTitle": "Section 1 — Règlement Bourse Excellence 2027", "text": "Règlement Bourse Excellence 2027" },
    { "sourceLocation": "Tableau 1", "pageNumber": null, "sectionTitle": "Section 1 — Règlement Bourse Excellence 2027", "text": "Poste | Montant\nAllocation mensuelle | 2 120 EUR" }
  ],
  "extractedTables": [
    { "tableIndex": 1, "sourceLocation": "Tableau 1", "headers": ["Poste", "Montant"], "rows": [["Allocation mensuelle", "2 120 EUR"]] }
  ],
  "applicationLinks": ["https://www.wbi.be/en/apply-world-2027"],
  "pdfLinks": [],
  "binarySha256": "1111111111111111111111111111111111111111111111111111111111111111",
  "contentSha256": "2222222222222222222222222222222222222222222222222222222222222222",
  "fetchedAt": "2026-12-29T06:01:00Z",
  "httpStatus": 200,
  "metadata": {
    "parserName": "apache-poi-xwpf",
    "parserVersion": "6.0.1",
    "originalFileName": "reglement-2027.docx",
    "rawWireBytes": 2666,
    "decompressedBytes": 2666,
    "extractionDurationMs": 10
  },
  "warnings": []
}
```

### 3.3 Document vide (`200 OK — EMPTY`, `requiresOcr: false`)
```json
{
  "documentType": "PDF",
  "pageCount": 1,
  "extractionStatus": "EMPTY",
  "requiresOcr": false,
  "requiresHumanReview": true,
  "cleanedText": "",
  "segments": [],
  "warnings": ["Document PDF vide : aucun texte ni image exploitable détecté."]
}
```

### 3.4 Document scanné (`200 OK — OCR_REQUIRED`, `requiresOcr: true`)
```json
{
  "documentType": "PDF",
  "pageCount": 1,
  "extractionStatus": "OCR_REQUIRED",
  "requiresOcr": true,
  "requiresHumanReview": true,
  "cleanedText": "",
  "segments": [],
  "warnings": ["Document PDF scanné sans couche texte exploitable : OCR requis (non implémenté en SF-051B). Pages : [1]"]
}
```

### 3.5 Document partiellement extrait (`200 OK — PARTIAL`)
```json
{
  "documentType": "PDF",
  "pageCount": 2,
  "extractionStatus": "PARTIAL",
  "requiresOcr": true,
  "requiresHumanReview": true,
  "cleanedText": "Appel a candidatures bourse mixte 2027\nMontant : 1500 EUR par mois. Date limite : 2027-05-15.",
  "warnings": ["Document PDF mixte : pages potentiellement scannées nécessitant un OCR : [2]"]
}
```

### 3.6 Document chiffré (`422 Unprocessable Entity`)
```json
{
  "timestamp": "2026-12-29T06:05:00Z",
  "status": 422,
  "error": "Unprocessable Entity",
  "code": "BUSINESS_RULE_VIOLATION",
  "message": "Document PDF chiffré ou protégé par mot de passe : aucun contournement autorisé.",
  "path": "/api/v1/admin/ingestion/documents/preview",
  "traceId": "00000000-0000-4000-8000-000000000001",
  "validationErrors": []
}
```

### 3.7 Format non supporté (`415 Unsupported Media Type`)
```json
{
  "timestamp": "2026-12-29T06:06:00Z",
  "status": 415,
  "error": "Unsupported Media Type",
  "code": "UNSUPPORTED_MEDIA_TYPE",
  "message": "Format documentaire non supporté ou incohérent avec le contenu réel (PDF et DOCX uniquement).",
  "path": "/api/v1/admin/ingestion/documents/preview",
  "traceId": "00000000-0000-4000-8000-000000000002",
  "validationErrors": []
}
```

### 3.8 Dépassement de taille / ZIP-bomb (`413 Payload Too Large`)
```json
{
  "timestamp": "2026-12-29T06:07:00Z",
  "status": 413,
  "error": "Payload Too Large",
  "code": "PAYLOAD_TOO_LARGE",
  "message": "Document DOCX trop volumineux (limite maximale : 10485760 octets).",
  "path": "/api/v1/admin/ingestion/documents/preview",
  "traceId": "00000000-0000-4000-8000-000000000003",
  "validationErrors": []
}
```
