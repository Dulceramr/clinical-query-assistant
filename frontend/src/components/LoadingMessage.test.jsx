import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import LoadingMessage from './LoadingMessage'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('says it is validating', () => {
  render(<LoadingMessage />)
  expect(screen.getByRole('status')).toHaveTextContent(/validating/i)
})

test('explains a slow first request after 5 seconds (a free server waking up)', () => {
  render(<LoadingMessage />)
  expect(screen.queryByText(/waking up/i)).not.toBeInTheDocument()

  act(() => vi.advanceTimersByTime(5000))

  expect(screen.getByText(/waking up/i)).toBeInTheDocument()
})
