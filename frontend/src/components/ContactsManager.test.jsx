import { afterEach, expect, test, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ContactsManager from './ContactsManager'
import { EMPTY_BOOK, SAMPLE_BOOK } from '../contacts'
import { buildBackup, buildGroupShare } from '../backup'
import { DEFAULT_SIGNATURE } from '../signature'

function Harness({ initial = EMPTY_BOOK, spy = () => {}, signature, onSignatureChange }) {
  const [book, setBook] = useState(initial)
  return (
    <ContactsManager
      book={book}
      onChange={(next) => { setBook(next); spy(next) }}
      signature={signature}
      onSignatureChange={onSignatureChange}
    />
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  delete navigator.share
  delete navigator.canShare
})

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

test('a new contact gets the default avatar; "Customize" lets you choose a face', async () => {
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

test('without customizing, the contact keeps the default avatar', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  render(<Harness spy={spy} />)
  const form = screen.getByRole('form', { name: /add a contact/i })
  await user.type(within(form).getByRole('textbox', { name: /email/i }), 'ana@site001.example.org')
  await user.click(within(form).getByRole('button', { name: /add contact/i }))
  expect(spy.mock.lastCall[0].contacts[0].avatar).toBeNull()
})

test('a saved contact can be edited: name, email, role and face', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  render(<Harness initial={SAMPLE_BOOK} spy={spy} />)
  const ana = within(screen.getByRole('list', { name: /^contacts$/i })).getAllByRole('listitem')[0]
  await user.click(within(ana).getByRole('button', { name: /edit contact ana lópez/i }))

  const form = within(ana).getByRole('form', { name: /edit ana lópez/i })
  const name = within(form).getByRole('textbox', { name: /name/i })
  await user.clear(name)
  await user.type(name, 'Ana L. Ortiz')
  await user.selectOptions(within(form).getByRole('combobox', { name: /role/i }), 'Principal investigator')
  await user.click(within(form).getByRole('button', { name: /customize avatar/i }))
  await user.click(within(form).getByRole('button', { name: /use default/i }))
  await user.click(within(form).getByRole('button', { name: /save/i }))

  expect(spy.mock.lastCall[0].contacts[0]).toMatchObject({
    name: 'Ana L. Ortiz', role: 'Principal investigator', avatar: null, email: 'ana.lopez@site001.example.org',
  })
  expect(within(screen.getByRole('list', { name: /^contacts$/i })).getAllByRole('listitem')[0]).toHaveTextContent('Ana L. Ortiz')
})

test('editing can be cancelled, and a bad or repeated email is refused', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  render(<Harness initial={SAMPLE_BOOK} spy={spy} />)
  const ana = within(screen.getByRole('list', { name: /^contacts$/i })).getAllByRole('listitem')[0]
  await user.click(within(ana).getByRole('button', { name: /edit contact ana lópez/i }))
  const form = within(ana).getByRole('form', { name: /edit ana lópez/i })
  const email = within(form).getByRole('textbox', { name: /email/i })

  await user.clear(email)
  await user.type(email, 'luis.ruiz@site001.example.org')
  await user.click(within(form).getByRole('button', { name: /save/i }))
  expect(within(form).getByRole('alert')).toHaveTextContent(/already/i)

  await user.clear(email)
  await user.type(email, 'not an email')
  await user.click(within(form).getByRole('button', { name: /save/i }))
  expect(within(form).getByRole('alert')).toHaveTextContent(/valid email/i)

  await user.click(within(form).getByRole('button', { name: /cancel/i }))
  expect(spy).not.toHaveBeenCalled()
  expect(within(ana).queryByRole('form')).not.toBeInTheDocument()
})

test('the contacts section has a decorative picture of several faces together', () => {
  render(<Harness />)
  const crowd = screen.getByTestId('faces-crowd')
  expect(crowd).toHaveAttribute('aria-hidden', 'true')
  expect(crowd.children.length).toBeGreaterThanOrEqual(5)
})

const backupFile = (data, name = 'contacts.json') =>
  new File([typeof data === 'string' ? data : JSON.stringify(data)], name, { type: 'application/json' })

test('"Send to another device" opens the share menu (AirDrop, email…) with a backup file', async () => {
  const user = userEvent.setup()
  navigator.canShare = vi.fn(() => true)
  navigator.share = vi.fn(() => Promise.resolve())
  render(<Harness initial={SAMPLE_BOOK} signature={{ ...DEFAULT_SIGNATURE, name: 'Dulce' }} />)
  await user.click(screen.getByRole('button', { name: /send to another device/i }))

  expect(navigator.share).toHaveBeenCalledTimes(1)
  const [file] = navigator.share.mock.calls[0][0].files
  expect(file.name).toMatch(/^clinical-query-assistant-contacts-\d{4}-\d{2}-\d{2}\.json$/)
  const data = JSON.parse(await file.text())
  expect(data.contacts).toHaveLength(3)
  expect(data.signature.name).toBe('Dulce')
})

test('closing the share menu without sending is not an error', async () => {
  const user = userEvent.setup()
  navigator.canShare = vi.fn(() => true)
  navigator.share = vi.fn(() => Promise.reject(new DOMException('cancelled', 'AbortError')))
  render(<Harness initial={SAMPLE_BOOK} />)
  await user.click(screen.getByRole('button', { name: /send to another device/i }))
  await waitFor(() => expect(navigator.share).toHaveBeenCalled())
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('without a share menu, the backup is downloaded and it says what to do next', async () => {
  const user = userEvent.setup()
  URL.createObjectURL = vi.fn(() => 'blob:backup')
  URL.revokeObjectURL = vi.fn()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  render(<Harness initial={SAMPLE_BOOK} />)
  await user.click(screen.getByRole('button', { name: /send to another device/i }))

  expect(click).toHaveBeenCalledTimes(1)
  expect(click.mock.contexts[0].download).toMatch(/\.json$/)
  expect(screen.getByRole('status')).toHaveTextContent(/downloaded.*import/i)
})

test('there is nothing to send while there are no contacts', () => {
  render(<Harness />)
  expect(screen.getByRole('button', { name: /send to another device/i })).toBeDisabled()
})

test('imports a backup file: adds the new contacts and groups, without repeats', async () => {
  const user = userEvent.setup()
  const mine = { contacts: [SAMPLE_BOOK.contacts[0]], groups: [] }
  render(<Harness initial={mine} />)
  await user.upload(screen.getByLabelText(/import from a file/i), backupFile(buildBackup(SAMPLE_BOOK)))

  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('2 new contacts and 1 group imported.'))
  expect(within(screen.getByRole('list', { name: /^contacts$/i })).getAllByRole('listitem')).toHaveLength(3)
  expect(within(screen.getByRole('list', { name: /groups/i })).getByText(/site 001 team/i)).toBeInTheDocument()
})

test('the signature in the file is used only if you have not written yours', async () => {
  const user = userEvent.setup()
  const fromFile = { ...DEFAULT_SIGNATURE, name: 'Dulce Ramírez' }
  const onSignatureChange = vi.fn()

  const { unmount } = render(<Harness signature={DEFAULT_SIGNATURE} onSignatureChange={onSignatureChange} />)
  await user.upload(screen.getByLabelText(/import from a file/i), backupFile(buildBackup(SAMPLE_BOOK, fromFile)))
  await waitFor(() => expect(onSignatureChange).toHaveBeenCalledWith(fromFile))
  expect(screen.getByRole('status')).toHaveTextContent(/signature/i)
  unmount()

  onSignatureChange.mockClear()
  render(<Harness signature={{ ...DEFAULT_SIGNATURE, name: 'Someone else' }} onSignatureChange={onSignatureChange} />)
  await user.upload(screen.getByLabelText(/import from a file/i), backupFile(buildBackup(SAMPLE_BOOK, fromFile)))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/imported/i))
  expect(onSignatureChange).not.toHaveBeenCalled()
})

test('a file that is not one of our backups is rejected and nothing changes', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  render(<Harness spy={spy} />)
  await user.upload(screen.getByLabelText(/import from a file/i), backupFile('{"hello": "world"}'))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/not a contacts backup/i))
  expect(spy).not.toHaveBeenCalled()
})

test('a huge file is rejected before reading it', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  render(<Harness spy={spy} />)
  await user.upload(screen.getByLabelText(/import from a file/i), backupFile('x'.repeat(1_100_000)))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/too big/i))
  expect(spy).not.toHaveBeenCalled()
})

test('each group can be shared with a teammate: only its people, never your signature', async () => {
  const user = userEvent.setup()
  navigator.canShare = vi.fn(() => true)
  navigator.share = vi.fn(() => Promise.resolve())
  render(<Harness initial={SAMPLE_BOOK} signature={{ ...DEFAULT_SIGNATURE, name: 'Dulce Ramírez', phone: '555' }} />)
  await user.click(screen.getByRole('button', { name: 'Share group Site 001 team' }))

  const [file] = navigator.share.mock.calls[0][0].files
  expect(file.name).toMatch(/^clinical-query-assistant-group-site-001-team-/)
  const data = JSON.parse(await file.text())
  expect(data.contacts.map((c) => c.name)).toEqual(['Ana López', 'Dr. Luis Ruiz'])
  expect(data.groups.map((g) => g.name)).toEqual(['Site 001 team'])
  expect(data.signature).toBeUndefined()
  expect(data.sharedBy).toBe('Dulce Ramírez')
})

test('a shared group says who shared it when imported, and does not touch your signature', async () => {
  const user = userEvent.setup()
  const onSignatureChange = vi.fn()
  const share = buildGroupShare(SAMPLE_BOOK, 'Site 001 team', { sharedBy: 'Dulce Ramírez' })
  render(<Harness signature={DEFAULT_SIGNATURE} onSignatureChange={onSignatureChange} />)
  await user.upload(screen.getByLabelText(/import from a file/i), backupFile(share))

  await waitFor(() => expect(screen.getByRole('status'))
    .toHaveTextContent('2 new contacts and 1 group imported, shared by Dulce Ramírez.'))
  expect(onSignatureChange).not.toHaveBeenCalled()
})

test('each group can also be shared with a QR code', async () => {
  const user = userEvent.setup()
  render(<Harness initial={SAMPLE_BOOK} />)
  await user.click(screen.getByRole('button', { name: 'QR code for group Site 001 team' }))
  expect(await screen.findByRole('img', { name: /qr code to share site 001 team/i }, { timeout: 5000 })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /close/i }))
  expect(screen.queryByRole('img', { name: /qr code/i })).not.toBeInTheDocument()
}, 10_000)
