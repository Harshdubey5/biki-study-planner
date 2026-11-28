
import { useState, type FormEvent } from 'react'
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
import { generatePlan, setSessionCompletion, setScenario } from './mockApi'

const SUBJECTS: Subject[] = [
  'Mathematics',
  'Science',
  'English',
  'History',
]

const DEMO_TODAY = '2026-12-07'

function App() {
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
  const [scenario, setScenarioState] = useState<ApiScenario>('success')
  const [updatingSession, setUpdatingSession] = useState<string | null>(null)

  function toggleSubject(subject: Subject) {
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

    if (loading) return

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

    try {
      const result = await generatePlan(
        {
          examDate,
          dailyMinutes,
          subjects: selectedSubjects,
          adjustSchedule,
        },
        crypto.randomUUID(),
      )

      setPlan(result)
      setSubmitted(true)
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Something went wrong.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function toggleSession(sessionId: string) {
    if (!plan || updatingSession || loading) return

    const session = plan.sessions.find((item) => item.id === sessionId)
    if (!session) return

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

  function handleScenarioChange(value: string) {
    const nextScenario = value as ApiScenario
    setScenarioState(nextScenario)
    setScenario(nextScenario)
  }

  const plannedMinutes =
    plan?.sessions.reduce(
      (total, session) => total + session.durationMinutes,
      0,
    ) ?? 0

  const completedMinutes =
    plan?.sessions
      .filter((session) => session.completed)
      .reduce(
        (total, session) => total + session.durationMinutes,
        0,
      ) ?? 0

  const completedSessions =
    plan?.sessions.filter((session) => session.completed).length ?? 0

  const remainingMinutes = plannedMinutes - completedMinutes

  return (
    <main className="app-shell">
      {/* Header */}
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
        {/* Welcome */}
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

        {/* Developer scenario selector - Step 7 */}
        <div className="scenario-control">
          <label htmlFor="scenario">Demo API scenario</label>

          <select
            id="scenario"
            value={scenario}
            onChange={(event) => handleScenarioChange(event.target.value)}
          >
            <option value="success">Success</option>
            <option value="failure">Server failure</option>
            <option value="slow">Slow response</option>
            <option value="offline">Offline</option>
          </select>
        </div>

        {/* Planner form and preview */}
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

            {/* Exam date */}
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

            {/* Subjects */}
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

            {/* Daily study duration */}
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

            {/* Adjust schedule */}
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
                  setAdjustSchedule((value) => !value)
                  setSubmitted(false)
                }}
              >
                <span className="toggle-thumb" />
              </button>
            </div>

            {/* Form validation error */}
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            {/* Submit */}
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

          {/* Preview panel */}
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

        {/* Step 6: Loading state */}
        {loading && (
          <div className="api-message loading-message" role="status">
            <Sparkles size={18} />
            <span>Building your personalized study plan...</span>
          </div>
        )}

        {/* Step 6: API error and retry */}
        {apiError && (
          <div className="api-message error-message" role="alert">
            <div>
              <strong>Something went wrong</strong>
              <p>{apiError}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setApiError('')
                document
                  .querySelector<HTMLFormElement>('.planner-card')
                  ?.requestSubmit()
              }}
              disabled={loading}
            >
              Retry
            </button>
          </div>
        )}

        {/* Generated study plan */}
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

            {/* Summary */}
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
                  {completedSessions} / {plan.sessions.length}
                </strong>
              </div>
            </div>

            {/* Session list */}
            <div className="session-list">
              {plan.sessions.map((session) => (
                <article className="session-card" key={session.id}>
                  <div
                    className={`session-indicator ${
                      session.completed ? 'complete' : ''
                    }`}
                  >
                    {session.completed ? (
                      <Check size={18} />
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
                  </div>

                  <button
                    type="button"
                    className={`session-complete-button ${
                      session.completed ? 'done' : ''
                    }`}
                    onClick={() => toggleSession(session.id)}
                    disabled={updatingSession !== null}
                  >
                    {updatingSession === session.id
                      ? 'Updating...'
                      : session.completed
                        ? 'Completed'
                        : 'Mark complete'}
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}

export default App
