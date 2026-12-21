# CodeSage MVP

CodeSage helps developers understand unfamiliar code by producing structured explanations, complexity estimates, and suggested refactors.

## User stories

1. As a developer, I can enter code and select its language.
2. I can request an explanation, complexity analysis, or refactor and see the result.
3. I can supply my own OpenAI API key and see that my account pays for usage.
4. I can revisit my last five analyses in this browser.
5. I can copy code or download my analysis as Markdown.

## Out of scope

Accounts, shared workspaces, hosted history, other AI providers, execution of user code, automatic application of refactors, and guaranteed correctness of generated analysis.

## Stack and contract

Next.js App Router, TypeScript, Tailwind CSS, Monaco, and OpenAI Responses API. Browser localStorage holds the user's key and history. Node's built-in test runner exercises the HTTP contract. The API accepts POST `/api/explain` with `{code, language, mode, userApiKey}`, where mode is `explain`, `complexity`, or `refactor`; it returns `{summary, lineByLine: [{lines, explanation}], timeComplexity, spaceComplexity, complexityReasoning, refactoredCode, refactorNotes}` or `{error}` with a non-2xx status. A user's key is required; the optional model override is `OPENAI_MODEL`.

## Repository layout

`app/page.tsx` contains the client; `app/api/explain/route.ts` contains the API entry point; `lib/analysis-service.ts` handles validation and provider integration; `tests/` contains API and browser tests; `.github/workflows/` runs checks; root configuration defines the build.

## MVP acceptance criteria

- [ ] Editor accepts code in each supported language and responds to copy and clear.
- [ ] Each analysis action submits the current code and renders the returned result.
- [ ] Empty input, missing key, upstream errors, and loading state are visible.
- [ ] Optional browser key and the last five results survive reload.
- [ ] Markdown export and refactored-code copy work.
- [ ] Build, typecheck, lint, and automated checks pass.

## Trade-offs

The MVP uses browser storage and shared-password access rather than individual accounts. A personal key stored there is accessible to scripts running on the same origin and is sent to the server for each analysis. AI output is advisory and requires review. Rate limits are reported from the provider; there is no automatic retry. The service uses a configurable hosted model rather than a local model.
