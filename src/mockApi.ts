import type { PlanInput, StudyPlan, StudySession, ApiScenario } from './types'

let currentScenario: ApiScenario = 'success'
let plans = new Map<string, StudyPlan>()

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
    throw new Error('Unable to connect. Please check your internet connection.')
  }

  if (currentScenario === 'failure') {
    throw new Error('The planner service is temporarily unavailable.')
  }
}

function makeSessions(input: PlanInput): StudySession[] {
  const sessions: StudySession[] = []
  const start = new Date('2026-12-08T12:00:00')
  const exam = new Date(`${input.examDate}T12:00:00`)

  const dayCount = Math.max(
    1,
    Math.floor((exam.getTime() - start.getTime()) / 86400000) + 1,
  )

  const blocksPerDay = Math.ceil(input.dailyMinutes / 45)

  let subjectIndex = 0

  for (let day = 0; day < dayCount; day++) {
    const date = new Date(start)
    date.setDate(start.getDate() + day)

    let remaining = input.dailyMinutes

    for (
      let block = 0;
      block < blocksPerDay && remaining > 0;
      block++
    ) {
      const duration = Math.min(45, remaining)

      const subject = input.subjects[
        subjectIndex % input.subjects.length
      ]

      sessions.push({
        id: `session-${day}-${block}`,
        subject,
        date: date.toISOString().slice(0, 10),
        durationMinutes: duration,
        completed: false,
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
  // operationId is reserved for idempotency support
  void operationId

  await simulateRequest()

  const plan: StudyPlan = {
    id: `plan-${Date.now()}`,
    input,
    sessions: makeSessions(input),
    version: 1,
    createdAt: new Date().toISOString(),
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
  plan.version++

  plans.set(plan.id, plan)

  return structuredClone(plan)
}
