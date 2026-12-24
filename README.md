# Solpally 官网

产品介绍、精选角色展示、隐私政策、用户条款和用户支持。英文、繁体中文、日文。Node.js 预生成静态 HTML，部署到 Vercel。公共网站不接入聊天或用户登录；独立 Admin 通过同源代理访问现有后端，不在 Vercel 保存用户数据库或模型密钥。

## 备案期间临时页面

`site.config.json` 的 `filingMode` 当前为 `false`，官网使用正常页面。设为 `true` 时，首页、角色页面、HTML 导览及 404 只显示备案提示，隐私政策、使用条款和支持页面继续通过原网址访问。

备案通过后将 `filingMode` 设为 `false`，构建并部署即可恢复原官网；正式备案号按要求另行配置。`npm run check` 根据模式选择检查，`npm test` 同时验证正常官网与备案模式，包括协议正文不变、旧业务页面被替换及恢复行为。改动提交 Git 不等于已部署，需部署到 Vercel 后核对原协议直链和首页。

## 开发与验证

Node.js 22 或更新版本：

```powershell
npm.cmd ci
npm.cmd run dev
```

访问 `http://127.0.0.1:4317`；启动时构建一次，修改后重启即可。

```powershell
npm.cmd run build
npm.cmd run check
npm.cmd test
```

`check` 检查全部页面的链接、锚点、图片、多语言、公开角色、法律正文来源及下载状态。`test` 覆盖固定角色展示名单、千人源目录不自动扩充官网、旧分页与失效页面清理、下载及二维码状态切换。隔离测试输出保存在忽略目录 `.checks/`，不会发布测试角色。

公共内容可在无 JavaScript 时阅读。邮箱预约使用同源提交脚本，Admin 使用独立同源脚本。`qrcode` 仅作为构建依赖，用于生成上架后的下载二维码。

## 页面

| 用途                   | 默认网址                                      |
| ---------------------- | --------------------------------------------- |
| 首页 / Marketing URL   | `https://solpally.com`                        |
| 精选角色               | `https://solpally.com/characters`             |
| 人物详情               | `https://solpally.com/characters/onodera-rin` |
| Privacy Policy URL     | `https://solpally.com/privacy`                |
| Support URL            | `https://solpally.com/support`                |
| 使用条款               | `https://solpally.com/terms`                  |

繁中、日文分别加 `/zh-Hant`、`/ja` 前缀。语言切换保留当前页面与角色；名称、简介、年龄／职业、人物正文保留角色默认语言。详情统一返回精选角色列表。

官网固定展示当前选定的 10 位角色，更多角色引导到 App 了解；App 仍分期相遇；网页介绍不代表角色此刻可以聊天。`/admin` 为独立管理员登录入口，不放入公共导航或站点地图。

管理员后台文档见 [docs/ADMIN_V1.md](docs/ADMIN_V1.md)，支持账号密码登录（固定七天）、统计、用户查询/编辑及停用/恢复。后端默认关闭；先按文档完成服务器更新、隐藏输入初始化 root 密码、配置 ADMIN_ENABLED，再部署官网。初始密码不包含在仓库中，Vercel 无需配置管理员凭据。

Admin 的只读请求设有 10 秒超时和最多两次重试；写操作不自动重复。网关故障不被当作登录过期，概览和趋势分别加载并提供单独重试。请求策略测试包含在 `npm test`。可选浏览器故障注入验证使用 `npm run test:admin-browser`，需已安装的 `@playwright/test` 与 Chromium；可通过 `PLAYWRIGHT_MODULE_PATH` 指定已有模块路径，通过 `ADMIN_BROWSER_EXECUTABLE` 指定 Chrome 可执行文件。验证只使用本地假数据，不登录生产账号。

## 内容与样式

采用已确认 Pinterest 风格：白／暖白底、黑色大标题、`#e60023` 主操作、16/32px 圆角、图片优先。不使用 Pinterest 专有字体。Logo 与下载区插画使用用户已确认的女孩／月亮素材，导航图标已压缩为 128px。

首页突出安心倾诉、一次只与一位角色聊天、丰富角色阵容和丰满设定。不在页面显示角色总数或分页提示，首页和列表提供探索更多角色的 App 引导。隐私介绍不承诺第三人绝对无法访问，与实际云端和 AI 数据处理保持一致。

| 文件                        | 用途                                                          |
| --------------------------- | ------------------------------------------------------------- |
| `site.config.json`          | 域名、联系信息、下载链接、官网固定展示名单、首页精选角色 ID |
| `content.json`              | 营销、导航和支持文案                                          |
| `legal.json`                | 与 App 同源的协议副本                                         |
| `characters.json`           | 自动同步的公开角色快照，不手工编辑                            |
| `public/assets/characters/` | 带内容哈希的角色图片                                          |
| `public/styles.css`         | 设计变量、组件、响应式、焦点与减少动画适配                    |
| `scripts/site.mjs`          | 页面模板                                                      |
| `scripts/build.mjs`         | 静态页面、元数据、站点地图与失效页面清理                |

`showcaseCharacterIds` 明确指定当前 10 位角色，最多允许 10 个唯一 ID。构建只生成选定人物的列表及详情，不生成人物分页；站点地图只列出选定人物。旧生成文件按清单逐个清理，保留其他文件。

## 下载入口

`appStoreUrl` 留空时，下载区显示 iOS 和 Android 邮箱预约，可同时选择两个平台。Vercel 将 `POST /api/launch-notify` 转发至后端的 `POST /v1/launch-notify`，由后端校验、去重并保存。首次开放预约时，先部署后端并完成 Alembic 迁移 `0027`，再部署官网。用户可通过隐私政策列出的支持邮箱取消预约。本阶段仅收集预约，发送及通知完成后的清理随上线通知功能实现。

正式上架后将该字段设置为实际 `https://apps.apple.com/...` 链接并部署，iOS 下载入口切换至商店，Android 预约继续开放；桌面端同时展示构建生成的本地下载二维码。

## 角色同步

若 App 仓库 `luna-ai` 与官网位于同一个父目录，本地 `build`、`dev`、`check` 只同步 `showcaseCharacterIds` 中选定的已发布角色及图片。Vercel 仅使用提交的官网快照，无需 App 仓库、服务器或 API Key。

其他路径可显式指定：

```powershell
npm.cmd run sync:characters -- --app-root D:/workspace/luna-ai
npm.cmd run sync:characters:check -- --app-root D:/workspace/luna-ai
```

来源为 App 的 `content/characters/catalog.generated.json` 和 `public.generated.json`。仅对固定展示名单中状态为 `published` 的角色导出白名单字段：名称、语言、年龄、职业、简介、头像、立绘和公开人物档案。不导出运行提示词、内部设定指令、用户数据或关系状态。图片复制前验证 SHA-256，不调用 AI 或重新生成图片。

App 新增角色不会自动扩充官网。若需更新当前展示角色的资料，先在 App 仓库构建正式角色包，再本地构建官网，提交生成的快照与图片。更换展示人物需要显式修改 `showcaseCharacterIds`；人物缺失或未发布时构建失败，不自动替换。Vercel 不会自动读取另一个仓库未提交的修改；无须手动操作数据库或逐一填写网页。

## 法律正文同步

App 的 `apps/mobile/src/content/legal.json` 是正文来源。本仓库 `legal.json` 是同步副本，不在营销文案中另写协议。

在 App 仓库执行：

```powershell
python scripts/sync_legal_content.py --web-root D:/workspace/solpally-web
python scripts/sync_legal_content.py --web-root D:/workspace/solpally-web --check
```

提交两个仓库并部署网站。构建校验主体、邮箱及域名一致；协议日期使用法律源日期。本次视觉与角色目录改版未修改法律正文。

## 站点地图与 SEO

- XML 入口：`https://solpally.com/sitemap.xml`，为 sitemap index，按每千个页面拆分。覆盖三种语言的首页、精选角色列表、选定角色详情、协议、支持和 HTML 导览；不包含 404、管理入口或未发布角色。
- XML 为每个页面提供相互对应的 `hreflang`（含自身与 `x-default`），人物详情包含公开立绘的图片网址。普通页面日期来自 `site.config.json.updatedAt`，协议来自 `legal.json.updatedAt`；日期表示内容更新，不在每次构建时自动改成今天。
- HTML 导览：`/sitemap`、`/zh-Hant/sitemap`、`/ja/sitemap`，页脚均有入口，包含精选角色列表与选定人物详情链接，不包含人物分页。
- 每页有自身 canonical、标题、描述、Open Graph、Twitter Card 和语言版本。首页分享图为 1200×630，人物分享使用对应头像。
- 内嵌 JSON-LD 是不可执行的数据，不加入浏览器业务脚本。提供 Organization、WebSite、WebPage／CollectionPage、目录 ItemList 和可见面包屑 BreadcrumbList。不把虚构角色标为真人，不伪造评分、价格或已上架状态。
- 404 不设置首页 canonical，不列入 sitemap，明确 `noindex,follow`。站点地图是发现入口，不保证收录、排名或富媒体结果。
- 角色目录卡片以 `target="_blank"` 新标签页打开，配合 `noopener noreferrer`；返回目录仍在当前页。浏览器设置可能决定以标签页或独立窗口呈现。

正式域名部署后，可在 Google Search Console 与 Bing Webmaster Tools 验证域名并提交 `https://solpally.com/sitemap.xml`。若使用 HTML 验证，把平台提供的**公开验证值**填入 `site.config.json.seo.googleSiteVerification` 或 `bingSiteVerification` 后部署；未填写时不会输出空验证标签。现有域名的 DNS 验证也可继续使用。这一步需使用网站所有者账号，本代码不会自动注册或提交。

实现依据：[Google 多语言版本](https://developers.google.com/search/docs/specialty/international/localized-versions)、[站点地图](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)。

## Vercel 部署

导入 `Lonely7th/solpally-web`，根目录为仓库根，Framework 选 **Other**，Node.js 22+。`vercel.json` 已设置构建命令 `npm run build` 和输出目录 `dist`。无需环境变量。

绑定 `solpally.com`，DNS 使用 Vercel 控制台给出的值；确保生产站没有登录保护。推送绑定分支可触发自动部署。GitHub Actions 检查静态页面和功能回归，不提交或发布 App。

App API 与 Apple 生产／沙盒通知保持：

```text
https://open.aibusgo.com:8467
https://open.aibusgo.com:8467/v1/billing/apple/notifications
```

公共官网不调用该接口；Admin 的 `/admin-api/*` 单独代理到现有 `/v1/admin/*`，只使用独立 HttpOnly 管理会话 Cookie，不读取 App 用户令牌。`apiUrl` 是架构记录。请勿把 Apple 通知地址改为官网地址。

运营主体：Solpally Labs。支持邮箱：solpally@yeah.net。
