# BIKI Study Planner — State Matrix

This document records the important application states, expected behaviour, recovery paths, and available automated test evidence.

## 1. Form and Plan Generation

| Scenario | Expected behaviour | Recovery | Evidence |
|---|---|---|---|
| No exam date selected | Display an inline validation message and do not generate a plan. | Select a valid exam date and submit again. | `App.test.tsx` — missing exam date |
| No subjects selected | Display validation and prevent plan generation. | Select at least one subject. | Manual verification required |
| Valid inputs | Generate and display a study roadmap. | Continue using the generated sessions. | `App.test.tsx` — successful generation |
| Exam date is invalid or not after the demo date | Prevent submission and display validation. | Select a valid future date. | Manual verification required |
| API returns an empty plan | Handle the empty result as a distinct state rather than treating it as completed progress. | Change inputs or retry. | Manual verification required |
| API returns malformed plan data | Reject the response instead of accepting invalid data. | Retry after switching to a successful scenario. | `App.test.tsx` — malformed response |

## 2. API Failure and Recovery

| Scenario | Expected behaviour | Recovery | Evidence |
|---|---|---|---|
| Server failure | Display an understandable error and preserve the user's inputs. | Retry the request. | `App.test.tsx` — generation failure and retry |
| Slow response | Keep the loading state visible while waiting. | Wait for the response. | Manual verification required |
| Offline response | Display an API error without crashing the interface. | Restore the successful scenario and retry. | Manual verification required |
| HTTP 429 | Display rate-limit feedback and respect the supplied retry delay. | Retry when the countdown permits. | Manual verification required |
| HTTP 503 | Display a service-unavailable error. | Retry after service recovery. | Manual verification required |
| Timeout | Display an understandable request failure. | Retry the request. | Manual verification required |
| Completion API failure | Do not count the session as completed when the update fails. | Retry the completion action. | `App.test.tsx` — failed completion |
| Version conflict | Reject an update based on an outdated plan version. | Reconcile with the latest server state before retrying. | Manual verification required |

## 3. Study Session Progress

| Scenario | Expected behaviour | Recovery | Evidence |
|---|---|---|---|
| Mark a session complete | Update completed status and completed minutes. | Completion can be reversed. | `App.test.tsx` — completion update |
| Mark a session incomplete | Revert the session's completion status and recalculate progress. | Mark complete again when appropriate. | Manual verification required |
| Mark a session missed | Mark it missed and apply future schedule adjustment when enabled. | Review the updated schedule. | Manual verification required |
| Insufficient future study time | Preserve the missed session and report any unallocated study time. | Adjust the plan or available time. | Manual verification required |
| Schedule adjustment disabled | Do not redistribute missed study time automatically. | Enable the adjustment setting for future actions. | Manual verification required |

## 4. Persistence and Request Safety

| Scenario | Expected behaviour | Recovery | Evidence |
|---|---|---|---|
| Reload after saving a plan | Restore saved inputs and the last confirmed plan from browser storage. | Continue using the restored plan. | Manual verification required |
| Inputs change after plan generation | Indicate that the form has unsaved changes. | Generate a new plan to apply the changes. | Manual verification required |
| Older generation request returns late | Do not allow the stale response to overwrite newer user intent. | Use the latest valid request result. | Manual verification required |
| Same operation ID and same payload | Return the original result instead of executing the operation twice. | No additional action required. | `mockApi.test.ts` — simultaneous generation |
| Same operation ID and different payload | Reject the conflicting operation with HTTP-style status 409. | Use a new operation ID for a new operation. | `mockApi.test.ts` — generation conflict |
| Repeat successful completion with same operation ID | Return the original result without incrementing the version again. | No additional action required. | `mockApi.test.ts` — completion replay |
| Reuse completion operation ID with different payload | Reject the conflicting operation. | Use a new operation ID. | `mockApi.test.ts` — completion conflict |

## 5. Automated Test Summary

The automated suite contains ten tests:

**Application tests (`src/App.test.tsx`)**
1. Missing exam date validation.
2. Successful study-plan generation.
3. Completion progress update.
4. Failed completion does not count progress.
5. Malformed API response rejection.
6. Recovery after generation failure.

**Mock API tests (`src/mockApi.test.ts`)**
1. Simultaneous generation requests with the same operation ID and payload.
2. Conflicting generation payload using the same operation ID.
3. Repeated completion with the same operation ID.
4. Conflicting completion payload using the same operation ID.

## 6. Verification Status

The developer reported successful execution of all four commands after the implementation and test changes:

```bash
npm run typecheck
npm run test
npm run lint
npm run build
```

The test suite reported all ten tests passing.

Additional manual scenarios should be demonstrated in the final recording and screenshots. Rows marked "Manual verification required" should not be considered independently evidenced by the automated test suite.

## 7. Known Limitations

- The API is simulated in the frontend and is not connected to a production backend.
- Browser persistence is local to the browser and device.
- Production authentication, authorization, and multi-user data isolation are outside the assessment implementation.
- Manual evidence for all scenarios should be captured separately from automated test results.