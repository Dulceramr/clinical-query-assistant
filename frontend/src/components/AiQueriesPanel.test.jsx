// "Patients to query": validation results first; AI drafts a query only when asked.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AiQueriesPanel from './AiQueriesPanel'
import demoResponse from '../demo/demoResponse.json'

const { patients, vital_ranges: vitalRanges } = demoResponse
const P007_QUERY = 'Please provide the temperature for patient P007.'

const AI_ALL = {
  summary: '9 of 11 patients have issues.',
  queries: [
    { row: 7, patient_id: 'P007', query: P007_QUERY },
    { row: 4, patient_id: 'P004', query: 'Please verify the Visit 1 and Visit 2 dates for patient P004.' },
  ],
  provider: 'gemini',
  model: 'gemini-4-hydrogen',
}
const AI_ONE = { ...AI_ALL, summary: 'One patient.', queries: [AI_ALL.queries[0]] }

let fetchMock

function respondWith(status, body) {
  fetchMock = vi.fn().mockResolvedValue({ ok: status < 300, status, json: () => Promise.resolve(body) })
  vi.stubGlobal('fetch', fetchMock)
}

beforeEach(() => {
  localStorage.clear()
  respondWith(200, AI_ONE)
})
afterEach(() => vi.unstubAllGlobals())

const renderPanel = (props = {}) =>
  render(<AiQueriesPanel patients={patients} vitalRanges={vitalRanges} {...props} />)
const card = (id) => screen.getByRole('article', { name: new RegExp(`Patient ${id} `) })
const draftOne = (user, id) => user.click(within(card(id)).getByRole('button', { name: /draft query .* with ai/i }))
const sentPatients = (call = 0) => JSON.parse(fetchMock.mock.calls[call][1].body).patients

describe('validation results first, without AI', () => {
  test('shows one card per patient with issues, before any AI call', () => {
    renderPanel()

    const cards = within(screen.getByRole('region', { name: /patients to query/i })).getAllByRole('article')
    expect(cards).toHaveLength(patients.filter((p) => p.issues.length > 0).length)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('each card shows the issues point by point', () => {
    renderPanel()
    const items = within(card('P007')).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent(/temperature.*not recorded/i)
    expect(items[1]).toHaveTextContent(/heart rate.*110 bpm/i)
  })

  test('shows the numbers at a glance, from the validation', () => {
    renderPanel()
    const overview = screen.getByRole('list', { name: /overview/i })
    expect(overview).toHaveTextContent('8 critical')
    expect(overview).toHaveTextContent('1 needs review')
    expect(overview).toHaveTextContent('1 missing data')
    expect(overview).toHaveTextContent('2 clean')
  })

  test('clean patients have no card', () => {
    renderPanel()
    expect(screen.queryByRole('article', { name: /Patient P001 / })).not.toBeInTheDocument()
  })

  test('warns that data goes to an external provider and drafts must be reviewed', () => {
    renderPanel()
    expect(screen.getByText(/external ai provider/i)).toBeInTheDocument()
    expect(screen.getByText(/review every draft/i)).toBeInTheDocument()
  })
})

describe('drafting one query when the CRA asks', () => {
  test('sends only that patient and shows the query in its card', async () => {
    const user = userEvent.setup()
    renderPanel()

    await draftOne(user, 'P007')

    expect(await within(card('P007')).findByText(new RegExp(P007_QUERY))).toBeInTheDocument()
    expect(sentPatients()).toHaveLength(1)
    expect(sentPatients()[0].row).toBe(7)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/draft-queries$/)
  })

  test('the button is disabled while waiting, so nobody pays twice', async () => {
    let finish
    fetchMock = vi.fn(() => new Promise((resolve) => { finish = resolve }))
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderPanel()

    await draftOne(user, 'P007')

    expect(within(card('P007')).getByRole('button', { name: /drafting/i })).toBeDisabled()
    finish({ ok: true, status: 200, json: () => Promise.resolve(AI_ONE) })
    expect(await within(card('P007')).findByText(new RegExp(P007_QUERY))).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('copies the query to the clipboard', async () => {
    const user = userEvent.setup()
    renderPanel()
    await draftOne(user, 'P007')

    await user.click(await within(card('P007')).findByRole('button', { name: /copy query for P007/i }))

    expect(await navigator.clipboard.readText()).toBe(P007_QUERY)
    expect(within(card('P007')).getByRole('button', { name: /copy query for P007/i })).toHaveTextContent(/copied/i)
  })

  test('says which provider and model wrote the draft', async () => {
    const user = userEvent.setup()
    renderPanel()
    await draftOne(user, 'P007')
    expect(await screen.findByText(/google gemini · gemini-4-hydrogen/i)).toBeInTheDocument()
  })

  test('reports every draft to the app, so it can be exported', async () => {
    const onDraftsChange = vi.fn()
    const user = userEvent.setup()
    renderPanel({ onDraftsChange })

    await draftOne(user, 'P007')
    await within(card('P007')).findByText(new RegExp(P007_QUERY))

    expect(onDraftsChange).toHaveBeenLastCalledWith([AI_ALL.queries[0]])
  })

  test('shows the server message when AI is not configured', async () => {
    respondWith(503, { detail: 'AI features are not configured on this server.' })
    const user = userEvent.setup()
    renderPanel()

    await draftOne(user, 'P007')

    expect(await screen.findByRole('alert')).toHaveTextContent(/not configured/i)
  })
})

describe('drafting all at once (optional)', () => {
  test('sends every patient, fills each card and offers the AI summary', async () => {
    respondWith(200, AI_ALL)
    const user = userEvent.setup()
    renderPanel()

    await user.click(screen.getByRole('button', { name: /draft all with ai/i }))

    expect(await within(card('P007')).findByText(new RegExp(P007_QUERY))).toBeInTheDocument()
    expect(within(card('P004')).getByText(/visit 1 and visit 2 dates/i)).toBeInTheDocument()
    expect(sentPatients()).toHaveLength(patients.length)

    const toggle = screen.getByRole('button', { name: /ai summary/i })
    expect(screen.queryByText(AI_ALL.summary)).not.toBeInTheDocument()
    await user.click(toggle)
    expect(screen.getByText(AI_ALL.summary)).toBeInTheDocument()
  })

  test('drafts for rows that are not in the data are ignored (AI can make mistakes)', async () => {
    respondWith(200, { ...AI_ALL, queries: [{ row: 99, patient_id: 'P099', query: 'Please check P099.' }] })
    const user = userEvent.setup()
    renderPanel()

    await user.click(screen.getByRole('button', { name: /draft all with ai/i }))
    await screen.findByRole('button', { name: /ai summary/i })

    expect(screen.queryByText('Please check P099.')).not.toBeInTheDocument()
  })
})

describe('access codes', () => {
  afterEach(() => window.history.replaceState(null, '', '/'))

  test('asks for an access code when the server needs one, then retries the same draft', async () => {
    fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401, json: () => Promise.resolve({ detail: 'A valid access code is needed to use AI drafts on this server.' }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve(AI_ONE) })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderPanel()

    await draftOne(user, 'P007')
    expect(await screen.findByRole('alert')).toHaveTextContent(/access code is needed/i)
    await user.type(screen.getByLabelText(/access code/i), 'acme-ana')
    await user.click(screen.getByRole('button', { name: /use code/i }))

    expect(await within(card('P007')).findByText(new RegExp(P007_QUERY))).toBeInTheDocument()
    expect(fetchMock.mock.calls[1][1].headers['X-Access-Code']).toBe('acme-ana')
    expect(sentPatients(1)).toHaveLength(1)
    expect(screen.queryByLabelText(/access code/i)).not.toBeInTheDocument()
  })

  test('sends the code from the link automatically', async () => {
    window.history.replaceState(null, '', '/?code=acme-ana')
    const user = userEvent.setup()
    renderPanel()

    await draftOne(user, 'P007')

    await within(card('P007')).findByText(new RegExp(P007_QUERY))
    expect(fetchMock.mock.calls[0][1].headers['X-Access-Code']).toBe('acme-ana')
  })

  test('says when a typed access code is not valid', async () => {
    respondWith(401, { detail: 'A valid access code is needed to use AI drafts on this server.' })
    const user = userEvent.setup()
    renderPanel()

    await draftOne(user, 'P007')
    await user.type(await screen.findByLabelText(/access code/i), 'guess')
    await user.click(screen.getByRole('button', { name: /use code/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/that access code is not valid/i)
  })

  test('shows the daily limit message from the server', async () => {
    respondWith(429, { detail: 'This access code reached its AI daily limit. Please try again tomorrow.' })
    const user = userEvent.setup()
    renderPanel()

    await draftOne(user, 'P007')

    expect(await screen.findByRole('alert')).toHaveTextContent(/try again tomorrow/i)
    expect(screen.queryByLabelText(/access code/i)).not.toBeInTheDocument()
  })
})

test('without a backend (online demo) the cards show, but there are no AI buttons', () => {
  renderPanel({ available: false })
  expect(screen.getAllByRole('article').length).toBeGreaterThan(0)
  expect(screen.queryByRole('button', { name: /with ai/i })).not.toBeInTheDocument()
  expect(screen.getByText(/needs the backend/i)).toBeInTheDocument()
})
