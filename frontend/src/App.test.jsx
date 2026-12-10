import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { MAX_UPLOAD_BYTES } from './api'
import { ACCESS_CODE_KEY } from './accessCode'
import demoResponse from './demo/demoResponse.json'

let fetchMock

beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue({
    ok: true, status: 200, json: () => Promise.resolve(demoResponse),
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

async function loadDemo(user) {
  await user.click(screen.getByRole('button', { name: /try with sample data/i }))
  return screen.findByRole('table', { name: /patients/i })
}

const dataRows = (table) => within(table).getAllByRole('row').slice(1) // skip header

test('starts with the upload options and no results', () => {
  render(<App />)

  expect(screen.getByLabelText(/upload a csv file/i)).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

test('shows a synthetic data notice', () => {
  render(<App />)
  expect(screen.getByText(/synthetic data only/i)).toBeInTheDocument()
})

test('loads the sample data and shows every patient', async () => {
  const user = userEvent.setup()
  render(<App />)

  const table = await loadDemo(user)

  expect(dataRows(table)).toHaveLength(11)
})

test('filter buttons show their counts', async () => {
  const user = userEvent.setup()
  render(<App />)
  await loadDemo(user)

  expect(screen.getByRole('button', { name: /missing data.*1/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /needs review.*4/i })).toBeInTheDocument()
})

test('filtering by "Missing data" shows only P007', async () => {
  const user = userEvent.setup()
  render(<App />)
  const table = await loadDemo(user)

  const button = screen.getByRole('button', { name: /missing data/i })
  await user.click(button)

  expect(button).toHaveAttribute('aria-pressed', 'true')
  const rows = dataRows(table)
  expect(rows).toHaveLength(1)
  expect(rows[0]).toHaveTextContent('P007')
})

test('clicking a patient opens the detail panel with every issue', async () => {
  const user = userEvent.setup()
  render(<App />)
  await loadDemo(user)

  await user.click(screen.getByRole('button', { name: /view details for P007/i }))

  const panel = screen.getByRole('complementary', { name: /patient details/i })
  const items = within(panel).getAllByRole('listitem')
  expect(items[0]).toHaveTextContent(/temperature.*not recorded/i)
  expect(items[1]).toHaveTextContent(/heart rate.*110 bpm/i)
})

test('duplicate IDs open the right row', async () => {
  const user = userEvent.setup()
  render(<App />)
  await loadDemo(user)

  await user.click(screen.getByRole('button', { name: /view details for P002 \(row 11\)/i }))

  const panel = screen.getByRole('complementary', { name: /patient details/i })
  expect(within(panel).getByText(/row 11 in the file/i)).toBeInTheDocument()
})

test('Escape closes the detail panel', async () => {
  const user = userEvent.setup()
  render(<App />)
  await loadDemo(user)
  await user.click(screen.getByRole('button', { name: /view details for P001/i }))

  await user.keyboard('{Escape}')

  expect(screen.queryByRole('complementary', { name: /patient details/i })).not.toBeInTheDocument()
})

test('a clean patient says so in the detail panel', async () => {
  const user = userEvent.setup()
  render(<App />)
  await loadDemo(user)

  await user.click(screen.getByRole('button', { name: /view details for P001/i }))

  expect(screen.getByText(/no issues found/i)).toBeInTheDocument()
})

test('uploading a file sends it and shows the results', async () => {
  const user = userEvent.setup()
  render(<App />)

  await user.upload(screen.getByLabelText(/upload a csv file/i),
    new File(['a,b'], 'patients.csv', { type: 'text/csv' }))

  expect(await screen.findByRole('table', { name: /patients/i })).toBeInTheDocument()
  expect(fetchMock.mock.calls[0][1].method).toBe('POST')
})

test('a file that is too large is rejected before uploading', async () => {
  const user = userEvent.setup()
  render(<App />)

  await user.upload(screen.getByLabelText(/upload a csv file/i),
    new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'big.csv', { type: 'text/csv' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(/too large/i)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('shows the server error message', async () => {
  fetchMock.mockResolvedValue({
    ok: false, status: 422, json: () => Promise.resolve({ detail: 'The file is empty.' }),
  })
  const user = userEvent.setup()
  render(<App />)

  await user.click(screen.getByRole('button', { name: /try with sample data/i }))

  expect(await screen.findByRole('alert')).toHaveTextContent('The file is empty.')
})

test('takes the access code from the link as soon as the app opens and hides it', () => {
  localStorage.clear()
  window.history.replaceState(null, '', '/?code=acme-ana')

  render(<App />)

  expect(window.location.search).toBe('')
  expect(localStorage.getItem(ACCESS_CODE_KEY)).toBe('acme-ana')
  window.history.replaceState(null, '', '/')
})
