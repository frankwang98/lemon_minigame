// src/main.js
import { GameState } from './game-state.js'
import { Renderer } from './renderer.js'
import { UIManager } from './ui.js'
import { InputManager } from './input.js'
import { normalizeCampaign } from './campaign-progress.js'
import { CHAPTER_SIZE, WECHAT_LEVELS } from './levels.js'
import { AudioSystem } from './audio-system.js'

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
let gameState = campaign
let savedRevision = gameState.progressRevision
const renderer = new Renderer(canvas, ctx, gameState, logicalWidth, logicalHeight, viewOptions)
const uiManager = new UIManager(canvas, ctx, gameState, logicalWidth, logicalHeight, viewOptions)

function renderFrame() {
  const now = Date.now()

  if (hiddenAt !== null) { requestAnimationFrame(renderFrame); return }

  if (gameState.gamePhase === 'playing') {
    gameState.updateAnimations(now)
    gameState.updateHint(now)
  }
  if (gameState.progressRevision !== savedRevision) onStateChanged()

  renderer.render(now)
  uiManager.drawButtons()

  requestAnimationFrame(renderFrame)
}

function onStateChanged() {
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
gameState.gamePhase = 'ready'

// audio system - 合成音效 + BGM
const audioSystem = new AudioSystem()
globalThis.audioSystem = audioSystem

// 背景音乐默认关闭，用户主动开启后播放。

// audio 兼容接口
let musicOn = false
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
  input.state = renderer.state = uiManager.state = gameState = state
}

function openChallenge(query) {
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
    wx.shareAppMessage({
      title: cleared ? `我还剩 ${gameState.movesLeft} 步过了第 ${level} 关「${title}」，来挑战！`
        : `来挑战柠檬大消除第 ${level} 关「${title}」！`,
      imageUrl: 'images/lemon1.png',
      query: `challengeLevel=${level}`
    })
  } catch (error) {
    console.warn('无法打开分享面板', error)
    wx.showToast?.({ title: '暂时无法分享', icon: 'none' })
  }
}
input.onExitChallenge = () => showState(campaign)

let hiddenAt = null
wx.onHide(() => {
  hiddenAt = Date.now()
  input.handleTouchEnd()
  audioSystem.stopBGM()
})
wx.onShow(options => {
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


openChallenge(wx.getLaunchOptionsSync?.()?.query)
renderFrame()
