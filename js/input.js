import { CHAPTER_SIZE } from './levels.js'
// src/input.js

export class InputManager {
  constructor(canvas, renderer, uiManager, gameState, onStateChanged, onUseTool) {
    this.canvas = canvas
    this.renderer = renderer
    this.ui = uiManager
    this.state = gameState
    this.onStateChanged = onStateChanged
    this.onUseTool = onUseTool

    this.currentTool = null // 'swap' | 'bomb' | 'shuffle'

    // 拖动相关
    this.dragging = false
    this.startCell = null
    this.startX = 0
    this.startY = 0

    this.bindEvents()
  }

  bindEvents() {
    wx.onTouchStart(this.handleTouchStart.bind(this))
    wx.onTouchMove(this.handleTouchMove.bind(this))
    wx.onTouchEnd(this.handleTouchEnd.bind(this))
    wx.onTouchCancel(this.handleTouchEnd.bind(this))
  }

  handleTouchStart(e) {
    const touch = e.touches[0]
    if (!touch) return
    const x = touch.clientX
    const y = touch.clientY
    if (this.onOverlayTouch?.(x, y)) return
    this.state.resetIdle()

    // 按钮点击
    const btn = this.ui.hitTestButton(x, y)
    if (btn) {
      audioSystem.click()
      this.handleButton(btn.id)
      return
    }

    if (this.state.resolving || this.state.animations.length) return

    // 未开始游戏不能操作棋盘
    if (this.state.gamePhase !== 'playing') return

    const cell = this.renderer.pointToCell(x, y)
    if (!cell) return

    // 道具：爆破
    if (this.currentTool === 'bomb') {
      if (this.state.tools.bomb > 0) {
        this.state.tools.bomb--
        this.onUseTool('bomb', cell)
      }
      this.currentTool = null
      this.state.activeTool = null
      this.onStateChanged()
      return
    }

    // 道具：换位（点击两次）
    if (this.currentTool === 'swap') {
      if (!this.state.selectedCell) {
        this.state.selectedCell = cell
        this.onStateChanged()
        return
      } else {
        if (this.state.selectedCell.col === cell.col && this.state.selectedCell.row === cell.row) return
        if (this.state.tools.swap > 0) {
          this.state.tools.swap--
          this.onUseTool('swap', { a: this.state.selectedCell, b: cell })
        }
        this.state.selectedCell = null
        this.currentTool = null
        this.state.activeTool = null
        this.onStateChanged()
        return
      }
    }

    // 普通三消：开始拖动
    this.dragging = true
    this.startCell = cell
    this.startX = x
    this.startY = y

    this.state.draggingCell = cell
    this.state.dragOffsetX = 0
    this.state.dragOffsetY = 0
    this.state.dragDirection = null

    audioSystem.click()
  }

  handleTouchMove(e) {
    if (!this.dragging || !this.startCell) return

    const touch = e.touches[0]
    if (!touch) return
    const x = touch.clientX
    const y = touch.clientY

    const dx = x - this.startX
    const dy = y - this.startY

    this.state.dragOffsetX = dx
    this.state.dragOffsetY = dy

    const threshold = 20
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return

    let dir = null
    if (Math.abs(dx) > Math.abs(dy)) {
      dir = dx > 0 ? 'right' : 'left'
    } else {
      dir = dy > 0 ? 'down' : 'up'
    }
    this.state.dragDirection = dir

    const target = this.state.getNeighbor(this.startCell, dir)
    if (!target) return

    const now = Date.now()
    const success = this.state.trySwapAndResolve(this.startCell, target, now)

    this.dragging = false
    this.startCell = null
    this.state.draggingCell = null
    this.state.dragOffsetX = 0
    this.state.dragOffsetY = 0
    this.state.dragDirection = null

    this.onStateChanged(success)
  }

  handleTouchEnd() {
    this.dragging = false
    this.startCell = null
    this.state.draggingCell = null
    this.state.dragOffsetX = 0
    this.state.dragOffsetY = 0
    this.state.dragDirection = null
  }

  handleButton(id) {
    if (id === 'continueWithAd') { this.onContinueWithAd?.(); return }
    if (id === 'openHell' || this.state.hell) { this.onHellAction?.(id); return }
    if (id === 'openDaily') { this.onOpenDaily?.(); return }
    if (id === 'invite') { this.onInvite?.(); return }
    if (id === 'exitChallenge') { this.onExitChallenge?.(); return }
    if (id === 'retryChallenge' && this.state.challenge) {
      this.handleTouchEnd()
      this.currentTool = null
      this.state.loadLevel(this.state.levelIndex)
      this.state.startLevel()
      return
    }
    this.state.resetIdle()
    if (id === 'selectCampaign' || id === 'backHome') {
      this.state.selecting = id === 'selectCampaign'
      return
    }
    if (id === 'continueCampaign' && this.state.gamePhase === 'levels') {
      const previous = this.state.levelMenuReturnPhase
      if (previous === 'paused') {
        this.state.gamePhase = 'paused'
        this.handleButton('resume')
        return
      }
      const index = previous === 'levelClear' ? this.state.nextLevelIndex() : this.state.levelIndex
      this.handleButton(`chooseLevel_${index}`)
      return
    }
    if (id === 'openLevels') {
      this.handleTouchEnd()
      this.state.levelMenuReturnPhase = this.state.gamePhase
      this.state.levelPage = Math.floor(this.state.levelIndex / CHAPTER_SIZE)
      this.state.gamePhase = 'levels'
      return
    }
    if (this.state.gamePhase === 'levels' && (id === 'previousLevelPage' || id === 'nextLevelPage')) {
      const delta = id === 'nextLevelPage' ? 1 : -1
      this.state.levelPage = Math.max(0, Math.min(Math.ceil(this.state.levels.length / CHAPTER_SIZE) - 1, this.state.levelPage + delta))
      return
    }
    if (id === 'closeLevels' && this.state.gamePhase === 'levels') {
      this.state.gamePhase = this.state.levelMenuReturnPhase || 'ready'
      return
    }
    if (id.startsWith('chooseLevel_') && this.state.gamePhase === 'levels') {
      const index = Number(id.slice('chooseLevel_'.length))
      if (!Number.isInteger(index) || index < 0 || index > this.state.unlockedLevel || index >= this.state.levels.length) return
      this.handleTouchEnd()
      this.currentTool = null
      this.state.selecting = false
      this.state.loadLevel(index)
      if (!this.state.needsTutorial()) this.state.startLevel()
      this.onStateChanged()
      return
    }
    if (id === 'sound') { globalThis.audio.toggleMusic(); return }
    if (id === 'abandon' && this.state.gamePhase === 'paused') {
      this.handleTouchEnd()
      this.currentTool = null
      this.state.loadLevel(this.state.levelIndex)
      this.state.levelMenuReturnPhase = null
      this.state.gamePhase = 'levels'
      return
    }
    if (id === 'pause') {
      this.handleTouchEnd()
      this.state.gamePhase = 'paused'
      this.state.pausedAt = Date.now()
      return
    }
    if (id === 'resume') {
      const elapsed = Date.now() - this.state.pausedAt
      this.state.levelStartTime += elapsed
      this.state.animations.forEach(anim => { anim.startTime += elapsed })
      this.state.effects.forEach(effect => { effect.startTime += elapsed })
      this.state.gamePhase = 'playing'
      return
    }
    if (id === 'restartCampaign' && (this.state.gamePhase === 'ready' || this.state.gamePhase === 'paused')) {
      this.handleTouchEnd()
      this.currentTool = null
      this.state.totalScore = 0
      this.state.totalTimeUsed = 0
      this.state.loadLevel(0)
      if (!this.state.needsTutorial()) this.state.startLevel()
      this.onStateChanged()
      return
    }
    if (this.state.resolving || this.state.animations.length) return
    if (id.startsWith('tool_') && this.state.gamePhase !== 'playing') return
    this.handleTouchEnd()
    if ((id === 'tool_bomb' || id === 'tool_swap') && this.state.activeTool === id.slice(5)) {
      this.state.selectedCell = null
      this.state.activeTool = null
      this.currentTool = null
      return
    }
    this.state.selectedCell = null
    this.state.activeTool = null
    this.currentTool = null
    if (id === 'startGame') {
      this.state.startLevel()
      this.onStateChanged()
      return
    }

    if (id === 'nextLevel') {
      const next = this.state.nextLevelIndex()
      this.state.loadLevel(next)
      if (!this.state.needsTutorial()) this.state.startLevel()
      this.onStateChanged()
      return
    }

    if (id === 'restart') {
      // 通关后点重启则重新开始第 1 关
      if (this.state.gamePhase === 'gameComplete') {
        this.state.loadLevel(0)
      } else {
        this.state.loadLevel(this.state.levelIndex)
      }
      if (this.state.prepareLevels && !this.state.needsTutorial()) this.state.startLevel()
      this.onStateChanged()
      return
    }

    if (id.startsWith('tool_') && this.state.tools[id.slice(5)] === 0) {
      this.onRefillWithAd?.(id.slice(5))
      return
    }

    // 刷新
    if (id === 'tool_shuffle') {
      audioSystem.tool()
      if (this.state.tools.shuffle > 0) {
        this.state.tools.shuffle--
        this.onUseTool('shuffle')
      }
      this.onStateChanged()
      return
    }

    // 爆破
    if (id === 'tool_bomb') {
      audioSystem.tool()
      if (this.state.tools.bomb > 0) {
        this.currentTool = 'bomb'
        this.state.activeTool = 'bomb'
      }
      return
    }

    // 换位
    if (id === 'tool_swap') {
      audioSystem.tool()
      if (this.state.tools.swap > 0) {
        this.currentTool = 'swap'
        this.state.activeTool = 'swap'
      }
      return
    }
  }
}
