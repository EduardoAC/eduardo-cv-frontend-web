# Subscription Handler Worker

This Cloudflare Worker handles email subscriptions and contact form submissions with proper validation, rate limiting, and CORS support.

## File Structure

```
src/
├── index.tsx                 # Main worker entry point
├── contracts.ts              # Shared public API response contract
├── types.ts                  # TypeScript type definitions
├── utils.ts                  # Utility functions
├── validators/               # Validation logic
│   ├── index.ts             # Validator exports
│   ├── environment.ts       # Environment validation
│   └── request.ts          # Request validation
├── services/                # Business logic services
│   ├── index.ts            # Service exports
│   ├── rate-limiting.ts    # Rate limiting logic
│   ├── contact-email.ts    # Contact messages through the send_email binding
│   ├── contact-ticket.ts   # Contact references and repeat detection
│   └── email.tsx           # Newsletter welcome email through Resend
├── utils/                  # Utility modules
│   └── response.ts        # Response creation utilities
└── emails/                 # Email templates
    ├── contact-template.tsx
    └── subscriber-template.tsx
```

## Architecture

### Validators (`/validators`)
- **environment.ts**: Validates all required environment variables
- **request.ts**: Validates HTTP method, origin, and request body

### Services (`/services`)
- **rate-limiting.ts**: Handles rate limiting logic using Cloudflare KV
- **contact-email.ts**: Sends contact messages through Cloudflare's `send_email` binding (`CONTACT_EMAIL`), from `CONTACT_FROM_EMAIL` to `TO_EMAIL`, with the visitor as Reply-To. No third party relays them.
- **contact-ticket.ts**: Gives each contact message an internal reference such as `C-7KQ2M9XA`, shown only in the email subject and body, never to the visitor. KV keeps SHA-256 hashes (never addresses or messages) for 7 days: the same message from the same sender gets the normal success response and is not sent again, and further messages from one sender carry a count such as `[3 from sender in 7 days]` in the subject.
- **email.tsx**: Builds and sends the newsletter welcome email through the Resend API

### Utils (`/utils`)
- **response.ts**: Provides standardized response creation functions

### Public Contract
- `contracts.ts`: Shared browser/worker response types and public error codes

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
- `CONTACT_EMAIL`: `send_email` binding declared in `wrangler.toml`. On the Workers Free plan Cloudflare only delivers it to verified Email Routing destination addresses
- `CONTACT_FROM_EMAIL`: Secret. The address on the domain the form sends as. Not published anywhere
- `TO_EMAIL`: Secret. The verified destination that receives contact messages
- `RESEND_API_KEY`: Resend API key for newsletter welcome emails
- `FROM_EMAIL`: Newsletter sender address
- `AUDIENCE_ID`: Resend audience for subscribers

## Public Endpoint

- Browser-facing production endpoint: `https://subscription-handler.eduardoac.dev/subscribe`
- Frontend config should use `NEXT_PUBLIC_SUBSCRIPTION_ENDPOINT`
- `NEXT_PUBLIC_EMAIL_WORKER_URL` can remain temporarily as a fallback during rollout only

## Usage

The worker accepts POST requests with JSON body containing:
- `name`: Sender name
- `email`: Sender email
- `message`: Message content
- `kind`: `contact` or `subscription`
- `topic`: Optional contact topic, `speaking` or `general`. The worker builds the subject from it, for example `Speaking enquiry from Ada`; a client-sent `subject` is never forwarded
- `website`: Honeypot. People never see this field, so a contact request with a value gets the normal success response and sends nothing

Requests without `kind` fall back to the legacy subscriber detection.

All worker-generated failures return a public-safe JSON response with a stable `code` and `message`, and must not expose provider, infrastructure, or configuration details.
