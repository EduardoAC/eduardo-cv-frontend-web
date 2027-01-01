import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { experienceList } from '@/app/resume/data'
import { buildCity } from '@/app/resume/matrix/cityModel'
import Terminal from '@/app/resume/matrix/Terminal'

const city = buildCity(experienceList, new Date(2027, 0, 1))
const intro = ['RESUME CITY v1.0', 'Type help.']

afterEach(cleanup)

function setup(reducedMotion = true) {
  const onResult = vi.fn()
  const onExit = vi.fn()
  render(
    <Terminal
      city={city}
      reducedMotion={reducedMotion}
      onResult={onResult}
      onExit={onExit}
      intro={intro}
    />,
  )
  return {
    onResult,
    onExit,
    input: screen.getByRole('textbox', { name: /Command/ }),
    user: userEvent.setup(),
  }
}

const live = () => document.querySelector('[aria-live="polite"]')!
// The visible log, without the screen-reader copy in the live region.
const log = () =>
  [...document.querySelectorAll('pre')]
    .map(({ textContent }) => textContent)
    .join('\n')

test('a company name prints its record, tells the city where to fly and reads it whole', async () => {
  const { onResult, input, user } = setup()
  await user.type(input, 'zalando{Enter}')
  expect(log()).toContain('ACCESS GRANTED: ZALANDO')
  expect(onResult).toHaveBeenCalledWith(
    expect.objectContaining({ kind: 'show', focus: ['zalando'] }),
  )
  expect(live().textContent).toContain('Frontend Developer')
  expect((input as HTMLInputElement).value).toBe('')
})

test('the arrow keys recall earlier commands', async () => {
  const { input, user } = setup()
  await user.type(input, '2016{Enter}ocado{Enter}{ArrowUp}{ArrowUp}')
  expect((input as HTMLInputElement).value).toBe('2016')
  await user.type(input, '{ArrowDown}')
  expect((input as HTMLInputElement).value).toBe('ocado')
})

test('Tab completes a name, and leaves focus alone on an empty line', async () => {
  const { input, user } = setup()
  await user.type(input, 'cd zal')
  await user.keyboard('{Tab}')
  expect((input as HTMLInputElement).value).toBe('cd zalando')
  expect(document.activeElement).toBe(input)
})

test('a year offers its roles as tappable commands', async () => {
  const { input, user } = setup()
  await user.type(input, '2016{Enter}')
  await user.click(screen.getByRole('button', { name: 'ocado' }))
  expect(log()).toContain('ACCESS GRANTED: OCADO')
})

test('exit and clear', async () => {
  const { onExit, input, user } = setup()
  await user.type(input, 'clear{Enter}')
  expect(log()).not.toContain('RESUME CITY')
  await user.type(input, 'exit{Enter}')
  expect(onExit).toHaveBeenCalledOnce()
})

test('while a reply types, screen readers skip it and hear it whole', async () => {
  const { input, user } = setup(false)
  await user.type(input, 'zalando{Enter}')
  expect(live().textContent).toContain('ACCESS GRANTED: ZALANDO')
  const typing = document.querySelector('[aria-hidden="true"] pre')
  expect(typing).toBeTruthy()
  expect(typing!.textContent!.length).toBeLessThan(live().textContent!.length)
})
