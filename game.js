import './js/main';


wx.showShareMenu({
  menus: ['shareAppMessage', 'shareTimeline']
})

wx.onShareAppMessage(function () {
  return {
    title: '快来玩这个小游戏！',        // 分享标题
    imageUrl: 'images/lemon1.png',    // 分享图片，建议比例5:4
    query: 'from=share'              // 携带的参数
  }
})

wx.onShareTimeline(function () {
  return {
    title: '快来一起挑战高分！',
    imageUrl: 'images/lemon1.png'
  }
})

function onShareButtonClick() {
  wx.shareAppMessage({
    title: '来一起挑战柠檬大消除！',
    imageUrl: 'images/lemon1.png'
  })
}