import { GameState } from '../js/game-state.js'

const $ = id => document.getElementById(id)
const icons = ['🍋', '🍊', '🍈']
// Defense advances only after an entire match cascade settles.
class GardenDefense {
  constructor() {
    this.turn = 0
    this.health = 8
    this.energy = 0
    this.kills = 0
    this.enemies = []
    this.towers = [0, 0, 0]
    this.maxTurns = 18
    this.result = null
  }
  upgrade(lane) {
    const cost = 6 + this.towers[lane] * 4
    if (this.result || this.towers[lane] >= 3 || this.energy < cost) return false
    this.energy -= cost
    this.towers[lane]++
    return true
  }
  advance(energy) {
    if (this.result) return
    this.turn++
    this.energy += energy
    // Built towers fire before enemies move; newly spawned enemies get one turn of warning.
    for (let lane = 0; lane < 3; lane++) {
      const target = this.enemies.filter(e => e.lane === lane).sort((a, b) => b.position - a.position)[0]
      if (target) target.hp -= this.towers[lane] * 2
    }
    this.enemies = this.enemies.filter(e => {
      if (e.hp <= 0) { this.kills++; this.energy += 2; return false }
      e.position++
      if (e.position >= 5) { this.health--; return false }
      return true
    })
    if (this.turn <= 12) {
      const lane = (this.turn - 1) % 3
      this.enemies.push({ lane, position: 0, hp: 3 + Math.floor(this.turn / 4) })
      if (this.turn > 6 && this.turn % 2 === 0) this.enemies.push({ lane: (lane + 1) % 3, position: 0, hp: 4 })
    }
    if (this.health <= 0) this.result = 'lost'
    else if (this.turn >= this.maxTurns) this.result = 'won'
  }
}
globalThis.audioSystem = new Proxy({}, { get: () => () => {} })
let match, defense, selected = null, drag = null, lastScore = 0, lastTurn = 0, signature = '', hiddenAt = null, suppressClick = false
function reset() {
  match = new GameState()
  match.loadLevel(0)
  match.gamePhase = 'playing'
  match.movesLeft = 18
  match.target = { score: Number.MAX_SAFE_INTEGER }
  defense = new GardenDefense()
  defense.energy = 12
  selected = null; drag = null; lastScore = 0; lastTurn = 0; signature = ''
  $('message').textContent = '先建两座塔，再消除。每次有效交换后，敌人前进一步。'
  render()
}
function swap(a, b) {
  if (defense.result || match.resolving || match.animations.length) return
  selected = null
  if (!match.trySwapAndResolve(a, b, Date.now())) $('message').textContent = '需要交换相邻水果并形成三连，无效交换不推进敌人。'
}
function render() {
  const locked = match.resolving || match.animations.length > 0 || !!defense.result
  const key = JSON.stringify([match.board, match.animations.map(a => a.type), selected, defense, locked])
  if (key === signature) return
  signature = key
  $('health').textContent = defense.health
  $('energy').textContent = defense.energy
  $('turn').textContent = `${defense.turn} / ${defense.maxTurns}`
  $('board').replaceChildren()
  for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++) {
    const button = document.createElement('button')
    const cell = { row, col }
    const eliminating = match.animations.some(a => a.type === 'eliminate' && a.cells.some(p => p.row === row && p.col === col))
    button.className = 'fruit' + (selected?.row === row && selected?.col === col ? ' selected' : '') + (eliminating ? ' eliminating' : '')
    button.textContent = icons[match.board[row][col]]
    button.disabled = locked
    button.setAttribute('aria-label', `${row + 1}行${col + 1}列${button.textContent}`)
    button.onpointerdown = e => { suppressClick = false; drag = { cell, x: e.clientX, y: e.clientY } }
    button.onclick = () => {
      if (suppressClick) { suppressClick = false; return }
      if (locked || match.resolving || match.animations.length || defense.result) return
      if (!selected) selected = cell
      else if (selected.row === row && selected.col === col) selected = null
      else swap(selected, cell)
      render()
    }
    $('board').append(button)
  }
  $('lanes').replaceChildren()
  for (let lane = 0; lane < 3; lane++) {
    const row = document.createElement('div')
    row.className = 'lane'
    const track = document.createElement('div')
    track.className = 'track'
    for (const enemy of defense.enemies.filter(e => e.lane === lane)) {
      const piece = document.createElement('span')
      piece.className = 'enemy'
      piece.style.left = `${8 + enemy.position * 18}%`
      piece.textContent = `🐛${enemy.hp}`
      track.append(piece)
    }
    const tower = document.createElement('button')
    const cost = 6 + defense.towers[lane] * 4
    tower.textContent = defense.towers[lane] === 3 ? '满级 Ⅲ' : `${defense.towers[lane] ? '升级' : '建塔'} ${cost}🍋`
    tower.disabled = locked || defense.towers[lane] >= 3 || defense.energy < cost
    tower.onclick = () => { defense.upgrade(lane); render() }
    const name = document.createElement('span')
    name.className = 'lane-name'
    name.textContent = `${['上', '中', '下'][lane]}路 · ${defense.towers[lane]}级`
    row.append(name, track, tower)
    $('lanes').append(row)
  }
}
$('board').addEventListener('pointerup', e => {
  if (!drag) return
  const origin = drag; drag = null
  const dx = e.clientX - origin.x, dy = e.clientY - origin.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
  const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
  const target = match.getNeighbor(origin.cell, direction)
  if (target) { suppressClick = true; e.preventDefault(); swap(origin.cell, target); render() }
})
$('board').addEventListener('pointercancel', () => { drag = null })
$('restart').onclick = reset
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); drag = null }
  else if (hiddenAt !== null) {
    const elapsed = Date.now() - hiddenAt
    match.animations.forEach(a => { a.startTime += elapsed })
    hiddenAt = null
  }
})
function frame() {
  if (hiddenAt === null && !defense.result) {
    match.updateAnimations(Date.now())
    if (!match.resolving && match.turnsCompleted > lastTurn) {
      lastTurn = match.turnsCompleted
      const energy = Math.max(1, Math.floor((match.score - lastScore) / 10))
      lastScore = match.score
      defense.advance(energy)
      $('message').textContent = defense.result === 'won' ? `守住了花园！击退 ${defense.kills} 只虫子。`
        : defense.result === 'lost' ? '花园失守了。试试优先补齐三路防线。'
        : `本次 ${match.combo} 连锁，获得 ${energy} 能量。建塔或升级后，再走下一步。`
    }
    render()
  }
  requestAnimationFrame(frame)
}
reset()
frame()
