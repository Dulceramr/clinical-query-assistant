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

test('the photos are decoration, so screen readers skip them', () => {
  const { container } = render(<Hero />)
  const photos = container.querySelectorAll('img')
  expect(photos.length).toBeGreaterThan(0)
  photos.forEach((photo) => expect(photo).toHaveAttribute('alt', ''))
})

test('three cards carry a real photo: the magnifier, the envelope and the table of numbers', () => {
  render(<Hero />)
  const cards = within(screen.getByRole('list', { name: /what it does/i })).getAllByRole('listitem')
  const photoIn = (card) => card.querySelector('img')?.getAttribute('src') ?? ''
  expect(photoIn(cards[0])).toMatch(/magnifier-pills/)
  expect(photoIn(cards[2])).toMatch(/envelope/)
  expect(photoIn(cards[3])).toMatch(/number-table/)
})
