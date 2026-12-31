import type { KVNamespace, SendEmail } from '@cloudflare/workers-types';
import type { BaseRequest } from '../../shared/http';

export type ContactTopic = 'speaking' | 'general';

export interface ContactRequest extends BaseRequest {
  topic?: ContactTopic;
  /** Honeypot: people never see this field, so any value marks an automated submission. */
  website?: string;
}

// This Worker holds only what the contact form needs: no Resend key, no audience.
export interface Env {
  ALLOWED_ORIGIN: string;
  ENVIRONMENT?: string;
  EMAIL_KV: KVNamespace;
  CONTACT_EMAIL: SendEmail;
  /** Secret: address on eduardoac.dev the contact form sends as. Never published. */
  CONTACT_FROM_EMAIL: string;
  /** Secret: the verified Email Routing destination that receives contact messages. */
  TO_EMAIL: string;
}
