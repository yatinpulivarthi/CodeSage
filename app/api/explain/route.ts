import { analyzeCode } from "../../../lib/analysis-service";

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
  } catch {
    console.warn(JSON.stringify({ event: "analysis_invalid_json" }));
    return Response.json({ error: "Request body must be a JSON object." }, { status: 400 });
  }
  return analyzeCode(body);
}
