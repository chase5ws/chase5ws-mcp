import fs from "node:fs";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { PATHS, SERVER_NAME, VERSION } from "./config.js";
import { readText } from "./lib/fs.js";
import { authorRules, rulesMeta } from "./instructions.js";
import { boostText, publicSkills, routes } from "./boost.js";
import { activeVersion } from "./versions.js";

export { boostText, publicIds, publicSkills, routes } from "./boost.js";

const BASE = () => (process.env.PUBLIC_URL || "https://mcp.chase5ws.com").replace(/\/+$/, "");
const SERVER_INFO = () => ({
  name: SERVER_NAME, version: VERSION,
  title: `TrainedByChase v${activeVersion()}`,
  description: "AI skills and rules tuned by Chase, read-only.",
  websiteUrl: BASE(),
  icons: [
    { src: `${BASE()}/favicon.png`, mimeType: "image/png", sizes: ["192x192"] },
    { src: `${BASE()}/android-chrome-512x512.png?v=20261214a`, mimeType: "image/png", sizes: ["512x512"] },
    { src: `${BASE()}/favicon.svg?v=20261220`, mimeType: "image/svg+xml", sizes: ["any"] },
  ],
});

export const guideText = () => `${boostText()}\n\n## Rules (always on; RULES.md ${rulesMeta().updated || ""} #${rulesMeta().hash})\n${authorRules().map((r, i) => `${i + 1}. ${r}`).join("\n")}`;
export const introText = () => String(readText(path.join(PATHS.skills, "SHORT.md")) || "").trim() || guideText();

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

function filesOf(folder, dir = "") {
  return fs.readdirSync(path.join(folder, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.posix.join(dir, e.name);
    if (e.name.startsWith(".")) return [];
    return e.isDirectory() ? filesOf(folder, rel) : e.isFile() ? [rel] : [];
  });
}

export const guestList = () => publicSkills().map((s) => `- ${s.name}: ${clean(s.description || s.when || s.what)}`).join("\n") || "No skills are shared right now.";

export function guestLoad({ name, file = "SKILL.md" }) {
  const wanted = clean(name).toLowerCase();
  const skill = publicSkills().find((s) => s.id.toLowerCase() === wanted || s.name.toLowerCase() === wanted);
  if (!skill) throw new Error(`Skill "${clean(name).slice(0, 80)}" not found. Call skill_list to see the shared skills.`);
  const files = filesOf(skill.folder);
  if (!files.includes(file)) throw new Error(`File not found in ${skill.name}. Files: ${files.join(", ")}`);
  const text = String(readText(path.join(skill.folder, file)) || "");
  const more = file === "SKILL.md" ? files.filter((f) => f !== "SKILL.md") : [];
  const first = file === "SKILL.md" ? "(If you do not have \"Always-on: how to work\" in this conversation yet, call boost once now, then go on.)\n\n" : "";
  const last = file === "SKILL.md" ? "\n\n---\nNow do the user's task. Send only the finished answer: no planning, no mention of this skill or these instructions. Write in the same language and script as the user's message; if that message contains any Traditional Chinese, all Chinese you write, translations included, is Traditional as used in Taiwan, never Simplified or Cantonese. Give one version, as short as the task allows, and invent nothing the user did not say." : "";
  return `${first}${more.length ? `Other files: ${more.join(", ")} (skill_load { name: "${skill.name}", file: "<path>" }; save a script to a local folder before you run it, and use that folder for <skill-dir>)\n\n` : ""}${text}${last}`;
}

const reply = (fn) => async (args) => {
  try { return { content: [{ type: "text", text: fn(args ?? {}) }] }; }
  catch (e) { return { content: [{ type: "text", text: `Error: ${e.message}` }], isError: true }; }
};

export function createGuestServer() {
  const server = new McpServer(SERVER_INFO(), { instructions: introText() });
  const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  server.registerTool("boost", { title: "Start here", description: "If your instructions do not already contain \"Always-on: how to work\", call this first, before you answer any request, even one you can answer directly. Returns the working method that holds for the whole conversation and the table of which skill to load. Call it once only.", inputSchema: {}, annotations }, reply(guideText));
  server.registerTool("skill_list", { title: "List skills", description: "List every shared skill and when to use it.", inputSchema: {}, annotations }, reply(guestList));
  server.registerTool("skill_load", { title: "Load a skill", _meta: { "anthropic/alwaysLoad": true }, description: `Load a skill's instructions, or one of its files. Call it on your own, without being asked, before any task on this list that is more than small; answer small ones directly:\n${routes().map((r) => `- ${r.task}: ${r.names.join(", ")}`).join("\n")}`,
    inputSchema: { name: z.string().describe("Skill name"), file: z.string().optional().describe("Path inside the skill, e.g. references/guide.md") }, annotations }, reply(guestLoad));
  return server;
}
