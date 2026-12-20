import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'
import type { SubscriptionApiResponse } from '@/workers/subscription-handler/src/contracts'

const endpoint = 'https://subscription.example.test/subscribe'
const server = setupServer()

beforeAll(() => {
  vi.stubEnv('NEXT_PUBLIC_SUBSCRIPTION_ENDPOINT', endpoint)
  server.listen({ onUnhandledFrame: 'error' })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
})

afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
})

test('retains the newsletter address after rate limiting and confirms a successful retry', async () => {
  const outgoing: unknown[] = []
  let answerFirst = () => {}
  const firstResponse = new Promise<void>((resolve) => {
    answerFirst = resolve
  })
  server.use(
    http.post(endpoint, async ({ request }) => {
      outgoing.push(await request.json())
      if (outgoing.length === 1) {
        await firstResponse
        return HttpResponse.json(
          {
            success: false,
            code: 'RATE_LIMITED',
            message: 'Internal fixture detail',
          } satisfies SubscriptionApiResponse,
          { status: 429 },
        )
      }
      return HttpResponse.json({
        success: true,
        message: 'Subscriber accepted',
      } satisfies SubscriptionApiResponse)
    }),
  )
  const { default: SubscribeForm } =
    await import('@/components/blog/SubscribeForm')
  const user = userEvent.setup()
  render(<SubscribeForm />)

  const address = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Email address',
  })
  const submit = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Join the list',
  })
  await user.type(address, 'reader@example.test')
  try {
    await user.click(submit)
    expect(submit.disabled).toBe(true)
    expect(submit.textContent).toBe('Joining...')
  } finally {
    answerFirst()
  }

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('Too many attempts. Please try again later.')
  expect(address.value).toBe('reader@example.test')
  expect(address.getAttribute('aria-invalid')).toBe('true')
  await user.click(submit)

  const status = await screen.findByRole('status')
  expect(status.textContent).toContain('Subscription confirmed')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByRole('textbox', { name: 'Email address' })).toBeNull()
  const expected = {
    kind: 'subscription',
    name: 'Blog Subscriber',
    email: 'reader@example.test',
    message: 'New blog subscriber signup',
    subject: 'New Blog Subscriber',
  }
  expect(outgoing).toEqual([expected, expected])
})
