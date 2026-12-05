import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// Har request par naya server bante hai, taake koi cheez requests ke beech share na ho.
function createServer() {
  const server = new McpServer({ name: "learn-mcp-step-01", version: "1.0.0" });

  server.registerTool(
    "greet",
    {
      description: "Greet a person by name with a friendly message.",
      inputSchema: z.object({
        name: z.string().min(1).describe("The name of the person to greet"),
      }),
    },
    async ({ name }) => ({
      content: [{ type: "text", text: `Hello, ${name}! Welcome to Stockroom.` }],
    }),
  );

  server.registerTool(
    "get_time",
    {
      description:
        "Get the current date and time. Optionally pass an IANA timezone such as Asia/Karachi. Defaults to UTC.",
      inputSchema: z.object({
        timezone: z
          .string()
          .optional()
          .describe("IANA timezone name, for example Asia/Karachi"),
      }),
    },
    async ({ timezone }) => {
      const tz = timezone ?? "UTC";
      try {
        const time = new Intl.DateTimeFormat("en-GB", {
          dateStyle: "full",
          timeStyle: "long",
          timeZone: tz,
        }).format(new Date());
        return { content: [{ type: "text", text: `${time} (${tz})` }] };
      } catch {
        return {
          isError: true,
          content: [{ type: "text", text: `Unknown timezone: ${tz}` }],
        };
      }
    },
  );

  return server;
}

// Handler module level par ek baar bana, kyunke ismein request ka koi data nahi.
const handler = createMcpHandler(createServer);

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler;