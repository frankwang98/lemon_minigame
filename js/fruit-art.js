// Native Canvas artwork: shared scale and shading, distinct silhouettes without font/image dependencies.
export function drawFruit(ctx, type, x, y, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 100, size / 100)
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  const fill = color => { ctx.fillStyle = color; ctx.fill() }
  const leaf = (lx, ly, angle = 0) => {
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(angle)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-3, -15, 17, -19, 20, -15)
    ctx.bezierCurveTo(19, -2, 6, 1, 0, 0)
    fill('#4A9254')
    ctx.restore()
  }
  ctx.beginPath()
  ctx.fillStyle = 'rgba(44,70,39,.10)'
  ctx.save()
  ctx.translate(0, 35)
  ctx.scale(1, .22)
  ctx.arc(0, 0, 30, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  if (type === 0) {
    ctx.beginPath()
    ctx.moveTo(-38, -4)
    ctx.bezierCurveTo(-34, -31, 18, -40, 34, -17)
    ctx.quadraticCurveTo(49, -13, 37, -3)
    ctx.bezierCurveTo(34, 27, -14, 38, -33, 16)
    ctx.quadraticCurveTo(-49, 11, -38, -4)
    fill('#F1C844')
    ctx.strokeStyle = '#C89A28'; ctx.stroke()
    leaf(8, -28, -.25)
  } else if (type === 1) {
    ctx.beginPath(); ctx.arc(0, 3, 33, 0, Math.PI * 2)
    fill('#F29B3E'); ctx.strokeStyle = '#D8792D'; ctx.stroke()
    leaf(1, -26, .2)
    ctx.fillStyle = '#D98531'
    for (const [px, py] of [[12, 18], [21, 9], [5, 24]]) {
      ctx.beginPath(); ctx.arc(px, py, 1.5, 0, Math.PI * 2); ctx.fill()
    }
  } else if (type === 2) {
    ctx.beginPath(); ctx.moveTo(0, -31)
    ctx.bezierCurveTo(16, -31, 13, -11, 25, 2)
    ctx.bezierCurveTo(45, 26, 20, 40, 0, 36)
    ctx.bezierCurveTo(-31, 41, -43, 22, -23, 0)
    ctx.bezierCurveTo(-11, -15, -16, -31, 0, -31)
    fill('#9DBB4D'); ctx.strokeStyle = '#7F9D3F'; ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(4, -42)
    ctx.strokeStyle = '#86633F'; ctx.lineWidth = 4; ctx.stroke()
    leaf(3, -32, .4)
  } else if (type === 3) {
    ctx.beginPath(); ctx.moveTo(0, 39)
    ctx.bezierCurveTo(-9, 35, -37, 2, -31, -16)
    ctx.bezierCurveTo(-27, -33, -8, -31, 0, -24)
    ctx.bezierCurveTo(12, -34, 34, -26, 33, -9)
    ctx.bezierCurveTo(34, 7, 12, 32, 0, 39)
    fill('#DF6361'); ctx.strokeStyle = '#BE4B4C'; ctx.stroke()
    ctx.beginPath(); ctx.moveTo(-20, -28); ctx.lineTo(-9, -14)
    ctx.lineTo(0, -24); ctx.lineTo(12, -13); ctx.lineTo(23, -28); ctx.closePath()
    fill('#4A9254')
    ctx.fillStyle = '#FFE0A3'
    for (const [px, py] of [[-18, -5], [6, -5], [22, 1], [-9, 9], [10, 16], [0, 28]]) {
      ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill()
    }
  } else if (type === 6) {
    for (const [radius, color] of [[42, '#286B48'], [36, '#D8E799'], [32, '#E95347']]) {
      ctx.beginPath()
      ctx.moveTo(0, -30)
      ctx.arc(0, -30, radius * 1.52, .31 * Math.PI, .69 * Math.PI)
      ctx.closePath()
      fill(color)
    }
    for (const [px, py] of [[-14, 6], [0, -5], [14, 6], [0, 12]]) {
      ctx.beginPath(); ctx.arc(px, py, 2.3, 0, Math.PI * 2); fill('#462F2B')
    }
  } else if (type === 5) {
    ctx.beginPath(); ctx.arc(0, 1, 34, 0, Math.PI * 2)
    fill('#5685D5'); ctx.strokeStyle = '#34549D'; ctx.stroke()
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 7 : 15
      ctx.lineTo(7 + r * Math.cos(i * Math.PI / 5), -10 + r * Math.sin(i * Math.PI / 5))
    }
    fill('#263D80')
  } else {
    for (const [px, py, color] of [[-14,-17,'#9C7ABB'],[12,-18,'#9470B1'],[-23,2,'#9B76B7'],[0,0,'#AE8BC7'],[23,1,'#8D68AB'],[-12,20,'#9C75B9'],[12,20,'#8D68AB'],[0,36,'#9972B5']]) {
      ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); fill(color)
      ctx.strokeStyle = '#805B9B'; ctx.stroke()
    }
    leaf(1, -27, -.4)
  }
  // A small soft highlight keeps all fruit in the same visual family.
  ctx.beginPath(); ctx.arc(-13, type === 4 ? -19 : -9, 5, 0, Math.PI * 2)
  fill('rgba(255,255,255,.32)')
  ctx.restore()
}
