import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// MCP ka tools/call request, JSON-RPC format mein.
async function callGreet(name: string, id: number) {
  const response = await exports.default.fetch("http://example.com/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name: "greet", arguments: { name } },
    }),
  });
  const raw = await response.text();
  // Jawab JSON ho sakta hai ya SSE ("data: {...}"), dono sambhalte hain.
  const dataLine = raw.split("\n").find((l) => l.startsWith("data:"));
  return JSON.parse(dataLine ? dataLine.slice(5).trim() : raw);
}

describe("greet under concurrency", () => {
  it("20 concurrent calls each get their own name back", async () => {
    const names = Array.from({ length: 20 }, (_, i) => `User${i}`);
    const results = await Promise.all(names.map((n, i) => callGreet(n, i + 1)));

    results.forEach((res, i) => {
      const text = res.result.content[0].text as string;
      expect(text).toContain(names[i]);
    });
  });
});