// Shared geometry keeps painting and touch targets aligned on both platforms.
export function createLayout(width, height, safeTop = 24, safeBottom = 16, options = {}) {
  const top = Math.max(18, safeTop)
  const bottom = Math.max(16, safeBottom)
  const native = !!options.native
  const contentTop = native ? Math.max(top, options.menuBottom > 0 ? options.menuBottom : top + 40) + 8 : top
  let gridY = contentTop + (native ? 126 : 162)
  let toolsY = height - bottom - (native ? 114 : 64)
  const gridSize = Math.min(width - (native ? 8 : 40), toolsY - gridY - 42, native ? 480 : 430)
  if (native) {
    // Pack the board, feedback and tools together instead of anchoring tools to the bottom.
    const spare = Math.max(0, toolsY - gridY - gridSize - 80)
    gridY += spare * .4
    toolsY = Math.min(toolsY, gridY + gridSize + 80)
  }
  const feedbackY = gridY + gridSize + 12
  const feedbackHeight = Math.min(52, toolsY - feedbackY - 12)
  const gridX = (width - gridSize) / 2
  const levelMenu = { x: 16, y: contentTop + (native ? 178 : 128), columns: 5,
    stepX: (width - 24) / 5,
    stepY: native ? Math.min(76, (height - bottom - contentTop - 245) / 2) : Math.min(74, (height - bottom - contentTop - 142) / 6),
    closeY: height - bottom - 44 }
  const modeHeight = Math.min(76, (height - bottom - contentTop) * .112)
  const levelTop = contentTop + 116
  const closeY = height - bottom - 44
  const home = { modeY: closeY - modeHeight * 3 - 16, modeHeight, levelY: levelTop,
    levelStepX: (width - 28) / 10,
    levelStepY: Math.min(48, (closeY - levelTop - 12) / 10),
    closeY }
  const exitWidth = Math.min(300, width - 48)
  const exitPanel = { x: (width - exitWidth) / 2, y: (height + contentTop - bottom - 156) / 2, w: exitWidth, h: 156 }
  return { exitPanel, home, width, height, top: contentTop, bottom, native, gridSize, gridX, gridY,
    cellSize: gridSize / 7, toolsY, feedbackY, feedbackHeight, levelMenu,
    panel: { x: 24, y: Math.max(contentTop + 64, height / 2 - (native ? 150 : 125)), w: width - 48, h: native ? 300 : 250 } }

}

export function card(ctx, x, y, w, h, radius, color) {
  const r = Math.min(radius, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.fillStyle = color
  ctx.fill()
}

export function label(ctx, value, x, y, size = 16, color = '#233F35', align = 'left', weight = '500') {
  ctx.font = `${weight} ${size}px sans-serif`
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(String(value), x, y)
}
