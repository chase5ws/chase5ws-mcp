import { z } from "zod";
import { alwaysIn, editWhen, findEntry, listSkills, loadSkill, renderAlways, situationIndex, whenIn, whenIndex } from "../skills/registry.js";
import { recordUse } from "../lib/usage-count.js";
import { updateRepoFile } from "../lib/repo.js";

const saved = (r) => (r.github === "committed" ? " (committed to GitHub — git pull on other computers)" : "");

export default [
  {
    name: "skill_list",
    title: "List skills",
    description: "List every skill with its 適用情境 (when to use it), grouped by keyword. When a task fits a skill's 適用情境, skill_load it unprompted. Pass `keyword` to list one group.",
    input: {
      keyword: z.string().optional().describe("Category keyword or alias, e.g. code, web, docs, 企劃書"),
      detail: z.boolean().optional().describe("Also show the full English descriptions"),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (a) => listSkills(a),
  },
  {
    name: "skill_load",
    title: "Load a skill",
    description: () => `Load a skill's SKILL.md with its lessons, or one of its files via \`file\`. \`name\` may be a skill or a category keyword. <skill-dir> in the text is replaced with the real folder so its scripts can run.
WHEN TO LOAD — each skill has a 適用情境 (skills/WHEN.md). Before you start a task, check the list; when the task fits one, call skill_load with that skill right away and follow it (the user does not have to ask):
${whenIndex({ fold: true })}${situationIndex() ? `
SITUATIONS — when the message or task has one of these words, skill_load every skill on the right before designing or coding: ${situationIndex()}.` : ""}`,
    input: { name: z.string().describe("Skill name or category keyword"), file: z.string().optional().describe("Path inside the skill, e.g. references/templates.md") },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (a) => {
      const out = loadSkill(a);
      if (!a.file) recordUse("skills", findEntry(a.name).id);
      return out;
    },
  },
  {
    name: "skill_when",
    title: "Set a skill's 適用情境",
    description: "Set (or remove) a skill's 適用情境 (one line: when to load it). Saved in skills/WHEN.md. Only when the user asks.",
    input: {
      skill: z.string().describe("Skill name or category keyword"),
      when: z.string().max(1_000).optional().describe("When to use it, e.g. 要做網頁或後台時; omit with remove"),
      remove: z.boolean().optional().describe("Remove the skill's 適用情境 entry when true"),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    run: async ({ skill, when, remove }) => {
      const id = findEntry(skill).id;
      let had = true;
      const r = await updateRepoFile("skills/WHEN.md", (t) => {
        had = Boolean(whenIn(t)[id]);
        return editWhen(t, id, when, { remove });
      }, `${remove ? "移除" : "設定"}適用情境 ${id}`);
      if (remove && !had) return `${id} has no 適用情境.`;
      return (remove ? `Removed 適用情境 of ${id}.` : `${id}：${String(when).trim()}`) + saved(r);
    },
  },
  {
    name: "skill_always",
    title: "Make a skill always-on",
    description: "Turn a skill always-on (every AI loads it at session start) or off again. Saved in skills/ALWAYS.md. Only when the user asks.",
    input: { skill: z.string().describe("Skill name or category keyword"), off: z.boolean().optional().describe("Turn off always-on status when true") },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    run: async ({ skill, off }) => {
      const id = findEntry(skill).id;
      const r = await updateRepoFile("skills/ALWAYS.md", (t) => {
        const ids = alwaysIn(t).filter((x) => x !== id);
        return renderAlways(t, off ? ids : [...ids, id]);
      }, `${off ? "取消" : "設定"}常駐 skill ${id}`);
      return `${id} is ${off ? "no longer" : "now"} always-on${saved(r)}.`;
    },
  },
];
