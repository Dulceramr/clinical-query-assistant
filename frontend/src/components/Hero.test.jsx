import { expect, test } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import Hero from './Hero'

test('the big title reads normally for screen readers; the hand-drawn circle is decoration', () => {
  const { container } = render(<Hero />)
  expect(screen.getByRole('heading', { level: 1, name: 'Clinical Query Assistant' })).toBeInTheDocument()
  const drawings = container.querySelectorAll('svg')
  expect(drawings.length).toBeGreaterThan(0)
  drawings.forEach((svg) => expect(svg).toHaveAttribute('aria-hidden', 'true'))
})

test('shows what the app does in colored cards, one per feature', () => {
  render(<Hero />)
  const list = screen.getByRole('list', { name: /what it does/i })
  const cards = within(list).getAllByRole('listitem')
  expect(cards).toHaveLength(4)
  expect(within(cards[0]).getByRole('heading', { name: /spot every issue/i })).toBeInTheDocument()
  expect(within(cards[1]).getByRole('heading', { name: /draft queries with ai/i })).toBeInTheDocument()
  expect(within(cards[2]).getByRole('heading', { name: /emails ready to paste/i })).toBeInTheDocument()
  expect(within(cards[3]).getByRole('heading', { name: /export for your tracker/i })).toBeInTheDocument()
})

test('a link takes you straight to the sample data', () => {
  render(<Hero />)
  expect(screen.getByRole('link', { name: /start with sample data/i })).toHaveAttribute('href', '#start')
})

test('the photo of pills is decoration, so screen readers skip it', () => {
  const { container } = render(<Hero />)
  const photo = container.querySelector('img')
  expect(photo).not.toBeNull()
  expect(photo).toHaveAttribute('alt', '')
})
