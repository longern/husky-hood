# Husky Hood

哈士奇乳胶头套 3D 查看器。默认展示 **S10**，可以在同一机位切换到 S8、S7、S6、S5、S4 或 S。七个版本使用同一个 56 cm 头围 AM-056 头模，保留贯穿眼孔、三色涂装与后中拉链。

[打开 3D 查看器](https://husky-hood.pupplay.men/)　·　[45°](https://husky-hood.pupplay.men/?version=S10&view=45)　·　[侧面](https://husky-hood.pupplay.men/?version=S10&view=side)　·　[半透明背面](https://husky-hood.pupplay.men/?version=S10&view=back&opacity=35)　·　[去耳背面](https://husky-hood.pupplay.men/?version=S10&view=back&ears=off)

| 版本 | 头套模型 | 可编辑工程 | 三色手工上色参考 |
| --- | --- | --- | --- |
| [S10 · 浅色眼周](https://husky-hood.pupplay.men/?version=S10) | [GLB](https://husky-hood.pupplay.men/docs/Husky-S10.glb) | [Blender](https://husky-hood.pupplay.men/docs/Husky-S10.blend) | [PDF](docs/Paint-Guide-S10.pdf) |
| [S8 · 太阳穴修复](https://husky-hood.pupplay.men/?version=S8) | [GLB](https://husky-hood.pupplay.men/docs/Husky-S8.glb) | [Blender](https://husky-hood.pupplay.men/docs/Husky-S8.blend) | [PDF](docs/Paint-Guide-S8.pdf) |
| [S7 · 曲面精修](https://husky-hood.pupplay.men/?version=S7) | [GLB](https://husky-hood.pupplay.men/docs/Husky-S7.glb) | [Blender](https://husky-hood.pupplay.men/docs/Husky-S7.blend) | [PDF](docs/Paint-Guide-S7.pdf) |
| [S6 · 眉骨重塑](https://husky-hood.pupplay.men/?version=S6) | [GLB](https://husky-hood.pupplay.men/docs/Husky-S6.glb) | [Blender](https://husky-hood.pupplay.men/docs/Husky-S6.blend) | [PDF](docs/Paint-Guide-S6.pdf) |
| [S5 · 颧侧与耳上轮廓](https://husky-hood.pupplay.men/?version=S5) | [GLB](https://husky-hood.pupplay.men/docs/Husky-S5.glb) | [Blender](https://husky-hood.pupplay.men/docs/Husky-S5.blend) | [PDF](docs/Paint-Guide-S5.pdf) |
| [S4 · 方案④](https://husky-hood.pupplay.men/?version=S4) | [GLB](https://husky-hood.pupplay.men/docs/Husky-S4.glb) | [Blender](https://husky-hood.pupplay.men/docs/Husky-S4.blend) | [PDF](docs/Paint-Guide-S4.pdf) |
| [S · 原版](https://husky-hood.pupplay.men/?version=S) | [GLB](https://husky-hood.pupplay.men/docs/Husky-S.glb) | [Blender](https://husky-hood.pupplay.men/docs/Husky-S.blend) | [PDF](docs/Paint-Guide-S.pdf) |

## S10 的浅色眼周与可选眼网

S10 参考了 Judge-z 拍摄的异色瞳西伯利亚哈士奇 [Boutros](https://commons.wikimedia.org/wiki/File:Bi-eyed_siberian_husky.jpg)（公有领域）。白眉向下连到脸颊，眼下留白，深灰沿眼孔上缘轻扫。S10 只改了头套的顶点色，保留原眼孔、内壁、拉链和 53 个形态键。

[佩戴眼网](https://husky-hood.pupplay.men/?version=S10&eyeMesh=on)　·　[眼网特写](https://husky-hood.pupplay.men/?view=eyes&eyeMesh=on)　·　[下载独立眼网 GLB](docs/Husky-EyeMesh.glb)　·　[方案 B 网片纸样 PDF（1∶1）](docs/S10-EyeMesh-B-Pattern.pdf)

「异色瞳眼网」位于显示设置中，默认关闭。开启后，方案 B 的两片单向弯曲 PVC 眼网和暖白色软框一起显示。印花采用短杏仁形，印花瞳心距为 65.1 mm。假人位置、头套外壳和眼孔未变。佩戴者左眼冰蓝、右眼橙棕，正面看时蓝眼在画面右侧。切换版本时保留眼网，它随头套一起隐藏或半透明。「眼周彩绘」单独控制假人皮肤，两个开关互相独立。

眼网与头套分别下载。将眼网 GLB 与头套 GLB 按原坐标、相同比例导入即可对齐。网片 `EyeMesh` 和软框 `WarmWhiteFrame` 是两个独立网格。印花颜色保存在网片的 `COLOR_0` 中，暖白色由软框的独立材质控制。修改 `model/eye_print.py` 中的 `LEFT` 和 `RIGHT` 线性 RGB 色表，运行 `python model/eye_print.py` 和 `npm run build` 可只更新印花与页面资源版本。

眼网参考[东莞盛毅 PVC 冲孔卷材](https://detail.1688.com/offer/639745885543.html)的规格，圆孔直径 0.50 mm，孔中心距 1.00 mm，片厚 0.45 mm。模型采用 60° 错排。按平片计算，打孔区约有 115 孔/cm²，理论开孔率约 22.7%。

每片沿左右方向弯成内半径 22 mm 的圆柱面，展开轮廓约 30.2 × 16.6 mm。正面印花、深色背面和 371 个贯穿孔均为实体网片的一部分。最外排孔与裁边之间留出未打孔区域，软框沿眼孔壁变宽或变窄，前后两道圆边包住网片。

在 AM-056 上静态检查时，网片和软框到假人表面的最小距离分别约 2.1 mm 和 1.6 mm。模型未计入胶层、油墨厚度和材料变形。软框材质只用于外观预览，固定强度、眨眼净空与实际视野均需打样验证。

## S8 的曲面复查

S8 修顺了两侧太阳穴到眉弓外侧的过渡，减轻了颧侧、后脑、耳背和下颌的局部起伏。外壳的总宽、高度和前后长度与 S7 相同，眼孔边缘、耳尖、鼻尖、拉链和下摆切口保留原位。

[![S7 和 S8 太阳穴对比](review/Husky-S8-Temple.png)](https://husky-hood.pupplay.men/?version=S8&view=temple)

[斜仰视](https://husky-hood.pupplay.men/?version=S8&view=oblique)　·　[太阳穴特写](https://husky-hood.pupplay.men/?version=S8&view=temple)　·　[另一侧](https://husky-hood.pupplay.men/?version=S8&view=temple-other)　·　[四视图](review/Husky-S8-Views.png)　·　[64 个方向的检查报告](https://husky-hood.pupplay.men/review/Husky-S8-Review.pdf)

在设置里选择「太阳穴对比」下的视角会启用亮光，切换版本可保持相同的光泽和机位。常规首页仍以正面、缎光打开。

在 Blender 中选中 Hood，形态键 50 至 53 分别控制太阳穴、颧侧与下颌、后脑与后颈、头顶及其他过渡区域。其他键保持保存值，四键全设为 0 可回到 S7，全设为 1 恢复 S8。

## S7 的曲面精修

S7 缩短了外眼角向太阳穴延伸的浅沟，平滑了耳根后方、人耳上方、眉心、下眼缘、下唇和后颈拉链两侧的曲面。眼孔边缘、鼻尖、拉链槽和下摆切口保留 S6 的位置。去耳预览使用按 S7 重新拟合的头顶补面。

[![S6 与 S7 的正面、45°、侧面和背面](review/Husky-S7-Views.png)](https://husky-hood.pupplay.men/?version=S7&view=45)

[局部精修前后对比](review/Husky-S7-Detail.png)　·　[外眼角](https://husky-hood.pupplay.men/?version=S7&view=outer-eye)　·　[后脑勺](https://husky-hood.pupplay.men/?version=S7&view=rear-crown)　·　[下唇](https://husky-hood.pupplay.men/?version=S7&view=lip)

在 S7 的 Blender 工程中选中 Hood，形态键 47 控制眼周和眉心，48 控制耳根后方、头侧和后颈，49 控制下唇。其他形态键保持默认值，三键全设为 0 返回 S6，全设为 1 显示 S7。

## S6 的眉骨

S6 重塑了两侧眉峰及对应的内壁。模型侧面眉峰与鼻根的前后落差从 9.35 mm 减至 5.41 mm。眼孔边缘、鼻梁中线和鼻尖位置沿用 S5。两版耳根区域相同，去耳预览共用同一份头顶补面。

[![设计图、S5、S6 的正面、斜侧面与正侧面](review/Husky-S6-Views.png)](https://husky-hood.pupplay.men/?version=S6&view=45)

[眉骨局部与轮廓对照](review/Husky-S6-Brow.png)　·　[正面特写](https://husky-hood.pupplay.men/?version=S6&view=brow-front)　·　[45° 特写](https://husky-hood.pupplay.men/?version=S6&view=brow-45)　·　[侧面特写](https://husky-hood.pupplay.men/?version=S6&view=brow-side)

在 S6 的 Blender 工程中选中 Hood，用形态键 46 同步调整眉峰及内壁。设为 1 显示 S6，设为 0 还原 S5，其他形态键保持默认值。

## S5 的颧侧与耳上轮廓

S5 沿用 S4 的鼻尖位置、眼孔边缘与狗耳高度。眼下到面侧的过渡更缓。在瞳孔下方约 15 mm 的水平截面上，沿颧侧取 10 mm 弧长，局部最大切线转角从 24.5° 降至 14.7°。人耳上方每侧最多补宽 3.4 mm，让侧缘逐渐收向狗耳根。

[![S4 与 S5 的正面、45°、侧面与背面](review/Husky-S5-Views.png)](https://husky-hood.pupplay.men/?version=S5&view=45)

[背面与去耳轮廓对照](review/Husky-S5-Back.png)　·　[设计图、颧侧细节与截面转角](review/Husky-S5-Cheek.png)

在设置中开启「隐藏狗耳」可单独观察头壳。狗耳与壳体相连，去耳时会按头模及耳根周围的曲面估算头顶。这一补面只用于在线观察，下载的 GLB 和 Blender 工程都保留双耳。

在 S5 的 Blender 工程中选中 Hood，形态键 44 调整颧侧弧度，45 调整人耳上方的轮廓。两项均为 1 时对应 S5，均为 0 时还原 S4。

## S4 的眼眶与鼻梁

相对 S 版，S4 的外眼角后移约 3.9 mm，鼻尖后移 7.5 mm。眉骨附近保留余量。相比中间试样③，方案④在瞳孔高度再收进鼻梁中线约 3.5 mm，内眼角孔壁的前后深度从约 11.3 mm 缩到 7.0 mm。此处的鼻梁中线壳厚仍约 3.0 mm，内壁与头模之间的前后空隙约 4.3 mm。

[![鼻梁水平截面、45° 和侧面眼孔特写](review/Husky-S4-Section.png)](https://husky-hood.pupplay.men/?version=S4&view=45)

[设计图、S、试样③与 S4 三视图](review/Husky-S4-Views.png)　·　[S 版的吻部与下颌](review/Husky-S-Muzzle.png)　·　[S 版三视图](review/Husky-S-Views.png)

## 查看与编辑

拖动旋转，滚轮缩放。手机上点右上角的设置按钮，开启「头套半透明」查看眼孔和脸部的相对位置。查看器优先使用 WebGPU，依次回退到 WebGL 2 和 CPU 渲染。下载链接随当前选中的版本更新。

在 S4 的 Blender 工程中选中 Hood，形态键 42 调整眼眶和吻部，43 调整鼻梁及内眼角孔壁。其他形态键保持默认值。

| 形态键 42 | 形态键 43 | 造型 |
| --- | --- | --- |
| 1 | 1 | S4（默认） |
| 1 | 0 | 试样③ |
| 0 | 0 | S |

壳厚目标为 3 mm，S8 与 S10 共用网格，采样中位数约 3.02 mm。眼孔圆边局部较薄，鼻部和拉链附近有加厚。默认姿态下未发现网格自相交或与头模穿插。图中的眼球可见比例描述从外部观察的效果。实际视野、眨眼空间、通风和乳胶成型仍需打样确认。

## 旧版存档

早期版本已移出当前发布目录。可从 Git 历史中查阅 [J2、K 系列、M、O 和 R 的模型与工程](https://github.com/longern/husky-hood/tree/bfa95c298c30c015e594fad4b1267defe0a69728/docs)、[旧版说明与对照图](https://github.com/longern/husky-hood/blob/bfa95c298c30c015e594fad4b1267defe0a69728/README.md)、[K-61 与 K-61.1 模型包](https://github.com/longern/husky-hood/tree/abf6863e9923819c56e819c28fca351158528690/docs) 和 [H、I、J](https://github.com/longern/husky-hood/tree/36835de22b3e1efeb4fb81d7b3eccaad80a8b109/docs)。

## 头模与光照

[查看假人眼部](https://husky-hood.pupplay.men/?view=eyes&mask=off)　·　[查看佩戴效果](https://husky-hood.pupplay.men/?view=eyes)　·　[预览眼周彩绘](https://husky-hood.pupplay.men/?view=eyes&eyePaint=on)

设置中的「眼周彩绘」默认关闭。开启后，头模的眼睑和眼角会显示炭灰色渐变，保留眼白、虹膜和高光。切换头套版本时会保留开关状态。S10 只在睑缘保留细窄的深色，其他版本采用向眼角渐淡的炭灰色。假人眼妆只用于网页预览。

AM-056 保留原有的几何、眼球和瞳距。皮肤使用暖中性色，不再把头套投影写入顶点色。运行 `python model/skin.py` 可根据 `model/skin-base.npz` 中保存的原始头模灰度重新上色。脚本会先验证顶点顺序。

固定灯组由左前柔光、右前补光、后上方轮廓光和环境光组成。WebGPU 和 WebGL 2 使用基于物理的材质、矩形面光源和方向光阴影。CPU 模式以采样光源近似柔光，不计算实时投影。灯组在网页中生效，单独导入 GLB 时使用目标软件的灯光。

## 本地运行

已构建的静态站点位于 `docs/`。运行 `python3 -m http.server 3000 --directory docs` 后访问 <http://localhost:3000/>。

首次开发运行 `npm ci`。修改 `app.js`、`dome.js`、`eye-paint.js`、`studio.js`、`canvas-renderer.js`、`docs/index.html` 或 `docs/` 中的下载文件和补面文件后运行 `npm run build`，将生成的 `docs/app.js` 和根目录 `index.html` 一起提交。GitHub Pages 当前从 `main` 分支根目录发布，首页通过相对路径读取 `docs/` 内的资源。

## 静态装配检查

在 Python 3.12 虚拟环境中安装依赖后运行检查。默认检查 S10。加上 `--eye-mesh` 后还会分别检查眼网与头套、头模的静态相交。

```sh
python -m pip install -r model/requirements.txt
python model/check_fit.py --eye-mesh
python model/check_fit.py docs/Husky-S8.glb
```

脚本以包围球筛选候选三角面，再用分离轴测试检查头套、拉链与原假人之间的相交。修改 Blender 工程后需导出对应版本的 GLB 并重新检查。仓库中的 `model/rebuild.sh` 仅用于重建历史 J2 网格，会在本地生成 `docs/Husky.glb` 和 `docs/Paint-Guide.pdf`。详见[历史重建说明](https://github.com/longern/husky-hood/blob/bfa95c298c30c015e594fad4b1267defe0a69728/README.md#重建-j2-版)。

## 素材

AM-056 使用 [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 的 CC0 基础网格、亚洲男性形态和眼部资产。Three.js 采用 MIT 许可，详见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
