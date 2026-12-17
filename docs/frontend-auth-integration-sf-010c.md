# Guide d'intégration Frontend — Auth SF-010C (Vérification email, Réinitialisation mot de passe & Mailpit)

Document de référence pour l'alignement du frontend React (Google AI Studio) avec les fonctionnalités livrées et validées sur le backend **SCHOLARFIND** dans le lot **SF-010C**, en complément du socle `SF-010B` documenté dans [frontend-auth-integration-sf-010b.md](file:///d:/scholarfind-backend/docs/frontend-auth-integration-sf-010b.md).

- **Version contractuelle OpenAPI** : **`1.2.1`** (`OpenAPI 3.0.3`, [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml))
- **Empreinte SHA-256 du contrat final** : `cbc31171a65cdf1811aac91206991921c7f1e6806baf2faee8922c961966ab96`
- **Nouveauté d'audit `v1.2.1`** : `AuditActionType` passe à **16 valeurs** avec l'ajout explicite de `PASSWORD_RESET` (aux côtés de `EMAIL_VERIFIED`).

---

## 1. Endpoints disponibles en SF-010C (en plus de `SF-010B`)

L'ensemble des routes d'authentification exposées sont désormais :
- `SF-010B` (déjà actives) : `POST /api/v1/auth/register/student` (déclenche désormais aussi l'envoi automatique de l'email de vérification après commit), `POST /api/v1/auth/login`, `GET /api/v1/auth/me`.
- **`SF-010C` (nouvellement actives)** :

| Méthode & Route | Accès | Statuts HTTP possibles | Rôle fonctionnel |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/auth/verify-email` | Public (CORS/Origin + rate limit) | `200`, `400`, `403`, `409`, `415`, `429` | Consomme le jeton unique de vérification et active `emailVerified=true`. |
| `POST /api/v1/auth/resend-verification` | Public (CORS/Origin + rate limit + cooldown `60s`) | `202`, `400`, `403`, `415`, `429` | Demande le renvoi d'un lien de vérification (anti-énumération). |
| `POST /api/v1/auth/password/forgot` | Public (CORS/Origin + rate limit) | `202` *(sans corps)*, `400`, `403`, `415`, `429` | Déclenche l'envoi d'un lien de réinitialisation de mot de passe (anti-énumération). |
| `POST /api/v1/auth/password/reset` | Public (CORS/Origin + rate limit + Argon2id) | `204` *(sans corps)*, `400`, `403`, `415`, `429` | Consomme le jeton de réinitialisation, met à jour le mot de passe et révoque toutes les sessions actives. |

> Exigence commune : envoyer `Content-Type: application/json` et `Accept: application/json` (sans en-tête `Host` falsifié ; les liens générés ignorent totalement `Host` / `X-Forwarded-Host` côté client).

---

## 2. Requêtes et réponses JSON exactes

### A. `POST /api/v1/auth/verify-email` (`verifyEmail`)
**Requête (`VerifyEmailRequest`)** :
```json
{
  "token": "k9Qx...32octetsBase64URL..."
}
```
- Contrainte : `token` (`string`, requis, longueur minimale `16` caractères ; les jetons générés par le backend font 43 caractères Base64URL sans padding).

**Réponse `200 OK` (`EmailVerificationResponse`)** :
```json
{
  "verified": true,
  "emailVerifiedAt": "2026-12-17T17:45:12.345678Z",
  "message": "Adresse email vérifiée avec succès."
}
```

### B. `POST /api/v1/auth/resend-verification` (`resendVerificationEmail`)
**Requête (`ResendVerificationRequest`)** :
```json
{
  "email": "etudiant@scholarfind.cm"
}
```

**Réponse `202 Accepted` (`GenericAcceptedResponse`, avec corps JSON)** :
```json
{
  "message": "Si ce compte existe et n'est pas encore vérifié, un email de vérification vient d'être envoyé."
}
```
- Retournée à l'identique si l'adresse est inconnue, inactive, déjà vérifiée ou nouvellement servie.

### C. `POST /api/v1/auth/password/forgot` (`requestPasswordReset`)
**Requête (`PasswordResetRequest`)** :
```json
{
  "email": "etudiant@scholarfind.cm"
}
```

**Réponse `202 Accepted` (SANS CORPS)** :
- Corps HTTP vide (`""`, `Content-Length: 0`). Ne pas appeler `response.json()` sans vérifier le statut/corps vide côté fetch/axios !

### D. `POST /api/v1/auth/password/reset` (`resetPassword`)
**Requête (`PasswordResetConfirmRequest`)** :
```json
{
  "token": "v2Lm...32octetsBase64URL...",
  "newPassword": "NouveauMotDePasse#2026!"
}
```
- Contraintes : `token` (`string`, requis, non blanc) ; `newPassword` (`string`, requis, `minLength: 8`, aucune troncature ni normalisation).

**Réponse `204 No Content` (SANS CORPS)** :
- Corps HTTP vide (`""`). Aucun JSON retourné. Après un `204`, l'utilisateur doit être invité à se reconnecter avec son nouveau mot de passe (`POST /auth/login`), car toutes ses sessions et JWT antérieurs sont immédiatement révoqués.

---

## 3. Codes `ApiError` effectivement retournés

Tous les échecs applicatifs ou de sécurité retournent `ApiError` (`timestamp`, `status`, `error`, `code`, `message`, `path`, `traceId`, `violations`) :

| Statut HTTP | `ApiError.code` | Situations déclenchantes sur les routes SF-010C |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Format email invalide, `token` absent/trop court (`< 16` sur `/verify-email`), `newPassword < 8`, jeton inconnu, expiré, révoqué, déjà consommé sur `/password/reset`, ou jeton d'un autre type (ex. jeton de reset soumis sur `/verify-email`). |
| `403` | `ACCESS_DENIED` | Origine `Origin`/`Referer` non autorisée en liste blanche CORS ou contexte `Sec-Fetch-Site: cross-site`. |
| `409` | `CONFLICT` | Sur `/verify-email` uniquement : jeton déjà utilisé ou compte déjà vérifié (`Email address is already verified`). |
| `415` | `UNSUPPORTED_MEDIA_TYPE` | Corps non-JSON (`application/x-www-form-urlencoded`, etc.). |
| `429` | `TOO_MANY_REQUESTS` | Cooldown `60s` de renvoi non écoulé ou dépassement des quotas par IP / email / empreinte de jeton. Inclut l'en-tête **`Retry-After`** (nombre entier de secondes). |

---

## 4. URL dans les emails, paramètres de jeton, durées & règles de sécurité

| Élément | Valeur / Règle exacte |
| :--- | :--- |
| **Paramètre de jeton dans les URL** | **`token`** (paramètre de requête URL) |
| **URL générée — Vérification email** | `${FRONTEND_BASE_URL}/auth/verify-email?token=<token>` (par défaut en dev : `http://localhost:5173/auth/verify-email?token=<token>`) |
| **URL générée — Réinitialisation mot de passe** | `${FRONTEND_BASE_URL}/auth/reset-password?token=<token>` (par défaut en dev : `http://localhost:5173/auth/reset-password?token=<token>`) |
| **Email de confirmation post-reset** | Envoyé automatiquement après `204` (`POST /auth/password/reset`) ; ne contient **aucun** `token` ni mot de passe. |
| **Entropie & stockage** | `32` octets aléatoires (`SecureRandom`, 256 bits), encodage Base64URL sans padding ; seule l'empreinte **SHA-256** (64 caractères hexadécimaux) est stockée en base. |
| **Usage unique & révocation** | Consommation atomique en base : toute nouvelle demande (`/resend-verification` ou `/password/forgot`) révoque immédiatement les anciens jetons actifs non expirés. |
| **Séparation des types de jetons** | Un jeton de vérification ne fonctionne jamais sur `/password/reset` et inversement. |
| **Durée d'expiration — Vérification email** | **24 heures** (`PT24H`, `SCHOLARFIND_AUTH_VERIFICATION_TTL`) |
| **Durée d'expiration — Réinitialisation mot de passe** | **15 minutes** (`PT15M`, `SCHOLARFIND_AUTH_PASSWORD_RESET_TTL`) |
| **Délai minimum de renvoi** | **60 secondes** (`PT60S`, `SCHOLARFIND_AUTH_RESEND_MINIMUM_INTERVAL`) |
| **Comportement `Retry-After`** | Lors d'un HTTP `429`, l'en-tête `Retry-After` (exposé dans `Access-Control-Expose-Headers`) indique les secondes restantes à attendre avant de réactiver le bouton côté UI. |
| **Politique `emailVerified=false`** | Connexion autorisée ; consultation des bourses, profil, favoris, recommandations, brouillon de partenariat et renvoi du lien autorisés ; soumission de candidature, soumission/upload de partenariat et activation du partage institutionnel bloqués (`403 Forbidden`) tant que `/auth/verify-email` n'a pas réussi (`révocation` du partage toujours autorisée). |
| **Révocation au changement de mot de passe** | `POST /auth/password/reset` incrémente `tokenVersion`, révoque toutes les `auth_sessions` et tous les `auth_refresh_tokens` du compte : tout `Bearer` JWT émis avant le reset est immédiatement rejeté en `401`. |

---

## 5. Procédure de démarrage local (Mailpit + PostgreSQL 17 + Backend)

### 1. Démarrer PostgreSQL 17 et Mailpit
```powershell
docker compose up -d
docker ps
```
- **SMTP local (backend `dev`)** : `127.0.0.1:1025` (sans TLS ni auth en local)
- **Interface Web & API Mailpit** : `http://127.0.0.1:8025` (API messages : `GET http://127.0.0.1:8025/api/v1/messages`)

### 2. Démarrer le backend en profil `dev`
```powershell
Get-Content .env | ForEach-Object {
  if ($_ -match '^\s*([^#=]+?)\s*=\s*(.*)\s*$') {
    [Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process')
  }
}
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```
- API disponible sur `http://localhost:8080/api/v1` (ou `--server.port=18080` si `8080` est déjà occupé ; ajouter `--spring-boot.run.arguments=--server.port=18080` le cas échéant et adapter l'URL frontend).
- Origines CORS autorisées par défaut en `dev` : `http://localhost:5173`, `http://localhost:3000`.

---

## 6. Scénarios de validation E2E frontend recommandés

1. **Inscription & vérification d'email** :
   - Créer un compte étudiant sur le frontend → vérifier que `/auth/me` retourne `emailVerified: false` et que la bannière « Email non vérifié » s'affiche.
   - Ouvrir Mailpit (`http://127.0.0.1:8025`), cliquer sur le bouton dans l'email reçu (`http://localhost:5173/auth/verify-email?token=...`).
   - La page React extrait `?token=...` et appelle `POST /api/v1/auth/verify-email` → `200` ; rafraîchir `/auth/me` → `emailVerified: true` et bannière masquée.
   - Recharger le même lien → `409 Conflict` géré proprement (« Adresse email déjà vérifiée »).
2. **Renvoi & gestion du cooldown `Retry-After`** :
   - Immédiatement après inscription (`< 60s`), cliquer sur « Renvoyer l'email » → `429 TOO_MANY_REQUESTS` avec lecture de `response.headers.get('Retry-After')` et décompte côté bouton.
   - Après 60 secondes (ou sur un email non existant), l'appel retourne `202` `GenericAcceptedResponse` avec affichage du message générique sans révéler l'existence du compte.
3. **Mot de passe oublié, réinitialisation & invalidation de session** :
   - Soumettre le formulaire « Mot de passe oublié » (`POST /api/v1/auth/password/forgot`) → réponse `202` sans corps → afficher un message neutre anti-énumération.
   - Ouvrir le lien Mailpit (`http://localhost:5173/auth/reset-password?token=...`), saisir un mot de passe `>= 8` caractères → `POST /api/v1/auth/password/reset` → `204` sans corps.
   - Vérifier dans Mailpit la réception du 3e email (« Confirmation : votre mot de passe SCHOLARFIND a été modifié ») sans jeton ni mot de passe.
   - Vérifier que tout ancien JWT conservé en mémoire reçoit `401` sur `GET /api/v1/auth/me`, que l'ancien mot de passe échoue en `401`, et que la connexion avec le nouveau mot de passe réussit (`200`).

---

## 7. Fonctionnalités `SF-010D` encore indisponibles

Ces routes du contrat restent intentionnellement bloquées côté serveur par `anyRequest().denyAll()` (`401`/`403`) jusqu'à l'implémentation de **SF-010D** :
- `POST /api/v1/auth/refresh` (rotation du cookie `sf_refresh` + détection de réutilisation + Double-Submit `X-XSRF-TOKEN`)
- `POST /api/v1/auth/logout` (révocation session et effacement des cookies)
- `POST /api/v1/auth/workspace/switch` (bascule d'espace active en session, complétée par `SF-015` pour `ORGANIZATION`)
