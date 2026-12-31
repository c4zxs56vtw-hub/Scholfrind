# Guide d'intégration Frontend — Auth SF-010D (Refresh Rotation, Logout, CSRF & Bascule d'Espace)

Document de référence pour finaliser l'intégration complète de l'authentification **SCHOLARFIND** dans le frontend React (Google AI Studio) à l'issue du lot **SF-010D** (clôture intégrale du module d'authentification `SF-010A/B/C/D` : **10/10 endpoints `/api/v1/auth/*` opérationnels**).

- **Version contractuelle OpenAPI** : **`1.2.2`** (`OpenAPI 3.0.3`, [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml))
- **Empreinte SHA-256 du contrat final** : `a330e2f791de218ca380dd06acf6480591ee86d55e00dfa161d41866e1dfde8b`
- **Evolution `AuditActionType` (`v1.2.2`)** : **20 valeurs** (`+4` ajouts : `REFRESH_TOKEN_REUSE_DETECTED`, `AUTH_LOGOUT`, `WORKSPACE_SWITCHED`, `SESSION_REVOKED`). Mettre à jour tout `switch` TypeScript exhaustif ou mapping de libellés d'audit.
- **Complète** : [frontend-auth-integration-sf-010b.md](file:///d:/scholarfind-backend/docs/frontend-auth-integration-sf-010b.md) et [frontend-auth-integration-sf-010c.md](file:///d:/scholarfind-backend/docs/frontend-auth-integration-sf-010c.md).

---

## 1. Nouveaux endpoints opérationnels en SF-010D

| Méthode & Route | Authentification requise | Cookies & Headers requis | Réponses HTTP |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/auth/refresh` (`refreshSession`) | Cookie `HttpOnly` `sf_refresh` *(aucun `Bearer` requis)* | `credentials: 'include'`, `Origin` autorisé, cookie `XSRF-TOKEN` + header **`X-XSRF-TOKEN`** | `200 OK` (`AuthResponse` + rotation `sf_refresh` & `XSRF-TOKEN`), `401`, `403`, `429` |
| `POST /api/v1/auth/logout` (`logoutUser`) | `Authorization: Bearer <JWT>` | Si cookies présents (`credentials: 'include'`) : `Origin` autorisé + cookie `XSRF-TOKEN` + header **`X-XSRF-TOKEN`** | `204 No Content` *(corps vide + effacement `Max-Age=0` de `sf_refresh` & `XSRF-TOKEN`)*, `401`, `403`, `429` |
| `POST /api/v1/auth/workspace/switch` (`switchWorkspace`) | **`Authorization: Bearer <JWT>` obligatoire** *(zéro fallback cookie)* | `Content-Type: application/json`, `Origin` autorisé | `200 OK` (`WorkspaceSwitchResponse`), `400`, `401`, `403`, `404`, `429` |

---

## 2. Cookies, CSRF signé et compatibilité Proxy Vite

### Attributs exacts des cookies émis par le backend
| Cookie | `HttpOnly` | `Path` | `SameSite` | `Secure` | Durée | Rôle |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `sf_refresh` | **Oui** (`true`) | `/api/v1/auth` | `Lax` | `true` en prod (`false` en `dev`) | `14 jours` (`0` à l'effacement) | Jeton opaque de renouvellement, **inaccessible au JavaScript**. |
| `XSRF-TOKEN` | **Non** (`false`) | `/` | `Lax` | `true` en prod (`false` en `dev`) | `14 jours` (`0` à l'effacement) | Jeton CSRF signé HMAC-SHA256 lié au `sessionId` (`<sid>.<nonce>.<sig>`). |

- Aucun `Domain` large n'est défini (cookies *host-only*). À l'effacement (`/logout` ou échec `401` de `/refresh`), les mêmes attributs `Path`, `SameSite`, `HttpOnly` et `Secure` sont renvoyés avec `Max-Age=0`.

### Lecture du jeton CSRF côté React
```ts
export function readXsrfCookie(): string | null {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('XSRF-TOKEN='));
  return match ? decodeURIComponent(match.substring('XSRF-TOKEN='.length)) : null;
}
```

### Configuration Proxy Vite recommandée en local (`vite.config.ts`)
Le proxy Vite garantit que le frontend (`http://localhost:5173`) et l'API (`/api`) partagent exactement la même origine pour `document.cookie` et les cookies `SameSite=Lax` :
```ts
server: {
  port: 5173,
  proxy: {
    '/api': {
      target: 'http://localhost:8080',
      changeOrigin: false,
    },
  },
}
```
*(En appel direct cross-port `http://localhost:5173 -> http://localhost:8080`, `CORS` autorise déjà `http://localhost:5173` et `http://localhost:3000` avec `allowCredentials: true`, `X-XSRF-TOKEN` autorisé et `Retry-After` exposé.)*

---

## 3. Restauration de session après rechargement `F5`

Ne jamais stocker le `accessToken` JWT ni le `refreshToken` dans `localStorage` ou `sessionStorage` : conserver `accessToken` **uniquement en mémoire** (store React/Zustand).

Au montage initial de l'application (après `F5`) :
1. Lire `const xsrf = readXsrfCookie()`.
2. Si `xsrf` est absent, considérer l'utilisateur déconnecté sans appeler `/auth/refresh` (évite un `401` inutile au premier chargement visiteur).
3. Si `xsrf` est présent, appeler :
   ```ts
   const res = await fetch('/api/v1/auth/refresh', {
     method: 'POST',
     credentials: 'include',
     headers: {
       Accept: 'application/json',
       'X-XSRF-TOKEN': xsrf,
     },
   });
   ```
4. **Si `200 OK`** : stocker `accessToken` en mémoire et `user` dans le store d'authentification (`expiresIn: 900` secondes). Les nouveaux cookies `sf_refresh` et `XSRF-TOKEN` sont automatiquement remplacés par le navigateur.
5. **Si `401` ou `403`** : purger le store d'authentification (les cookies sont déjà expirés en cas de `401`) et afficher l'état invité/connexion.

---

## 4. Intercepteur `401`, prévention des boucles et coordination multi-onglets (`CRITICAL`)

> **Règle impérative (Rotation stricte `0s`)** : le backend n'accorde **aucune fenêtre de grâce** sur les refresh tokens déjà consommés. Si deux onglets ou deux requêtes simultanées appellent `POST /api/v1/auth/refresh` avec le même `sf_refresh`, le 2e appel déclenche immédiatement la révocation de toute la famille de session (`REUSE_DETECTED`, `401`).

Le client HTTP React **DOIT** implémenter les trois garde-fous suivants :

### A. Verrou `single-flight` en mémoire (même onglet)
Partager une unique promesse `inFlightRefresh: Promise<string | null> | null` :
- Si 5 appels API reçoivent `401` simultanément après expiration du JWT (`900s`), seul le 1er déclenche `POST /api/v1/auth/refresh`. Les 4 autres attendent `inFlightRefresh` puis rejouent leur requête avec le nouveau `accessToken`.

### B. Prévention stricte des boucles infinies
- Ne **jamais** intercepter un `401` provenant des routes d'authentification (`/auth/login`, `/auth/register/student`, `/auth/refresh`, `/auth/logout`, `/auth/password/*`, `/auth/verify-email`).
- Marquer chaque requête rejouée avec un drapeau `_retried = true` afin qu'un second `401` conduise immédiatement à la purge du store et redirection vers `/login`.

### C. Coordination inter-onglets (onglets multiples)
Utiliser `navigator.locks.request('scholarfind-auth-refresh', ...)` (Web Locks API, supportée par tous les navigateurs modernes) combiné à un `BroadcastChannel('scholarfind-auth')` :
1. Avant de lancer `/auth/refresh`, l'onglet acquiert le verrou navigateur `scholarfind-auth-refresh`.
2. Si un autre onglet a déjà diffusé un nouveau `accessToken` + `user` via `BroadcastChannel` pendant l'attente du verrou, réutiliser ce jeton sans appeler `/auth/refresh` une seconde fois.
3. Après un `POST /auth/refresh` réussi, diffuser `{ type: 'SESSION_REFRESHED', accessToken, user }` sur `BroadcastChannel`.
4. Après un `POST /auth/logout` réussi (ou un `401` définitif sur `/refresh`), diffuser `{ type: 'SESSION_LOGGED_OUT' }` afin que tous les onglets de ce navigateur basculent immédiatement en état déconnecté.

---

## 5. Déconnexion réelle (`POST /api/v1/auth/logout`) — Option A

- **Portée** : révoque uniquement la **session du navigateur courant** et sa famille de refresh tokens (`LOGOUT`, audit `AUTH_LOGOUT`), **sans déconnecter les autres appareils** de l'utilisateur (`users.token_version` reste inchangé ; seule la réinitialisation du mot de passe `PASSWORD_RESET` ou une révocation globale déconnecte tous les appareils).
- **Appel recommandé** :
  ```ts
  const xsrf = readXsrfCookie();
  await fetch('/api/v1/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
    },
  });
  // Toujours purger accessToken + store local + diffuser SESSION_LOGGED_OUT (même en cas de 401 si déjà expiré).
  ```
- Réponse attendue : **`204 No Content`** (corps vide ; ne pas appeler `res.json()`).

---

## 6. Bascule des espaces (`POST /api/v1/auth/workspace/switch`)

- **Authentification** : `Authorization: Bearer <JWT>` obligatoire (aucun fallback cookie ; `401` sans Bearer).
- **Requête (`SwitchWorkspaceRequest`)** :
  - Vers `STUDENT`, `CURATOR` ou `ADMIN` : `{ "targetRole": "STUDENT" }` (`organizationId` absent ou `null`, sinon `400 VALIDATION_ERROR`).
  - Vers `ORGANIZATION` : `{ "targetRole": "ORGANIZATION", "organizationId": "<uuid>" }` (`organizationId` obligatoire, sinon `400`).
- **Réponse `200 OK` (`WorkspaceSwitchResponse`)** :
  ```json
  {
    "activeWorkspace": "ADMIN",
    "activeOrganizationId": null,
    "user": { "...": "UserAccount actualisé avec grantedRoles inchangés" }
  }
  ```
- **Effet immédiat sans renouveler le JWT** : le backend lit `activeWorkspace` et `activeOrganizationId` depuis `auth_sessions` en temps réel sur chaque requête. Il suffit de mettre à jour `user` dans le store React avec `response.user` et d'invalider le cache des requêtes liées à l'ancien espace.
- **Note `SF-015`** : les appartenances réelles aux organismes seront branchées en `SF-015` ; tant qu'un compte n'a pas d'appartenance `ACTIVE` sur un organisme `VERIFIED`, `ORGANIZATION` n'apparaît pas dans `availableWorkspaces` et est refusé en `403`.

---

## 7. Codes `ApiError` & scénarios E2E frontend à vérifier

| Statut | `ApiError.code` | Cause côté SF-010D |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | `targetRole` manquant, `organizationId` absent/invalide pour `ORGANIZATION`, ou `organizationId` fourni pour `STUDENT`/`CURATOR`/`ADMIN`. |
| `401` | `AUTHENTICATION_REQUIRED` | Cookie `sf_refresh` absent/expiré/révoqué/rejoué, session expirée/révoquée, compte inactif, `tokenVersion` obsolète ou `Bearer` absent sur `/logout` / `/workspace/switch`. |
| `403` | `ACCESS_DENIED` | Origine non autorisée, `XSRF-TOKEN` / `X-XSRF-TOKEN` absent, falsifié ou issu d'une autre session, rôle non accordé ou appartenance organisme invalide. |
| `429` | `TOO_MANY_REQUESTS` | Quota dépassé sur `/refresh`, `/logout` ou `/workspace/switch` — lire `Retry-After` (secondes). |

### Checklist E2E frontend recommandée
1. **F5 & restauration** : connexion → `F5` → `POST /auth/refresh` automatique (`200`) → `GET /auth/me` (`200`).
2. **Expiration JWT & intercepteur `401`** : attendre expiration ou invalider `accessToken` en mémoire → 3 requêtes parallèles déclenchent exactement **1 seul** `POST /auth/refresh` (`single-flight`) puis réussissent.
3. **Bascule d'espace** : vérifier l'affichage des seuls `availableWorkspaces`, `POST /auth/workspace/switch` (`200`), et rejet propre d'un espace non autorisé (`403`).
4. **Déconnexion mono-appareil** : connecter navigateur A et navigateur B (fenêtre privée) → `POST /auth/logout` sur A (`204`) → A redirigé vers `/login` et bloqué en `401`, tandis que B reste connecté et rafraîchit sans erreur (`200`).
