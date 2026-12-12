import { afterEach, beforeEach, expect, test } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ReceiveShare from './ReceiveShare'
import { buildGroupShare } from '../backup'
import { CONTACTS_KEY, SAMPLE_BOOK, loadBook } from '../contacts'
import { sealShare } from '../shareCode'

async function arriveWithLink(code = 'ABCD2345') {
  const share = buildGroupShare(SAMPLE_BOOK, 'Site 001 team', { sharedBy: 'Dulce Ramírez' })
  const token = await sealShare(share, code, { iterations: 1000 })
  window.history.replaceState(null, '', `/app/#share=${token}`)
}

beforeEach(() => localStorage.clear())
afterEach(() => window.history.replaceState(null, '', '/'))

test('without a shared link it shows nothing', () => {
  const { container } = render(<ReceiveShare />)
  expect(container).toBeEmptyDOMElement()
})

test('with a shared link it asks for the code, then saves the group to Contacts', async () => {
  const user = userEvent.setup()
  await arriveWithLink()
  render(<ReceiveShare />)
  const dialog = screen.getByRole('dialog', { name: /contacts shared with you/i })
  expect(dialog).toBeInTheDocument()

  await user.type(screen.getByRole('textbox', { name: /code/i }), 'abcd-2345')
  await user.click(screen.getByRole('button', { name: /^open$/i }))

  await waitFor(() => expect(screen.getByRole('status'))
    .toHaveTextContent('2 new contacts and the group “Site 001 team” saved to Contacts, shared by Dulce Ramírez.'))
  expect(loadBook().contacts).toHaveLength(2)
  expect(loadBook().groups[0].name).toBe('Site 001 team')
  expect(window.location.hash).toBe('') // the link is cleaned from the address bar
})

test('a wrong code says so and saves nothing', async () => {
  const user = userEvent.setup()
  await arriveWithLink()
  render(<ReceiveShare />)
  await user.type(screen.getByRole('textbox', { name: /code/i }), 'ZZZZ9999')
  await user.click(screen.getByRole('button', { name: /^open$/i }))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/does not match/i))
  expect(localStorage.getItem(CONTACTS_KEY)).toBeNull()
})

test('"Not now" closes it, forgets the link and saves nothing', async () => {
  const user = userEvent.setup()
  await arriveWithLink()
  render(<ReceiveShare />)
  await user.click(screen.getByRole('button', { name: /not now/i }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(window.location.hash).toBe('')
  expect(localStorage.getItem(CONTACTS_KEY)).toBeNull()
})
