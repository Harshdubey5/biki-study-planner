
export type Subject =
  | 'Mathematics'
  | 'Science'
  | 'English'
  | 'History'

export interface PlanInput {
  examDate: string
  dailyMinutes: number
  subjects: Subject[]
  adjustSchedule: boolean
}

export interface StudySession {
  id: string
  subject: Subject
  date: string
  durationMinutes: number
  completed: boolean
  missed: boolean
}

export interface StudyPlan {
  id: string
  input: PlanInput
  sessions: StudySession[]
  version: number
  createdAt: string
  unallocatedMinutes: number
}

export type ApiScenario =
  | 'success'
  | 'failure'
  | 'slow'
  | 'offline'
  | 'rateLimited'
  | 'serviceUnavailable'
  | 'timeout'
  | 'emptyPlan'
  | 'malformedPlan'
  | 'completionFailure'
  | 'versionConflict'
