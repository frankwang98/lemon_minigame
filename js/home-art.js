import { drawFruit } from './fruit-art.js'
import { card, label } from './presentation.js'

const ink = '#183F35'
const paper = '#FAF6E9'

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

function leaf(ctx, x, y, angle, size, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(size, size)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(27, -38, 69, -28, 109, 1)
  ctx.bezierCurveTo(68, 13, 42, 43, 0, 0)
  ctx.fill()
  ctx.strokeStyle = '#E3DD9E'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(40, -5, 93, 0)
  ctx.stroke()
  ctx.restore()
}

function lemon(ctx) {
  ctx.beginPath()
  ctx.moveTo(-74, 0)
  ctx.bezierCurveTo(-67, -12, -68, -8, -58, -25)
  ctx.bezierCurveTo(-33, -71, 37, -66, 61, -14)
  ctx.bezierCurveTo(67, -5, 82, -9, 75, 6)
  ctx.bezierCurveTo(56, 14, 59, 51, 3, 56)
  ctx.bezierCurveTo(-51, 60, -56, 19, -74, 9)
  ctx.closePath()
  ctx.fillStyle = '#F8C632'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-63, 17)
  ctx.bezierCurveTo(-20, 59, 43, 35, 65, 9)
  ctx.bezierCurveTo(42, 72, -38, 72, -63, 17)
  ctx.fillStyle = '#EBA623'
  ctx.fill()
  for (let i = 0; i < 36; i++) {
    const x = (i * 37 % 95) - 47
    circle(ctx, x, (i * 17 % 29) - 32 + x*x / 150, i % 3 * .45 + .7, '#FFE174')
  }
}

function slice(ctx) {
  circle(ctx, 0, 0, 49, '#E9A822')
  circle(ctx, 0, 0, 45, '#FFF4CA')
  for (let i = 0; i < 9; i++) {
    ctx.rotate(Math.PI * 2 / 9)
    ctx.beginPath()
    ctx.moveTo(6, 0)
    ctx.arc(0, 0, 40, -.31, .31)
    ctx.closePath()
    ctx.fillStyle = i % 2 ? '#F6BA2C' : '#FFD04F'
    ctx.fill()
    for (let j = 0; j < 3; j++) circle(ctx, 24 + j * 5, j - 3, 1.3, '#FFE58F')
  }
}

export function drawHome(ctx, { width, height, top, home }, now) {
  const space = home.modeY - top
  const t = now / 1000
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.translate(width/2, top + space * .6)
  const scale = Math.min(width / 350, space / 333, 1.55)
  ctx.scale(scale, scale)
  // Stagger the fruit around the branch, leaving the title and controls clear.
  for (const [type, x, y, size, phase] of [
    [1, -106, -83, 49, 0], [4, 45, -82, 48, 2], [3, -67, 83, 56, 4],
    [5, 132, 58, 36, 1], [5, -25, 99, 26, 3]
  ]) {
    ctx.save()
    ctx.translate(x + 3 * Math.cos(t + phase), y + 5 * Math.sin(t * 1.45 + phase))
    ctx.rotate(.19 * Math.sin(t * 1.2 + phase))
    drawFruit(ctx, type, 0, 0, size)
    ctx.restore()
  }
  ctx.rotate(.022 * Math.sin(t * 1.6))
  leaf(ctx, -32, -34, -2.9, 1.12, '#1D5745')
  leaf(ctx, -33, -38, -2.36, .75, '#699053')
  leaf(ctx, 35, -20, -.47, 1.13, '#2A614A')
  leaf(ctx, 68, 6, .31, .82, '#88A04C')
  leaf(ctx, -29, 38, 2.87, 1.02, '#567F49')
  ctx.save()
  ctx.translate(-28, 0)
  ctx.rotate(-.51)
  lemon(ctx)
  ctx.restore()
  ctx.save()
  ctx.translate(58, 37 + Math.sin(t * 1.6) * 2)
  ctx.rotate(.06 * Math.sin(t))
  slice(ctx)
  ctx.restore()
  for (const [x,y] of [[-100,-21],[-116,-5],[83,-37]]) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4
      circle(ctx, x + Math.cos(a)*7, y + Math.sin(a)*7, 5.5, '#FFFEF4')
    }
    circle(ctx, x, y, 4, '#D99326')
  }
  ctx.restore()
  ctx.save()
  ctx.font = 'bold ' + Math.min(48, width / 7, space * .174) + 'px "Songti SC", "Noto Serif CJK SC", serif'
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('柠檬大消除', width/2, top + space * .145)
  ctx.restore()
}

export function drawMode(ctx, b) {
  const { x, y, w, h, text, sub } = b
  const main = b.id === 'selectCampaign'
  const daily = b.id === 'openDaily'
  const color = main ? paper : daily ? '#674412' : '#812F31'
  const background = main ? ink : daily ? '#F7D779' : '#F2B5A2'
  const cy = y + h/2
  card(ctx, x, y + 4, w, h - 8, 15, background)
  label(ctx, text, x + 17, cy, w < 300 ? 18 : 20, color, 'left', '700')
  label(ctx, sub, x + w - 43, cy, w < 300 ? 12 : 13, main ? '#F9DA81' : color, 'right')
  ctx.beginPath()
  ctx.moveTo(x + w - 25, cy - 5)
  ctx.lineTo(x + w - 20, cy)
  ctx.lineTo(x + w - 25, cy + 5)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.stroke()
}
