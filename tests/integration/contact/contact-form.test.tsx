import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'
import type { SubscriptionApiResponse } from '@/workers/subscription-handler/src/contracts'

const endpoint = 'https://contact.example.test/subscribe'
const server = setupServer()

beforeAll(() => {
  vi.stubEnv('NEXT_PUBLIC_EMAIL_WORKER_URL', endpoint)
  server.listen({ onUnhandledFrame: 'error' })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  window.history.replaceState(null, '', '/')
})

afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
})

async function fillAndSend() {
  const user = userEvent.setup()
  await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Ada Lovelace')
  await user.type(
    screen.getByRole('textbox', { name: 'Email' }),
    'ada@example.test',
  )
  await user.type(
    screen.getByRole('textbox', { name: 'Message' }),
    'Would you speak at our meetup?',
  )
  await user.click(screen.getByRole('button', { name: 'Send message' }))
}

test('sends a speaking topic and an empty honeypot, then thanks the visitor', async () => {
  window.history.replaceState(null, '', '/contact?subject=speaking')
  const outgoing: Record<string, unknown>[] = []
  server.use(
    http.post(endpoint, async ({ request }) => {
      outgoing.push((await request.json()) as Record<string, unknown>)
      return HttpResponse.json({
        success: true,
        message: 'ok',
        contactAccepted: true,
      } satisfies SubscriptionApiResponse)
    }),
  )
  const { default: ContactForm } = await import('@/app/contact/ContactForm')
  render(<ContactForm />)

  expect(
    screen.queryByRole('textbox', { name: 'Leave this field empty' }),
  ).toBeNull()
  await fillAndSend()

  expect((await screen.findByRole('status')).textContent).toBe(
    'Thanks for reaching out. I will be in touch shortly.',
  )
  expect(outgoing).toEqual([
    {
      kind: 'contact',
      name: 'Ada Lovelace',
      email: 'ada@example.test',
      message: 'Would you speak at our meetup?',
      topic: 'speaking',
      website: '',
    },
  ])
})

test('never shows an email address, even when sending fails', async () => {
  server.use(
    http.post(endpoint, () =>
      HttpResponse.json(
        {
          success: false,
          code: 'UNAVAILABLE',
          message: 'Internal fixture detail',
        } satisfies SubscriptionApiResponse,
        { status: 500 },
      ),
    ),
  )
  const { default: ContactForm } = await import('@/app/contact/ContactForm')
  const { container } = render(<ContactForm />)
  await fillAndSend()

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Your message could not be sent. Try again or contact me on LinkedIn.',
  )
  expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
  expect(container.textContent).not.toMatch(/@eduardoac\.dev/)
})
