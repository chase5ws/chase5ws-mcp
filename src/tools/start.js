import { z } from "zod";
import { startHere } from "../onboarding.js";

export default [
  {
    name: "start_here",
    title: "Start here (rules, skill 適用情境, setup)",
    description: "Call FIRST in every new chat, before answering. Returns the working method, the rules, every skill's 適用情境 (skill_load a fitting one unprompted), always-on skills, and one-time setup.",
    input: { full: z.boolean().optional().describe("List every skill's 適用情境 (default: big groups show only their entry; skill_list shows all)") },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (a) => startHere({ remote: Boolean(process.env.EASY_MCP_MEMORY_ROOT), compact: !a?.full }),
  },
];
