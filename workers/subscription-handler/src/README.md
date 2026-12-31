# Subscription Handler Worker

This Cloudflare Worker handles newsletter sign-ups: the welcome email and the Resend audience. Contact form messages go to `workers/contact-handler`, which holds its own secrets, so neither Worker can break or read the other's configuration.

## File Structure

```
src/
├── index.tsx                 # Main worker entry point
├── types.ts                  # TypeScript type definitions
├── utils.ts                  # HTML escaping
├── validators/
│   ├── index.ts             # Validator exports
│   └── environment.ts       # The newsletter's own configuration only
├── services/
│   ├── index.ts            # Service exports
│   ├── email.tsx           # Newsletter welcome email through Resend
│   └── subscriptions.ts    # Resend audience
└── emails/
    └── subscriber-template.tsx
../../shared/                # CORS, origin and body checks, rate limit, response contract
```

## Architecture

### Validators (`/validators`)
- **environment.ts**: Checks only the newsletter's settings, so a missing contact secret cannot block sign-ups
- Method, origin and body checks come from `workers/shared/http.ts`

### Services (`/services`)
- **email.tsx**: Builds and sends the newsletter welcome email through the Resend API
- **subscriptions.ts**: Adds and removes subscribers in the Resend audience
- The per-IP rate limit comes from `workers/shared/rate-limit.ts` and is shared with contact-handler

### Public Contract
- `workers/shared/contracts.ts`: Browser and Worker response types and public error codes

### Main Handler (`index.tsx`)
The main handler orchestrates the flow:
1. Environment validation
2. Request validation
3. Rate limiting check
4. Email processing
5. Response creation

## Key Features

- **Modular Design**: Each concern is separated into its own module
- **Type Safety**: Full TypeScript support with proper type definitions
- **Error Handling**: Consistent error responses with proper CORS headers
- **Rate Limiting**: Prevents abuse using Cloudflare KV storage
- **CORS Support**: Proper CORS handling for cross-origin requests
- **Email Templates**: React-based email templates for different use cases

## Environment Variables

Required environment variables:
- `ALLOWED_ORIGIN`: Allowed origin for CORS
- `EMAIL_KV`: Cloudflare KV namespace for rate limiting
- `RESEND_API_KEY`: Resend API key for newsletter welcome emails
- `FROM_EMAIL`: Newsletter sender address
- `AUDIENCE_ID`: Resend audience for subscribers

## Public Endpoint

- Browser-facing production endpoint: `https://subscription-handler.eduardoac.dev/subscribe`
- Frontend config should use `NEXT_PUBLIC_SUBSCRIPTION_ENDPOINT`
- `NEXT_PUBLIC_EMAIL_WORKER_URL` can remain temporarily as a fallback during rollout only
- The contact form posts to contact-handler instead (`NEXT_PUBLIC_CONTACT_ENDPOINT`)

## Usage

The worker accepts POST requests with JSON body containing:
- `name`: Sender name
- `email`: Sender email
- `message`: Message content
- `kind`: `subscription`

Requests without `kind` fall back to the legacy subscriber detection. Anything that is not a sign-up, such as a contact message, gets a 400 and sends nothing.

All worker-generated failures return a public-safe JSON response with a stable `code` and `message`, and must not expose provider, infrastructure, or configuration details.
