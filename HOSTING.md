# 上传到 HTTPS 静态托管（手机可离线玩）

本目录是导出好的网页版（release + PWA），共 55 MB，其中 index.wasm 37.7 MB。

## 为什么必须用 git push 或支持大文件的托管

GitHub 网页版「上传文件」单文件上限 25 MB，而 index.wasm 有 37.7 MB，所以要走 git push；
Cloudflare Pages 直传也有 25 MiB 单文件限制。

## 方案 A：GitHub Pages（推荐，免费）

1. 在 GitHub 新建一个**空仓库**（例如 $GithubRepo），不要勾选 README；
2. 在本目录执行（把 URL 换成你的仓库，PAT 用 GitHub 的 Personal Access Token）：

   `powershell
   git remote add origin https://<用户名>:<PAT>@github.com/<用户名>/earths-web.git
   git push -u origin master
   `

3. 仓库 Settings → Pages → Source 选 Deploy from a branch → 分支 master、目录 / (root) → Save；
4. 等 1–2 分钟，打开 https://<用户名>.github.io/earths-web/；
5. 手机浏览器打开同一地址**两次**（第一次装 service worker，第二次把 wasm/pck 拉进缓存）；
6. 菜单「添加到主屏幕」→ 之后断网也能玩。

## 方案 B：Netlify / Vercel

把本目录拖到 Netlify Drop（注意部分托管有单文件大小限制，若失败就用方案 A 或先分包）。

## 方案 C：只在内网玩（不推荐，无法离线）

web_play.ps1 -Lan 起 HTTP 服务，手机能玩但**不能离线**（Service Worker 需要 HTTPS）。

## 注意

- **需要联网打开两次**：第一次装 service worker（此时只缓存 html/js 等小文件），
  第二次由 service worker 接管后才会把 index.wasm + index.pck 写进缓存（实测缓存 55.2 MB）；
  两次完成后就可以断网/飞行模式打开；
- 每次启动仍需点一下画面解锁声音；
- 页面里的两首曲目是版权音乐，**公开托管等于公开分发**，请自行判断是否合适（更安全的做法：私有托管 + 访问控制）。
- godot 的 service worker 会按构建版本换 cache 名，改谱后重新导出并重新上传即可。

- ✅ 本构建包含 index.service.worker.js / index.manifest.json（支持离线与「添加到主屏幕」）