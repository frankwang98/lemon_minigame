import assert from 'node:assert/strict'
import { createHell, takeTile, undoTile } from '../js/hell.js'
import { hellButtons } from '../js/hell-view.js'
import { createLayout } from '../js/presentation.js'

for (let i = 0; i < 100; i++) {
  const game = createHell(2)
  assert.equal(game.tiles.length, 120)
  assert.equal(game.capacity, 4)

  takeTile(game, game.tiles.find(tile => tile.above.length).id)
  assert.equal(game.tray.length, 0)
  for (const id of game.path.slice(0, 108)) takeTile(game, id)
  assert.equal(game.cleared, 108)
  assert.equal(game.tray.length, 0)
  assert.equal(game.tiles.filter(t => t.present).length, 12)
  undoTile(game)
  assert.ok(!game.tiles.some(t => t.finale && t.present))
  takeTile(game, game.path[107])
  for (const id of game.path.slice(108, 112)) takeTile(game, id)
  assert.equal(game.tray.length, 4)
  game.capacity++
  for (const id of game.path.slice(112)) takeTile(game, id)
  assert.equal(game.cleared, 120)
  assert.equal(game.tray.length, 0)
  undoTile(game)
  assert.equal(game.cleared, 120)
}
const game = createHell()
game.capacity = 5
const free = game.tiles.filter(tile => !tile.above.length)
free.slice(0, 6).forEach((tile, i) => {
  tile.type = i % 5
  takeTile(game, tile.id)
})
assert.equal(game.tray.length, 5)
assert.ok(free[5].present)
undoTile(game)
assert.equal(game.tray.length, 4)
assert.ok(free[4].present)
takeTile(game, free[4].id)
undoTile(game)
assert.equal(game.tray.length, 4)
takeTile(game, free[4].id)
undoTile(game)
assert.equal(game.undos, 3)
takeTile(game, free[4].id)
undoTile(game)
assert.equal(game.tray.length, 5)
for (const [w,h] of [[320,568],[375,667],[390,844],[430,932],[768,1024]]) {
  const layout = createLayout(w,h,24,34,{ native: true, menuBottom: 88 })
  const buttons = hellButtons(game, layout)
  const slot = buttons.find(b => b.slot)
  assert.ok(slot.y + slot.h < buttons.find(b => b.id === 'hellUndo').y)
  assert.ok(layout.home.levelY + 10 * layout.home.levelStepY <= layout.home.closeY)
}
console.log('PASS: 100 solvable stacks, covered tiles, loss, undo, phone/tablet layouts')
