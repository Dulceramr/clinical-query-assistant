import { expect, test } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import Avatar, { initials } from './Avatar'

test('initials skip titles like "Dr."', () => {
  expect(initials('Dr. Luis Ruiz', 'luis@x.example.org')).toBe('LR')
  expect(initials('Ana', 'ana@x.example.org')).toBe('A')
  expect(initials('', 'pi@site.example.org')).toBe('P')
})

test('shows initials right away, then the illustrated face, made in the browser', async () => {
  const { container } = render(<Avatar name="Ana López" email="ana@site001.example.org" />)
  const avatar = container.firstChild
  expect(avatar).toHaveAttribute('aria-hidden', 'true') // the name is written next to it
  expect(avatar).toHaveTextContent('AL')

  await waitFor(() => expect(container.querySelector('img')).not.toBeNull())
  // A data: URL: the image is generated here, nothing is requested from another server.
  expect(container.querySelector('img').getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
})

test('the same person always gets the same face, and different people different ones', async () => {
  render(
    <>
      <span data-testid="a"><Avatar name="Ana" email="ana@site001.example.org" /></span>
      <span data-testid="b"><Avatar name="Ana L." email="ANA@site001.example.org" /></span>
      <span data-testid="c"><Avatar name="Luis" email="luis@site001.example.org" /></span>
    </>,
  )
  const src = (id) => screen.getByTestId(id).querySelector('img')?.getAttribute('src')
  await waitFor(() => expect(src('c')).toBeTruthy())
  expect(src('a')).toBe(src('b'))
  expect(src('a')).not.toBe(src('c'))
})
