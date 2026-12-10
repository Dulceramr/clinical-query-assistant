import { expect, test, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ContactsManager from './ContactsManager'
import { EMPTY_BOOK, SAMPLE_BOOK } from '../contacts'

function Harness({ initial = EMPTY_BOOK, spy = () => {} }) {
  const [book, setBook] = useState(initial)
  return <ContactsManager book={book} onChange={(next) => { setBook(next); spy(next) }} />
}

test('with no contacts, offers fictional example contacts to try it', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  expect(screen.getByText(/no contacts yet/i)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /add example contacts/i }))
  expect(within(screen.getByRole('list', { name: /^contacts$/i })).getAllByRole('listitem')).toHaveLength(3)
  expect(within(screen.getByRole('list', { name: /groups/i })).getByText(/site 001 team/i)).toBeInTheDocument()
})

test('adds one contact with name, email and role', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const form = screen.getByRole('form', { name: /add a contact/i })
  await user.type(within(form).getByRole('textbox', { name: /name/i }), 'Ana López')
  await user.type(within(form).getByRole('textbox', { name: /email/i }), 'ana@site001.example.org')
  await user.selectOptions(within(form).getByRole('combobox', { name: /role/i }), 'Site coordinator')
  await user.click(within(form).getByRole('button', { name: /add contact/i }))

  const item = within(screen.getByRole('list', { name: /^contacts$/i })).getByRole('listitem')
  expect(item).toHaveTextContent('Ana López')
  expect(item).toHaveTextContent('ana@site001.example.org')
  expect(item).toHaveTextContent('Site coordinator')
  expect(within(form).getByRole('textbox', { name: /email/i })).toHaveValue('')
})

test('an invalid email is not added and says why', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  render(<Harness spy={spy} />)
  const form = screen.getByRole('form', { name: /add a contact/i })
  await user.type(within(form).getByRole('textbox', { name: /email/i }), 'ana at site')
  await user.click(within(form).getByRole('button', { name: /add contact/i }))
  expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i)
  expect(spy).not.toHaveBeenCalled()
})

test('pastes the To line of an old email and saves those people as a group', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const form = screen.getByRole('form', { name: /paste recipients/i })
  await user.click(within(form).getByRole('textbox', { name: /recipients line/i }))
  await user.paste('"Ruiz, Luis" <luis@site001.example.org>; Ana López <ana@site001.example.org>')
  await user.type(within(form).getByRole('textbox', { name: /group name/i }), 'Site 001 team')
  await user.click(within(form).getByRole('button', { name: /import/i }))

  expect(screen.getByRole('status')).toHaveTextContent(/2 contacts added.*site 001 team/i)
  expect(within(screen.getByRole('list', { name: /^contacts$/i })).getAllByRole('listitem')).toHaveLength(2)
  const group = within(screen.getByRole('list', { name: /groups/i })).getByRole('listitem')
  expect(group).toHaveTextContent('Site 001 team')
  expect(group).toHaveTextContent('Ruiz, Luis')
  expect(group).toHaveTextContent('Ana López')
})

test('a pasted line with no email addresses says so', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const form = screen.getByRole('form', { name: /paste recipients/i })
  await user.type(within(form).getByRole('textbox', { name: /recipients line/i }), 'hello world')
  await user.click(within(form).getByRole('button', { name: /import/i }))
  expect(screen.getByRole('alert')).toHaveTextContent(/no email addresses/i)
})

test('removes contacts and groups', async () => {
  const user = userEvent.setup()
  render(<Harness initial={SAMPLE_BOOK} />)
  await user.click(screen.getByRole('button', { name: /remove contact dr\. sofía mena/i }))
  expect(within(screen.getByRole('list', { name: /^contacts$/i })).getAllByRole('listitem')).toHaveLength(2)
  await user.click(screen.getByRole('button', { name: /remove group site 001 team/i }))
  expect(screen.queryByRole('list', { name: /groups/i })).not.toBeInTheDocument()
})

test('a new contact gets the generic avatar; "Customize" lets you choose a face', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const form = screen.getByRole('form', { name: /add a contact/i })
  expect(within(form).queryByRole('group', { name: /choose a face/i })).not.toBeInTheDocument()

  await user.click(within(form).getByRole('button', { name: /customize avatar/i }))
  const faces = within(form).getByRole('group', { name: /choose a face/i })
  const options = within(faces).getAllByRole('button', { name: /^face \d+$/i })
  expect(options.length).toBe(8)
  await user.click(options[2])
  expect(options[2]).toHaveAttribute('aria-pressed', 'true')

  await user.click(within(faces).getByRole('button', { name: /more faces/i }))
  expect(within(faces).getAllByRole('button', { name: /^face \d+$/i })[0]).toHaveAccessibleName('Face 9')

  await user.type(within(form).getByRole('textbox', { name: /email/i }), 'ana@site001.example.org')
  await user.click(within(form).getByRole('button', { name: /add contact/i }))
  const item = within(screen.getByRole('list', { name: /^contacts$/i })).getByRole('listitem')
  await waitFor(() => expect(item.querySelector('img[src^="data:image/svg+xml"]')).not.toBeNull())
})

test('without customizing, the contact keeps the generic avatar', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  render(<Harness spy={spy} />)
  const form = screen.getByRole('form', { name: /add a contact/i })
  await user.type(within(form).getByRole('textbox', { name: /email/i }), 'ana@site001.example.org')
  await user.click(within(form).getByRole('button', { name: /add contact/i }))
  expect(spy.mock.lastCall[0].contacts[0].avatar).toBeNull()
  const item = within(screen.getByRole('list', { name: /^contacts$/i })).getByRole('listitem')
  expect(item.querySelector('img')).toBeNull()
})

test('an existing contact can change face or go back to generic', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  render(<Harness initial={SAMPLE_BOOK} spy={spy} />)
  const ana = within(screen.getByRole('list', { name: /^contacts$/i })).getAllByRole('listitem')[0]
  await user.click(within(ana).getByRole('button', { name: /change face for ana lópez/i }))
  await user.click(within(ana).getByRole('button', { name: /use generic/i }))
  expect(spy.mock.lastCall[0].contacts[0].avatar).toBeNull()
})

test('the contacts section has a decorative picture of several faces together', () => {
  render(<Harness />)
  const crowd = screen.getByTestId('faces-crowd')
  expect(crowd).toHaveAttribute('aria-hidden', 'true')
  expect(crowd.children.length).toBeGreaterThanOrEqual(5)
})
