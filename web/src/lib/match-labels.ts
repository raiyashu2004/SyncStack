import type { MethodName, RecommendationItem } from "./types";

export const matchLabels: Record<MethodName, string> = {
  hybrid: "Overall match",
  embeddings: "Interest match",
  tfidf: "Keyword match",
  tag_overlap: "Skill match",
};

export function skillSummary(item: RecommendationItem) {
  const count = item.matched_skills.length;
  const total = count + item.missing_skills.length;
  if (!total) return "No specific skills listed.";
  return `${count} of ${total} listed ${total === 1 ? "skill" : "skills"} matched.`;
}
