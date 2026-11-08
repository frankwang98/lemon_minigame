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
  { title: '柠檬大丰收', lemonTypes: 5, specials: true, ice: iceCells([...edges, ...center]), target: { collect: { type: 0, count: 30 }, ice: true }, moves: 36, tip: '综合运用条纹、连锁与道具，完成最后的丰收。' }
].map((level, index) => ({ ...level, id: index + 1,
  chapter: index < 5 ? '初识果园' : index < 15 ? '条纹与薄冰' : '果园挑战' }))
