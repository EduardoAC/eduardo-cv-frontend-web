import {
  SUBSCRIPTION_ERROR_CODES,
  type SubscriptionErrorCode,
  type SubscriptionSuccessResponse,
} from './contracts';

// Browser-facing HTTP helpers shared by the contact and subscription Workers.

export const PUBLIC_UNAVAILABLE_MESSAGE = 'The request could not be completed right now. Please try again in a moment.';

const DEFAULT_ALLOWED_ORIGIN = 'https://eduardoac.dev';

export function isAllowedRequestOrigin(origin: string, allowedOrigin?: string): boolean {
  return origin === allowedOrigin || origin === DEFAULT_ALLOWED_ORIGIN;
}

export function createCorsHeaders(origin: string, isAllowedOrigin: boolean) {
  return {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : '',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  };
}

export function createErrorResponse(
  code: SubscriptionErrorCode,
  message: string,
  status: number,
  origin: string,
  isAllowedOrigin: boolean,
): Response {
  return new Response(JSON.stringify({ success: false, code, message }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...createCorsHeaders(origin, isAllowedOrigin),
    },
  });
}

export function unavailable(origin: string, isAllowedOrigin: boolean, status = 500): Response {
  return createErrorResponse(SUBSCRIPTION_ERROR_CODES.UNAVAILABLE, PUBLIC_UNAVAILABLE_MESSAGE, status, origin, isAllowedOrigin);
}

export function createSuccessResponse(result: { id?: string }, isSubscriber: boolean, origin: string): Response {
  const payload: SubscriptionSuccessResponse = {
    success: true,
    message: isSubscriber ? 'Successfully subscribed to blog newsletter' : 'Email sent successfully',
    id: result.id,
    ...(isSubscriber ? {} : { contactAccepted: true }),
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      ...createCorsHeaders(origin, true),
    },
  });
}

/**
 * Each Worker lists only the configuration it uses, so one Worker's missing secret never
 * breaks the other. Only the setting's name is logged, never its value.
 */
export function requireConfig(values: Record<string, unknown>, origin: string, isAllowedOrigin: boolean): Response | null {
  const missing = Object.keys(values).find((name) => !values[name]);
  if (!missing) return null;
  console.error(`${missing} is not configured`);
  return unavailable(origin, isAllowedOrigin);
}

/**
 * Answers the browser's CORS preflight. Call it before the configuration check: a preflight
 * that fails is reported by the browser as a CORS error, which hides the Worker's real answer.
 * It needs no secret and sends nothing.
 */
export function handlePreflight(request: Request, allowedOrigin?: string): Response | null {
  if (request.method !== 'OPTIONS') return null;
  const origin = request.headers.get('Origin') || '';
  return new Response(null, {
    status: 200,
    headers: { ...createCorsHeaders(origin, isAllowedRequestOrigin(origin, allowedOrigin)), 'Access-Control-Max-Age': '86400' },
  });
}

type RequestCheck = { isValid: true; origin: string; isAllowedOrigin: boolean } | { isValid: false; response: Response };

export function validateRequest(request: Request, allowedOrigin: string): RequestCheck {
  const origin = request.headers.get('Origin') || '';
  const isAllowedOrigin = isAllowedRequestOrigin(origin, allowedOrigin);
  const notAllowed = (status: number) => ({
    isValid: false as const,
    response: createErrorResponse(SUBSCRIPTION_ERROR_CODES.UNAUTHORIZED, 'This request is not allowed.', status, origin, isAllowedOrigin),
  });

  if (request.method === 'GET') return notAllowed(403);
  const preflight = handlePreflight(request, allowedOrigin);
  if (preflight) return { isValid: false, response: preflight };
  if (request.method !== 'POST') return notAllowed(405);
  if (!isAllowedOrigin) return notAllowed(403);
  return { isValid: true, origin, isAllowedOrigin };
}

export interface BaseRequest {
  kind?: 'subscription' | 'contact';
  name: string;
  email: string;
  message: string;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

type BodyCheck<T> = { isValid: true; body: T } | { isValid: false; response: Response };

/** Checks the fields both Workers accept; `isValidExtra` checks the Worker's own fields. */
export async function validateRequestBody<T extends BaseRequest>(
  request: Request,
  origin: string,
  isAllowedOrigin: boolean,
  isValidExtra: (body: T) => boolean,
): Promise<BodyCheck<T>> {
  const invalid = { isValid: false as const, response: unavailable(origin, isAllowedOrigin, 400) };
  if (!request.headers.get('content-type')?.includes('application/json')) return invalid;

  let body: T;
  try {
    body = await request.json();
  } catch {
    return invalid;
  }

  if (!body || (body.kind !== undefined && body.kind !== 'contact' && body.kind !== 'subscription') ||
    typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100 ||
    typeof body.email !== 'string' || body.email.length > 254 ||
    typeof body.message !== 'string' || !body.message.trim() || body.message.length > 5000 ||
    !isValidExtra(body)) {
    return invalid;
  }

  if (!isValidEmail(body.email)) {
    return {
      isValid: false,
      response: createErrorResponse(SUBSCRIPTION_ERROR_CODES.INVALID_EMAIL, 'Please provide a valid email address.', 400, origin, isAllowedOrigin),
    };
  }

  return { isValid: true, body };
}
