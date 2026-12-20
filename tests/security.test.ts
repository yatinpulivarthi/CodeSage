import { test } from "node:test";
import { strict as assert } from "node:assert";
import { POST as explain } from "../app/api/explain/route";
import { POST as login } from "../app/api/auth/route";
import { authenticated, makeSession } from "../lib/security";

const password = "a-strong-example-password-for-tests";
const previousPassword = process.env.CODESAGE_ACCESS_PASSWORD;
const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
process.env.CODESAGE_ACCESS_PASSWORD = password;
process.env.UPSTASH_REDIS_REST_URL = "http://127.0.0.1:3104/redis";
process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
const originalFetch = globalThis.fetch;

function request(path: string, body: unknown, cookie?: string, origin = "http://localhost") {
  return new Request(`http://localhost${path}`, { method: "POST", headers: { origin, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
}

test("rejects unauthenticated and cross-origin requests", async () => {
  assert.equal((await explain(request("/api/explain", {}))).status, 401);
  assert.equal((await login(request("/api/auth", { password }, undefined, "https://example.com"))).status, 403);
});

test("sign-in produces an authenticated, expiring cookie and rejects forged sessions", async () => {
  globalThis.fetch = async () => Response.json({ result: [1, 60] });
  try {
    assert.equal((await login(request("/api/auth", { password: "incorrect" }))).status, 401);
    const response = await login(request("/api/auth", { password }));
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie")!;
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.equal(authenticated(request("/", {}, cookie)), true);
    assert.equal(authenticated(request("/", {}, "codesage_session=9999999999.fake.invalid")), false);
    const session = makeSession();
    process.env.CODESAGE_ACCESS_PASSWORD = "another-long-password-to-rotate";
    assert.equal(authenticated(request("/", {}, `codesage_session=${session}`)), false);
  } finally { process.env.CODESAGE_ACCESS_PASSWORD = password; globalThis.fetch = originalFetch; }
});

test("rate limits and fails closed when the shared limiter is unavailable", async () => {
  try {
    globalThis.fetch = async () => Response.json({ result: [9, 42] });
    const response = await login(request("/api/auth", { password }));
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("retry-after"), "42");
    globalThis.fetch = async () => { throw new Error("offline"); };
    assert.equal((await login(request("/api/auth", { password }))).status, 503);
  } finally { globalThis.fetch = originalFetch; }
});

test("protects analysis with a separate shared budget", async () => {
  try {
    globalThis.fetch = async () => Response.json({ result: [21, 300] });
    const response = await explain(request("/api/explain", { code: "print(1)", language: "Python", mode: "explain" }, `codesage_session=${makeSession()}`));
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("retry-after"), "300");
    globalThis.fetch = async () => { throw new Error("offline"); };
    assert.equal((await explain(request("/api/explain", {}, `codesage_session=${makeSession()}`))).status, 503);
  } finally { globalThis.fetch = originalFetch; }
});

test.after(() => {
  if (previousPassword === undefined) delete process.env.CODESAGE_ACCESS_PASSWORD; else process.env.CODESAGE_ACCESS_PASSWORD = previousPassword;
  if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = previousUrl;
  if (previousToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
});
