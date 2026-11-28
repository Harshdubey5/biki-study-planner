
import type {
  PlanInput,
  StudyPlan,
  StudySession,
  ApiScenario,
} from './types'

let currentScenario: ApiScenario = 'success'
const plans = new Map<string, StudyPlan>()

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
    throw new Error(
      'Unable to connect. Please check your internet connection.',
    )
  }

  if (currentScenario === 'failure') {
    throw new Error('The planner service is temporarily unavailable.')
  }
}

function makeSessions(
  input: PlanInput,
  planId: string,
): StudySession[] {
  const sessions: StudySession[] = []
  const start = new Date('2026-12-08T12:00:00')
  const exam = new Date(`${input.examDate}T12:00:00`)

  const dayCount = Math.max(
    1,
    Math.floor((exam.getTime() - start.getTime()) / 86400000) + 1,
  )

  // Reserve 15 minutes each day for possible catch-up work.
  const plannedDailyMinutes = input.dailyMinutes - 15
  const blocksPerDay = Math.ceil(plannedDailyMinutes / 45)

  let subjectIndex = 0

  for (let day = 0; day < dayCount; day++) {
    const date = new Date(start)
    date.setDate(start.getDate() + day)

    let remaining = plannedDailyMinutes

    for (
      let block = 0;
      block < blocksPerDay && remaining > 0;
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
  // Idempotency support will be added in a later step.
  void operationId

  await simulateRequest()

  const planId = `plan-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`

  const plan: StudyPlan = {
    id: planId,
    input,
    sessions: makeSessions(input, planId),
    version: 1,
    createdAt: new Date().toISOString(),
    unallocatedMinutes: 0,
  }

  plans.set(plan.id, plan)

  return structuredClone(plan)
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
  void operationId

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

  const session = plan.sessions.find((item) => item.id === sessionId)

  if (!session) {
    throw new Error('Session not found.')
  }

  session.completed = completed

  if (completed) {
    session.missed = false
  }

  plan.version++

  return structuredClone(plan)
}

export async function markSessionMissed(
  sessionId: string,
  expectedVersion: number,
  operationId: string,
): Promise<StudyPlan> {
  void operationId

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

  // Work on a copy so a failed adjustment cannot partially change the plan.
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
        .reduce((total, session) => total + session.durationMinutes, 0)

      let availableMinutes =
        updatedPlan.input.dailyMinutes - minutesAlreadyPlanned

      while (minutesToRedistribute > 0 && availableMinutes >= 15) {
        const duration = Math.min(
          45,
          minutesToRedistribute,
          availableMinutes,
        )

        // All generated durations are in 15-minute increments.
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

  return structuredClone(updatedPlan)
}
