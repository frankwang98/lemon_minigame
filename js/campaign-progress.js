// Validate local records and migrate the earlier single-level save.
export function normalizeCampaign(raw, legacyLevel, levelCount) {
  const index = value => Number.isInteger(value) && value >= 0
    ? Math.min(value, levelCount - 1) : 0
  const legacy = index(Number(legacyLevel))
  const data = raw && raw.version === 1 ? raw : {}
  const currentLevel = index(data.currentLevel ?? legacy)
  const unlockedLevel = Math.max(legacy, currentLevel, index(data.unlockedLevel))
  const bestScores = {}
  if (data.bestScores && typeof data.bestScores === 'object') {
    for (let i = 0; i < levelCount; i++) {
      const score = data.bestScores[i]
      if (i <= unlockedLevel && Number.isSafeInteger(score) && score >= 0) bestScores[i] = score
    }
  }
  return { currentLevel, unlockedLevel, bestScores }
}
