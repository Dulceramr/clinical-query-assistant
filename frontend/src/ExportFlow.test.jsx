// Export from the user's point of view: click the button, get a CSV file.
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import demoResponse from './demo/demoResponse.json'

let downloaded

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
    ok: true, status: 200, json: () => Promise.resolve(demoResponse),
  })))
  downloaded = null
  // jsdom cannot download files: capture the file instead.
  URL.createObjectURL = vi.fn((blob) => { downloaded = blob; return 'blob:report' })
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => vi.unstubAllGlobals())

async function loadDemo(user) {
  render(<App />)
  await user.click(screen.getByRole('button', { name: /try with sample data/i }))
  await screen.findByRole('table', { name: /patients/i })
}

const lines = async () => (await downloaded.text()).split('\r\n').filter(Boolean)

test('exports every patient', async () => {
  const user = userEvent.setup()
  await loadDemo(user)

  await user.click(screen.getByRole('button', { name: /export csv/i }))

  expect(downloaded.type).toBe('text/csv;charset=utf-8')
  const content = await lines()
  expect(content[0]).toContain('Patient ID')
  expect(content.some((l) => l.includes('P010'))).toBe(true)
})

test('exports only the patients in the current filter', async () => {
  const user = userEvent.setup()
  await loadDemo(user)

  await user.click(screen.getByRole('button', { name: /missing data/i }))
  await user.click(screen.getByRole('button', { name: /export csv/i }))

  const rows = (await lines()).slice(1)
  expect(rows).toHaveLength(2)                       // P007 has 2 issues
  expect(rows.every((l) => l.includes('P007'))).toBe(true)
})

test('the button says how many patients will be exported', async () => {
  const user = userEvent.setup()
  await loadDemo(user)
  await user.click(screen.getByRole('button', { name: /missing data/i }))

  expect(screen.getByRole('button', { name: /export csv/i })).toHaveTextContent('1 patient')
})

test('AI drafts are included in the export', async () => {
  const draft = { row: 7, patient_id: 'P007', query: 'Please provide the temperature for P007.' }
  vi.stubGlobal('fetch', vi.fn((url) => Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(url.endsWith('/api/draft-queries')
      ? { summary: 'Summary.', queries: [draft], model: 'test' }
      : demoResponse),
  })))
  const user = userEvent.setup()
  await loadDemo(user)
  await user.click(screen.getByRole('button', { name: /draft query for P007 .* with ai/i }))
  await screen.findByText(draft.query, { exact: false })

  await user.click(screen.getByRole('button', { name: /export csv/i }))

  const p007 = (await lines()).filter((l) => l.startsWith('7,P007'))
  expect(p007).toHaveLength(2)
  expect(p007.every((l) => l.includes(draft.query))).toBe(true)
})
