export const CAPACITY = 4
export const MAX_UNDOS = 3
export const MAX_SLOTS = 6
const STACK = [[5, 0], [5, -.32], [4, .16], [4, -.16], [3, .15], [3, -.15], [2, .15], [2, -.15]]
export const HELL_TOTAL = STACK.reduce((n, [side]) => n + side * side, 12)
const pick = items => items[Math.floor(Math.random() * items.length)]

export function availableTiles(tiles) {
  return tiles.filter(tile => tile.present && tile.above.every(other => !other.present))
}

export function createHell(stage = 1) {
  const tiles = []
  const layers = stage === 1 ? [[3, 0]] : STACK
  for (let layer = 0; layer < layers.length; layer++) {
    const [side, shift] = layers[layer]
    const offset = (6 - side) / 2 + shift
    for (let row = 0; row < side; row++) {
      for (let col = 0; col < side; col++) {
        const tile = { id: tiles.length, x: col + offset, y: row + offset, layer, present: true, above: [] }
        for (const lower of tiles) {
          if (lower.layer < layer && Math.abs(lower.x - tile.x) < 1 && Math.abs(lower.y - tile.y) < 1) lower.above.push(tile)
        }
        tiles.push(tile)
      }
    }
  }
  // Assign fruit along a legal removal path. Each batch clears before the next.
  const path = []
  while (path.length < tiles.length) {
    const pool = stage === 1 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5, 6]
    const a = pick(pool)
    const b = pick(pool.filter(t => t !== a))
    const c = pick(pool.filter(t => t !== a && t !== b))
    const batch = stage === 1 ? [a,a,a,b,b,b,c,c,c] : [a,b,a,a,c,b,b,c,c]
    for (const type of batch) {
      const free = availableTiles(tiles)
      const tile = pick(free)
      tile.type = type
      tile.present = false
      path.push(tile.id)
    }
  }
  if (stage === 2) {
    // Four stacks: ABA, BCB, CDC, DAD. Any first triple needs at least five picks.
    const base = tiles.length
    const pool = [0, 1, 2, 3, 4, 5]
    const columns = [0, 1, 2, 3]
    const order = Array.from({ length: 4 }, () => columns.splice(Math.floor(Math.random() * columns.length), 1)[0])
    const types = Array.from({ length: 4 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
    for (let depth = 2; depth >= 0; depth--) {
      for (let col = 0; col < 4; col++) {
        tiles.push({ id: tiles.length, x: 1 + order[col], y: 1.5 + depth, layer: -depth,
          type: types[(col + depth % 2) % 4], above: [], finale: true })
      }
    }
    for (let i = 0; i < 8; i++) tiles[base + i].above.push(tiles[base + i + 4])
    const depths = [0, 0, 0, 0]
    for (const col of [0,0,0,3,3,1,1,1,2,2,2,3]) path.push(base + 8 + col - 4 * depths[col]++)
  }
  tiles.forEach(tile => { tile.present = !tile.finale })
  const initialCapacity = stage === 1 ? 5 : CAPACITY
  return { stage, motions: [], tiles, path, initialCapacity, capacity: initialCapacity, tray: [], cleared: 0, history: [], undos: 0 }
}

export function takeTile(game, id) {
  const tile = game.tiles[id]
  if (game.tray.length >= game.capacity || !tile?.present || tile.above.some(t => t.present)) return
  game.history.push({ tile, tray: game.tray.slice(), cleared: game.cleared })
  if (game.history.length > MAX_UNDOS) game.history.shift()
  tile.present = false
  game.tray.push(tile.type)
  game.tray.sort()
  if (game.tray.filter(type => type === tile.type).length === 3) {
    game.tray = game.tray.filter(type => type !== tile.type)
    game.cleared += 3
    if (game.stage === 2 && game.cleared === game.tiles.length - 12) {
      for (const next of game.tiles) if (next.finale) next.present = true
    }
  }
}

export function undoTile(game) {
  if (!game.history.length || game.undos >= MAX_UNDOS || game.cleared === game.tiles.length) return
  const undo = game.history.pop()
  if (game.stage === 2 && undo.cleared < game.tiles.length - 12) {
    for (const tile of game.tiles) if (tile.finale) tile.present = false
  }
  undo.tile.present = true
  game.tray = undo.tray
  game.cleared = undo.cleared
  game.undos++
}
