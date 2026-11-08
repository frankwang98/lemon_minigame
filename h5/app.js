import { GameState } from '../js/game-state.js'
import { Renderer } from '../js/renderer.js'
import { UIManager } from '../js/ui.js'
import { InputManager } from '../js/input.js'

const $ = id => document.getElementById(id)
const canvas = $('game')
const width = 390, height = 700
const ratio = Math.min(devicePixelRatio, 3)
canvas.width = width * ratio
canvas.height = height * ratio
const ctx = canvas.getContext('2d')
ctx.scale(ratio, ratio)
let scene = 'home', audioContext = null, sound = true, hiddenAt = null
function beep(freq = 500, duration = .1) {
  if (!sound) return
  try {
    const Audio = window.AudioContext || window.webkitAudioContext
    audioContext ??= new Audio()
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {})
    const o = audioContext.createOscillator(), g = audioContext.createGain(), t = audioContext.currentTime
    o.frequency.value = freq
    g.gain.setValueAtTime(.08, t)
    g.gain.exponentialRampToValueAtTime(.001, t + duration)
    o.connect(g).connect(audioContext.destination)
    o.onended = () => { o.disconnect(); g.disconnect() }
    o.start(t); o.stop(t + duration)
  } catch (error) { /* Audio is optional. */ }
}
globalThis.audioSystem = {
  click: () => beep(430, .04), ding: () => beep(660), pop: () => beep(850),
  drop: () => beep(470, .05), fail: () => beep(180), tool: () => beep(510),
  combo: n => beep(660 + Math.min(n, 8) * 60), victory: () => beep(950, .25), gameOver: () => beep(160, .3)
}
globalThis.audio = {
  toggleMusic() { window.HallMusic?.toggle() },
  get enabledMusic() { return window.HallMusic?.enabled || false }
}
const handlers = {}
globalThis.wx = {
  onTouchStart: fn => { handlers.start = fn }, onTouchMove: fn => { handlers.move = fn },
  onTouchEnd: fn => { handlers.end = fn }, onTouchCancel: fn => { handlers.cancel = fn },
  shareAppMessage() { $('instructions').textContent = '网页试玩不提供分享领道具，可以重新挑战。' }
}
const state = new GameState()
let saved = 0
try { saved = localStorage.getItem('lemon-match-level') } catch (error) { /* Storage is optional. */ }
state.loadLevel(saved)
state.gamePhase = 'ready'
const renderer = new Renderer(canvas, ctx, state, width, height)
const ui = new UIManager(canvas, ctx, state, width, height)
const input = new InputManager(canvas, renderer, ui, state, () => {
  try { localStorage.setItem('lemon-match-level', state.levelIndex) } catch (error) { /* Storage is optional. */ }
}, (tool, data) => {
  if (tool === 'bomb') state.useBombAt(data, Date.now())
  if (tool === 'shuffle') state.shuffleBoard()
  if (tool === 'swap') state.useSwapAt(data.a, data.b, Date.now())
})
let pointerId = null
function forward(kind, event) {
  const rect = canvas.getBoundingClientRect()
  const touch = { clientX: (event.clientX - rect.left) * width / rect.width,
    clientY: (event.clientY - rect.top) * height / rect.height }
  handlers[kind]?.({ touches: kind === 'end' || kind === 'cancel' ? [] : [touch] })
}
canvas.addEventListener('pointerdown', e => {
  if (scene !== 'match' || pointerId !== null) return
  pointerId = e.pointerId
  canvas.setPointerCapture(e.pointerId)
  forward('start', e)
})
canvas.addEventListener('pointermove', e => { if (pointerId === e.pointerId) forward('move', e) })
for (const [event, kind] of [['pointerup', 'end'], ['pointercancel', 'cancel']]) {
  canvas.addEventListener(event, e => {
    if (pointerId !== e.pointerId) return
    pointerId = null
    forward(kind, e)
  })
}
function home() {
  window.HallMusic?.stop()
  if (state.gamePhase === 'playing') input.handleButton('pause')
  scene = 'home'
  $('tiles').style.display = 'grid'
  $('gameArea').classList.remove('active')
  $('homeTop').hidden = true
  $('intro').hidden = false
}
const routes = { catch: './lemon-catch.html', tower: './tower-defense-3.html', garden: './garden-defense.html' }
document.querySelectorAll('[data-game]').forEach(button => button.addEventListener('click', () => {
  const game = button.dataset.game
  if (routes[game]) { location.href = routes[game]; return }
  scene = 'match'
  $('tiles').style.display = 'none'
  $('gameArea').classList.add('active')
  $('homeTop').hidden = false
  $('intro').hidden = true
}))
$('homeTop').addEventListener('click', home)
// The Canvas owns the same controls as the WeChat version.
$('restart').closest('.game-bar').hidden = true
$('restart').closest('.game-bar').style.display = 'none'
$('instructions').textContent = '不限时间 · 一次交换消耗一步 · 连锁自动结算'
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); input.handleTouchEnd(); pointerId = null }
  else if (hiddenAt !== null) {
    const elapsed = Date.now() - hiddenAt
    state.animations.forEach(anim => { anim.startTime += elapsed })
    state.levelStartTime += elapsed
    if (state.gamePhase === 'paused') state.pausedAt += elapsed
    hiddenAt = null
  }
})
function frame() {
  if (scene === 'match' && hiddenAt === null) {
    if (state.gamePhase === 'playing') state.updateAnimations(Date.now())
    renderer.render(Date.now())
    ui.drawButtons()
  }
  requestAnimationFrame(frame)
}
frame()
