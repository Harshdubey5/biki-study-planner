# BIKI Study Planner — AI Usage Disclosure

## 1. AI Tools Used

**Tool:** ChatGPT

AI assistance was used during development as a programming and learning assistant.

## 2. Areas Where AI Assistance Was Used

AI assistance supported the following activities:

- Understanding and breaking down the assessment requirements.
- Discussing frontend architecture and TypeScript data contracts.
- Troubleshooting React state-management and asynchronous request issues.
- Reviewing mock API behaviour and failure scenarios.
- Designing and improving automated tests.
- Understanding idempotency, duplicate requests, and stale-response protection.
- Preparing project documentation and submission materials.

## 3. Representative Prompts

The following are representative examples of the types of prompts used during development:

**Prompt 1 — Requirements and architecture**

"Help me understand the frontend assessment requirements and break them into manageable implementation steps. Explain the purpose of each requirement before suggesting an implementation."

**Prompt 2 — Debugging and testing**

"Help me investigate this React and TypeScript issue. Explain why it happens, identify the relevant state or asynchronous behaviour, and suggest a focused fix with tests."

These examples summarize the assistance used; they are not presented as verbatim records of every conversation.

## 4. Independent Verification

AI suggestions were not treated as automatically correct.

The implementation was checked through:

- Running the application locally.
- TypeScript type checking.
- ESLint.
- Production builds.
- Vitest and React Testing Library.
- Manual interaction with the planner and simulated API scenarios.

One important example involved request-version handling. A misplaced stale-request check caused an error involving an undefined variable. The implementation was investigated and corrected, then type checking and the other project checks were run again.

Automated tests were also used to verify idempotent plan generation and session completion, including repeated requests and conflicting payloads.

## 5. Human Review and Responsibility

The developer reviewed and tested the implementation, made decisions about the application behaviour, and checked the results in the local environment.

AI assistance was used to accelerate development and improve understanding, not as a replacement for reviewing or verifying the code.

## 6. Starter Code, Assets, and References

The project was developed using the assessment requirements and the existing project setup.

The following should be identified accurately before final submission:

- Any starter code supplied with the assessment.
- Any third-party UI components or assets used.
- Any fonts, icons, or design resources and their applicable licences.
- The BIKI visual reference used to guide the interface.

Lucide React is used for icons. Other asset or starter-code acknowledgements should be updated if applicable.