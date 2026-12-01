import type { OutlineItem } from "./types";

export type Plan = { title: string; outline: OutlineItem[]; subtopics: string[]; questions: string[]; meta_title: string; meta_description: string };

export const PLAN_SCHEMA = {
  type: "object" as const,
  properties: {
    title: { type: "string" },
    outline: { type: "array", items: { type: "object", properties: { level: { type: "integer", enum: [2, 3] }, text: { type: "string" } }, required: ["level", "text"] } },
    subtopics: { type: "array", items: { type: "string" } },
    questions: { type: "array", items: { type: "string" } },
    meta_title: { type: "string" },
    meta_description: { type: "string" },
  },
  required: ["title", "outline", "subtopics", "questions", "meta_title", "meta_description"],
};

export function normalizePlan(plan: Plan): Plan {
  return {
    ...plan,
    outline: (plan.outline ?? [])
      .filter((o) => o && typeof o.text === "string" && o.text.trim())
      .map((o) => ({ level: (o.level === 3 ? 3 : 2) as 2 | 3, text: o.text.trim() })),
  };
}
