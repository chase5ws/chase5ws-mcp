import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/server.js";

const REQUIRED_HINTS = ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"];
const LONG_TEXT_FIELDS = new Set(["body", "content", "context", "markdown", "rules", "architecture", "value", "lesson", "text"]);

test("every registered MCP tool has all four annotations, parameter descriptions, and maxLength on long-text fields", async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createServer();
  const client = new Client({ name: "schema-test", version: "0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 5);

    for (const tool of tools) {
      for (const hint of REQUIRED_HINTS) {
        assert.equal(typeof tool.annotations?.[hint], "boolean", `${tool.name} missing boolean annotation ${hint}`);
      }

      const props = tool.inputSchema?.properties || {};
      for (const [param, schema] of Object.entries(props)) {
        assert.equal(typeof schema.description, "string", `${tool.name}.${param} missing description`);
        assert.ok(schema.description.trim().length > 0, `${tool.name}.${param} has empty description`);
        if (LONG_TEXT_FIELDS.has(param) && schema.type === "string") {
          assert.equal(typeof schema.maxLength, "number", `${tool.name}.${param} missing maxLength`);
          assert.ok(schema.maxLength > 0, `${tool.name}.${param} maxLength must be positive`);
        }
      }
    }
  } finally {
    await client.close();
    await server.close();
  }
});
