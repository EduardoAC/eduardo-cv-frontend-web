'use client';

import { useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import type { SubscriptionApiResponse } from '@/workers/shared/contracts';
import styles from './Contact.module.scss';

// The contact form has its own Worker; newsletter sign-ups use subscription-handler.
const endpoint = process.env.NEXT_PUBLIC_CONTACT_ENDPOINT?.trim() || 'https://contact-handler.eduardoac.dev/contact';
const defaultError = 'Your message could not be sent. Try again or contact me on LinkedIn.';
const isSpeaking = () => new URLSearchParams(window.location.search).get('subject') === 'speaking';
const serverSubject = () => false;
const browserReady = () => true;
const noSubscription = () => () => {};

export default function ContactForm() {
  const speaking = useSyncExternalStore(noSubscription, isSpeaking, serverSubject);
  const ready = useSyncExternalStore(noSubscription, browserReady, serverSubject);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setError('');

    const fields = new FormData(event.currentTarget);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'contact',
          name: String(fields.get('name')).trim(),
          email: String(fields.get('email')).trim(),
          message: String(fields.get('body')).trim(),
          topic: speaking ? 'speaking' : 'general',
          website: String(fields.get('website') ?? ''),
        }),
      });
      const result = await response.json().catch(() => null) as SubscriptionApiResponse | null;
      if (response.ok && result?.success && result.contactAccepted) setSubmitted(true);
      else if (response.status === 429) setError('Too many attempts. Please try again later or contact me on LinkedIn.');
      else setError(defaultError);
    } catch {
      setError(defaultError);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div id="contact-form">
      <p className={styles.contactStatus} role="status">{submitted ? 'Thanks for reaching out. I will be in touch shortly.' : submitting ? 'Sending your message…' : ''}</p>
      {error && <p role="alert">{error}</p>}
      {!submitted && (
        <form method="post" aria-label={speaking ? 'Speaking enquiry' : 'Contact'} aria-busy={submitting} onSubmit={handleSubmit}>
          <div className="snap-form-group">
            <label htmlFor="name">Name</label>
            <input type="text" id="name" name="name" className="snap-form-control" autoComplete="name" maxLength={100} required />
          </div>
          <div className="snap-form-group">
            <label htmlFor="email">Email</label>
            <input type="email" id="email" name="email" className="snap-form-control" autoComplete="email" maxLength={254} required />
          </div>
          <div className="snap-form-group">
            <label htmlFor="body">Message</label>
            <textarea id="body" name="body" className="snap-form-control" rows={6} maxLength={5000} required
              aria-describedby={speaking ? 'speaking-message-hint' : undefined} />
            {speaking && <small id="speaking-message-hint">Tell me about your audience, event date and the topic you have in mind.</small>}
          </div>
          <div className={styles.honeypot} aria-hidden="true">
            <label htmlFor="website">Leave this field empty</label>
            <input type="text" id="website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <div className="snap-form-group">
            <button type="submit" className={styles.send} name="contact-button" disabled={!ready || submitting}>Send message</button>
          </div>
        </form>
      )}
      <noscript><p>Use LinkedIn to get in touch when JavaScript is unavailable.</p></noscript>
      <p><a href="https://www.linkedin.com/in/eacardenes">Contact me on LinkedIn</a></p>
    </div>
  );
}
