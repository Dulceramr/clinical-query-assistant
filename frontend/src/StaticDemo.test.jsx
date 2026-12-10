// The online demo (GitHub Pages): no backend, so it shows saved sample results.
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { STORAGE_KEY } from './storage'
import demoResponse from './demo/demoResponse.json'

let fetchMock

beforeEach(() => {
  localStorage.clear()
  vi.stubEnv('VITE_STATIC_DEMO', 'true')
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function loadDemo(user) {
  await user.click(screen.getByRole('button', { name: /try with sample data/i }))
  return screen.findByRole('table', { name: /patients/i })
}

test('explains that this is an online demo and how to run the full app', () => {
  render(<App />)
  const notice = screen.getByRole('note', { name: /online demo/i })
  expect(within(notice).getByRole('link', { name: /run it locally/i }))
    .toHaveAttribute('href', expect.stringContaining('github.com'))
})

test('hides the features that need the backend', () => {
  render(<App />)
  expect(screen.queryByLabelText(/upload a csv file/i)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /customize ranges/i })).not.toBeInTheDocument()
})

test('loads the sample results without calling a server', async () => {
  const user = userEvent.setup()
  render(<App />)

  const table = await loadDemo(user)

  expect(within(table).getAllByRole('row')).toHaveLength(demoResponse.patients.length + 1)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('filters, details and export still work', async () => {
  const user = userEvent.setup()
  render(<App />)
  await loadDemo(user)

  await user.click(screen.getByRole('button', { name: /errors/i }))
  const table = screen.getByRole('table', { name: /patients/i })
  expect(within(table).getAllByRole('row').length).toBeLessThan(demoResponse.patients.length + 1)
  expect(screen.getByRole('button', { name: /export/i })).toBeEnabled()
})

test('ignores custom ranges saved in the browser, because they need the backend', async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    heart_rate: { critical_min: 40, normal_min: 60, normal_max: 130, critical_max: 150 },
  }))
  const user = userEvent.setup()
  render(<App />)

  await loadDemo(user)

  expect(screen.queryByText(/custom ranges applied/i)).not.toBeInTheDocument()
})

test('explains that AI drafts need the backend instead of showing the button', async () => {
  const user = userEvent.setup()
  render(<App />)
  await loadDemo(user)

  const ai = screen.getByRole('region', { name: /patients to query/i })
  expect(within(ai).queryByRole('button', { name: /with ai/i })).not.toBeInTheDocument()
  expect(within(ai).getByText(/needs the backend/i)).toBeInTheDocument()
})

test('the ready-to-copy emails work without a backend, because they use no AI', async () => {
  const user = userEvent.setup()
  render(<App />)
  await loadDemo(user)

  await user.click(screen.getByRole('button', { name: /site follow-up email/i }))
  const email = screen.getByRole('region', { name: /site follow-up email/i })
  expect(within(email).getByRole('textbox', { name: /body/i }).value).toMatch(/^Dear \[Site coordinator name\]/)
  expect(fetchMock).not.toHaveBeenCalled()
})
