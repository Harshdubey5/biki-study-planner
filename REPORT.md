# BIKI Study Planner — Implementation Report

## 1. Project Overview

BIKI Study Planner is a responsive frontend application designed to help learners create a study schedule based on their exam date, selected subjects, and available daily study time.

The application also allows learners to track session completion and respond to missed study sessions.

The implementation focuses on predictable state management, API failure handling, input validation, request safety, and a usable learner experience.

## 2. Main Implementation Decisions

### React and TypeScript

React was used to build the interactive interface, while TypeScript provides explicit contracts for planner inputs, sessions, plans, and API scenarios.

This makes the application easier to maintain and helps identify incorrect data usage during development.

### Mock API Adapter

A dedicated mock API module simulates asynchronous backend operations.

It supports plan generation, retrieving plans, updating completion status, and marking sessions as missed.

The mock API provides deterministic scenarios for testing different network and server conditions without relying on a live backend.

### Runtime Validation

Zod is used to validate data returned by the mock API before it is accepted by the application.

The application checks important plan properties, including identifiers, session durations, dates, selected subjects, and daily study capacity.

This prevents malformed responses from becoming confirmed application state.

### Request Safety and Idempotency

Request version tracking prevents an older plan-generation response from overwriting a newer user request.

Operation IDs are used to make repeated operations idempotent. Reusing an operation ID with the same payload returns the original result, while a different payload is rejected with a conflict.

### Progress Calculation

Progress values are derived from the session state rather than maintained as independent counters.

This helps keep completed sessions, completed minutes, and remaining minutes consistent when a learner changes session status.

### Browser Persistence

Planner inputs and the last confirmed plan are saved in browser storage so that the learner can restore their work after reloading the page.

This is a frontend demonstration approach, not durable server-side storage.

## 3. User Experience and Interface

The interface follows a clean study-workspace approach, with an emphasis on readable information hierarchy, clear form controls, visible progress, and understandable error messages.

The design uses the BIKI visual reference as inspiration, adapting its visual direction for a focused study-planning workflow.

The development scenario selector is intended for assessment demonstrations and is not a normal learner-facing product feature.

Responsive behaviour should be demonstrated at desktop, tablet, and mobile viewport sizes in the accompanying evidence.

## 4. Testing and Verification

The project includes automated tests using Vitest and React Testing Library.

The ten tests cover form validation, successful generation, progress updates, failed completion handling, malformed responses, failure recovery, and API idempotency.

The following commands were reported as passing:

```bash
npm run typecheck
npm run test
npm run lint
npm run build
```

Manual verification and visual evidence should supplement the automated tests for scenarios not directly covered by the test suite.

## 5. Development and AI Assistance

AI assistance was used as a development aid for understanding requirements, discussing implementation approaches, debugging, and reviewing test coverage.

Implementation decisions and generated suggestions were checked against the running application, TypeScript checks, linting, production builds, and automated tests.

Further details are provided in `AI_USAGE.md`.

## 6. Known Limitations

- The backend is simulated using a frontend mock API.
- The application does not implement real authentication or server-side authorization.
- Browser storage is not a substitute for a persistent database.
- The application is not deployed to a public hosting provider.
- The development scenario selector is intended for demonstration and testing.
- Automated tests cover the documented ten cases; additional manual scenarios should be checked and evidenced separately.

## 7. Future Improvements

If developed beyond the assessment scope, the next improvements would include:

1. Replace the mock API with a real backend and database.
2. Add authentication and server-side authorization.
3. Persist plans and operation records on the server.
4. Add broader automated coverage for missed-session redistribution and rate-limit recovery.
5. Improve accessibility and test the interface across more devices and browsers.
6. Add production monitoring, structured logging, and deployment automation.

## 8. Local Execution

The application can be run locally using:

```bash
npm install
npm run dev
```

Automated verification:

```bash
npm run typecheck
npm run test
npm run lint
npm run build
```

## 9. Submission Reference

GitHub repository:

https://github.com/Harshdubey5/biki-study-planner

Submitted source commit:

`aa3591edfa8502b74945d8cc417074e0f4a2bad1`

The project is submitted as source code with local execution instructions. Public hosting is not included.