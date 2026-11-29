# 上传到 HTTPS 静态托管（手机可离线玩）

本目录是导出好的网页版（release + PWA），共 56.1 MB，其中 index.wasm 37.7 MB。
构建标记：20261130-024257（页面 <meta name="earths-build"> 可查）

## 为什么要 git push

GitHub 网页版「上传文件」单文件上限 25 MB，而 index.wasm 有 37.7 MB；Cloudflare Pages 直传也是 25 MiB 限制。

## 一条命令部署（推荐）

    powershell -File tools/qa/web_host.ps1 -Push -GithubUser <你>

## 手动（GitHub Pages）

1. 新建空仓库（例如 earths-web），不要勾 README；
2. 本目录执行：

       git remote add origin https://<用户名>:<PAT>@github.com/<用户名>/earths-web.git
       git push -u origin main

3. Settings → Pages → Deploy from a branch → main / (root) → Save；
4. 等 1–2 分钟，手机打开 https://<用户>.github.io/earths-web/。

## 更新行为

- 本构建的 service worker 会 skipWaiting + clients.claim，且预缓存用 cache: 'reload'，
  页面监听 controllerchange 自动刷新 —— 部署后**刷新一次**即可拿到新版本（不需要清站点数据）；
- 首次访问仍需要联网（wasm/pck 各缓存一次）。

## 注意

- 首次加载约 27 MB（wasm gzip 后 10 MB + pck 17.5 MB）；
- 每次启动点一下画面解锁声音；
- 曲目是版权音乐，公开托管等于公开分发，请自行判断；
- service worker 的 cache 名随构建变化，旧缓存会在 activate 时清掉。

- 本构建包含 index.service.worker.js / index.manifest.json（支持离线与「添加到主屏幕」）