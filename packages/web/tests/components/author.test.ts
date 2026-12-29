// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import { describe, expect, vi, test, beforeEach } from 'vitest'
import { queuePostFlushCb, ref } from 'vue'
import * as webgl from '@/views/author/useWebGL'
import { createSurface } from '@/views/author/headSurface'
import { mountToy } from '@/views/author/toy'
import { play } from '@/views/author/actor/director'
import { setupWeb, stubDialogs, mountLogic } from '../setup'
import { config } from '../fixtures/portal'
import { useSiteStore } from '@/stores/site'
import AuthorView from '@/views/author/AuthorView.vue'
import { profile, notes } from '@/views/author/profile'
import Figure from '@/views/author/Figure.vue'
import Portrait from '@/views/author/Portrait.vue'
import { poses, sample, type Chapter } from '@/views/author/choreography'
import Actor from '@/views/author/Actor.vue'
import { actor } from '@/views/author/actor/director'
import { Texture, Vector2, Vector3, Mesh, ShaderMaterial } from 'three'
import type { Scene } from 'three'

const gpu = vi.hoisted(() => ({
  render: vi.fn(),
  dispose: vi.fn(),
  setDrawingBufferSize: vi.fn(),
  isContextLost: vi.fn(),
  forceContextLoss: vi.fn(),
}))
vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: class {
    capabilities = { maxSamples: 4 }
    getPixelRatio = () => 1
    setSize = vi.fn()
    setRenderTarget = vi.fn()
    clear = vi.fn()
    setScissor = vi.fn()
    setScissorTest = vi.fn()
    setDrawingBufferSize = gpu.setDrawingBufferSize
    render = gpu.render
    dispose = gpu.dispose
    getContext = () => gpu
    forceContextLoss = gpu.forceContextLoss
  },
}))

setupWeb()
async function page(path = '/about') {
  stubDialogs()
  const pinia = createPinia()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: AuthorView }],
  })
  await router.push(path)
  const view = mount(AuthorView, { global: { plugins: [pinia, router] } })
  const click = async (selector: string) => {
    await view.get(selector).trigger('click')
    await flushPromises()
  }
  const key = async (key: string) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key }))
    await flushPromises()
  }
  return { view, router, click, key, site: useSiteStore(pinia) }
}
describe('作者主页', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const saved = profile.demo
    profile.demo = false
    return () => {
      profile.demo = saved
    }
  })
  test('预览名片和简历只打开示例，不跳转到其他账号', async () => {
    profile.demo = true
    const { view, click } = await page('/about#contact')
    for (const selector of [
      'header nav button:nth-of-type(2)',
      '.me .actions button:last-child',
      '.contact .actions button',
      '.socials button',
    ]) {
      await click(selector)
      expect(view.get('dialog').text()).toContain('示例')
      await click('dialog article button')
    }
    expect(view.find('.socials a').exists()).toBe(false)
  })
  test('异步获取站点资料后替换默认名称并关闭示例入口', async () => {
    profile.demo = true
    const { view, site } = await page('/about#contact')
    site.config = {
      ...config,
      site: {
        ...config.site,
        author: {
          ...profile,
          name: '小太阳',
          links: { ...profile.links, 知乎: 'https://example.test/posts' },
        },
      },
    }
    await flushPromises()
    expect(view.get('.sign').text()).toContain('小太阳')
    expect(document.title).toBe('小太阳 · 联系我')
    expect(view.find('.socials button').exists()).toBe(false)
    expect(view.get('.socials a').attributes('href')).toBe('https://example.test/posts')
    expect(view.get('header').text()).not.toContain('简历')
  })
  test('作品切换、文章阅读和键盘导航', async () => {
    const { view, router, click, key } = await page()
    const hash = () => router.currentRoute.value.hash
    await click('.prop.work')
    expect(hash()).toBe('#work')
    await click('.work .actions button')
    expect(view.get('.work .actions a').attributes('href')).toBe('/tools')
    await key('ArrowRight')
    expect(hash()).toBe('#notes')
    await click('.stories button')
    expect(view.get('dialog').element.open).toBe(true)
    await key('ArrowDown')
    expect(hash()).toBe('#notes')
    await click('dialog article button')
    await click('.stories button')
    await click('dialog')
    expect(view.get('dialog').element.open).toBe(false)
    await key('ArrowLeft')
    await click('.work .return')
    expect(hash()).toBe('')
    await key('ArrowUp')
    expect(hash()).toBe('#contact')
    await key('Escape')
    await key('Tab')
    await key('ArrowDown')
    expect(hash()).toBe('#work')
    await key('Home')
    await click('.hello .figure')
    await click('.me .actions button:last-child')
    expect(hash()).toBe('#work')
    await click('.arrows button')
    await click('.arrows button:last-child')
    await click('.sign')
    await click('header nav button')
    expect(hash()).toBe('#me')
    await click('footer nav button')
    expect(hash()).toBe('')
  })
  test('单次滚轮只跳一章，触屏区分侧滑与上下滚动', async () => {
    const { view, router, click } = await page('/about#other')
    await view.trigger('wheel', { deltaY: 1, ctrlKey: true })
    await view.trigger('wheel', { deltaY: 2, deltaMode: 1 })
    await view.trigger('wheel', { deltaY: 60 })
    await view.trigger('wheel', { deltaY: 120 })
    await flushPromises()
    expect(router.currentRoute.value.hash).toBe('#work')
    await view.trigger('touchstart', { touches: [] })
    await view.trigger('touchend')
    await view.trigger('touchstart', { touches: [{ clientX: 300, clientY: 15 }] })
    await view.trigger('touchend', { changedTouches: [{ clientX: 60, clientY: 20 }] })
    await flushPromises()
    expect(router.currentRoute.value.hash).toBe('#notes')
    await view.trigger('touchstart', { touches: [{ clientX: 300, clientY: 15 }] })
    await view.trigger('touchend', { changedTouches: [{ clientX: 300, clientY: 170 }] })
    expect(router.currentRoute.value.hash).toBe('#notes')
  })
  test('首页同帧只读取一次脸部位置，人物与 HELLO 字样反向移动，暂停后停止跟随', async () => {
    vi.useFakeTimers()
    const { view, click } = await page()
    await view.get('img.body').trigger('load')
    await view.get('image').trigger('load')
    const measure = vi.spyOn(view.get('.head svg').element, 'getBoundingClientRect')
    const point = (clientX: number) =>
      window.dispatchEvent(
        Object.assign(new MouseEvent('pointermove', { clientX, clientY: innerHeight / 2 }), {
          pointerType: 'mouse',
        }),
      )
    point(0)
    point(innerWidth * 0.75)
    expect(measure).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(32)
    expect(measure).toHaveBeenCalledOnce()
    expect(view.get('.drift').attributes('style')).toContain('translate(4px')
    expect(view.get('.hello-word').attributes('style')).toContain('translate(-4px')
    await click('.motion')
    point(0)
    await vi.advanceTimersByTimeAsync(32)
    expect(measure).toHaveBeenCalledOnce()
    expect(view.classes()).toContain('paused')
  })
  test('个人链接缺省时只提供主页分享，站点反馈可用时提供留言', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { view, click, site } = await page()
    await click('header nav button:last-child')
    expect(view.get('.story .socials').text()).toBe('')
    await click('.contact .actions button')
    expect(writeText).toHaveBeenCalledWith(window.location.origin + '/about')
    expect(view.get('.contact .actions').text()).toContain('已复制')
    site.config = { ...config, site: { ...config.site, feedbackTarget: 'test@example.com' } }
    await flushPromises()
    expect(view.get('.contact .actions a').attributes('href')).toBe('mailto:test@example.com')
    writeText.mockRejectedValueOnce(new Error('denied'))
    await click('.contact .actions button')
    expect(view.get('input[readonly]').element.getAttribute('aria-label')).toBe('手动复制')
  })
  test('只展示作者主动公开的渠道和简历', async () => {
    const prev = { ...profile, links: { ...profile.links } }
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    try {
      profile.links.GitHub = 'https://github.com/example'
      profile.wechat = 'demo'
      profile.resume = '/resume.pdf'
      notes[0].url = 'https://example.com/blog'
      const { view, click } = await page('/about#contact')
      expect(view.get('.socials a').attributes('href')).toBe(profile.links.GitHub)
      expect(view.get('.me .actions a').attributes('href')).toBe('/resume.pdf')
      expect(view.get('.stories a').attributes('href')).toBe(notes[0].url)
      await click('.contact .actions button')
      expect(writeText).toHaveBeenCalledWith('demo')
      expect(view.get('.contact .actions').text()).toContain('已复制')
    } finally {
      Object.assign(profile, prev)
      notes[0].url = ''
    }
  })
  test('五个章节直接展示原版渲染图，切换时不自动启动实时主角', async () => {
    const { view, key } = await page()
    for (const name of ['hello', 'work', 'notes', 'about', 'contact']) {
      const image = view.get('.portrait .body[fetchpriority="high"]')
      expect(image.attributes('src')).toContain('/art/' + name + '.webp')
      expect(image.attributes('fetchpriority')).toBe('high')
      expect(view.find('canvas').exists()).toBe(false)
      await key('ArrowRight')
    }
  })
  test('任意两章间，镜头在圆形特写内切换原画，脸部的位置和大小连续', () => {
    const keys = Object.keys(poses) as Chapter[]
    const a = { x: 360, y: 250, width: 268 }
    const b = { x: 912, y: 215, width: 168 }
    for (const from of keys)
      for (const to of keys) {
        if (from === to) continue
        const at = (t: number) => sample(from, to, a, b, t)
        expect(at(0)).toMatchObject({ ...a, key: from })
        expect(at(1)).toMatchObject({ ...b, key: to })
        const before = at(0.4799),
          after = at(0.4801)
        expect(before.key).toBe(from)
        expect(after.key).toBe(to)
        expect(before.radius).toBeLessThan(180)
        expect(after.radius).toBeLessThan(180)
        expect(
          Math.abs(before.x - after.x) +
            Math.abs(before.y - after.y) +
            Math.abs(before.width - after.width),
        ).toBeLessThan(1)
      }
  })
  test('角色加载期间暂停，迟到的图片不创建 WebGL，恢复后只尝试一次', async () => {
    let finish!: () => void
    const pending = new Promise<void>((resolve) => (finish = resolve))
    vi.stubGlobal('WebGL2RenderingContext', class {})
    vi.stubGlobal(
      'Image',
      class {
        decode = () => pending
      },
    )
    const { view, click } = await page()
    await view.get('.body').trigger('load')
    await view.get('.head image').trigger('load')
    const context = HTMLCanvasElement.prototype.getContext
    await click('footer .motion')
    finish()
    await vi.dynamicImportSettled()
    expect(context).not.toHaveBeenCalled()
    await click('footer .motion')
    await vi.dynamicImportSettled()
    expect(context).toHaveBeenCalledTimes(1)
    // 测试环境没有 WebGL，后续暂停和恢复保持 SVG 回退。
    await click('footer .motion')
    await click('footer .motion')
    await vi.dynamicImportSettled()
    expect(context).toHaveBeenCalledTimes(1)
  })
  test('原画未就绪或加载失败时停画，切回可用章节后恢复', async () => {
    vi.useFakeTimers()
    const turn = vi.fn(() => ['left', 'right'])
    const surface = { canvas: document.createElement('canvas'), turn, dispose: vi.fn() }
    const view = mount(Portrait, {
      props: {
        active: true,
        paused: false,
        chapter: 'hello',
        chapters: [
          { key: 'hello', image: 'hello.webp' },
          { key: 'notes', image: 'notes.webp' },
        ],
        surface,
      },
    })
    const [hello, notes] = view.findAll('img.body')
    await view.get('image').trigger('load')
    expect(turn).not.toHaveBeenCalled()
    await hello.trigger('load')
    expect(turn).toHaveBeenCalled()
    await view.setProps({ chapter: 'notes' })
    expect(view.get('.rig').classes()).not.toContain('loaded')
    expect(view.find('canvas').exists()).toBe(false)
    expect(view.find('.front').exists()).toBe(false)
    turn.mockClear()
    await notes.trigger('error')
    expect(view.find('.static-portrait').exists()).toBe(true)
    expect(view.find('.front').exists()).toBe(false)
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 90 }))
    await vi.advanceTimersByTimeAsync(6000)
    expect(turn).not.toHaveBeenCalled()
    await view.setProps({ paused: true })
    expect(view.find('.static-portrait').exists()).toBe(true)
    await view.setProps({ chapter: 'hello', paused: false })
    expect(view.find('.static-portrait').exists()).toBe(false)
    expect(turn).toHaveBeenCalled()
    await view.setProps({ chapter: 'notes' })
    await notes.trigger('load')
    expect(view.get('.front').attributes('src')).toBe('notes.webp')
    view.unmount()
  })
  test('连续切换复用同一张脸，暂停时立即回到目标姿势', async () => {
    vi.useFakeTimers()
    const { view, key, click } = await page()
    for (const image of view.findAll('img.body')) await image.trigger('load')
    await view.get('.head image').trigger('load')
    const face = view.get('.head').element
    await key('ArrowRight')
    window.dispatchEvent(Object.assign(new MouseEvent('pointermove'), { pointerType: 'mouse' }))
    await vi.advanceTimersByTimeAsync(340)
    expect(view.find('.medallion').exists()).toBe(true)
    await key('ArrowRight')
    await vi.advanceTimersByTimeAsync(50)
    await key('ArrowRight')
    await vi.advanceTimersByTimeAsync(1200)
    expect(view.get('.head').element).toBe(face)
    expect(view.get('.body:not([style*="display: none"])').attributes('src')).toContain('about.webp')
    await key('ArrowRight')
    await vi.advanceTimersByTimeAsync(325)
    await click('footer .motion')
    expect(view.find('.medallion').exists()).toBe(false)
    expect(view.get('.body:not([style*="display: none"])').attributes('src')).toContain('contact.webp')
    view.unmount()
  })
  test('眼神先动、正头跟随、双眼闭合并在暂停和切章时停止', async () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const view = mount(Portrait, {
      props: {
        active: true,
        paused: false,
        chapter: 'hello',
        chapters: [
          { key: 'hello', image: 'hello.webp' },
          { key: 'notes', image: 'notes.webp' },
        ],
      },
    })
    for (const image of view.findAll('.body')) await image.trigger('load')
    await view.get('image').trigger('load')
    const face = view.get('svg').element as SVGSVGElement
    const point = (pointerType: string) =>
      window.dispatchEvent(
        Object.assign(new MouseEvent('pointermove', { clientX: 1300, clientY: 0 }), { pointerType }),
      )
    point('touch')
    await vi.advanceTimersByTimeAsync(60)
    expect(face.style.transform).toContain('rotateY(0deg)')
    point('mouse')
    await vi.advanceTimersByTimeAsync(50)
    const iris = Number(view.get('.iris').attributes('transform')!.split('(')[1].split(' ')[0])
    const yaw = Number(face.style.transform.match(/rotateY\(([-.\d]+)/)?.[1])
    expect(iris / 13).toBeGreaterThan(yaw / 10)
    expect(yaw).toBeGreaterThan(0)
    expect(face.style.transform).not.toContain('rotateZ')
    await vi.advanceTimersByTimeAsync(2290)
    expect(view.findAll('.iris')).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1200)
    expect(view.findAll('.iris')).toHaveLength(2)
    await view.setProps({ paused: true })
    expect(face.style.transform).toBe('')
    await view.setProps({ paused: false, chapter: 'notes' })
    await vi.advanceTimersByTimeAsync(60)
    expect(
      Number(view.get('.iris').attributes('transform')!.split(' ')[1].slice(0, -1)),
    ).toBeGreaterThan(6)
    await view.setProps({ active: false })
    point('mouse')
    await vi.advanceTimersByTimeAsync(100)
    expect(face.style.transform).toBe('')
    view.unmount()
  })
  test('无 WebGL 时保留角色图，切换章节会收起手办', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { view, click, key } = await page('/about#me')
    expect(view.findAll('.portrait img.body')).toHaveLength(5)
    await click('.me [aria-pressed]')
    expect(view.get('[role=status]').text()).toContain('无法显示')
    await key('ArrowLeft')
    expect(view.findComponent(Figure).exists()).toBe(false)
  })
  test('手办模块就绪前离开，立即释放画布且不再创建渲染器', async () => {
    const loseContext = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: () => ({ loseContext }),
    } as unknown as WebGL2RenderingContext)
    const view = mount(Figure, { props: { paused: false, fallback: 'about.webp' } })
    view.unmount()
    expect(loseContext).toHaveBeenCalledOnce()
    await flushPromises()
    expect(gpu.render).not.toHaveBeenCalled()
    expect(gpu.dispose).not.toHaveBeenCalled()
    expect(loseContext).toHaveBeenCalledOnce()
  })
  test('使用真实几何体，检查尺寸、旋转、暂停和释放，模拟 GPU 输出', async () => {
    let resize!: () => void
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback
        }
        observe() {}
        disconnect() {}
      },
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: vi.fn(),
      transform: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    const props = { paused: false, fallback: 'portrait.webp' }
    const view = mount(Figure, { props })
    await vi.waitFor(() => expect(view.find('button').exists()).toBe(true))
    const canvas = view.get('canvas')
    await canvas.trigger('touchstart')
    await canvas.trigger('touchend')
    resize()
    Object.defineProperties(canvas.element, {
      clientWidth: { value: 400 },
      clientHeight: { value: 440 },
      setPointerCapture: { value: vi.fn() },
    })
    resize()
    expect(gpu.setDrawingBufferSize).toHaveBeenCalledWith(400, 440, 1)
    const scene = gpu.render.mock.calls[0][0] as Scene
    const yaw = () => scene.children[0].rotation.y
    await canvas.trigger('pointermove', { clientX: 100 })
    await canvas.trigger('pointerdown', { clientX: 100 })
    await canvas.trigger('pointerup', { clientX: 100 })
    await canvas.trigger('keydown', { key: 'ArrowRight' })
    await view.get('button').trigger('click')
    await view.setProps({ paused: true })
    const before = yaw()
    await canvas.trigger('pointerdown', { clientX: 110 })
    await canvas.trigger('pointermove', { clientX: 210 })
    await canvas.trigger('pointerup', { clientX: 210 })
    await canvas.trigger('lostpointercapture')
    expect(yaw() - before).toBeCloseTo(Math.PI / 2)
    await canvas.trigger('keydown', { key: 'ArrowLeft' })
    await canvas.trigger('keydown', { key: 'Tab' })
    expect(yaw() - before).toBeCloseTo(Math.PI / 2 - 0.35)
    await view.get('button').trigger('click')
    expect(yaw() - before).toBeCloseTo(Math.PI - 0.35)
    hidden.mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    gpu.isContextLost.mockReturnValueOnce(true)
    await canvas.trigger('webglcontextlost')
    expect(gpu.forceContextLoss).not.toHaveBeenCalled()
    expect(view.get('[role=status]').text()).toContain('无法显示')
    expect(gpu.dispose).toHaveBeenCalledOnce()
    hidden.mockReturnValue(false)
    gpu.render.mockImplementationOnce(() => {
      throw new Error('GPU unavailable')
    })
    const errorView = mount(Figure, { props })
    await vi.waitFor(() => expect(errorView.get('[role=status]').text()).toContain('无法显示'))
    expect(gpu.forceContextLoss).toHaveBeenCalledOnce()
  })
})

// 实时角色只在独立测试场景挂载，公开页面使用预渲染原图。
function actorStage() {
  return mount({
    components: { Actor },
    props: { chapter: { type: String, default: 'hello' }, paused: Boolean, hidden: Boolean },
    template: `<div>
      <Actor :chapter="chapter" :paused="paused" :hidden="hidden" />
      <div v-for="key in ['hello','work','notes','me','contact']" :key="key" :class="['chapter', key]">
        <div class="figure"></div>
      </div>
    </div>`,
  })
}
describe('主角骨架与舞台', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGL2RenderingContext)
    vi.stubGlobal(
      'Image',
      class {
        onload?: () => void
        set src(_url: string) {
          queueMicrotask(() => this.onload?.())
        }
        removeAttribute = vi.fn()
      },
    )
  })
  test('慢网离开时立刻停止图片请求、释放上下文，迟到的加载回调不再启动渲染', async () => {
    const loseContext = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      isContextLost: () => false,
      getExtension: () => ({ loseContext }),
    } as unknown as WebGL2RenderingContext)
    let finish!: () => void
    const cancel = vi.fn()
    vi.stubGlobal(
      'Image',
      class {
        set onload(callback: () => void) {
          if (callback) finish = callback
        }
        removeAttribute = cancel
      },
    )
    const view = actorStage()
    const before = gpu.render.mock.calls.length
    view.unmount()
    await flushPromises()
    expect(cancel).toHaveBeenCalledWith('src')
    expect(loseContext).toHaveBeenCalledOnce()
    finish()
    await flushPromises()
    expect(gpu.render).toHaveBeenCalledTimes(before)
    expect(loseContext).toHaveBeenCalledOnce()
  })
  test('反复收放手办复用同一画布，收起期间不绘制，超时或离开立即回收', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: vi.fn(),
      transform: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    const { view, click, router } = await page('/about#me')
    const toggle = '.me .actions button[aria-pressed]'
    await click(toggle)
    await vi.waitFor(() => expect(view.find('.toy button').exists()).toBe(true))
    const first = view.get('.toy canvas').element
    vi.useFakeTimers()
    await router.replace('/about#notes')
    expect(view.get(toggle).attributes('aria-pressed')).toBe('false')
    const draws = gpu.render.mock.calls.length
    await vi.advanceTimersByTimeAsync(500)
    expect(gpu.render).toHaveBeenCalledTimes(draws)
    await router.replace('/about#me')
    await click(toggle)
    expect(view.get('.toy canvas').element).toBe(first)
    await vi.advanceTimersByTimeAsync(1100)
    expect(view.get('.toy canvas').element).toBe(first)
    await click(toggle)
    await vi.advanceTimersByTimeAsync(1501)
    expect(view.findComponent(Figure).exists()).toBe(false)
    await click(toggle)
    await flushPromises()
    const released = gpu.dispose.mock.calls.length
    view.unmount()
    expect(gpu.dispose.mock.calls.length).toBe(released + 1)
    await vi.advanceTimersByTimeAsync(2000)
    expect(gpu.dispose.mock.calls.length).toBe(released + 1)
  })
  test('关节不变时复用衣料缓冲，活动的关节继续更新顶点和法线', () => {
    const rig = actor(new Texture())
    const aim = new Vector2()
    const clothes: Mesh[] = []
    rig.scene.traverse((node) => {
      if (node instanceof Mesh && !node.frustumCulled) clothes.push(node)
    })
    expect(clothes).toHaveLength(4)
    function versions(time: number) {
      rig.pose('hello', 'hello', 1, time, aim, 1 / 60)
      return clothes.map(({ geometry }) => {
        const { position, normal } = geometry.attributes
        if (!('version' in position && 'version' in normal)) throw new Error('衣料缓冲类型已改变')
        expect(position.version).toBe(normal.version)
        return position.version
      })
    }
    const first = versions(0)
    expect(versions(0)).toEqual(first)
    expect(versions(0.5).filter((v, i) => v > first[i])).toHaveLength(2)
    rig.dispose()
  })
  test('自然回正、眼动先于转头、眨眼、快速换章和全身关节', () => {
    const rig = actor(new Texture())
    const aim = new Vector2()
    const face = rig.skull.children[0] as Mesh
    const { blink, gaze } = (face.material as ShaderMaterial).uniforms
    rig.pose('hello', 'hello', 1, 0, aim, 2)
    const pivot = rig.skull.parent!
    const neutral = pivot.rotation.y
    const eyeX = gaze.value.x
    const right = new Vector3(1, 0, 0).transformDirection(rig.skull.matrixWorld)
    expect(Math.abs(right.y)).toBeLessThan(0.02)
    rig.pose('hello', 'hello', 1, 1, aim.set(1, 0), 0.03)
    expect(gaze.value.x - eyeX).toBeGreaterThan(0.27)
    expect(pivot.rotation.y - neutral).toBeGreaterThan(0)
    expect(pivot.rotation.y - neutral).toBeLessThan(0.05)
    rig.pose('hello', 'hello', 1, 3.44, aim.set(0, 0), 2)
    expect(pivot.rotation.y).toBeCloseTo(neutral, 4)
    expect(blink.value.x).toBe(1)
    expect(blink.value.y).toBe(1)
    const chapters = ['hello', 'work', 'notes', 'me', 'contact'] as const
    for (const from of chapters)
      for (const to of chapters) {
        rig.pose(from, to, 0.56, 2, aim, 0.04)
        rig.scene.updateMatrixWorld()
        let valid = true
        rig.scene.traverse((node) => {
          if (!node.matrixWorld.elements.every(Number.isFinite)) valid = false
          if (
            node instanceof Mesh &&
            !node.frustumCulled &&
            !node.geometry.attributes.position.array.every(Number.isFinite)
          )
            valid = false
        })
        expect(valid).toBe(true)
      }
    rig.dispose()
  })
  test('实时画布处理切章、暂停、页面可见性和 WebGL 丢失', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    const callbacks = new Map<number, FrameRequestCallback>()
    let id = 0
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      callbacks.set(++id, cb)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => callbacks.delete(id))
    let size!: () => void
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          size = cb
        }
        observe() {}
        disconnect() {}
      },
    )
    const view = actorStage()
    const canvas = view.get('canvas.actor')
    await vi.waitFor(() => expect(size).toBeDefined())
    size()
    let height = 0
    Object.defineProperties(canvas.element, {
      clientWidth: { value: 960 },
      clientHeight: { get: () => height },
    })
    size()
    height = 750
    size()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 620))
    size()
    await flushPromises()
    expect(canvas.classes()).toContain('live')
    const renders = gpu.render.mock.calls.length
    size()
    expect(gpu.render).toHaveBeenCalledTimes(renders)
    const pointer = (pointerType: string) =>
      window.dispatchEvent(
        Object.assign(new MouseEvent('pointermove', { clientX: 450, clientY: 210 }), { pointerType }),
      )
    pointer('touch')
    pointer('mouse')
    await view.setProps({ chapter: 'work' })
    const step = () => {
      const frame = Array.from(callbacks.values()).at(-1)
      callbacks.clear()
      frame!(performance.now() + 260)
    }
    step()
    await view.setProps({ chapter: 'hello' })
    step()
    await view.setProps({ chapter: 'me' })
    for (let i = 0; i < 5; i++) step()
    await view.setProps({ paused: true })
    pointer('mouse')
    expect(callbacks.size).toBe(0)
    await view.setProps({ paused: false })
    hidden.mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(callbacks.size).toBe(0)
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    await view.setProps({ hidden: true })
    expect(canvas.classes()).not.toContain('live')
    await view.setProps({ hidden: false })
    gpu.isContextLost.mockReturnValueOnce(true)
    await canvas.trigger('webglcontextlost')
    expect(canvas.classes()).not.toContain('live')
    expect(view.getComponent(Actor).emitted('fallback')).toHaveLength(1)
    expect(callbacks.size).toBe(0)
  })
  test('主角异步加载完成时已切换到手办，不抢占画布', async () => {
    const view = mount({
      components: { Actor },
      template:
        '<div><Actor chapter="me" :paused="false" :hidden="true"/><div class="chapter me"><div class="figure"></div></div></div>',
    })
    await flushPromises()
    await vi.waitFor(() => expect(view.get('canvas').classes()).not.toContain('live'))
  })
  test('异步纹理回调晚于卸载时清理，初始化失败时保留静态角色', async () => {
    const props = { chapter: 'me' as const, paused: true, hidden: false }
    const late = mount(Actor, { props })
    late.unmount()
    await flushPromises()
    vi.spyOn(HTMLCanvasElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
    vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(620)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 620))
    gpu.render.mockImplementationOnce(() => {
      throw new Error('context unavailable')
    })
    const view = actorStage()
    await vi.waitFor(() => expect(gpu.dispose).toHaveBeenCalled())
    expect(view.get('.actor').classes()).not.toContain('live')
  })
})
describe('渲染资源的生命周期', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    gpu.render.mockReset()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      gpu as unknown as WebGL2RenderingContext,
    )
    gpu.isContextLost.mockReturnValue(false)
  })

  test('同一网格切换表情，眼睛投影随转头改变，上下文丢失后只释放一次', () => {
    // 真实渲染器会在绘制前更新世界矩阵，投影依赖本帧头部变换。
    gpu.render.mockImplementation((scene: Scene) => scene.updateMatrixWorld())
    const lost = vi.fn()
    for (const invalid of [false, true]) {
      const surface = createSurface(document.createElement('img'), lost)!
      document.body.append(surface.canvas)
      const eyes = surface.turn(0, 0, true)
      expect(eyes[0]).toContain('380 571)')
      expect(eyes[1]).toContain('620 571)')
      const mesh = gpu.render.mock.lastCall![0].children[0]
      expect(mesh.material.map.offset.x).toBe(0)
      expect(surface.turn(0.12, -0.1, false, 0.75)).not.toEqual(eyes)
      expect(mesh.material.map.offset.x).toBe(0.5)
      expect(mesh.morphTargetInfluences).toEqual([0.75])
      expect(mesh.geometry.morphAttributes.position[0].array.some((v: number) => v > 0)).toBe(true)
      gpu.isContextLost.mockReturnValue(invalid)
      if (invalid) surface.canvas.dispatchEvent(new Event('webglcontextlost'))
      surface.dispose()
      surface.canvas.dispatchEvent(new Event('webglcontextlost'))
      expect(surface.canvas.isConnected).toBe(false)
    }
    expect(lost).toHaveBeenCalledOnce()
    expect(gpu.forceContextLoss).toHaveBeenCalledOnce()
    expect(gpu.dispose).toHaveBeenCalledTimes(2)
  })

  test('后台停止绘制，恢复后可跟随指针，原画失败改用静态头像', async () => {
    vi.useFakeTimers()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    vi.stubGlobal('WebGL2RenderingContext', class {})
    vi.stubGlobal(
      'Image',
      class {
        decode = async () => {}
      },
    )
    const { view } = await page()
    await view.get('.body').trigger('load')
    await view.get('.head image').trigger('load')
    await vi.dynamicImportSettled()
    await flushPromises()
    await vi.advanceTimersByTimeAsync(40)
    expect(view.find('.head canvas').exists()).toBe(true)
    hidden.mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    gpu.render.mockClear()
    await vi.advanceTimersByTimeAsync(500)
    expect(gpu.render).not.toHaveBeenCalled()
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    document.dispatchEvent(new Event('pointerleave'))
    await vi.advanceTimersByTimeAsync(32)
    expect(gpu.render).toHaveBeenCalled()
    await view.get('.body').trigger('error')
    expect(view.find('.static-portrait').exists()).toBe(true)
    view.unmount()
    expect(gpu.dispose).toHaveBeenCalledOnce()
  })

  test('解码失败不重复请求，表情加载异常仍展示完整原画', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const decode = vi.fn().mockRejectedValue(Error('decode'))
    vi.stubGlobal(
      'Image',
      class {
        decode = decode
      },
    )
    const { view, click } = await page()
    await view.get('.body').trigger('load')
    await view.get('.head image').trigger('error')
    expect(view.get('.rig').classes()).toContain('loaded')
    await view.get('.head image').trigger('load')
    await vi.dynamicImportSettled()
    await click('.motion')
    await click('.motion')
    expect(decode).toHaveBeenCalledOnce()
    expect(view.find('.head canvas').exists()).toBe(false)
  })

  test('创建前已取消的等待直接拒绝，卸载后才返回的实例立即释放', async () => {
    const controller = new AbortController()
    controller.abort('离开')
    await expect(webgl.waitForAsset(Promise.resolve(1), controller.signal)).rejects.toBe('离开')
    const canvas = ref(document.createElement('canvas'))
    const dispose = vi.fn(),
      failed = vi.fn()
    const { state, unmount } = mountLogic(() =>
      webgl.useWebGL(canvas, {}, async () => ({ dispose }), failed),
    )
    unmount()
    await flushPromises()
    expect(dispose).toHaveBeenCalledOnce()
    expect(state.player.value).toBeUndefined()
    expect(failed).not.toHaveBeenCalled()
  })

  // 强制复现模块已经解析，但组件还没有执行 await 后续逻辑的竞态。
  test.each(['手办', '主角', '肖像'])('%s 就绪和离开同一轮发生时不再创建渲染器', async (kind) => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    vi.stubGlobal(
      'Image',
      class {
        onload?: () => void
        set src(_value: string) {
          queueMicrotask(() => this.onload?.())
        }
        decode = async () => {}
        removeAttribute() {}
      },
    )
    let leave!: () => void
    const wait = webgl.waitForAsset
    vi.spyOn(webgl, 'waitForAsset').mockImplementationOnce(async (assets, signal) => {
      const value = await wait(assets, signal)
      leave()
      return value
    })
    if (kind === '肖像') {
      const { view } = await page()
      leave = () => view.unmount()
      await view.get('.body').trigger('load')
      await view.get('.head image').trigger('load')
    } else {
      const view =
        kind === '主角'
          ? actorStage()
          : mount(Figure, { props: { paused: false, fallback: 'fallback' } })
      leave = () => view.unmount()
    }
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(webgl.waitForAsset).toHaveBeenCalled()
    expect(gpu.render).not.toHaveBeenCalled()
    expect(gpu.dispose).not.toHaveBeenCalled()
  })

  test('重复尺寸与激活通知不重建手办，收起后忽略指针和滞留的帧', () => {
    let resize!: () => void, frame!: FrameRequestCallback
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(fn: () => void) {
          resize = fn
        }
        observe() {}
        disconnect() {}
      },
    )
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frame = cb
      return 10
    })
    const canvas = document.createElement('canvas')
    Object.defineProperties(canvas, { clientWidth: { value: 400 }, clientHeight: { value: 300 } })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: vi.fn(),
      transform: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    const controls = mountToy(canvas, false)
    resize()
    controls.setActive(true)
    expect(gpu.setDrawingBufferSize).toHaveBeenCalledOnce()
    controls.setActive(false)
    controls.pause(true)
    gpu.render.mockClear()
    resize()
    frame(20)
    canvas.dispatchEvent(new Event('pointermove'))
    expect(gpu.render).not.toHaveBeenCalled()
    controls.setActive(true)
    expect(gpu.render).toHaveBeenCalledOnce()
    controls.dispose()
    controls.dispose()
    expect(gpu.dispose).toHaveBeenCalledOnce()
  })

  test('静态主角首次绘制后恢复，销毁后忽略滞留帧和尺寸回调', () => {
    let resize!: () => void, frame!: FrameRequestCallback
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(fn: () => void) {
          resize = fn
        }
        observe() {}
        disconnect() {}
      },
    )
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frame = cb
      return 1
    })
    const stage = document.createElement('div')
    stage.innerHTML = '<canvas></canvas><div class="chapter hello"><div class="figure"></div></div>'
    const canvas = stage.querySelector('canvas')!
    Object.defineProperties(canvas, { clientWidth: { value: 640 }, clientHeight: { value: 480 } })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 400))
    const ready = vi.fn()
    const controls = play(canvas, document.createElement('img'), 'hello', true, ready, false)
    expect(ready).toHaveBeenCalledOnce()
    controls.change('hello', false, false)
    controls.dispose()
    const count = gpu.dispose.mock.calls.length
    gpu.render.mockClear()
    controls.dispose()
    resize()
    frame(42)
    expect(gpu.render).not.toHaveBeenCalled()
    expect(gpu.dispose).toHaveBeenCalledTimes(count)
  })
})
test('模板节点已解除绑定时，迟到的视差和原画就绪事件不再操作旧节点', async () => {
  vi.useFakeTimers()
  const { view } = await page()
  const portrait = view.getComponent(Portrait)
  const word = view.get('.hello-word').element as SVGSVGElement
  const face = view.get('.head svg').element as SVGSVGElement
  // 模拟 Vue 在节点移除时清空模板引用，但异步就绪通知仍然到达。
  Reflect.set(view.vm.$.refs, 'helloWord', [])
  portrait.vm.$emit('parallax', 10, 20)
  await view.get('.body').trigger('load')
  queuePostFlushCb(() => Reflect.set(portrait.vm.$.refs, 'head', null))
  await view.get('.head image').trigger('load')
  await vi.advanceTimersByTimeAsync(32)
  expect(word.style.transform).toBe('')
  expect(face.style.transform).toBe('')
})
