import { ReactNode } from 'react';
import { CreateEmailOptions, Resend } from 'resend';
import { SUBSCRIPTION_ERROR_CODES } from '../../../shared/contracts';
import { EmailRequest, EmailResponse, Env } from '../types';
import { escapeHtml } from '../utils';
import { SubscriberEmail } from '../emails/subscriber-template';
import { createErrorResponse } from '../../../shared/http';

export function isSubscriptionRequest(body: EmailRequest): boolean {
  return body.kind
    ? body.kind === 'subscription'
    : Boolean(body.subject?.toLowerCase().includes('subscriber') || body.name.toLowerCase().includes('subscriber'));
}

// Newsletter welcome email, sent through Resend. Contact messages go through contact-handler.
export function createSubscriberEmailContent(body: EmailRequest): { subject: string; react: ReactNode } {
  return {
    subject: 'New Blog Subscriber Signup',
    react: <SubscriberEmail email={escapeHtml(body.email)} signupTime={new Date().toLocaleString()} />,
  };
}

// Send email via Resend
export async function sendEmail(emailData: CreateEmailOptions, env: Env, origin: string, isAllowedOrigin: boolean): Promise<{ success: boolean; response?: Response; result?: EmailResponse }> {
  const resend = new Resend(env.RESEND_API_KEY);
  const resendResponse = await resend.emails.send(emailData);

  if (resendResponse.error) {
    console.error('Resend API error:', resendResponse.error.message);
    return {
      success: false,
      response: createErrorResponse(
        SUBSCRIPTION_ERROR_CODES.UNAVAILABLE,
        'The request could not be completed right now. Please try again in a moment.',
        500,
        origin,
        isAllowedOrigin,
      ),
    };
  }

  return {
    success: true,
    result: {
      success: true,
      message: "Email sent successfully",
    }
  };
} 
