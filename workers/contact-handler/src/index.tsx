import type { ExecutionContext } from '@cloudflare/workers-types';
import {
  createSuccessResponse,
  handlePreflight,
  isAllowedRequestOrigin,
  requireConfig,
  unavailable,
  validateRequest,
  validateRequestBody,
} from '../../shared/http';
import { checkRateLimiting, updateRateLimitAfterSuccess } from '../../shared/rate-limit';
import { sendContactEmail } from './contact-email';
import { openContactTicket, recordContactTicket } from './contact-ticket';
import type { ContactRequest, Env } from './types';

const isValidContactFields = (body: ContactRequest) =>
  body.kind !== 'subscription' &&
  (body.topic === undefined || body.topic === 'speaking' || body.topic === 'general') &&
  (body.website === undefined || (typeof body.website === 'string' && body.website.length <= 200));

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const preflight = handlePreflight(request, env?.ALLOWED_ORIGIN);
    if (preflight) return preflight;

    const origin = request.headers.get('Origin') || '';
    const configError = requireConfig(
      {
        ALLOWED_ORIGIN: env?.ALLOWED_ORIGIN,
        EMAIL_KV: env?.EMAIL_KV,
        CONTACT_EMAIL: env?.CONTACT_EMAIL,
        CONTACT_FROM_EMAIL: env?.CONTACT_FROM_EMAIL,
        TO_EMAIL: env?.TO_EMAIL,
      },
      origin,
      isAllowedRequestOrigin(origin, env?.ALLOWED_ORIGIN),
    );
    if (configError) return configError;

    const checked = validateRequest(request, env.ALLOWED_ORIGIN);
    if (!checked.isValid) return checked.response;
    const { isAllowedOrigin } = checked;

    try {
      const parsed = await validateRequestBody(request, origin, isAllowedOrigin, isValidContactFields);
      if (!parsed.isValid) return parsed.response;
      const body = parsed.body;

      // Honeypot: answer like a success so bots learn nothing, but send nothing.
      if (body.website?.trim()) return createSuccessResponse({}, false, origin);

      const rateLimit = await checkRateLimiting(request, env.EMAIL_KV, origin, isAllowedOrigin);
      if (!rateLimit.allowed) return rateLimit.response;

      const ticket = await openContactTicket(body, env.EMAIL_KV);
      // The same sender already sent this message: answer as usual, send nothing.
      if (ticket.duplicate) {
        await updateRateLimitAfterSuccess(request, env.EMAIL_KV);
        return createSuccessResponse({}, false, origin);
      }

      const sent = await sendContactEmail(body, ticket, env, origin, isAllowedOrigin);
      if (!sent.success) return sent.response;
      await Promise.all([recordContactTicket(ticket, env.EMAIL_KV), updateRateLimitAfterSuccess(request, env.EMAIL_KV)]);
      return createSuccessResponse({ id: sent.id }, false, origin);
    } catch (error) {
      console.error('Contact worker error:', error instanceof Error ? error.name : 'UNKNOWN');
      return unavailable(origin, isAllowedOrigin);
    }
  },
};
