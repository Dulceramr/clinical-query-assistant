import { expect, test } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import Avatar, { DEFAULT_FACE, FACES } from './Avatar'

test('without a chosen face, shows the same neutral default face for everyone', async () => {
  const { container } = render(
    <>
      <span data-testid="a"><Avatar /></span>
      <span data-testid="b"><Avatar seed={DEFAULT_FACE} /></span>
    </>,
  )
  expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull()
  const src = (id) => screen.getByTestId(id).querySelector('img')?.getAttribute('src')
  await waitFor(() => expect(src('a')).toBeTruthy())
  expect(src('a')).toBe(src('b'))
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
