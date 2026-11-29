// A chapter opens only after every level in the preceding chapters is cleared.
export function unlockedThrough(completed, levelCount, chapterSize) {
  let start = 0
  while (start + chapterSize < levelCount &&
      Array.from({ length: chapterSize }, (_, offset) => start + offset).every(index => completed.has(index))) {
    start += chapterSize
  }
  return Math.min(levelCount - 1, start + chapterSize - 1)
}

export function normalizeCampaign(raw, legacyLevel, levelCount, chapterSize) {
  const validIndex = value => Number.isInteger(value) && value >= 0 && value < levelCount
  const clamp = value => Number.isInteger(value) ? Math.max(0, Math.min(value, levelCount - 1)) : 0
  const legacy = clamp(Number(legacyLevel))
  const data = raw?.version === 1 || raw?.version === 2 ? raw : {}
  const bestScores = {}
  for (let i = 0; i < levelCount; i++) {
    const score = data.bestScores?.[i]
    if (Number.isSafeInteger(score) && score >= 0) bestScores[i] = score
  }

  const completed = new Set(Object.keys(bestScores).map(Number))
  if (data.version === 2) {
    for (const value of Array.isArray(data.completed) ? data.completed : []) {
      if (validIndex(value)) completed.add(value)
    }
  } else {
    // Old saves unlocked levels sequentially. Preserve access without inventing scores.
    const reached = Math.max(legacy, clamp(data.currentLevel), clamp(data.unlockedLevel))
    for (let i = 0; i < reached; i++) completed.add(i)
  }
  const unlockedLevel = unlockedThrough(completed, levelCount, chapterSize)
  return { currentLevel: Math.min(clamp(data.currentLevel ?? legacy), unlockedLevel),
    unlockedLevel, bestScores, completed }
}
