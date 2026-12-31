# Guide d'intégration Frontend — Ingestion & Prévisualisation HTML (`SF-051A`)

- **Contrat OpenAPI canonique** : [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml) — **`v1.2.9`**
- **Empreinte SHA-256** : `783d20f48026c11e22feccaa19bf6a31d68cf51e285266b155797e579da13037`
- **Prérequis** : `Authorization: Bearer <accessToken>` avec espace actif `ADMIN` ou `CURATOR` (les comptes `STUDENT` et `ORGANIZATION` reçoivent `403`, les anonymes `401`).

---

## 1. Endpoints disponibles en `SF-051A`

| Méthode & Route | Rôles autorisés | Usage |
|---|---|---|
| `POST /api/v1/admin/ingestion/preview` | `ADMIN`, `CURATOR` | Récupère et nettoie une page HTML publique autorisée sans appeler Gemini ni créer de brouillon |
| `GET /api/v1/admin/ingestion/sources` | `ADMIN`, `CURATOR` | Liste les politiques de collecte liées `1:1` aux sources officielles (`official_sources`) |
| `PATCH /api/v1/admin/ingestion/sources/{sourceId}` | **`ADMIN` uniquement** (`CURATOR` → `403`) | Active/désactive une source et configure `allowedPathPrefixes`, `fetchStrategy`, `respectRobotsTxt`, `minRequestIntervalMs` |

> **Important** : les routes `/api/v1/admin/ingestion/jobs*` sont encore bloquées (`403 Forbidden`) jusqu'à `SF-051C/D`. Ne pas afficher de bouton « Lancer un job batch » dans cette version.

---

## 2. Flux recommandé dans la console Admin / Curateur

1. **Afficher les sources** (`GET /api/v1/admin/ingestion/sources`) :
   - Afficher `sourceName`, `normalizedHost`, `collectionEnabled`, `fetchStrategy` (`HTTP_HTML`, `PDF_DIRECT`, `API_RSS`), `respectRobotsTxt`, `minRequestIntervalMs`.
   - Masquer ou désactiver le bouton d'activation si l'espace actif n'est pas `ADMIN`.
2. **Activer une source (`ADMIN`)** (`PATCH /api/v1/admin/ingestion/sources/{sourceId}`) :
   ```json
   {
     "collectionEnabled": true,
     "allowedPathPrefixes": ["/fr/bourses"],
     "fetchStrategy": "HTTP_HTML",
     "respectRobotsTxt": true,
     "minRequestIntervalMs": 3000
   }
   ```
   - Si la source est classée `SUSPECTE`, le backend retourne `422 Unprocessable Entity`.
3. **Prévisualiser une annonce** (`POST /api/v1/admin/ingestion/preview`) :
   ```json
   {
     "url": "https://www.campusfrance.org/fr/bourse-2027",
     "languageHint": "fr"
   }
   ```
   - Limite de longueur : `url` doit être en **HTTPS** et ne pas dépasser **1000 caractères** (`422` sinon).
   - La réponse `200 OK` (`IngestionPreviewResponse`) contient :
     - `requestedUrl`, `canonicalUrl`, `finalUrl`, `fetchedAt`, `httpStatus`, `contentType`, `bytesDownloaded`, `contentSha256` ;
     - `title`, `description`, `detectedLanguage`, `metadata` (champs nullables/optionnels) ;
     - `cleanedText` (texte propre préservant tableaux et listes) ;
     - `applicationLinks` (`URI[]`) et `pdfLinks` (`URI[]`) ;
     - `duplicateDetected` (`null` en `SF-051A` — ne pas interpréter `null` comme `false` !) ;
     - `warnings` (`string[]`).
4. **Contrôle humain & passage optionnel à `SF-050`** :
   - Si `warnings` contient une alerte **page multi-annonces**, **page JavaScript** ou **page vide**, afficher un bandeau d'avertissement explicite et empêcher l'envoi automatique vers l'extraction IA.
   - Si le curateur valide le texte nettoyé, il peut cliquer sur un bouton explicite « Extraire avec l'IA » qui appelle `POST /api/v1/admin/ai/scholarships/extract` en lui transmettant `{ sourceText: preview.cleanedText, sourceUrl: preview.finalUrl }`. **Ne jamais chaîner automatiquement sans action utilisateur.**

---

## 3. Gestion des erreurs HTTP (`ApiError`)

| Code HTTP | Signification | Action UI recommandée |
|---|---|---|
| `400` | JSON invalide, URI syntaxiquement malformée ou UUID invalide | Afficher le message de validation sur le champ URL |
| `401` / `403` | Session expirée ou rôle insuffisant (`CURATOR` sur `PATCH`, `STUDENT` sur toute route) | Rediriger / masquer l'action réservée à `ADMIN` |
| `404` | `sourceId` introuvable dans `official_sources` | Rafraîchir la liste des sources |
| `413` | Page HTML > 5 Mo (brute ou décompressée) | Signaler que la page dépasse le plafond autorisé |
| `415` | Type MIME non HTML (ex. PDF direct ou binaire) | Informer que la prévisualisation HTML n'accepte que `text/html` / `application/xhtml+xml` |
| `422` | URL non HTTPS, > 1000 car., SSRF, source absente/désactivée/`SUSPECTE` ou chemin hors préfixe | Afficher le motif métier retourné dans `ApiError.message` |
| `429` | Intervalle par domaine ou limite de concurrence atteinte (`Retry-After`) | Inviter à patienter quelques secondes avant de réessayer |
| `502` / `504` | Site officiel inaccessible, erreur amont ou timeout (> 15 s) | Proposer un nouvel essai ultérieur ou un copier-coller manuel |
| `503` | Collecte désactivée (`SCHOLARFIND_INGESTION_MODE=DISABLED`) | Afficher l'état « Collecte web désactivée par l'administrateur » |

---

## 4. Types TypeScript alignés sur `v1.2.9`

```ts
export type IngestionFetchStrategy = 'HTTP_HTML' | 'PDF_DIRECT' | 'API_RSS';

export interface IngestionPreviewRequest {
  url: string; // HTTPS, max 1000 chars
  languageHint?: 'fr' | 'en' | 'de' | 'es' | null;
}

export interface IngestionPreviewResponse {
  requestedUrl: string;
  canonicalUrl: string;
  finalUrl: string;
  title?: string | null;
  description?: string | null;
  cleanedText: string;
  detectedLanguage?: string | null;
  metadata?: Record<string, string>;
  applicationLinks: string[];
  pdfLinks: string[];
  contentSha256: string;
  fetchedAt: string;
  httpStatus: number;
  contentType: string;
  bytesDownloaded: number;
  duplicateDetected?: boolean | null;
  warnings: string[];
}

export interface IngestionSourcePolicy {
  id: string;
  officialSourceId: string;
  sourceName?: string | null;
  normalizedHost: string;
  collectionEnabled: boolean;
  allowedPathPrefixes?: string[];
  fetchStrategy: IngestionFetchStrategy;
  respectRobotsTxt: boolean;
  minRequestIntervalMs: number;
  scheduleCron?: string | null;
  updatedAt?: string | null;
}
```
