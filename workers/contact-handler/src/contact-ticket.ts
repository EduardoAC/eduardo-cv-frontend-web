import type { KVNamespace } from '@cloudflare/workers-types';
import type { ContactRequest } from './types';

// Crockford base32: no I, L, O or U, so a reference read aloud or retyped stays unambiguous.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const WINDOW_SECONDS = 7 * 24 * 60 * 60;

export interface ContactTicket {
  ticketId: string;
  /** Same sender and same message already delivered inside the window: do not send it again. */
  duplicate: boolean;
  /** Messages from this sender inside the window, this one included. */
  senderCount: number;
  messageKey: string;
  senderKey: string;
}

export function createTicketId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `C-${Array.from(bytes, (byte) => ALPHABET[byte % 32]).join('')}`;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const normalise = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();

// KV keys hold hashes only, never the visitor's address or message.
export async function openContactTicket(body: ContactRequest, kv: KVNamespace): Promise<ContactTicket> {
  const sender = await sha256(normalise(body.email));
  const messageKey = `contact:message:${await sha256(`${sender}\n${normalise(body.message)}`)}`;
  const senderKey = `contact:sender:${sender}`;
  try {
    const [existing, previous] = await Promise.all([kv.get(messageKey), kv.get(senderKey)]);
    const senderCount = (Number.parseInt(previous ?? '0', 10) || 0) + 1;
    if (existing) return { ticketId: existing, duplicate: true, senderCount, messageKey, senderKey };
    return { ticketId: createTicketId(), duplicate: false, senderCount, messageKey, senderKey };
  } catch (error) {
    console.error('Contact ticket lookup failed:', error instanceof Error ? error.name : 'UNKNOWN');
    return { ticketId: createTicketId(), duplicate: false, senderCount: 1, messageKey, senderKey };
  }
}

export async function recordContactTicket(ticket: ContactTicket, kv: KVNamespace): Promise<void> {
  try {
    await Promise.all([
      kv.put(ticket.messageKey, ticket.ticketId, { expirationTtl: WINDOW_SECONDS }),
      kv.put(ticket.senderKey, String(ticket.senderCount), { expirationTtl: WINDOW_SECONDS }),
    ]);
  } catch (error) {
    console.error('Contact ticket record failed:', error instanceof Error ? error.name : 'UNKNOWN');
  }
}
