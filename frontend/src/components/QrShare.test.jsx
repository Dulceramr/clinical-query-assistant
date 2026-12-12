import { expect, test, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import QrShare from './QrShare'
import { SAMPLE_BOOK, addContacts, addGroup } from '../contacts'
import { normalizeShareCode, openShare, readShareToken } from '../shareCode'

const base = 'https://example.org/app/'
const fast = { iterations: 1000 }

test('shows a QR code and the code to say out loud, and the link opens with that code', async () => {
  const user = userEvent.setup()
  render(<QrShare book={SAMPLE_BOOK} groupName="Site 001 team" sharedBy="Dulce" base={base} sealOptions={fast} onClose={() => {}} />)

  expect(await screen.findByRole('img', { name: /qr code to share site 001 team/i })).toBeInTheDocument()
  const code = screen.getByTestId('share-code').textContent
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
  expect(screen.getByText(/say the code out loud|tell .* the code/i)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: /copy link/i }))
  const link = await navigator.clipboard.readText()
  expect(link.startsWith(`${base}#share=`)).toBe(true)
  expect(link).not.toContain(code.replace('-', ''))
  const opened = await openShare(readShareToken(link.slice(base.length)), normalizeShareCode(code))
  expect(opened.book.groups[0].name).toBe('Site 001 team')
  expect(opened.sharedBy).toBe('Dulce')
})

test('a group too big for a QR code says to send it as a file instead', async () => {
  const people = Array.from({ length: 60 }, (_, i) => ({
    name: `Person ${i} ${Math.random().toString(36).slice(2)}`,
    email: `p${i}.${Math.random().toString(36).slice(2)}@site${i}.example.org`,
    role: 'Other',
  }))
  const book = addGroup(addContacts(SAMPLE_BOOK, people), 'Big', people.map((p) => p.email))
  render(<QrShare book={book} groupName="Big" base={base} sealOptions={fast} onClose={() => {}} />)
  expect(await screen.findByText(/too big for a qr code/i)).toBeInTheDocument()
  expect(screen.queryByRole('img', { name: /qr code/i })).not.toBeInTheDocument()
})

test('can be closed', async () => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  render(<QrShare book={SAMPLE_BOOK} groupName="Site 001 team" base={base} sealOptions={fast} onClose={onClose} />)
  await screen.findByRole('img', { name: /qr code/i })
  await user.click(screen.getByRole('button', { name: /close/i }))
  expect(onClose).toHaveBeenCalled()
})
