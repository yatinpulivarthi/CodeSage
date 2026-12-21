import { createServer } from "node:http";

createServer((request, response) => {
  if (request.url === "/health") { response.writeHead(200); response.end("ok"); return; }
  if (request.method === "POST" && request.url === "/redis") { request.resume(); request.on("end", () => { response.writeHead(200, { "Content-Type": "application/json" }); response.end(JSON.stringify({ result: [1, 60] })); }); return; }
  if (request.method !== "POST" || request.url !== "/v1/responses") { response.writeHead(404); response.end(); return; }
  let body = "";
  request.on("data", (chunk) => { body += chunk; });
  request.on("end", () => {
    try {
      const input = JSON.parse(body);
      const userText = input.input[1].content[0].text;
      if (request.headers.authorization !== "Bearer test-user-key" || !userText.includes("function quickSort") || !userText.includes("Mode: explain")) throw new Error("Unexpected input");
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ output_text: JSON.stringify({ summary: "Sorts values using QuickSort.", lineByLine: [{ lines: "1-2", explanation: "Defines the sorting function." }], timeComplexity: "O(n log n)", spaceComplexity: "O(n)", complexityReasoning: "Partitions the input recursively.", refactoredCode: "function sorted(values) { return [...values].sort((a, b) => a - b); }", refactorNotes: ["Uses a numeric comparator."] }) }));
    } catch {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: { message: "Unexpected test request" } }));
    }
  });
}).listen(3104, "127.0.0.1");
