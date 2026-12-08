import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AiQueriesPanel from './AiQueriesPanel'
import demoResponse from '../demo/demoResponse.json'

const AI_RESULT = {
  summary: '9 of 11 patients have issues.',
  queries: [
    { row: 7, patient_id: 'P007', query: 'Please provide the temperature for patient P007.' },
    { row: 4, patient_id: 'P004', query: 'Please verify the Visit 1 and Visit 2 dates for patient P004.' },
  ],
  provider: 'gemini',
  model: 'gemini-4-hydrogen',
}

let fetchMock

function respondWith(status, body) {
  fetchMock = vi.fn().mockResolvedValue({
    ok: status < 300, status, json: () => Promise.resolve(body),
  })
  vi.stubGlobal('fetch', fetchMock)
}

beforeEach(() => respondWith(200, AI_RESULT))
afterEach(() => vi.unstubAllGlobals())

const clickDraft = (user) => user.click(screen.getByRole('button', { name: /draft queries with ai/i }))

test('explains that drafts must be reviewed by a person', () => {
  render(<AiQueriesPanel patients={demoResponse.patients} />)
  expect(screen.getByText(/review every draft before sending/i)).toBeInTheDocument()
})

test('sends the patients and shows the summary and queries', async () => {
  const user = userEvent.setup()
  render(<AiQueriesPanel patients={demoResponse.patients} />)

  await clickDraft(user)

  expect(await screen.findByText(AI_RESULT.summary)).toBeInTheDocument()
  const list = screen.getByRole('list', { name: /drafted queries/i })
  expect(within(list).getAllByRole('listitem')).toHaveLength(2)

  const [url, options] = fetchMock.mock.calls[0]
  expect(url).toMatch(/\/api\/draft-queries$/)
  expect(JSON.parse(options.body).patients).toHaveLength(11)
})

test('copies one query to the clipboard', async () => {
  const user = userEvent.setup()
  render(<AiQueriesPanel patients={demoResponse.patients} />)
  await clickDraft(user)

  await user.click(await screen.findByRole('button', { name: /copy query for P007/i }))

  expect(await navigator.clipboard.readText()).toBe(AI_RESULT.queries[0].query)
  expect(screen.getByRole('button', { name: /copy query for P007/i })).toHaveTextContent(/copied/i)
})

test('shows the server message when AI is not configured', async () => {
  respondWith(503, { detail: 'AI features are not configured on this server.' })
  const user = userEvent.setup()
  render(<AiQueriesPanel patients={demoResponse.patients} />)

  await clickDraft(user)

  expect(await screen.findByRole('alert')).toHaveTextContent(/not configured/i)
})

test('the button is disabled while waiting, so nobody pays twice', async () => {
  let finish
  fetchMock = vi.fn(() => new Promise((resolve) => { finish = resolve }))
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  render(<AiQueriesPanel patients={demoResponse.patients} />)

  await clickDraft(user)

  expect(screen.getByRole('button', { name: /drafting/i })).toBeDisabled()
  finish({ ok: true, status: 200, json: () => Promise.resolve(AI_RESULT) })
  expect(await screen.findByText(AI_RESULT.summary)).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('says which provider and model wrote the drafts', async () => {
  const user = userEvent.setup()
  render(<AiQueriesPanel patients={demoResponse.patients} />)

  await clickDraft(user)

  expect(await screen.findByText(/google gemini · gemini-4-hydrogen/i)).toBeInTheDocument()
})

test('warns that data goes to an external provider', () => {
  render(<AiQueriesPanel patients={demoResponse.patients} />)
  expect(screen.getByText(/external ai provider/i)).toBeInTheDocument()
})

describe('access codes', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => window.history.replaceState(null, '', '/'))

  test('asks for an access code when the server needs one, then retries with it', async () => {
    fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401, json: () => Promise.resolve({ detail: 'A valid access code is needed to use AI drafts on this server.' }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve(AI_RESULT) })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(<AiQueriesPanel patients={demoResponse.patients} />)

    await clickDraft(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(/access code is needed/i)
    await user.type(await screen.findByLabelText(/access code/i), 'acme-ana')
    await user.click(screen.getByRole('button', { name: /use code/i }))

    expect(await screen.findByText(AI_RESULT.summary)).toBeInTheDocument()
    expect(fetchMock.mock.calls[1][1].headers['X-Access-Code']).toBe('acme-ana')
    expect(screen.queryByLabelText(/access code/i)).not.toBeInTheDocument()
  })

  test('sends the code from the link automatically', async () => {
    window.history.replaceState(null, '', '/?code=acme-ana')
    const user = userEvent.setup()
    render(<AiQueriesPanel patients={demoResponse.patients} />)

    await clickDraft(user)

    expect(await screen.findByText(AI_RESULT.summary)).toBeInTheDocument()
    expect(fetchMock.mock.calls[0][1].headers['X-Access-Code']).toBe('acme-ana')
  })

  test('shows the daily limit message from the server', async () => {
    respondWith(429, { detail: 'This access code reached its AI daily limit. Please try again tomorrow.' })
    const user = userEvent.setup()
    render(<AiQueriesPanel patients={demoResponse.patients} />)

    await clickDraft(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(/try again tomorrow/i)
    expect(screen.queryByLabelText(/access code/i)).not.toBeInTheDocument()
  })
})

test('says when a typed access code is not valid', async () => {
  respondWith(401, { detail: 'A valid access code is needed to use AI drafts on this server.' })
  const user = userEvent.setup()
  render(<AiQueriesPanel patients={demoResponse.patients} />)

  await clickDraft(user)
  await user.type(await screen.findByLabelText(/access code/i), 'guess')
  await user.click(screen.getByRole('button', { name: /use code/i }))

  expect(await screen.findByRole('alert')).toHaveTextContent(/that access code is not valid/i)
})
