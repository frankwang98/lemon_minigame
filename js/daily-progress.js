import { dateDay, DAILY_VERSION } from './daily-challenge.js'

export const DAILY_STORAGE_KEY = 'lemon-match-daily-v1'

export function normalizeDailyProgress(raw) {
  const records = {}
  if (raw?.version !== DAILY_VERSION || !raw.records || typeof raw.records !== 'object') return records
  for (const [date, record] of Object.entries(raw.records)) {
    if (dateDay(date) === null || !record || typeof record !== 'object') continue
    if (!Number.isSafeInteger(record.bestScore) || record.bestScore < 0) continue
    records[date] = { bestScore: record.bestScore, cleared: record.cleared === true }
  }
  return records
}

export function recordDailyResult(records, date, score, cleared) {
  if (dateDay(date) === null || !Number.isSafeInteger(score) || score < 0) return records
  const old = records[date]
  return { ...records, [date]: { bestScore: Math.max(old?.bestScore ?? 0, score), cleared: !!(old?.cleared || cleared) } }
}

// Show the active streak: yesterday is still consecutive until today's deadline.
export function dailyStreak(records, today) {
  let day = dateDay(today)
  if (day === null) return 0
  const key = value => new Date(value * 86400000).toISOString().slice(0, 10)
  if (!records[key(day)]?.cleared) day--
  let count = 0
  while (records[key(day)]?.cleared) { count++; day-- }
  return count
}
