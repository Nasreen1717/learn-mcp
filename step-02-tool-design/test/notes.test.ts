import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// MCP ka tools/call request, JSON-RPC format mein.
async function callTool(name: string, args: Record<string, unknown>, id: number) {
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
      params: { name, arguments: args },
    }),
  });
  const raw = await response.text();
  // Jawab JSON ho sakta hai ya SSE ("data: {...}"), dono sambhalte hain.
  const dataLine = raw.split("\n").find((l) => l.startsWith("data:"));
  const json = JSON.parse(dataLine ? dataLine.slice(5).trim() : raw);
  return json.result;
}

describe("notes tools", () => {
  it("create_note then get_note returns the same note", async () => {
    const created = await callTool(
      "create_note",
      { title: "Karachi Foods", body: "Ali wants price list on Friday", tag: "customer" },
      1,
    );
    const id = created.structuredContent.note.id as string;

    const fetched = await callTool("get_note", { id }, 2);
    expect(fetched.isError).toBeUndefined();
    expect(fetched.structuredContent.note.body).toBe("Ali wants price list on Friday");
  });

  it("get_note with an unknown id returns a recoverable error", async () => {
    const res = await callTool("get_note", { id: "does-not-exist" }, 3);
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("list_notes");
  });

  it("delete_note removes the note", async () => {
    const created = await callTool("create_note", { title: "Temp", body: "to delete" }, 4);
    const id = created.structuredContent.note.id as string;

    const deleted = await callTool("delete_note", { id }, 5);
    expect(deleted.structuredContent.deleted).toBe(true);

    const after = await callTool("get_note", { id }, 6);
    expect(after.isError).toBe(true);
  });

  it("20 concurrent create_note calls each keep their own data", async () => {
    const bodies = Array.from({ length: 20 }, (_, i) => `body-${i}`);
    const created = await Promise.all(
      bodies.map((b, i) => callTool("create_note", { title: `Note ${i}`, body: b }, 100 + i)),
    );
    const ids = created.map((c) => c.structuredContent.note.id as string);
    expect(new Set(ids).size).toBe(20);

    const fetched = await Promise.all(ids.map((id, i) => callTool("get_note", { id }, 200 + i)));
    fetched.forEach((f, i) => {
      expect(f.structuredContent.note.body).toBe(bodies[i]);
    });
  });
});