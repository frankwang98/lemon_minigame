// Runs against the actual game engine, including swaps, animation phases,
// stripe expansion, gravity, random refill and victory/failure checks.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { DailyGameState, dailyForDate, seededRandom } from '../js/daily-challenge.js'
import { DAILY_TEMPLATES, DAILY_SEEDS } from '../js/daily-levels.js'
import { planMatch } from '../js/match-rules.js'

globalThis.audioSystem = new Proxy({}, { get: () => () => {} })
const proofFile = new URL('../tests/daily-proofs.json', import.meta.url)
const poolFile = new URL('../js/daily-levels.js', import.meta.url)
const make = (theme, seed) => {
  const s = new DailyGameState({ level: DAILY_TEMPLATES[theme], seed })
  s.startLevel()
  return s
}
const cell = n => ({ row: Math.floor(n / 7), col: n % 7 })
const index = c => c.row * 7 + c.col
const stableStep = (s, move) => {
  const [a, b] = move.map(cell)
  assert.equal(s.trySwapAndResolve(a, b, 1000), true)
  let frame = 0
  for (; (s.resolving || s.animations.length) && frame < 500; frame++) s.updateAnimations(1250 + frame * 250)
  assert.ok(frame < 500, 'cascade must terminate')
  assert.equal(s.findMatches().length, 0)
  assert.ok(s.hasValidMove())
}
const choices = s => {
  const moves = []
  for (let row = 0; row < s.rows; row++) for (let col = 0; col < s.cols; col++) {
    const a = { row, col }
    if (!s.inBounds(col, row)) continue
    for (const b of [{ row, col: col + 1 }, { row: row + 1, col }]) {
      if (!s.inBounds(b.col, b.row) || s.board[a.row][a.col] === s.board[b.row][b.col]) continue
      s.swapCells(a, b)
      const groups = s.findMatchGroups()
      if (groups.length) {
        const plan = planMatch(s.board, s.specials, groups, [b,a])
        const goal = s.target.collect
        const needFruit = goal && s.collected[goal.type] < goal.count
        const needIce = s.target.ice && s.iceCleared < s.initialIce
        const hits = plan.hits.filter(c => s.ice[c.row][c.col] > 0).length
        const fruit = needFruit ? plan.clears.filter(c => s.board[c.row][c.col] === goal.type).length : 0
        const value = plan.clears.length + plan.creations.length * 4 + (needIce ? hits * 12 : 0) + fruit * 7
        moves.push({ move: [index(a), index(b)], value })
      }
      s.swapCells(a, b)
    }
  }
  return moves
}
function simulate(theme, seed, strategy, policySeed = 1) {
  const s = make(theme, seed)
  const random = seededRandom(policySeed)
  const path = []
  // The greedy player sees current hits only. The search player evaluates the
  // top candidates by replaying the current path in the real engine and
  // simulating the full next cascade (including a one-turn best-hit estimate).
  while (s.gamePhase === 'playing') {
    const moves = choices(s)
    assert.ok(moves.length > 0)
    let selected
    if (strategy === 'random') selected = moves[Math.floor(random() * moves.length)]
    else {
      const ranked = moves.map(m => ({ ...m, rank: m.value + random() * 4 })).sort((a,b) => b.rank - a.rank)
      selected = ranked[0]
      if (strategy === 'search') {
        let best = -Infinity
        for (const candidate of ranked.slice(0, 3)) {
          const copy = make(theme, seed)
          path.forEach(move => stableStep(copy, move))
          stableStep(copy, candidate.move)
          const achieved = copy.getGoals().reduce((sum, g) => sum + Math.min(1, g.current / g.target), 0)
          const future = copy.gamePhase === 'playing' ? Math.max(0, ...choices(copy).map(m => m.value)) : 0
          const score = copy.gamePhase === 'gameComplete' ? 10000 : achieved * 100 + future * .15
          if (score > best) { best = score; selected = candidate }
        }
      }
    }
    stableStep(s, selected.move)
    path.push(selected.move)
  }
  return { won: s.gamePhase === 'gameComplete', path, movesLeft: s.movesLeft, score: s.score }
}

if (process.argv.includes('--generate')) {
  const pool = DAILY_TEMPLATES.map(() => [])
  const proofs = []
  for (let theme = 0; theme < DAILY_TEMPLATES.length; theme++) {
    for (let n = 1; pool[theme].length < 10 && n <= 500; n++) {
      const seed = (theme + 1) * 10000 + n
      const result = simulate(theme, seed, 'greedy', 42)
      if (!result.won) continue
      pool[theme].push(seed)
      proofs.push({ theme, seed, path: result.path })
    }
    assert.equal(pool[theme].length, 10)
    console.log(`Selected 10 certified boards for ${DAILY_TEMPLATES[theme].title}`)
  }
  writeFileSync(poolFile, readFileSync(poolFile, 'utf8').replace(/export const DAILY_SEEDS = [\s\S]*$/, `export const DAILY_SEEDS = ${JSON.stringify(pool, null, 2)}\n`))
  writeFileSync(proofFile, JSON.stringify(proofs) + '\n')
} else {
  const proofs = JSON.parse(readFileSync(proofFile, 'utf8'))
  assert.equal(proofs.length, 70)
  const verified = new Set()
  for (const { theme, seed, path } of proofs) {
    assert.ok(DAILY_SEEDS[theme].includes(seed))
    const s = make(theme, seed)
    assert.equal(s.findMatches().length, 0)
    assert.ok(s.hasValidMove())
    for (const ice of s.level.ice || []) assert.ok(s.inBounds(ice.col, ice.row))
    for (const special of s.level.starterSpecials || []) assert.ok(s.inBounds(special.col, special.row))
    assert.ok(s.getGoals().every(g => g.target > 0 && Number.isFinite(g.target)))
    path.forEach(move => stableStep(s, move))
    assert.equal(s.gamePhase, 'gameComplete', `Unsolved seed ${seed}`)
    assert.ok(s.movesLeft >= 0)
    verified.add(seed)
  }
  assert.equal(verified.size, 70)
  const calendar = new Set()
  for (let day = 0; day < 365; day++) {
    const date = new Date(Date.UTC(2026, 11, 17 + day)).toISOString().slice(0, 10)
    const challenge = dailyForDate(date)
    assert.ok(verified.has(challenge.seed))
    calendar.add(challenge.seed)
    assert.deepEqual(challenge, dailyForDate(date))
  }
  assert.equal(calendar.size, 70)
  console.log('PASS: 70 certified seeds, successful paths replayed without tools, 365 days mapped to a certified seed')
  if (process.argv.includes('--benchmark')) {
    for (let theme = 0; theme < DAILY_TEMPLATES.length; theme++) {
      const totals = { random: 0, greedy: 0, search: 0 }
      let trials = 0
      for (const seed of DAILY_SEEDS[theme]) for (const policySeed of [7, 91, 421]) {
        for (const strategy of Object.keys(totals)) totals[strategy] += Number(simulate(theme, seed, strategy, policySeed).won)
        trials++
      }
      console.log(DAILY_TEMPLATES[theme].title, `${trials} trials/strategy`, totals)
    }
  }
}
