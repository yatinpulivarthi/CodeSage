# CodeSage

**An AI-assisted workspace for understanding, evaluating, and improving code.**

CodeSage helps developers explore unfamiliar snippets without leaving the editor. Paste code, choose a language, and request an explanation, a complexity estimate, or a suggested refactor. Results are organized into focused tabs and can be saved locally or exported as Markdown.

## Features

- **Interactive editor:** Monaco-powered editing with language selection, line numbers, word wrapping, and a minimap.
- **Structured analysis:** line-range explanations, time and space complexity, and refactoring suggestions.
- **Developer workflow:** copy code, compare a proposed refactor with the analyzed original, and export a report.
- **Local history:** revisit the five most recent analyses in the same browser.
- **Tested request path:** API tests and browser tests using a local simulated provider, without live API calls.

## Architecture

```mermaid
flowchart LR
  User[Developer] --> Editor[Monaco editor]
  Editor --> Route[Next.js API route]
  Route --> Service[Analysis service]
  Service --> Provider[OpenAI Responses API]
  Provider --> Service
  Service --> Results[Explanation, complexity, refactor]
  Results --> Storage[Browser history and Markdown export]
```

The client sends the current snippet, language, and requested mode to `/api/explain`. The service validates input, requests a structured JSON response, and checks the returned shape before displaying it. OpenAI is the only provider currently supported.

**Stack:** Next.js App Router · React · TypeScript · Tailwind CSS · Monaco Editor · OpenAI Responses API · Playwright

## Run locally

Requirements: Node.js 20.9 or newer (Node.js 22 recommended) and an OpenAI API key with access to the configured model.

```bash
npm ci
```

Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY`. Alternatively, enter a key in the application's Settings panel. Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), select a language, and choose an analysis action. An optional `OPENAI_MODEL` environment variable overrides the default model.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start a local simulated provider and do not need an API key. GitHub Actions runs the checks on pull requests and pushes to `main`.

## Privacy and limitations

Code submitted for analysis is sent to OpenAI. A key entered in Settings is stored in browser localStorage, which is accessible to scripts running on the same origin; a server-side environment variable is preferable for shared environments. Keep `.env.local` out of version control. AI-generated explanations and refactors can be wrong and should be reviewed before use. The project does not execute submitted code.

## Project structure

| Path | Purpose |
| --- | --- |
| `app/` | Application interface and API route |
| `lib/` | Input validation and analysis service |
| `tests/` | API tests, browser tests, and simulated provider |
| `.github/workflows/` | Continuous integration |

See [MVP.md](MVP.md) for the scope and API contract.

## Roadmap

- Add a line-level diff viewer and accessibility refinements.
- Support optional local model providers.
- Add configurable history retention and broader browser coverage.

## License

[MIT](LICENSE)

