// Scoring ka formula:
// Har issue category ke score se uski severity ke hisab se points kaat deta hai.
// Category score = 100 - (issues ke penalty points ka jama), kam az kam 0.
// Overall score = analyze ki gayi categories ke scores ka weighted average.

export const PENALTY = { CRITICAL: 30, HIGH: 15, MEDIUM: 7, LOW: 2 };

export const CATEGORY_WEIGHTS = {
  seo: 0.25,
  performance: 0.2,
  accessibility: 0.15,
  content: 0.15,
  mobile: 0.1,
  security: 0.15,
};

export function scoreCategory(issues) {
  const penalty = issues.reduce((sum, i) => sum + (PENALTY[i.severity] || 0), 0);
  return Math.max(0, 100 - penalty);
}

export function calculateScores(issues, categories) {
  const categoryScores = {};
  let weighted = 0;
  let totalWeight = 0;

  for (const cat of categories) {
    const score = scoreCategory(issues.filter((i) => i.category === cat));
    categoryScores[cat] = score;
    const w = CATEGORY_WEIGHTS[cat] || 0;
    weighted += score * w;
    totalWeight += w;
  }

  const overallScore = totalWeight ? Math.round(weighted / totalWeight) : 0;
  return { categoryScores, overallScore };
}

export function countBySeverity(issues) {
  const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const i of issues) counts[i.severity] += 1;
  return counts;
}