# 盘觅（PanMi）· 前端

本仓库用于开发盘觅 Web 与微信小程序。当前处于开发准备阶段，正式客户端尚未初始化。下文列出目标功能、目录与联调约定。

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
| 共用层 | `packages/shared`：API 类型、请求封装、常量（两端共用类型，不共用 UI） |

不引入 SSR：本项目是登录后的工具型交互，SEO 收益低，SPA 即可满足。

## 目录结构

```
panmi-client/
├── packages/
│   ├── shared/                 # 共用类型、请求封装、常量
│   │   ├── src/types/          # resource / user / points / config 等类型
│   │   ├── src/api/            # request.ts + 各模块 api
│   │   └── src/constants/
│   ├── web/                    # Vue 3 + Vite（含 /admin 管理专区）
│   │   └── src/{views,router,stores,components,utils}
│   └── miniprogram/            # 原生小程序
│       └── pages/{search,detail,me,login/confirm,about}
└── .env.example
```

## 本地运行（初始化后）

以下为计划提供的命令，待工作区清单、锁文件和脚本落地后执行。

```bash
npm ci                  # 安装 workspace 依赖
npm run dev             # 启动 Web，开发代理 /api 到本地 NestJS
npm run typecheck
npm test
npm run build
```

```bash
# 小程序：用微信开发者工具打开 packages/miniprogram，填后端地址与 AppID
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
