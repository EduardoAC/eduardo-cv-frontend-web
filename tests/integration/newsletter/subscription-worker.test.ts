// @vitest-environment node
import type { ExecutionContext } from '@cloudflare/workers-types'
import { afterEach, expect, test, vi } from 'vitest'
// vi.mock below is hoisted above this import, so the Worker loads the mocked Resend.
import worker from '@/workers/subscription-handler/src/index'
import type { Env } from '@/workers/subscription-handler/src/types'
import type { SubscriptionApiResponse } from '@/workers/shared/contracts'

const resend = vi.hoisted(() => ({
  send: vi.fn(async (_email: Record<string, unknown>) => ({
    data: { id: 'resend-1' },
    error: null,
  })),
  createContact: vi.fn(async (_contact: Record<string, unknown>) => ({
    data: { id: 'contact-1' },
    error: null,
  })),
}))

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: resend.send }
    contacts = { create: resend.createContact }
  },
}))

const origin = 'https://eduardoac.dev'

// Only the newsletter's settings: no contact binding or contact secrets, as in production.
function createEnv() {
  const kv = new Map<string, string>()
  const env = {
    ALLOWED_ORIGIN: origin,
    RESEND_API_KEY: 'resend-key',
    FROM_EMAIL: 'newsletter@example.test',
    AUDIENCE_ID: 'audience-1',
    EMAIL_KV: {
      get: async (key: string) => kv.get(key) ?? null,
      put: async (key: string, value: string) => void kv.set(key, value),
    },
  } as unknown as Env
  return { env, kv }
}

const post = (body: Record<string, unknown>) =>
  new Request('https://subscription-handler.eduardoac.dev/subscribe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      'cf-connecting-ip': '198.51.100.7',
    },
    body: JSON.stringify(body),
  })

afterEach(() => {
  vi.clearAllMocks()
})

test('newsletter sign-ups send the welcome email and join the audience through Resend, without any contact settings', async () => {
  const { env, kv } = createEnv()
  const response = await worker.fetch(
    post({
      kind: 'subscription',
      name: 'Grace Hopper',
      email: 'grace@example.test',
      message: 'Subscribe me',
    }),
    env,
    {} as ExecutionContext,
  )
  const body = (await response.json()) as SubscriptionApiResponse

  expect(response.status).toBe(200)
  expect(body).toEqual({
    success: true,
    message: 'Successfully subscribed to blog newsletter',
  })
  expect(resend.send).toHaveBeenCalledOnce()
  expect(resend.send.mock.calls[0][0]).toMatchObject({
    from: 'newsletter@example.test',
    to: 'grace@example.test',
    subject: 'New Blog Subscriber Signup',
  })
  expect(resend.send.mock.calls[0][0]).not.toHaveProperty('replyTo')
  expect(resend.createContact).toHaveBeenCalledWith({
    email: 'grace@example.test',
    firstName: 'Grace',
    lastName: 'Hopper',
    unsubscribed: false,
    audienceId: 'audience-1',
  })
  expect([...kv.keys()].some((key) => key.startsWith('contact:'))).toBe(false)
})

test('refuses contact messages, which belong to contact-handler, and sends nothing', async () => {
  const { env } = createEnv()
  const response = await worker.fetch(
    post({
      kind: 'contact',
      name: 'Ada Lovelace',
      email: 'ada@example.test',
      message: 'Hello',
    }),
    env,
    {} as ExecutionContext,
  )

  expect(response.status).toBe(400)
  expect(await response.json()).toMatchObject({
    success: false,
    code: 'UNAVAILABLE',
  })
  expect(resend.send).not.toHaveBeenCalled()
  expect(resend.createContact).not.toHaveBeenCalled()
})
