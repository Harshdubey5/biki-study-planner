# BIKI Study Planner

A responsive study-planning application that helps learners create a study schedule, track completed sessions, and recover when they fall behind.

## Features

- Generate a study plan using an exam date, selected subjects, and daily study-time availability.
- Select Mathematics, Science, English, and History.
- Adjust daily study time between 30 and 240 minutes in 15-minute increments.
- Mark study sessions as complete or missed.
- Track planned, completed, and remaining study time.
- Redistribute missed study time across future sessions when schedule adjustment is enabled.
- Preserve planner inputs and the last confirmed plan across browser reloads.
- Handle API failures, slow responses, offline scenarios, rate limiting, and malformed API responses.
- Prevent stale asynchronous responses from overwriting newer user requests.
- Validate API responses before accepting them into application state.
- Prevent duplicate operations through idempotency keys.

## Technology Stack

- React
- TypeScript
- Vite
- Tailwind CSS
- TanStack Query
- Zod
- Lucide React
- Vitest
- React Testing Library

## Requirements

- Node.js
- npm

## Run Locally

Clone the repository:

```bash
git clone https://github.com/Harshdubey5/biki-study-planner.git
cd biki-study-planner
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL printed in the terminal by Vite.

## Available Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm run test` | Run automated tests |
| `npm run preview` | Preview the production build locally |

## Testing

Run the automated test suite:

```bash
npm run test
```

The tests cover:

- Form validation when the exam date is missing.
- Successful plan generation.
- Updating completed study time.
- Handling failed session-completion requests without incorrectly counting progress.
- Rejecting malformed API responses.
- Recovering from a plan-generation failure.
- Idempotent handling of repeated generation requests.
- Conflicting payloads using the same operation ID.
- Preventing duplicate session-completion updates.
- Conflicting session-completion operations.

Run all quality checks:

```bash
npm run typecheck
npm run test
npm run lint
npm run build
```

## Architecture Overview

The application separates the learner-facing React interface from the mock API implementation.

- `src/App.tsx` — main planner interface and application state.
- `src/mockApi.ts` — simulated API operations, scenarios, plan state, and idempotency handling.
- `src/types.ts` — shared TypeScript contracts.
- `src/App.test.tsx` — UI and interaction tests.
- `src/mockApi.test.ts` — API behaviour and idempotency tests.
- `src/test/setup.ts` — Vitest and Testing Library setup.

The mock API makes the application testable without requiring a live backend or external AI service.

## API Scenarios

The development scenario selector can be used to simulate different API conditions, including success, failure, slow responses, offline behaviour, rate limiting, service unavailability, timeouts, empty plans, malformed responses, completion failures, and version conflicts.

This is a frontend assessment implementation. It does not require a production backend, authentication service, or external calendar integration.

## Persistence and Limitations

The browser stores the learner's planner inputs and last confirmed plan locally. This is intended for the assessment demonstration and is not a substitute for server-side persistence in a multi-device production application.

The API is simulated in the browser. A production implementation would require a persistent backend, authenticated user accounts, server-side authorization, durable operation records, and appropriate database transaction handling.

## Repository

[GitHub – BIKI Study Planner](https://github.com/Harshdubey5/biki-study-planner)

## Submission Build

The submitted source is associated with commit:

`aa3591edfa8502b74945d8cc417074e0f4a2bad1`

Hosting is not configured. The application is intended to be run locally using the instructions above.