// Version 1: these seven templates and the certified seeds are a stable contract.
// Keep v1 unchanged when introducing another challenge pool/version.
const ice = (cells, layers = 1) => cells.map(([row, col]) => ({ row, col, layers }))
const heart = ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...']
const ring = ['.#####.', '#######', '###.###', '##...##', '###.###', '#######', '.#####.']
const orchard = ['###.###', '###.###', '#######', '#######', '#######', '###.###', '###.###']
const corners = [[1,1],[1,5],[5,1],[5,5]]

// Monday through Sunday. Difficulty depends on both layout and move budget.
export const DAILY_TEMPLATES = [
  { title: '柠檬采摘', difficulty: '简单', moves: 24, target: { collect: { type: 0, count: 20 } } },
  { title: '果园得分', difficulty: '简单', moves: 22, target: { score: 1100 } },
  { title: '薄冰清理', difficulty: '中等', moves: 25, ice: ice(corners), target: { ice: true } },
  { title: '条纹航线', difficulty: '中等', moves: 25, mask: ring, ice: ice([[3,0],[3,6],[1,3],[5,3]]), starterSpecials: [{ row: 3, col: 1, direction: 'row' }], target: { ice: true } },
  { title: '心形果篮', difficulty: '中等', moves: 25, mask: heart, target: { collect: { type: 3, count: 23 } } },
  { title: '双霜果园', difficulty: '困难', moves: 23, mask: orchard, ice: ice([[1,1],[1,5],[5,1],[5,5]], 2), target: { collect: { type: 1, count: 22 }, ice: true } },
  { title: '周末丰收', difficulty: '困难', moves: 22, mask: heart, ice: ice([[2,2],[2,4],[3,1],[3,5],[4,3],[5,3]], 2), target: { collect: { type: 0, count: 24 }, ice: true } }
].map(level => ({ lemonTypes: 5, specials: true, ...level }))

// Ten certified seeds per theme. See tests/daily-proofs.json for winning sequences.
export const DAILY_SEEDS = [
  [
    10001,
    10002,
    10003,
    10004,
    10005,
    10006,
    10007,
    10008,
    10009,
    10010
  ],
  [
    20001,
    20002,
    20003,
    20004,
    20005,
    20006,
    20007,
    20008,
    20009,
    20010
  ],
  [
    30001,
    30002,
    30003,
    30004,
    30005,
    30006,
    30007,
    30008,
    30009,
    30010
  ],
  [
    40001,
    40002,
    40003,
    40005,
    40006,
    40007,
    40008,
    40009,
    40010,
    40011
  ],
  [
    50001,
    50002,
    50003,
    50004,
    50006,
    50007,
    50008,
    50009,
    50010,
    50011
  ],
  [
    60004,
    60005,
    60008,
    60010,
    60011,
    60012,
    60013,
    60016,
    60017,
    60018
  ],
  [
    70001,
    70003,
    70004,
    70007,
    70010,
    70013,
    70015,
    70016,
    70018,
    70019
  ]
]
