# Solpally 官网

产品介绍、公开角色目录、隐私政策、用户条款和用户支持。英文、繁体中文、日文。Node.js 预生成静态 HTML，部署到 Vercel，不接入聊天、用户登录、数据库或模型 API。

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

`check` 检查全部页面的链接、锚点、图片、多语言、公开角色、法律正文来源及下载状态。`test` 覆盖 0/1/10/11/20/1001 位角色、分页边界、站点地图分片、失效页面清理、下载及二维码状态切换。隔离测试输出保存在忽略目录 `.checks/`，不会发布测试角色。

页面无需浏览器 JavaScript；`qrcode` 仅作为构建依赖，用于生成上架后的下载二维码。

## 页面

| 用途                   | 默认网址                                      |
| ---------------------- | --------------------------------------------- |
| 首页 / Marketing URL   | `https://solpally.com`                        |
| 全部角色               | `https://solpally.com/characters`             |
| 后续分页（实际存在时） | `https://solpally.com/characters/page/2`      |
| 人物详情               | `https://solpally.com/characters/onodera-rin` |
| Privacy Policy URL     | `https://solpally.com/privacy`                |
| Support URL            | `https://solpally.com/support`                |
| 使用条款               | `https://solpally.com/terms`                  |

繁中、日文分别加 `/zh-Hant`、`/ja` 前缀。语言切换保留当前页面与角色；名称、简介、年龄／职业、人物正文保留角色默认语言。详情返回角色所在分页。

官网展示全部已发布官方角色，App 仍分期相遇；网页介绍不代表角色此刻可以聊天。`/admin` 仍为 404。

## 内容与样式

采用已确认 Pinterest 风格：白／暖白底、黑色大标题、`#e60023` 主操作、16/32px 圆角、图片优先。不使用 Pinterest 专有字体。Logo 与下载区插画使用用户已确认的女孩／月亮素材，导航图标已压缩为 128px。

首页突出安心倾诉、一次只与一位角色聊天、丰富角色阵容和丰满设定。数量来自实际目录，不足目标时显示扩充计划。隐私介绍不承诺第三人绝对无法访问，与实际云端和 AI 数据处理保持一致。

| 文件                        | 用途                                                          |
| --------------------------- | ------------------------------------------------------------- |
| `site.config.json`          | 域名、联系信息、下载链接、每页数量、目标数量、首页精选角色 ID |
| `content.json`              | 营销、导航和支持文案                                          |
| `legal.json`                | 与 App 同源的协议副本                                         |
| `characters.json`           | 自动同步的公开角色快照，不手工编辑                            |
| `public/assets/characters/` | 带内容哈希的角色图片                                          |
| `public/styles.css`         | 设计变量、组件、响应式、焦点与减少动画适配                    |
| `scripts/site.mjs`          | 页面模板                                                      |
| `scripts/build.mjs`         | 静态页面、分页、元数据、站点地图与失效页面清理                |

`charactersPerPage` 默认 **10**。角色按稳定 ID 排序；只生成实际存在的分页。站点地图每千条 URL 分片；构建根据文件清单逐个清理过期分页、人物页和旧二维码，保留其他文件。

## 下载入口

`appStoreUrl` 当前留空；导航、首页、列表、详情和支持页按钮进入本页上线说明，明确仍在审核，不提供虚假下载或邮件收集表单。

正式上架后将该字段设置为实际 `https://apps.apple.com/...` 链接并部署，所有入口自动切换至商店；桌面端同时展示构建生成的本地下载二维码。

## 角色同步

若 App 仓库 `luna-ai` 与官网位于同一个父目录，本地 `build`、`dev`、`check` 会自动同步公开角色及图片。Vercel 仅使用提交的官网快照，无需 App 仓库、服务器或 API Key。

其他路径可显式指定：

```powershell
npm.cmd run sync:characters -- --app-root D:/workspace/luna-ai
npm.cmd run sync:characters:check -- --app-root D:/workspace/luna-ai
```

来源为 App 的 `content/characters/catalog.generated.json` 和 `public.generated.json`。只导出 `published` 角色的白名单字段：名称、语言、年龄、职业、简介、头像、立绘和公开人物档案。不导出运行提示词、内部设定指令、用户数据或关系状态。图片复制前验证 SHA-256，不调用 AI 或重新生成图片。

App 内容变更时，先在 App 仓库构建正式角色包，再本地构建官网，提交生成的快照与图片。Vercel 不会自动读取另一个仓库未提交的修改；无须手动操作数据库或逐一填写网页。

## 法律正文同步

App 的 `apps/mobile/src/content/legal.json` 是正文来源。本仓库 `legal.json` 是同步副本，不在营销文案中另写协议。

在 App 仓库执行：

```powershell
python scripts/sync_legal_content.py --web-root D:/workspace/solpally-web
python scripts/sync_legal_content.py --web-root D:/workspace/solpally-web --check
```

提交两个仓库并部署网站。构建校验主体、邮箱及域名一致；协议日期使用法律源日期。本次视觉与角色目录改版未修改法律正文。

## Vercel

导入 `Lonely7th/solpally-web`，根目录为仓库根，Framework 选 **Other**，Node.js 22+。`vercel.json` 已设置构建命令 `npm run build` 和输出目录 `dist`。无需环境变量。

绑定 `solpally.com`，DNS 使用 Vercel 控制台给出的值；确保生产站没有登录保护。推送绑定分支可触发自动部署。GitHub Actions 检查静态页面和功能回归，不提交或发布 App。

App API 与 Apple 生产／沙盒通知保持：

```text
https://open.aibusgo.com:8467
https://open.aibusgo.com:8467/v1/billing/apple/notifications
```

官网不代理该接口，不读取用户令牌，`apiUrl` 只是架构记录，不在页面发起请求。请勿把 Apple 通知地址改为官网地址。

运营主体：Solpally Labs。支持邮箱：solpally@yeah.net。
