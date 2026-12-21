import { test } from "node:test";
import { strict as assert } from "node:assert";
import { analyzeCode } from "../lib/analysis-service";

async function POST(request: Request) {
  return analyzeCode(await request.json());
}

function request(body: unknown) {
  return new Request("http://localhost/api/explain", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("rejects empty code", async () => {
  const response = await POST(request({ code: "  ", language: "Python", mode: "explain" }));
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Enter some code/);
});

test("rejects invalid mode", async () => {
  const response = await POST(request({ code: "print(1)", language: "Python", mode: "run" }));
  assert.equal(response.status, 400);
});

test("requires the user's key even when the server has a key", async () => {
  const previous = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "owner-key-not-for-use";
  try {
    const response = await POST(request({ code: "print(1)", language: "Python", mode: "explain" }));
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /your own OpenAI API key/);
  } finally {
    if (previous !== undefined) process.env.OPENAI_API_KEY = previous; else delete process.env.OPENAI_API_KEY;
  }
});

test("rejects oversized input", async () => {
  const response = await POST(request({ code: "x".repeat(50001), language: "Python", mode: "explain" }));
  assert.equal(response.status, 413);
});

test("reports rate limits without exposing provider messages", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ error: { message: "private provider detail" } }, { status: 429 });
  try {
    const response = await POST(request({ code: "print(1)", language: "Python", mode: "explain", userApiKey: "test-key" }));
    assert.equal(response.status, 429);
    assert.match((await response.json()).error, /rate limit/i);
  } finally { globalThis.fetch = originalFetch; }
});

test("rejects invalid provider response schema", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ output_text: "{}" });
  try {
    const response = await POST(request({ code: "print(1)", language: "Python", mode: "explain", userApiKey: "test-key" }));
    assert.equal(response.status, 502);
  } finally { globalThis.fetch = originalFetch; }
});

test("returns structured provider analysis", async () => {
  const originalFetch = globalThis.fetch;
  const analysis = { summary: "Prints one", lineByLine: [], timeComplexity: "O(1)", spaceComplexity: "O(1)", complexityReasoning: "Constant work", refactoredCode: "print(1)", refactorNotes: [] };
  globalThis.fetch = async () => Response.json({ output: [{ content: [{ text: JSON.stringify(analysis) }] }] });
  try {
    const response = await POST(request({ code: "print(1)", language: "Python", mode: "explain", userApiKey: "test-key" }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), analysis);
  } finally { globalThis.fetch = originalFetch; }
});
