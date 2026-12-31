// @vitest-environment node
import type {
  EmailMessageBuilder,
  ExecutionContext,
} from '@cloudflare/workers-types'
import { afterEach, expect, test, vi } from 'vitest'
import worker from '@/workers/contact-handler/src/index'
import type { Env } from '@/workers/contact-handler/src/types'
import type { SubscriptionApiResponse } from '@/workers/shared/contracts'

const origin = 'https://eduardoac.dev'
const inbox = 'owner@example.test'
const sender = 'form@example.test'
const ticketPattern = /^C-[0-9A-HJKMNP-TV-Z]{8}$/

type Send = (message: EmailMessageBuilder) => Promise<{ messageId: string }>

// The worker only uses the structured builder form of SendEmail.send.
function createEnv(send: Send) {
  const kv = new Map<string, string>()
  const env = {
    ALLOWED_ORIGIN: origin,
    TO_EMAIL: inbox,
    CONTACT_FROM_EMAIL: sender,
    EMAIL_KV: {
      get: async (key: string) => kv.get(key) ?? null,
      put: async (key: string, value: string) => void kv.set(key, value),
    },
    CONTACT_EMAIL: { send },
  } as unknown as Env
  return { env, kv }
}

let ip = 0
function contact(body: Record<string, unknown>) {
  ip += 1
  return new Request('https://contact-handler.eduardoac.dev/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      // A fresh address per request keeps the per-IP rate limit out of these tests.
      'cf-connecting-ip': `203.0.113.${ip}`,
    },
    body: JSON.stringify({
      kind: 'contact',
      name: 'Ada Lovelace',
      email: 'ada@example.test',
      message: 'Hello <b>there</b>',
      ...body,
    }),
  })
}

const call = async (request: Request, env: Env) => {
  const response = await worker.fetch(request, env, {} as ExecutionContext)
  return {
    status: response.status,
    body: (await response.json()) as SubscriptionApiResponse,
  }
}

const sent = (send: ReturnType<typeof vi.fn<Send>>, index = 0) =>
  send.mock.calls[index][0]

const ok = () => vi.fn<Send>(async () => ({ messageId: 'msg' }))

afterEach(() => {
  vi.restoreAllMocks()
})

test('sends from the secret sender to the secret inbox, with a reference and the visitor as Reply-To', async () => {
  const send = ok()
  const { env } = createEnv(send)
  const { status, body } = await call(
    contact({ topic: 'speaking', subject: 'Injected subject', website: '' }),
    env,
  )

  expect(status).toBe(200)
  expect(body).toMatchObject({
    success: true,
    contactAccepted: true,
    id: 'msg',
  })
  // The reference is for the owner's inbox only, never for the visitor.
  expect(JSON.stringify(body)).not.toMatch(/C-[0-9A-Z]{8}/)
  const message = sent(send)
  const ticketId = message.subject.match(/\[(C-[0-9A-Z]{8})\]/)?.[1]
  expect(ticketId).toMatch(ticketPattern)
  expect(message.from).toEqual({ email: sender, name: 'Website contact form' })
  expect(message.to).toBe(inbox)
  expect(message.replyTo).toBe('ada@example.test')
  expect(message.subject).toBe(
    `Speaking enquiry from Ada Lovelace [${ticketId}]`,
  )
  expect(message.text).toContain(`Reference: ${ticketId}`)
  expect(message.text).toContain('Hello <b>there</b>')
  expect(message.html).toContain('Hello &lt;b&gt;there&lt;/b&gt;')
  expect(message.html).not.toContain('<b>there</b>')
})

test('keeps control characters out of the subject', async () => {
  const send = ok()
  await call(
    contact({ name: 'Mallory\r\nBcc: victim@example.test' }),
    createEnv(send).env,
  )

  expect(sent(send).subject).toMatch(
    /^Website contact from Mallory Bcc: victim@example\.test \[C-[0-9A-Z]{8}\]$/,
  )
})

test('does not resend a repeated message and answers it like any other', async () => {
  const send = ok()
  const { env } = createEnv(send)
  const first = await call(contact({ message: 'Book me for your meetup' }), env)
  const repeat = await call(
    contact({
      email: 'ADA@example.test',
      message: '  book me for   your meetup ',
    }),
    env,
  )

  expect(send).toHaveBeenCalledOnce()
  expect(repeat.status).toBe(200)
  expect(first.body).toMatchObject({ success: true, contactAccepted: true })
  expect(repeat.body).toEqual({
    success: true,
    message: 'Email sent successfully',
    contactAccepted: true,
  })
})

test('counts further messages from the same sender in the subject and body', async () => {
  const send = ok()
  const { env } = createEnv(send)
  await call(contact({ message: 'First message' }), env)
  await call(contact({ message: 'Second message' }), env)
  await call(contact({ message: 'Third message' }), env)

  expect(send).toHaveBeenCalledTimes(3)
  expect(sent(send, 0).subject).not.toContain('from sender')
  expect(sent(send, 2).subject).toMatch(/\[3 from sender in 7 days\]$/)
  expect(sent(send, 2).text).toContain(
    'Messages from this sender in the last 7 days: 3',
  )
})

test('stores only hashes, never the address or the message', async () => {
  const { env, kv } = createEnv(ok())
  await call(contact({ message: 'Private words' }), env)

  const stored = JSON.stringify([...kv.entries()])
  expect(stored).toContain('contact:sender:')
  expect(stored).not.toContain('ada@example.test')
  expect(stored).not.toContain('Private words')
})

test('answers a filled honeypot like a success but sends and stores nothing', async () => {
  const send = ok()
  const { env, kv } = createEnv(send)
  const { status, body } = await call(
    contact({ website: 'https://spam.example.test' }),
    env,
  )

  expect(status).toBe(200)
  expect(body).toEqual({
    success: true,
    message: 'Email sent successfully',
    contactAccepted: true,
  })
  expect(send).not.toHaveBeenCalled()
  expect([...kv.keys()].some((key) => key.startsWith('contact:'))).toBe(false)
})

test('returns a public-safe error, logs only the service code and keeps no reference when sending fails', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const send = vi.fn<Send>(async () => {
    throw Object.assign(new Error('recipient ada@example.test rejected'), {
      code: 'E_RECIPIENT_NOT_ALLOWED',
    })
  })
  const { env, kv } = createEnv(send)
  const { status, body } = await call(contact({}), env)

  expect(status).toBe(500)
  expect(body).toEqual({
    success: false,
    code: 'UNAVAILABLE',
    message:
      'The request could not be completed right now. Please try again in a moment.',
  })
  expect(log).toHaveBeenCalledWith(
    'Contact email failed:',
    'E_RECIPIENT_NOT_ALLOWED',
  )
  expect(JSON.stringify(log.mock.calls)).not.toContain('ada@example.test')
  expect([...kv.keys()].some((key) => key.startsWith('contact:'))).toBe(false)
})

test('rejects an unknown topic before sending', async () => {
  const send = ok()
  const { status } = await call(
    contact({ topic: 'sales' }),
    createEnv(send).env,
  )

  expect(status).toBe(400)
  expect(send).not.toHaveBeenCalled()
})

test('refuses newsletter sign-ups, which belong to subscription-handler', async () => {
  const send = ok()
  const { status } = await call(
    contact({ kind: 'subscription' }),
    createEnv(send).env,
  )

  expect(status).toBe(400)
  expect(send).not.toHaveBeenCalled()
})

test.each(['CONTACT_EMAIL', 'CONTACT_FROM_EMAIL', 'TO_EMAIL'])(
  'refuses to start without %s',
  async (missing) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const env = {
      ...createEnv(ok()).env,
      [missing]: undefined,
    } as unknown as Env
    const { status, body } = await call(contact({}), env)

    expect(status).toBe(500)
    expect(body).toMatchObject({ success: false, code: 'UNAVAILABLE' })
  },
)

test('answers the CORS preflight even when a secret is missing, so the form shows its own error', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const env = { ...createEnv(ok()).env, TO_EMAIL: undefined } as unknown as Env
  const preflight = await worker.fetch(
    new Request('https://contact-handler.eduardoac.dev/contact', {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    }),
    env,
    {} as ExecutionContext,
  )
  expect(preflight.status).toBe(200)
  expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe(origin)

  const response = await worker.fetch(contact({}), env, {} as ExecutionContext)
  expect(response.status).toBe(500)
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin)
})
