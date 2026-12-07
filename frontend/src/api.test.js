import { afterEach, describe, expect, test, vi } from 'vitest'
import { ApiError, MAX_UPLOAD_BYTES, checkFile, fetchDemo, validateFile } from './api'
import demoResponse from './test/demoResponse.json'

const csvFile = (size = 10, name = 'patients.csv') => new File([new Uint8Array(size)], name)

function mockFetch(status, body) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('checkFile (runs in the browser, before uploading)', () => {
  test('accepts a normal CSV file', () => {
    expect(checkFile(csvFile())).toBeNull()
  })

  test('accepts the extension in capital letters', () => {
    expect(checkFile(csvFile(10, 'PATIENTS.CSV'))).toBeNull()
  })

  test('rejects files that are not CSV', () => {
    expect(checkFile(csvFile(10, 'report.pdf'))).toBe('Please upload a .csv file.')
  })

  test('rejects empty files', () => {
    expect(checkFile(csvFile(0))).toBe('The file is empty.')
  })

  test('accepts a file of exactly the maximum size', () => {
    expect(checkFile(csvFile(MAX_UPLOAD_BYTES))).toBeNull()
  })

  test('rejects a file one byte over the maximum size', () => {
    expect(checkFile(csvFile(MAX_UPLOAD_BYTES + 1))).toBe(
      'The file is too large. Maximum size: 1 MB.',
    )
  })
})

describe('validateFile', () => {
  test('does not call the server when the file is too large', async () => {
    const fetchMock = mockFetch(200, demoResponse)

    await expect(validateFile(csvFile(MAX_UPLOAD_BYTES + 1))).rejects.toThrow(ApiError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('sends the file as form data and returns the results', async () => {
    const fetchMock = mockFetch(200, demoResponse)

    const result = await validateFile(csvFile())

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/validate$/)
    expect(options.method).toBe('POST')
    expect(options.body.get('file').name).toBe('patients.csv')
    expect(result.summary.total).toBe(11)
  })

  test('shows the message the server sends for a bad file', async () => {
    mockFetch(422, { detail: 'The file is missing these columns: heart_rate.' })

    await expect(validateFile(csvFile())).rejects.toThrow(
      'The file is missing these columns: heart_rate.',
    )
  })

  test('explains when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(validateFile(csvFile())).rejects.toThrow(/could not reach the server/i)
  })

  test('gives a generic message when the error has no detail', async () => {
    mockFetch(500, null)
    await expect(validateFile(csvFile())).rejects.toThrow('Request failed (HTTP 500).')
  })
})

test('fetchDemo calls the demo endpoint', async () => {
  const fetchMock = mockFetch(200, demoResponse)

  expect(await fetchDemo()).toEqual(demoResponse)
  expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/demo$/)
})
