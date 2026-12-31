import { requireConfig } from '../../../shared/http';
import { Env } from '../types';

// Only the newsletter's own settings: a missing contact secret can no longer block sign-ups.
export function validateEnvironment(env: Env, origin: string, isAllowedOrigin: boolean): Response | null {
  return requireConfig(
    {
      ALLOWED_ORIGIN: env?.ALLOWED_ORIGIN,
      EMAIL_KV: env?.EMAIL_KV,
      RESEND_API_KEY: env?.RESEND_API_KEY,
      FROM_EMAIL: env?.FROM_EMAIL,
      AUDIENCE_ID: env?.AUDIENCE_ID,
    },
    origin,
    isAllowedOrigin,
  );
}
