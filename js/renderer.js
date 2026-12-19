import { drawHome } from './home-art.js'
import { drawHellHeader } from './hell-view.js'
import { CHAPTER_SIZE, FRUIT_NAMES, WECHAT_CHAPTERS } from './levels.js'
import { drawFruit } from './fruit-art.js'
import { GAME_CONFIG } from './config.js'
import { createLayout, card, label } from './presentation.js'

export class Renderer {
  constructor(canvas, ctx, gameState, width, height, options = {}) {
    this.canvas = canvas
    this.ctx = ctx
    this.state = gameState
    this.width = width
    this.height = height
    this.layout = createLayout(width, height, options.safeTop, options.safeBottom, options)
    this.cellSize = this.layout.cellSize
    this.images = []
    this.readyImages = new Set()
    if (options.createImage && !options.native) {
      GAME_CONFIG.lemonImagePaths.forEach((path, index) => {
        const image = options.createImage()
        image.onload = () => this.readyImages.add(index)
        image.src = path
        this.images[index] = image
      })
    }
  }

  render(now) {
    const { ctx, state: s, layout: l } = this
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.fillStyle = l.native ? '#FAF6E9' : '#F2F5ED'
    ctx.fillRect(0, 0, this.width, this.height)
    if (s.gamePhase === 'levels') { this.drawLevelMenu(now); return }
    if (l.native) {
      label(ctx, s.daily ? '每日挑战 · ' + s.daily.date : s.challenge ? '好友邀请 · 独立挑战' : '柠檬大消除', this.width / 2, l.top + 16, 15, '#71816F', 'center', '500')
      label(ctx, s.daily ? s.level.title : `第 ${s.levelIndex + 1} 关`, this.width / 2, l.top + 49, 29, '#233F35', 'center', '700')
    } else {
      label(ctx, '柠檬大消除', 20, l.top + 24, 20, '#233F35', 'left', '700')
      label(ctx, `第 ${s.levelIndex + 1} 关`, this.width / 2, l.top + 55, 25, '#233F35', 'center', '700')
    }
    const statusY = l.top + (l.native ? 70 : 78)
    const statusHeight = l.native ? 44 : 68
    card(ctx, 16, statusY, this.width - 32, statusHeight, 16, '#FFFFFF')
    const goals = s.getGoals()
    label(ctx, goals.map(goal => goal.label === '得分' ? '目标得分' : goal.label === '冰层' ? '清除冰层' : `收集${goal.label}`).join(' · '),
      30, statusY + (l.native ? 11 : 14), 11, '#758579')
    const values = goals.map(goal => `${Math.min(goal.current, goal.target)} / ${goal.target}`).join(' · ')
    label(ctx, values, 30, statusY + (l.native ? 30 : 43), goals.length > 1 ? 17 : 20, '#233F35', 'left', '700')
    label(ctx, '剩余步数', this.width - 30, statusY + (l.native ? 11 : 14), 11, '#758579', 'right')
    label(ctx, s.movesLeft, this.width - 30, statusY + (l.native ? 30 : 43), 25, s.movesLeft <= 5 ? '#BC603D' : '#233F35', 'right', '700')
    if (!s.level.mask) card(ctx, l.gridX - 8, l.gridY - 8, l.gridSize + 16, l.gridSize + 16, 18, l.native ? '#DCD8C6' : '#DCE6D7')
    this.drawBoard(now)
    if (l.native) this.drawFeedback(goals)
    else {
      const feedbackY = Math.min(l.gridY + l.gridSize + 32, l.toolsY - 20)
      const message = s.activeTool === 'bomb' ? '点选一个格子，清除周围 3 × 3'
        : s.activeTool === 'swap' ? '点选两个不同格子，自由交换'
        : s.resolving && s.combo > 1 ? `${s.combo} 连锁消除 · +${s.lastGain}`
        : s.resolving ? '消除中…' : '滑动相邻水果 · 三个相同即可消除'
      label(ctx, message, this.width / 2, feedbackY, 13, '#647B68', 'center')
    }
    if (s.gamePhase !== 'playing') this.drawOverlay()
  }

  drawFeedback(goals) {
    const { ctx, state: s, layout: l } = this
    const remaining = goals.filter(goal => goal.current < goal.target)
    const progress = goals.reduce((sum, goal) => sum + Math.min(1, goal.current / goal.target), 0) / goals.length
    const x = 16, y = l.feedbackY, w = this.width - 32, h = l.feedbackHeight
    const iceEffect = [...s.effects].reverse().find(effect => effect.type === 'ice')
    const message = s.activeTool === 'bomb' ? '点一个格子，爆破周围 3 × 3'
      : s.activeTool === 'swap' ? '点选两个不同格子，自由交换'
      : iceEffect ? `清除 ${iceEffect.cells.length} 层冰${s.combo > 1 ? ' · ' + s.combo + ' 连锁' : ''}`
      : s.resolving && s.combo > 1 ? `${s.combo} 连锁 · 本轮 +${s.lastGain} 分`
      : s.resolving ? '消除结算中…'
      : s.hint ? '试试轻亮的两个水果，不额外消耗道具'
      : !remaining.length ? '目标已达成'
      : remaining.map(goal => `${goal.label}还差 ${goal.target - goal.current}`).join(' · ')
    if (h >= 40) {
      card(ctx, x, y, w, h, 14, '#E8EEDF')
      label(ctx, message, this.width / 2, y + 17, 13, '#45664C', 'center', '600')
      card(ctx, x + 16, y + h - 14, w - 32, 5, 3, '#D2DEC9')
      if (progress > 0) card(ctx, x + 16, y + h - 14, (w - 32) * progress, 5, 3, '#66956B')
    } else {
      // Compact feedback on short screens preserves the size of the board.
      label(ctx, message, this.width / 2, y + h / 2, 12, '#45664C', 'center')
    }
  }

  drawBoard(now) {
    const { ctx, state: s, layout: l } = this
    const size = l.cellSize
    ctx.save()
    ctx.beginPath()
    ctx.rect(l.gridX, l.gridY, l.gridSize, l.gridSize)
    ctx.clip()
    const inset = l.native ? 1 : 2
    for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
      if (!s.inBounds(c, r)) continue
      card(ctx, l.gridX + c * size + inset, l.gridY + r * size + inset, size - inset * 2, size - inset * 2, 10,
        s.ice[r][c] ? '#D7EAF0' : this.layout.native ? ((r + c) % 2 ? '#F5F0E1' : '#FFFCF3') : (r + c) % 2 ? '#EEF3E7' : '#F8FAF3')
      if (s.ice[r][c]) {
        ctx.strokeStyle = '#7CB8CD'
        ctx.lineWidth = 2
        ctx.strokeRect(l.gridX + c * size + 3, l.gridY + r * size + 3, size - 6, size - 6)
        if (s.ice[r][c] > 1) ctx.strokeRect(l.gridX + c * size + 6, l.gridY + r * size + 6, size - 12, size - 12)
        if (s.iceCracked[r][c]) {
          const left = l.gridX + c * size, top = l.gridY + r * size
          ctx.beginPath()
          ctx.moveTo(left + 4, top + size * .3)
          ctx.lineTo(left + size * .35, top + size * .43)
          ctx.lineTo(left + size * .25, top + size * .7)
          ctx.lineTo(left + size * .58, top + size - 3)
          ctx.stroke()
        }
      }
    }
    for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
      const type = s.board[r][c]
      if (type == null) continue
      let x = l.gridX + (c + .5) * size
      let y = l.gridY + (r + .5) * size
      let scale = 1, alpha = 1
      for (const anim of s.animations) {
        const t = Math.max(0, Math.min(1, (now - anim.startTime) / anim.duration))
        const eased = 1 - (1 - t) ** 2
        if (anim.type === 'eliminate' && anim.cells.some(p => p.col === c && p.row === r)) {
          scale = 1 + Math.sin(t * Math.PI) * .14 - t * .8
          alpha = 1 - t
        }
        if (anim.type === 'fall') {
          const cell = anim.cells.find(p => p.col === c && p.row === r)
          if (cell) y += (cell.fromRow - r) * size * (1 - eased)
        }
        if (anim.type === 'swap' || anim.type === 'swapFail') {
          const offset = anim.type === 'swap' ? eased - 1 : Math.sin(t * Math.PI)
          if (anim.from.col === c && anim.from.row === r) {
            x += (anim.to.col - c) * size * offset
            y += (anim.to.row - r) * size * offset
          } else if (anim.to.col === c && anim.to.row === r) {
            x += (anim.from.col - c) * size * offset
            y += (anim.from.row - r) * size * offset
          }
        }
        if (anim.type === 'shake' && anim.cell.col === c && anim.cell.row === r) x += Math.sin(t * Math.PI * 4) * 4
      }
      if (s.draggingCell?.col === c && s.draggingCell?.row === r) {
        x += Math.max(-size * .3, Math.min(size * .3, s.dragOffsetX))
        y += Math.max(-size * .3, Math.min(size * .3, s.dragOffsetY))
      }
      ctx.save()
      ctx.globalAlpha = alpha
      if (l.native) {
        drawFruit(ctx, type, x, y, size * .95 * scale)
      } else if (this.readyImages.has(type)) {
        const imageSize = size * (l.native ? .96 : .86) * scale
        ctx.drawImage(this.images[type], x - imageSize / 2, y - imageSize / 2, imageSize, imageSize)
      } else {
        // Distinct silhouettes remain readable when native image loading fails.
        label(ctx, ['🍋', '🍊', '🍈', '🍓', '🍇'][type] || '🍋', x, y, size * (l.native ? .78 : .65) * scale, '#233F35', 'center')
      }
      const special = s.specials[r][c]
      if (special) {
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(scale, scale)
        ctx.lineWidth = size * .055
        ctx.strokeStyle = 'rgba(255,255,255,.8)'
        for (const offset of [-.13, 0, .13]) {
          if (special === 'row' || special === 'cross') {
            ctx.beginPath(); ctx.moveTo(-size * .22, size * offset); ctx.lineTo(size * .22, size * offset); ctx.stroke()
          }
          if (special === 'col' || special === 'cross') {
            ctx.beginPath(); ctx.moveTo(size * offset, -size * .22); ctx.lineTo(size * offset, size * .22); ctx.stroke()
          }
        }
        ctx.restore()
        const badge = size * .42 * scale
        card(ctx, x - badge / 2, y + size * .15 * scale, badge, size * .25 * scale, 5, '#315E48')
        label(ctx, special === 'row' ? '↔' : special === 'col' ? '↕' : '✚', x, y + size * .28 * scale,
          size * .24 * scale, '#FFFFFF', 'center', '700')
      }
      ctx.restore()
    }
    if (s.selectedCell) {
      ctx.strokeStyle = '#3E7B5D'
      ctx.lineWidth = 3
      ctx.strokeRect(l.gridX + s.selectedCell.col * size + 2, l.gridY + s.selectedCell.row * size + 2, size - 4, size - 4)
    }
    if (l.native) this.drawBoardEffects(now)
    if (s.hint && s.gamePhase === 'playing' && !s.resolving && !s.activeTool) {
      ctx.strokeStyle = `rgba(74,132,83,${.5 + Math.sin(now / 300) * .25})`
      ctx.lineWidth = 3
      for (const cell of s.hint) ctx.strokeRect(l.gridX + cell.col * size + 3, l.gridY + cell.row * size + 3, size - 6, size - 6)
    }
    ctx.restore()
  }

  drawBoardEffects(now) {
    const { ctx, state: s, layout: l } = this
    const size = l.cellSize
    for (const effect of s.effects) {
      const elapsed = now - effect.startTime
      if (elapsed < 0 || elapsed > effect.duration) continue
      if (effect.type === 'stripe') {
        const t = elapsed / effect.duration
        ctx.save()
        ctx.globalAlpha = Math.sin(Math.PI * t)
        for (const direction of effect.direction === 'cross' ? ['row', 'col'] : [effect.direction]) {
          const horizontal = direction === 'row'
          const center = horizontal ? l.gridY + (effect.row + .5) * size : l.gridX + (effect.col + .5) * size
          ctx.fillStyle = '#FFF1AB'
          if (horizontal) ctx.fillRect(l.gridX, center - size * .14, l.gridSize * t, size * .28)
          else ctx.fillRect(center - size * .14, l.gridY, size * .28, l.gridSize * t)
          ctx.fillStyle = '#FFFFFF'
          if (horizontal) ctx.fillRect(l.gridX, center - 2, l.gridSize * t, 4)
          else ctx.fillRect(center - 2, l.gridY, 4, l.gridSize * t)
        }
        ctx.restore()
      }
      if (effect.type === 'ice' && elapsed < 480) {
        const t = elapsed / 480
        ctx.save()
        ctx.globalAlpha = 1 - t
        ctx.fillStyle = '#A1D8E7'
        for (const cell of effect.cells) {
          const x = l.gridX + (cell.col + .5) * size, y = l.gridY + (cell.row + .5) * size
          for (let i = 0; i < (cell.broken ? 5 : 3); i++) {
            const angle = i * Math.PI * .8
            const dx = Math.cos(angle) * size * .45 * t, dy = Math.sin(angle) * size * .4 * t
            ctx.beginPath()
            ctx.moveTo(x + dx - 3, y + dy - 4)
            ctx.lineTo(x + dx + 5, y + dy)
            ctx.lineTo(x + dx, y + dy + 4)
            ctx.closePath(); ctx.fill()
          }
        }
        ctx.restore()
      }
    }
  }

  drawLevelMenu(now = Date.now()) {
    const { ctx, state: s, layout: l } = this
    if (l.native) {
      if (s.hell?.confirmExit) { this.drawOverlay(); return }
      if (s.hell) { drawHellHeader(ctx, s.hell, l); return }
      if (!s.selecting) { drawHome(ctx, l, now); return }
      label(ctx, '闯关模式', this.width / 2, l.top + 19, 25, '#233F35', 'center', '700')
      label(ctx, '选择关卡', 20, l.home.levelY - 17, 15, '#233F35', 'left', '700')
      label(ctx, `${s.completed.size}/${s.levels.length}`, this.width - 20, l.home.levelY - 17, 13, '#71816F', 'right')
      return
    }
    label(ctx, WECHAT_CHAPTERS[s.levelPage]?.title || '关卡选择', this.width / 2, l.top + 22, 26, '#233F35', 'center', '700')
    const start = s.levelPage * CHAPTER_SIZE
    const cleared = s.levels.slice(start, start + CHAPTER_SIZE)
      .filter((_, index) => s.completed.has(start + index)).length
    label(ctx, `第 ${s.levelPage + 1} 章 · 第 ${start + 1}–${start + CHAPTER_SIZE} 关 · ${cleared}/${CHAPTER_SIZE} 已通关`,
      this.width / 2, l.top + 49, 12, '#71816F', 'center')
    label(ctx, WECHAT_CHAPTERS[s.levelPage].tip, this.width / 2, l.top + 78, 12, '#45664C', 'center')
    label(ctx, '滑动凑三连，连锁不扣步；双目标须全部完成。', this.width / 2, l.top + 102, 12, '#45664C', 'center')
    const status = start > s.unlockedLevel ? '通关上一章全部十关后开放' : start + CHAPTER_SIZE === s.levels.length ? '通关本章十关，完成全部挑战' : '通关本章全部十关，即可开放下一章'
    label(ctx, status, this.width / 2, l.levelMenu.closeY - 20, 12, '#71816F', 'center')
  }

  drawOverlay() {
    const { ctx, state: s, layout: l } = this
    ctx.fillStyle = 'rgba(27,48,38,.38)'
    ctx.fillRect(0, 0, this.width, this.height)
    if (l.native && (s.gamePhase === 'paused' || s.hell?.confirmExit)) {
      const panel = l.exitPanel
      card(ctx, panel.x, panel.y, panel.w, panel.h, 24, '#FCFDF8')
      return
    }
    const p = l.panel
    card(ctx, p.x, p.y, p.w, p.h, 24, '#FCFDF8')
    const titles = { ready: '留一点时间，给消除', paused: '休息一下', levelClear: '这一关，完成了', gameComplete: s.challenge ? '挑战完成' : '果园，全数点亮', gameOver: '再试一种走法' }
    label(ctx, s.daily ? `${s.daily.date} · ${s.level.difficulty}` : s.gamePhase === 'ready' ? `第 ${s.levelIndex + 1} / ${s.levels.length} 关${s.level.chapter ? ' · ' + s.level.chapter : ''}` : 'LEMON MOMENT', this.width / 2, p.y + 30, 11, '#81917F', 'center', '700')
    label(ctx, s.daily && s.gamePhase === 'gameComplete' ? '每日挑战完成' : s.gamePhase === 'ready' && s.level.title ? s.level.title : titles[s.gamePhase], this.width / 2, p.y + 67, Math.min(23, p.w / 11), '#233F35', 'center', '700')
    const goals = s.getGoals()
    const summary = goals.map(goal => `${goal.label} ${Math.min(goal.current, goal.target)}/${goal.target}`).join(' · ')
    label(ctx, summary, this.width / 2, p.y + 94, 13, '#45664C', 'center')
    const detail = s.daily ? `${['gameComplete', 'gameOver'].includes(s.gamePhase) ? '本次 ' + s.score + ' 分 · ' : ''}最高 ${s.dailyBest} 分 · 连续通关 ${s.dailyStreak} 天${s.dailyCleared ? ' · 已通关' : ''}`
      : s.gamePhase === 'ready' ? s.level.tip || '交换 · 消除 · 自动连锁，不限时间'
      : s.gamePhase === 'paused' ? '准备好后，继续刚才的棋盘'
      : s.gamePhase === 'gameOver' ? '尝试优先处理难点，再补齐剩余目标。'
      : s.gamePhase === 'levelClear' && !s.challenge ? this.nextLevelPreview()
      : `本关 ${s.score} 分 · 剩余 ${s.movesLeft} 步`
    ctx.font = '12px sans-serif'
    const lines = []
    let line = ''
    for (const char of detail) {
      if (line && ctx.measureText(line + char).width > p.w - 38) { lines.push(line); line = '' }
      line += char
    }
    if (line) lines.push(line)
    lines.slice(0, 2).forEach((text, index) => label(ctx, text, this.width / 2, p.y + 116 + index * 16, 12, '#71816F', 'center'))
  }

  nextLevelPreview() {
    const next = this.state.levels[this.state.nextLevelIndex()]
    if (!next) return ''
    const goals = []
    if (next.target.score) goals.push(`${next.target.score}分`)
    if (next.target.collect) goals.push(`${next.target.collect.count}个${FRUIT_NAMES[next.target.collect.type]}`)
    if (next.target.ice) goals.push('清除冰层')
    return `下关：${goals.join(' + ')} · ${next.moves}步`
  }

  pointToCell(x, y) {
    const l = this.layout
    const col = Math.floor((x - l.gridX) / l.cellSize)
    const row = Math.floor((y - l.gridY) / l.cellSize)
    return this.state.inBounds(col, row) ? { col, row } : null
  }
}
