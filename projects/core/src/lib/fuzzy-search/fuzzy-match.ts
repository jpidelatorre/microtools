export interface FuzzyMatchResult {
  /** Numerical score indicating match quality (higher is better) */
  score: number;
  /** Zero-based character indices in the target string that matched the pattern */
  indices: number[];
}

/**
 * Check if the character at index is at a word boundary (e.g. following space, dash, dot, or camelCase).
 */
export function isWordBoundary(target: string, index: number): boolean {
  if (index === 0) return true;
  const prev = target[index - 1];
  const curr = target[index];

  // Separator boundary
  if (/[\s\-_./\\:]/.test(prev)) return true;

  // CamelCase transition (e.g., "dataFormatStudio" -> 'F' or 'S')
  if (/[a-z0-9]/.test(prev) && /[A-Z]/.test(curr)) return true;

  return false;
}

/**
 * Perform fast in-memory subsequence fuzzy search scoring (< 5ms response time).
 * Prioritizes word boundaries and acronym matches, returning matched indices for highlight rendering.
 */
export function fuzzyMatch(pattern: string, target: string): FuzzyMatchResult | null {
  const p = pattern.trim().toLowerCase();
  const t = target.toLowerCase();

  if (!p) {
    return { score: 1, indices: [] };
  }

  if (p.length > t.length) {
    return null;
  }

  // Exact match gets top score
  if (p === t) {
    const indices = Array.from({ length: target.length }, (_, i) => i);
    return { score: 1000 + target.length * 10, indices };
  }

  let patternIdx = 0;
  let targetIdx = 0;
  let score = 0;
  const indices: number[] = [];
  let prevMatchIdx = -1;

  while (targetIdx < t.length && patternIdx < p.length) {
    let matchedIdx = -1;

    // If consecutive character matches, check if it continues a contiguous run
    if (prevMatchIdx !== -1 && targetIdx === prevMatchIdx + 1 && t[targetIdx] === p[patternIdx]) {
      // Check if we should prefer an upcoming word boundary (for acronyms) or stick to contiguous
      let nextWb = -1;
      for (let look = targetIdx + 1; look < t.length; look++) {
        if (isWordBoundary(target, look) && t[look] === p[patternIdx]) {
          nextWb = look;
          break;
        }
      }

      // If this is at word boundary or no upcoming word boundary exists, take contiguous
      if (isWordBoundary(target, targetIdx) || nextWb === -1) {
        matchedIdx = targetIdx;
      } else {
        // If remaining pattern is short (e.g. acronym), prefer word boundary
        const remainingPattern = p.length - patternIdx;
        matchedIdx = remainingPattern <= 3 ? nextWb : targetIdx;
      }
    } else {
      // Look for a word boundary match first
      for (let look = targetIdx; look < t.length; look++) {
        if (isWordBoundary(target, look) && t[look] === p[patternIdx]) {
          matchedIdx = look;
          break;
        }
      }

      // If no word boundary match found, fall back to first occurrence
      if (matchedIdx === -1) {
        for (let look = targetIdx; look < t.length; look++) {
          if (t[look] === p[patternIdx]) {
            matchedIdx = look;
            break;
          }
        }
      }
    }

    if (matchedIdx === -1) {
      break;
    }

    indices.push(matchedIdx);

    // Score calculation
    let charScore = 10;
    if (matchedIdx === 0) {
      charScore += 40;
    } else if (isWordBoundary(target, matchedIdx)) {
      charScore += 30;
    }

    if (prevMatchIdx !== -1 && matchedIdx === prevMatchIdx + 1) {
      charScore += 20;
    } else if (prevMatchIdx !== -1) {
      const gap = matchedIdx - prevMatchIdx - 1;
      charScore -= Math.min(gap * 2, 20);
    }

    score += charScore;
    prevMatchIdx = matchedIdx;
    targetIdx = matchedIdx + 1;
    patternIdx++;
  }

  // If we didn't match all characters in the pattern, it's not a match
  if (patternIdx < p.length) {
    return null;
  }

  return { score, indices };
}
