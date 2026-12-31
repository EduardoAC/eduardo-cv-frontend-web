import type { KVNamespace } from '@cloudflare/workers-types';
import { SUBSCRIPTION_ERROR_CODES } from './contracts';
import { createErrorResponse } from './http';

// Both Workers share one KV namespace and one per-IP budget, as they did as a single Worker:
// 5 successful requests an hour across the contact form and newsletter sign-ups.
const MAX_REQUESTS = 5;
const WINDOW_SECONDS = 60 * 60;

const clientKey = (request: Request) => `rate_limit:${request.headers.get('cf-connecting-ip') || 'unknown'}`;

async function currentCount(kv: KVNamespace, key: string): Promise<number> {
  try {
    const value = await kv.get(key);
    return value ? Number.parseInt(value, 10) || 0 : 0;
  } catch (error) {
    // If KV is unavailable, allow the request but log the issue.
    console.error('Rate limit lookup failed:', error instanceof Error ? error.name : 'UNKNOWN');
    return 0;
  }
}

export async function checkRateLimiting(
  request: Request,
  kv: KVNamespace,
  origin: string,
  isAllowedOrigin: boolean,
): Promise<{ allowed: true } | { allowed: false; response: Response }> {
  if ((await currentCount(kv, clientKey(request))) < MAX_REQUESTS) return { allowed: true };
  return {
    allowed: false,
    response: createErrorResponse(SUBSCRIPTION_ERROR_CODES.RATE_LIMITED, 'Too many attempts. Please try again later.', 429, origin, isAllowedOrigin),
  };
}

export async function updateRateLimitAfterSuccess(request: Request, kv: KVNamespace): Promise<void> {
  const key = clientKey(request);
  try {
    await kv.put(key, String((await currentCount(kv, key)) + 1), { expirationTtl: WINDOW_SECONDS });
  } catch (error) {
    console.error('Rate limit update failed:', error instanceof Error ? error.name : 'UNKNOWN');
  }
}
