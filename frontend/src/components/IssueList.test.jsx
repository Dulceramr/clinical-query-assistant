import { expect, test } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import IssueList from './IssueList'
import demoResponse from '../demo/demoResponse.json'

const patient = (id) => demoResponse.patients.find((p) => p.patient_id === id)
const ranges = demoResponse.vital_ranges

test('shows each issue point by point: label, value and tag', () => {
  render(<IssueList issues={patient('P007').issues} vitalRanges={ranges} />)

  const items = screen.getAllByRole('listitem')
  expect(items).toHaveLength(2)
  expect(items[0]).toHaveTextContent('Temperature')
  expect(items[0]).toHaveTextContent(/not recorded/i)
  expect(items[0]).toHaveTextContent('Missing')
  expect(items[1]).toHaveTextContent('Heart rate')
  expect(items[1]).toHaveTextContent('110 bpm')
  expect(items[1]).toHaveTextContent('Outside normal')
})

test('the info button shows the explanation, ranges and recommendation, and hides them again', async () => {
  const user = userEvent.setup()
  render(<IssueList issues={patient('P007').issues} vitalRanges={ranges} />)
  const heartRate = screen.getAllByRole('listitem')[1]
  const info = within(heartRate).getByRole('button', { name: /about heart rate/i })

  expect(info).toHaveAttribute('aria-expanded', 'false')
  expect(within(heartRate).queryByText(/normal 60–100 bpm/i)).not.toBeInTheDocument()

  await user.click(info)
  expect(info).toHaveAttribute('aria-expanded', 'true')
  expect(within(heartRate).getByText(/normal 60–100 bpm/i)).toBeInTheDocument()
  expect(within(heartRate).getByText(/medical review/i)).toBeInTheDocument()

  await user.click(info)
  expect(within(heartRate).queryByText(/normal 60–100 bpm/i)).not.toBeInTheDocument()
})

test('says the severity in words, not only with color', () => {
  render(<IssueList issues={patient('P007').issues} vitalRanges={ranges} />)
  const [temperature, heartRate] = screen.getAllByRole('listitem')
  expect(temperature).toHaveTextContent(/critical/i)
  expect(heartRate).toHaveTextContent(/review/i)
})

test('issues from an older server (no label) still show their message', () => {
  const old = [{ rule: 'X', severity: 'critical', category: 'invalid_data', message: 'Patient X: something is wrong.' }]
  render(<IssueList issues={old} vitalRanges={ranges} />)
  expect(screen.getByRole('listitem')).toHaveTextContent('Patient X: something is wrong.')
})

test('each issue the site must fix has its own "Copy EDC query" button', async () => {
  const user = userEvent.setup()
  render(<IssueList issues={patient('P007').issues} vitalRanges={ranges} />)
  const [temperature, heartRate] = screen.getAllByRole('listitem')

  const copy = within(temperature).getByRole('button', { name: /copy edc query for temperature/i })
  await user.click(copy)
  expect(await navigator.clipboard.readText()).toBe(
    'Temperature is missing. Please enter the value from the source documents, or confirm it was not done.',
  )
  expect(copy).toHaveTextContent(/copied/i)

  // 110 bpm is outside normal but not critical: medical review, not a site query.
  expect(within(heartRate).queryByRole('button', { name: /copy edc query/i })).not.toBeInTheDocument()
})

test('the details show the EDC query text before copying it', async () => {
  const user = userEvent.setup()
  render(<IssueList issues={patient('P005').issues} vitalRanges={ranges} />)
  const systolic = screen.getAllByRole('listitem')[0]
  await user.click(within(systolic).getByRole('button', { name: /about systolic bp/i }))
  expect(within(systolic).getByText(/edc query:/i).parentElement)
    .toHaveTextContent('Systolic BP is 210 mmHg, outside the expected range (90–139 mmHg).')
})
