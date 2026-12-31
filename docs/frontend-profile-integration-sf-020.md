# Guide d'intégration Frontend — SF-020 (Profil étudiant, normalisation & confidentialité)

Ce document décrit les **10 endpoints étudiant** livrés dans `SF-020` sur la branche `feat/sf-020-student-profile-privacy`.

- **Contrat OpenAPI :** [scholarfind-api.yaml](file:///d:/scholarfind-backend/contracts/openapi/scholarfind-api.yaml)
- **Version :** `1.2.3`
- **Empreinte SHA-256 :** `5338773ede1487cfa009db7fe04d170798aa4b44a06ceefd166a4fa3c2bc2316`
- **URL locale (dev) :** `http://localhost:8080/api/v1` (ou `18080` si `8080` est occupé localement)
- **Authentification :** `Authorization: Bearer <accessToken>` **obligatoire** (aucun fallback cookie). L'espace actif en session **doit** être `STUDENT` (`activeWorkspace === "STUDENT"`), sinon `403 ACCESS_DENIED`.

---

## 1. Endpoints disponibles (`10/10`)

| Méthode | Endpoint | Codes HTTP | `emailVerified=false` | Rôle |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/students/me/profile` | `200`, `401`, `403` | Autorisé | Profil complet + `academicRecords` + `profileCompletion` |
| `PUT` | `/students/me/profile` | `200`, `400`, `401`, `403` | Autorisé | Remplace le profil, recalcule `normalizedGradeOut20` & `isMinor`, synchronise `users` (`UserAccount.fullName`) |
| `PATCH` | `/students/me/privacy` | `200`, `400`, `401`, `403` | Activation `403` / Révocation `200` | Opt-in / révocation visibilité institutionnelle (Loi n° 2024/017) |
| `GET` | `/students/me/profile/completion` | `200`, `401`, `403` | Autorisé | Pourcentage, `missingFields`, `readyForEligibility`, `instructions` |
| `GET` | `/students/me/preferences` | `200`, `401`, `403` | Autorisé | Préférences de bourses & alertes (même source de vérité) |
| `PUT` | `/students/me/preferences` | `200`, `400`, `401`, `403` | Autorisé | Met à jour destinations, financements, domaines et alertes |
| `GET` | `/students/me/academic-records` | `200`, `401`, `403` | Autorisé | Liste les diplômes/parcours de l'étudiant |
| `POST` | `/students/me/academic-records` | `201`, `400`, `401`, `403` | Autorisé | Crée un parcours académique (`officialEquivalenceVerified=false`) |
| `PATCH` | `/students/me/academic-records/{recordId}` | `200`, `400`, `401`, `403`, `404` | Autorisé | Modifie un parcours appartenant à l'étudiant (`404` anti-IDOR) |
| `DELETE` | `/students/me/academic-records/{recordId}` | `204`, `401`, `403`, `404` | Autorisé | Supprime un parcours appartenant à l'étudiant (`404` anti-IDOR) |

> **Routes `/students/me/*` encore indisponibles (bloquées en `403 ACCESS_DENIED`) :** `/favorites*`, `/recommendations` (`SF-070`), `/invitations*`, `/applications*` (`SF-090`), `/dashboard`. `StudentProfile.savedScholarshipIds` retourne toujours `[]`.

---

## 2. Profil initial juste après inscription (champs `null`)

Aucune valeur factice n'est insérée lors de `POST /auth/register/student`. Le frontend doit tolérer `null` sur :
- `birthYear`, `isMinor`, `guardianConsentVerified`
- `nationality`, `residenceCountry`, `city`
- `highestDiplomaObtained`, `highestDiplomaName`, `currentStudyLevel`, `targetStudyLevel`, `studyDomain`
- `currentInstitution`, `academicYear`, `averageGrade`, `gradingScale`, `normalizedGradeOut20`
- `visibilityConsentDate`, `visibilityConsentAt`, `visibilityRevokedAt`

À la création du compte :
- `institutionalVisibilityEnabled`: `false`
- `allowAcademicScoreSharing`: `false`
- `profileCompletion.percentage`: `0` (sauf champs optionnels fournis à l'inscription)
- `profileCompletion.readyForEligibility`: `false`

---

## 3. Valeurs exactes des enums OpenAPI (chaînes JSON)

Utiliser les valeurs `enum` OpenAPI (en français avec accents lorsque applicable), **pas** les `x-enum-varnames` Java :

- **`AcademicLevel` :** `"Baccalauréat"`, `"BTS"`, `"DUT"`, `"HND"`, `"Licence"`, `"Master"`, `"Doctorat"`, `"Formation professionnelle"`, `"Formation complémentaire"`
- **`StudyDomain` :** `"Informatique & Systèmes"`, `"Génie Civil & Infrastructures"`, `"Santé & Sciences Biomédicales"`, `"Agronomie & Environnement"`, `"Économie, Gestion & Finance"`, `"Droit & Sciences Politiques"`, `"Énergies Renouvelables & Mines"`, `"Sciences de l’Éducation"`, `"Tous domaines"`
- **`FundingType` :** `"Bourse complète (Frais + Vie + Transport)"`, `"Exonération des frais de scolarité"`, `"Allocation mensuelle de subsistance"`, `"Cofinancement / Bourse partielle"`, `"Bourse de recherche & mobilité"`
- **`GradingScale` :** `"SUR_20"`, `"GPA_4"`, `"POURCENTAGE_100"`
- **`SupportedLanguage` :** `"Français"`, `"Anglais"`, `"Allemand"`, `"Espagnol"`, `"Mandarin"`
- **`LanguageLevel` :** `"A1"`, `"A2"`, `"B1"`, `"B2"`, `"C1"`, `"C2"`, `"Natif"`

---

## 4. Payloads JSON exacts & exemples

### `PUT /api/v1/students/me/profile`
Champs requis : `firstName`, `lastName`, `nationality`, `residenceCountry` (non vides, max `100`). `birthYear` : `1920` à `annéeCourante - 10`. L'`email` est en lecture seule et ignoré/absent de la requête.

```json
{
  "firstName": "Amina",
  "lastName": "Ndi",
  "nationality": "Cameroun",
  "residenceCountry": "Cameroun",
  "city": "Yaoundé",
  "birthYear": 2002,
  "highestDiplomaObtained": "Baccalauréat",
  "highestDiplomaName": "Baccalauréat C",
  "currentStudyLevel": "Licence",
  "targetStudyLevel": "Master",
  "studyDomain": "Informatique & Systèmes",
  "currentInstitution": "Université de Yaoundé I",
  "academicYear": "2026-2027",
  "averageGrade": 3.5,
  "gradingScale": "GPA_4",
  "languages": [
    { "language": "Français", "level": "C2", "certification": null },
    { "language": "Anglais", "level": "B2", "certification": "IELTS 6.5" }
  ],
  "preferredDestinationCountries": ["France", "Canada"],
  "preferredFundingTypes": ["Bourse complète (Frais + Vie + Transport)"]
}
```

### `PATCH /api/v1/students/me/privacy`
```json
{
  "institutionalVisibilityEnabled": true,
  "allowAcademicScoreSharing": true
}
```

### `PUT /api/v1/students/me/preferences`
```json
{
  "preferredDestinationCountries": ["Allemagne", "Belgique"],
  "preferredFundingTypes": ["Allocation mensuelle de subsistance"],
  "preferredStudyDomains": ["Informatique & Systèmes"],
  "alertNewScholarships": true,
  "alertDeadlines": false
}
```

### `POST /api/v1/students/me/academic-records` (`201 Created`)
```json
{
  "diplomaLevel": "Licence",
  "diplomaName": "Licence Informatique",
  "institutionName": "Université de Douala",
  "institutionCountry": "Cameroun",
  "obtained": true,
  "completionYear": 2025,
  "gradingScale": "GPA_4",
  "grade": 3.6,
  "notes": "Mention bien"
}
```

---

## 5. Règles métier clés à refléter dans l'UI

### Normalisation indicative des notes (`/20`)
- `SUR_20` : bornes `[0, 20]` → note arrondie à 2 décimales (`HALF_UP`).
- `GPA_4` : bornes `[0, 4]` → `(grade / 4) × 20`.
- `POURCENTAGE_100` : bornes `[0, 100]` → `(grade / 100) × 20`.
- `averageGrade != null` sans `gradingScale` ou hors bornes → `400 VALIDATION_ERROR`.
- Toujours afficher la mention : valeur **indicative** (`officialEquivalenceVerified: false`), jamais une équivalence officielle.

### Calcul de complétude (`ProfileCompletion`)
10 attributs valant chacun `10 %` :
- **6 critiques (`readyForEligibility: true` uniquement si les 6 sont renseignés) :** `nationality`, `residenceCountry`, `highestDiplomaObtained`, `currentStudyLevel`, `targetStudyLevel`, `studyDomain`.
- **4 complémentaires :** `birthYear`, `averageGrade` (+ `gradingScale`), `languages` (`>= 1`), `preferredDestinationCountries` (`>= 1`).
- `instructions` retourne directement des libellés français affichables à l'utilisateur.

### Confidentialité & protection des mineurs (Loi n° 2024/017)
- `isMinor` est calculé **côté serveur** (`annéeCourante - birthYear < 18`). `guardianConsentVerified` n'est jamais modifiable par l'étudiant.
- `institutionalVisibilityEnabled: true` exige :
  - `emailVerified === true` (sinon `403 ACCESS_DENIED`) ;
  - si `isMinor === true`, `guardianConsentVerified === true` (sinon `403 ACCESS_DENIED`).
- `institutionalVisibilityEnabled: false` est **toujours** autorisé (même `emailVerified=false` ou mineur) et force `allowAcademicScoreSharing: false` (envoyer `allowAcademicScoreSharing: true` avec `institutionalVisibilityEnabled: false` retourne `400 VALIDATION_ERROR`).
- Si l'étudiant modifie `birthYear` via `PUT /students/me/profile` et devient mineur sans consentement parental vérifié, le serveur **révoque automatiquement** la visibilité active et journalise `PRIVACY_CONSENT` sans PII.
- Après `PUT /students/me/profile`, rafraîchir le store auth (`GET /auth/me` ou mise à jour locale) car `UserAccount.fullName` est synchronisé immédiatement côté serveur.

---

## 6. Codes `ApiError` retournés

| HTTP | `code` | Cas typiques |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Champ requis vide/blanc, dépassement `maxLength`, `birthYear` hors bornes, note hors bornes ou sans échelle, `visibility=false` avec `scoreSharing=true` |
| `400` | `MALFORMED_REQUEST` | JSON invalide ou valeur d'enum inconnue |
| `401` | `AUTHENTICATION_REQUIRED` | En-tête `Authorization: Bearer` absent, expiré ou session révoquée |
| `403` | `ACCESS_DENIED` | `activeWorkspace !== 'STUDENT'`, activation `/privacy` avec `emailVerified=false` ou mineur sans consentement parental, route `/students/me/*` future |
| `404` | `RESOURCE_NOT_FOUND` | `recordId` inexistant, UUID invalide ou appartenant à un autre étudiant |

---

## 7. Démarrage local & checklist E2E frontend

```powershell
# 1. PostgreSQL 17 (5433) + Mailpit (1025 / 8025)
docker compose up -d

# 2. Démarrer le backend en profil dev (charger .env dans la session au préalable)
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```

Scénarios E2E recommandés côté React :
1. Après inscription, afficher le profil vide (`null` tolérés, `0 %`, bandeau « Profil incomplet »).
2. Désactiver le bouton d'opt-in partage si `!user.emailVerified` ou `profile.isMinor && !profile.guardianConsentVerified`, mais **toujours** laisser le bouton de révocation accessible.
3. Enregistrer `PUT /students/me/profile` avec `GPA_4: 3.5` → vérifier affichage `normalizedGradeOut20: 17.5`, `100 %`, `readyForEligibility: true`, et mise à jour de `fullName` dans le header.
4. Créer / modifier / supprimer un diplôme sur `/students/me/academic-records` et vérifier sa présence dans `StudentProfile.academicRecords`.
5. Modifier `/students/me/preferences` et vérifier que les destinations/financements sont synchronisés avec `GET /students/me/profile`.
