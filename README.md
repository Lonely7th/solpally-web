# Solpally 官网

Solpally Labs 的独立官网。英文、繁體中文、日本語；日系简约布局，沿用 App 已确定的角色图片与图标。运营主体和支持邮箱已经配置为 **Solpally Labs**、**solpally@yeah.net**。

网站是预生成的静态页面，不需要数据库、API Key、Python 服务或 Vercel 环境变量，也不会从后台读取用户数据。Vercel 部署由仓库所有者完成。

## 在 Vercel 部署

1. 在 Vercel 选择 **Add New → Project**，导入 `Lonely7th/solpally-web`。
2. Root Directory 使用仓库根目录；Framework Preset 选择 **Other**。
3. Build Command 为 `npm run build`，Output Directory 为 `dist`。仓库的 `vercel.json` 已配置这两个值，通常无需手动覆盖。
4. 使用 Node.js 22 或更新的受支持版本。无须添加环境变量。部署后先检查 Vercel 提供的访问地址。
5. 在项目 **Settings → Domains** 添加 `solpally.com`，按照 Vercel 当前显示的记录修改 DNS。
6. 替换根域名原来指向 `118.89.154.52` 的 A 记录，避免同时保留新旧目标。按控制台要求检查冲突的 AAAA/CNAME 记录；不要删除无关的邮箱、TXT 等记录。
7. `api.solpally.com` 目前不使用；如仍指向旧服务器，可以删除该子域名的解析。网站不需要该地址。
8. 确保生产网站可供所有访客访问，不被 Vercel 登录保护挡住；检查下面的页面都能通过 HTTPS 打开。

后续推送至 Vercel 绑定的生产分支可触发网站自动更新，无需重装 App。

参考：[Vercel 自定义域名](https://vercel.com/docs/domains/working-with-domains/add-a-domain)、[项目配置](https://vercel.com/docs/project-configuration)。DNS 具体数值以你自己的 Vercel 项目页面为准。

## 页面和 App Store 网址

| 用途                 | 英文默认地址                   |
| -------------------- | ------------------------------ |
| 官网 / Marketing URL | `https://solpally.com`         |
| Privacy Policy URL   | `https://solpally.com/privacy` |
| Support URL          | `https://solpally.com/support` |
| 补充使用条款         | `https://solpally.com/terms`   |

繁体中文页面在 `/zh-Hant/`，日文页面在 `/ja/`；例如 `/zh-Hant/privacy`、`/ja/support`。语言导航在相同页面类型之间切换，角色名称及介绍保留其原生语言。

App 尚未正式上架，因此首页显示“即将于 iPhone 推出”，不提供虚假的下载按钮。上架后将 `site.config.json` 的 `appStoreUrl` 设置为实际的 `https://apps.apple.com/...` 链接，重新部署即可显示下载入口。

`/admin` 暂未实现，也不提供伪造的管理员登录页。后台 UI 和管理接口需要另行开发；当前地址返回 404。

## 与 App 后端的关系

App 和未来管理后台的业务 API 为：

```text
https://open.aibusgo.com:8467
```

本官网不代理聊天请求、不请求用户令牌，也不向任何客户端暴露服务端密钥。`site.config.json` 的 `apiUrl` 只是部署架构记录，不是网页调用入口。未来后台需要真实鉴权，并在 API 端允许精确的官网跨域来源。

Apple 的 App Store Server Notifications V2 **生产和沙盒**应继续使用后端地址：

```text
https://open.aibusgo.com:8467/v1/billing/apple/notifications
```

该通知地址不能改为本静态网站地址。App 的 Bundle ID、商品 ID、Apple 密钥不因官网部署改变。

## 本地开发

安装 Node.js 22 或更新版本，执行：

```powershell
npm.cmd ci
npm.cmd run dev
```

浏览器访问 `http://127.0.0.1:4317`。此项目不需要第三方运行依赖。修改后重启开发命令以重新生成页面。

```powershell
npm.cmd run build
npm.cmd run check
```

`check` 检查三种语言共 12 个页面的语言标记、站内链接、图片、联系信息及 API 隔离。已用 Chrome 验证桌面与手机视口的布局、语言导航及支持邮箱链接。

## 修改内容

- `site.config.json`：网站正式域名、运营主体、联系邮箱、下载链接、更新日期。
- `content.json`：三种语言的官网与支持文案。
- `legal.json`：与 App 同源的三种语言隐私政策及使用条款，构建时注入法律页面。
- `characters.json`：现有 App 角色的原生语言名称与介绍。
- `public/assets/`：从 Solpally 项目复制的已确定图片，独立于后端运行。
- `public/styles.css`：页面样式和响应式布局。
- `scripts/build.mjs`：生成静态 HTML、sitemap、robots 和 404 页面。

条款页面保留 [Apple 标准 EULA](https://www.apple.com/legal/internet-services/itunes/dev/stdeula/) 链接，并补充本产品的使用规则。隐私说明按当前 App 数据流编写；如果实际的数据保留、服务提供者或运营安排发生变化，应同步修改网站与 App 内说明。

## 上线验收

- 用手机移动网络访问首页、隐私、支持和条款页面，切换三种语言。
- 确认邮箱链接指向 `solpally@yeah.net`，该邮箱能实际接收用户邮件。
- 确认 API 在外部网络能返回 `{"ok":true}`，并在 App 测试 Apple 登录、角色图片、聊天和购买。
- 网站正式域名可用后再更新 App Store Connect 的 Privacy Policy / Support / Marketing URL。
- 本仓库没有配置任何自动提交审核或自动发布 App 的动作。


## 法律正文同步

App 的 `apps/mobile/src/content/legal.json` 是法律正文来源。本仓库 `legal.json` 为同步副本；不要再向营销文案 `content.json` 添加独立的隐私或条款正文。修改 App 后在 App 仓库运行：

```powershell
python scripts/sync_legal_content.py --web-root D:/workspace/solpally-web
python scripts/sync_legal_content.py --web-root D:/workspace/solpally-web --check
```

随后提交两个仓库。Vercel 部署新网站提交后，公开政策才会更新；App 内正文仍需刷新开发包或重建正式包。2026-12-04 版本补充个人资料、AI 处理、推送、保留／删除和相关选择。App Store Connect 隐私申报需另外更新，详见 App 仓库 `docs/APP_PRIVACY_REVIEW.md`。
