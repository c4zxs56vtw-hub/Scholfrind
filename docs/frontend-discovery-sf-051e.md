# Guide d'intégration Frontend — Découverte automatique (`SF-051E`)

- **Contrat OpenAPI canonique** : `contracts/openapi/scholarfind-api.yaml` — version **`1.2.13`** (100 % additive)
- **SHA-256 du contrat `v1.2.13`** : `189a5ccb5509469d6784a86c838650fac1bc801bc1309867b6695ef5636831c5`

## 1. Nouveaux endpoints (`DiscoveryApi`)

| Méthode | Route | Rôles | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/discovery/sources` | `ADMIN`, `CURATOR` | Liste des sources de découverte |
| `POST` / `PATCH` | `/api/v1/admin/discovery/sources[/{sourceId}]` | `ADMIN` | Créer / modifier une source (`HTML_CATALOG`, `RSS`, `ATOM`, `SITEMAP_XML`, `PUBLIC_API`) |
| `POST` | `/api/v1/admin/discovery/runs` | `ADMIN` | Lancer une exploration bornée (`202`, `409` si verrouillée, `503` si `DISABLED`) |
| `GET` | `/api/v1/admin/discovery/runs[/{runId}]` | `ADMIN`, `CURATOR` | Historique et détail d'une exécution |
| `GET` | `/api/v1/admin/discovery/candidates[/{candidateId}]` | `ADMIN`, `CURATOR` | Liste paginée filtrable (`sourceId`, `status`, `relevanceBand`, `language`, `minScore`) + détail |
| `POST` | `/api/v1/admin/discovery/candidates/{candidateId}/accept` | `ADMIN`, `CURATOR` | Valider un candidat |
| `POST` | `/api/v1/admin/discovery/candidates/{candidateId}/reject` | `ADMIN`, `CURATOR` | Rejeter un candidat (conservé en historique) |
| `POST` | `/api/v1/admin/discovery/candidates/{candidateId}/ingest` | `ADMIN`, `CURATOR` | Soumettre au pipeline `SF-051C` (`202` → `IngestionJob` → brouillon `DRAFT`/`AI_ASSISTED`) |
| `GET` | `/api/v1/admin/discovery/dashboard` | `ADMIN`, `CURATOR` | Tableau de bord consolidé (mesuré vs économies estimées) |

## 2. Points d'attention UI

- Afficher clairement `positiveFactors`, `negativeFactors` et `classificationReasons` pour expliquer le `discoveryScore` (`0..100`, distinct de `eligibilityScore` et `recommendationScore`).
- Mettre en évidence `deduplicationOutcome === 'NEW_EDITION'` et les `attachedDocuments` (PDF/DOCX) pour la décision du curateur.
- Masquer la création/modification de sources et le bouton « Lancer une exploration » aux profils `CURATOR` (`403` côté backend).
