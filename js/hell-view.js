import { MAX_SLOTS, MAX_UNDOS, availableTiles } from './hell.js'
import { drawFruit } from './fruit-art.js'
import { card, label } from './presentation.js'

export function hellButtons(game, layout, ads) {
  const { width: w, height, top, bottom } = layout
  const size = Math.min(w - 24, height - bottom - top - 220, 480)
  const step = size / 6
  const left = (w - size) / 2
  const y = top + 76 + (height - bottom - top - 220 - size) / 2
  const buttons = []
  const won = game.cleared === game.tiles.length
  const lost = game.tray.length === game.capacity
  const busy = game.motions.length > 0 || !!game.pending
  const free = new Set(availableTiles(game.tiles))
  for (const tile of game.tiles) {
    if (!tile.present) continue
    // A later layer can completely cover a tile at the same coordinates.
    if (tile.above.some(t => t.present && t.x === tile.x && t.y === tile.y)) continue
    buttons.push({ id: 'fruit_' + tile.id, tile, x: left + tile.x * step, y: y + tile.y * step,
      w: step, h: step, disabled: !!game.pending || lost || !free.has(tile), covered: !free.has(tile) })
  }
  const trayY = y + size + 12
  for (let i = 0; i < game.capacity; i++) {
    buttons.push({ id: 'slot_' + i, slot: true, type: game.motions.some(m => !m.group && m.index === i) ? undefined : game.tray[i], disabled: true,
      x: left + (i + (6 - game.capacity) / 2) * step, y: trayY, w: step, h: step })
  }
  const row = height - bottom - 52
  if (won) {
    buttons.push({ id: 'openHell', x: 16, y: row, w: w - 32, h: 50, primary: true,
      text: game.stage === 1 ? '进入第 2 关' : '再来一局', disabled: busy })
    return buttons
  }
  const undoFree = game.undos === 0
  const slotFree = game.capacity === game.initialCapacity
  const full = game.capacity >= MAX_SLOTS
  const exhausted = game.undos >= MAX_UNDOS
  const side = (w - 40) / 2
  const cost = free => free ? '免费 1 次' : ads ? '看广告使用' : '广告暂不可用'
  buttons.push(
    { id: 'hellUndo', x: 16, y: row, w: side, h: 50, text: '撤回一步', accent: true,
      sub: exhausted ? '本局已用完' : cost(undoFree),
      disabled: busy || !game.history.length || exhausted || (!undoFree && !ads) },
    { id: 'hellExpand', x: w/2 + 4, y: row, w: side, h: 50, text: '增加槽位', primary: !full,
      sub: full ? '已达六格' : cost(slotFree), disabled: busy || full || (!slotFree && !ads) }
  )
  if (lost) buttons.push({ id: 'openHell', x: w/2 - 64, y: y + size/2 - 22, w: 128, h: 44,
    text: '重试本关', primary: true, disabled: busy })
  return buttons
}

export function drawHellHeader(ctx, game, { width, top }) {
  const won = game.cleared === game.tiles.length
  const lost = game.tray.length === game.capacity
  label(ctx, game.stage === 1 ? '第 1 关 · 练习' : '第 2 关 · 地狱', width/2, top + 18, 18, '#923F32', 'center', '700')
  label(ctx, game.cleared + ' / ' + game.tiles.length + ' 个', width/2, top + 39, 12, '#923F32', 'center')
  const finale = game.stage === 2 && game.cleared >= game.tiles.length - 12
  const tip = lost ? ('果盘满了，可用道具或重试') : game.tray.length === game.capacity - 1 ? '只剩一格，下一颗要凑齐三个！' : finale ? '每列从上往下取，先找能凑齐的三颗' : '优先凑齐三个，留出空位'
  label(ctx, game.message || (won ? '清盘成功！' : lost ? tip : game.stage === 1 ? '连续点选三个相同水果，清空果盘' : tip), width/2, top + 61, 14, '#655749', 'center', '700')
  if (won && !game.motions.length) label(ctx, game.stage === 1 ? '练习完成！' : '两关全部通关！', width/2, top + 162, 20, '#923F32', 'center', '700')
}

export function drawHellTile(ctx, b) {
  const { x, y, w, tile, covered } = b
  const type = tile ? tile.type : b.type
  const hiddenCenter = covered && tile.above.some(t =>
    t.present && Math.abs(t.x - tile.x) < .5 && Math.abs(t.y - tile.y) < .5)
  card(ctx, x+1, y+1, w-2, w-2, 10, b.slot ? '#EBD6C3' : covered ? '#BEB39C' : '#CEAB84')
  card(ctx, x+2, y+2, w-4, w-6, 9, b.slot ? '#FFF2DB' : covered ? '#E8DECB' : '#FFFFFF')
  if (type !== undefined && !hiddenCenter) drawFruit(ctx, type, x+w/2, y+w/2, w*.92)
  if (covered) card(ctx, x+1, y+1, w-2, w-2, 10, 'rgba(40,54,58,.36)')
}

export const FLIGHT = 120
export const BURST = 150

export function drawMotion(ctx, motions, buttons) {
  const slot = buttons.find(b => b.slot)
  const size = slot.w
  const y = slot.y + size / 2
  for (const m of motions) {
    const t = Math.min(1, m.elapsed / FLIGHT)
    const ease = 1 - (1 - t) ** 2
    const end = slot.x + (m.index + .5) * size
    if (t < 1) {
      const x = m.x + (end - m.x) * ease
      const fy = m.y + (y - m.y) * ease - 36 * Math.sin(Math.PI * t)
      drawFruit(ctx, m.type, x, fy, size * (.92 + .15 * Math.sin(Math.PI * t)))
    }
    if (!m.match) continue
    const pop = Math.max(0, (m.elapsed - FLIGHT) / BURST)
    for (let i = 0; i < 3; i++) {
      if (!pop && motions.some(f => f.group === m.group && f.index === m.index - i && f.elapsed < FLIGHT)) continue
      const x = end - i * size
      const scale = (1 - pop) * (1 + 1.4 * Math.sin(Math.PI * pop))
      drawFruit(ctx, m.type, x, y, size * .92 * scale)
      if (!pop) continue
      ctx.fillStyle = '#EEA529'
      for (let n = 0; n < 8; n++) {
        const angle = n * Math.PI / 4
        const r = size * (.26 + pop * .48)
        ctx.beginPath()
        ctx.arc(x + r * Math.cos(angle), y + r * Math.sin(angle), 3 * (1 - pop), 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}
