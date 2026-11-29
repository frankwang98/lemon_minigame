import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const dir = mkdtempSync(join(tmpdir(), 'lemon-test-'))
for (const name of ['config', 'levels', 'campaign-progress', 'match-rules', 'game-state']) {
  writeFileSync(join(dir, name + '.mjs'), readFileSync(new URL('../js/' + name + '.js', import.meta.url), 'utf8').replaceAll("./config.js", './config.mjs').replaceAll('./levels.js', './levels.mjs').replaceAll('./match-rules.js', './match-rules.mjs').replaceAll('./campaign-progress.js', './campaign-progress.mjs'))
}
globalThis.audioSystem = new Proxy({}, { get: () => () => {} })
const { GameState } = await import(pathToFileURL(join(dir, 'game-state.mjs')))
const state = new GameState()
for (let i = 0; i < 100; i++) {
  state.loadLevel(i % 10)
  assert.equal(state.findMatches().length, 0)
  assert.equal(state.hasValidMove(), true)
}
const random = Math.random
Math.random = () => 0
state.initBoard()
Math.random = random
assert.equal(state.findMatches().length, 0)
assert.equal(state.hasValidMove(), true)
state.gamePhase = 'playing'
let pair
for (let r = 0; r < state.rows && !pair; r++) for (let c = 0; c < state.cols && !pair; c++) {
  for (const b of [{ row: r, col: c + 1 }, { row: r + 1, col: c }]) {
    if (!state.inBounds(b.col, b.row)) continue
    const a = { row: r, col: c }
    state.swapCells(a, b)
    const valid = state.findMatches().length > 0
    state.swapCells(a, b)
    if (valid) { pair = [a, b]; break }
  }
}
const moves = state.movesLeft
assert.equal(state.trySwapAndResolve(...pair, 1000), true)
state.updateAnimations(1149)
assert.equal(state.score, 0)
assert.equal(state.animations[0].type, 'swap')
assert.equal(state.trySwapAndResolve(...pair, 1149), false)
state.updateAnimations(1150)
assert.equal(state.animations[0].type, 'eliminate')
state.updateAnimations(1350)
assert.ok(state.score > 0)
assert.equal(state.movesLeft, moves - 1)
assert.equal(state.resolving, true)
assert.equal(state.animations[0].type, 'fall')
// A turn ends only after all cascades settle, without consuming extra moves.
for (let now = 1600; state.resolving && now < 200000; now += 250) state.updateAnimations(now)
assert.equal(state.resolving, false)
assert.equal(state.findMatches().length, 0)
assert.equal(state.movesLeft, moves - 1)
assert.equal(state.turnsCompleted, 1)
state.loadLevel(2)
state.gamePhase = 'playing'
state.collected[0] = state.target.collect.count
state.checkLevelStatus()
assert.equal(state.gamePhase, 'levelClear')
console.log('PASS: board generation, deterministic random, animation phases, input lock, moves and collection goal')
