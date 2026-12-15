# Husky Hood

基于 56 cm 头围 AM-056 头模的哈士奇乳胶头套。使用 Three.js 的 WebGPU 渲染器，在不支持 WebGPU 的环境下尝试 WebGL 2。两者均不可用时，自动切换至 CPU 3D，直接绘制同一份 GLB 模型。CPU 模式使用简化光照，旋转速度取决于设备性能。

[打开 3D 查看器](https://longern.github.io/husky-hood/)　·　[半透明侧视图](https://longern.github.io/husky-hood/?view=side&opacity=35)　·　[下载 J2 版头套 GLB](https://longern.github.io/husky-hood/docs/Husky.glb)

[![J2 版的正面、45° 和侧面](review/J2-views.png)](https://longern.github.io/husky-hood/)

## 查看模型

默认显示 J2 版，首次加载头套与头模约 29 MB。J2 调整了耳根和太阳穴的轮廓，削薄了外眼角的孔壁，重新塑造了鼻翼、吻垫和下唇。它保留原头模、贯穿眼孔、后脑拉链及 I、J 两版的鼻尖位置。侧面鼻背按 0.1 mm 采样，未测到向上回翘。头顶和后脑按 AM-056 的实际轮廓留出空间。

进入页面后，可切换 H、I、J、J2 四个版本，拖动旋转，滚轮缩放。开启「头套半透明」可以检查眼孔、耳侧和后脑的相对位置。手机上点击右上角的设置按钮。支持 `?view=front`、`?view=45`、`?view=side&opacity=35` 等视图，也可以用 `?version=J&view=side` 直接对照上一版。

GLB 下载和三色上色参考随版本切换。下载的头套不含头模，GLB 以米为单位。模型仅用于外观和静态装配检查，尚未验证实际佩戴、视野和通风。

## 颧部与耳根修整

[比较修整前后的侧面、45° 和后上方](review/J2-fairing.png)。J2 保留原始头模、脸宽、眼孔、鼻尖及后脑拉链，放缓了眼孔下方到吻部的转折，并消除了耳根后侧形成的多边形折线。网页使用原灯光。

建模后运行 `python model/validate.py` 会对左右两侧各取两条截线，计算沿曲面 10 mm 范围内两端切线的方向差。颧部取 Y = 145 mm，头顶取 Z = −25 mm。颧部原取样点的角度由约 22.1° 降至 10.1°，耳根后方由约 25.4° 降至 3.5°。脚本同时检查相邻区域的最大角度。

## 头模与光照

[查看假人眼部](https://longern.github.io/husky-hood/?view=eyes&mask=off)　·　[查看佩戴效果](https://longern.github.io/husky-hood/?view=eyes)　·　[调整前后对比](review/J2-skin.png)

AM-056 保留原有的几何、眼球和瞳距。皮肤使用暖中性色，不再把头套投影写入顶点色。运行 `python model/skin.py` 可根据 `model/skin-base.npz` 中保存的原始头模灰度重新上色。脚本会先验证顶点顺序。

固定灯组由左前柔光、右前补光、后上方轮廓光和环境光组成。WebGPU 和 WebGL 2 使用基于物理的材质、矩形面光源和方向光阴影。CPU 模式以采样光源近似柔光，不计算实时投影。灯组在网页中生效，单独导入 GLB 时使用目标软件的灯光。

## 本地运行

已构建的静态站点位于 `docs/`。运行 `python3 -m http.server 3000 --directory docs` 后访问 <http://localhost:3000/>。

首次开发运行 `npm ci`。修改 `app.js`、`studio.js`、`canvas-renderer.js`、`ring.json` 或 `docs/index.html` 后运行 `npm run build`，将生成的 `docs/app.js` 和根目录 `index.html` 一起提交。GitHub Pages 当前从 `main` 分支根目录发布，首页通过相对路径读取 `docs/` 内的资源。

## 重建 J2 版

在 Python 3.12 虚拟环境中运行以下命令。建模使用毫米坐标，导出时换算为米。上色参考需要 Chromium 和中文字体。

```sh
python -m pip install -r model/requirements.txt
python -m playwright install chromium
bash model/rebuild.sh
```

重建后运行 `npm run build` 刷新页面中的文件版本号。重建会更新 `docs/Husky.glb` 和 `docs/Paint-Guide.pdf`。含头模的组合文件保存为 `build/Husky-AM056.glb`。H、I、J 版以历史 GLB 和 PDF 保留。重建时会读取 `docs/Husky-I.glb` 以校准鼻尖。

## 静态装配检查

在项目根目录运行 `python model/check_fit.py`，使用包围球筛选和分离轴测试检查头套、拉链与原假人之间的三角面相交。此检查仅针对当前静态姿态。[J2 纵切面与间隙采样](review/J2-fit.png) 中的最小采样值是头模顶点到壳体的距离估算，不能代替实物试戴。

## 素材

AM-056 使用 [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 的 CC0 基础网格、亚洲男性形态和眼部资产。Three.js 采用 MIT 许可，详见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
