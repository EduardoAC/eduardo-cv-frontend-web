import { ExecutionContext } from '@cloudflare/workers-types';
import { CreateEmailOptions } from 'resend';
import {
  createSuccessResponse,
  handlePreflight,
  isAllowedRequestOrigin,
  unavailable,
  validateRequest,
  validateRequestBody,
} from '../../shared/http';
import { checkRateLimiting, updateRateLimitAfterSuccess } from '../../shared/rate-limit';
import { addContactToAudience, createSubscriberEmailContent, isSubscriptionRequest, sendEmail } from './services';
import { EmailRequest, Env } from './types';
import { validateEnvironment } from './validators';

const isValidLegacySubject = (body: EmailRequest) =>
  body.subject === undefined ||
  (typeof body.subject === 'string' && body.subject.length <= 150 && !/[\r\n]/.test(body.subject));

export default {
  async fetch(
    request: Request,
    env: Env,
    _ctx: ExecutionContext,
  ): Promise<Response> {
    const preflight = handlePreflight(request, env?.ALLOWED_ORIGIN);
    if (preflight) return preflight;

    const origin = request.headers.get('Origin') || '';

    // Validate environment variables
    const envError = validateEnvironment(env, origin, isAllowedRequestOrigin(origin, env?.ALLOWED_ORIGIN));
    if (envError) return envError;

    // Validate request method and origin
    const requestValidation = validateRequest(request, env.ALLOWED_ORIGIN);
    if (!requestValidation.isValid) return requestValidation.response;
    const { origin: validatedOrigin, isAllowedOrigin: isValidatedAllowedOrigin } = requestValidation;

    try {
      // Validate request body
      const bodyValidation = await validateRequestBody(request, validatedOrigin, isValidatedAllowedOrigin, isValidLegacySubject);
      if (!bodyValidation.isValid) return bodyValidation.response;
      const body = bodyValidation.body;

      // Contact messages are contact-handler's. Refuse them here instead of sending anything.
      if (!isSubscriptionRequest(body)) return unavailable(validatedOrigin, isValidatedAllowedOrigin, 400);

      // Check rate limiting
      const rateLimitCheck = await checkRateLimiting(request, env.EMAIL_KV, validatedOrigin, isValidatedAllowedOrigin);
      if (!rateLimitCheck.allowed) return rateLimitCheck.response;

      const { subject, react } = createSubscriberEmailContent(body);
      const emailData: CreateEmailOptions = {
        from: env.FROM_EMAIL,
        to: body.email,
        subject,
        react,
      };

      // Send email
      const emailResult = await sendEmail(
        emailData,
        env,
        validatedOrigin,
        isValidatedAllowedOrigin,
      );
      if (!emailResult.success) {
        return emailResult.response!;
      }

      // Add the subscriber to the audience
      const subscriptionResult = await addContactToAudience(
        {
          email: body.email,
          firstName: body.name.split(' ')[0] || '',
          lastName: body.name.split(' ').slice(1).join(' ') || '',
        },
        env,
        validatedOrigin,
        isValidatedAllowedOrigin
      );

      if (!subscriptionResult.success) {
        console.error('Failed to add contact to audience:', JSON.stringify(subscriptionResult.response));
        // Continue with email success but log the subscription failure
      }

      // Update rate limit
      await updateRateLimitAfterSuccess(request, env.EMAIL_KV);

      // Return success response
      return createSuccessResponse(emailResult.result!, true, validatedOrigin);

    } catch (error) {
      console.error('Worker error:', error);
      return unavailable(validatedOrigin, isValidatedAllowedOrigin);
    }
  },
};
