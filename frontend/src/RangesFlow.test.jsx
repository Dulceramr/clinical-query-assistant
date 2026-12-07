// The "Customize ranges" flow, from the user's point of view.
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import defaults from './test/vitalRanges.json'
import demoResponse from './demo/demoResponse.json'

let fetchMock
const ok = (body) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })

beforeEach(() => {
  localStorage.clear()
  fetchMock = vi.fn((url, options) => {
    if (url.endsWith('/api/vital-ranges')) return ok(defaults)
    const custom = options?.method === 'POST'
    return ok({ ...demoResponse, custom_ranges: custom })
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

async function openEditor(user) {
  await user.click(screen.getByRole('button', { name: /customize ranges/i }))
  return screen.findByRole('region', { name: /validation ranges/i })
}

const input = (editor, label) => within(editor).getByLabelText(label)
const demoCalls = () => fetchMock.mock.calls.filter(([url]) => url.endsWith('/api/demo'))

test('the editor starts with the default ranges', async () => {
  const user = userEvent.setup()
  render(<App />)

  const editor = await openEditor(user)

  expect(await within(editor).findByLabelText('Heart rate normal max')).toHaveValue(100)
  expect(input(editor, 'Temperature critical min')).toHaveValue(35)
})

test('invalid values show an error and disable Apply', async () => {
  const user = userEvent.setup()
  render(<App />)
  const editor = await openEditor(user)

  const field = await within(editor).findByLabelText('Heart rate normal min')
  await user.clear(field)
  await user.type(field, '120')

  expect(within(editor).getByText(/low to high/i)).toBeInTheDocument()
  expect(within(editor).getByRole('button', { name: /apply/i })).toBeDisabled()
})

test('applying ranges re-validates the current data with them', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: /try with sample data/i }))
  await screen.findByRole('table', { name: /patients/i })
  const editor = await openEditor(user)

  const field = await within(editor).findByLabelText('Heart rate normal max')
  await user.clear(field)
  await user.type(field, '130')
  await user.click(within(editor).getByRole('button', { name: /apply/i }))

  expect(await screen.findByText(/custom ranges applied/i)).toBeInTheDocument()
  const [, options] = demoCalls().at(-1)
  expect(options.method).toBe('POST')
  expect(JSON.parse(options.body).vital_ranges.heart_rate.normal_max).toBe(130)
})

test('ranges set before loading data are used for the next load', async () => {
  const user = userEvent.setup()
  render(<App />)
  const editor = await openEditor(user)
  const field = await within(editor).findByLabelText('Heart rate normal max')
  await user.clear(field)
  await user.type(field, '130')
  await user.click(within(editor).getByRole('button', { name: /apply/i }))

  await user.click(screen.getByRole('button', { name: /try with sample data/i }))

  await screen.findByRole('table', { name: /patients/i })
  expect(JSON.parse(demoCalls().at(-1)[1].body).vital_ranges.heart_rate.normal_max).toBe(130)
})

test('reset goes back to the defaults', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: /try with sample data/i }))
  await screen.findByRole('table', { name: /patients/i })
  const editor = await openEditor(user)
  const field = await within(editor).findByLabelText('Heart rate normal max')
  await user.clear(field)
  await user.type(field, '130')
  await user.click(within(editor).getByRole('button', { name: /apply/i }))
  await screen.findByText(/custom ranges applied/i)

  await user.click(within(editor).getByRole('button', { name: /reset to defaults/i }))

  expect(input(editor, 'Heart rate normal max')).toHaveValue(100)
  const [, options] = demoCalls().at(-1)
  expect(options?.method ?? 'GET').toBe('GET')   // defaults: plain demo request
  expect(await screen.findByRole('table', { name: /patients/i })).toBeInTheDocument()
  expect(screen.queryByText(/custom ranges applied/i)).not.toBeInTheDocument()
})

// --- Saved ranges (localStorage) ---

async function applyHeartRateMax(user, value) {
  const editor = await openEditor(user)
  const field = await within(editor).findByLabelText('Heart rate normal max')
  await user.clear(field)
  await user.type(field, value)
  await user.click(within(editor).getByRole('button', { name: /apply/i }))
  return editor
}

test('applied ranges are still there after closing and reopening the app', async () => {
  localStorage.clear()
  const user = userEvent.setup()
  const { unmount } = render(<App />)
  await applyHeartRateMax(user, '130')
  unmount()

  render(<App />)                                     // like opening the app again
  expect(screen.getByRole('button', { name: /customize ranges \(custom\)/i })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /try with sample data/i }))
  await screen.findByRole('table', { name: /patients/i })
  expect(JSON.parse(demoCalls().at(-1)[1].body).vital_ranges.heart_rate.normal_max).toBe(130)

  const editor = await openEditor(user)
  expect(await within(editor).findByLabelText('Heart rate normal max')).toHaveValue(130)
  expect(within(editor).getByText(/saved in this browser/i)).toBeInTheDocument()
})

test('reset also forgets the saved ranges', async () => {
  localStorage.clear()
  const user = userEvent.setup()
  const { unmount } = render(<App />)
  const editor = await applyHeartRateMax(user, '130')
  await user.click(within(editor).getByRole('button', { name: /reset to defaults/i }))
  unmount()

  render(<App />)
  expect(screen.getByRole('button', { name: /^.?\s*customize ranges$/i })).toBeInTheDocument()
})
