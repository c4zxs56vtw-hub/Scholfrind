# Plan de développement SCHOLARFIND

> Direction artistique validée : **Direction A — « Academic Editorial »** (Bleu encre `#213C5A`, Ivoire `#F8F6F1`, Bleu clair `#E7EFF5`, Cuivre discret `#B97853`, Texte principal `#253343`, Blanc `#FFFFFF`, typographies `DM Serif Display` + `DM Sans` + chiffres tabulaires `tabular-nums`, inspiration structurelle sobre type *EmployeeCare*).

---

## Étape 1 — Initialisation & Configuration Technique
- [x] Vérifier et configurer le projet React + TypeScript + Vite.
- [x] Installer `react-router-dom` pour le routage multi-espaces (Public, Étudiant, Organisme, Curateur, Administrateur).
- [x] Configurer les polices Google Fonts (`DM Serif Display`, `DM Sans`, `JetBrains Mono`) dans `index.html`.
- [x] Configurer les jetons de couleurs, la typographie et les utilitaires du Design System dans `src/index.css`.

## Étape 2 — Design System « Academic Editorial » (`src/components/ui/`)
- [x] Définir les variables et classes de la palette *Academic Editorial* (`#213C5A`, `#F8F6F1`, `#E7EFF5`, `#B97853`, `#253343`, `#FFFFFF`).
- [x] Créer les composants de base réutilisables et accessibles (WCAG 2.2 AA) :
  - [x] Boutons (`Button`) : primaire Bleu Encre, secondaire contour fin, cuivre éditorial, danger, fantôme.
  - [x] Champs de formulaires (`Input`, `Select`, `Textarea`, `Checkbox`) avec libellés explicites, aides contextuelles et états d'erreur.
  - [x] Cartes et panneaux (`Panel`, `PageHeader`) : surfaces plates à bordures fines `1px solid #DFDCD4`, sans ombres artificielles.
  - [x] Indicateurs sémantiques (`CriterionStatusText`, `EligibilityVerdictIndicator`) avec texte explicite + icône (jamais de couleur seule).
  - [x] Modales de confirmation et panneaux de détail (`Modal`) accessibles au clavier.
  - [x] Bandeau triptyque académique (`AcademicTriptych`) distinguant systématiquement : *1. Diplôme obtenu* · *2. Niveau actuel* · *3. Formation recherchée*.

## Étape 3 — Modèles de Données, Moteur d'Éligibilité & Couche Services Spring Boot
- [x] Créer les interfaces TypeScript complètes (`src/types/index.ts`) alignées sur le futur schéma PostgreSQL / Spring Boot :
  - [x] Utilisateurs, Rôles (`STUDENT`, `ORGANIZATION`, `CURATOR`, `ADMIN`).
  - [x] Profils académiques étudiants (incluant la distinction stricte Diplôme obtenu / Niveau actuel / Formation recherchée, la visibilité privée par défaut et le consentement Loi camerounaise n° 2024/017).
  - [x] Programmes de bourses, critères obligatoires et préférentiels, métadonnées de curation et fiabilité des sources.
  - [x] Résultats d'évaluation d'éligibilité (`POTENTIALLY_COMPATIBLE`, `INCOMPATIBLE`, `TO_COMPLETE`, `TO_VERIFY`).
  - [x] Organismes financeurs, campagnes, invitations, candidatures, évaluateurs, abonnements B2B2C et journaux d'audit.
- [x] Implémenter le moteur d'éligibilité déterministe et explicable (`src/features/eligibility/eligibilityEngine.ts`) :
  - [x] Évaluation critère par critère (Nationalité, Pays de résidence, Diplôme obtenu, Niveau visé, Domaine, Moyenne normalisée, Âge, Compétences linguistiques).
  - [x] Gestion des cas : profil compatible, critère obligatoire non satisfait, information manquante (*À compléter*), équivalence académique incertaine (*À vérifier*), bourse expirée, annonce non vérifiée.
- [x] Écrire et exécuter les tests unitaires du moteur d'éligibilité (`src/features/eligibility/eligibilityEngine.test.ts`).
- [x] Créer les données de démonstration réalistes et identifiées comme telles (`src/data/mockData.ts`) : parcours camerounais et internationaux (Bac, BTS, DUT, HND, Licence, Master, Doctorat, Formation professionnelle).
- [x] Créer la couche de services (`src/context/AppContext.tsx`) avec persistance `localStorage` et contrat d'interface prêt pour l'API REST Spring Boot.

## Étape 4 — Layouts & Navigation Multi-Espaces (`src/components/layout/`)
- [x] Créer le layout Public (`PublicLayout.tsx`) respectant le contrat Top Bar (Logo éditorial, navigation sobre, accès Connexion/Inscription et sélecteur rapide de démonstration).
- [x] Créer le layout Workspace interne (`WorkspaceLayout.tsx`) inspiré d'*EmployeeCare* :
  - [x] Barre latérale adaptée dynamiquement à chacun des 4 rôles (Étudiant, Organisme, Curateur, Administrateur).
  - [x] En-tête contextuel avec fil d'Ariane, état de confidentialité/accréditation, notifications et bascule rapide entre comptes de démonstration.
  - [x] Navigation responsive sur ordinateur, tablette et smartphone.

## Étape 5 — Pages Publiques & Authentification Simulée
- [x] Page **Accueil** (`/`) : proposition de valeur double (Étudiants & Organismes), aperçu du moteur d'éligibilité explicable, statistiques sobres et accès aux parcours.
- [x] Page **Catalogue public des bourses** (`/bourses`) : recherche par mots-clés, filtres multicritères, tri et mention explicite de données de démonstration.
- [x] Page **Détail d'une bourse** (`/bourses/:id`) : présentation complète des conditions, de la source vérifiée par le curateur et lancement direct du test d'éligibilité.
- [x] Page **Fonctionnement de SCHOLARFIND** (`/fonctionnement`) : explication transparente de la méthodologie en 4 objectifs (Centraliser, Vérifier, Recommander, Mettre en relation) et de la conformité Loi 2024/017.
- [x] Page **Présentation des organismes** (`/organismes`) : annuaire des institutions partenaires vérifiées et présentation de l'espace financeur.
- [x] Page **Tarification B2B2C** (`/tarification`) : gratuité totale et équité pour les étudiants, offres Organisme Découverte (Gratuit), Organisme Pro (50 000 FCFA/mois), Organisme Premium (150 000 FCFA/mois) et Campagne ponctuelle (75 000 FCFA).
- [x] Pages **Connexion** (`/connexion`) et **Inscription** (`/inscription`) : formulaires fonctionnels avec validation et connexion en 1 clic aux 4 profils de démonstration.

## Étape 6 — Espace Étudiant (`src/features/students/`)
- [x] **Tableau de bord étudiant** (`/etudiant/tableau-de-bord`) : synthèse triptyque du profil, alertes sur les informations manquantes, bourses recommandées, invitations reçues, favoris et échéances.
- [x] **Mon profil académique** (`/etudiant/profil`) : formulaire progressif structuré en 4 étapes (1. Identité & Résidence, 2. Parcours académique distinguant Diplôme obtenu / Niveau actuel / Formation recherchée + Moyenne et échelle, 3. Langues & Certifications, 4. Préférences de destination & financement).
- [x] **Rechercher des bourses** (`/etudiant/recherche`) : catalogue filtrable avec mise en favoris et aperçu rapide de compatibilité.
- [x] **Vérification d'éligibilité** (`/etudiant/eligibilite`) : rapport d'audit académique détaillé critère par critère avec statuts explicables (*Potentiellement compatible*, *À compléter*, *À vérifier*, *Incompatible*) et action rapide pour compléter une donnée manquante.
- [x] **Bourses recommandées** (`/etudiant/recommandations`) : suggestions personnalisées accompagnées de l'explication précise de chaque recommandation.
- [x] **Mes favoris** (`/etudiant/favoris`) : suivi des offres sauvegardées, notes personnelles et rappels d'échéances.
- [x] **Mes invitations** (`/etudiant/invitations`) : consultation des invitations envoyées par les organismes financeurs, acceptation avec consentement explicite de partage du dossier ou refus motivé.
- [x] **Mes notifications** (`/etudiant/notifications`) : centre d'alertes (échéances, invitations, mises à jour de bourses) avec marquage lu/non lu.
- [x] **Paramètres et confidentialité** (`/etudiant/confidentialite`) : contrôle du profil privé par défaut, activation/retrait volontaire de la visibilité institutionnelle, protection des mineurs, export et réinitialisation des données (Loi camerounaise n° 2024/017).

## Étape 7 — Espace Organisme Financeur (`src/features/organizations/`)
- [x] **Tableau de bord organisme** (`/organisme/tableau-de-bord`) : programmes actifs, candidatures reçues, invitations envoyées, dossiers en cours d'examen et décisions.
- [x] **Profil institutionnel** (`/organisme/profil`) : informations officielles, coordonnées et statut de vérification requis avant l'accès à la base de candidats volontaires.
- [x] **Mes programmes** (`/organisme/programmes`) : liste des campagnes de bourses actives, brouillons ou clôturées avec modification de statut.
- [x] **Créer / Modifier une campagne** (`/organisme/creer-campagne`) : formulaire complet permettant de définir les critères obligatoires/préférentiels, niveaux éligibles, moyenne minimale, couverture financière et date limite.
- [x] **Rechercher des candidats** (`/organisme/recherche-candidats`) : moteur de recherche filtrant exclusivement les étudiants ayant activé leur visibilité institutionnelle, avec anonymisation des coordonnées privées jusqu'à acceptation.
- [x] **Invitations envoyées** (`/organisme/invitations`) : historique et statut des invitations transmises aux profils présélectionnés.
- [x] **Candidatures** (`/organisme/candidatures`) : gestion du pipeline complet (*Candidature reçue*, *En cours d'examen*, *Informations complémentaires demandées*, *Présélectionnée*, *Retenue*, *Non retenue*).
- [x] **Évaluation des dossiers & Évaluateurs** (`/organisme/evaluations`) : grille d'évaluation multicritères, notes du comité et gestion des collaborateurs évaluateurs et de leurs permissions.
- [x] **Décisions d'attribution** (`/organisme/decisions`) : enregistrement formel des attributions et liste d'attente.
- [x] **Statistiques** (`/organisme/statistiques`) : indicateurs sobres et utiles sur l'attractivité des campagnes, la répartition par niveau d'études et le taux de réponse aux invitations.
- [x] **Abonnement et facturation** (`/organisme/abonnement`) : gestion simulée de la formule active (Découverte, Pro, Premium, Campagne ponctuelle) et historique des souscriptions de démonstration.

## Étape 8 — Espace Curateur (`src/features/curation/`)
- [x] **Tableau de bord curateur** (`/curateur/tableau-de-bord`) : compteurs d'annonces en attente, vérifiées, rejetées, sources à contrôler et doublons détectés.
- [x] **Annonces à vérifier** (`/curateur/annonces`) : interface d'inspection permettant de contrôler la source, corriger les critères d'une bourse, approuver/publier, rejeter ou archiver une annonce périmée.
- [x] **Sources officielles** (`/curateur/sources`) : registre des sources (ambassades, ministères, universités, fondations), indice de fiabilité et dates de dernière vérification.
- [x] **Gestion des doublons** (`/curateur/doublons`) : comparaison côte-à-côte des annonces similaires détectées avec fusion ou rejet du doublon.
- [x] **Historique des validations** (`/curateur/historique`) : traçabilité complète des modifications et décisions de curation.

## Étape 9 — Espace Administrateur (`src/features/administration/`)
- [x] **Tableau de bord administrateur** (`/admin/tableau-de-bord`) : vue globale de supervision, activité des 4 espaces et alertes système.
- [x] **Utilisateurs** (`/admin/utilisateurs`) : recherche, filtrage par rôle, activation/suspension de compte et gestion des rôles.
- [x] **Organismes** (`/admin/organismes`) : examen des demandes d'accréditation, vérification institutionnelle, approbation, rejet ou suspension.
- [x] **Programmes** (`/admin/programmes`) : supervision globale du catalogue, traitement des signalements et contrôle des publications.
- [x] **Sources** (`/admin/sources`) : supervision globale des flux et autorités émettrices.
- [x] **Abonnements & Gestion commerciale** (`/admin/abonnements`) : suivi des formules B2B, souscriptions simulées et campagnes ponctuelles.
- [x] **Journaux d'audit** (`/admin/audit`) : registre horodaté des actions sensibles (changements de visibilité, validations d'organismes, décisions d'attribution).
- [x] **Paramètres plateforme** (`/admin/parametres`) : configuration des règles globales, conformité Loi 2024/017 et maintenance des données de démonstration.

## Étape 10 — Tests, Vérification Visuelle & Documentation Finale
- [x] Exécuter les tests unitaires du moteur d'éligibilité et vérifier la compilation TypeScript (`compile_applet` + `lint_applet`).
- [x] Vérifier le rendu réel et les parcours utilisateurs dans le navigateur (Desktop 1440x900 et Mobile 390x844).
- [x] Mettre à jour `etapes.md` avec toutes les tâches réellement terminées.
- [x] Rédiger le fichier `README.md` complet (présentation, architecture, comptes de démonstration, limites de la simulation et guide d'intégration Spring Boot / PostgreSQL).

---

## Étape 11 — FE-010 GATE A & FE-005 (Synchronisation contractuelle OpenAPI v1.2.0)

> **État d'intégration :** Le frontend **n'est pas encore connecté au backend Spring Boot** (mode `mock` actif et mode API réel verrouillé jusqu'à `FE-010B`).

### Résultat de FE-010 GATE A (Audit technique & contractuel)
- Audit complet réalisé en lecture seule sur la branche `develop` (`b47d534`) : **41 routes**, **35 interfaces**, **77 méthodes de services API**, **20/20 tests unitaires initiaux**, contrat local non canonique (86 chemins / 109 opérations / 112 schémas), **8 divergences historiques actives et 2 partielles**, `node_modules/` absent, authentification simulée (token en `localStorage`, fallback `.catch(() => null)`, absence de `GET /auth/me`, absence de guards et de CSRF).

### Provenance du contrat canonique & source unique de vérité
- **Dépôt source (lecture seule) :** `D:\scholarfind-backend` — commit confirmé `8727837f00fd927b662d199121023cfaa05c7976` (`feat(identity): implement transactional student registration and Argon2id password hashing`).
- **`contracts/openapi/scholarfind-api.yaml`** (`OpenAPI 3.0.3`, `version: 1.2.0`, 90 chemins, 113 opérations, 136 schémas, 727 `$ref`, 0 référence cassée) — SHA-256 : `64a3e43b14c1770857b98ad6c43241067db4d83e8cdadca08c644196a78d1623` (197 540 octets).
- **`docs/openapi-v1.2-migration-mapping.md`** — SHA-256 : `0c207a995e0c8a56510cd68773afedf70d1a450c0be3e25452bd08fe288a6724` (13 767 octets).
- **Synchronisation automatique :** `public/scholarfind-api.yaml` est généré et vérifié octet pour octet depuis `contracts/openapi/scholarfind-api.yaml` via `scripts/sync-openapi.mjs` (`npm run openapi:sync` / `npm run openapi:check`). Les anciens fichiers divergents `openapi.yaml` et `public/SCHOLARFIND_API_Contrat_1.2_compatible.yaml` ont été supprimés.

### Corrections effectuées dans FE-005
- [x] Installation reproductible des dépendances via `npm install` (alignement justifié de `esbuild` de `^0.25.0` à `^0.28.0` dans `package.json` pour satisfaire le `peerOptional` `^0.27.0 || ^0.28.0` de `vite@^8.3.0` sous npm sans `--force` ni `--legacy-peer-deps` ; `bun.lock` conservé, `package-lock.json` généré).
- [x] Synchronisation complète des DTOs et types (`src/api/openapi.types.ts`, `src/types/index.ts`), des adaptateurs (`src/api/adapters/openapiAdapters.ts`) et de la logique métier (`src/features/auth/authAndPartnerLogic.ts`) : `activeRole` → `activeWorkspace`, `acceptedTerms` → `termsAccepted`, `acceptedPrivacy` → `privacyNoticeAcknowledged`, ajout de `availableWorkspaces` et `emailVerifiedAt`, suppression des valeurs fictives injectées automatiquement à l'inscription et suppression des consentements forcés à `true`.
- [x] Préparation contractuelle de `GET /auth/me` (`authApiService.getCurrentUser`) sans activer l'intégration réelle.
- [x] Alignement des routes canoniques de partenariat (`/partnership-requests*`, `/admin/partnership-requests*`, opérations distinctes `/review`, `/request-more-info`, `/approve`, `/reject`, `/download`) et de la gestion multi-rôles (`PUT /admin/users/{userId}/roles`).
- [x] Préparation du client HTTP (`src/api/httpClient.ts`) pour `multipart/form-data` (`FormData`) et flux binaires (`Blob` + `Content-Disposition`).
- [x] Suppression du composant obsolète `AuthPage` (avec sélecteur `registerRole`) et des 6 casts `as any` dans `PublicPages.tsx` et `OrganizationPages.tsx`, et verrouillage du bouton de mode API réel dans `AdminSettingsPage` jusqu'à `FE-010B`.

### Commandes d'installation, de validation et de test
```bash
npm install
npm run openapi:check
npm run test
npm run lint
npx tsc --noEmit
npm run build
```

### Dépendances backend restantes & points reportés à FE-010B (et suivants)
- **Prérequis backend pour `FE-010B` :** rapport **GREEN** du lot `SF-010B`, confirmation du port local Spring Boot (ex. `28080`), configuration CORS/proxy même origine, nom exact du header CSRF (`XSRF-TOKEN`) et format effectif de `ApiError` / `AuthResponse`.
- **Reportés à `FE-010B` :** connexion réelle de `POST /api/v1/auth/register/student`, `POST /api/v1/auth/login` et `GET /api/v1/auth/me`, migration du stockage de `accessToken` de `localStorage` vers la mémoire JS, configuration `VITE_API_MODE` / `VITE_API_BASE_URL` + proxy Vite, protection CSRF (`XSRF-TOKEN`), guards de routes (`ProtectedRoute` / `RoleGuard`), redirection dynamique vers `activeWorkspace`, stratégie temporaire de rechargement (F5) avant `SF-010D`, et masquage des menus/comptes démo en mode API réel.
- **Reportés aux lots ultérieurs :** `FE-010C` (vérification email & reset mot de passe), `FE-010D` (refresh `sf_refresh`, déconnexion serveur, bascule `/auth/workspace/switch`), `FE-015` (partenariats & membres organismes) et `FE-020` (profil académique complet).


---

## Étape 7 : FE-010B — Intégration réelle de l'authentification (SF-010B `bbf02ef`)

- **Branche dédiée :** `feat/fe-010b-auth-integration` (créée depuis `develop` `ef4665a`).
- **Références backend vérifiées (`bbf02ef`) :** `contracts/openapi/scholarfind-api.yaml` (`v1.2.0`, parité SHA-256 LF 100 %) et `docs/frontend-auth-integration-sf-010b.md`.
- **Endpoints réellement connectés en mode `VITE_API_MODE=real` :**
  - `POST /api/v1/auth/register/student` (`201 Created`, rôle exclusif `STUDENT`, `termsAccepted=true`, `privacyNoticeAcknowledged=true`, profil privé par défaut).
  - `POST /api/v1/auth/login` (`200 OK`, connexion unifiée sans choix de rôle préalable).
  - `GET /api/v1/auth/me` (`200 OK`, hydratation autoritaire de `UserAccount` depuis PostgreSQL).
- **Sécurité & sessions :**
  - Access token JWT RS256 (900 s, tolérance `Duration.ZERO`) stocké **exclusivement en mémoire** dans `src/api/tokenStore.ts` (aucun JWT dans `localStorage` ni `sessionStorage`).
  - `credentials: 'include'` pour les cookies backend `sf_refresh` (`HttpOnly`, `SameSite=Lax`, `Path=/api/v1/auth`) et `XSRF-TOKEN`.
  - Proxy Vite same-origin `/api/v1` → `VITE_DEV_PROXY_TARGET` (`http://localhost:8080` par défaut, ou `http://localhost:28080` sur Windows). Utiliser `http://localhost:3000` (liste blanche CORS/Origin backend ; ne pas utiliser `http://127.0.0.1:3000`).
  - Gestion homogène des erreurs HTTP `400`, `401`, `403`, `409`, `415`, `429` (lecture `Retry-After`), `500` et réseau/timeout dans `src/api/errorMessages.ts` sans aucune bascule silencieuse vers les mocks.
  - Protection des routes privées via `src/components/auth/ProtectedRoute.tsx` (`grantedRoles`, `availableWorkspaces`, `activeWorkspace`).
- **Restrictions explicites maintenues (aucun appel réseau ni succès fictif en mode `real`) :**
  - `SF-010C` : vérification email, renvoi d'email, mot de passe oublié et réinitialisation bloqués (`FEATURE_NOT_AVAILABLE_YET`) ; aucune fausse affirmation « email envoyé ».
  - `SF-010D` : `POST /auth/refresh`, `POST /auth/logout` et `POST /auth/workspace/switch` bloqués. La déconnexion en FE-010B est une **déconnexion locale** (purge mémoire) clairement distinguée de la révocation serveur. **Perte de session attendue au rechargement complet (F5)** tant que `SF-010D` n'est pas déployé.


---

## Étape 8 : FE-010C — Vérification email & récupération du mot de passe (GATE A, B, C GREEN)

- **Branche dédiée :** `feat/fe-010c-email-verification-password-reset` (créée depuis `feat/fe-010b-auth-integration` `7efe005`).
- **Contrat OpenAPI :** `contracts/openapi/scholarfind-api.yaml` (`v1.2.0`, SHA-256 `64a3e43b14c1770857b98ad6c43241067db4d83e8cdadca08c644196a78d1623`) volontairement **inchangé** jusqu'à GATE D (rapport GREEN backend `SF-010C` / `v1.2.1`).
- **Logique métier pure & client HTTP :**
  - `src/features/auth/authRecoveryLogic.ts` : extraction/nettoyage immédiat du `?token=` dans l'URL, masquage partiel des emails, validation email & mot de passe, compte à rebours configurable `60 s` + surcharge `Retry-After`, verrou anti-double soumission, confirmation explicite obligatoire (zéro auto-consommation dans `useEffect`), classification générique des erreurs de jeton, nettoyage de session mémoire post-reset et assainissement de journaux.
  - `src/api/httpClient.ts` : prise en charge explicite de `200`/`201`/`202` JSON, `202` sans corps (`undefined`), `204` sans corps (`undefined`), et rejet explicite (`INVALID_JSON_RESPONSE`) des contenus JSON corrompus sur `2xx`.
  - `src/api/services/scholarfindServices.ts` : politiques publiques `skipAuthHeader: true` et `skipUnauthorizedHandler: true` sur les 4 opérations `SF-010C` (`POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/password/forgot`, `POST /auth/password/reset`), maintenues strictement verrouillées en mode `real` via `BACKEND_CAPABILITIES` jusqu'à GATE D.
- **Interfaces préparées :**
  - Écran post-inscription (`EmailVerificationPendingPanel`), page publique `/verification-email` (`EmailVerificationPage`, 8 états + confirmation explicite), bannière discrète non bloquante sur `/etudiant/tableau-de-bord` (`UnverifiedEmailBanner`), encart statut email dans `/etudiant/profil`, `/mot-de-passe-oublie` (message générique anti-énumération + délai 60 s) et `/reinitialiser-mot-de-passe` (2 toggles indépendants, jauge de robustesse, purge mémoire `tokenStore`, mention révocation des sessions, retour `/connexion`).
- **Validations GATE C :** `npm run lint` (0 erreur), `npm run test` (**55/55 PASS**), `npm run openapi:check` (OK `v1.2.0`), `npm run build` (PASS), validation navigateur complète mode `mock` (`5/5` parcours + `32/32` contrôles responsivité sur `320`, `360`, `375`, `390`, `430`, `768`, `1024`, `1440 px`) et mode `real` (`3/3` verrouillages `SF-010C`, `0` requête `/api/v1`, `0` erreur console).
- **En attente de GATE D :** rapport GREEN backend `SF-010C`, confirmation des URL Mailpit et codes `ApiError`, synchronisation OpenAPI `v1.2.1`, activation de `BACKEND_CAPABILITIES.emailVerification` & `passwordReset`, et E2E complets avec Mailpit.


---

## Étape 9 : FE-010C — GATE D : Intégration réelle SF-010C, OpenAPI `v1.2.1`, Mailpit & E2E PostgreSQL 17

- **Branche :** `feat/fe-010c-email-verification-password-reset`
- **Référence backend synchronisée (`4759e905fe8782fd362adeb9712ce328a2446a78`, lecture seule) :**
  - `contracts/openapi/scholarfind-api.yaml` (`v1.2.1`, SHA-256 CRLF `cbc31171a65cdf1811aac91206991921c7f1e6806baf2faee8922c961966ab96`, SHA-256 LF `e94b8914279d772fb614927b7a226fa0f1f534651471af07e46defc673655327`) et copie synchronisée `public/scholarfind-api.yaml`.
  - `docs/openapi-v1.2-migration-mapping.md` & `docs/frontend-auth-integration-sf-010c.md`.
  - `AuditActionType` enrichi avec `PASSWORD_RESET` (16 valeurs) dans `src/api/openapi.types.ts`, `src/types/index.ts` et `src/features/administration/AdminPages.tsx`.
- **Intégration réelle activée (`BACKEND_CAPABILITIES`) :**
  - `emailVerification: true` & `passwordReset: true` dans `src/api/apiConfig.ts` ; les opérations `SF-010D` (`tokenRefresh`, `serverLogout`, `workspaceSwitch`) restent strictement verrouillées à `false`.
  - Routes canoniques d'e-mails ajoutées dans `src/App.tsx` (`/auth/verify-email` et `/auth/reset-password`, en plus de `/verification-email` et `/reinitialiser-mot-de-passe`).
  - Synchronisation directe du compte à rebours avec `Retry-After` en cas de réponse `429` dans `src/features/auth/EmailVerificationViews.tsx` et `src/features/auth/AuthPages.tsx`.
- **Validation E2E réelle (Vite `VITE_API_MODE=real` port `3000` + Spring Boot `4759e90` port `18080` + PostgreSQL 17 port `5433` + Mailpit port `8025`) :**
  - **Parcours 1 (Inscription & vérification email) :** `POST /api/v1/auth/register/student` (`201`, `emailVerified=false`) → bannière `UnverifiedEmailBanner` visible → e-mail Mailpit → ouverture `/auth/verify-email?token=...` avec nettoyage immédiat de l'URL et sans auto-consommation → confirmation explicite `POST /api/v1/auth/verify-email` (`200`, `verified=true`) sans connexion automatique → connexion `200` + `GET /api/v1/auth/me` (`emailVerified=true`) → disparition bannière, statut `Vérifiée`, persistance après reconnexion, réutilisation du même lien rejetée en `409 Conflict`.
  - **Parcours 2 (Renvoi, délai `60 s`, `Retry-After`, révocation ancien lien) :** `POST /api/v1/auth/resend-verification` < 60 s → `429` avec `Retry-After: 56` et synchronisation du bouton → renvoi après délai → `202` (`GenericAcceptedResponse`) → ancien lien #1 rejeté en `400`, nouveau lien #2 confirmé en `200`.
  - **Parcours 3 (Mot de passe oublié) :** `POST /api/v1/auth/password/forgot` → `202` sans corps + message anti-énumération strictement identique pour adresse inconnue (`0` e-mail Mailpit) et adresse connue (`1` e-mail de réinitialisation Mailpit).
  - **Parcours 4 (Réinitialisation & sécurité) :** nettoyage immédiat `/auth/reset-password`, toggles afficher/masquer indépendants, jauge de robustesse → `POST /api/v1/auth/password/reset` (`204` sans corps) → e-mail de notification sécurité sans mot de passe ni jeton → ancien mot de passe rejeté (`401`), nouveau mot de passe accepté (`200`), réutilisation du lien rejetée (`400`) ; persistance PostgreSQL confirmée (`email_verified=true`, `token_version=1`, hash Argon2id, `auth_sessions.revocation_reason='PASSWORD_RESET'`, `email_verification_tokens` / `password_reset_tokens` marqués utilisés/révoqués, `audit_logs` `EMAIL_VERIFIED` & `PASSWORD_RESET`) ; zéro fuite de secret/JWT/hash dans les journaux serveur.
  - **Responsivité (`real` mode) :** `32/32` contrôles conformes (zéro débordement horizontal) sur `320`, `360`, `375`, `390`, `430`, `768`, `1024` et `1440 px`, avec recherche mobile animée et navigation inférieure préservées.
- **Validations automatisées GATE D :** `npm run test` (**55/55 PASS**), `npm run lint` (0 erreur), `npm run openapi:check` (OK `1.2.1`, SHA-256 `cbc31171a65cdf1811aac91206991921c7f1e6806baf2faee8922c961966ab96`), `npm run build` (PASS).
- **En attente de validation finale utilisateur avant commit/push ; `SF-010D` (`refresh`, `logout`, `workspace/switch`) reste reporté.**


---

## Étape 10 : LOT 1 — Synchronisation OpenAPI `v1.2.15`, `FE-010D` & `FE-016` (sans commit/push)

- **Branche dédiée :** `feat/fe-010d-session-management` (dérivée de `ec76a7a`, aucune modification de `D:\scholarfind-backend` ni du contrat canonique).
- **Contrat canonique synchronisé (`12e821b`, lecture seule) :**
  - `contracts/openapi/scholarfind-api.yaml` (`OpenAPI 3.0.3`, version **`1.2.15`**, `110` chemins, `135` opérations, `175` schémas, `905` références `$ref`, `0` cassée).
  - Empreintes SHA-256 : CRLF `712f6e20c2ac5117ec54fd271eaabe46941d9d32a5a0d6b9264b88938a633a55` / LF `219d22da1448008ef17ce7ee89b0532059874e4a8ef2dc1e645569acc90a286c`.
  - Copie miroir `public/scholarfind-api.yaml` et **15/15 guides** `docs/frontend-*.md` synchronisés.
  - Génération TypeScript reproductible sans dépendance externe : `scripts/generate-openapi-types.mjs` → `src/api/openapi.generated.ts` (`175` types schémas + `135` métadonnées opérations), vérifiée par `npm run openapi:check`.
- **Matrice des `135` opérations (`getContractOperationsRegistry()` dans `src/api/apiConfig.ts`) :**
  - `135` opérations déclarées dans `scholarfind-api.yaml` et couvertes à **`135/135`** dans `src/api/services/scholarfindServices.ts` (parité vérifiée automatiquement par couple `(method, path)`).
  - `77` opérations réellement implémentées et autorisées côté backend (`12e821b`).
  - `12` opérations connectées à l’interface React dans le **LOT 1** (`POST /auth/register`, `POST /auth/register/student`, `POST /auth/login`, `GET /auth/me`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/password/forgot`, `POST /auth/password/reset`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/workspace/switch`, `POST /students/me/profile/activate`).
  - `58` opérations temporairement verrouillées côté backend (`denyAll` / `notEnabled`, `FEATURE_NOT_AVAILABLE_YET` avec `0` appel `fetch`).
  - `65` opérations backend implémentées (Lots 2–4) gardées à `UI_CONNECTED_CAPABILITIES = false` pour interdire tout faux succès ou appel prématuré.
- **FE-010D — Gestion réelle des sessions (`src/api/sessionManager.ts` + `src/api/httpClient.ts` + `src/context/AppContext.tsx`) :**
  - Access token JWT exclusivement en mémoire (`src/api/tokenStore.ts`), cookie `sf_refresh` (`HttpOnly`), relecture dynamique `XSRF-TOKEN` → `X-XSRF-TOKEN` sur les mutations, `credentials: 'include'`, `Retry-After` sans déconnexion abusive sur `429`.
  - Restauration F5 (`bootstrapSession` conditionnée à la présence de `XSRF-TOKEN`) + état `RESTORING` dans `ProtectedRoute.tsx`.
  - Intercepteur HTTP `401` single-flight intra-onglet (max 1 retry, exclusion `/auth/*`, aucun replay aveugle de POST/PATCH non idempotent).
  - Coordination multi-onglets via Web Locks (`navigator.locks`) + `BroadcastChannel('scholarfind-auth')` + repli par bail temporaire sans secret (`runWithFallbackStorageLeaseLock`).
  - Déconnexion réelle serveur (`POST /auth/logout`, `204`) synchronisée entre onglets et bascule d’espace serveur (`POST /auth/workspace/switch`).
- **FE-016 — Cinquième espace `USER` & découplage identité / profil étudiant :**
  - Support complet des **5 rôles** (`USER`, `STUDENT`, `ORGANIZATION`, `CURATOR`, `ADMIN`) et **32 valeurs** `AuditActionType`.
  - Nouvel espace compte générique `/account` (alias `/compte`) : `src/features/auth/UserAccountWorkspacePage.tsx` (informations personnelles, vérification/renvoi email, activation volontaire du profil étudiant opt-in sans bascule automatique puis CTA « Accéder à mon espace étudiant », accès aux espaces autorisés/multi-organismes, espaces `SF-080`/`SF-015B` explicitement verrouillés, déconnexion réelle).
  - Double parcours sur `/inscription` (`JE SUIS ÉTUDIANT` → `POST /api/v1/auth/register/student` ; `JE REPRÉSENTE UN ORGANISME` → `POST /api/v1/auth/register` attribuant exclusivement `USER` sans champ académique).
  - Sélecteur unifié 5 espaces + multi-organismes dans `WorkspaceLayout.tsx` (ne masque jamais `USER`), `X-Organization-Id` strictement limité à `/organizations/*`, et alias de routes auth (`/login`, `/auth/login`, `/register`, `/auth/register`, `/auth/register/student`).
  - Comptes démo enrichis (`usr-user-1`, `usr-user-org-1`) avec fusion dans `getInitialState()` pour les caches locaux existants.
- **Isolation stricte `MOCK` / `REAL` :**
  - En mode `real` : collections mock remplacées par des tableaux vides / profils neutres, zéro invention de dates/critères/pays dans `openapiAdapters.ts`, `guardRealModeUnconnectedMutation` sur toutes les mutations non-LOT 1, verrouillage explicite de l’extraction Gemini dans `AdminPages.tsx`, gardes anti-crash sur `ScholarshipDetailPage` et `StudentEligibilityPage`.
- **Validations automatisées exécutées (100 % GREEN) :**
  - `npm run openapi:check` : **OK** (`v1.2.15`, `110` chemins, `135` opérations, `175` schémas, `905` références, `0` cassée, SHA-256 `712f6e20c2ac5117ec54fd271eaabe46941d9d32a5a0d6b9264b88938a633a55`, `openapi.generated.ts` synchronisé).
  - `npm run lint` (`tsc --noEmit`) : **0 erreur**.
  - `npm run test` : **74/74 PASS** (`0` échec, `0` ignoré — inclut `55` tests existants + `13+` tests `FE-010D` + tests `FE-016` et conformité `v1.2.15`).
  - `npm run build` (`vite build`) : **PASS** (`built in 1.25s`, `dist/assets/index-B_wu_9M6.js` `910.74 kB`).
- **Validation navigateur & E2E GATE D (Playwright headless Chromium `1.63.0`, 100 % GREEN) :**
  - **Infrastructure durable installée :** `playwright.config.ts`, `tests/e2e/fixtures/{testHelpers,mailpit}.ts`, `tests/e2e/{auth,account,workspace,session,responsive}.spec.ts`, scripts npm `test:e2e`, `test:e2e:mock`, `test:e2e:responsive`, `test:e2e:real`, exclusions sensibles dans `.gitignore` (`playwright-report/`, `test-results/`, `tests/e2e/.auth/`, `*.storageState.json`).
  - **`npm run test:e2e:mock` : `7/7 PASS` (`25,2 s`)** — accueil, recherche animée, 5 tableaux de bord, double parcours `/inscription`, `/account` (`/compte`), activation volontaire sans bascule auto, sélecteur 5 espaces, sélecteur multi-organismes, navigation inférieure mobile.
  - **`npm run test:e2e:responsive` : `7/7 PASS` (`28,6 s`, `49/49` contrôles)** — `scrollWidth <= innerWidth` vérifié sur `320`, `360`, `390`, `430`, `768`, `1024` et `1440 px` (zéro débordement horizontal, aucun `overflow-x: hidden` global), barre mobile `< 768 px`, sidebar desktop `>= 768 px`, focus clavier.
  - **`npm run test:e2e:real` : `5/5 PASS` (`2,8 min`)** contre backend isolé **`12e821b`** (OpenAPI `v1.2.15`, port `18082`), PostgreSQL 17 (`5433`) et Mailpit (`1025`/`8025`) :
    - `account.spec.ts` (`24,6 s`) : inscription `USER`, vérification email Mailpit, activation volontaire (`newlyActivated: true`, aucune bascule auto), double activation idempotente (`newlyActivated: false`, même `studentProfileId`), bascule explicite `USER` → `STUDENT` → `USER`.
    - `auth.spec.ts` #1 (`1,1 min`) : inscription `STUDENT` (`201`), `GET /auth/me` (`200`), renvoi vérification (`429 Retry-After` / `202`), vérification email Mailpit (`200` + nettoyage immédiat URL + confirmation explicite), mot de passe oublié (`202` anti-énumération), réinitialisation (`204`), rejet ancien mot de passe (`401`), connexion nouveau (`200`).
    - `auth.spec.ts` #2 (`22,9 s`) : inscription `USER` représentant (`201`), rôle exclusif `USER`, `studentProfileId=null`, redirection `/account`, email Mailpit reçu.
    - `session.spec.ts` (`27,5 s`) : restauration F5 (`POST /auth/refresh` `200`), header `X-XSRF-TOKEN`, rotation `XSRF-TOKEN`, refresh simultané 2 onglets sans `REUSE_DETECTED`, déconnexion serveur (`204`) synchronisée entre onglets, absence totale de JWT/`sf_refresh` dans `localStorage`/`sessionStorage`/`document.cookie`.
    - `workspace.spec.ts` (`25,0 s`) : accès interdit (`403`) aux espaces non autorisés (`/admin`, `/organisme`, `/curateur`), mutation LOT 2 bloquée sans faux succès.
  - **Anomalie réelle détectée & corrigée pendant GATE D (dette technique backend documentée) :** sous Windows, `java.net.InetAddress.getLocalHost().getCanonicalHostName()` dans Jakarta Mail prend `9 199 ms` par connexion SMTP, portant `POST /auth/register` à `~20,9 s` (tandis que `POST /auth/login` = `200 ms`, `GET /auth/me` = `512 ms`). Le délai générique `timeoutMs: 15_000` interrompait prématurément les 5 routes déclenchant un email SMTP synchrone. Correction ciblée côté frontend : `timeoutMs: 45_000` ajouté **strictement** sur `/auth/register`, `/auth/register/student`, `/auth/resend-verification`, `/auth/password/forgot` et `/auth/password/reset` dans `src/api/services/scholarfindServices.ts` (délai `15 s` préservé ailleurs). **Dette technique backend à traiter ultérieurement :** externaliser l'envoi SMTP en asynchrone (outbox/queue) ou configurer explicitement `mail.smtp.localhost` / désactiver la résolution DNS inverse afin de ramener ces routes sous `1–2 s`. Sélecteur strict Playwright corrigé dans `tests/e2e/auth.spec.ts` (`getByRole('heading', ...)`).
  - **Artefacts Playwright (séparés par campagne, non versionnés) :** rapport HTML `playwright-report/index.html`, résultats par projet dans `test-results/{mock,responsive,real}/` et captures sans secrets isolées dans `playwright-evidence/{mock,responsive,real}/`.
  - **Nettoyage effectué :** serveurs temporaires arrêtés, répertoire temporaire `sf-016-runner` et archive supprimés, conteneurs/volumes Docker intacts, `D:\scholarfind-backend` non modifié.
- **Aucun commit, push ou merge effectué.**
