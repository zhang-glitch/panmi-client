# 盘觅（PanMi）· 前端

盘觅的前端与微信小程序源码。本项目提供云端资料线索的搜索、浏览与查看界面，采用 Vue 3 + 原生微信小程序实现。

> **注意**：本项目仅为前端，需要配套的服务端 API 才能正常运行。服务端为私有仓库，不对外开源。你可以按下方约定自行实现后端。

## 功能

- 关键词搜索，支持网盘类型、时间范围筛选与排序
- 脱敏的搜索结果列表（不含真实链接与提取码）
- 详情查看与积分解锁
- 积分中心（余额、流水、签到、兑换码、已解锁资源）
- 微信小程序：静默登录、搜索、解锁、激励视频广告

## 技术栈

| 端 | 技术 |
|---|---|
| Web | Vue 3 + TypeScript + Vite + Pinia + Vue Router + Element Plus |
| 小程序 | 原生微信小程序框架 |
| 共用 | API 类型定义、请求封装、常量（`packages/shared`） |

## 目录结构

```
panmi-client/
├── packages/
│   ├── shared/        # 共用的类型、请求封装、常量
│   ├── web/           # Vue 3 + Vite 网站
│   └── miniprogram/   # 原生微信小程序
└── .env.example       # 环境变量模板
```

## 本地运行

```bash
# Web
cd packages/web
npm install
cp ../../.env.example .env.local   # 填入你的后端地址
npm run dev

# 小程序
# 用微信开发者工具打开 packages/miniprogram 目录
# 在配置中填入后端地址与 AppID
```

## 后端 API 约定

前端依赖以下接口（路径与字段以实际后端为准）：

| 接口 | 用途 |
|---|---|
| `POST /api/auth/qrcode` | 获取登录用小程序码与 scene |
| `GET /api/auth/status?scene=` | 轮询扫码登录状态 |
| `GET /api/search` | 搜索（返回脱敏结果） |
| `GET /api/resource/:id/detail` | 详情解锁（消耗积分） |
| `GET /api/points/balance` | 积分余额 |
| `GET /api/points/transactions` | 积分流水 |
| `POST /api/points/redeem` | 兑换码兑换 |
| `GET /api/config/sources` | 来源配置（网盘类型等） |

## 环境变量

见 `.env.example`。前端不会存储任何密钥， JWT 通过接口下发后在本地保存。

## 免责声明

本项目仅用于学习与技术交流。搜索结果来自公开渠道，本项目不存储任何文件、不提供资源下载、不保证链接有效性。使用者应遵守相关法律法规，不得用于任何盈利或违法用途。

## License

MIT
