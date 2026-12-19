import { drawMode } from './home-art.js'
import { hellButtons, drawHellTile, drawMotion } from './hell-view.js'
import { CHAPTER_SIZE } from './levels.js'
import { createLayout, card, label } from './presentation.js'

export class UIManager {
  constructor(canvas, ctx, state, width, height, options = {}) {
    this.ctx = ctx
    this.state = state
    this.width = width
    this.height = height
    this.layout = createLayout(width, height, options.safeTop, options.safeBottom, options)
    this.buttons = []
  }

  layoutButtons() {
    const { width: w, state: s, layout: l } = this
    this.buttons = []
    if (l.native && (s.gamePhase === 'paused' || s.hell?.confirmExit)) {
      const panel = l.exitPanel
      const button = { x: panel.x + 20, w: panel.w - 40, h: 50 }
      this.buttons.push(
        { ...button, id: 'resume', y: panel.y + 22, text: '继续游戏', primary: true },
        { ...button, id: s.daily || s.challenge ? 'exitChallenge' : 'abandon', y: panel.y + 84, text: '返回首页', accent: true }
      )
      return
    }
    if (s.gamePhase === 'playing' || s.hell) {
      this.buttons.push({ id: 'sound', x: l.native ? 12 : w - 126, y: l.top + (l.native ? 0 : 30), w: 64, h: 36,
        text: globalThis.audio?.enabledMusic ? '音乐 开' : '音乐 关', quiet: true })
      this.buttons.push({ id: s.hell ? 'hellExit' : 'pause', x: w - (l.native ? 84 : 48), y: l.top + (l.native ? 0 : 30), w: l.native ? 72 : 36, h: 36, text: l.native ? '返回首页' : 'Ⅱ', quiet: true })
      if (s.hell) {
        this.buttons.push(...hellButtons(s.hell, l, this.rewardedAdAvailable))
        return
      }
      const names = { shuffle: '重排', bomb: '爆破', swap: '换位' }
      const icons = { shuffle: '↻', bomb: '✦', swap: '⇄' }
      Object.keys(names).forEach((key, i) => {
        const exhausted = s.tools[key] === 0
        const canRefill = this.rewardedAdAvailable && s.toolRefillsLeft > 0
        const message = this.rewardedAdMessage
        const refillText = message?.board === s.board && message?.tool === key ? message.text
          : `看广告补 1（余 ${s.toolRefillsLeft} 次）`
        this.buttons.push({ id: `tool_${key}`, x: 20 + i * (w - 32) / 3,
          y: l.toolsY, w: (w - 56) / 3, h: 56, text: `${icons[key]} ${names[key]}`,
          sub: exhausted ? (canRefill ? refillText : '已用完') : `剩余 ${s.tools[key]}`, selected: s.activeTool === key,
          disabled: s.resolving || s.animations.length > 0 || (exhausted && (!canRefill || this.rewardedAdPending)) })
      })
      if (l.native) this.buttons.push({ id: 'invite', x: 20, y: l.toolsY + 62,
        w: w - 40, h: 48, text: s.daily ? '邀请好友每日挑战' : '邀请好友挑战本关', sub: s.daily ? undefined : '好友点开即可玩这一关', primary: true })
      return
    }
    if (s.gamePhase === 'levels') {
      const menu = l.levelMenu
      if (l.native) {
        const home = l.home
        const width = Math.min(w - 48, 430)
        const mode = { x: (w - width)/2, w: width, h: home.modeHeight, mode: true }
        const next = s.levelMenuReturnPhase === 'levelClear' ? s.nextLevelIndex() : s.levelIndex
        if (!s.selecting) {
          this.buttons.push(
            { ...mode, id: 'selectCampaign', y: home.modeY, text: '闯关模式', sub: `第 ${next + 1} 关` },
            { ...mode, id: 'openDaily', y: home.modeY + mode.h, text: '每日挑战',
              sub: s.homeStreak ? `连胜 ${s.homeStreak} 天` : s.dailyEntryDetail || '今日新棋盘' },
            { ...mode, id: 'openHell', y: home.modeY + mode.h * 2, text: '地狱模式',
              sub: s.hellBest ? `个人最佳 ${s.hellBest} 个` : '水果叠消' },
            { id: 'sound', x: w/2 - 50, y: home.closeY, w: 100, h: 36, quiet: true,
              text: globalThis.audio?.enabledMusic ? '音乐 开' : '音乐 关' }
          )
          return
        }
        this.buttons.push({ id: 'continueCampaign', x: 16, y: l.top + 42, w: w - 32, h: 42,
          text: `继续第 ${next + 1} 关`, primary: true })
        s.levels.forEach((_, index) => {
          const unlocked = index <= s.unlockedLevel
          const completed = s.completed.has(index)
          this.buttons.push({ id: `chooseLevel_${index}`,
            x: 16 + (index % CHAPTER_SIZE) * home.levelStepX,
            y: home.levelY + Math.floor(index / CHAPTER_SIZE) * home.levelStepY,
            w: home.levelStepX - 4, h: home.levelStepY - 4,
            text: String(index + 1), completed,
            disabled: !unlocked, selected: unlocked && index === s.levelIndex, fontSize: 13 })
        })
        this.buttons.push({ id: 'backHome', x: w/2 - 64, y: home.closeY, w: 128, h: 40, text: '返回首页', quiet: true })
        return
      }
      s.levels.forEach((level, index) => {
        if (Math.floor(index / CHAPTER_SIZE) !== s.levelPage) return
        const slot = index % CHAPTER_SIZE
        const unlocked = index <= s.unlockedLevel
        const best = s.bestScores[index]
        this.buttons.push({ id: `chooseLevel_${index}`,
          x: menu.x + slot % menu.columns * menu.stepX,
          y: menu.y + Math.floor(slot / menu.columns) * menu.stepY,
          w: menu.stepX - 8, h: menu.stepY - 8,
          text: String(index + 1),
          sub: l.native ? (unlocked ? (s.completed.has(index) ? '✓' : undefined) : '锁定') : unlocked ? best === undefined ? (s.completed.has(index) ? '已通关' : '未通关') : `最高 ${best}` : '未解锁',
          disabled: !unlocked, selected: unlocked && index === s.levelIndex })
      })
      this.buttons.push(
        { id: 'previousLevelPage', x: 16, y: menu.closeY, w: 80, h: 40, text: '上一页', quiet: true, disabled: s.levelPage === 0 },
        { id: l.native && !s.levelMenuReturnPhase ? 'sound' : 'closeLevels', x: w / 2 - 40, y: menu.closeY, w: 80, h: 40, text: l.native && !s.levelMenuReturnPhase ? (globalThis.audio?.enabledMusic ? '音乐 开' : '音乐 关') : '返回', quiet: true },
        { id: 'nextLevelPage', x: w - 96, y: menu.closeY, w: 80, h: 40, text: '下一页', quiet: true, disabled: (s.levelPage + 1) * CHAPTER_SIZE >= s.levels.length }
      )
      return
    }
    const p = l.panel
    const phase = s.gamePhase
    if (l.native && s.daily) {
      const id = phase === 'ready' ? 'startGame' : 'retryChallenge'
      const text = phase === 'ready' ? '开始挑战' : '再挑战一次'
      this.buttons.push(
        { id, x: p.x + 22, y: p.y + 143, w: p.w - 44, h: 48, text, primary: true },
        { id: 'exitChallenge', x: p.x + 22, y: p.y + 201, w: p.w - 44, h: 34, text: '返回首页', quiet: true }
      )
      return
    }
    if (s.challenge) {
      this.buttons.push(
        { id: phase === 'paused' ? 'resume' : 'retryChallenge', x: p.x + 22, y: p.y + 143, w: p.w - 44, h: 48,
          text: phase === 'paused' ? '继续挑战' : '再挑战一次', primary: true },
        { id: 'invite', x: p.x + 22, y: p.y + 201, w: p.w - 44, h: 38, text: '邀请好友挑战本关', sub: '好友点开即可玩这一关', accent: true },
        { id: 'exitChallenge', x: p.x + 22, y: p.y + 244, w: p.w - 44, h: 34, text: '返回首页', quiet: true }
      )
      return
    }
    if (l.native && phase === 'gameOver' && s.movesLeft === 0 && this.rewardedAdAvailable && !s.adContinueUsed) {
      this.buttons.push(
        { id: 'continueWithAd', x: p.x + 22, y: p.y + 143, w: p.w - 44, h: 52,
          text: this.rewardedAdPending ? '广告加载中…' : '看广告继续 · +5 步',
          sub: this.rewardedAdMessage?.board === s.board ? this.rewardedAdMessage.text : '完整观看后，继续当前棋盘',
          primary: true, disabled: this.rewardedAdPending },
        { id: 'restart', x: p.x + 22, y: p.y + 201, w: p.w - 44, h: 36, text: '重新挑战', quiet: true },
        { id: 'openLevels', x: p.x + 22, y: p.y + 244, w: (p.w - 52) / 2, h: 34, text: '关卡首页', quiet: true },
        { id: 'openDaily', x: p.x + 30 + (p.w - 52) / 2, y: p.y + 244, w: (p.w - 52) / 2, h: 34, text: s.dailyEntryLabel || '每日挑战', accent: true }
      )
      return
    }
    const id = phase === 'ready' ? 'startGame' : phase === 'paused' ? 'resume' : phase === 'levelClear' ? 'nextLevel' : 'restart'
    const text = phase === 'ready' ? (s.needsTutorial() ? '知道了，开始' : s.levelIndex > 0 ? `继续第 ${s.levelIndex + 1} 关` : '开始第 1 关') : phase === 'paused' ? '继续消除' : phase === 'levelClear' ? '下一关 →' : phase === 'gameComplete' ? '再玩一轮' : '重新挑战'
    this.buttons.push({ id, x: p.x + 22, y: p.y + 143, w: p.w - 44, h: 48, text, primary: true })
    const canRestartCampaign = l.native && s.levelIndex > 0 && phase === 'ready'
    const secondaryWidth = canRestartCampaign ? (p.w - 52) / 2 : p.w - 44
    if (canRestartCampaign) {
      this.buttons.push({ id: 'restartCampaign', x: p.x + 22 + secondaryWidth + 8,
        y: p.y + 201, w: secondaryWidth, h: 32, text: '从第 1 关开始', quiet: true })
    }
    this.buttons.push({ id: 'sound', x: p.x + 22, y: p.y + 201, w: secondaryWidth, h: 32,
      text: globalThis.audio?.enabledMusic ? '背景音乐 · 开' : '背景音乐 · 关', quiet: true })
    if (l.native && (phase === 'levelClear' || phase === 'gameComplete')) {
      this.buttons.push({ id: 'invite', x: p.x + 22, y: p.y + 201, w: p.w - 44, h: 38, text: '邀请好友挑战本关', sub: '好友点开即可玩这一关', accent: true })
      this.buttons = this.buttons.filter(button => button.id !== 'sound')
    }
    if (l.native) this.buttons.push(
      { id: 'openLevels', x: p.x + 22, y: p.y + 244,
        w: (p.w - 52) / 2, h: 34, text: '关卡首页', fontSize: 14, quiet: true },
      { id: 'openDaily', x: p.x + 30 + (p.w - 52) / 2, y: p.y + 244, w: (p.w - 52) / 2, h: 34, text: s.dailyEntryLabel || '每日挑战', accent: true }
    )
  }

  drawButtons() {
    this.layoutButtons()
    for (const b of this.buttons) {
      if (b.tile || b.slot) { drawHellTile(this.ctx, b); continue }
      if (b.mode) { drawMode(this.ctx, b); continue }
      const fill = b.primary || b.selected ? '#315E48' : b.completed ? '#DDEBCE' : b.disabled ? '#E8EBE4' : b.accent ? '#DDEBCE' : b.quiet ? (this.layout.native ? '#EFEBDD' : '#EAF0E3') : '#FFFFFF'
      card(this.ctx, b.x, b.y, b.w, b.h, b.id.startsWith('chooseLevel_') ? 8 : b.quiet ? 10 : 13, fill)
      const color = b.disabled ? '#A4B09F' : b.primary || b.selected ? '#FFFFFF' : '#31513E'
      label(this.ctx, b.text, b.x + b.w / 2, b.y + (b.sub ? b.h * .34 : b.h / 2), b.fontSize || (b.quiet ? 12 : 16), color, 'center', '700')
      if (b.sub) label(this.ctx, b.sub, b.x + b.w / 2, b.y + b.h * .73, 10, color, 'center')
    }
    if (this.state.hell?.motions.length && !this.state.hell.confirmExit) drawMotion(this.ctx, this.state.hell.motions, this.buttons)
  }

  hitTestButton(x, y) {
    this.layoutButtons()
    return this.buttons.find(b => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
  }
}
