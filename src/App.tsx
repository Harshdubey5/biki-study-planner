
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  GraduationCap,
  Sparkles,
  Target,
} from 'lucide-react'
import './App.css'
import type { StudyPlan, ApiScenario, Subject } from './types'
import {
  generatePlan,
  setSessionCompletion,
  markSessionMissed,
  setScenario,
  ApiError,
} from './mockApi'
import { z } from 'zod'


const subjectSchema = z.enum([
  'Mathematics',
  'Science',
  'English',
  'History',
])


const studyPlanSchema = z
  .object({
    id: z.string().min(1),

    input: z.object({
      examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      dailyMinutes: z.number().int().min(30).max(240),
      subjects: z.array(subjectSchema).min(1),
      adjustSchedule: z.boolean(),
    }),

    sessions: z
      .array(
        z.object({
          id: z.string().min(1),
          subject: subjectSchema,
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          durationMinutes: z.number().int().positive(),
          completed: z.boolean(),
          missed: z.boolean(),
        }),
      )
      .max(12),

    version: z.number().int().positive(),
    createdAt: z.string().datetime(),
    unallocatedMinutes: z.number().int().nonnegative(),
  })
  .superRefine((plan, context) => {
    const sessionIds = new Set<string>()
    const dailyMinutes = new Map<string, number>()
    const sessionsByDate = new Map<string, typeof plan.sessions>()

    for (const session of plan.sessions) {
      if (sessionIds.has(session.id)) {
        context.addIssue({
          code: 'custom',
          message: `Duplicate session ID: ${session.id}`,
          path: ['sessions'],
        })
      }

      sessionIds.add(session.id)

      const total =
        (dailyMinutes.get(session.date) ?? 0) +
        session.durationMinutes

      dailyMinutes.set(session.date, total)

      const dateSessions = sessionsByDate.get(session.date) ?? []
      dateSessions.push(session)
      sessionsByDate.set(session.date, dateSessions)

      if (
        session.date <= '2026-12-07' ||
        session.date >= plan.input.examDate
      ) {
        context.addIssue({
          code: 'custom',
          message: 'A session has an invalid study date.',
          path: ['sessions'],
        })
      }

      if (session.durationMinutes % 15 !== 0) {
        context.addIssue({
          code: 'custom',
          message: 'Session durations must be in 15-minute increments.',
          path: ['sessions'],
        })
      }

      if (!plan.input.subjects.includes(session.subject)) {
        context.addIssue({
          code: 'custom',
          message: 'A session uses a subject not selected by the learner.',
          path: ['sessions'],
        })
      }
    }

    if (sessionsByDate.size > 7) {
      context.addIssue({
        code: 'custom',
        message: 'A plan cannot contain more than seven study days.',
        path: ['sessions'],
      })
    }

    for (const [date, total] of dailyMinutes) {
      if (total > plan.input.dailyMinutes) {
        context.addIssue({
          code: 'custom',
          message: `Daily study capacity exceeded on ${date}.`,
          path: ['sessions'],
        })
      }
    }
  })

const SUBJECTS: Subject[] = [
  'Mathematics',
  'Science',
  'English',
  'History',
]

const DEMO_TODAY = '2026-12-07'

function App() {
  const requestVersion = useRef(0)
  const [examDate, setExamDate] = useState('')
  const [dailyMinutes, setDailyMinutes] = useState(90)
  const [selectedSubjects, setSelectedSubjects] = useState<Subject[]>([
    'Mathematics',
    'Science',
  ])
  const [adjustSchedule, setAdjustSchedule] = useState(true)

  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const [plan, setPlan] = useState<StudyPlan | null>(null)
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState('')
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0)
  const [scenario, setScenarioState] = useState<ApiScenario>('success')
  const [updatingSession, setUpdatingSession] = useState<string | null>(null)
  const [isRestored, setIsRestored] = useState(false)

  useEffect(() => {
    if (retryAfterSeconds <= 0) return

    const timer = window.setTimeout(() => {
      setRetryAfterSeconds((seconds) => seconds - 1)
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [retryAfterSeconds])

  useEffect(() => {
    try {
      const saved = localStorage.getItem('biki-study-planner')

      if (!saved) {
        return
      }

      const parsed = JSON.parse(saved)

      const savedInputSchema = z.object({
        examDate: z.string(),
        dailyMinutes: z.number().int().min(30).max(240),
        subjects: z.array(subjectSchema),
        adjustSchedule: z.boolean(),
      })

      const inputResult = savedInputSchema.safeParse(parsed.input)

      if (inputResult.success) {
        setExamDate(inputResult.data.examDate)
        setDailyMinutes(inputResult.data.dailyMinutes)
        setSelectedSubjects(inputResult.data.subjects)
        setAdjustSchedule(inputResult.data.adjustSchedule)
      }

      if (parsed.plan) {
        const planResult = studyPlanSchema.safeParse(parsed.plan)

        if (planResult.success) {
          setPlan(planResult.data)
          setSubmitted(true)
        }
      }

    } catch {
      console.error('Unable to restore saved study planner data.')
    } finally {
      setIsRestored(true)
    }
  }, [])

  useEffect(() => {
    if (!isRestored) return

    const savedState = {
      input: {
        examDate,
        dailyMinutes,
        subjects: selectedSubjects,
        adjustSchedule,
      },
      plan,
    }

    try {
      localStorage.setItem(
        'biki-study-planner',
        JSON.stringify(savedState),
      )

    } catch (err) {
      console.error('Study planner persistence error:', err)
      setApiError('Unable to save your study planner data.')
    }
  }, [
    isRestored,
    examDate,
    dailyMinutes,
    selectedSubjects,
    adjustSchedule,
    plan,
  ])

  function toggleSubject(subject: Subject) {
    requestVersion.current++

    setSelectedSubjects((current) =>
      current.includes(subject)
        ? current.filter((item) => item !== subject)
        : [...current, subject],
    )
    setError('')
    setSubmitted(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (loading || updatingSession) return

    if (!examDate) {
      setError('Please choose your exam date.')
      return
    }

    if (examDate <= DEMO_TODAY) {
      setError('Your exam date must be after December 7, 2026.')
      return
    }

    if (selectedSubjects.length === 0) {
      setError('Choose at least one subject to continue.')
      return
    }

    setError('')
    setApiError('')
    setLoading(true)
    const currentRequestVersion = requestVersion.current

    try {
      // Existing generatePlan request
      const result = await generatePlan(
        {
          examDate,
          dailyMinutes,
          subjects: selectedSubjects,
          adjustSchedule,
        },
        crypto.randomUUID(),
      )

      if (currentRequestVersion !== requestVersion.current) {
        return
      }

      const validation = studyPlanSchema.safeParse(result)

      if (!validation.success) {
        throw new Error(
          'The planner returned an invalid study plan. Please try again.',
        )
      }

      setPlan(validation.data)
      setSubmitted(true)


    } catch (err) {

      if (currentRequestVersion !== requestVersion.current) {
        return
      }

      setApiError(
        err instanceof Error ? err.message : 'Something went wrong.',
      )

      if (err instanceof ApiError && err.retryAfterMs) {
        setRetryAfterSeconds(
          Math.ceil(err.retryAfterMs / 1000),
        )
      } else {
        setRetryAfterSeconds(0)
      }

    } finally {
      setLoading(false)
    }
  }

  async function toggleSession(sessionId: string) {
    if (!plan || updatingSession || loading) return

    const session = plan.sessions.find((item) => item.id === sessionId)
    if (!session || session.missed) return

    setUpdatingSession(sessionId)
    setApiError('')

    try {
      const updatedPlan = await setSessionCompletion(
        sessionId,
        !session.completed,
        plan.version,
        crypto.randomUUID(),
      )

      setPlan(updatedPlan)
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Unable to update session.',
      )
    } finally {
      setUpdatingSession(null)
    }
  }

  async function handleMarkMissed(sessionId: string) {
    if (!plan || updatingSession || loading) return

    const session = plan.sessions.find((item) => item.id === sessionId)

    if (!session || session.completed || session.missed) return

    setUpdatingSession(sessionId)
    setApiError('')

    try {
      const updatedPlan = await markSessionMissed(
        sessionId,
        plan.version,
        crypto.randomUUID(),
      )

      setPlan(updatedPlan)
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Unable to reschedule this session.',
      )
    } finally {
      setUpdatingSession(null)
    }
  }

  function handleScenarioChange(value: string) {
    const nextScenario = value as ApiScenario
    setScenarioState(nextScenario)
    setScenario(nextScenario)
  }

  // Exclude missed original sessions from active planned minutes.
  // Their replacement catch-up sessions are counted separately.
  const activeSessions =
    plan?.sessions.filter((session) => !session.missed) ?? []

  const plannedMinutes = activeSessions.reduce(
    (total, session) => total + session.durationMinutes,
    0,
  )

  const completedMinutes =
    activeSessions
      .filter((session) => session.completed)
      .reduce(
        (total, session) => total + session.durationMinutes,
        0,
      )

  const completedSessions = activeSessions.filter(
    (session) => session.completed,
  ).length

  const missedSessions =
    plan?.sessions.filter((session) => session.missed).length ?? 0

  const remainingMinutes = plannedMinutes - completedMinutes

  const hasUnsavedChanges =
    plan !== null &&
    (
      examDate !== plan.input.examDate ||
      dailyMinutes !== plan.input.dailyMinutes ||
      adjustSchedule !== plan.input.adjustSchedule ||
      JSON.stringify(selectedSubjects) !==
        JSON.stringify(plan.input.subjects)
    )


  const sortedSessions = plan
    ? [...plan.sessions].sort((a, b) => a.date.localeCompare(b.date))
    : []

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="BIKI Study Planner home">
          <span className="brand-icon">
            <BookOpen size={21} />
          </span>
          <span className="brand-name">
            biki<span>.</span>
          </span>
        </a>

        <div className="topbar-note">
          <span className="online-dot" />
          Your little study companion
        </div>

        <div className="avatar" aria-label="Student">
          S
        </div>
      </header>

      <div className="page-content">
        <section className="welcome-section">
          <div>
            <div className="eyebrow">
              <Sparkles size={15} />
              MAKE YOUR DAYS COUNT
            </div>

            <h1>
              Big goals, <span>small steps.</span>
            </h1>

            <p className="welcome-description">
              A little progress every day goes a long way.
              Let's make a plan that works for you.
            </p>
          </div>

          <div className="welcome-illustration" aria-hidden="true">
            <div className="illustration-sun" />

            <div className="illustration-book book-one">
              <BookOpen size={26} />
            </div>

            <div className="illustration-book book-two">
              <GraduationCap size={28} />
            </div>

            <div className="illustration-star star-one">✳</div>
            <div className="illustration-star star-two">✦</div>
          </div>
        </section>

        <div className="scenario-control">
          <label htmlFor="scenario">Demo API scenario</label>

          <select
            id="scenario"
            value={scenario}
            onChange={(event) => handleScenarioChange(event.target.value)}
          >
            <option value="success">Success</option>
            <option value="failure">Server failure (500)</option>
            <option value="slow">Slow response</option>
            <option value="offline">Offline</option>
            <option value="rateLimited">Rate limited (429)</option>
            <option value="serviceUnavailable">Service unavailable (503)</option>
            <option value="timeout">Request timeout (408)</option>
            <option value="emptyPlan">Empty plan</option>
            <option value="malformedPlan">Malformed plan</option>
            <option value="completionFailure">Completion failure</option>
            <option value="versionConflict">Version conflict (409)</option>
          </select>
        </div>

        <section className="planner-grid">
          <form className="planner-card" onSubmit={handleSubmit}>
            <div className="card-heading">
              <div className="heading-icon">
                <Target size={20} />
              </div>

              <div>
                <h2>Let's build your study plan</h2>
                <p>Tell us a little about your upcoming exam.</p>
              </div>
            </div>

            <div className="form-section">
              <label className="field-label" htmlFor="exam-date">
                <CalendarDays size={16} />
                When is your exam?
              </label>

              <input
                id="exam-date"
                type="date"
                min="2026-12-08"
                value={examDate}
                onChange={(event) => {
                  requestVersion.current++
                  setExamDate(event.target.value)
                  setError('')
                  setSubmitted(false)
                }}
                className="date-input"
              />

              <span className="field-hint">
                We'll spread your study sessions across the days you have left.
              </span>
            </div>

            <div className="form-section">
              <div className="field-label">
                <BookOpen size={16} />
                What subjects do you need to study?
              </div>

              <div className="subject-grid">
                {SUBJECTS.map((subject) => {
                  const isSelected = selectedSubjects.includes(subject)

                  return (
                    <button
                      key={subject}
                      type="button"
                      onClick={() => toggleSubject(subject)}
                      className={`subject-option ${isSelected ? 'selected' : ''}`}
                      aria-pressed={isSelected}
                    >
                      <span className="subject-check">
                        {isSelected && <Check size={14} />}
                      </span>
                      {subject}
                    </button>
                  )
                })}
              </div>

              <span className="field-hint">
                Select at least one subject.
              </span>
            </div>

            <div className="form-section">
              <div className="field-label">
                <Clock3 size={16} />
                How much time can you study each day?
              </div>

              <div className="duration-display">
                <span className="duration-number">{dailyMinutes}</span>
                <span className="duration-unit">minutes / day</span>
              </div>

              <input
                type="range"
                min="30"
                max="240"
                step="15"
                value={dailyMinutes}
                onChange={(event) => {
                  requestVersion.current++
                  setDailyMinutes(Number(event.target.value))
                  setSubmitted(false)
                }}
                className="duration-slider"
                aria-label="Daily study time in minutes"
              />

              <div className="range-labels">
                <span>30 min</span>
                <span>4 hours</span>
              </div>
            </div>

            <div className="adjust-card">
              <div className="adjust-icon">
                <Sparkles size={18} />
              </div>

              <div className="adjust-copy">
                <strong>Keep me on track</strong>
                <p>Adjust future sessions if I fall behind.</p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={adjustSchedule}
                aria-label="Adjust future sessions when I fall behind"
                className={`toggle ${adjustSchedule ? 'toggle-on' : ''}`}
                onClick={() => {
                  requestVersion.current++
                  setAdjustSchedule((value) => !value)
                  setSubmitted(false)
                }}
              >
                <span className="toggle-thumb" />
              </button>
            </div>

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="generate-button"
              disabled={loading}
            >
              {loading
                ? 'Building your plan...'
                : submitted
                  ? 'Plan generated'
                  : 'Create my study plan'}

              <ArrowRight size={18} />
            </button>

            <p className="form-footnote">
              <Sparkles size={13} />
              Your plan will be made just for you.
            </p>
          </form>

          <aside className="side-panel">
            <div className="preview-card">
              <div className="preview-top">
                <span className="preview-label">YOUR STUDY JOURNEY</span>
                <div className="preview-sparkle">
                  <Sparkles size={18} />
                </div>
              </div>

              <div className="preview-graphic">
                <div className="preview-circle circle-outer" />
                <div className="preview-circle circle-middle" />

                <div className="preview-circle circle-inner">
                  <GraduationCap size={36} />
                </div>

                <div className="preview-floating floating-book">
                  <BookOpen size={20} />
                </div>

                <div className="preview-floating floating-star">✦</div>
              </div>

              <h3>One day at a time.</h3>

              <p>
                You don't have to figure it all out. We'll break your goal into
                small, manageable study sessions.
              </p>

              <div className="preview-divider" />

              <div className="preview-stat">
                <div className="stat-icon">
                  <Clock3 size={17} />
                </div>

                <div>
                  <strong>{dailyMinutes} min a day</strong>
                  <span>Time set aside for you</span>
                </div>
              </div>

              <div className="preview-stat">
                <div className="stat-icon stat-icon-yellow">
                  <BookOpen size={17} />
                </div>

                <div>
                  <strong>{selectedSubjects.length} subjects selected</strong>
                  <span>
                    {selectedSubjects.length > 0
                      ? selectedSubjects.join(', ')
                      : 'Choose your subjects to get started'}
                  </span>
                </div>
              </div>
            </div>

            <div className="encouragement-card">
              <span className="encouragement-star">✳</span>

              <div>
                <strong>Progress over perfection.</strong>
                <p>Showing up is already a win.</p>
              </div>
            </div>
          </aside>
        </section>

        {loading && (
          <div className="api-message loading-message" role="status">
            <Sparkles size={18} />
            <span>Building your personalized study plan...</span>
          </div>
        )}


        {apiError && (
          <div className="api-message error-message" role="alert">
            <div>
              <strong>Something went wrong</strong>
              <p>{apiError}</p>

              {retryAfterSeconds > 0 && (
                <p>
                  You can retry in {retryAfterSeconds} seconds.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setApiError('')
                document
                  .querySelector<HTMLFormElement>('.planner-card')
                  ?.requestSubmit()
              }}
              disabled={loading || retryAfterSeconds > 0}
            >
              {retryAfterSeconds > 0
                ? `Retry in ${retryAfterSeconds}s`
                : 'Retry'}
            </button>
          </div>
        )}

        {plan && (
          <section className="generated-plan">
            <div className="plan-header">
              <div>
                <div className="eyebrow">YOUR PLAN IS READY ✨</div>
                <h2>Your study roadmap</h2>
                <p>One session at a time. You've got this.</p>
              </div>

              <button
                type="button"
                className="generate-button"
                onClick={() => {
                  setPlan(null)
                  setSubmitted(false)
                  setApiError('')
                }}
              >
                Create new plan
              </button>
            </div>

            {hasUnsavedChanges && (
              <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                You have unsaved changes. Generate a new plan to apply them.
              </div>
            )}

            <div className="plan-summary">
              <div className="summary-card">
                <span>Planned</span>
                <strong>{plannedMinutes} min</strong>
              </div>

              <div className="summary-card">
                <span>Completed</span>
                <strong>{completedMinutes} min</strong>
              </div>

              <div className="summary-card">
                <span>Remaining</span>
                <strong>{remainingMinutes} min</strong>
              </div>
            </div>

            <div className="plan-summary">
              <div className="summary-card">
                <span>Sessions completed</span>
                <strong>
                  {completedSessions} / {activeSessions.length}
                </strong>
              </div>

              <div className="summary-card">
                <span>Sessions missed</span>
                <strong>{missedSessions}</strong>
              </div>
            </div>

            {plan.unallocatedMinutes > 0 && (
              <div className="api-message error-message" role="status">
                <div>
                  <strong>Some study time is still unplanned</strong>
                  <p>
                    {plan.unallocatedMinutes} minutes could not fit into
                    your remaining schedule. Consider extending your study
                    time or exam preparation period.
                  </p>
                </div>
              </div>
            )}

            
          <div className="session-list">
            {sortedSessions.length === 0 ? (
              <div className="api-message" role="status">
                <div>
                  <strong>No study sessions generated</strong>
                  <p>
                    We couldn't create any study sessions for these inputs.
                    Try choosing a different exam date or adjusting your
                    available study time.
                  </p>
                </div>
              </div>
            ) : (
              sortedSessions.map((session) => (
                <article className="session-card" key={session.id}>
                  <div
                    className={`session-indicator ${
                      session.completed
                        ? 'complete'
                        : session.missed
                          ? 'missed'
                          : ''
                    }`}
                  >
                    {session.completed ? (
                      <Check size={18} />
                    ) : session.missed ? (
                      <span>!</span>
                    ) : (
                      <BookOpen size={18} />
                    )}
                  </div>

                  <div className="session-details">
                    <strong>{session.subject}</strong>

                    <span>
                      {new Date(`${session.date}T12:00:00`).toLocaleDateString(
                        'en-IN',
                        {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        },
                      )}
                      {' · '}
                      {session.durationMinutes} minutes
                    </span>

                    {session.missed && (
                      <span className="missed-label">Missed session</span>
                    )}
                  </div>

                  <div className="session-actions">
                    <button
                      type="button"
                      className={`session-complete-button ${
                        session.completed ? 'done' : ''
                      }`}
                      onClick={() => toggleSession(session.id)}
                      disabled={
                        updatingSession !== null || session.missed
                      }
                    >
                      {updatingSession === session.id
                        ? 'Updating...'
                        : session.missed
                          ? 'Missed'
                          : session.completed
                            ? 'Completed'
                            : 'Mark complete'}
                    </button>

                    {!session.completed && !session.missed && (
                      <button
                        type="button"
                        className="session-missed-button"
                        onClick={() => handleMarkMissed(session.id)}
                        disabled={updatingSession !== null}
                      >
                        {updatingSession === session.id
                          ? 'Updating...'
                          : 'Mark missed'}
                      </button>
                    )}
                  </div>
              </article>
              ))
            )}
          </div>
          </section>
        )}
      </div>
    </main>
  )
}

export default App
