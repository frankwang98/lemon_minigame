const key = cell => `${cell.row},${cell.col}`

// Build one immutable resolution plan; effects never depend on animation timing.
export function planMatch(board, specials, groups, preferred = []) {
  const hits = new Map()
  groups.forEach(group => group.cells.forEach(cell => hits.set(key(cell), cell)))
  const activated = new Set()
  const queue = [...hits.values()]
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]
    const id = key(cell)
    const special = specials[cell.row][cell.col]
    if (!special || activated.has(id)) continue
    activated.add(id)
    const add = (row, col) => {
      if (board[row][col] === null) return
      const next = { row, col }, nextKey = key(next)
      if (!hits.has(nextKey)) { hits.set(nextKey, next); queue.push(next) }
    }
    if (special === 'row' || special === 'cross') for (let col = 0; col < board[0].length; col++) add(cell.row, col)
    if (special === 'col' || special === 'cross') for (let row = 0; row < board.length; row++) add(row, cell.col)
  }
  const creations = new Map()
  for (const group of groups) {
    if (group.cells.length < 4) continue
    // Existing stripes activate instead of creating another stripe in the same match.
    if (group.cells.some(cell => specials[cell.row][cell.col])) continue
    const cell = preferred.find(p => group.cells.some(c => key(c) === key(p))) || group.cells[Math.floor(group.cells.length / 2)]
    // An activated stripe passing through this cell takes precedence over creation.
    const blasted = [...activated].some(id => {
      const [row, col] = id.split(',').map(Number)
      const special = specials[row][col]
      return ((special === 'row' || special === 'cross') && row === cell.row) ||
        ((special === 'col' || special === 'cross') && col === cell.col)
    })
    if (blasted) continue
    const existing = creations.get(key(cell))
    creations.set(key(cell), { ...cell, special: existing && existing.special !== group.direction ? 'cross' : group.direction })
  }
  const blasts = [...activated].map(id => {
    const [row, col] = id.split(',').map(Number)
    return { row, col, direction: specials[row][col] }
  })
  return { blasts, hits: [...hits.values()], clears: [...hits.values()].filter(cell => !creations.has(key(cell))), creations: [...creations.values()] }
}
