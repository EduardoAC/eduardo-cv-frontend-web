import { render } from '@react-email/render';
import { SUBSCRIPTION_ERROR_CODES } from '../contracts';
import { ContactEmail } from '../emails/contact-template';
import { EmailRequest, Env } from '../types';
import { createErrorResponse } from '../utils/response';
import type { ContactTicket } from './contact-ticket';

const SENDER_NAME = 'Website contact form';

const singleLine = (value: string) => value.replace(/[\p{Cc}\s]+/gu, ' ').trim();

export function createContactSubject(body: EmailRequest, ticket: ContactTicket): string {
  const name = singleLine(body.name).slice(0, 100);
  const kind = body.topic === 'speaking' ? 'Speaking enquiry' : 'Website contact';
  const repeat = ticket.senderCount > 1 ? ` [${ticket.senderCount} from sender in 7 days]` : '';
  return `${kind} from ${name} [${ticket.ticketId}]${repeat}`;
}

// Sends through Cloudflare's own send_email binding. On the Workers Free plan it can only
// reach verified Email Routing destinations, so the form cannot be used to email anyone else.
// Both addresses come from Worker secrets and never appear in this public repository.
export async function sendContactEmail(
  body: EmailRequest,
  ticket: ContactTicket,
  env: Env,
  origin: string,
  isAllowedOrigin: boolean,
): Promise<{ success: true; id: string } | { success: false; response: Response }> {
  const email = ContactEmail({
    name: body.name,
    email: body.email,
    message: body.message,
    ticketId: ticket.ticketId,
    senderCount: ticket.senderCount,
  });
  const repeatNote = ticket.senderCount > 1 ? `\nMessages from this sender in the last 7 days: ${ticket.senderCount}` : '';
  try {
    const result = await env.CONTACT_EMAIL.send({
      from: { email: env.CONTACT_FROM_EMAIL, name: SENDER_NAME },
      to: env.TO_EMAIL,
      replyTo: body.email,
      subject: createContactSubject(body, ticket),
      html: await render(email),
      text: `Reference: ${ticket.ticketId}${repeatNote}\nName: ${body.name}\nEmail: ${body.email}\n\n${body.message}\n\nSent from the website contact form`,
    });
    return { success: true, id: result.messageId };
  } catch (error) {
    // Log the service code only: the message may echo visitor details.
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'UNKNOWN';
    console.error('Contact email failed:', code);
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
}
