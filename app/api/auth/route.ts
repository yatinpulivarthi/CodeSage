import { authenticated, isConfigured, limited, makeSession, passwordMatches, readJson, sameOrigin, sessionCookie } from "../../../lib/security";

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: Request): Promise<Response> {
  return Response.json({ authenticated: authenticated(request) }, { headers: noStore });
}

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403, headers: noStore });
  if (!isConfigured()) return Response.json({ error: "Authentication is not configured on the server." }, { status: 503, headers: noStore });
  const limit = await limited("login");
  if (limit) return limit;
  let password: unknown;
  try { password = (await readJson(request, 2048) as { password?: unknown })?.password; } catch { return Response.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
  if (typeof password !== "string" || password.length > 512 || !passwordMatches(password)) return Response.json({ error: "Incorrect access password." }, { status: 401, headers: noStore });
  return Response.json({ authenticated: true }, { headers: { ...noStore, "Set-Cookie": sessionCookie(makeSession()) } });
}

export async function DELETE(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403, headers: noStore });
  return Response.json({ authenticated: false }, { headers: { ...noStore, "Set-Cookie": sessionCookie("", 0) } });
}
