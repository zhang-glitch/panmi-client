# 盘觅（PanMi）· 前端

本仓库用于开发盘觅 Web 与微信小程序。Web 已实现门户导航、主题、搜索、资源详情、积分与个人中心五个页签。工具库、GitHub 榜和消息已接入基础功能，管理专区、小程序和真实微信联调尚未完成。下文列出完整目标功能、目录与联调约定。

## 开发从哪里开始

获授权的开发者先在配套私有文档库中阅读前端开发与 UI 交接指南，打开 `design-demos-v3/handoff.html`，按任务编号查看 V3 单屏交互稿。Web 从 P01-WEB-002 开始，小程序从 P01-WX-003 开始。每页对照桌面与手机布局、亮暗主题、键盘操作和异常恢复。公开仓库不包含私有交互稿、演示数据或未授权素材。

> **注意**：本项目仅为前端，需要配套的服务端 API 才能运行。服务端为私有仓库，不对外开源。接口路径与字段按下方约定实现，报文细节以私有文档库的 OpenAPI 契约为准。

## 功能

- 关键词搜索，支持网盘类型多选、时间范围、排序；20 条游标续页，区分加载中 / 部分结果 / 空 / 失败 / 终点
- 首页热词榜、输入联想（只查元数据）、一次性首次提示
- 脱敏的搜索结果列表（不含真实链接与提取码），三类身份均可搜索
- 独立详情页：公开摘要与报价 → 登录 → 确认解锁 → 复制；已解锁零余额可复看
- 资源失效举报：仅已解锁者可报，四类原因，每人每资源限一次
- 个人中心：余额、流水、签到、兑换码、已解锁资源、工具收藏、我的投稿、设置与退出
- 工具库：按分类 / 标签 / 关键词浏览，登录后收藏与取消，投稿与编辑重审
- GitHub 榜单支持按主题浏览新秀、活跃、总 Star 与 Fork 排行，趋势榜按周期和语言切换。提供列表、个人海报模板、PNG、复制文案和来源链接。管理员可维护榜单、排序、用途与屏蔽状态。
- 消息面板：页顶红点、四类消息、逐条与全部已读、公开公告
- 管理专区（`/admin/*`）：八个栏目，仅管理员可见，权限由服务端校验
- 主题三档（亮 / 暗 / 跟随系统），顶栏消息入口，移动端底栏
- 微信小程序：首发仅扫码确认登录；搜索 / 我的 / 详情 / 关于我们属第二期（V1.1）

> 广告奖励与关注公众号奖励默认关闭，待流量主与运营素材就绪后再启用。原型中的积分、身份与数据均为演示值，不可作为服务默认值。

## 技术栈

| 端 | 技术 |
|---|---|
| Web | Vue 3 + TypeScript + Vite + Pinia + Vue Router + Element Plus |
| 小程序 | 原生微信小程序框架 |
| 共用层 | `packages/shared`：API 类型与请求封装（两端共用类型，不共用 UI） |

不引入 SSR：本项目是登录后的工具型交互，SEO 收益低，SPA 即可满足。

## 目录结构

从 [路由表](packages/web/src/router/index.ts) 找页面。以搜索为例，[结果页](packages/web/src/views/search/SearchView.vue) 组织导航和展示，[筛选条](packages/web/src/views/search/SearchFilters.vue) 管理待选条件，[列表加载](packages/web/src/views/search/useSearchResults.ts) 管理续页、取消和重试，[搜索接口](packages/web/src/api/search.ts) 负责请求参数和响应类型。

```text
packages/
├── shared/src/
│   ├── api/client.ts           # 注入请求实现，统一处理服务端错误
│   ├── types/                  # 跨端配置、分页和资源契约
│   └── index.ts                # @panmi/shared 的公开入口
└── web/src/
    ├── main.ts                 # 挂载 Vue、Pinia 和 Router
    ├── App.vue                 # 启动配置与会话，管理页面缓存
    ├── router/                 # 路由与按需加载
    ├── layouts/portal/         # 门户布局、页头、页脚和两端共用导航
    ├── views/                  # 每个路由对应一个业务目录
    │   ├── home/               # 首页、热词、星轨插画
    │   ├── search/             # 结果、筛选、网址参数和分页
    │   ├── resource/           # 资源详情、解锁和举报
    │   ├── tools/              # 工具库
    │   ├── github/             # GitHub 榜
    │   └── account/            # 个人中心
    ├── components/             # 多处使用的图标、搜索框、登录框和消息面板
    ├── api/                    # http.ts 适配 fetch，其余文件按业务封装接口
    ├── stores/                 # 跨页面的 session、site、theme 状态
    ├── styles/                 # 主题变量、基础样式、公共控件和内容布局
    └── utils/                  # 格式化、本地存储
```

### 新代码放在哪里

- 新页面放在 `views/<业务>/<名称>View.vue`，在 `router/index.ts` 注册。专用组件、组合函数和 CSS 留在该业务目录。两个页面需要同一组件时再提取到 `components/`。
- 页面通过 `api/<业务>.ts` 调用服务。请求路径、请求头和序列化在接口层维护。跨端契约由 `@panmi/shared` 导出，共享包不依赖 Vue、DOM 或微信运行时。
- 页面内的筛选、草稿和加载状态由页面管理。跨页面的身份与配置才放入 Pinia。页面和组件通过 `@/` 引用 Web 源码，目录内用相对路径。
- 样式按使用范围归档。公共样式从 `styles/index.css` 加载，页面 CSS 由所属组件引入。
- 后续管理专区使用独立布局和按需加载的路由。原生微信小程序建在 `packages/miniprogram`，两者尚未初始化。

### 页面拆分与代码评审

- 页面负责路由和组件组合。业务组件通过 props 与事件协作，异步流程交给同目录的组合函数，转换和校验提取为纯函数。例如资源详情由 `ResourceView.vue` 组合 `UnlockGate.vue` 和 `ResourceAccess.vue`，`useResourceAccess.ts` 管理复看、解锁与重新报价。
- 中文注释说明业务约束和原因，重点记录缓存失效、取消请求、幂等重试、身份隔离和降级策略。行为变化时同步更新注释。
- 所有前端功能、重构和修复随代码补齐单元测试，覆盖正常、边界、错误恢复和并发场景。修复缺陷保留回归用例。交付前执行 `npm run check`，涉及 Web 交互时另跑 `npm run test:e2e`。评审时检查模块职责、注释与测试断言。

## 自动化测试

在仓库根目录执行。首次使用先运行 `npm ci`，浏览器测试另需 `npx playwright install chromium --only-shell`。测试使用独立合成数据，无需启动 NestJS 或准备真实微信账号。

`@vue/test-utils` 在仓库根目录声明，确保 npm 能对其引入的 `js-beautify` 应用 `glob` 和 `minimatch` 安全版本约束。待上游支持修复版后再移除对应的 `overrides`，并用 `npm ci`、`npm ls --all`、`npm audit` 和 `npm run check` 验证。

| 命令 | 范围 |
|---|---|
| `npm run check` | 类型检查及完整 Vitest 覆盖率检查。Web、shared 各包的语句、分支、函数、行覆盖率任一低于 100% 时失败 |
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
    │   ├── unit/            # 按源码目录组织，如 views/search/query.test.ts
    │   ├── components/      # 组件行为，如 search/SearchBox.test.ts
    │   └── integration/     # 多模块协作，如 search-pagination.test.ts
    ├── e2e/
    │   ├── fixtures/        # 合成数据、接口拦截和状态
    │   └── portal/          # 主题、导航、搜索与解锁
    ├── vitest.config.ts
    └── playwright.config.ts
```

Vitest 收集 `tests/**/*.test.ts`，需要 DOM 的用例在首行指定 `// @vitest-environment jsdom`。Playwright 收集 `e2e/**/*.spec.ts`。新增管理端浏览器用例放在 `packages/web/e2e/admin/`。生产代码不导入测试文件。

浏览器测试覆盖 320、375、980、981 和 1440 像素。375 和 1440 的首页和个人中心截图供人工对照，失败截图和追踪文件也输出到 `packages/web/test-results/`。这些文件和覆盖率报告都已忽略。测试通过只证明模拟响应下的前端行为，真实服务和微信扫码需要另行联调。

## 本地运行

使用 Node 24.15.0 和 npm 11.12.1，在仓库根目录执行。开发服务器将 /api 转发到 http://127.0.0.1:3300，需另行启动本机 API。没有 API 时可访问首页并切换主题，动态数据需连接服务。生产构建输出至 packages/web/dist。

```bash
npm ci                  # 安装 workspace 依赖
npm run dev             # 启动 Web，开发代理 /api 到本地 NestJS
npm run typecheck
npm test
npm run build
```

```bash
# 小程序（待开发）：用微信开发者工具打开 packages/miniprogram，填后端地址与 AppID
```

## 页面路由（Web）

| 路径 | 页面 |
|---|---|
| `/` | 首页发现与搜索入口 |
| `/search?keyword=…` | 结果列表（筛选状态随导航保留） |
| `/resource/:id` | 独立详情页（可直接访问与刷新，返回不重置列表） |
| `/points?tab=…` | 个人中心（账户、积分、流水、已解锁、收藏、投稿、设置） |
| `/tools` | 工具库 |
| `/admin/*` | 管理专区，仅 `role=admin` 可见 |
| `/github` | GitHub 榜单，按公开配置显示 |
| `/admin/rankings` | 工具库下的榜单配置与内容维护 |

关于我们、登录和消息以弹层或面板呈现。

Vue Router 使用 history 模式时，服务端需配置 fallback：`try_files $uri $uri/ /index.html;`。

## 后端 API 约定

前端依赖以下接口（路径与用途；请求 / 响应字段以私有文档库的 `contracts/openapi.yaml` 为准）。错误响应遵循统一结构 `{ code, message, requestId, fields? }`：用 `code` 分支，`message` 展示，`requestId` 排查，字段错误定位到表单项。

会话通过服务端下发的 Cookie 维持（Web 为 `pm_session`，扫码配对为 `pm_scene`），前端不自行签发或长期保存令牌；退出调用注销接口清除会话。

### 公开接口（游客可用）

| 接口 | 用途 |
|---|---|
| `GET /api/health` | 就绪检查 |
| `POST /api/auth/qrcode` | 申请登录码（返回 scene 与配对凭证 Cookie） |
| `POST /api/auth/status` | 扫码状态轮询（携带配对凭证，确认后一次性兑换会话） |
| `POST /api/auth/miniprogram` | 小程序确认或取消扫码 |
| `GET /api/config/public` | 门户公开配置白名单（站点信息、热词、积分展示、二维码入口） |
| `GET /api/search` | 搜索（脱敏结果，`keyword/type/range/sort/cursor`） |
| `GET /api/search/hot-keywords` | 热词榜 |
| `GET /api/search/suggest` | 输入联想（`q`） |
| `GET /api/resource/:id` | 资源公开摘要与报价 |
| `GET /api/tools` | 浏览工具（`keyword/category/tag/cursor`） |
| `GET /api/github/rankings/:id/results` | V2 榜单，按来源传 mode、period 和可选语言 |
| `GET /api/github/rankings/:id` | 兼容读接口，仅传旧版 period |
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

### 管理接口（需 `role=admin`，服务端强校验）

`GET/PUT /api/admin/config/:key`（带 `If-Match` / `ETag`）、`GET /api/admin/audit`、`GET/POST /api/admin/search-catalog`、`GET /api/admin/tools`、`PUT /api/admin/tools/:id/review`、`PUT /api/admin/tools/:id/visibility`、`GET /api/admin/reports`、`GET /api/admin/reports/:id`、`PUT /api/admin/reports/:id/resolve`、`GET/POST /api/admin/redeem-codes`、`PUT /api/admin/redeem-codes/:id/disable`、`GET /api/admin/redeem-codes/:id/records`、`GET /api/admin/users`、`POST /api/admin/users/:id/points`、`PUT /api/admin/users/:id/status`、`GET /api/admin/stats`、`GET/POST /api/admin/notices`、`PUT /api/admin/notices/:id`、`POST /api/admin/qr-images`。

- 榜单配置与工具分类共用 `tool_config` 和版本校验。`POST /api/admin/github/preview` 试查单个草稿，不发布。
- `GET/PUT /api/admin/github/:id/content` 查询与修订仓库用途、屏蔽或恢复。每条记录独立校验 revision，写冲突时保留输入并比对最新内容。
- 管理操作均由服务端验证权限。

### GitHub 榜单接入

按公开配置 `tools.githubBoards` 的顺序显示，空数组隐藏入口。`tools.githubRankingVersion=2` 使用 V2，缺省按兼容接口处理。新秀和活跃分别按创建时间和推送时间筛选，展示累计 Star。趋势榜保留来源顺序与周期新增值。列表、海报、导出共用当前结果，换模板不重新请求数据。

以纯文本展示人工用途或仓库原文，无需翻译服务。头像失败显示首字母。部分数据禁止导出和复制，缓存回退标明读取时间。校验并使用服务端返回的公开来源链接，在新标签页打开，缺少 API 链接时隐藏该入口。

### 客户端实现约定

- 列表用游标分页，加载失败只替换失败的页尾，不整页清空。
- 扫码轮询用 `POST` 并携带配对凭证；关闭弹窗 / 组件卸载 / 二维码过期必须停止轮询。
- 写操作（签到、兑换、解锁、举报、投稿、建码、发公告）带 `Idempotency-Key`；超时不代表失败，用原键与相同载荷重试。
- 工具投稿**没有独立查重接口**：点击提交后由服务端判重，重复时返回 `TOOL_DUPLICATE` 与 `fields.url`，前端展示提示并保留输入、聚焦网址，不要按当前列表阻止提交。
- 配置类保存走 `If-Match` / `ETag` 并发校验，`VERSION_CONFLICT` 时保留草稿并加载新版本比对。
- 统一错误码见私有文档库 `contracts/error-codes.md`：如 `LOGIN_REQUIRED`（登录后恢复原操作）、`POINTS_INSUFFICIENT`（展示赚分入口）、`PRICE_CHANGED`（重新报价）、`USER_BANNED`（清会话回游客）、`RATE_LIMITED`（按 `Retry-After` 等待）。

## 环境变量

见 `.env.example`。前端只配置 API 地址与小程序 AppID，**不存放任何密钥**，会话由服务端通过 Cookie 下发。

## 免责声明

本项目仅用于学习与技术交流。搜索结果来自公开渠道，本项目不存储任何文件、不提供资源下载、不保证链接有效性。使用者应遵守相关法律法规，不得用于任何盈利或违法用途。

## License

MIT
