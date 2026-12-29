import start from "./start.js";
import skills from "./skills.js";

export const TOOL_GROUPS = [{ label: "工具1 Skill", tools: [...start, ...skills] }];

export const tools = TOOL_GROUPS.flatMap((g) => g.tools.map((t) => ({ ...t, group: g.label, title: `${g.label}｜${t.title}` })));

export const CLOUD_TOOLS = new Set(["start_here", "skill_list", "skill_load"]);
export const toolsFor = ({ cloud = false } = {}) => (cloud ? tools.filter((t) => CLOUD_TOOLS.has(t.name)) : tools);
