import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beijingDate, dailyForDate, dateDay, parseDailyShare, seededRandom, DailyGameState } from '../js/daily-challenge.js'
import { DAILY_STORAGE_KEY, normalizeDailyProgress, recordDailyResult, dailyStreak } from '../js/daily-progress.js'
import { WECHAT_LEVELS, LEVELS } from '../js/levels.js'
import { GameState } from '../js/game-state.js'
import { UIManager } from '../js/ui.js'
import { Renderer } from '../js/renderer.js'
import { AudioSystem } from '../js/audio-system.js'

const proofs = JSON.parse(readFileSync(new URL('./daily-proofs.json', import.meta.url)))
const noop = () => {}
globalThis.audioSystem = new Proxy({}, { get: () => noop })
assert.equal(beijingDate(Date.UTC(2026, 11, 17, 15, 59, 59, 999)), '2026-12-17')
assert.equal(beijingDate(Date.UTC(2026, 11, 17, 16, 0, 0)), '2026-12-18')
assert.equal(beijingDate(Date.UTC(2026, 11, 31, 16)), '2027-01-01')
assert.equal(dateDay('2026-02-30'), null)
assert.ok(dateDay('2028-02-29') !== null)
assert.equal(dateDay('2026-2-03'), null)
assert.equal(parseDailyShare({ dailyDate: '2026-12-17', dailyVersion: 1 }, '2026-12-18'), '2026-12-17')
assert.equal(parseDailyShare({ dailyDate: '2026-12-19', dailyVersion: 1 }, '2026-12-18'), null)
assert.equal(parseDailyShare({ dailyDate: '2026-12-17', dailyVersion: 2 }, '2026-12-18'), null)
assert.equal(parseDailyShare({ dailyDate: '2026-02-30', dailyVersion: 1 }, '2026-12-18'), null)
assert.equal(dailyForDate('2026-12-14').theme, 0)
assert.equal(dailyForDate('2026-12-20').theme, 6)
assert.equal(dailyForDate('2026-12-14').seed, dailyForDate('2027-02-22').seed)

const rand = seededRandom(123), rand2 = seededRandom(123)
for (let i = 0; i < 100; i++) assert.equal(rand(), rand2())
const challenge = dailyForDate('2026-12-17')
const a = new DailyGameState(challenge), b = new DailyGameState(challenge)
const snapshot = s => JSON.stringify([s.board, s.specials, s.ice, s.score, s.movesLeft, s.collected])
const initial = snapshot(a)
assert.equal(initial, snapshot(b))
for (let i = 0; i < 10; i++) {
  a.shuffleBoard(); b.shuffleBoard()
  assert.equal(snapshot(a), snapshot(b))
}
a.loadLevel(0)
assert.equal(snapshot(a), initial)
assert.equal(a.toolRefillsLeft, 0)
a.startLevel()
a.tools.bomb = 0
assert.equal(a.refillTool('bomb'), false)

let records = normalizeDailyProgress({ version: 1, records: {
  '2026-12-15': { bestScore: 90, cleared: true },
  '2026-12-16': { bestScore: 100, cleared: true },
  '2026-02-31': { bestScore: 70, cleared: true },
  '2026-12-14': { bestScore: -1, cleared: true }
} })
assert.equal(Object.keys(records).length, 2)
assert.equal(dailyStreak(records, '2026-12-17'), 2)
records = recordDailyResult(records, '2026-12-17', 400, false)
assert.equal(dailyStreak(records, '2026-12-17'), 2)
records = recordDailyResult(records, '2026-12-17', 300, true)
assert.deepEqual(records['2026-12-17'], { bestScore: 400, cleared: true })
records = recordDailyResult(records, '2026-12-17', 500, false)
assert.deepEqual(records['2026-12-17'], { bestScore: 500, cleared: true })
assert.equal(dailyStreak(records, '2026-12-18'), 3)
assert.equal(dailyStreak(records, '2026-12-19'), 0)
assert.deepEqual(normalizeDailyProgress({ version: 2, records }), {})

// Layout and legacy mode regression: native campaign gets the entry; H5 does not.
assert.equal(WECHAT_LEVELS.length, 100)
assert.equal(LEVELS.length, 10)
const legacy = new GameState({ levels: WECHAT_LEVELS, prepareLevels: true })
legacy.loadLevel(0)
for (const [w,h] of [[320,568],[375,667],[390,844],[430,932],[768,1024]]) {
  for (const native of [true,false]) {
    const ui = new UIManager({}, {}, legacy, w, h, { native, safeTop: 24, safeBottom: 16, menuBottom: 64 })
    if (native) {
      legacy.gamePhase = 'levels'
      for (const selecting of [false, true]) {
        legacy.selecting = selecting
        ui.layoutButtons()
        assert.equal(ui.buttons.filter(b => b.id.startsWith('chooseLevel_')).length, selecting ? 100 : 0)
        for (const b of ui.buttons) {
          assert.ok(b.y >= ui.layout.top && b.y + b.h <= h - 16)
          if (!b.disabled) assert.equal(ui.hitTestButton(b.x + b.w/2, b.y + b.h/2)?.id, b.id)
        }
      }
    }
    for (const phase of ['ready','paused','levelClear','gameOver','gameComplete']) {
      legacy.gamePhase = phase
      ui.layoutButtons()
      assert.equal(ui.buttons.some(button => button.id === 'openDaily'), native && phase !== 'paused')
      if (native && phase === 'paused') assert.deepEqual(ui.buttons.map(b => b.text), ['继续游戏', '返回首页'])
      const buttons = ui.buttons
      for (const button of buttons) {
        assert.ok(button.x >= 0 && button.y >= 0 && button.x + button.w <= w && button.y + button.h <= h)
        if (!button.disabled) assert.equal(ui.hitTestButton(button.x + button.w/2, button.y + button.h/2)?.id, button.id)
      }
    }
  }
}

// Test the native entry and lifecycle through mock WeChat APIs and actual
// hit testing and event handlers. Canvas/audio are mocked, not real devices.
const originalNow = Date.now
let now = Date.UTC(2026, 11, 17, 15, 30)
Date.now = () => now
let closeAd, adShows = 0
let frame, touch, show, hide, shared, currentUI
const initialCampaign = { version: 2, currentLevel: 3, completed: [0,1,2], bestScores: { 0: 500 } }
const storage = new Map([
  ['lemon-hell-stage2-best', 75],
  ['lemon-match-progress', structuredClone(initialCampaign)],
  ['lemon-match-seen-update', 'campaign-100-friend-challenge-ads']
])
const ctx = new Proxy({ measureText: t => ({ width: String(t).length * 8 }) }, { get: (obj, k) => obj[k] ?? noop })
const drawButtons = UIManager.prototype.drawButtons
UIManager.prototype.drawButtons = function () { currentUI = this; return drawButtons.call(this) }
for (const method of Object.getOwnPropertyNames(AudioSystem.prototype)) {
  if (!['constructor', 'playBGM', 'stopBGM', 'failBGM'].includes(method)) AudioSystem.prototype[method] = noop
}
globalThis.requestAnimationFrame = fn => { frame = fn }
globalThis.wx = {
  getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2, safeArea: { top: 44, bottom: 810 } }),
  getMenuButtonBoundingClientRect: () => ({ bottom: 84 }),
  createCanvas: () => ({ getContext: () => ctx }),
  createImage: () => ({}),
  createInnerAudioContext: () => ({ onPlay: noop, onError: noop, play: noop, stop: noop }),
  createWebAudioContext: () => ({ createGain: () => ({ gain: {}, connect: noop }) }),
  getStorageSync: key => storage.get(key),
  setStorageSync: (key, val) => storage.set(key, structuredClone(val)),
  onTouchStart: fn => { touch = fn }, onTouchMove: noop, onTouchEnd: noop, onTouchCancel: noop,
  onShow: fn => { show = fn }, onHide: fn => { hide = fn },
  getLaunchOptionsSync: () => ({ query: {} }),
  shareAppMessage: value => { shared = value },
  createRewardedVideoAd: () => ({
    onClose: fn => { closeAd = fn }, onError: noop, show: async () => { adShows++ }
  })
}
await import('../js/main.js')
const runFrame = () => { now += 250; frame() }
const tap = id => {
  currentUI.layoutButtons()
  const b = currentUI.buttons.find(b => b.id === id)
  assert.ok(b && !b.disabled, `missing button: ${id}`)
  touch({ touches: [{ clientX: b.x + b.w/2, clientY: b.y + b.h/2 }] })
  runFrame()
}
const campaign = currentUI.state
const campaignBoard = snapshot(campaign)
assert.equal(campaign.gamePhase, 'levels')
currentUI.layoutButtons()
assert.equal(currentUI.buttons.find(b => b.id === 'openHell').sub, '个人最佳 75 个')
assert.deepEqual(currentUI.buttons.map(b => b.id), ['selectCampaign','openDaily','openHell','sound'])
tap('selectCampaign')
assert.ok(currentUI.buttons.some(button => button.id === 'continueCampaign'))
assert.equal(currentUI.buttons.filter(button => button.id.startsWith('chooseLevel_')).length, 100)
assert.ok(currentUI.buttons.find(button => button.id === 'chooseLevel_99').disabled)
tap('backHome')
tap('openHell')
assert.equal(currentUI.buttons.find(b => b.id === 'hellExit').text, '返回首页')
const music = globalThis.audio.enabledMusic
tap('sound')
assert.equal(globalThis.audio.enabledMusic, !music)
const player = globalThis.audioSystem.bgm
assert.ok(player.volume > 0)
hide()
assert.equal(player.volume, 0)
show({ query: {} })
assert.equal(globalThis.audioSystem.bgm, player)
assert.ok(player.volume > 0)
tap('sound')
assert.equal(globalThis.audio.enabledMusic, music)
function finishTutorial() {
  const tutorial = campaign.hell
  assert.equal(tutorial.stage, 1)
  assert.equal(tutorial.tiles.length, 9)
  for (const id of tutorial.path) {
    currentUI.layoutButtons()
    const b = currentUI.buttons.find(b => b.id === 'fruit_' + id)
    touch({ touches: [{ clientX: b.x + b.w/2, clientY: b.y + b.h/2 }] })
    now += 10
    frame()
  }
  assert.equal(tutorial.cleared, 9)
  assert.equal(tutorial.motions.length, 9)
  runFrame()
  runFrame()
  tap('openHell')
  assert.equal(campaign.hell.stage, 2)
}
finishTutorial()
const hell = campaign.hell
for (const [i, id] of hell.path.entries()) {
  if (i === 112) {
    assert.equal(hell.cleared, 108)
    tap('hellExpand')
    assert.equal(adShows, 0)
    runFrame()
  }
  tap('fruit_' + id)
  runFrame()
}
assert.equal(hell.cleared, 120)
assert.equal(storage.get('lemon-hell-stage2-best'), 120)
tap('openHell')
assert.equal(campaign.hell.cleared, 0)
tap('fruit_' + campaign.hell.path[0])
tap('hellUndo')
assert.equal(campaign.hell.tray.length, 0)
tap('fruit_' + campaign.hell.path[0])
tap('hellUndo')
closeAd({ isEnded: true })
runFrame()
assert.equal(campaign.hell.tray.length, 0)
assert.equal(campaign.hell.undos, 2)
tap('hellExit')
tap('abandon')
assert.equal(snapshot(campaign), campaignBoard)
assert.deepEqual(storage.get('lemon-match-progress'), initialCampaign)
tap('openDaily')
assert.equal(currentUI.state.daily.date, '2026-12-17')
assert.equal(currentUI.state.gamePhase, 'ready')
assert.ok(!currentUI.buttons.some(button => button.id === 'invite'))
const daily = currentUI.state
const firstBoard = snapshot(daily)
tap('startGame')
tap('invite')
assert.equal(shared.query, 'dailyDate=2026-12-17&dailyVersion=1')
const proof = proofs.find(p => p.seed === daily.daily.seed)
assert.ok(proof)
for (const pair of proof.path) {
  const [from,to] = pair.map(n => ({ row: Math.floor(n/7), col: n%7 }))
  assert.ok(daily.trySwapAndResolve(from,to,now))
  let frames = 0
  while ((daily.resolving || daily.animations.length) && frames++ < 500) runFrame()
  assert.ok(frames < 500)
}
assert.equal(daily.gamePhase, 'gameComplete')
const save = storage.get(DAILY_STORAGE_KEY)
assert.equal(save.records['2026-12-17'].cleared, true)
assert.equal(save.records['2026-12-17'].bestScore, daily.score)
tap('retryChallenge')
assert.equal(snapshot(daily), firstBoard)
daily.movesLeft = 0
daily.checkLevelStatus()
runFrame()
assert.equal(daily.gamePhase, 'gameOver')
assert.deepEqual(storage.get(DAILY_STORAGE_KEY), save)
tap('exitChallenge')
assert.equal(currentUI.state, campaign)
assert.equal(snapshot(campaign), campaignBoard)
assert.deepEqual(storage.get('lemon-match-progress'), initialCampaign)
assert.equal(campaign.dailyEntryLabel, '每日挑战 ✓')
now = Date.UTC(2026, 11, 17, 16, 1)
runFrame()
assert.equal(campaign.dailyEntryLabel, '每日挑战')
tap('openDaily')
assert.equal(currentUI.state.daily.date, '2026-12-18')
hide()
now += 1000
show({ query: { dailyDate: '2026-12-17', dailyVersion: '1' } })
runFrame()
assert.equal(currentUI.state.daily.date, '2026-12-17')
assert.equal(currentUI.state.dailyCleared, true)
tap('exitChallenge')
show({ query: { challengeLevel: '100' } })
runFrame()
assert.equal(currentUI.state.challenge, true)
assert.equal(currentUI.state.levelIndex, 99)
assert.equal(currentUI.state.daily, undefined)
tap('pause')
tap('exitChallenge')
assert.equal(currentUI.state, campaign)
assert.equal(snapshot(campaign), campaignBoard)
assert.deepEqual(storage.get('lemon-match-progress'), initialCampaign)
assert.equal(adShows, 1)
tap('openDaily')
tap('startGame')
tap('pause')
tap('exitChallenge')
assert.equal(currentUI.state, campaign)
assert.deepEqual(storage.get(DAILY_STORAGE_KEY), save)
tap('selectCampaign')
tap('continueCampaign')
if (campaign.gamePhase === 'ready') tap('startGame')
campaign.score = 50
tap('pause')
tap('resume')
assert.equal(campaign.score, 50)
campaign.resolving = true
tap('pause')
tap('abandon')
assert.equal(campaign.gamePhase, 'levels')
assert.equal(campaign.score, 0)
assert.equal(campaign.resolving, false)
assert.equal(campaign.levelIndex, 3)
tap('openHell')
const first = currentUI.buttons.find(b => b.tile && !b.disabled)
const press = () => touch({ touches: [{ clientX: first.x + first.w/2, clientY: first.y + first.h/2 }] })
press()
now += 60
frame()
press()
assert.equal(campaign.hell.tray.length, 1)
assert.equal(campaign.hell.motions.length, 1)
tap('hellExit')
assert.deepEqual(currentUI.buttons.map(b => b.text), ['继续游戏', '返回首页'])
tap('resume')
assert.equal(campaign.hell.tray.length, 1)
tap('hellExit')
tap('abandon')
tap('openHell')
finishTutorial()
tap('hellExpand')
assert.equal(campaign.hell.capacity, 5)
tap('hellExpand')
closeAd({ isEnded: false })
runFrame()
assert.equal(campaign.hell.capacity, 5)
tap('hellExpand')
closeAd({ isEnded: true })
runFrame()
assert.equal(campaign.hell.capacity, 6)
assert.ok(currentUI.buttons.find(b => b.id === 'hellExpand').disabled)
tap('hellExit')
tap('abandon')
tap('openHell')
finishTutorial()
tap('hellExpand')
tap('hellExpand')
tap('hellExit')
tap('abandon')
tap('openHell')
finishTutorial()
closeAd({ isEnded: true })
runFrame()
assert.equal(campaign.hell.capacity, 4)
assert.equal(adShows, 4)
Date.now = originalNow
console.log('PASS: timezone, deterministic retry/shuffle, progress/streak, layout, native lifecycle/share, H5 and main campaign isolation')
