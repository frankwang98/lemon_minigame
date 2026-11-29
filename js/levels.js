// src/levels.js
export const LEVELS = [
  { id: 1, target: { score: 850 }, moves: 24 },
  { id: 2, target: { score: 900 }, moves: 30 },
  { id: 3, target: { collect: { type: 0, count: 30 } }, moves: 35 },
  { id: 4, target: { score: 1500 }, moves: 40 },
  { id: 5, target: { score: 1800 }, moves: 45 },
  { id: 6, target: { score: 2200 }, moves: 50 },
  { id: 7, target: { collect: { type: 0, count: 55 } }, moves: 55 },
  { id: 8, target: { score: 2800 }, moves: 60 },
  { id: 9, target: { score: 3100 }, moves: 65 },
  { id: 10, target: { score: 3500 }, moves: 70 }
]

// Ice is fixed beneath fruit: a hit removes one layer; it does not block swaps or gravity.
const iceCells = (cells, layers = 1) => cells.map(([row, col]) => ({ row, col, layers }))
const corners = [[1, 1], [1, 5], [5, 1], [5, 5]]
const center = [[2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [3, 4], [4, 2], [4, 3], [4, 4]]
const edges = [[0, 1], [0, 3], [0, 5], [6, 1], [6, 3], [6, 5], [2, 0], [4, 0], [2, 6], [4, 6]]
const cross = [[1, 3], [2, 3], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [4, 3], [5, 3]]

const shapes = {
  heart: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
  diamond: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  wings: ['##...##', '###.###', '#######', '.#####.', '#######', '###.###', '##...##'],
  ring: ['.#####.', '#######', '###.###', '##...##', '###.###', '#######', '.#####.'],
  orchard: ['###.###', '###.###', '#######', '#######', '#######', '###.###', '###.###']
}

export const CHAPTER_SIZE = 10
export const FRUIT_NAMES = ['柠檬', '橙子', '梨', '草莓', '葡萄']
export const WECHAT_CHAPTERS = [
  { title: '初识果园', tip: '滑动凑三连，留意本关是得分还是收集目标。' },
  { title: '条纹与薄冰', tip: '用四连制造条纹，扫过冰格。双层冰要命中两次。' },
  { title: '果园挑战', tip: '先处理边缘和角落的冰，再补齐分数或柠檬。' },
  { title: '异形初探', tip: '空格隔断三连，水果沿同列落到可用格。' },
  { title: '异形考验', tip: '条纹能跨过缺口，优先清除难触及的冰格。' },
  { title: '条纹航线', tip: '预置条纹可通过三连触发，横向和纵向要对准冰格。' },
  { title: '果篮采摘', tip: '本章会轮换收集水果，先看目标再选择交换。' },
  { title: '双霜山谷', tip: '双层冰要重复命中，用条纹覆盖分散的冰格。' },
  { title: '双线协作', tip: '同时推进两项任务，留意更难完成的那一项。' },
  { title: '果园庆典', tip: '在不同棋盘上综合使用连锁、条纹和道具。' }
]

// Targeted adjustments to chapter openings, difficulty dips and chapter finals.
const pacing = {
  1: { moves: 23 },
  10: { title: '果园小考', moves: 21, lemonTypes: 5, ice: iceCells(corners), target: { collect: { type: 0, count: 21 }, ice: true } },
  11: { moves: 32 },
  19: { title: '薄冰双线', moves: 27, ice: iceCells(corners, 2), target: { score: 950, ice: true } },
  20: { moves: 26, ice: iceCells([...corners, ...center], 2) },
  21: { moves: 35 },
  24: { title: '果园边线', moves: 30, lemonTypes: 5, ice: iceCells(edges.slice(0, 6)), target: { score: 1050, ice: true } },
  30: { moves: 30 },
  31: { moves: 30, target: { score: 650 } },
  39: { target: { collect: { type: 0, count: 22 }, ice: true }, ice: iceCells([[2,2],[2,4],[4,2],[4,4]]) },
  40: { title: '双瓣冰关', moves: 25, lemonTypes: 5, ice: iceCells(corners, 2), target: { score: 1200, ice: true } },
  41: { moves: 34, target: { ice: true }, ice: iceCells([[1,1],[1,5]]) },
  45: { ice: iceCells(corners), target: { collect: { type: 0, count: 23 }, ice: true } },
  50: { moves: 29 },
  51: { moves: 32 },
  59: { title: '逆风航线', moves: 29, ice: iceCells(corners, 2), target: { score: 1100, ice: true } },
  60: { moves: 28, ice: iceCells([[3,0],[3,6],[1,3],[5,3],[0,5],[6,1]], 2) },
  61: { moves: 32, target: { collect: { type: 1, count: 15 } } },
  69: { title: '葡萄冰篮', moves: 29, ice: iceCells(corners), target: { collect: { type: 4, count: 23 }, ice: true } },
  70: { moves: 28, ice: iceCells([[2,2],[4,4],[1,3],[5,3]], 2), target: { collect: { type: 4, count: 25 }, ice: true } },
  71: { moves: 34 },
  78: { title: '暖阳融霜', moves: 31, ice: iceCells([[0,2],[0,4],[1,1],[1,5],[5,3]], 2), target: { ice: true } },
  80: { moves: 29 },
  81: { moves: 34, target: { collect: { type: 0, count: 18 }, ice: true } },
  88: { title: '双目标果径', moves: 31, ice: iceCells([[2,2],[4,4],[1,3],[5,3]], 2), target: { collect: { type: 0, count: 22 }, ice: true } },
  90: { moves: 29 },
}

export const WECHAT_LEVELS = [
  { title: '第一口柠檬', lemonTypes: 4, target: { score: 300 }, moves: 18, tip: '滑动交换相邻水果，三个相同即可消除。' },
  { title: '顺势而下', lemonTypes: 4, target: { score: 800 }, moves: 20, tip: '下落后会自动连锁，只扣最初交换的一步。' },
  { title: '收集小任务', tutorial: 'collection', lemonTypes: 4, target: { collect: { type: 0, count: 20 } }, moves: 22, tip: '这次只收集柠檬，优先寻找黄色水果。' },
  { title: '五色果篮', lemonTypes: 5, target: { score: 800 }, moves: 24, tip: '葡萄加入果篮，多观察一步再交换。' },
  { title: '有备而来', lemonTypes: 5, target: { collect: { type: 0, count: 24 } }, moves: 24, tip: '重排、爆破、换位每关各一次，留给关键位置。' },
  { title: '四连的礼物', tutorial: 'stripes', lemonTypes: 4, specials: true, fourTutorial: true, target: { score: 850 }, moves: 24, tip: '四连留下条纹，可清整行。先把第3行第4列柠檬向下滑。' },
  { title: '条纹出发', lemonTypes: 5, specials: true, starterSpecials: [{ row: 3, col: 3, direction: 'row' }], target: { score: 1100 }, moves: 25, tip: '带箭头的水果参与消除，会清除整行或整列。' },
  { title: '薄冰初见', tutorial: 'ice', lemonTypes: 5, specials: true, ice: iceCells(corners), target: { ice: true }, moves: 22, tip: '消除蓝色格上的水果，即可清除下面的冰层。' },
  { title: '两件小事', tutorial: 'dual-goals', lemonTypes: 5, specials: true, ice: iceCells(corners), target: { collect: { type: 0, count: 20 }, ice: true }, moves: 26, tip: '收集柠檬和清除冰层都完成，才算过关。' },
  { title: '轻松一刻', lemonTypes: 4, specials: true, target: { score: 1200 }, moves: 26, tip: '这一关放松一下，试着主动制造四连。' },
  { title: '中央冰田', lemonTypes: 5, specials: true, ice: iceCells(center), target: { ice: true }, moves: 28, tip: '冰层集中在中央，条纹可以一次覆盖多个格子。' },
  { title: '双层薄冰', tutorial: 'double-ice', lemonTypes: 5, specials: true, ice: iceCells(corners, 2), target: { ice: true }, moves: 28, tip: '双层冰显示两道边框，每次命中只清除一层。' },
  { title: '纵向思考', lemonTypes: 5, specials: true, ice: iceCells(cross), starterSpecials: [{ row: 4, col: 3, direction: 'col' }], target: { ice: true }, moves: 29, tip: '竖向四连生成纵向条纹，消除后贯穿整列。' },
  { title: '角落收集', lemonTypes: 5, specials: true, ice: iceCells(corners), target: { collect: { type: 0, count: 18 }, ice: true }, moves: 29, tip: '先处理角落的冰层，再补齐柠檬数量。' },
  { title: '条纹小考', lemonTypes: 5, specials: true, ice: iceCells(center), target: { score: 900, ice: true }, moves: 30, tip: '清冰也会得分，用一次消除同时推进两个目标。' },
  { title: '边缘花园', lemonTypes: 5, specials: true, ice: iceCells(edges), target: { ice: true }, moves: 30, tip: '边缘更难凑齐三连，给条纹和道具留个位置。' },
  { title: '交错任务', lemonTypes: 5, specials: true, ice: iceCells(cross), target: { collect: { type: 0, count: 20 }, ice: true }, moves: 30, tip: '观察下落方向，让新的柠檬落在冰层上。' },
  { title: '冰心', lemonTypes: 5, specials: true, ice: iceCells(center, 2), target: { ice: true }, moves: 32, tip: '中央双层冰需要多次覆盖，别急着用完爆破。' },
  { title: '紫色间奏', lemonTypes: 5, specials: true, target: { score: 1100 }, moves: 28, tip: '暂时没有冰层，专注四连与连锁的配合。' },
  { title: '四角守望', lemonTypes: 5, specials: true, ice: iceCells(corners, 2), target: { collect: { type: 0, count: 22 }, ice: true }, moves: 31, tip: '双层角落是重点，用换位把条纹送到合适位置。' },
  { title: '横贯果园', lemonTypes: 5, specials: true, ice: iceCells(edges), starterSpecials: [{ row: 0, col: 3, direction: 'row' }], target: { score: 1000, ice: true }, moves: 31, tip: '已有一枚横向条纹，想好位置后再触发。' },
  { title: '纵横交汇', lemonTypes: 5, specials: true, ice: iceCells(cross, 2), target: { ice: true }, moves: 32, tip: '条纹命中另一枚条纹，也会继续触发。' },
  { title: '柠檬接力', lemonTypes: 5, specials: true, ice: iceCells(center), target: { collect: { type: 0, count: 25 }, ice: true }, moves: 32, tip: '制造连锁，让收集与清冰一起向前推进。' },
  { title: '喘口气', lemonTypes: 4, specials: true, target: { score: 1200 }, moves: 30, tip: '这一关没有冰层，享受连续消除的节奏。' },
  { title: '外圈薄霜', lemonTypes: 5, specials: true, ice: iceCells(edges, 2), target: { ice: true }, moves: 34, tip: '外圈双层冰，尽量让条纹覆盖多个目标。' },
  { title: '双区任务', lemonTypes: 5, specials: true, ice: iceCells([...corners, ...center]), target: { collect: { type: 0, count: 24 }, ice: true }, moves: 33, tip: '目标分散，先处理难消的角落，再回到中央。' },
  { title: '精准落点', lemonTypes: 5, specials: true, ice: iceCells(center, 2), target: { score: 1300, ice: true }, moves: 33, tip: '条纹跟随水果下落，触发前留意它的新位置。' },
  { title: '穿针引线', lemonTypes: 5, specials: true, ice: iceCells([...corners, ...cross]), target: { collect: { type: 0, count: 28 }, ice: true }, moves: 34, tip: '换位不受相邻限制，可用来连接一条关键四连。' },
  { title: '最后的准备', lemonTypes: 5, specials: true, ice: iceCells(cross, 2), target: { score: 1450, ice: true }, moves: 34, tip: '两项目标都完成才能过关，别只盯着分数。' },
  { title: '柠檬大丰收', lemonTypes: 5, specials: true, ice: iceCells([...edges, ...center]), target: { collect: { type: 0, count: 30 }, ice: true }, moves: 36, tip: '综合运用条纹、连锁与道具，完成最后的丰收。' },
  ...[
    ['心动开场','heart',26,800],
    ['两翼齐飞','wings',28,1000],
    ['菱形果核','diamond',28,900],
    ['环形小径','ring',28,1100],
    ['双瓣果园','orchard',29,1200],
    ['爱心薄冰','heart',31,0,[[0,1],[0,5],[4,1],[4,5]]],
    ['翼尖霜花','wings',32,0,[[0,1],[0,5],[6,1],[6,5]]],
    ['菱心收获','diamond',29,0,null,20],
    ['绕环采摘','ring',30,0,null,22],
    ['果园午休','orchard',26,900],
    ['爱心接力','heart',32,0,[[1,1],[1,5],[5,2],[5,4]],20],
    ['飞翼接力','wings',32,1100,[[0,0],[0,6],[6,0],[6,6]]],
    ['菱角微霜','diamond',33,0,[[1,3],[3,1],[3,5],[5,3]]],
    ['中空冰环','ring',34,0,[[2,2],[2,4],[4,2],[4,4]],22],
    ['双园采摘','orchard',32,0,null,25],
    ['心尖双霜','heart',35,0,[[2,1],[2,5],[5,3]],0,2],
    ['双翼破冰','wings',35,0,[[1,1],[1,5],[5,1],[5,5]],0,2],
    ['菱光交错','diamond',35,1200,[[2,2],[2,4],[4,2],[4,4]],0,2],
    ['环绕丰收','ring',36,0,[[1,3],[3,1],[3,5],[5,3]],24,2],
    ['果园心愿','heart',36,0,[[0,2],[0,4],[3,1],[3,5],[5,3]],26,2]
  ].map(([title, shape, moves, score, ice, collect, layers], index) => ({
    title, moves, lemonTypes: [0, 2, 9].includes(index) ? 4 : 5,
    specials: true, mask: shapes[shape], ice: ice ? iceCells(ice, layers) : [],
    target: { ...(score && { score }), ...(ice && { ice: true }),
      ...(collect && { collect: { type: 0, count: collect } }) },
    ...(index === 0 && { tutorial: 'shaped-board' }),
    tip: '空格不可交换。水果沿本列落到可用格，条纹仍可扫过空格。'
  })),
  // New chapters reuse the proven scoring, collection, stripe and ice rules.
  ...[
    ['跨环横扫','ring',28,0,[[3,0],[3,6]],0,0,1,[3,1,'row']],
    ['心尖航线','heart',28,0,[[6,3],[1,3]],0,0,1,[2,3,'col']],
    ['双翼信号','wings',29,0,[[2,0],[2,6]],0,0,1,[2,3,'row']],
    ['菱形贯穿','diamond',29,0,[[0,3],[6,3]],0,0,1,[3,3,'col']],
    ['双园交汇','orchard',30,1000,[[0,2],[6,2]],0,0,1,[3,2,'col']],
    ['环岸巡游','ring',30,0,[[1,0],[5,6],[3,1]]],
    ['回旋心路','heart',30,0,[[0,1],[4,5],[5,3]]],
    ['翼梢穿行','wings',31,0,[[0,0],[6,6],[4,3]]],
    ['午后顺风','orchard',27,1050],
    ['航线终点','ring',33,1250,[[3,0],[3,6],[1,3],[5,3]],0,0,1,[1,3,'row']],
    ['橙香开篮','heart',28,0,null,1,19],
    ['梨园小径','orchard',29,0,null,2,21],
    ['草莓双翼','wings',29,0,null,3,20],
    ['葡萄果核','diamond',30,0,null,4,20],
    ['环畔柠檬','ring',29,0,null,0,23],
    ['橙香薄霜','heart',31,0,[[1,1],[4,5]],1,21],
    ['梨与冰花','wings',31,0,[[2,0],[4,6]],2,21],
    ['莓果回环','ring',31,0,[[1,3],[5,3]],3,22],
    ['采摘小憩','orchard',27,0,null,4,18],
    ['满篮葡萄','diamond',32,0,[[2,2],[4,4]],4,24],
    ['山谷初雪','diamond',31,0,[[2,2],[4,4]],0,0,2],
    ['左右寒星','wings',32,0,[[1,1],[5,5]],0,0,2],
    ['心瓣结霜','heart',32,0,[[0,2],[0,4],[5,3]],0,0,2],
    ['外环霜带','ring',33,0,[[1,1],[5,5],[3,6]],0,0,2],
    ['双园晨霜','orchard',33,0,[[0,1],[6,5],[3,3]],0,0,2],
    ['菱心冰网','diamond',33,0,[[1,3],[3,1],[3,5],[5,3]],0,0,2],
    ['雪翼回声','wings',34,0,[[2,0],[2,6],[4,0],[4,6]],0,0,2,[2,3,'row']],
    ['暖阳间奏','heart',28,1150],
    ['深环破冰','ring',35,0,[[3,0],[3,6],[1,3],[5,3]],0,0,2],
    ['融雪时刻','orchard',36,1300,[[0,2],[0,4],[6,2],[6,4]],0,0,2],
    ['两线起步','heart',32,0,[[1,2],[4,4]],0,23],
    ['橙翼融霜','wings',33,0,[[2,0],[4,6],[3,3]],1,23],
    ['梨香双瓣','orchard',33,0,[[0,2],[6,4],[3,3]],2,23],
    ['分数与雪','diamond',33,1350,[[2,2],[4,4],[5,3]]],
    ['环岛莓果','ring',34,0,[[1,3],[3,5],[5,3]],3,24],
    ['葡萄冰心','heart',34,0,[[1,1],[1,5],[5,3]],4,24,2],
    ['翼上连击','wings',35,1450,[[2,0],[4,6],[3,3]],0,0,2],
    ['纯果小径','diamond',28,0,null,0,22],
    ['环湖双任务','ring',35,0,[[3,0],[3,6],[5,3]],1,25,2],
    ['双线合流','orchard',36,1500,[[0,2],[0,4],[6,2],[6,4]],0,0,2],
    ['庆典开场','heart',30,0,[[2,2],[2,4]],0,12],
    ['心瓣采摘','heart',29,0,[[2,2],[2,4],[4,3]],0,14],
    ['霜花初绽','heart',28,0,[[2,2],[2,4],[4,3],[1,3]],0,15],
    ['双翼霜线','heart',27,0,[[2,2],[2,4],[4,3],[1,3],[3,1],[3,5]],0,16],
    ['层冰回响','heart',26,0,[[2,2],[2,4],[4,3],[1,3],[3,1],[3,5]],0,17,2],
    ['两瓣封霜','heart',25,0,[[2,2],[2,4],[4,3],[1,3],[3,1],[3,5],[0,2],[0,4]],0,18,2],
    ['通往心尖','heart',24,0,[[2,2],[2,4],[4,3],[1,3],[3,1],[3,5],[0,2],[0,4],[5,3]],0,19,2],
    ['尖角试炼','heart',23,0,[[2,2],[2,4],[4,3],[1,3],[3,1],[3,5],[0,2],[0,4],[5,3],[6,3]],0,20,2],
    ['最后两步棋','heart',22,0,[[2,2],[2,4],[4,3],[1,3],[3,1],[3,5],[0,2],[0,4],[5,3],[6,3],[1,5]],0,22,2],
    ['百关丰收','heart',21,0,[[2,2],[2,4],[4,3],[1,3],[3,1],[3,5],[0,2],[0,4],[5,3],[6,3],[1,5],[1,1]],0,24,2]
  ].map(([title, shape, moves, score, ice, fruit, count, layers, stripe]) => ({
    title, moves, lemonTypes: 5, specials: true, mask: shapes[shape],
    ice: ice ? iceCells(ice, layers) : [],
    starterSpecials: stripe ? [{ row: stripe[0], col: stripe[1], direction: stripe[2] }] : [],
    target: { ...(score && { score }), ...(ice && { ice: true }),
      ...(count && { collect: { type: fruit, count } }) }
  }))
].map((base, index) => {
  const level = { ...base, ...pacing[index + 1] }
  const chapter = WECHAT_CHAPTERS[Math.floor(index / CHAPTER_SIZE)]
  if (index % CHAPTER_SIZE !== 0) return { ...level, id: index + 1, chapter: chapter.title }
  return { ...level, id: index + 1, chapter: chapter.title,
    tutorial: level.tutorial || `chapter-${index / CHAPTER_SIZE + 1}`, tip: chapter.tip }
})
