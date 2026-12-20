import type { Template } from '../ranking'
/** 模板决定原画、标题和行配色；榜单 ID 不参与场景选择。 */
export type Scene = (typeof scenes)[Template]
export const specs: Record<Scene, [string, string, string, number, number, string[]]> = {
  pier: ['#07334a', '#00687b', '#347482', 2200, 370, ['#e29107', '#758ba2', '#b65c29']],
  observatory: ['#fff9eb', '#ffda89', '#c3cff9', 2240, 339, ['#e8a328', '#8393b0', '#cc8251']],
  grove: ['#163e2e', '#86501b', '#4e673d', 2460, 398, ['#39764d', '#d69a34', '#b76943']],
  trending: ['#192e43', '#a0321a', '#454761', 2360, 350, ['#b43720', '#ae5116', '#14626c']],
  stars: ['#102d5b', '#18529a', '#3d5481', 2320, 350, ['#a26911', '#57739b', '#a76135']],
  dev: ['#522a1d', '#963b14', '#724331', 2340, 400, ['#a13415', '#b6551c', '#855024']],
  cloud: ['#103b63', '#076390', '#365c7e', 2320, 392, ['#bd412e', '#1374ad', '#217776']],
  host: ['#143f38', '#12655b', '#38594f', 2460, 380, ['#216659', '#368171', '#516c45']],
  code: ['#29204f', '#60379b', '#56477b', 2380, 408, ['#7043a2', '#5352a4', '#31608e']],
  office: ['#54223a', '#972b4c', '#7a4960', 2340, 375, ['#bd4261', '#a35468', '#ad5c41']],
}

export const scenes = {
  launch: 'trending',
  paper: 'stars',
  cosmos: 'observatory',
  forest: 'grove',
  ocean: 'pier',
  amber: 'dev',
  cloud: 'cloud',
  host: 'host',
  code: 'code',
  office: 'office',
} as const

export function sceneUrl(id: Scene) {
  const file = ['grove', 'pier', 'observatory'].includes(id) ? id : 'scene-' + id
  return '/ranking-art/github-' + file + '.png?v=20261215'
}
