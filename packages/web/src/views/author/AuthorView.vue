<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import CopyIcon from '@/components/CopyIcon.vue'
import { useCopy } from '@/components/useCopy'
import { useSiteStore } from '@/stores/site'
import { profile as fallback, projects, notes, sampleResume, sampleChannels } from './profile'
import PropArt from './PropArt.vue'
import Figure from './Figure.vue'
import Portrait from './Portrait.vue'
import type { HeadSurface } from './headSurface'
import { waitForAsset } from './useWebGL'
import expressions from './art/expressions.webp'
import hello from './art/hello.webp'
import work from './art/work.webp'
import writing from './art/notes.webp'
import contact from './art/contact.webp'
import about from './art/about.webp'

const chapters = [
  { key: 'hello', label: '首页', image: hello },
  { key: 'work', label: '我的作品', image: work },
  { key: 'notes', label: '我的文章', image: writing },
  { key: 'me', label: '关于我', image: about },
  { key: 'contact', label: '分享主页', image: contact },
] as const
type Chapter = (typeof chapters)[number]['key']
const menu = ['notes', 'work', 'contact'] as const
const route = useRoute()
const router = useRouter()
const site = useSiteStore()
const index = computed(() =>
  Math.max(
    0,
    chapters.findIndex((c) => '#' + c.key === route.hash),
  ),
)
const current = computed(() => chapters[index.value])
const page = computed(() => current.value.key)
const profile = computed(() => site.config?.site.author ?? fallback)
const links = computed(() => Object.entries(profile.value.links).filter(([, url]) => url))
const demo = computed(() => fallback.demo && !site.config?.site.author)
const canContact = computed(() =>
  Boolean(demo.value || profile.value.wechat || links.value.length || site.feedback),
)
function label(key: Chapter) {
  return key === 'contact' && canContact.value ? '联系我' : chapters.find((c) => c.key === key)!.label
}
const showToy = ref(false)
// 连续开关时短暂保留一个已初始化的手办，隐藏期间停画。离开页面由组件直接释放。
const keepToy = ref(false)
watch(showToy, (visible, _, cleanup) => {
  if (visible || !keepToy.value) return
  const timer = setTimeout(() => (keepToy.value = false), 1500)
  cleanup(() => clearTimeout(timer))
})
const projectIndex = ref(0)
const project = computed(() => projects[projectIndex.value])
const reader = useTemplateRef<HTMLDialogElement>('reader')
type Reading = Pick<(typeof notes)[number], 'title' | 'paragraphs'>
const article = ref<Reading>(notes[0])
const category = ref('NOTEBOOK')
const { copy, manual, copied, reset } = useCopy()
const stage = useTemplateRef<HTMLElement>('stage')
const helloWord = useTemplateRef<SVGSVGElement[]>('helloWord')
const paused = ref(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

// 五个章节共用一个头部渲染器。加载、暂停或显卡不可用时仍能显示 SVG 角色。
const surface = shallowRef<HeadSurface>()
const portraitReady = ref(false)
const hidden = ref(document.hidden)
function visibility() {
  hidden.value = document.hidden
}
function releaseSurface() {
  surface.value?.dispose()
  surface.value = undefined
}
onMounted(() => {
  if (!window.WebGL2RenderingContext) return
  document.addEventListener('visibilitychange', visibility)
  let attempted = false
  watch(
    () => portraitReady.value && !paused.value && !showToy.value && !hidden.value,
    async (active, _, cleanup) => {
      if (!active || attempted) return
      // 取消未完成的等待。已创建的渲染器可直接复用，初始化失败则保留 SVG。
      const controller = new AbortController()
      const { signal } = controller
      cleanup(() => controller.abort('inactive'))
      const image = new Image()
      image.src = expressions
      try {
        const assets = Promise.all([import('./headSurface'), image.decode()])
        const [{ createSurface }] = await waitForAsset(assets, signal)
        if (signal.aborted) return
        attempted = true
        surface.value = createSurface(image, releaseSurface)
      } catch {
        if (!signal.aborted) attempted = true
      }
    },
    { immediate: true },
  )
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', visibility)
  releaseSurface()
})

function go(key: Chapter) {
  router.replace({ path: '/about', hash: key === 'hello' ? '' : '#' + key })
}
function move(by: number) {
  go(chapters[(index.value + by + chapters.length) % chapters.length].key)
}
function keyboard(e: KeyboardEvent) {
  if (reader.value?.open || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') move(1)
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') move(-1)
  else if (e.key === 'Escape' || e.key === 'Home') go('hello')
  else return
  e.preventDefault()
}
let lastWheel = -Infinity
let delta = 0
let locked = false
function wheel(e: WheelEvent) {
  if (
    e.ctrlKey ||
    reader.value?.open ||
    !stage.value ||
    stage.value.scrollHeight > stage.value.clientHeight + 2
  )
    return
  if (e.timeStamp - lastWheel > 180) {
    delta = 0
    locked = false
  }
  lastWheel = e.timeStamp
  delta += e.deltaY * (e.deltaMode ? 36 : 1)
  if (!locked && Math.abs(delta) > 48) {
    locked = true
    move(Math.sign(delta))
  }
}
let start: Touch | null = null
function touch(e: TouchEvent) {
  start = e.touches.length === 1 ? e.touches[0] : null
}
function swipe(e: TouchEvent) {
  if (!start || reader.value?.open) return
  const dx = e.changedTouches[0].clientX - start.clientX
  const dy = e.changedTouches[0].clientY - start.clientY
  start = null
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.35) move(-Math.sign(dx))
}
function parallax(dx: number, dy: number) {
  const word = helloWord.value?.[0]
  if (word) word.style.transform = `translate(${-dx}px, calc(-50% - ${dy}px))`
}
function read(note: Reading, heading = 'NOTEBOOK') {
  article.value = note
  category.value = heading
  reader.value?.showModal()
}
function share() {
  copy(window.location.origin + '/about', 'home')
}
watch(
  () => profile.value.name + ' · ' + label(page.value),
  (title) => (document.title = title),
  { immediate: true },
)
watch(current, () => {
  showToy.value = false
  reset()
  reader.value?.close()
  stage.value!.scrollTop = 0
})
onMounted(() => window.addEventListener('keydown', keyboard))
onUnmounted(() => window.removeEventListener('keydown', keyboard))
</script>

<template>
  <main
    class="studio"
    :class="{ paused }"
    ref="stage"
    @wheel.passive="wheel"
    @touchstart.passive="touch"
    @touchend.passive="swipe"
  >
    <div class="set">
      <header>
        <button class="sign" aria-label="回到个人首页" @click="go('hello')">
          <svg viewBox="0 0 32 40" width="28" aria-hidden="true">
            <path
              fill="#ffbf19"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linejoin="round"
              d="M17 2L3 23h12l-4 15 19-23H18L26 2Z"
            />
          </svg>
          <span :title="profile.name">{{ profile.name }}</span>
        </button>
        <nav>
          <RouterLink to="/">
            盘觅
            <AppIcon name="jump" :size="15" />
          </RouterLink>
          <button @click="go('me')">关于我</button>
          <a v-if="profile.resume" :href="profile.resume" target="_blank" rel="noopener">简历 ↗</a>
          <button v-else-if="demo" @click="read(sampleResume, '简历示例')">简历 ↗</button>
          <button @click="go('contact')">
            {{ label('contact') }}
            <AppIcon name="jump" :size="15" />
          </button>
        </nav>
      </header>

      <div class="frame" :data-page="page">
        <Portrait
          :surface="surface"
          :chapter="page"
          :chapters="chapters"
          :active="!showToy"
          :paused="paused"
          @renderable="portraitReady = $event"
          @parallax="parallax"
        />
        <section
          v-for="chapter in chapters"
          :key="chapter.key"
          :class="['chapter', chapter.key]"
          :inert="page !== chapter.key"
          :aria-label="label(chapter.key)"
        >
          <template v-if="chapter.key === 'hello'">
            <svg ref="helloWord" class="hello-word" viewBox="0 0 1000 250" aria-hidden="true">
              <path
                d="M4 12h70v85h98V12h70v223h-70v-84H74v84H4zM510 12h67v223h-67zM604 12h67v223h-67z"
              />
              <path
                fill-rule="evenodd"
                d="M441 162H318c4 35 49 39 62 15h60c-11 42-44 62-91 62-59 0-96-39-96-93 0-55 39-94 95-94 63 0 98 43 93 110ZM318 126h61c-3-39-58-39-61 0Z"
              />
              <path fill-rule="evenodd" d="M794 52a110 94 0 1 0 .01 0M794 102a41 44 0 1 0 .01 0" />
              <circle cx="952" cy="196" r="40" />
            </svg>
            <button class="figure" @click="go('me')" aria-label="关于我，查看 3D 手办" />
            <button v-for="key in menu" :key="key" :class="['prop', key]" @click="go(key)">
              <PropArt :kind="key" />
              <span>
                {{ label(key) }}
                <AppIcon name="jump" :size="17" />
              </span>
            </button>
            <div
              class="greeting"
              :class="{ verbose: profile.tagline.length > 14 || profile.name.length > 4 }"
            >
              <h1 :class="{ long: profile.name.length > 4 }">嗨，我是{{ profile.name }}。</h1>
              <p>{{ profile.tagline }}</p>
            </div>
          </template>
          <template v-else>
            <div class="figure">
              <Figure
                v-if="chapter.key === 'me' && (showToy || keepToy)"
                v-show="showToy"
                :active="showToy"
                :paused="paused"
                :fallback="about"
                @ready="keepToy = true"
                @failed="keepToy = false"
              />
            </div>
            <div class="story">
              <button class="return" @click="go('hello')">
                <AppIcon name="back" />
                返回
              </button>
              <template v-if="chapter.key === 'work'">
                <div class="eyebrow">
                  0{{ projectIndex + 1 }} / 0{{ projects.length }}　 SELECTED WORK
                </div>
                <div :key="project.name" class="project-copy">
                  <h1>{{ project.name }}</h1>
                  <p>{{ project.description }}</p>
                </div>
                <div class="actions">
                  <RouterLink class="solid" :to="project.path">
                    查看项目
                    <AppIcon name="jump" />
                  </RouterLink>
                  <button @click="projectIndex = (projectIndex + 1) % projects.length">
                    下一个
                    <AppIcon name="arrow" />
                  </button>
                </div>
              </template>
              <template v-else-if="chapter.key === 'notes'">
                <div class="eyebrow">NOTEBOOK</div>
                <h1>写点东西</h1>
                <div class="stories">
                  <template v-for="note in notes" :key="note.title">
                    <a v-if="note.url" :href="note.url" target="_blank" rel="noopener">
                      {{ note.title }}
                      <AppIcon name="jump" />
                    </a>
                    <button v-else @click="read(note)">
                      {{ note.title }}
                      <AppIcon name="arrow" />
                    </button>
                  </template>
                </div>
              </template>
              <template v-else-if="chapter.key === 'me'">
                <div class="eyebrow">{{ showToy ? 'MINI FIGURE' : 'ABOUT ME' }}</div>
                <h1 :class="{ long: profile.name.length > 3 }">我是{{ profile.name }}</h1>
                <p :class="{ extended: profile.bio.length > 42 }">{{ profile.bio }}</p>
                <div class="actions">
                  <a
                    v-if="profile.resume"
                    :href="profile.resume"
                    target="_blank"
                    rel="noopener"
                    class="solid"
                  >
                    查看简历
                    <AppIcon name="jump" />
                  </a>
                  <button class="solid" :aria-pressed="showToy" @click="showToy = !showToy">
                    {{ showToy ? '收起手办' : '3D 迷你手办' }}
                    <svg
                      viewBox="0 0 24 24"
                      width="20"
                      height="20"
                      stroke="currentColor"
                      fill="none"
                      stroke-width="1.8"
                      aria-hidden="true"
                    >
                      <path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10" />
                    </svg>
                  </button>
                  <button v-if="demo" @click="read(sampleResume, '简历示例')">
                    查看简历
                    <AppIcon name="jump" />
                  </button>
                  <button v-else-if="!profile.resume" @click="go('work')">
                    我的作品
                    <AppIcon name="arrow" />
                  </button>
                </div>
              </template>
              <template v-else>
                <div class="eyebrow">
                  {{ demo ? 'SAY HELLO　/　示例名片' : canContact ? 'SAY HELLO' : 'PASS IT ON' }}
                </div>
                <h1>{{ canContact ? '聊聊吧' : '分享主页' }}</h1>
                <p>
                  {{
                    canContact
                      ? '有好玩的想法，或是对盘觅的建议？'
                      : '喜欢盘觅？把这个主页分享给朋友吧。'
                  }}
                </p>
                <div class="actions">
                  <button
                    v-if="demo"
                    class="solid"
                    @click="
                      read(
                        {
                          title: '微信 · 小闪',
                          paragraphs: ['微信号　XIAOSHAN_DEMO', '这是一张示例名片，暂未开放添加。'],
                        },
                        '微信示例',
                      )
                    "
                  >
                    我的微信
                    <AppIcon name="jump" />
                  </button>
                  <button
                    v-else-if="profile.wechat"
                    class="solid"
                    @click="copy(profile.wechat, 'wechat')"
                  >
                    <span class="copy-caption">{{ copied === 'wechat' ? '已复制' : '复制微信号' }}</span>
                    <CopyIcon :copied="copied === 'wechat'" :size="18" />
                  </button>
                  <a
                    v-else-if="site.feedback"
                    class="solid"
                    :href="site.feedback"
                    target="_blank"
                    rel="noopener"
                  >
                    给盘觅留言
                    <AppIcon name="jump" />
                  </a>
                  <button :class="{ solid: !demo && !profile.wechat && !site.feedback }" @click="share">
                    <span class="copy-caption">{{ copied === 'home' ? '已复制' : '复制主页链接' }}</span>
                    <CopyIcon :copied="copied === 'home'" :size="18" />
                  </button>
                </div>
                <input v-if="manual" :value="manual" readonly aria-label="手动复制" />
                <div class="socials">
                  <template v-if="demo">
                    <button
                      v-for="channel in sampleChannels"
                      :key="channel.name"
                      @click="
                        read(
                          { title: channel.title, paragraphs: [channel.text] },
                          channel.name + ' · 账号示例',
                        )
                      "
                    >
                      {{ channel.name }}
                    </button>
                  </template>
                  <a v-for="[name, url] in links" :key="name" :href="url" target="_blank" rel="noopener">
                    {{ name }} ↗
                  </a>
                </div>
              </template>
            </div>
          </template>
        </section>
      </div>

      <footer>
        <button
          class="motion"
          :aria-label="paused ? '播放动效' : '暂停动效'"
          :title="paused ? '播放动效' : '暂停动效'"
          @click="paused = !paused"
        >
          <svg v-if="paused" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 3L21 12L5 21Z" fill="currentColor" />
          </svg>
          <span v-else aria-hidden="true"><i v-for="n in 6" :key="n"></i></span>
        </button>
        <nav aria-label="章节">
          <button
            v-for="c in chapters"
            :key="c.key"
            :aria-label="label(c.key)"
            :title="label(c.key)"
            :aria-current="page === c.key ? 'page' : undefined"
            @click="go(c.key)"
          >
            <i />
            <span class="chapter-name">
              {{
                c.key === 'contact'
                  ? canContact
                    ? '联系'
                    : '分享'
                  : { hello: '首页', work: '作品', notes: '文章', me: '关于' }[c.key]
              }}
            </span>
          </button>
        </nav>
        <div class="arrows">
          <button aria-label="上一章" @click="move(-1)"><AppIcon name="back" :size="24" /></button>
          <button aria-label="下一章" @click="move(1)"><AppIcon name="arrow" :size="24" /></button>
        </div>
      </footer>
    </div>
    <dialog ref="reader" aria-labelledby="note-title" @click.self="reader?.close()">
      <article>
        <button aria-label="关闭" @click="reader?.close()"><AppIcon name="close" /></button>
        <div class="eyebrow">{{ category }}</div>
        <h2 id="note-title">{{ article.title }}</h2>
        <p v-for="line in article.paragraphs" :key="line">{{ line }}</p>
      </article>
    </dialog>
  </main>
</template>
<style scoped src="./stage.css"></style>
