import React, { ReactNode } from 'react';
import { CreateEmailOptions, Resend } from 'resend';
import { SUBSCRIPTION_ERROR_CODES } from '../contracts';
import { EmailRequest, EmailResponse, Env } from '../types';
import { escapeHtml } from '../utils';
import { SubscriberEmail } from '../emails/subscriber-template';
import { ContactEmail } from '../emails/contact-template';
import { createErrorResponse } from '../utils/response';

// Create email content
export function createEmailContent(body: EmailRequest): { subject: string; react?: ReactNode; html?: string; isSubscriber: boolean } {
  const isSubscriber = body.kind
    ? body.kind === 'subscription'
    : Boolean(body.subject?.toLowerCase().includes('subscriber') || body.name.toLowerCase().includes('subscriber'));

  let emailSubject: string;
  let emailReact: ReactNode;

  if (isSubscriber) {
    emailSubject = 'New Blog Subscriber Signup';
    emailReact = <SubscriberEmail email={escapeHtml(body.email)} signupTime={new Date().toLocaleString()} />;
  } else {
    emailSubject = body.subject || `New Contact Form Submission from ${body.name}`;
    emailReact = <ContactEmail name={body.name} email={body.email} message={body.message} />;
  }

  return { subject: emailSubject, react: emailReact, isSubscriber };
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
