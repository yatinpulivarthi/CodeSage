# CodeSage

**An AI-assisted workspace for understanding, evaluating, and improving code.**

CodeSage helps developers explore unfamiliar snippets without leaving the editor. Paste code, choose a language, and request an explanation, a complexity estimate, or a suggested refactor. Results are organized into focused tabs and can be saved locally or exported as Markdown.

## Bring your own OpenAI API key

Every user must provide their own OpenAI API key in **Settings** before requesting an analysis. Requests use that key and are billed to its OpenAI API account; users are responsible for their own API usage and any charges. OpenAI API billing is separate from ChatGPT subscriptions. Review your account's billing and usage limits before using the app.

Create a key at [OpenAI API keys](https://platform.openai.com/api-keys), sign in to CodeSage with the workspace access password, and enter the key in Settings. The key is stored in your browser's local storage and sent to the CodeSage server when you request an analysis. The server forwards it to OpenAI; anyone able to run scripts on this origin or operate the server may be able to access it. Only use a deployment you trust, and never share your key or commit it to a repository.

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

Requirements: Node.js 20.9 or newer (Node.js 22 recommended), a configured workspace password and Redis database, and each user's own OpenAI API key with access to the configured model.

```bash
npm ci
```

Copy `.env.example` to `.env.local` and configure the variables below. Each user enters their own OpenAI key in the application's Settings panel.

| Variable | Purpose |
| --- | --- |
| `CODESAGE_ACCESS_PASSWORD` | Shared access password, at least 20 characters. Use a randomly generated secret. |
| `UPSTASH_REDIS_REST_URL` | HTTPS REST URL for an Upstash Redis database. |
| `UPSTASH_REDIS_REST_TOKEN` | Database REST token with write permission. |
| `OPENAI_MODEL` | Optional model override. |

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), select a language, and choose an analysis action. An optional `OPENAI_MODEL` environment variable overrides the default model.

## Deploy on Vercel

1. Create an Upstash Redis database and copy its REST URL and write-capable REST token from the console.
2. Import this GitHub repository into Vercel as a Next.js project.
3. Configure `CODESAGE_ACCESS_PASSWORD`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN` in the Vercel project's environment settings. Apply them to each environment you intend to use, then deploy or redeploy. No server-side OpenAI key is used.
4. Visit the HTTPS deployment, sign in, and try an analysis. Keep the password and service tokens private; do not commit them or share them in screenshots.

The access password protects the workspace for a small, trusted audience; it is not individual user authentication. Session cookies expire after eight hours. Signing out clears the current browser's cookie; rotate the password to invalidate all existing sessions. Login is limited to eight attempts per minute globally, and analyses to 20 per ten minutes globally. These shared limits apply across server instances and may temporarily block other users when exhausted. If Redis is unavailable or settings are missing, requests fail closed. Configure provider spending limits as an additional safeguard.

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

Code submitted for analysis is sent to OpenAI. A key entered in Settings is stored in browser localStorage, which is accessible to scripts running on the same origin, and is sent to the CodeSage server on each analysis request. Keep `.env.local` out of version control. AI-generated explanations and refactors can be wrong and should be reviewed before use. The project does not execute submitted code.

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
