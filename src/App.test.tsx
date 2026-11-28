
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import App from './App'
import { setScenario } from './mockApi'

let operationCounter = 0

beforeEach(() => {
  localStorage.clear()
  setScenario('success')

  vi.stubGlobal('crypto', {
    randomUUID: () => `test-operation-${operationCounter++}`,
  })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  setScenario('success')
  vi.unstubAllGlobals()
})

function chooseExamDate() {
  fireEvent.change(screen.getByLabelText('When is your exam?'), {
    target: { value: '2026-12-10' },
  })
}

describe('BIKI Study Planner', () => {
  it('shows validation when no exam date is selected', () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', { name: /create my study plan/i }),
    )

    expect(
      screen.getByText('Please choose your exam date.'),
    ).toBeInTheDocument()
  })

  it('generates a study plan successfully', async () => {
    render(<App />)

    chooseExamDate()

    fireEvent.click(
      screen.getByRole('button', { name: /create my study plan/i }),
    )

    expect(
      await screen.findByText('Your study roadmap', {}, { timeout: 5000 }),
    ).toBeInTheDocument()

    expect(screen.getAllByText(/minutes/).length).toBeGreaterThan(0)
  })

  it('updates completed minutes when a session is completed', async () => {
    render(<App />)

    chooseExamDate()

    fireEvent.click(
      screen.getByRole('button', { name: /create my study plan/i }),
    )

    await screen.findByText('Your study roadmap', {}, { timeout: 5000 })

    const completeButtons = screen.getAllByRole('button', {
      name: 'Mark complete',
    })

    fireEvent.click(completeButtons[0])

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Completed' }),
      ).toBeInTheDocument()

      expect(screen.getByText('45 min', { exact: true })).toBeInTheDocument()
    }, { timeout: 5000 })
  })

  it('does not count a session when the completion API fails', async () => {
    render(<App />)

    fireEvent.change(screen.getByLabelText('Demo API scenario'), {
      target: { value: 'completionFailure' },
    })

    chooseExamDate()

    fireEvent.click(
      screen.getByRole('button', { name: /create my study plan/i }),
    )

    await screen.findByText('Your study roadmap', {}, { timeout: 5000 })

    const completeButtons = screen.getAllByRole('button', {
      name: 'Mark complete',
    })

    fireEvent.click(completeButtons[0])

    expect(
      await screen.findByText(
        'Unable to save session progress. Please try again.',
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole('button', { name: 'Mark complete' }).length,
    ).toBeGreaterThan(0)

    expect(
      screen.queryByRole('button', { name: 'Completed' }),
    ).not.toBeInTheDocument()
  })

  it('rejects a malformed API response', async () => {
    render(<App />)

    fireEvent.change(screen.getByLabelText('Demo API scenario'), {
      target: { value: 'malformedPlan' },
    })

    chooseExamDate()

    fireEvent.click(
      screen.getByRole('button', { name: /create my study plan/i }),
    )

    expect(
      await screen.findByText(
        'The planner returned an invalid study plan. Please try again.',
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
  })

  it('recovers after a generation failure and retry', async () => {
    render(<App />)

    fireEvent.change(screen.getByLabelText('Demo API scenario'), {
      target: { value: 'failure' },
    })

    chooseExamDate()

    fireEvent.click(
      screen.getByRole('button', { name: /create my study plan/i }),
    )

    expect(
      await screen.findByText(
        'The planner service is temporarily unavailable.',
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Demo API scenario'), {
      target: { value: 'success' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(
      await screen.findByText('Your study roadmap', {}, { timeout: 5000 }),
    ).toBeInTheDocument()
  })
})
