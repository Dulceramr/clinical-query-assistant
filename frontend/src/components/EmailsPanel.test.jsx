import { beforeEach, expect, test } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import EmailsPanel from './EmailsPanel'
import { SIGNATURE_KEY } from '../signature'
import demoResponse from '../demo/demoResponse.json'
import { buildBackup } from '../backup'
import { SAMPLE_BOOK } from '../contacts'

const TODAY = new Date(2026, 11, 10)
const props = { patients: demoResponse.patients, vitalRanges: demoResponse.vital_ranges, today: TODAY }

beforeEach(() => localStorage.clear())

async function openFollowUp(user) {
  await user.click(screen.getByRole('button', { name: /site follow-up email/i }))
  return screen.getByRole('region', { name: /site follow-up email/i })
}

test('the emails are closed until the CRA opens one', () => {
  render(<EmailsPanel {...props} />)
  expect(screen.getByRole('heading', { name: /emails ready to copy/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /site follow-up email/i })).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('button', { name: /escalation to the medical monitor/i })).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('region', { name: /site follow-up email/i })).not.toBeInTheDocument()
})

test('opens like a new message: To, Cc, subject and body, all editable', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  const email = await openFollowUp(user)

  expect(within(email).getByRole('textbox', { name: /^to$/i })).toHaveValue('')
  expect(within(email).getByRole('textbox', { name: /^cc$/i })).toHaveValue('')
  expect(within(email).getByRole('textbox', { name: /subject/i })).toHaveValue(
    'DEMO-001 · Site 001 · Open data queries (8 patients) · response due 17 Dec 2026',
  )
  expect(within(email).getByRole('textbox', { name: /body/i }).value).toMatch(/^Dear \[Site coordinator name\],/)
  expect(within(email).queryByRole('link')).not.toBeInTheDocument() // copy and paste, no email app
})

test('copy buttons for empty recipients are disabled', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  const email = await openFollowUp(user)
  expect(within(email).getByRole('button', { name: /copy to recipients/i })).toBeDisabled()
})

test('copies what the CRA edited, and can go back to the template', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  const email = await openFollowUp(user)
  const body = within(email).getByRole('textbox', { name: /body/i })

  await user.clear(body)
  await user.type(body, 'Hi Ana, a few items for Site 001.')
  await user.click(within(email).getByRole('button', { name: /copy body/i }))
  expect(await navigator.clipboard.readText()).toBe('Hi Ana, a few items for Site 001.')

  await user.click(within(email).getByRole('button', { name: /reset to template/i }))
  expect(body.value).toMatch(/^Dear \[Site coordinator name\],/)
})

test('the signature form fills in who sends the email, and is remembered', async () => {
  const user = userEvent.setup()
  const { unmount } = render(<EmailsPanel {...props} />)
  const email = await openFollowUp(user)

  await user.click(screen.getByRole('button', { name: /your signature/i }))
  const form = screen.getByRole('group', { name: /your signature/i })
  await user.type(within(form).getByRole('textbox', { name: /name/i }), 'Dulce Ramírez')
  await user.type(within(form).getByRole('textbox', { name: /company/i }), 'Acme CRO')

  const body = within(email).getByRole('textbox', { name: /body/i }).value
  expect(body).toContain('Kind regards,\nDulce Ramírez\nClinical Research Associate\nAcme CRO')
  expect(JSON.parse(localStorage.getItem(SIGNATURE_KEY)).name).toBe('Dulce Ramírez')

  unmount()
  render(<EmailsPanel {...props} />)
  const again = await openFollowUp(user)
  expect(within(again).getByRole('textbox', { name: /body/i }).value).toContain('Dulce Ramírez')
})

test('the escalation email lists critical values for the medical monitor', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  await user.click(screen.getByRole('button', { name: /escalation to the medical monitor/i }))

  const email = screen.getByRole('region', { name: /escalation to the medical monitor/i })
  expect(within(email).getByRole('textbox', { name: /subject/i }).value).toMatch(/^URGENT/)
  expect(within(email).getByRole('textbox', { name: /body/i }).value).toMatch(/Systolic BP 210 mmHg/)
})

test('without critical values there is no escalation email', () => {
  const noCritical = demoResponse.patients.filter((p) => p.patient_id !== 'P005')
  render(<EmailsPanel {...props} patients={noCritical} />)
  expect(screen.queryByRole('button', { name: /escalation/i })).not.toBeInTheDocument()
  expect(screen.getByText(/no critical values to escalate/i)).toBeInTheDocument()
})

test('shows nothing when every patient is clean', () => {
  const clean = demoResponse.patients.filter((p) => p.issues.length === 0)
  const { container } = render(<EmailsPanel {...props} patients={clean} />)
  expect(container).toBeEmptyDOMElement()
})

test('without contacts there is nothing to pick', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  const email = await openFollowUp(user)
  expect(within(email).queryByRole('combobox')).not.toBeInTheDocument()
})

const recipients = (email, field) => within(within(email).getByRole('list', { name: new RegExp(`^${field} recipients$`, 'i') }))
  .queryAllByRole('listitem').map((li) => li.textContent.replace('×', ''))

test('typed addresses become recipients; subject and body are copied separately', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  const email = await openFollowUp(user)

  await user.type(within(email).getByRole('textbox', { name: /^to$/i }), 'coordinator@site001.example{Enter}')
  expect(within(email).getByRole('textbox', { name: /^to$/i })).toHaveValue('')
  expect(recipients(email, 'To')).toEqual(['coordinator@site001.example'])
  await user.click(within(email).getByRole('button', { name: /copy to recipients/i }))
  expect(await navigator.clipboard.readText()).toBe('coordinator@site001.example')

  await user.type(within(email).getByRole('textbox', { name: /^cc$/i }), 'pi@site001.example,')
  await user.click(within(email).getByRole('button', { name: /copy cc recipients/i }))
  expect(await navigator.clipboard.readText()).toBe('pi@site001.example')

  await user.click(within(email).getByRole('button', { name: /copy subject/i }))
  expect(await navigator.clipboard.readText()).toMatch(/^DEMO-001 · Site 001/)
  expect(within(email).getByRole('button', { name: /copy subject/i })).toHaveTextContent(/copied/i)

  await user.click(within(email).getByRole('button', { name: /copy body/i }))
  expect(await navigator.clipboard.readText()).toMatch(/^Dear \[Site coordinator name\],/)
})

test('a typed address that is not valid stays in the box and says why', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  const email = await openFollowUp(user)
  const to = within(email).getByRole('textbox', { name: /^to$/i })
  await user.type(to, 'ana at site{Enter}')
  expect(to).toHaveValue('ana at site')
  expect(to).toHaveAttribute('aria-invalid', 'true')
  expect(recipients(email, 'To')).toEqual([])
})

test('recipients are kept when switching between the two emails', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  const email = await openFollowUp(user)
  await user.type(within(email).getByRole('textbox', { name: /^to$/i }), 'ana@site001.example{Enter}')

  await user.click(screen.getByRole('button', { name: /escalation to the medical monitor/i }))
  await user.click(screen.getByRole('button', { name: /site follow-up email/i }))
  expect(recipients(screen.getByRole('region', { name: /site follow-up email/i }), 'To')).toEqual(['ana@site001.example'])
})

async function withExampleContacts(user) {
  const view = render(<EmailsPanel {...props} />)
  await user.click(screen.getByRole('button', { name: /^contacts$/i }))
  await user.click(screen.getByRole('button', { name: /add example contacts/i }))
  view.unmount()
  render(<EmailsPanel {...props} />) // after a reload: contacts are remembered
  return openFollowUp(user)
}

test('a group fills To with one chip per person, and copies them ready to paste', async () => {
  const user = userEvent.setup()
  const email = await withExampleContacts(user)
  await user.selectOptions(within(email).getByRole('combobox', { name: /add to to/i }), 'Site 001 team')
  expect(recipients(email, 'To')).toEqual(['Ana López', 'Dr. Luis Ruiz'])

  await user.click(within(email).getByRole('button', { name: /copy to recipients/i }))
  expect(await navigator.clipboard.readText()).toBe(
    'Ana López <ana.lopez@site001.example.org>, Dr. Luis Ruiz <luis.ruiz@site001.example.org>',
  )
})

test('one person can be taken out of this email only, without touching the group', async () => {
  const user = userEvent.setup()
  const email = await withExampleContacts(user)
  await user.selectOptions(within(email).getByRole('combobox', { name: /add to to/i }), 'Site 001 team')
  await user.click(within(email).getByRole('button', { name: /remove dr\. luis ruiz from to/i }))
  expect(recipients(email, 'To')).toEqual(['Ana López'])

  await user.click(screen.getByRole('button', { name: /^contacts$/i }))
  expect(within(screen.getByRole('list', { name: /groups/i })).getByRole('listitem')).toHaveTextContent('Dr. Luis Ruiz')
})

test('picking someone who is already there says so instead of repeating them', async () => {
  const user = userEvent.setup()
  const email = await withExampleContacts(user)
  await user.selectOptions(within(email).getByRole('combobox', { name: /add to to/i }), 'Site 001 team')
  await user.selectOptions(within(email).getByRole('combobox', { name: /add to to/i }), 'Ana López')
  expect(recipients(email, 'To')).toEqual(['Ana López', 'Dr. Luis Ruiz'])
  expect(within(email).getByRole('status')).toHaveTextContent(/ana lópez is already in to/i)

  await user.selectOptions(within(email).getByRole('combobox', { name: /add to cc/i }), 'Dr. Sofía Mena')
  expect(recipients(email, 'Cc')).toEqual(['Dr. Sofía Mena'])
})

test('a backup from another device brings the contacts and the signature into the emails', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  await user.click(screen.getByRole('button', { name: /contacts/i }))
  const backup = buildBackup(SAMPLE_BOOK, { name: 'Dulce Ramírez', role: 'CRA', company: '', phone: '', email: '' })
  const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' })
  await user.upload(screen.getByLabelText(/import from a file/i), file)
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/3 new contacts/))

  const email = await openFollowUp(user)
  expect(within(email).getByRole('textbox', { name: /^body$/i }).value).toMatch(/Kind regards,\nDulce Ramírez\nCRA/)
  expect(JSON.parse(localStorage.getItem(SIGNATURE_KEY)).name).toBe('Dulce Ramírez')
})
