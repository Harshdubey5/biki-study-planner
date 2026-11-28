
import { beforeEach, describe, expect, it } from 'vitest'
import {
  generatePlan,
  getPlan,
  setScenario,
  setSessionCompletion,
  ApiError,
} from './mockApi'
import type { PlanInput } from './types'

const testInput: PlanInput = {
  examDate: '2026-12-10',
  dailyMinutes: 90,
  subjects: ['Mathematics', 'Science'],
  adjustSchedule: true,
}

beforeEach(() => {
  setScenario('success')
})

describe('Mock API idempotency', () => {
  it('returns the same plan for simultaneous requests with the same operation ID and payload', async () => {
    const operationId = 'api-generate-same-payload'

    const [firstResult, secondResult] = await Promise.all([
      generatePlan(testInput, operationId),
      generatePlan(testInput, operationId),
    ])

    expect(firstResult.id).toBe(secondResult.id)

    expect(firstResult.version).toBe(secondResult.version)

    const savedPlan = await getPlan(firstResult.id)

    expect(savedPlan.id).toBe(firstResult.id)
  })

  it('rejects a different payload when an operation ID has already been used', async () => {
    const operationId = 'api-generate-different-payload'

    await generatePlan(testInput, operationId)

    const differentInput: PlanInput = {
      ...testInput,
      dailyMinutes: 120,
    }

    await expect(
      generatePlan(differentInput, operationId),
    ).rejects.toMatchObject({
      status: 409,
    })
  })

  it('does not apply session completion twice for the same operation ID', async () => {
    const plan = await generatePlan(
      testInput,
      'api-completion-plan',
    )

    const session = plan.sessions[0]

    const operationId = 'api-completion-same-operation'

    const firstResult = await setSessionCompletion(
      session.id,
      true,
      plan.version,
      operationId,
    )

    const secondResult = await setSessionCompletion(
      session.id,
      true,
      plan.version,
      operationId,
    )

    expect(firstResult.version).toBe(plan.version + 1)

    expect(secondResult.version).toBe(firstResult.version)

    expect(
      secondResult.sessions.find(
        (item) => item.id === session.id,
      )?.completed,
    ).toBe(true)

    const savedPlan = await getPlan(plan.id)

    expect(savedPlan.version).toBe(firstResult.version)
  })

  it('rejects reuse of a completion operation ID with a different payload', async () => {
    const plan = await generatePlan(
      testInput,
      'api-completion-conflict-plan',
    )

    const session = plan.sessions[0]

    const operationId = 'api-completion-conflict'

    await setSessionCompletion(
      session.id,
      true,
      plan.version,
      operationId,
    )

    await expect(
      setSessionCompletion(
        session.id,
        false,
        plan.version,
        operationId,
      ),
    ).rejects.toBeInstanceOf(ApiError)
  })
})
