type Mode = "explain" | "complexity" | "refactor";
type AnalysisRequest = { code?: unknown; language?: unknown; mode?: unknown; userApiKey?: unknown };

const responseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "lineByLine", "timeComplexity", "spaceComplexity", "complexityReasoning", "refactoredCode", "refactorNotes"],
  properties: {
    summary: { type: "string" },
    lineByLine: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["lines", "explanation"],
        properties: { lines: { type: "string" }, explanation: { type: "string" } },
      },
    },
    timeComplexity: { type: "string" },
    spaceComplexity: { type: "string" },
    complexityReasoning: { type: "string" },
    refactoredCode: { type: "string" },
    refactorNotes: { type: "array", items: { type: "string" } },
  },
} as const;

function outputText(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const value = payload as { output_text?: unknown; output?: Array<{ content?: Array<{ text?: unknown }> }> };
  if (typeof value.output_text === "string") return value.output_text;
  return value.output?.flatMap((item) => item.content ?? []).map((item) => item.text).find((text): text is string => typeof text === "string");
}

export async function analyzeCode(body: AnalysisRequest) {
  try {
    const code = typeof body.code === "string" ? body.code : "";
    const language = typeof body.language === "string" ? body.language.trim() : "";
    const mode = body.mode as Mode;
    const userApiKey = typeof body.userApiKey === "string" ? body.userApiKey.trim() : "";

    if (!code.trim()) return Response.json({ error: "Enter some code before requesting an analysis." }, { status: 400 });
    if (!language || language.length > 40) return Response.json({ error: "Provide a valid language." }, { status: 400 });
    if (code.length > 50_000) return Response.json({ error: "Code is too long. Limit requests to 50,000 characters." }, { status: 413 });
    if (!(["explain", "complexity", "refactor"] as string[]).includes(mode)) return Response.json({ error: "Invalid analysis mode." }, { status: 400 });

    // Each request must use the caller's own key, even if the host has a key configured.
    const apiKey = userApiKey;
    if (!apiKey) return Response.json({ error: "Add your own OpenAI API key in Settings before analyzing code." }, { status: 400 });

    const systemPrompt = `You are CodeSage, a precise senior software engineer. Analyze the supplied ${language} code for the requested mode: ${mode}. Return only JSON that strictly conforms to the supplied schema. Do not wrap JSON in Markdown fences or add commentary outside JSON. Always populate every field. For fields outside the requested mode, supply concise useful values rather than omitting them. Preserve the input language in refactoredCode.`;
    // Tests use a local provider so the complete request path can run without credentials.
    const providerUrl = process.env.OPENAI_API_URL || "https://api.openai.com/v1/responses";
    const openAIResponse = await fetch(providerUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        input: [
          { role: "system", content: [{ type: "input_text", text: systemPrompt }] },
          { role: "user", content: [{ type: "input_text", text: `Language: ${language}\nMode: ${mode}\n\nCode:\n${code}` }] },
        ],
        text: { format: { type: "json_schema", name: "code_analysis", strict: true, schema: responseSchema } },
      }),
    });
    const payload = await openAIResponse.json();
    if (!openAIResponse.ok) {
      console.warn(JSON.stringify({ event: "analysis_provider_error", status: openAIResponse.status }));
      const message = openAIResponse.status === 429 ? "The AI service rate limit was reached. Please try again later." : openAIResponse.status === 401 ? "The API key was rejected. Check your settings." : "The AI service could not complete this request.";
      return Response.json({ error: message }, { status: openAIResponse.status });
    }
    const text = outputText(payload);
    if (!text) return Response.json({ error: "The AI service returned no usable analysis." }, { status: 502 });
    const result = JSON.parse(text);
    if (!result || typeof result.summary !== "string" || !Array.isArray(result.lineByLine) || !result.lineByLine.every((item: {lines?: unknown; explanation?: unknown}) => typeof item?.lines === "string" && typeof item.explanation === "string") || typeof result.timeComplexity !== "string" || typeof result.spaceComplexity !== "string" || typeof result.complexityReasoning !== "string" || typeof result.refactoredCode !== "string" || !Array.isArray(result.refactorNotes) || !result.refactorNotes.every((item: unknown) => typeof item === "string")) {
      console.error(JSON.stringify({ event: "analysis_invalid_provider_schema" }));
      return Response.json({ error: "The AI service returned an invalid analysis." }, { status: 502 });
    }
    console.info(JSON.stringify({ event: "analysis_completed", mode, language }));
    return Response.json(result);
  } catch (error) {
    // Never log request bodies, provider messages, or keys; they may contain private code or credentials.
    console.error(JSON.stringify({ event: "analysis_failed", type: error instanceof SyntaxError ? "invalid_json" : "request_failed" }));
    if (error instanceof SyntaxError) return Response.json({ error: "The AI response was not valid JSON. Please try again." }, { status: 502 });
    return Response.json({ error: "Unable to process this request. Please try again." }, { status: 500 });
  }
}
