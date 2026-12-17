import { unlockedThrough } from './campaign-progress.js'
// src/game-state.js
import { GAME_CONFIG } from './config.js'
import { CHAPTER_SIZE, FRUIT_NAMES, LEVELS } from './levels.js'
import { planMatch } from './match-rules.js'

export class GameState {
  constructor(options = {}) {
    this.random = options.random || (() => Math.random())
    this.levels = options.levels || LEVELS
    this.prepareLevels = !!options.prepareLevels
    this.seenTutorials = new Set()
    this.completed = new Set()
    this.unlockedLevel = this.prepareLevels ? Math.min(CHAPTER_SIZE, this.levels.length) - 1 : 0
    this.bestScores = {}
    this.progressRevision = 0
    this.hintsEnabled = !!options.hintsEnabled
    this.visualFeedback = !!options.visualFeedback
    this.defaultLemonTypes = options.lemonTypes || GAME_CONFIG.lemonTypes
    this.lemonTypes = this.defaultLemonTypes
    this.initialTools = options.initialTools ?? GAME_CONFIG.initialTools
    this.comboLimit = options.comboLimit ?? 5
    this.cols = GAME_CONFIG.cols
    this.rows = GAME_CONFIG.rows

    this.levelIndex = 0
    this.score = 0
    this.totalScore = 0
    this.totalTimeUsed = 0  // 总闯关时间（秒）
    this.levelStartTime = 0  // 当前关开始时间
    this.levelTimeUsed = 0  // 本关用时（秒）- 关卡完成时锁定
    this.movesLeft = 0
    this.timeLeft = 0

    this.target = null
    this.collected = Array(this.lemonTypes).fill(0)

    this.board = []
    this.selectedCell = null
    this.activeTool = null
    this.animations = []
    this.resolving = false
    this.combo = 0
    this.lastGain = 0

    this.gamePhase = 'ready' // ready / playing / paused / levelClear / gameOver / gameComplete

    // 道具
    this.toolRefillsLeft = 3
    this.tools = {
      shuffle: this.initialTools,
      bomb: this.initialTools,
      swap: this.initialTools
    }

    // ⭐ 拖动相关状态（给 renderer 用）
    this.draggingCell = null      // 当前被拖动的格子
    this.dragOffsetX = 0          // 拖动偏移 X
    this.dragOffsetY = 0          // 拖动偏移 Y
    this.dragDirection = null     // 'left' | 'right' | 'up' | 'down'
  }

  needsTutorial() {
    return this.prepareLevels && !!this.level.tutorial && !this.seenTutorials.has(this.level.tutorial)
  }

  startLevel() {
    this.gamePhase = 'playing'
    this.resetIdle()
    this.levelStartTime = Date.now()
    if (this.level.tutorial) this.seenTutorials.add(this.level.tutorial)
  }

  resetIdle(now = Date.now()) {
    this.lastInteractionAt = now
    this.hint = null
  }

  updateHint(now) {
    if (!this.hintsEnabled || this.gamePhase !== 'playing' || this.resolving || this.animations.length ||
        this.activeTool || this.draggingCell) return
    if (!this.hint && now - this.lastInteractionAt >= 6500) this.hint = this.findValidMove()
  }

  recordVictory() {
    if (!this.prepareLevels) return
    this.completed.add(this.levelIndex)
    this.unlockedLevel = unlockedThrough(this.completed, this.levels.length, CHAPTER_SIZE)
    this.bestScores[this.levelIndex] = Math.max(this.bestScores[this.levelIndex] ?? 0, this.score)
    this.progressRevision++
  }

  nextLevelIndex() {
    const next = Math.min(this.levels.length - 1, this.levelIndex + 1)
    if (!this.prepareLevels) return next
    const from = Math.floor(this.levelIndex / CHAPTER_SIZE) * CHAPTER_SIZE
    const end = Math.min(from + CHAPTER_SIZE, this.levels.length)
    for (let offset = 1; offset <= end - from; offset++) {
      const candidate = from + (this.levelIndex - from + offset) % (end - from)
      if (!this.completed.has(candidate)) return candidate
    }
    return Math.min(end, this.unlockedLevel)
  }

  randomLemon() {
    return Math.floor(this.random() * this.lemonTypes)
  }

  loadLevel(index) {
    this.adContinueUsed = false
    index = Math.max(0, Math.min(this.levels.length - 1, Math.floor(Number(index) || 0)))
    this.levelIndex = index
    const level = this.levels[index]
    this.lemonTypes = level.lemonTypes || this.defaultLemonTypes

    this.score = 0
    this.movesLeft = level.moves
    this.timeLeft = level.time ?? Infinity
    this.level = level
    this.target = level.target
    this.specialsEnabled = !!level.specials
    this.specials = Array.from({ length: this.rows }, () => Array(this.cols).fill(null))
    this.ice = Array.from({ length: this.rows }, () => Array(this.cols).fill(0))
    for (const { row, col, layers = 1 } of level.ice || []) this.ice[row][col] = layers
    this.initialIce = this.ice.flat().reduce((sum, layers) => sum + layers, 0)
    this.iceCleared = 0
    this.iceCracked = Array.from({ length: this.rows }, () => Array(this.cols).fill(false))
    this.effects = []
    this.resetIdle()
    this.lastSwap = []
    this.collected = Array(this.lemonTypes).fill(0)
    this.levelStartTime = Date.now()  // 记录关卡开始时间
    this.levelTimeUsed = 0  // 重置用时

    this.selectedCell = null
    this.activeTool = null
    this.animations = []
    this.resolving = false
    this.combo = 0
    this.lastGain = 0
    this.turnsCompleted = 0
    this.draggingCell = null
    this.toolRefillsLeft = 3
    this.tools = { shuffle: this.initialTools, bomb: this.initialTools, swap: this.initialTools }
    this.initBoard()
    if (level.fourTutorial) {
      this.board = Array.from({ length: this.rows }, (_, r) =>
        Array.from({ length: this.cols }, (_, c) => (r * 2 + c) % this.lemonTypes))
      this.board[3] = [1, 0, 0, 1, 0, 2, 3]
      this.board[2][3] = 0
      this.board[4][4] = 2
    }
    for (const { row, col, direction } of level.starterSpecials || []) this.specials[row][col] = direction

    this.gamePhase = this.prepareLevels || index === 0 ? 'ready' : 'playing'
  }

  initBoard() {
    for (let attempt = 0; attempt < 100; attempt++) {
      this.board = []
      for (let r = 0; r < this.rows; r++) {
        const row = []
        for (let c = 0; c < this.cols; c++) {
          if (!this.inBounds(c, r)) { row[c] = null; continue }
          const choices = Array.from({ length: this.lemonTypes }, (_, type) => type)
            .filter(type => !(c >= 2 && row[c - 1] === type && row[c - 2] === type) &&
              !(r >= 2 && this.board[r - 1][c] === type && this.board[r - 2][c] === type))
          row[c] = choices[Math.floor(this.random() * choices.length)]
        }
        this.board.push(row)
      }
      if (this.hasValidMove()) return
    }
    if (this.level?.mask) {
      this.board = Array.from({ length: this.rows }, (_, r) =>
        Array.from({ length: this.cols }, (_, c) => this.inBounds(c, r) ? (r + c + this.lemonTypes - 5) % this.lemonTypes : null))
      // All current shapes have an open run at row 2, columns 1–3,
      // except the ring, which has an open run at row 0, columns 2–4.
      const [r, c, source] = this.inBounds(3, 2) ? [2, 2, 3] : [0, 3, 1]
      this.board[r][c - 1] = 0
      this.board[r][c] = 1
      this.board[r][c + 1] = 0
      this.board[source][c] = 0
      return
    }
    // 固定可交换结构，避免极端随机源导致无限递归。
    this.board = Array.from({ length: this.rows }, (_, r) =>
      Array.from({ length: this.cols }, (_, c) => (r + c) % this.lemonTypes))
    this.board[0][1] = 0
    this.board[0][2] = 1
    this.board[1][2] = 0
  }

  updateAnimations(now) {
    this.effects = this.effects.filter(effect => now - effect.startTime < effect.duration)
    const completed = this.animations.filter(anim => now - anim.startTime >= anim.duration)
    this.animations = this.animations.filter(anim => now - anim.startTime < anim.duration)
    if (completed.some(anim => anim.type === 'swap')) {
      if (!this.resolveBoardWithAnimation(now)) {
        this.finishResolution()
      }
    }
    const elimination = completed.find(anim => anim.type === 'eliminate')
    if (elimination) this.finalizeElimination(now, elimination.plan)
    if (completed.some(anim => anim.type === 'fall')) {
      if (!this.resolveBoardWithAnimation(now)) this.finishResolution()
    }
  }

  findValidMove() {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const a = { row, col }
        for (const b of [{ row, col: col + 1 }, { row: row + 1, col }]) {
          if (!this.inBounds(a.col, a.row) || !this.inBounds(b.col, b.row)) continue
          this.swapCells(a, b)
          const valid = this.findMatches().length > 0
          this.swapCells(a, b)
          if (valid) return [a, b]
        }
      }
    }
    return null
  }

  hasValidMove() {
    return !!this.findValidMove()
  }

  getNeighbor(cell, dir) {
    const { row, col } = cell
    if (dir === 'left') return this.getCell(row, col - 1)
    if (dir === 'right') return this.getCell(row, col + 1)
    if (dir === 'up') return this.getCell(row - 1, col)
    if (dir === 'down') return this.getCell(row + 1, col)
    return null
  }

  getCell(row, col) {
    if (!this.inBounds(col, row)) return null
    return { row, col }
  }

  causesImmediateMatch(c, r, row, board) {
    const type = row[c]
    if (c >= 2 && row[c - 1] === type && row[c - 2] === type) return true
    if (r >= 2 && board[r - 1] && board[r - 2]) {
      if (board[r - 1][c] === type && board[r - 2][c] === type) return true
    }
    return false
  }

  inBounds(col, row) {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows &&
      (!this.level?.mask || this.level.mask[row][col] === '#')
  }

  swapCells(a, b) {
    const tmp = this.board[a.row][a.col]
    this.board[a.row][a.col] = this.board[b.row][b.col]
    this.board[b.row][b.col] = tmp
    if (this.specials?.length) {
      const special = this.specials[a.row][a.col]
      this.specials[a.row][a.col] = this.specials[b.row][b.col]
      this.specials[b.row][b.col] = special
    }
  }

  isAdjacent(a, b) {
    const dx = Math.abs(a.col - b.col)
    const dy = Math.abs(a.row - b.row)
    return dx + dy === 1
  }

  findMatchGroups() {
    const groups = []
    const scan = (cells, direction) => {
      let start = 0
      for (let i = 1; i <= cells.length; i++) {
        const first = cells[start], next = cells[i]
        const type = this.board[first.row][first.col]
        if (next && type !== null && this.board[next.row][next.col] === type) continue
        if (type !== null && i - start >= 3) groups.push({ direction, cells: cells.slice(start, i) })
        start = i
      }
    }
    for (let row = 0; row < this.rows; row++) scan(Array.from({ length: this.cols }, (_, col) => ({ row, col })), 'row')
    for (let col = 0; col < this.cols; col++) scan(Array.from({ length: this.rows }, (_, row) => ({ row, col })), 'col')
    return groups
  }

  findMatches() {
    const cells = new Map()
    this.findMatchGroups().forEach(group => group.cells.forEach(cell => cells.set(`${cell.row},${cell.col}`, cell)))
    return [...cells.values()]
  }

  getGoals() {
    const goals = []
    if (this.target.score) goals.push({ label: '得分', current: this.score, target: this.target.score, unit: '分' })
    if (this.target.collect) {
      const goal = this.target.collect
      goals.push({ label: FRUIT_NAMES[goal.type], current: this.collected[goal.type], target: goal.count, unit: '个' })
    }
    if (this.target.ice) goals.push({ label: '冰层', current: this.iceCleared, target: this.initialIce, unit: '层冰' })
    return goals
  }

  clearIce(cells, now = Date.now()) {
    const cracked = []
    cells.forEach(({ row, col }) => {
      const layers = this.ice[row][col]
      if (layers > 0) {
        this.ice[row][col]--
        this.iceCracked[row][col] = layers > 1
        this.iceCleared++
        cracked.push({ row, col, broken: layers === 1 })
      }
    })
    if (this.visualFeedback && cracked.length) {
      this.effects.push({ type: 'ice', cells: cracked, startTime: now, duration: 1000 })
    }
  }

  addStripeEffects(plan, now) {
    if (!this.visualFeedback) return
    for (const cell of plan.blasts || []) {
      this.effects.push({ type: 'stripe', ...cell, startTime: now, duration: 340 })
    }
  }

  removeMatches(matches) {
    if (!matches.length) return 0

    matches.forEach(({ col, row }) => {
      const type = this.board[row][col]
      if (this.target && this.target.collect && this.target.collect.type === type) {
        this.collected[type]++
      }
      this.board[row][col] = null
      this.specials[row][col] = null
    })

    const gained = matches.length * 10 * Math.max(1, Math.min(this.combo, this.comboLimit))
    this.lastGain = gained
    this.score += gained
    this.totalScore += gained

    return gained
  }

  applyGravity(now = Date.now()) {
    const cells = []
    for (let c = 0; c < this.cols; c++) {
      const rows = Array.from({ length: this.rows }, (_, row) => row).filter(row => this.inBounds(c, row))
      let write = rows.length - 1
      for (let i = rows.length - 1; i >= 0; i--) {
        const r = rows[i]
        if (this.board[r][c] === null) continue
        const destination = rows[write--]
        this.board[destination][c] = this.board[r][c]
        this.specials[destination][c] = this.specials[r][c]
        if (destination !== r) cells.push({ col: c, row: destination, fromRow: r })
      }
      const missing = write + 1
      for (; write >= 0; write--) {
        const r = rows[write]
        this.board[r][c] = this.randomLemon()
        this.specials[r][c] = null
        cells.push({ col: c, row: r, fromRow: rows[0] + write - missing })
      }
    }
    if (cells.length) {
      this.animations.push({ type: 'fall', startTime: now, duration: 240, cells })
      audioSystem.drop()
    }
  }

  resolveBoardWithAnimation(now) {
    const groups = this.findMatchGroups()
    if (!groups.length) return false
    const plan = this.specialsEnabled ? planMatch(this.board, this.specials, groups, this.lastSwap)
      : { hits: this.findMatches(), clears: this.findMatches(), creations: [] }
    this.lastSwap = []
    this.addStripeEffects(plan, now)

    this.resolving = true
    this.combo++
    this.animations.push({
      type: 'eliminate',
      startTime: now,
      duration: 200,
      cells: plan.clears,
      plan
    })

    return true
  }

  finalizeElimination(now = Date.now(), plan) {
    if (!plan) { this.finishResolution(); return }
    if (this.combo > 1) audioSystem.combo(this.combo)
    else if (plan.clears.length >= 5) audioSystem.pop()
    else audioSystem.ding()
    this.clearIce(plan.hits, now)
    this.removeMatches(plan.clears)
    plan.creations.forEach(({ row, col, special }) => { this.specials[row][col] = special })
    this.applyGravity(now)
  }

  finishResolution() {
    this.resolving = false
    this.turnsCompleted++
    this.resetIdle()
    if (!this.hasValidMove()) this.shuffleBoard()
    this.checkLevelStatus()
  }

  trySwapAndResolve(a, b, now) {
    // 非相邻 → 抖动提示
    if (this.resolving || this.animations.length || this.gamePhase !== 'playing' ||
        !this.inBounds(a.col, a.row) || !this.inBounds(b.col, b.row)) return false
    if (!this.isAdjacent(a, b)) {
      this.animations.push({
        type: 'shake',
        startTime: now,
        duration: 150,
        cell: a
      })
      return false
    }

    this.swapCells(a, b)
    const matches = this.findMatches()

    if (!matches.length) {
      // 失败交换 → 回弹动画
      audioSystem.fail()
      this.swapCells(a, b) // 逻辑上立即换回
      this.animations.push({
        type: 'swapFail',
        startTime: now,
        duration: 150,
        from: a,
        to: b
      })
      return false
    }

    this.resetIdle(now)
    this.lastSwap = [b, a]
    this.movesLeft--
    this.combo = 0
    this.lastGain = 0
    this.resolving = true

    // 成功交换动画
    this.animations.push({
      type: 'swap',
      startTime: now,
      duration: 150,
      from: a,
      to: b
    })

    return true
  }

  checkLevelStatus() {
    if (this.resolving || this.gamePhase !== 'playing') return
    if (Number.isFinite(this.timeLeft) && this.timeLeft <= 0) {
      audioSystem.gameOver()
      this.gamePhase = 'gameOver'
      return
    }

    if (this.getGoals().every(goal => goal.current >= goal.target)) {
      this.levelTimeUsed = this.getLevelTimeUsed()
      this.recordVictory()
      audioSystem.victory()
      this.gamePhase = (this.prepareLevels ? this.completed.size === this.levels.length : this.levelIndex >= this.levels.length - 1) ? 'gameComplete' : 'levelClear'
      return
    }
    if (this.movesLeft <= 0) {
      audioSystem.gameOver()
      this.gamePhase = 'gameOver'
    }
  }

  useBombAt(cell, now) {
    const cells = []
    for (let r = cell.row - 1; r <= cell.row + 1; r++) {
      for (let c = cell.col - 1; c <= cell.col + 1; c++) {
        if (this.inBounds(c, r)) cells.push({ col: c, row: r })
      }
    }

    if (this.resolving || this.gamePhase !== 'playing') return
    this.resolving = true
    this.combo = 1
    const plan = planMatch(this.board, this.specials, [{ cells, direction: 'row' }])
    this.addStripeEffects(plan, now)
    this.clearIce(plan.hits, now)
    this.removeMatches(plan.hits)
    this.applyGravity(now)
  }

  useSwapAt(a, b, now) {
    if (this.resolving || this.animations.length || this.gamePhase !== 'playing' ||
        !this.inBounds(a.col, a.row) || !this.inBounds(b.col, b.row) ||
        (a.col === b.col && a.row === b.row)) return false
    this.combo = 0
    this.lastSwap = [b, a]
    this.swapCells(a, b)
    this.resolving = true
    this.animations.push({ type: 'swap', startTime: now, duration: 150, from: a, to: b })
    return true
  }

  shuffleBoard() {
    this.resetIdle()
    const flat = []
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!this.inBounds(c, r)) continue
        flat.push({ type: this.board[r][c], special: this.specials[r][c] })
      }
    }

    for (let i = flat.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1))
      const t = flat[i]
      flat[i] = flat[j]
      flat[j] = t
    }

    let idx = 0
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!this.inBounds(c, r)) continue
        const piece = flat[idx++]
        this.board[r][c] = piece.type
        this.specials[r][c] = piece.special
      }
    }
    if (this.findMatches().length || !this.hasValidMove()) {
      const savedSpecials = flat.filter(piece => piece.special).map(piece => piece.special)
      this.specials = Array.from({ length: this.rows }, () => Array(this.cols).fill(null))
      this.initBoard()
      for (let row = 0; row < this.rows; row++) for (let col = 0; col < this.cols; col++) {
        if (this.inBounds(col, row) && savedSpecials.length) this.specials[row][col] = savedSpecials.shift()
      }
    }
  }

  refillTool(tool) {
    if (this.gamePhase !== 'playing' || this.resolving || this.animations.length ||
        this.toolRefillsLeft <= 0 || this.tools[tool] !== 0) return false
    this.tools[tool] = 1
    this.toolRefillsLeft--
    return true
  }

  // 获取本关用时（秒）
  getLevelTimeUsed() {
    // 如果已锁定用时，返回锁定值；否则实时计算
    if (this.levelTimeUsed > 0) return this.levelTimeUsed
    if (this.levelStartTime === 0) return 0
    return Math.floor((Date.now() - this.levelStartTime) / 1000)
  }
}
