import './js/main'

wx.showShareMenu({
  menus: ['shareAppMessage', 'shareTimeline']
})

wx.onShareAppMessage(() => ({
  title: '柠檬大消除｜100 关水果三消，来试试爱心棋盘！',
  imageUrl: 'images/share-cover.png',
  query: 'from=share'
}))

wx.onShareTimeline(() => ({
  title: '柠檬大消除｜从初识果园到百关丰收',
  imageUrl: 'images/share-cover.png'
}))
