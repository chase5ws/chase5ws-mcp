import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SERVER_NAME, VERSION } from "./config.js";
import { instructions } from "./instructions.js";
import { toolsFor } from "./tools/index.js";
import { PUBLIC_BASE } from "./onboarding.js";
import { recordUse } from "./lib/usage-count.js";

export const SERVER_INFO = () => ({
  name: SERVER_NAME, version: VERSION,
  title: "Chase's mcp工具站",
  description: "讓任何 AI 做得更好的工作方法、規則和 skill：任務符合適用情境就自動載入。",
  websiteUrl: PUBLIC_BASE(),
  icons: [
    { src: `${PUBLIC_BASE()}/favicon.png`, mimeType: "image/png", sizes: ["192x192"] },
    { src: `${PUBLIC_BASE()}/android-chrome-512x512.png?v=20261214a`, mimeType: "image/png", sizes: ["512x512"] },
    { src: `${PUBLIC_BASE()}/favicon.svg?v=20261220`, mimeType: "image/svg+xml", sizes: ["any"] },
  ],
});

const text = (t) => ({ content: [{ type: "text", text: String(t) }] });
const result = (r) => (r && typeof r === "object" && Array.isArray(r.content) ? { content: r.content } : text(r));

const instructionsCache = new Map();
export const clearInstructionsCache = () => instructionsCache.clear();
function cachedInstructions({ remote, cloud }) {
  const ttl = Number(process.env.EASY_MCP_INSTRUCTIONS_TTL_MS ?? 10_000);
  if (!(ttl > 0)) return instructions({ remote, cloud });
  const key = `${remote ? 1 : 0}${cloud ? 1 : 0}:${process.env.PUBLIC_URL || ""}`;
  const hit = instructionsCache.get(key), now = Date.now();
  if (hit && now - hit.at < ttl) return hit.text;
  const text = instructions({ remote, cloud });
  instructionsCache.set(key, { at: now, text });
  return text;
}

export function createServer({ remote = false, cloud = false } = {}) {
  const server = new McpServer(SERVER_INFO(), { instructions: cachedInstructions({ remote, cloud }) });
  const tools = [...toolsFor({ cloud })]
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const tool of tools) {
    server.registerTool(tool.name, { title: tool.title, description: typeof tool.description === "function" ? tool.description() : tool.description, inputSchema: tool.input, annotations: tool.annotations },async (args) => {
      try {
        recordUse("tools", tool.name);
        return result(await tool.run(args ?? {}));
      } catch (e) {
        return { ...text(`Error: ${e.message}`), isError: true };
      }
    });
  }
  return server;
}

export async function startServer() {
  await createServer().connect(new StdioServerTransport());
}
