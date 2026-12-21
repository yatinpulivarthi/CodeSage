import { analyzeCode } from "../../../lib/analysis-service";
import { authenticated, isConfigured, limited, readJson, sameOrigin } from "../../../lib/security";

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  if (!isConfigured()) return Response.json({ error: "Authentication is not configured on the server." }, { status: 503 });
  if (!authenticated(request)) return Response.json({ error: "Sign in before requesting an analysis.", code: "AUTH_REQUIRED" }, { status: 401 });
  const limit = await limited("analysis");
  if (limit) return limit;
  let body: unknown;
  try {
    body = await readJson(request, 220_000);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
  } catch {
    console.warn(JSON.stringify({ event: "analysis_invalid_json" }));
    return Response.json({ error: "Request body must be a JSON object." }, { status: 400 });
  }
  return analyzeCode(body);
}
