# 盘觅（PanMi）· 前端

本仓库用于开发盘觅 Web 与微信小程序。Web 已实现门户导航、主题、搜索、资源详情、积分与个人中心五个页签。工具库已接入组合筛选、收藏和投稿，GitHub 榜支持双来源和个人海报，消息支持业务跳转和公开公告。管理专区已接入配置、榜单、用户、兑换码、工具审核、数据统计、举报处理与站点内容。门户支持配置反馈目标和多二维码入口。原生小程序统一提供日常使用和 Web 扫码确认，待真机联调。下文列出完整目标功能、目录与联调约定。

## 开发从哪里开始

第一次参与开发，可以直接用公开仓库里的合成数据运行测试，无需访问私有仓库或准备微信账号。

1. 按[本地运行](#本地运行)准备 Node.js 和 npm，在仓库根目录执行 `npm ci`、`npm run check`。
2. 从[目录结构](#目录结构)按页面地址找入口，或直接查看[收藏、投稿和搜索分页示例](#从一个改动找到代码和测试)。
3. 修改后补齐对应的[自动化测试](#自动化测试)。涉及交互时运行 `npm run test:e2e`，检查手机与桌面布局、亮暗主题、键盘操作和异常恢复。

完整业务联调需要配套的私有服务端。公开的[后端 API 约定](#后端-api-约定)列出接口路径和用途。获授权的开发者可在配套文档库查阅 OpenAPI 契约和 V3 交互稿。请勿将私有设计稿、真实用户数据或未授权素材提交到本仓库。

## 功能

- 关键词搜索支持时间范围和排序。Web 单选网盘，小程序默认分组展示，可直接选单盘或在筛选面板多选。每次按游标续载 20 条，区分加载中 / 部分结果 / 空 / 失败 / 终点
- 首页热词榜、输入联想（只查元数据）、一次性首次提示
- Web 和小程序先展示首批结果。补齐期间 Web 通过 SSE、小程序每 2.5 秒轮询更新分类数量，已有预览保持位置。Web 首帧超过 5 秒或之后连续 7 秒没有进度和心跳时立即用原凭证轮询。「查看全部」和切换筛选读取本轮当前结果。JSON 轮询回传分组预览版本，未变时保留卡片。进度中断期间仍可使用有效游标翻页。
- 管理专区「数据统计」支持近 7 天、30 天、90 天和全部已保存历史。趋势、关键词与搜索质量共用所选周期，按配置版本和日期显示实际聚合次数、返回完整度、延迟、各来源健康度。
- 脱敏的搜索结果列表（不含真实链接与提取码），三类身份均可搜索
- 独立详情页支持公开摘要、登录后一键解锁、零余额免费复看，以及[打开网盘、扫码与复制口令](#解锁后的网盘分享)
- 资源失效举报：仅已解锁者可报，四类原因，每人每资源限一次
- 新建兑换码的领取次数为所有账号共用的总次数，留空时总次数不限，同一账号可重复领取。编辑时码值固定，管理表单按领取总次数设置个人上限。统计周期与兑换码编辑需要配套的服务端版本。
- 个人中心：余额、流水、签到、兑换码、已解锁资源、工具收藏、我的投稿、设置与退出
- 工具库：按分类 / 标签 / 关键词浏览，登录后收藏与取消，投稿与编辑重审
- GitHub 榜单支持按主题浏览新秀、活跃、总 Star 与 Fork 排行，趋势榜按周期和语言切换。提供列表、个人海报模板、PNG、复制文案和来源链接。管理员可维护榜单、排序、用途与屏蔽状态。
- 消息面板：页顶红点、四类消息、逐条与全部已读、公开公告
- 管理专区（`/admin/*`）复用门户导航与主题，管理员身份确认后才加载管理数据，接口权限由服务端校验
- 主题三档（亮 / 暗 / 跟随系统），顶栏消息入口，移动端底栏
- 微信小程序：一个 AppID，搜索 / 我的 / 详情 / 关于我们 / Web 扫码确认

> 广告奖励与关注公众号奖励默认关闭，待流量主与运营素材就绪后再启用。原型中的积分、身份与数据均为演示值，不可作为服务默认值。

## 技术栈

| 端 | 技术 |
|---|---|
| Web | Vue 3 + TypeScript + Vite + Pinia + Vue Router + Element Plus |
| 小程序 | 原生微信小程序框架 |
| 共用层 | `packages/shared`：API 类型与请求封装（两端共用类型，不共用 UI） |

不引入 SSR：本项目是登录后的工具型交互，SEO 收益低，SPA 即可满足。

## 目录结构

从[门户路由表](packages/web/src/router/portal.ts)按网址找页面。例如 `/account?tab=favorites` 先匹配 [AccountView.vue](packages/web/src/views/portal/account/AccountView.vue)，再由 `tab` 选中收藏面板。

```text
packages/
├── miniprogram/
│   ├── build.mjs               # 编译微信开发者工具可导入的项目
│   ├── src/pages/scan/         # 原生扫码页与生命周期
│   ├── src/scan/               # 场景解析、状态和互斥提交
│   ├── src/basic/              # 基础版页面、状态和会话请求
│   ├── src/api/                # 微信登录和确认请求
│   └── tests/                  # 宿主替身与原生页面测试
├── shared/src/                 # 跨端请求客户端、类型与公开入口
└── web/src/
    ├── main.ts                 # 挂载 Vue、Pinia 和 Router
    ├── App.vue                 # 加载站点与会话，承载路由和登录弹窗
    ├── router/                 # index.ts 组装路由，portal.ts 与 admin.ts 分区注册
    ├── layouts/portal/         # 门户页头、导航、页脚、未读提示与页面缓存
    ├── layouts/admin/          # 管理权限、栏目切换、草稿生命周期与审计记录
    ├── views/admin/            # 来源、搜索行为、接口限流、积分规则、工具、榜单、用户、兑换码、审核、统计、举报、站点内容
    ├── views/portal/           # 路由页面与各页面私有实现
    │   ├── home/               # 首页、热词和星轨
    │   ├── search/             # 搜索结果、筛选与分页
    │   ├── resource/           # 资源详情、解锁与举报
    │   ├── tools/              # 工具目录、筛选与收藏入口
    │   ├── github/             # 榜单查询与用户模板偏好
    │   └── account/
    │       ├── AccountView.vue # 页面入口，组合页签并处理导航
    │       ├── account.css     # 个人中心样式
    │       ├── panels/         # 已解锁、流水、收藏、投稿、设置
    │       ├── components/     # 积分卡、插画、列表页脚
    │       └── composables/    # 积分、分页及各列表操作
    ├── modules/                # 登录、搜索框、消息、站点信息、工具投稿、榜单海报
    │   ├── admin/              # 配置草稿、排序、表单弹窗与并发处理
    │   └── records/            # 个人中心与管理列表共用游标分页
    ├── components/             # 无业务依赖的通用界面组件，如 AppIcon
    ├── api/                    # HTTP 适配、游标分页及各业务接口
    ├── stores/                 # 跨页面的会话、站点配置与主题
    ├── styles/                 # 主题、基础样式、公共控件和内容布局
    └── utils/                  # 格式化与本地存储
```

### 从一个改动找到代码和测试

| 想改什么 | 从哪里开始 | 对应测试 |
|---|---|---|
| 工具收藏 | [工具库操作](packages/web/src/views/portal/tools/composables/useToolActions.ts)与[个人中心收藏面板](packages/web/src/views/portal/account/panels/FavoritesPanel.vue)分别管理各自的交互。[收藏列表逻辑](packages/web/src/views/portal/account/composables/useFavorites.ts)和工具库调用同一个 [tools API](packages/web/src/api/tools.ts) | [工具操作](packages/web/tests/unit/views/portal/tools/useToolActions.test.ts)、[个人记录](packages/web/tests/components/account/Records.test.ts)、[浏览器流程](packages/web/e2e/portal/tools.spec.ts) |
| 工具投稿 | 改表单看 [SubmissionDialog.vue](packages/web/src/modules/tools/SubmissionDialog.vue)，改草稿、冲突处理或重试看 [useSubmission.ts](packages/web/src/modules/tools/useSubmission.ts)。两个页面共用这套实现 | [投稿表单](packages/web/tests/components/tools/SubmissionDialog.test.ts)、[工具库](packages/web/tests/components/tools/ToolsView.test.ts) |
| 搜索分页 | 从[结果页](packages/web/src/views/portal/search/SearchView.vue)进入[列表状态](packages/web/src/views/portal/search/composables/useSearchResults.ts)，请求参数在[搜索接口](packages/web/src/api/search.ts) | [分页集成测试](packages/web/tests/integration/search-pagination.test.ts) |
| 管理配置 | 从[管理路由](packages/web/src/router/admin.ts)找页面，[配置字段](packages/web/src/modules/admin/config/fields.ts)界定可提交范围，[草稿与冲突](packages/web/src/modules/admin/config/useDrafts.ts)管理版本，[配置接口](packages/web/src/api/admin/config.ts)读取响应头 | [跨页保存](packages/web/tests/integration/admin-config.test.ts)、[排序](packages/web/tests/components/admin/OrderedList.test.ts)、[管理端浏览器流程](packages/web/e2e/admin/config.spec.ts) |
| 工具审核 | [审核列表](packages/web/src/views/admin/review/ReviewView.vue)组合版本对比和操作弹窗。[审核操作](packages/web/src/views/admin/review/composables/useDecision.ts)与投稿共用[工具字段](packages/web/src/modules/tools/ToolFields.vue)和[表单校验](packages/web/src/modules/tools/useToolDraft.ts) | [版本对比](packages/web/tests/components/admin/Comparison.test.ts)、[审核与冲突](packages/web/tests/integration/admin-review.test.ts) |
| 数据统计与举报 | [统计汇总](packages/web/src/views/admin/stats/stats.ts)按所选周期计算合计和来源成功率。[举报处理](packages/web/src/views/admin/reports/composables/useResolution.ts)管理单次核验、处理与刷新 | [汇总规则](packages/web/tests/unit/views/admin/stats.test.ts)、[举报与核验](packages/web/tests/integration/admin-reports.test.ts)、[浏览器流程](packages/web/e2e/admin/moderation.spec.ts) |
| 站点配置 | [站点页面](packages/web/src/views/admin/site/SiteView.vue)使用共用草稿，组合站点信息、二维码和独立公告。[图片编辑](packages/web/src/views/admin/site/composables/useQrEditor.ts)与[公告编辑](packages/web/src/views/admin/site/composables/useNoticeEditor.ts)分别调用[站点管理接口](packages/web/src/api/admin/site.ts) | [配置与公告](packages/web/tests/integration/admin-site.test.ts)、[图片](packages/web/tests/integration/admin-qr.test.ts)、[浏览器流程](packages/web/e2e/admin/site.spec.ts) |
| 运营二维码 | [门户布局](packages/web/src/layouts/portal/PortalLayout.vue)用同一个[二维码列表](packages/web/src/layouts/portal/components/QrRail.vue)适配右侧浮栏和页脚，复用[单图预览](packages/web/src/modules/site/QrPreview.vue) | [交互与断点](packages/web/tests/components/site/Channels.test.ts)、[浏览器流程](packages/web/e2e/portal/channels.spec.ts) |

### 新代码放在哪里

- 新门户页面在 `router/portal.ts` 注册。页面入口放在 `views/portal/<业务>/<名称>View.vue`。简单页面可以平铺，组件和状态逐渐增多时按需建立 `components/`、`composables/`。有独立页签时再建 `panels/`。
- 页面内部用相对路径。跨目录通过 `@/` 引用源码。多个页面需要同一业务能力时提取到 `modules/<业务>/`，避免互相导入页面私有文件。通用界面组件放在 `src/components/`，不依赖具体页面或业务模块。
- 接口按业务归属放在 `api/<业务>.ts`。例如个人中心从 `points.ts` 读流水、从 `resource.ts` 读已解锁资源、从 `tools.ts` 读收藏和投稿。跨端契约由 `@panmi/shared` 导出，共享包不依赖 Vue、DOM 或微信运行时。
- 筛选、草稿与加载状态由对应页面或模块维护，跨页面同步的身份与配置放入 Pinia。公共样式由 `styles/index.css` 加载，专用样式由所属组件引入。
- 管理页面在 `router/admin.ts` 按需加载，放在 `views/admin/<业务>/`，接口放在 `api/admin/`。原生小程序在 `packages/miniprogram`。`src/pages/scan` 组合页面与生命周期，`src/scan` 处理状态和提交互斥，`src/api` 对接微信宿主和服务端。扫码数据类型由 `packages/shared` 提供。

### 页面拆分与代码评审

- 页面负责路由和组件组合。业务组件通过 props 与事件协作，异步流程交给同目录的组合函数，转换和校验提取为纯函数。例如资源详情由 `ResourceView.vue` 组合 `UnlockGate.vue` 和 `ResourceAccess.vue`，`useResourceAccess.ts` 管理复看、解锁与重新报价。
- 中文注释说明业务约束和原因，重点记录缓存失效、取消请求、幂等重试、身份隔离和降级策略。行为变化时同步更新注释。
- 所有前端功能、重构和修复随代码补齐单元测试，覆盖正常、边界、错误恢复和并发场景。修复缺陷保留回归用例。交付前执行 `npm run check`，涉及 Web 交互时另跑 `npm run test:e2e`。评审时检查模块职责、注释与测试断言。

### GitHub 榜单素材

仓库已包含 [十张海报底图和笔触图](packages/web/public/ranking-art/)。Web 构建会将它们复制到 `packages/web/dist/ranking-art/`，部署完整的 `dist` 目录即可，无需单独准备素材。

海报预览与 PNG 下载共用 [绘制逻辑](packages/web/src/modules/github/poster/)。更换底图时更新 `poster/templates.ts` 中的资源版本，更换 `github-ink.png` 时更新 `poster/renderer.ts` 中的资源版本。图片加载失败时，浏览器会绘制备用背景或笔触，仍可预览和下载海报。

## 自动化测试

在仓库根目录执行。首次使用先运行 `npm ci`，浏览器测试另需 `npx playwright install chromium --only-shell`。测试使用独立合成数据，无需启动 NestJS 或准备真实微信账号。

`@vue/test-utils` 在仓库根目录声明，确保 npm 能对其引入的 `js-beautify` 应用 `glob` 和 `minimatch` 安全版本约束。待上游支持修复版后再移除对应的 `overrides`，并用 `npm ci`、`npm ls --all`、`npm audit` 和 `npm run check` 验证。

| 命令 | 范围 |
|---|---|
| `npm run check` | 类型检查及完整 Vitest 覆盖率检查。Web、shared、miniprogram 各包的语句、分支、函数、行覆盖率任一低于 100% 时失败 |
| `npm test` | 运行 shared 和 Web 的所有 Vitest 用例 |
| `npm run test:unit` | 共享客户端与 Web 单元测试 |
| `npm run test:component` | Vue Test Utils + jsdom 组件交互 |
| `npm run test:integration` | 路由、Pinia、页面与请求层集成 |
| `npm run test:coverage` | 在每个工作区的 `coverage/` 生成 Vitest 报告 |
| `npm run test:e2e` | 构建 Web，在 127.0.0.1:4173 启动临时预览并运行 Playwright |

### 测试文件放在哪里

```text
packages/
├── shared/
│   ├── src/
│   ├── tests/api/client.test.ts
│   └── vitest.config.ts
└── web/
    ├── src/
    ├── tests/
    │   ├── unit/            # 按源码目录组织，如 views/portal/search/query.test.ts
    │   ├── components/      # 组件行为，如 search/SearchBox.test.ts
    │   └── integration/     # 多模块协作，如 search-pagination.test.ts
    ├── e2e/
    │   ├── fixtures/        # 合成数据、接口拦截和状态
    │   ├── portal/          # 导航、搜索、解锁、个人中心、工具与榜单
    │   └── admin/           # 权限、配置、审核、统计、举报、二维码与公告
    ├── vitest.config.ts
    └── playwright.config.ts
```

Vitest 收集 `tests/**/*.test.ts`，需要 DOM 的用例在首行指定 `// @vitest-environment jsdom`。Playwright 收集 `e2e/**/*.spec.ts`。新增管理端浏览器用例放在 `packages/web/e2e/admin/`。生产代码不导入测试文件。

浏览器测试覆盖 320、375、980、981 和 1440 像素。375 和 1440 的首页、个人中心、工具库和榜单截图供人工对照，失败截图和追踪文件也输出到 `packages/web/test-results/`。这些文件和覆盖率报告都已忽略。测试通过只证明模拟响应下的前端行为，真实服务和微信扫码需要另行联调。

## 解锁后的网盘分享

手机与 PC 网页都在按钮上方显示本次消耗。点「立即解锁」直接按显示的分值提交，无二次弹窗。解锁费用为 0 时显示「免费解锁」。费用有变化时，需核对新分值后再点一次。

站内进入详情复用全站登录状态。仅当启动时 `/api/me` 遇到临时故障且概览含余额或已解锁标记时，网页自动补查一次。仍失败可在原卡片点「点击重试」。确认前仅展示公开信息，重试不提交解锁。

已登录页面切回前台时通过 `GET /api/me?avatar=0` 复核会话。同账号沿用头像，换人后在个人中心按需获取新头像。复核成功后再读取未读数，尚未解锁且空闲的详情卡会同步余额并重新核对授权。已显示的链接无需重复读取。

概览和分享链接各限时 10 秒。解锁请求限时 15 秒，结果不明时只读授权，不自动重发。确认仍未解锁后，用户可以再次点击按钮，同一页面内相同账号、资源和报价沿用原幂等键。

同一资源首次解锁和复看使用相同规则。复制、扫码和切换屏宽都不会再次扣分。列表和未解锁的摘要不展示真实链接或密码。

| 场景 | 使用方法 |
| --- | --- |
| Web 超过 720px | 「打开网盘」「复制链接」「扫码保存」使用去掉首尾空白的原地址。详情和扫码弹窗均可复制已有提取码，按钮不显示密码原文。二维码在本机按需生成，超过 1024 个 UTF-8 字节时改用复制。 |
| Web 720px 及以下 | 先点「打开＋网盘名称」访问分享页。打不开时点「复制口令」，打开对应 App 粘贴。也可单独复制链接或提取码。 |
| 微信小程序 | 解锁后点「复制口令」，切换至对应 App 粘贴。可单独复制链接和已有提取码，页面不直接拉起第三方 App。 |
| 磁力链接 | 复制原链接，在下载工具中新建任务并粘贴。有密码时单独复制，不生成网盘口令或二维码。 |

「复制口令」将标题、链接和可用的提取码按网盘格式组合成文本。能否自动识别取决于网盘 App、版本和剪贴板权限。识别失败时可改用浏览器打开复制的链接，按需粘贴提取码。

Web 点击一次直接复制。标准剪贴板接口缺失或被拒绝时，[复制逻辑](packages/web/src/components/useCopy.ts)会尝试兼容方式。任一方式成功都显示「已复制」，全部失败才全选原文供手动复制，点「返回」收起。小程序复制失败时显示可长按复制的内容。

### 各网盘的提取码规则

| 网盘 | 从分享链接读取 | 手机 Web 和小程序自动补充 | 口令中的密码标签 |
| --- | --- | --- | --- |
| 百度网盘、夸克网盘、迅雷云盘、123 云盘 | `pwd` | `pwd` | 提取码 |
| UC 网盘 | `pwd`、`code` | `pwd` | 提取码 |
| 115 生活 | `password` | `password` | 访问码 |
| 阿里云盘（含 alipan.com） | `pwd` | 不补 | 提取码 |
| 天翼云盘 | 使用接口返回值 | 不补 | 访问码 |
| 中国移动云盘、PikPak、光鸭云盘 | 使用接口返回值 | 不补 | 提取码 |

三端优先读取已识别分享页中的有效密码，先查查询参数，再查 `#` 后的片段。UC 在同一区域先查 `pwd`，再查 `code`。找不到有效值时使用接口的 `extractionCode`。例如 UC 的 `?code=Q1w2` 与接口的 `B234` 冲突时，三端都复制 `Q1w2`，保持链接不变。

自动补码仅适用于匹配规则的 HTTPS 分享页和 4 至 8 位字母、数字、下划线或短横线组合。只追加允许的字段或填入一个空字段。遇到签名、未知查询参数或异常密码时保留原地址。桌面端始终保留原地址。完整域名、路径和保护条件见[共享实现](packages/shared/src/share.ts)与[回归用例](packages/shared/tests/share.test.ts)。

## 本地运行

使用 Node 24.15.0 和 npm 11.12.1，在仓库根目录执行。开发服务器将 /api 转发到 http://127.0.0.1:3300，需另行启动本机 API。没有 API 时可访问首页并切换主题，动态数据需连接服务。生产构建输出至 packages/web/dist。

```bash
npm ci                  # 安装 workspace 依赖
npm run dev:web         # http://127.0.0.1:5173，等同 npm run dev，支持 Vite 热更新
npm run dev:mini        # 模拟器直连本机 3300，微信开发者工具导入 packages/miniprogram/dist
npm run dev:mini:lan    # 真机调试，先启动同级 panmi-server 的 dev:api:lan
npm run typecheck
npm test
npm run build
```

```bash
npm run build:mini      # 构建小程序，使用微信开发者工具导入 packages/miniprogram/dist
```

## 页面路由（Web）

| 路径 | 页面 |
|---|---|
| `/` | 首页发现与搜索入口 |
| `/faq` | 全部问答，支持分类和本地搜索 |
| `/about` | 公开作者主页。首页「认识作者」默认关闭，关闭入口仍可直接访问 |
| `/search?keyword=…` | 结果列表（筛选状态随导航保留） |
| `/resource/:id` | 独立详情页（可直接访问与刷新，返回不重置列表） |
| `/account?tab=…` | 个人中心（账户、积分、流水、已解锁、收藏、投稿、设置） |
| `/tools` | 工具库 |
| `/github` | GitHub 榜单，按公开配置显示 |

关于我们、登录和消息以弹层或面板呈现。管理员点击「管理」可回到本次会话上次访问的栏目。直接访问 `/admin` 默认进入来源页。

| 管理地址 | 维护范围 |
|---|---|
| `/admin/sources`、`/admin/search` | 频道、插件、网盘排序与目录同步，首屏等待、后台补齐和搜索缓存 |
| `/admin/limits` | 查看接口默认限额、设置覆盖值和恢复默认值 |
| `/admin/rules` | 签到、工具采纳奖励和解锁消耗 |
| `/admin/tools`、`/admin/rankings` | 工具分类、投稿规则、榜单模板、试查与仓库内容维护 |
| `/admin/users`、`/admin/codes` | 查询用户、调分与状态调整，创建、复制、编辑、停用兑换码和查询领取记录 |
| `/admin/review` | 从工具库进入。按状态、可见性和关键词筛选，比较候选与已发布版本，编辑、审核、隐藏、恢复或删除 |
| `/admin/stats` | 搜索与解锁、每日明细、热门关键词和来源质量。按北京时间统计，默认近 7 天，可选近 30 天、近 90 天或全部历史 |
| `/admin/reports` | 从统计页进入。筛选举报、按需核验链接、填写理由后隐藏或删除资源、忽略举报 |
| `/admin/site` | 站点信息、默认主题、提示、种子热词、反馈目标、二维码及公告管理。仅超级管理员可编辑作者资料和首页作者入口 |

站点配置使用单独的版本。上传二维码后先预览草稿，保存站点配置才公开。未启用入口时隐藏二维码。视口宽度至少 1100px 且高度至少 620px 时在右侧直接展示二维码，其他尺寸在页脚展示。默认展示前两张，更多图片在右侧上下滚动、页脚左右滑动时按需加载。反馈目标留空时隐藏，支持邮箱或不带登录信息的 HTTPS 链接。

公告可以保存为草稿、发布、更新、下线和恢复。发布操作独立于站点配置。公告编辑和状态切换需要携带 revision，版本冲突后先刷新核对。公开公告从页脚「关于我们」查看。

审核和举报按单条记录确认。管理员编辑已有发布版本的工具时保留候选稿，通过审核才会以候选稿替换发布版本。版本或状态冲突时需刷新核对。举报核验信息只保留在当前处理弹窗，结案后列表不再提供入口。

配置草稿仅保存在当前管理员的页面内存中。切换栏目保留修改，撤销只恢复本页。来源与搜索行为共享一个版本，工具分类与榜单共享另一个版本。提交时仅将本页字段合入最新已知版本，冲突后需对照并重新确认。目录同步与回退要求先处理来源和搜索草稿。内容维护独立保存，不发布榜单配置。

Vue Router 使用 history 模式时，服务端需配置 fallback：`try_files $uri $uri/ /index.html;`。

## 后端 API 约定

前端依赖以下接口（路径与用途；请求 / 响应字段以私有文档库的 `contracts/openapi.yaml` 为准）。错误响应遵循统一结构 `{ code, message, requestId, fields? }`：用 `code` 分支，`message` 展示，`requestId` 排查，字段错误定位到表单项。

会话通过服务端下发的 Cookie 维持（Web 为 `pm_session`，扫码配对为 `pm_scene`），前端不自行签发或长期保存令牌；退出调用注销接口清除会话。

### 公开接口（游客可用）

| 接口 | 用途 |
|---|---|
| `GET /api/health` | 就绪检查 |
| `POST /api/auth/mini/dynamic-key` | 已登录的小程序获取一次性网页登录密钥 |
| `POST /api/auth/mini/dynamic-key/status` | 小程序用签发时的 ticket 核对当前密钥是否有效 |
| `POST /api/auth/dynamic-key` | 网页以 JSON 提交 code，成功后写入网页会话 Cookie |
| `POST /api/auth/qrcode` | 申请登录码（返回 scene 与配对凭证 Cookie） |
| `POST /api/auth/status` | 扫码状态轮询（携带配对凭证，确认后一次性兑换会话） |
| `POST /api/auth/mini/session` | 主动微信登录，返回仅在内存使用的小程序凭证 |
| `DELETE /api/auth/mini/session` | 撤销当前小程序会话 |
| `POST /api/auth/miniprogram` | 小程序确认或取消扫码 |
| `GET /api/config/public` | 门户公开配置白名单（站点信息、热词、积分展示、二维码入口） |
| `GET /api/search` | 搜索脱敏结果，`snapshot` 配合 `poll=1` 获取进度。Web 用 SSE，异常时和小程序一样用 JSON 轮询 |
| `GET /api/search/hot-keywords` | 热词榜 |
| `GET /api/search/suggest` | 输入联想（`q`） |
| `GET /api/resource/:id` | 资源公开摘要与报价，登录后同时返回本人余额。身份暂不可用时可在详情卡重新确认 |
| `GET /api/tools` | 浏览工具（`keyword/category/tag/cursor`） |
| `GET /api/github/rankings/:id/results` | V2 榜单，按来源传 mode、period 和可选语言 |
| `GET /api/notices` | 公开公告 |
| `GET /api/qr-images/:imageKey` | 在用二维码图片 |

### 登录后接口

| 接口 | 用途 |
|---|---|
| `GET /api/me` · `POST /api/auth/logout` | 当前身份 · 注销 |
| `GET /api/points/balance` · `GET /api/points/transactions` | 余额及签到状态 · 流水 |
| `POST /api/points/signin` · `POST /api/points/redeem` | 签到 · 兑换（需 `Idempotency-Key`） |
| `POST /api/resource/:id/unlock` | 确认解锁（需 `Idempotency-Key`，确认后才扣分） |
| `GET /api/resource/:id/detail` | 复看已解锁链接（不扣分） |
| `GET /api/resources/unlocked` | 已解锁记录 |
| `POST /api/resource/:id/report` | 举报已解锁资源（需 `Idempotency-Key`） |
| `POST /api/tools` | 提交工具 |
| `GET /api/tools/mine` · `GET /api/tools/favorites` | 我的投稿 · 收藏的工具 |
| `PUT /api/tools/:id` · `DELETE /api/tools/:id` | 编辑投稿 · 删除投稿（删除需 `If-Match`） |
| `PUT /api/tools/:id/favorite` · `DELETE /api/tools/:id/favorite` | 收藏 · 取消收藏 |
| `GET /api/messages` · `GET /api/messages/unread-count` | 消息列表 · 未读数 |
| `PUT /api/messages/:id/read` · `PUT /api/messages/read-all` | 单条已读 · 全部已读 |

### 管理接口（管理员与超级管理员，服务端校验）

`GET/PUT /api/admin/config/:key`（带 `If-Match` / `ETag`）、`GET /api/admin/audit`、`GET/POST /api/admin/search-catalog`、`GET /api/admin/tools`、`PUT /api/admin/tools/:id/review`、`PUT /api/admin/tools/:id/visibility`、`GET /api/admin/reports`、`GET /api/admin/reports/:id`、`PUT /api/admin/reports/:id/resolve`、`GET/POST /api/admin/redeem-codes`、`PUT /api/admin/redeem-codes/:id/disable`、`GET /api/admin/redeem-codes/:id/records`、`GET /api/admin/users`、`POST /api/admin/users/:id/points`、`PUT /api/admin/users/:id/status`、`PUT /api/admin/users/:id/role`（仅超级管理员）、`GET /api/admin/stats`、`GET/POST /api/admin/notices`、`PUT /api/admin/notices/:id`、`POST /api/admin/qr-images`。

- 榜单配置与工具分类共用 `tool_config` 和版本校验。`POST /api/admin/github/preview` 试查单个草稿，不发布。
- `GET/PUT /api/admin/github/:id/content` 查询与修订仓库用途、屏蔽或恢复。每条记录独立校验 revision，写冲突时保留输入并比对最新内容。
- `POST /api/admin/qr-images` 使用 multipart 表单的 `file` 字段，上传与新建公告均需 `Idempotency-Key`。公开配置仅返回启用项的展示信息和图片地址。
- 管理操作均由服务端验证权限。

### GitHub 榜单接入

按公开配置 `tools.githubBoards` 的顺序显示，空数组隐藏入口。新秀和活跃分别按创建时间和推送时间筛选，展示累计 Star。趋势榜保留来源顺序与周期新增值。列表、海报、导出共用当前结果，换模板不重新请求数据。

以纯文本展示人工用途或仓库原文，无需翻译服务。头像失败显示首字母。部分数据禁止导出和复制，缓存回退标明读取时间。校验并使用服务端返回的公开来源链接，在新标签页打开，缺少 API 链接时隐藏该入口。

### 接口限流

管理 → [接口限流](packages/web/src/views/admin/limits/LimitsView.vue)（`/admin/limits`）按游客 IP、普通用户 ID 设置每分钟请求频率。默认合计分别为 240 和 480。管理员与超级管理员登录后免通用计数。修改「收藏工具」只改变添加收藏的请求频率，已收藏数量和取消收藏的频率不变。

默认值和当前配置从 `GET /api/admin/config/rate_limit_config` 读取。界面按规则 ID 合并覆盖值，恢复单行会重置两列，全部恢复还会重置合计和密钥输错上限。点「保存并生效」后才写入。规则表和操作示例见私有文档库 `docs/盘觅-接口限流与默认值.md`，回归见[管理端浏览器用例](packages/web/e2e/admin/limits.spec.ts)。

### 客户端实现约定

- 列表用游标分页，加载失败只替换失败的页尾，不整页清空。
- 扫码轮询用 `POST` 并携带配对凭证；关闭弹窗 / 组件卸载 / 二维码过期必须停止轮询。
- 写操作（签到、兑换、解锁、举报、投稿、建码、发公告）带 `Idempotency-Key`；超时不代表失败，用原键与相同载荷重试。
- 工具投稿**没有独立查重接口**：点击提交后由服务端判重，重复时返回 `TOOL_DUPLICATE` 与 `fields.url`，前端展示提示并保留输入、聚焦网址，不要按当前列表阻止提交。
- 配置保存使用 `If-Match` / `ETag` 校验版本。遇到 `VERSION_CONFLICT` 时，对照开始编辑时的配置、本页输入和最新配置，自动合并互不冲突的字段。接口限流分别合并游客和普通用户频率。分类、榜单、来源、二维码按编码或 ID 匹配，名称、启用状态等字段独立合并。双方新增项位置相同时先排已发布项。删除与编辑同一项、同标识新增不同内容或双方重排共有项时，可逐项或批量选择。点「稍后处理」保留本次工作区内的选择，限流页面仍可搜索和翻页。有未保存修改时，核对后再点击「保存并生效」。
- 统一错误码见私有文档库 `contracts/error-codes.md`：如 `LOGIN_REQUIRED`（登录后恢复原操作）、`POINTS_INSUFFICIENT`（展示赚分入口）、`PRICE_CHANGED`（重新报价）、`USER_BANNED`（清会话回游客）、`RATE_LIMITED`（按 `Retry-After` 等待）。

## 账号和权限

登录后个人中心显示完整用户 ID。管理员与超级管理员都能进入管理专区。只有超级管理员能在用户管理中授予或撤销管理员权限。操作须核对用户 ID、填写原因并确认。角色变化后目标用户需重新登录，服务端统一校验权限。

## 微信扫码和动态密钥登录

网页在 720px 及以下默认展示动态密钥，较宽屏幕默认展示微信扫码，两种方式可以切换。先在小程序登录，打开「我的 → 动态密钥」，将六位密钥复制到本人打开的盘觅网页。密钥 60 秒有效，使用一次即失效。管理专区只展示微信扫码，管理员的小程序个人中心不提供密钥入口。模拟登录包仍使用本地账号选择器。


正常打开进入搜索页，扫码直达确认页，底部仅「搜索」和「我的」。游客可搜索，用户确认解锁才扣分。小程序与 Web 共享同一账号的余额、签到、兑换次数和授权。小程序使用独立 Bearer 凭证，退出只注销当前会话，进程结束后需重新登录。扫码不会自动登录小程序。

本机开发默认模拟登录。Web 从「登录」或「切换身份」选择测试账号，小程序在「我的」中选择。模拟器用 `dev:mini` 访问 http://127.0.0.1:3300/api。真机用 `dev:mini:lan`，自动读取相邻服务端的临时配对文件，预览时按需设置 `WX_APP_ID`，仅在可信内网使用。服务端整次重启后重新预览，禁止分享开发包。

本机微信真机预览先按服务端说明填写后端 .env，启动 dev:api:wechat 和 dev:search:wechat。客户端分别运行 `npm run dev:web:wechat`、`npm run dev:mini:wechat`，预览后在「我的 → 扫码登录网页版」扫码。仅限可信网络，不要分享配对包。

已有 HTTPS 微信后端联调需要 Web 设置 `VITE_AUTH_MODE=wechat`，小程序在运行 `dev:mini` 的终端中同时设置 `WX_APP_ID` 和 `WX_API_BASE`。后者是已配置微信 request 合法域名的 HTTPS 接口地址，路径以 `/api` 结束。发布构建 `build:mini` 也需要这两个变量。构建时都留空会生成游客预览包，禁止提交登录。只设置一项、使用 HTTP 或在地址内填写凭据会使发布构建失败。

扫码进入 `pages/scan/index` 后须手动确认或取消。浏览器轮询中断时会查询当前身份，无法恢复时可手动换码。登录成功后仍须本人确认解锁。小程序只接收临时场景号，AppSecret 仅配置在服务端。

`npm run check` 使用合成数据验证页面与授权流程，`npm run test:e2e` 验证浏览器交互。发布前还需在已配置的微信环境中验证真机扫码、过期、重复提交和双浏览器配对。

## 环境变量

见 `.env.example`。前端只配置 API 地址与小程序 AppID，**不存放任何密钥**，会话由服务端通过 Cookie 下发。

## 免责声明

本项目仅用于学习与技术交流。搜索结果来自公开渠道，本项目不存储任何文件、不提供资源下载、不保证链接有效性。使用者应遵守相关法律法规，不得用于任何盈利或违法用途。

## License

MIT
