
import type {
  PlanInput,
  StudyPlan,
  StudySession,
  ApiScenario,
} from './types'


export class ApiError extends Error {
  status: number
  retryAfterMs?: number

  constructor(
    message: string,
    status: number,
    retryAfterMs?: number,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}


let currentScenario: ApiScenario = 'success'

const plans = new Map<string, StudyPlan>()

const completedOperations = new Map<
  string,
  { payload: string; result: StudyPlan }
>()

const pendingOperations = new Map<
  string,
  { payload: string; promise: Promise<StudyPlan> }
>()

function runIdempotently(
  operationId: string,
  payload: unknown,
  action: () => Promise<StudyPlan>,
): Promise<StudyPlan> {
  const payloadKey = JSON.stringify(payload)

  const completed = completedOperations.get(operationId)

  if (completed) {
    if (completed.payload !== payloadKey) {
      throw new ApiError(
        'This operation ID was already used with a different payload.',
        409,
      )
    }

    return Promise.resolve(structuredClone(completed.result))
  }

  const pending = pendingOperations.get(operationId)

  if (pending) {
    if (pending.payload !== payloadKey) {
      throw new ApiError(
        'This operation ID is already being used with a different payload.',
        409,
      )
    }

    return pending.promise.then((result) => structuredClone(result))
  }

  const promise = action()
    .then((result) => {
      const savedResult = structuredClone(result)

      completedOperations.set(operationId, {
        payload: payloadKey,
        result: savedResult,
      })

      return savedResult
    })
    .finally(() => {
      pendingOperations.delete(operationId)
    })

  pendingOperations.set(operationId, {
    payload: payloadKey,
    promise,
  })

  return promise.then((result) => structuredClone(result))
}

export function setScenario(scenario: ApiScenario) {
  currentScenario = scenario
}

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}


async function simulateRequest() {
  if (currentScenario === 'slow') {
    await delay(2500)
  } else {
    await delay(700)
  }

  if (currentScenario === 'offline') {
    throw new ApiError(
      'Unable to connect. Please check your internet connection.',
      0,
    )
  }

  if (currentScenario === 'failure') {
    throw new ApiError(
      'The planner service is temporarily unavailable.',
      500,
    )
  }

  if (currentScenario === 'rateLimited') {
    throw new ApiError(
      'Too many requests. Please wait before trying again.',
      429,
      5000,
    )
  }

  if (currentScenario === 'serviceUnavailable') {
    throw new ApiError(
      'The planner service is temporarily unavailable. Please try again.',
      503,
    )
  }

  if (currentScenario === 'timeout') {
    throw new ApiError(
      'The request timed out. Please try again.',
      408,
    )
  }
}



function makeSessions(
  input: PlanInput,
  planId: string,
): StudySession[] {
  const sessions: StudySession[] = []
  const start = new Date('2026-12-08T12:00:00')
  const exam = new Date(`${input.examDate}T12:00:00`)

  // Only schedule days strictly before the exam date.
  // The plan supports a maximum of seven study days.
  const availableStudyDays = Math.max(
    0,
    Math.ceil(
      (exam.getTime() - start.getTime()) / 86400000,
    ),
  )

  const dayCount = Math.min(7, availableStudyDays)

  // Reserve 15 minutes each day for possible catch-up work.
  const plannedDailyMinutes = input.dailyMinutes - 15
  const blocksPerDay = Math.ceil(plannedDailyMinutes / 45)

  let subjectIndex = 0

  for (
    let day = 0;
    day < dayCount && sessions.length < 12;
    day++
  ) {
    const date = new Date(start)
    date.setDate(start.getDate() + day)

    let remaining = plannedDailyMinutes

    for (
      let block = 0;
      block < blocksPerDay &&
      remaining > 0 &&
      sessions.length < 12;
      block++
    ) {
      const duration = Math.min(45, remaining)
      const subject =
        input.subjects[subjectIndex % input.subjects.length]

      sessions.push({
        id: `${planId}-session-${day}-${block}`,
        subject,
        date: date.toISOString().slice(0, 10),
        durationMinutes: duration,
        completed: false,
        missed: false,
      })

      subjectIndex++
      remaining -= duration
    }
  }

  return sessions
}


export async function generatePlan(
  input: PlanInput,
  operationId: string,
): Promise<StudyPlan> {
  return runIdempotently(
    operationId,
    input,
    async () => {
      await simulateRequest()

      const planId = `plan-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`

      const sessions =
        currentScenario === 'emptyPlan'
          ? []
          : makeSessions(input, planId)

      const plan: StudyPlan = {
        id: planId,
        input,
        sessions,
        version: 1,
        createdAt: new Date().toISOString(),
        unallocatedMinutes: 0,
      }

      if (currentScenario === 'malformedPlan') {
        return {
          ...plan,
          sessions: [
            {
              id: `${planId}-invalid-session`,
              subject: input.subjects[0],
              date: input.examDate,
              durationMinutes: -30,
              completed: false,
              missed: false,
            },
          ],
        }
      }

      plans.set(plan.id, plan)

      return plan
    },
  )
}

export async function getPlan(planId: string): Promise<StudyPlan> {
  await simulateRequest()

  const plan = plans.get(planId)

  if (!plan) {
    throw new Error('Study plan not found.')
  }

  return structuredClone(plan)
}

export async function setSessionCompletion(
  sessionId: string,
  completed: boolean,
  expectedVersion: number,
  operationId: string,
): Promise<StudyPlan> {
  return runIdempotently(
    operationId,
    { sessionId, completed, expectedVersion },
    async () => {
      await simulateRequest()

      const plan = [...plans.values()].find((item) =>
        item.sessions.some((session) => session.id === sessionId),
      )

      if (!plan) {
        throw new Error('Session not found.')
      }

      if (currentScenario === 'completionFailure') {
        throw new ApiError(
          'Unable to save session progress. Please try again.',
          500,
        )
      }

      if (currentScenario === 'versionConflict') {
        plan.version++
      }

      if (plan.version !== expectedVersion) {
        throw new ApiError(
          'This plan was updated elsewhere. Refresh the plan before trying again.',
          409,
        )
      }

      const session = plan.sessions.find(
        (item) => item.id === sessionId,
      )

      if (!session) {
        throw new Error('Session not found.')
      }

      session.completed = completed

      if (completed) {
        session.missed = false
      }

      plan.version++

      return plan
    },
  )
}

export async function markSessionMissed(
  sessionId: string,
  expectedVersion: number,
  operationId: string,
): Promise<StudyPlan> {
  return runIdempotently(
    operationId,
    { sessionId, expectedVersion },
    async () => {
      await simulateRequest()

      const plan = [...plans.values()].find((item) =>
        item.sessions.some((session) => session.id === sessionId),
      )

      if (!plan) {
        throw new Error('Session not found.')
      }

      if (plan.version !== expectedVersion) {
        throw new Error('Plan has changed. Please refresh and try again.')
      }

      const updatedPlan = structuredClone(plan)

      const missedSession = updatedPlan.sessions.find(
        (session) => session.id === sessionId,
      )

      if (!missedSession) {
        throw new Error('Session not found.')
      }

      if (missedSession.completed) {
        throw new Error('A completed session cannot be marked as missed.')
      }

      if (missedSession.missed) {
        return updatedPlan
      }

      missedSession.missed = true

      if (updatedPlan.input.adjustSchedule) {
        let minutesToRedistribute = missedSession.durationMinutes

        const futureDates = [
          ...new Set(
            updatedPlan.sessions
              .filter((session) => session.date > missedSession.date)
              .map((session) => session.date),
          ),
        ].sort()

        for (const date of futureDates) {
          const minutesAlreadyPlanned = updatedPlan.sessions
            .filter((session) => session.date === date)
            .reduce(
              (total, session) => total + session.durationMinutes,
              0,
            )

          let availableMinutes =
            updatedPlan.input.dailyMinutes - minutesAlreadyPlanned

          while (
            minutesToRedistribute > 0 &&
            availableMinutes >= 15
          ) {
            const duration = Math.min(
              45,
              minutesToRedistribute,
              availableMinutes,
            )

            if (duration < 15) break

            const catchUpIndex = updatedPlan.sessions.filter(
              (session) => session.date === date,
            ).length

            updatedPlan.sessions.push({
              id: `${updatedPlan.id}-catchup-${missedSession.id}-${date}-${catchUpIndex}`,
              subject: missedSession.subject,
              date,
              durationMinutes: duration,
              completed: false,
              missed: false,
            })

            minutesToRedistribute -= duration
            availableMinutes -= duration
          }

          if (minutesToRedistribute === 0) break
        }

        if (minutesToRedistribute > 0) {
          updatedPlan.unallocatedMinutes += minutesToRedistribute
        }
      }

      updatedPlan.version++
      plans.set(updatedPlan.id, updatedPlan)

      return updatedPlan
    },
  )
}
