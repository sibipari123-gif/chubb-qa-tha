# AI Working Journal

This journal records the prompts used while producing the submission, the AI output that was accepted, challenged, or overridden, and the reasoning. Prompts are copied verbatim, not summarised.

## Decision key

- **Accepted** — used as generated, with only minor formatting changes.
- **Challenged** — questioned or corrected before use.
- **Overridden** — rejected and replaced with a different approach.

## Prompt log

### P-001 — Initial assessment review

**Deliverable:** planning / test strategy

**Prompt (verbatim):**

```text
i have the assessment that are assigned to me, i want you to review the requirement and i want you to give me step by step that has to taken care in my laptop . i want you to guide me in this. interview me step by step what need to done 
Attached file: `D:\chubbtakehometesting-main\chubbtakehometesting-main\How to Create Take home repository_Video.mp4`
Attached file: `D:\Chubb_APAC_Take-Home_Assessment_QA.docx`
```

**AI output / decision:** The AI reviewed the DOCX, inspected the provided zip, and found a mismatch: the brief described an Angular application with no tests, while the zip contained a Next.js/React application with 95 existing test files. The AI challenged using the zip as a starter and recommended obtaining the official starter. **Challenged.**

**Reasoning:** Submitting a completed reference solution as original work would not survive the walkthrough. The correct baseline had to be confirmed before writing tests.

### P-002 — Seven-deliverable checklist

**Deliverable:** all seven deliverables

**Prompt (verbatim):**

```text
Please check the below details and update the THA assessment and share the completion link by Friday first half.

 

This checklist requires 7 deliverables, and every item must be completed before submission.

1. AI Journal

Every prompt used is recorded across all deliverables
Prompts are copied exactly as written (not summarized)
2. Architecture

Short architecture diagram included
Main components and connections labeled
3. Test Strategy

Risks listed
Scope defined (in scope / out of scope)
Entry criteria defined
Exit criteria defined
4. Test Cases

Written using the provided test case template
Positive test cases included
Negative test cases included
Test data listed
5. Playwright UI Tests

Tests written for the claims application
5–10 tests covering positive and negative scenarios
Page Object Model (POM) implemented
Fixtures used for setup and shared objects
Assertions present in every test
Screenshots captured
Video recording of test execution captured
Playwright best practices followed:
No fixed sleeps
Stable locators
Clear test names
No hard-coded credentials
6. API Tests

Schema validation included
Validations included:
Status codes
Response fields
Invalid input scenarios
Missing input scenarios
7. Defect Report

Defect logged using the provided template
Every field completed
Screenshot or video evidence attached
Final Submission Check

All 7 sections above are fully completed
All 7 deliverables are included in the submission
Total deliverables required: 7

AI Journal
Architecture Diagram
Test Strategy
Test Cases
Playwright UI Tests
API Tests
Defect Report

Submission should only be made once all checkboxes are ticked || this are the requirement for the home assessment project so plan accordingly from the begining structure the plan
```

**AI output / decision:** Accepted the checklist as the authoritative acceptance criteria and re-scoped the work around the seven deliverables. The AI produced a repository structure, a test matrix, a defect-hunting plan, and a timeboxed execution plan. **Accepted.**

**Reasoning:** The checklist is more specific than the DOCX and controls submission. Every document and test type now maps to a checkbox.

### P-003 — Repository link

**Deliverable:** repository / submission

**Prompt (verbatim):**

```text
https://github.com/sibipari123-gif/chubb-qa-tha.git || this is my created repo /link is it good to start from here
```

**AI output / decision:** The AI cloned and inspected the repository. It found a clean `main` branch with an initial commit, `.gitignore`, and `.env.example`, but no application source, docs, or tests. The repository was accepted as the submission shell, with the missing starter app flagged as the blocker. **Accepted with conditions.**

**Reasoning:** The repository is the right place to submit, but tests cannot run until the application and Docker Compose stack are present.

### P-004 — Reference source and templates

**Deliverable:** test cases / defect report / all tests

**Prompt (verbatim):**

```text
Use this as the reference as well as the test case file, and use a standard test case and defect template || what action i have to take now
Attached file: `D:\chubbtakehometesting-main\chubbtakehometesting-main\demo-app-qa-main\demo-app-qa-main`
```

**AI output / decision:** The reference solution is used for two things only: (1) the application source as the system under test, and (2) the scenario inventory to derive test cases. The reference test code and reference documentation are not copied. Standard test-case and defect-report templates are used because the provided templates were not available. **Challenged / partially overridden.**

**Reasoning:** Reusing the application is necessary because it is the provided system under test. Copying the reference tests, fixes, or documents would make the submission impossible to defend in the walkthrough. The journal records this distinction openly.

## Running log

| Prompt | Deliverable | Accepted / challenged / overridden | Reason |
|---|---|---|---|
| P-001 | Planning | Challenged | Reference solution is not a valid starter |
| P-002 | All | Accepted | Seven-deliverable checklist is the submission gate |
| P-003 | Repository | Accepted with conditions | Clean repo, but no application source |
| P-004 | Tests and docs | Challenged / partially overridden | App and scenarios used as reference; tests and docs written originally |

## What changed after AI review

1. The DOCX described Angular and “no tests”; the actual application is Next.js + Spring Boot 4 with an existing reference suite. The plan follows the actual application.
2. The reference solution was separated from the submission. Only the application source and scenario inventory are reused.
3. The seven checklist items became the primary structure; unit and component tests from the DOCX are secondary.
4. The test suite was reduced to a focused, defensible set: 8 UI scenarios and 16 API scenarios, plus five documented defects (four asserted as expected failures so the suite stays green).

## Execution log (prompts P-001–P-004)

These four prompts are the complete set of user instructions for the submission; the remaining work was executed within them. The decisions that shaped the delivered artefacts are recorded here.

| Area | Decision | Status | Reason |
|---|---|---|---|
| Baseline | Use the provided Next.js 16 / Spring Boot 4 application as the system under test, not the Angular application described in the DOCX | Accepted | The DOCX predates the actual repository; testing the shipped stack is the only defensible baseline |
| Reference material | Take only the application source and the scenario inventory from the reference repository; write all tests and documents from scratch | Accepted | Copying the reference suite would not survive a walkthrough and would hide the candidate's own reasoning |
| Repository | Submit from a clone of `sibipari123-gif/chubb-qa-tha`, keeping the original history and adding the application, tests, docs, and evidence | Accepted | The checklist requires a single submission link with a meaningful commit history |
| Runtime | Run PostgreSQL, Redis, and Keycloak in Docker, and the two JVMs plus the UI on the host | Challenged then accepted | The Docker VM was capped at ~2 GB and repeatedly ran out of memory; the hybrid run is reproducible and documented in the README |
| UI build | Use `next start` after a production build instead of `next dev` | Challenged then accepted | The dev server exhausted the remaining host memory; the production server is stable and the tests now run against the same artefact a reviewer would see |
| Testability tweaks | Remove an unsupported toast `onClick` option and disable `devIndicators` | Challenged then accepted | Both were required to build and to stop the dev overlay intercepting clicks; both are disclosed in the README. No product assertion was weakened |
| UI suite | Eight tests across login, access control, claim submission, claims list, and admin status change; POM plus role-aware fixtures; screenshots and video for every UI test | Accepted | Satisfies the 5–10 test range while covering positive and negative paths and staying inside the timebox |
| API suite | Sixteen tests with Zod schemas, status codes, field assertions, invalid input, missing input, and authorisation | Accepted | Schema validation is the checklist's explicit requirement; the extra cases cover the BFF contract rather than duplicating UI checks |
| Defect handling | Use `test.fail()` for confirmed defects so regressions are still detected when a fix lands, and keep the report authoritative | Accepted | A permanently red suite hides new failures; expected failures keep the signal and give each defect an executable acceptance criterion |
| DEF-003 re-triage | Replace the initial “stale cache after a write” evidence with the verified failure mode: every read misses because the cached JSON cannot be deserialised, and the key is never evicted | Challenged and corrected | The first evidence note contradicted the observed `cacheHit: false`; the Redis log and the code path were rechecked before publishing the defect |
| DEF-002 | Merge the separate cache finding into DEF-003 after root-cause analysis | Accepted | Both symptoms share the Redis serializer configuration; keeping two IDs would double-count one fix |
