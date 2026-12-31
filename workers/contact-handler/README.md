# Contact Handler Worker

Receives the website contact form and emails it to Eduardo through Cloudflare's own
`send_email` binding. No third party relays the message. Newsletter sign-ups live in
`workers/subscription-handler`, which keeps the Resend key; this Worker never sees it.

## Files

```
src/
├── index.tsx                  # Request flow
├── types.ts                   # Env and request types
├── contact-email.ts           # Sends through the CONTACT_EMAIL binding
├── contact-ticket.ts          # Internal references and repeat detection
└── emails/contact-template.tsx
../shared/                     # CORS, origin and body checks, rate limit, response contract
```

## Request flow

1. Configuration check: only the settings below. A missing one logs its name and returns `UNAVAILABLE`.
2. Method and origin check (`POST` from the allowed origin; `OPTIONS` answers the preflight).
3. Body check: `name`, `email`, `message`, optional `topic` (`speaking` or `general`) and `website`.
   A `kind` of `subscription` is rejected: sign-ups go to subscription-handler.
4. Honeypot: a filled `website` gets the normal success response and sends nothing.
5. Per-IP rate limit, shared with subscription-handler: 5 an hour.
6. Ticket: an internal reference such as `C-7KQ2M9XA`, shown only in the email subject and body, never
   to the visitor. KV keeps SHA-256 hashes for 7 days. The same message from the same sender is not
   sent again, and repeat senders get a count such as `[3 from sender in 7 days]` in the subject.
7. Send from `CONTACT_FROM_EMAIL` to `TO_EMAIL`, with the visitor as Reply-To. A failure logs only
   Cloudflare's error code after `Contact email failed:`.

## Configuration

- `CONTACT_EMAIL`: `send_email` binding in `wrangler.toml`. On the Workers Free plan Cloudflare only
  delivers it to verified Email Routing destination addresses.
- `EMAIL_KV`: KV namespace, shared with subscription-handler.
- `ALLOWED_ORIGIN`: plain variable in `wrangler.toml`.
- `CONTACT_FROM_EMAIL`: secret. The address on the domain the form sends as. Not published anywhere.
- `TO_EMAIL`: secret. The verified destination that receives contact messages.

## Endpoint

- Production: `https://contact-handler.eduardoac.dev/contact` (the Worker ignores the path).
- The site reads `NEXT_PUBLIC_CONTACT_ENDPOINT` and falls back to that URL.

All failures return a public-safe JSON response with a stable `code` and `message`, and never expose
provider, infrastructure or configuration details.
