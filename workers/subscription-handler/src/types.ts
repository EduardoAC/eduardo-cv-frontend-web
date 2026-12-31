import type { KVNamespace, SendEmail } from '@cloudflare/workers-types';
import { ReactNode } from 'react';
import type { SubscriptionSuccessResponse } from './contracts';

// Email request and response types
export type ContactTopic = 'speaking' | 'general';

export interface EmailRequest {
  kind?: 'subscription' | 'contact';
  name: string;
  email: string;
  message: string;
  /** Legacy free-form subject. Only read to detect old subscriber requests; never sent. */
  subject?: string;
  topic?: ContactTopic;
  /** Honeypot: people never see this field, so any value marks an automated submission. */
  website?: string;
}

export type EmailResponse = SubscriptionSuccessResponse;

// Cloudflare Workers types are already provided by @cloudflare/workers-types
export interface EmailData {
  from: string;
  to: string;
  subject: string;
  react?: ReactNode;
  html?: string;
  reply_to: string;
}

// Environment interface
export interface Env {
  RESEND_API_KEY: string;
  FROM_EMAIL: string;
  TO_EMAIL: string;
  ALLOWED_ORIGIN: string;
  ENVIRONMENT?: string;
  EMAIL_KV: KVNamespace;
  AUDIENCE_ID: string;
  CONTACT_EMAIL: SendEmail;
  /** Secret: address on eduardoac.dev the contact form sends as. Never published. */
  CONTACT_FROM_EMAIL: string;
} 
