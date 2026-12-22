// 微信返回的是临时路径。先在本机压缩，只有点击保存才提交图片内容。
export function readAvatar(src: string) {
  return new Promise<string>((resolve, reject) => {
    const fail = () => reject(new Error('头像读取失败，请重新选择'))
    wx.compressImage({
      src,
      compressedWidth: 256,
      quality: 80,
      fail,
      success({ tempFilePath }) {
        wx.getFileSystemManager().readFile({
          filePath: tempFilePath,
          encoding: 'base64',
          fail,
          success({ data }) {
            if (data.length > 90000) reject(new Error('头像过大，请选择更小的图片'))
            else resolve(data)
          },
        })
      },
    })
  })
}

export function confirmLogout() {
  return new Promise<boolean>((resolve) => {
    wx.showModal({
      title: '退出登录',
      content: '确定退出当前账号吗？再次登录后仍可查看积分和记录。',
      confirmText: '确认退出',
      confirmColor: '#b43143',
      success: ({ confirm }) => resolve(confirm),
      fail: () => resolve(false),
    })
  })
}
