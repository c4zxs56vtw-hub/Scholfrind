# Guide d'intégration Frontend — Planification d'ingestion & Tableau de bord (`SF-051D`)

- **Contrat OpenAPI canonique** : `contracts/openapi/scholarfind-api.yaml` — version **`1.2.12`** (100 % rétrocompatible)
- **SHA-256 du contrat `v1.2.12`** : `39fa335889a9b8c354e772ff9169ce96d02bff3cd3907799be6de32e605e6d55`

## 1. Nouveaux endpoints

| Méthode | Route | Rôles autorisés | Rôle refusé (`403`) | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/ingestion/schedules` | `ADMIN`, `CURATOR` | `STUDENT`, `ORGANIZATION` | Liste des planifications par source officielle |
| `PUT` | `/api/v1/admin/ingestion/schedules/{sourceId}` | `ADMIN` uniquement | `CURATOR`, `STUDENT`, `ORGANIZATION` | Créer/modifier une planification (cron `>= 15 min`, fuseau IANA, `watchedUrls`, plafonds IA) |
| `POST` | `/api/v1/admin/ingestion/schedules/{sourceId}/trigger` | `ADMIN` uniquement | `CURATOR`, `STUDENT`, `ORGANIZATION` | Déclencher immédiatement une collecte (`202 Accepted` ou `409 Conflict` si déjà verrouillée) |
| `GET` | `/api/v1/admin/ingestion/dashboard` | `ADMIN`, `CURATOR` | `STUDENT`, `ORGANIZATION` | Statistiques consolidées et métriques de coût (mesurées vs estimées) |

*(Tout appel non authentifié retourne `401 Unauthorized` au format `ApiError`.)*

## 2. Contrats TypeScript essentiels

```ts
export type IngestionScheduleState = 'ACTIVE' | 'PAUSED' | 'SUSPENDED' | 'BACKOFF';

export interface UpsertIngestionScheduleRequest {
  enabled: boolean;
  cronExpression: string; // 6 champs Spring, intervalle minimal >= 15 min (ex: "0 0 */6 * * *")
  timezone: string;       // Identifiant IANA valide (ex: "Europe/Brussels", "Africa/Douala", "UTC")
  watchedUrls?: string[]; // Max 20 URLs HTTPS <= 1000 caractères appartenant au domaine officiel
  maxDocumentsPerRun?: number;     // 1..50 (défaut 10)
  aiExtractionEnabled?: boolean;   // défaut false
  autoCreateDraft?: boolean;       // défaut false (exige aiExtractionEnabled=true)
  maxAiCallsPerRun?: number;       // 0..20 (défaut 3)
  dailyAiBudgetUsd?: number;       // 0..50 (défaut 0.10)
  maxConsecutiveFailures?: number; // 1..20 (défaut 5)
}

export interface IngestionDashboardCostMetrics {
  measuredTotalTokensToday: number;   // MESURÉ (ai_extractions aujourd'hui UTC)
  estimatedSavedTokensTotal: number;  // ESTIMÉ (doublons évités x 4 500 tokens)
  estimatedCostTodayUsd: number;      // Dérivé des tokens mesurés
  configuredDailyBudgetUsd: number;
  remainingDailyBudgetUsd: number;
}
```

## 3. Recommandations UI (gouvernance & transparence)

1. **Afficher distinctement mesuré vs estimé** : indiquer clairement que `estimatedSavedTokensTotal` est une estimation indicative et que `measuredTotalTokensToday` provient des compteurs réels Gemini.
2. **Désactivation globale visible** : afficher un bandeau explicite lorsque `schedulerGloballyEnabled === false` (état par défaut sécurisé).
3. **Gestion de `409 CONFLICT` sur `/trigger`** : afficher un message non bloquant « Une collecte est déjà en cours pour cette source » sans relancer automatiquement.
4. **Permissions UI** : masquer ou désactiver les boutons d'édition/déclenchement pour les comptes `CURATOR` (lecture seule sur `/schedules` et `/dashboard`).
