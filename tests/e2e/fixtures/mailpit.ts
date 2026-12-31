import { APIRequestContext } from '@playwright/test';

const MAILPIT_BASE_URL = process.env.E2E_MAILPIT_URL || 'http://127.0.0.1:8025';

interface MailpitMessageSummary {
  ID: string;
  Subject: string;
  To: Array<{ Address: string; Name?: string }>;
  Created: string;
}

interface MailpitMessagesResponse {
  messages: MailpitMessageSummary[];
}

interface MailpitMessageDetail {
  ID: string;
  Subject: string;
  Text?: string;
  HTML?: string;
}

/**
 * Attend un email destiné à `recipientEmail` dans Mailpit sans jamais journaliser de jeton.
 */
export async function waitForMailpitMessage(
  request: APIRequestContext,
  recipientEmail: string,
  options?: {
    subjectPattern?: RegExp;
    excludeIds?: Set<string>;
    timeoutMs?: number;
  }
): Promise<MailpitMessageDetail> {
  const timeoutMs = options?.timeoutMs ?? 20_000;
  const deadline = Date.now() + timeoutMs;
  const target = recipientEmail.trim().toLowerCase();

  while (Date.now() < deadline) {
    const res = await request.get(`${MAILPIT_BASE_URL}/api/v1/messages?limit=50`);
    if (res.ok()) {
      const body = (await res.json()) as MailpitMessagesResponse;
      const matches = (body.messages || []).filter((msg) => {
        if (options?.excludeIds?.has(msg.ID)) return false;
        const toMatch = (msg.To || []).some(
          (addr) => (addr.Address || '').trim().toLowerCase() === target
        );
        if (!toMatch) return false;
        if (options?.subjectPattern && !options.subjectPattern.test(msg.Subject || '')) {
          return false;
        }
        return true;
      });

      if (matches.length > 0) {
        const newest = matches[0];
        const detailRes = await request.get(
          `${MAILPIT_BASE_URL}/api/v1/message/${encodeURIComponent(newest.ID)}`
        );
        if (detailRes.ok()) {
          return (await detailRes.json()) as MailpitMessageDetail;
        }
      }
    }
    await new Promise((r) => setTimeout(r, 400));
  }

  throw new Error(
    `Aucun email reçu dans Mailpit pour ${recipientEmail} dans le délai imparti (${timeoutMs} ms).`
  );
}

/**
 * Extrait un lien de vérification email ou de réinitialisation de mot de passe depuis un email Mailpit.
 * Retourne une URL relative sûre (pathname + search) pour éviter toute divergence d'origine.
 */
export function extractActionLinkPath(
  message: MailpitMessageDetail,
  expectedPathFragment: 'verify-email' | 'verification-email' | 'reset-password' | 'reinitialiser-mot-de-passe'
): string {
  const rawBody = `${message.Text || ''}\n${message.HTML || ''}`
    .replace(/&amp;/g, '&')
    .replace(/=\r?\n/g, '');
  const regex = new RegExp(
    `https?://[^\\s"'<>]+/(?:auth/)?(?:${expectedPathFragment}|verify-email|verification-email|reset-password|reinitialiser-mot-de-passe)\\?[^\\s"'<>]*token=[^\\s"'<>]+`,
    'gi'
  );
  const candidates = rawBody.match(regex) || [];
  const match = candidates.find((u) => u.includes(expectedPathFragment)) || candidates[0];
  if (!match) {
    throw new Error(
      `Lien contenant "${expectedPathFragment}" introuvable dans le message Mailpit "${message.Subject}".`
    );
  }
  const parsed = new URL(match);
  return `${parsed.pathname}${parsed.search}`;
}
