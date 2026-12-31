import type { KVNamespace } from '@cloudflare/workers-types';
import type { BaseRequest } from '../../shared/http';
import type { SubscriptionSuccessResponse } from '../../shared/contracts';

export interface EmailRequest extends BaseRequest {
  /** Legacy free-form subject. Only read to detect old subscriber requests; never sent. */
  subject?: string;
}

export type EmailResponse = SubscriptionSuccessResponse;

// This Worker holds only what newsletter sign-ups need. Contact mail is contact-handler's.
export interface Env {
  RESEND_API_KEY: string;
  FROM_EMAIL: string;
  ALLOWED_ORIGIN: string;
  ENVIRONMENT?: string;
  EMAIL_KV: KVNamespace;
  AUDIENCE_ID: string;
}
