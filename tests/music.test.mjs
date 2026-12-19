import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { AudioSystem } from '../js/audio-system.js'

const players = []
globalThis.wx = {
  createWebAudioContext: () => ({ createGain: () => ({ gain: {}, connect() {} }) }),
  createInnerAudioContext() {
    const player = {
      plays: 0,
      onPlay(fn) { this.started = fn },
      onError(fn) { this.failed = fn },
      play() { this.plays++; this.active = true },
      stop() { this.active = false },
      destroy() { this.destroyed = true }
    }
    players.push(player)
    return player
  }
}
const audio = new AudioSystem()
assert.equal(players.length, 0)
audio.playBGM()
const p = players[0]
assert.ok(p.loop && !p.autoplay)
assert.ok(existsSync(new URL('../' + p.src, import.meta.url)))
for (let i = 0; i < 100; i++) {
  audio.playBGM()
  assert.equal(p.plays, i + 1)
  audio.stopBGM()
  assert.equal(p.volume, 0)
  p.active = true
  p.started()
  assert.equal(p.active, false)
  audio.playBGM()
}
assert.equal(players.length, 1)
let errors = 0
audio.onMusicError = () => errors++
p.failed('simulated error')
assert.equal(errors, 1)
assert.ok(p.destroyed && !audio.bgmPlaying && audio.enabled)
audio.playBGM()
p.failed('stale event')
assert.equal(errors, 1)
assert.ok(audio.bgmPlaying && players[1].active)
audio.stopBGM()
console.log('PASS: music asset, rapid toggles, late play, failure and restart')
