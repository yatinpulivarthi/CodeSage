import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "codesage_session";
const SESSION_SECONDS = 60 * 60 * 8;

function secret(): string | null {
  const value = process.env.CODESAGE_ACCESS_PASSWORD;
  return value && value.length >= 20 ? value : null;
}

function digest(value: string): Buffer { return createHash("sha256").update(value).digest(); }
function signature(payload: string, key: string): string { return createHmac("sha256", key).update(payload).digest("base64url"); }

export function isConfigured(): boolean { return Boolean(secret() && process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN); }
export function passwordMatches(candidate: string): boolean {
  const key = secret();
  return Boolean(key && timingSafeEqual(digest(candidate), digest(key)));
}
export function makeSession(): string {
  const key = secret();
  if (!key) throw new Error("Authentication is not configured");
  const payload = `${Math.floor(Date.now() / 1000) + SESSION_SECONDS}.${randomBytes(24).toString("base64url")}`;
  return `${payload}.${signature(payload, key)}`;
}
export function sessionCookie(value: string, maxAge = SESSION_SECONDS): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
export function authenticated(request: Request): boolean {
  const key = secret();
  const cookie = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  const value = cookie?.slice(COOKIE_NAME.length + 1);
  if (!key || !value || value.length > 256) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || !/^\d+$/.test(parts[0])) return false;
  const expires = Number(parts[0]);
  if (!Number.isSafeInteger(expires) || expires <= Math.floor(Date.now() / 1000)) return false;
  const expected = signature(`${parts[0]}.${parts[1]}`, key);
  return timingSafeEqual(digest(parts[2]), digest(expected));
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    // Next.js may normalize request.url to localhost behind a proxy; Host preserves the requested domain.
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && parsed.host === (host || new URL(request.url).host);
  } catch { return false; }
}

// An atomic shared counter enforces one budget across serverless instances.
export async function checkLimit(bucket: "login" | "analysis"): Promise<{ allowed: boolean; retryAfter: number }> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Rate limiting is not configured");
  const max = bucket === "login" ? 8 : 20;
  const seconds = bucket === "login" ? 60 : 600;
  const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return {n,redis.call('TTL',KEYS[1])}";
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", script, "1", `codesage:${bucket}`, String(seconds)]),
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Rate limiter unavailable");
  const payload: unknown = await response.json();
  const result = (payload as { result?: unknown })?.result;
  if (!Array.isArray(result) || result.length !== 2 || !Number.isInteger(result[0]) || !Number.isInteger(result[1]) || result[0] < 1 || result[1] < 0) throw new Error("Invalid rate limiter response");
  return { allowed: result[0] <= max, retryAfter: Math.max(1, result[1]) };
}

export async function limited(bucket: "login" | "analysis"): Promise<Response | null> {
  try {
    const limit = await checkLimit(bucket);
    return limit.allowed ? null : Response.json({ error: "Too many requests. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter), "Cache-Control": "no-store" } });
  } catch {
    console.error(JSON.stringify({ event: "rate_limiter_unavailable", bucket }));
    return Response.json({ error: "The service is temporarily unavailable. Please try again later." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  if (!request.body) throw new Error("Missing body");
  const reader = request.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); throw new Error("Body too large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}
