# Husky Hood

基于 56 cm 头围 AM-056 头模的哈士奇乳胶头套。使用 Three.js 的 WebGPU 渲染器，在不支持 WebGPU 的环境下尝试 WebGL 2。两者均不可用时，自动切换至 CPU 3D，直接绘制同一份 GLB 模型。CPU 模式使用简化光照，旋转速度取决于设备性能。

[打开 3D 查看器](https://longern.github.io/husky-hood/)　·　[半透明侧视图](https://longern.github.io/husky-hood/?view=side&opacity=35)　·　[下载 I 版头套 GLB](https://longern.github.io/husky-hood/docs/Husky.glb)

[![I 版的正面、45° 和侧面](review/I-views.png)](https://longern.github.io/husky-hood/)

## 查看模型

默认显示 I 版，首次加载头套与头模约 29 MB。I 版这次收薄了耳根，调整了耳背和耳窝，保留头围、眼孔和鼻尖位置。

进入页面后，可切换 A 至 I 版，拖动旋转，滚轮缩放。开启「头套半透明」可以检查眼孔、耳侧和后脑的相对位置。手机上点击右上角的设置按钮。可用 `?view=side&opacity=35` 直接显示半透明侧视图。

GLB 下载和三色上色参考随版本切换。下载的头套不含头模，GLB 以米为单位。模型仅用于外观和静态装配检查，尚未验证实际佩戴、视野和通风。

## 本地运行

已构建的静态站点位于 `docs/`。运行 `python3 -m http.server 3000 --directory docs` 后访问 <http://localhost:3000/>。

首次开发运行 `npm ci`。修改 `app.js`、`canvas-renderer.js`、`ring.json` 或 `docs/index.html` 后运行 `npm run build`，将生成的 `docs/app.js` 和根目录 `index.html` 一起提交。GitHub Pages 当前从 `main` 分支根目录发布，首页通过相对路径读取 `docs/` 内的资源。

## 重建 I 版

在 Python 3.12 虚拟环境中运行以下命令。建模使用毫米坐标，导出时换算为米。上色参考需要 Chromium 和中文字体。

```sh
python -m pip install -r model/requirements.txt
python -m playwright install chromium
bash model/rebuild.sh
```

重建后运行 `npm run build` 刷新页面中的文件版本号。重建会更新 `docs/Husky.glb` 和 `docs/Paint-Guide.pdf`。含头模的组合文件保存为 `build/Husky-AM056.glb`。A 至 H 版以历史 GLB 和 PDF 保留。

## 素材

AM-056 使用 [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 的 CC0 基础网格、亚洲男性形态和眼部资产。Three.js 采用 MIT 许可，详见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
