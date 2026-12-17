import { ScholarFindApiError } from './httpClient';

export interface FormattedApiError {
  title: string;
  message: string;
  fieldErrors: Record<string, string>;
  retryAfterSeconds?: number;
  status: number;
  code?: string;
}

const VALIDATION_REASON_TRANSLATIONS: Array<[RegExp, string]> = [
  [/must not be blank|must not be null|required/i, 'Ce champ est obligatoire.'],
  [/well-formed email|valid email/i, 'Veuillez saisir une adresse email valide.'],
  [/size must be between 8|at least 8/i, 'Le mot de passe doit contenir au moins 8 caractères.'],
  [/terms/i, 'Vous devez accepter les conditions générales d’utilisation.'],
  [/privacy/i, 'Vous devez reconnaître la notice de confidentialité.'],
];

function translateValidationReason(reason: string): string {
  const clean = reason.trim();
  for (const [pattern, label] of VALIDATION_REASON_TRANSLATIONS) {
    if (pattern.test(clean)) {
      return label;
    }
  }
  // Éviter d'afficher des traces techniques internes
  if (/exception|java\.|org\.springframework|sql/i.test(clean)) {
    return 'Valeur invalide pour ce champ.';
  }
  return clean || 'Valeur invalide.';
}

function sanitizeSafeBackendMessage(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    /java\.|org\.springframework|hibernate|jdbc|sql|stacktrace|nullpointer|argon2/i.test(
      trimmed
    )
  ) {
    return null;
  }
  return trimmed;
}

/**
 * Traduit toute erreur API (`ScholarFindApiError`) en message français clair et sûr
 * conformément aux codes SF-010B (`400`, `401`, `403`, `409`, `415`, `429` + `Retry-After`, `500`, réseau).
 */
export function formatApiErrorForUser(error: unknown): FormattedApiError {
  if (!(error instanceof ScholarFindApiError)) {
    return {
      title: 'Erreur inattendue',
      message: 'Une erreur inattendue est survenue. Veuillez réessayer.',
      fieldErrors: {},
      status: 0,
    };
  }

  const fieldErrors: Record<string, string> = {};
  for (const item of error.validationErrors || []) {
    if (item.field) {
      fieldErrors[item.field] = translateValidationReason(item.reason || '');
    }
  }

  if (error.code === 'INVALID_JSON_RESPONSE') {
    return {
      title: 'Réponse serveur inattendue',
      message:
        'Le serveur SCHOLARFIND a renvoyé une réponse illisible. Veuillez réessayer dans quelques instants.',
      fieldErrors,
      status: error.status,
      code: error.code,
    };
  }

  if (error.code === 'FEATURE_NOT_AVAILABLE_YET') {
    return {
      title: 'Fonctionnalité non encore activée',
      message:
        sanitizeSafeBackendMessage(error.message) ||
        'Cette fonctionnalité sera activée dans un prochain lot backend.',
      fieldErrors,
      status: error.status,
      code: error.code,
    };
  }

  if (error.isTimeout) {
    return {
      title: 'Délai d’attente dépassé',
      message:
        'Le serveur SCHOLARFIND met trop de temps à répondre. Vérifiez votre connexion puis réessayez.',
      fieldErrors,
      status: error.status,
      code: error.code,
    };
  }

  if (error.isNetworkError || error.code === 'BACKEND_UNREACHABLE') {
    return {
      title: 'Serveur indisponible',
      message:
        'Impossible de joindre le serveur d’authentification SCHOLARFIND. Vérifiez que le backend Spring Boot est démarré et accessible.',
      fieldErrors,
      status: error.status,
      code: error.code,
    };
  }

  switch (error.status) {
    case 400: {
      const safeMsg = sanitizeSafeBackendMessage(error.message);
      const hasFieldErrors = Object.keys(fieldErrors).length > 0;
      let message =
        'Certaines informations saisies sont invalides. Veuillez vérifier le formulaire.';
      if (!hasFieldErrors && safeMsg) {
        if (/terms/i.test(safeMsg)) {
          message = 'Vous devez accepter les conditions générales d’utilisation.';
        } else if (/privacy/i.test(safeMsg)) {
          message = 'Vous devez reconnaître la notice de confidentialité.';
        } else if (/password/i.test(safeMsg)) {
          message = 'Le mot de passe doit contenir au moins 8 caractères non vides.';
        } else if (/email/i.test(safeMsg)) {
          message = 'Veuillez saisir une adresse email valide.';
        } else if (/first\s*name|last\s*name/i.test(safeMsg)) {
          message = 'Veuillez renseigner votre nom et votre prénom.';
        }
      }
      return {
        title: 'Données invalides',
        message,
        fieldErrors,
        status: 400,
        code: error.code,
      };
    }

    case 401: {
      if (error.code === 'INVALID_CREDENTIALS') {
        return {
          title: 'Échec de connexion',
          message:
            'Email ou mot de passe incorrect. Vérifiez vos identifiants et réessayez.',
          fieldErrors,
          status: 401,
          code: error.code,
        };
      }
      return {
        title: 'Session expirée',
        message:
          'Votre session n’est plus valide ou a expiré. Veuillez vous reconnecter.',
        fieldErrors,
        status: 401,
        code: error.code,
      };
    }

    case 403:
      return {
        title: 'Accès refusé',
        message:
          'Cette opération n’est pas autorisée depuis votre contexte actuel (vérifiez vos permissions ou utilisez http://localhost:3000 en développement).',
        fieldErrors,
        status: 403,
        code: error.code,
      };

    case 409:
      return {
        title: 'Compte déjà existant',
        message:
          'Un compte existe déjà avec cette adresse email. Connectez-vous pour accéder à votre espace.',
        fieldErrors: {
          ...fieldErrors,
          email: fieldErrors.email || 'Cette adresse email est déjà associée à un compte.',
        },
        status: 409,
        code: error.code,
      };

    case 415:
      return {
        title: 'Format de requête non accepté',
        message:
          'Le serveur exige un format JSON valide (application/json). Rechargez la page et réessayez.',
        fieldErrors,
        status: 415,
        code: error.code,
      };

    case 429: {
      const waitSec = error.retryAfterSeconds;
      const waitText =
        typeof waitSec === 'number' && waitSec > 0
          ? ` Veuillez patienter ${waitSec} seconde${waitSec > 1 ? 's' : ''} avant de réessayer.`
          : ' Veuillez patienter quelques instants avant de réessayer.';
      return {
        title: 'Trop de tentatives',
        message: `Vous avez effectué trop de tentatives successives.${waitText}`,
        fieldErrors,
        retryAfterSeconds: waitSec,
        status: 429,
        code: error.code,
      };
    }

    default:
      if (error.status >= 500) {
        return {
          title: 'Erreur serveur',
          message:
            'Le serveur SCHOLARFIND a rencontré une erreur interne temporaire. Veuillez réessayer dans quelques instants.',
          fieldErrors,
          status: error.status,
          code: error.code,
        };
      }
      return {
        title: 'Erreur de requête',
        message:
          sanitizeSafeBackendMessage(error.message) ||
          `Une erreur est survenue (HTTP ${error.status}).`,
        fieldErrors,
        status: error.status,
        code: error.code,
      };
  }
}
