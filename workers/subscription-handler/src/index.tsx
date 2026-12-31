import { ExecutionContext } from '@cloudflare/workers-types';
import { SUBSCRIPTION_ERROR_CODES } from './contracts';
import { Env } from './types';
import { validateEnvironment, validateRequest, validateRequestBody } from './validators';
import {
  checkRateLimiting,
  updateRateLimitAfterSuccess,
  createSubscriberEmailContent,
  isSubscriptionRequest,
  sendContactEmail,
  openContactTicket,
  recordContactTicket,
  sendEmail,
  addContactToAudience,
} from './services';
import { createErrorResponse, createSuccessResponse } from './utils/response';
import { CreateEmailOptions } from 'resend';
import { isAllowedRequestOrigin } from './validators/request';

export default {
  async fetch(
    request: Request,
    env: Env,
    _ctx: ExecutionContext,
  ): Promise<Response> {
    const origin = request.headers.get('Origin') || '';
    const isAllowedOrigin = isAllowedRequestOrigin(origin, env.ALLOWED_ORIGIN);

    // Validate environment variables
    const envError = validateEnvironment(env, origin, isAllowedOrigin);
    if (envError) return envError;

    // Validate request method and origin
    const requestValidation = validateRequest(request, env.ALLOWED_ORIGIN);
    if (!requestValidation.isValid) {
      return requestValidation.response!;
    }

    const {
      origin: validatedOrigin,
      isAllowedOrigin: isValidatedAllowedOrigin,
    } = requestValidation;

    try {
      // Validate request body
      const bodyValidation = await validateRequestBody(request, validatedOrigin, isValidatedAllowedOrigin);
      if (!bodyValidation.isValid) {
        return bodyValidation.response!;
      }

      const body = bodyValidation.body!;
      const isSubscriber = isSubscriptionRequest(body);

      // Honeypot: answer like a success so bots learn nothing, but send nothing.
      if (!isSubscriber && body.website?.trim()) {
        return createSuccessResponse({}, false, validatedOrigin);
      }

      // Check rate limiting
      const rateLimitCheck = await checkRateLimiting(
        request,
        env,
        validatedOrigin,
        isValidatedAllowedOrigin,
      );
      if (!rateLimitCheck.allowed) {
        return rateLimitCheck.response!;
      }

      if (!isSubscriber) {
        const ticket = await openContactTicket(body, env.EMAIL_KV);
        // The same sender already sent this message: answer as usual, send nothing.
        if (ticket.duplicate) {
          await updateRateLimitAfterSuccess(request, env);
          return createSuccessResponse({}, false, validatedOrigin);
        }
        const contactResult = await sendContactEmail(body, ticket, env, validatedOrigin, isValidatedAllowedOrigin);
        if (!contactResult.success) {
          return contactResult.response;
        }
        await Promise.all([recordContactTicket(ticket, env.EMAIL_KV), updateRateLimitAfterSuccess(request, env)]);
        return createSuccessResponse({ id: contactResult.id }, false, validatedOrigin);
      }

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
      await updateRateLimitAfterSuccess(request, env);

      // Return success response
      return createSuccessResponse(emailResult.result!, true, validatedOrigin);

    } catch (error) {
      console.error('Worker error:', error);
      return createErrorResponse(
        SUBSCRIPTION_ERROR_CODES.UNAVAILABLE,
        'The request could not be completed right now. Please try again in a moment.',
        500,
        validatedOrigin,
        isValidatedAllowedOrigin,
      );
    }
  },
};
