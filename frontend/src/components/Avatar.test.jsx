import { expect, test } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import Avatar, { FACES } from './Avatar'

test('without a chosen face, shows the generic avatar and loads nothing', () => {
  const { container } = render(<Avatar />)
  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  expect(container.querySelector('svg')).not.toBeNull()
  expect(container.querySelector('img')).toBeNull()
})

test('a chosen face is generated in the browser as a data: image', async () => {
  const { container } = render(<Avatar seed="face-26" />)
  await waitFor(() => expect(container.querySelector('img')).not.toBeNull())
  expect(container.querySelector('img').getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
})

test('the same face is always the same picture, and different faces differ', async () => {
  render(
    <>
      <span data-testid="a"><Avatar seed="face-26" /></span>
      <span data-testid="b"><Avatar seed="face-26" /></span>
      <span data-testid="c"><Avatar seed="face-30" /></span>
    </>,
  )
  const src = (id) => screen.getByTestId(id).querySelector('img')?.getAttribute('src')
  await waitFor(() => expect(src('c')).toBeTruthy())
  expect(src('a')).toBe(src('b'))
  expect(src('a')).not.toBe(src('c'))
})

test('there is a fixed set of faces to choose from', () => {
  expect(FACES.length).toBeGreaterThanOrEqual(16)
  expect(new Set(FACES).size).toBe(FACES.length)
})
