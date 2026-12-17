import { GameState } from './game-state.js'
import { DAILY_TEMPLATES, DAILY_SEEDS } from './daily-levels.js'

export const DAILY_VERSION = 1
const DAY_MS = 86400000
const BEIJING_OFFSET = 8 * 3600000
const EPOCH_MONDAY = Date.UTC(2026, 0, 5) / DAY_MS
const mod = (n, d) => ((n % d) + d) % d

export function beijingDate(now = Date.now()) {
  return new Date(now + BEIJING_OFFSET).toISOString().slice(0, 10)
}

export function dateDay(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null
  const ms = Date.parse(`${key}T00:00:00Z`)
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== key) return null
  return ms / DAY_MS
}

// Mulberry32: all initial draws, cascades and shuffles use this single sequence.
export function seededRandom(seed) {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6D2B79F5) >>> 0
    let t = Math.imul(value ^ (value >>> 15), value | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function dailyForDate(date) {
  const day = dateDay(date)
  if (day === null) throw new Error('Invalid challenge date')
  const relative = day - EPOCH_MONDAY
  const theme = mod(relative, 7)
  const seeds = DAILY_SEEDS[theme]
  const slot = mod(Math.floor(relative / 7), seeds.length)
  return { date, version: DAILY_VERSION, theme, slot, seed: seeds[slot], level: DAILY_TEMPLATES[theme] }
}

export function parseDailyShare(query, today = beijingDate()) {
  const day = dateDay(query?.dailyDate)
  if (String(query?.dailyVersion) !== String(DAILY_VERSION) || day === null || day > dateDay(today)) return null
  return query.dailyDate
}

export class DailyGameState extends GameState {
  constructor(challenge, options = {}) {
    super({ ...options, levels: [challenge.level], prepareLevels: false, initialTools: 1, comboLimit: 2 })
    this.challenge = true
    this.daily = challenge
    this.loadLevel(0)
  }

  loadLevel() {
    this.random = seededRandom(this.daily.seed)
    this.totalScore = 0
    this.totalTimeUsed = 0
    super.loadLevel(0)
    this.toolRefillsLeft = 0
    this.attemptRecorded = false
  }
}
