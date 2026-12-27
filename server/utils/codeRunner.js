// Student code is never run on this server. See utils/judge.js (sandbox) and
// utils/grader.js (scoring).

/**
 * Generate AI-style interview feedback based on answer text.
 * Scores on: length, keywords, structure.
 */
export function generateInterviewFeedback(question, answer, category) {
  const words = answer.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // Scoring factors
  let contentScore = 0;
  let clarityScore = 0;
  let structureScore = 0;

  // Content: length-based (30–150 words ideal)
  if (wordCount >= 30 && wordCount <= 150) contentScore = 5;
  else if (wordCount >= 15 && wordCount < 30) contentScore = 3;
  else if (wordCount > 150) contentScore = 4;
  else contentScore = 1;

  // Clarity: checks for structured connectors
  const clarityKeywords = ['because', 'therefore', 'first', 'second', 'finally', 'however', 'example', 'specifically'];
  const hasClarity = clarityKeywords.some(k => answer.toLowerCase().includes(k));
  clarityScore = hasClarity ? 4 : 2;

  // Structure: has an intro + body pattern
  const sentences = answer.split(/[.!?]+/).filter(s => s.trim().length > 5);
  structureScore = sentences.length >= 3 ? 5 : sentences.length >= 2 ? 3 : 1;

  const total = contentScore + clarityScore + structureScore;
  const maxScore = 14;

  // Generate contextual tips
  const tips = [];
  if (wordCount < 30) tips.push('Expand your answer with more details and examples.');
  if (!hasClarity) tips.push('Use structured connectors like "first", "because", "for example" to improve clarity.');
  if (sentences.length < 3) tips.push('Structure your answer with an introduction, body, and conclusion.');
  if (wordCount > 200) tips.push('Be more concise — aim for 50–120 words for most interview questions.');

  // Category-specific tip
  if (category === 'Technical') tips.push('Mention time/space complexity when discussing algorithms or data structures.');
  else if (category === 'HR & Culture') tips.push('Use the STAR method (Situation, Task, Action, Result) for behavioral answers.');
  else if (category === 'Behavioral') tips.push('Provide a specific example from your experience to make the answer memorable.');

  const strength = total >= 11 ? 'Excellent answer — well-structured and comprehensive.' :
    total >= 8 ? 'Good answer — a few improvements could make it stronger.' :
    total >= 5 ? 'Fair answer — needs more depth and structure.' :
    'Needs improvement — try to provide more detail and examples.';

  return {
    score: total,
    maxScore,
    percentage: Math.round((total / maxScore) * 100),
    strength,
    tips: tips.slice(0, 3),
    breakdown: {
      content: { score: contentScore, max: 5, label: 'Content & Depth' },
      clarity: { score: clarityScore, max: 4, label: 'Clarity & Language' },
      structure: { score: structureScore, max: 5, label: 'Structure' },
    },
  };
}
