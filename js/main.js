import { FLIGHT, BURST } from './hell-view.js'
import { HELL_TOTAL, MAX_SLOTS, MAX_UNDOS, createHell, takeTile, undoTile } from './hell.js'
import { card, label } from './presentation.js'
// src/main.js
import { GameState } from './game-state.js'
import { Renderer } from './renderer.js'
import { UIManager } from './ui.js'
import { InputManager } from './input.js'
import { normalizeCampaign } from './campaign-progress.js'
import { CHAPTER_SIZE, WECHAT_LEVELS } from './levels.js'
import { AudioSystem } from './audio-system.js'
import { beijingDate, dailyForDate, parseDailyShare, DailyGameState, DAILY_VERSION } from './daily-challenge.js'
import { DAILY_STORAGE_KEY, normalizeDailyProgress, recordDailyResult, dailyStreak } from './daily-progress.js'

const { windowWidth, windowHeight, pixelRatio, safeArea } = wx.getSystemInfoSync()
let menuBottom = 0
try {
  const menu = wx.getMenuButtonBoundingClientRect?.()
  if (menu && Number.isFinite(menu.bottom)) menuBottom = menu.bottom
} catch (error) {
  console.warn('使用默认顶部菜单预留空间', error)
}
const viewOptions = {
  native: true,
  menuBottom,
  safeTop: safeArea?.top ?? 24,
  safeBottom: safeArea ? windowHeight - safeArea.bottom : 16,
  createImage: () => wx.createImage()
}

// 逻辑尺寸（用来算布局）
const logicalWidth = windowWidth
const logicalHeight = windowHeight

const canvas = wx.createCanvas()
const ctx = canvas.getContext('2d')

// 物理尺寸（真实像素，用来变清晰）
canvas.width = logicalWidth * pixelRatio
canvas.height = logicalHeight * pixelRatio

// 把坐标系缩放回“逻辑尺寸”
ctx.scale(pixelRatio, pixelRatio)

const gameOptions = { levels: WECHAT_LEVELS, lemonTypes: 5, initialTools: 1, comboLimit: 2, prepareLevels: true, hintsEnabled: true, visualFeedback: true }
const campaign = new GameState(gameOptions)
const HELL_BEST_KEY = 'lemon-hell-stage2-best'
try {
  const best = wx.getStorageSync(HELL_BEST_KEY)
  if (Number.isInteger(best) && best > 0 && best <= HELL_TOTAL) campaign.hellBest = best
} catch (error) { console.warn('叠消纪录读取失败', error) }
let gameState = campaign
let savedRevision = gameState.progressRevision
let dailyRecords = {}
try { dailyRecords = normalizeDailyProgress(wx.getStorageSync(DAILY_STORAGE_KEY)) }
catch (error) { console.warn('每日挑战记录读取失败', error) }
const renderer = new Renderer(canvas, ctx, gameState, logicalWidth, logicalHeight, viewOptions)
const uiManager = new UIManager(canvas, ctx, gameState, logicalWidth, logicalHeight, viewOptions)

// The stacked board is static between taps. Avoid repainting the stack every frame.
let hellNeedsPaint = true
function renderFrame() {
  const now = Date.now()

  if (hiddenAt !== null) { requestAnimationFrame(renderFrame); return }

  if (gameState.hell && !hellNeedsPaint) { requestAnimationFrame(renderFrame); return }
  hellNeedsPaint = false
  const hell = gameState.hell
  if (hell?.motions.length && !hell.confirmExit) {
    hell.motions = hell.motions.filter(m => {
      m.elapsed = Math.max(0, now - m.start)
      if (m.match && m.elapsed >= FLIGHT && !m.sounded) {
        m.sounded = true
        if (m.final) audioSystem.victory()
        else audioSystem.pop()
      }
      return m.elapsed < FLIGHT + (m.match ? BURST : 0)
    })
    hellNeedsPaint = hell.motions.length > 0
  }

  if (!updateNoticeVisible && gameState.gamePhase === 'playing') {
    gameState.updateAnimations(now)
    gameState.updateHint(now)
  }
  if (gameState.progressRevision !== savedRevision || (gameState.daily && !gameState.attemptRecorded &&
      ['gameComplete', 'gameOver'].includes(gameState.gamePhase))) onStateChanged()
  // A running challenge keeps its original date even if midnight passes.
  if (gameState === campaign) {
    const today = beijingDate(now)
    if (campaign.homeDate !== today || campaign.homeRecords !== dailyRecords) {
      campaign.homeDate = today
      campaign.homeRecords = dailyRecords
      campaign.homeStreak = dailyStreak(dailyRecords, today)
    }
    campaign.dailyEntryLabel = dailyRecords[today]?.cleared ? '每日挑战 ✓' : '每日挑战'
    campaign.dailyEntryDetail = dailyRecords[today]?.cleared ? '今日已通关' : '今日新棋盘'
  }

  renderer.render(now)
  uiManager.drawButtons()
  if (updateNoticeVisible) drawUpdateNotice()

  requestAnimationFrame(renderFrame)
}

function onStateChanged() {
  if (gameState.daily) {
    if (gameState.attemptRecorded || !['gameComplete', 'gameOver'].includes(gameState.gamePhase)) return
    dailyRecords = recordDailyResult(dailyRecords, gameState.daily.date, gameState.score, gameState.gamePhase === 'gameComplete')
    gameState.attemptRecorded = true
    refreshDailySummary(gameState)
    try { wx.setStorageSync(DAILY_STORAGE_KEY, { version: DAILY_VERSION, records: dailyRecords }) }
    catch (error) { console.warn('每日挑战记录保存失败', error) }
    return
  }
  if (gameState !== campaign) return
  try {
    const currentLevel = gameState.gamePhase === 'levelClear' ? gameState.nextLevelIndex() : gameState.levelIndex
    wx.setStorageSync('lemon-match-level', currentLevel)
    wx.setStorageSync('lemon-match-tutorials', [...gameState.seenTutorials])
    wx.setStorageSync('lemon-match-progress', { version: 2, currentLevel,
      completed: [...gameState.completed], bestScores: gameState.bestScores })
  } catch (error) {
    console.warn('关卡进度保存失败', error)
  }
  savedRevision = gameState.progressRevision
}

function onUseTool(tool, data) {
  const now = Date.now()

  if (tool === 'bomb') {
    gameState.useBombAt(data, now)
  }

  if (tool === 'shuffle') {
    gameState.shuffleBoard()
  }

  if (tool === 'swap') {
    const { a, b } = data
    gameState.useSwapAt(a, b, now)
  }
}

let savedLevel = 0
try {
  const progress = normalizeCampaign(wx.getStorageSync('lemon-match-progress'), wx.getStorageSync('lemon-match-level'), gameState.levels.length, CHAPTER_SIZE)
  savedLevel = progress.currentLevel
  gameState.unlockedLevel = progress.unlockedLevel
  gameState.completed = progress.completed
  gameState.bestScores = progress.bestScores
  const tutorials = wx.getStorageSync('lemon-match-tutorials')
  if (Array.isArray(tutorials)) gameState.seenTutorials = new Set(tutorials.filter(value => typeof value === 'string'))
} catch (error) {
  console.warn('关卡进度读取失败', error)
}
gameState.loadLevel(savedLevel)
gameState.levelPage = Math.floor(savedLevel / CHAPTER_SIZE)
gameState.gamePhase = 'levels'

// audio system - 合成音效 + BGM
const audioSystem = new AudioSystem()
globalThis.audioSystem = audioSystem

// 背景音乐默认关闭，用户主动开启后播放。

// audio 兼容接口
let musicOn = false
audioSystem.onMusicError = () => {
  musicOn = false
  hellNeedsPaint = true
}
globalThis.audio = {
  toggleMusic() {
    musicOn = !musicOn
    if (musicOn) audioSystem.playBGM()
    else audioSystem.stopBGM()
  },
  get enabledMusic() { return musicOn }
}

const input = new InputManager(canvas, renderer, uiManager, gameState, onStateChanged, onUseTool)
function showState(state) {
  input.handleTouchEnd()
  input.currentTool = state.activeTool
  campaign.hell = null
  campaign.selecting = false
  input.state = renderer.state = uiManager.state = gameState = state
  savedRevision = state.progressRevision
  uiManager.rewardedAdMessage = null
}

function refreshDailySummary(state) {
  const record = dailyRecords[state.daily.date]
  state.dailyBest = record?.bestScore ?? 0
  state.dailyCleared = record?.cleared ?? false
  state.dailyStreak = dailyStreak(dailyRecords, beijingDate())
}

function openDaily(date = beijingDate()) {
  if (gameState.daily?.date === date) return
  if (campaign.gamePhase === 'playing') {
    campaign.gamePhase = 'paused'
    campaign.pausedAt = Date.now()
  }
  const state = new DailyGameState(dailyForDate(date), gameOptions)
  refreshDailySummary(state)
  showState(state)
}

input.onHellAction = id => {
  hellNeedsPaint = true
  if (gameState !== campaign || campaign.gamePhase !== 'levels') return
  if (id === 'openHell') {
    const previous = campaign.hell
    const advance = previous?.stage === 1 && previous.cleared === previous.tiles.length
    campaign.hell = createHell(advance ? 2 : previous?.stage)
    return
  }
  if (id === 'sound') { globalThis.audio.toggleMusic(); return }
  const game = campaign.hell
  if (id === 'hellExit') {
    game.confirmExit = true
    game.pausedAt = Date.now()
    return
  }
  if (game.confirmExit) {
    if (id === 'abandon') campaign.hell = null
    if (id === 'resume') {
      const elapsed = Date.now() - game.pausedAt
      for (const motion of game.motions) motion.start += elapsed
      game.confirmExit = false
    }
    return
  }
  if (game.pending || (game.motions.length && !id.startsWith('fruit_'))) return
  game.message = ''
  if (id === 'hellUndo') {
    if (!game.history.length || game.undos >= MAX_UNDOS) return
    if (!game.undos) undoTile(game)
    else requestRewardedAd(id, game)
    return
  }
  if (id === 'hellExpand') {
    if (game.capacity >= MAX_SLOTS) return
    if (game.capacity === game.initialCapacity) game.capacity++
    else requestRewardedAd(id, game)
    return
  }
  if (!id.startsWith('fruit_')) return
  const before = game.cleared
  const source = uiManager.buttons.find(b => b.id === id)
  if (!source || source.disabled) return
  const type = source.tile.type
  const items = [...game.tray, type].sort()
  takeTile(game, source.tile.id)
  const index = items.lastIndexOf(type)
  const match = game.cleared !== before
  const group = match ? {} : null
  for (const flight of game.motions) {
    if (flight.group) continue
    if (match && flight.type === type) flight.group = group
    else if (flight.index >= index) flight.index += match ? -2 : 1
  }
  game.motions.push({ start: Date.now(), elapsed: 0, type, index, group,
    x: source.x + source.w/2, y: source.y + source.h/2, match, final: game.cleared === game.tiles.length })
  if (!match || game.stage === 1) return
  if (game.cleared > (campaign.hellBest || 0)) {
    campaign.hellBest = game.cleared
    try { wx.setStorageSync(HELL_BEST_KEY, game.cleared) }
    catch (error) { console.warn('叠消纪录保存失败', error) }
  }
}
input.onOpenDaily = () => openDaily()

function openChallenge(query) {
  const dailyDate = parseDailyShare(query)
  if (dailyDate) { openDaily(dailyDate); return }
  if (query?.dailyDate || query?.dailyVersion) return
  const value = String(query?.challengeLevel ?? '')
  if (!/^[1-9][0-9]{0,2}$/.test(value)) return
  const index = Number(value) - 1
  if (index >= WECHAT_LEVELS.length || (gameState.challenge && gameState.levelIndex === index)) return
  const challenge = new GameState({ ...gameOptions, prepareLevels: false })
  challenge.challenge = true
  challenge.loadLevel(index)
  challenge.startLevel()
  // Suspend the exact campaign board while the invitation is being played.
  if (campaign.gamePhase === 'playing') {
    campaign.gamePhase = 'paused'
    campaign.pausedAt = Date.now()
  }
  showState(challenge)
}

input.onInvite = () => {
  const level = gameState.levelIndex + 1
  const title = gameState.level.title
  const cleared = gameState.gamePhase === 'levelClear' || gameState.gamePhase === 'gameComplete'
  try {
    if (gameState.daily) {
      wx.shareAppMessage({
        title: `🍋 ${gameState.daily.date} 每日挑战${cleared ? '｜我已通关，来试试！' : '｜同一棋盘，一起挑战'}`,
        imageUrl: 'images/share-cover.png',
        query: `dailyDate=${gameState.daily.date}&dailyVersion=${gameState.daily.version}`
      })
      return
    }
    wx.shareAppMessage({
      title: cleared
        ? `第 ${level} 关「${title}」｜我剩 ${gameState.movesLeft} 步通关，来挑战！`
        : `第 ${level} 关「${title}」｜好友挑战，点开即玩`,
      imageUrl: 'images/share-cover.png',
      query: `challengeLevel=${level}`
    })
  } catch (error) {
    console.warn('无法打开分享面板', error)
    wx.showToast?.({ title: '暂时无法分享', icon: 'none' })
  }
}
input.onExitChallenge = () => {
  if (campaign.gamePhase !== 'levels') {
    campaign.levelMenuReturnPhase = campaign.gamePhase
    campaign.levelPage = Math.floor(campaign.levelIndex / CHAPTER_SIZE)
    campaign.gamePhase = 'levels'
  }
  showState(campaign)
}

const REWARDED_AD_UNIT_ID = 'adunit-0c8f7c275ebeca71'
let rewardedAd
let pendingAdReward = null

function showAdMessage(text, tool) {
  uiManager.rewardedAdMessage = { text, tool, board: gameState.board }
}

uiManager.rewardedAdAvailable = typeof wx.createRewardedVideoAd === 'function'

function getRewardedAd() {
  if (rewardedAd) return rewardedAd
  const ad = wx.createRewardedVideoAd({ adUnitId: REWARDED_AD_UNIT_ID })
  ad.onError(error => console.warn('激励视频广告错误', error))
  ad.onClose(result => {
    const attempt = pendingAdReward
    pendingAdReward = null
    uiManager.rewardedAdPending = false
    if (!attempt || gameState !== attempt.state || gameState.board !== attempt.board) return
    if (attempt.hell) {
      const game = attempt.hell
      if (gameState.hell !== game) return
      game.pending = false
      hellNeedsPaint = true
      if (result?.isEnded !== true) game.message = '未看完，未使用道具'
      else if (attempt.tool === 'hellUndo') undoTile(game)
      else if (attempt.tool === 'hellExpand' && game.capacity < MAX_SLOTS) game.capacity++
      return
    }
    if (attempt.tool) {
      if (result?.isEnded === true) gameState.refillTool(attempt.tool)
      else showAdMessage('看完才能补充', attempt.tool)
      return
    }
    if (gameState.gamePhase !== 'gameOver' || gameState.movesLeft !== 0 || gameState.adContinueUsed) return
    if (result?.isEnded !== true) {
      showAdMessage('完整观看后可获得 5 步')
      return
    }
    gameState.adContinueUsed = true
    gameState.movesLeft += 5
    gameState.gamePhase = 'playing'
    gameState.resetIdle()
  })
  rewardedAd = ad
  return ad
}

input.onContinueWithAd = () => requestRewardedAd()
input.onRefillWithAd = tool => requestRewardedAd(tool)

async function requestRewardedAd(tool, hell = null) {
  if (gameState.daily || !uiManager.rewardedAdAvailable || pendingAdReward) return
  if (hell) {
    if (gameState.hell !== hell || hell.pending) return
    hell.pending = true
  } else if (tool) {
    if (gameState.gamePhase !== 'playing' || gameState.resolving || gameState.animations.length ||
        gameState.toolRefillsLeft <= 0 || gameState.tools[tool] !== 0) return
  } else if (gameState.challenge || gameState.gamePhase !== 'gameOver' ||
             gameState.movesLeft !== 0 || gameState.adContinueUsed) return
  const attempt = { state: gameState, board: gameState.board, tool, hell }
  pendingAdReward = attempt
  uiManager.rewardedAdMessage = null
  uiManager.rewardedAdPending = true
  try {
    const ad = getRewardedAd()
    try {
      await ad.show()
    } catch {
      await ad.load()
      if (pendingAdReward !== attempt) return
      if (gameState !== attempt.state || gameState.board !== attempt.board || (hell && gameState.hell !== hell)) {
        pendingAdReward = null
        uiManager.rewardedAdPending = false
        return
      }
      await ad.show()
    }
  } catch (error) {
    if (pendingAdReward !== attempt) return
    pendingAdReward = null
    uiManager.rewardedAdPending = false
    console.warn('激励视频广告显示失败', error)
    if (hell) {
      hell.pending = false
      hell.message = '广告暂不可用，请稍后再试'
      hellNeedsPaint = true
      return
    }
    if (gameState === attempt.state && gameState.board === attempt.board) {
      showAdMessage(tool ? '广告暂不可用' : '广告暂不可用，请稍后再试', tool)
    }
  }
}

let hiddenAt = null
wx.onHide(() => {
  hiddenAt = Date.now()
  input.handleTouchEnd()
  audioSystem.stopBGM()
})
wx.onShow(options => {
  hellNeedsPaint = true
  const now = Date.now()
  if (hiddenAt !== null) {
    const elapsed = now - hiddenAt
    gameState.levelStartTime += elapsed
    const phase = gameState.gamePhase
    if (phase === 'paused' || (phase === 'levels' && gameState.levelMenuReturnPhase === 'paused')) gameState.pausedAt += elapsed
    gameState.animations.forEach(anim => { anim.startTime += elapsed })
    gameState.effects.forEach(effect => { effect.startTime += elapsed })
  }
  hiddenAt = null
  openChallenge(options?.query)
  gameState.resetIdle()
  if (musicOn) audioSystem.playBGM()
})


// Change the notice ID when publishing a new announcement.
const UPDATE_NOTICE_ID = 'campaign-100-friend-challenge-ads'
const UPDATE_NOTICE_KEY = 'lemon-match-seen-update'

let updateNoticeVisible = true
let skipUpdateNotice = true
try {
  updateNoticeVisible = wx.getStorageSync(UPDATE_NOTICE_KEY) !== UPDATE_NOTICE_ID
} catch (error) {
  console.warn('更新公告已读记录读取失败', error)
}

const noticeWidth = Math.min(logicalWidth - 32, 360)
const noticeX = (logicalWidth - noticeWidth) / 2
const noticeHeight = 328
const noticeY = (logicalHeight - noticeHeight) / 2
const noticeCheckboxY = noticeY + 233
const noticeConfirmY = noticeY + 271

function drawUpdateNotice() {
  ctx.fillStyle = 'rgba(27,48,38,.5)'
  ctx.fillRect(0, 0, logicalWidth, logicalHeight)
  card(ctx, noticeX, noticeY, noticeWidth, noticeHeight, 20, '#FCFDF8')
  label(ctx, '柠檬大消除更新啦 🍋', logicalWidth / 2, noticeY + 34, 20, '#63451C', 'center', '700')
  label(ctx, '作者动态', noticeX + 20, noticeY + 68, 14, '#A33B36', 'left', '700')
  label(ctx, '2026 年 11 月 22 日，作者和柠檬喜结良缘！', noticeX + 20, noticeY + 94, 13, '#8F302D', 'left', '700')
  label(ctx, '本次更新', noticeX + 20, noticeY + 127, 14, '#304D78', 'left', '700')
  const lines = [
    '主线扩至 100 关，章末更有挑战。',
    '好友点开邀请卡片即可挑战本关。',
    '道具用完后可看广告补充，每局最多 3 次。'
  ]
  lines.forEach((line, index) => label(ctx, line, noticeX + 20, noticeY + 153 + index * 24, 14, '#30363D'))
  card(ctx, noticeX + 20, noticeCheckboxY, 20, 20, 5, skipUpdateNotice ? '#315E48' : '#E5EBE0')
  if (skipUpdateNotice) label(ctx, '✓', noticeX + 30, noticeCheckboxY + 10, 15, '#FFFFFF', 'center')
  label(ctx, '不再提醒', noticeX + 49, noticeCheckboxY + 10, 14, '#47515B')
  card(ctx, noticeX + 20, noticeConfirmY, noticeWidth - 40, 40, 12, '#315E48')
  label(ctx, '知道了', logicalWidth / 2, noticeConfirmY + 20, 16, '#FFFFFF', 'center', '700')
}

input.onOverlayTouch = (x, y) => {
  if (!updateNoticeVisible) return false
  if (x >= noticeX + 16 && x <= noticeX + noticeWidth - 16) {
    if (y >= noticeCheckboxY - 9 && y <= noticeCheckboxY + 30) skipUpdateNotice = !skipUpdateNotice
    if (y >= noticeConfirmY && y <= noticeConfirmY + 40) {
      updateNoticeVisible = false
      if (skipUpdateNotice) {
        try { wx.setStorageSync(UPDATE_NOTICE_KEY, UPDATE_NOTICE_ID) }
        catch (error) { console.warn('更新公告已读记录保存失败', error) }
      }
      gameState.resetIdle()
    }
  }
  return true
}

openChallenge(wx.getLaunchOptionsSync?.()?.query)
renderFrame()
