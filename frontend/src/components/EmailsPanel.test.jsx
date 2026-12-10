import { expect, test } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import EmailsPanel from './EmailsPanel'
import demoResponse from '../demo/demoResponse.json'

const TODAY = new Date(2026, 11, 10)
const props = { patients: demoResponse.patients, vitalRanges: demoResponse.vital_ranges, today: TODAY }

test('the emails are closed until the CRA opens one', () => {
  render(<EmailsPanel {...props} />)
  expect(screen.getByRole('heading', { name: /emails ready to copy/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /site follow-up email/i })).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('button', { name: /escalation to the medical monitor/i })).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByText(/dear/i)).not.toBeInTheDocument()
})

test('opens the follow-up email and copies the subject and the body separately', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  await user.click(screen.getByRole('button', { name: /site follow-up email/i }))

  const email = screen.getByRole('region', { name: /site follow-up email/i })
  expect(within(email).getByText(/open data queries \(8 patients\)/i)).toBeInTheDocument()
  expect(within(email).getByText(/dear \[site coordinator name\]/i)).toBeInTheDocument()

  await user.click(within(email).getByRole('button', { name: /copy subject/i }))
  expect(await navigator.clipboard.readText()).toMatch(/^DEMO-001 · Site 001 · Open data queries/)
  expect(within(email).getByRole('button', { name: /copy subject/i })).toHaveTextContent(/copied/i)

  await user.click(within(email).getByRole('button', { name: /copy body/i }))
  expect(await navigator.clipboard.readText()).toMatch(/^Dear \[Site coordinator name\],/)
})

test('can open the email in the email app with subject and body filled in', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  await user.click(screen.getByRole('button', { name: /site follow-up email/i }))

  const link = screen.getByRole('link', { name: /open in email app/i })
  expect(link.getAttribute('href')).toMatch(/^mailto:\?subject=DEMO-001/)
  expect(decodeURIComponent(link.getAttribute('href'))).toContain('Dear [Site coordinator name],')
})

test('the escalation email lists critical values for the medical monitor', async () => {
  const user = userEvent.setup()
  render(<EmailsPanel {...props} />)
  await user.click(screen.getByRole('button', { name: /escalation to the medical monitor/i }))

  const email = screen.getByRole('region', { name: /escalation to the medical monitor/i })
  expect(within(email).getByText(/^URGENT/)).toBeInTheDocument()
  expect(within(email).getByText(/systolic bp 210 mmhg/i)).toBeInTheDocument()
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
