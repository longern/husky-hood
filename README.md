# Husky Hood

基于 56 cm 头围 AM-056 头模的哈士奇乳胶头套。使用 Three.js 的 WebGPU 渲染器，在不支持 WebGPU 的环境下尝试 WebGL 2。两者均不可用时，自动切换至 CPU 3D，直接绘制同一份 GLB 模型。CPU 模式使用简化光照，旋转速度取决于设备性能。

[打开 3D 查看器](https://husky-hood.pupplay.men/)　·　[半透明侧视图](https://husky-hood.pupplay.men/?view=side&opacity=35)　·　[下载 S 头套 GLB](https://husky-hood.pupplay.men/docs/Husky-S.glb)　·　[下载 S Blender 工程](https://husky-hood.pupplay.men/docs/Husky-S.blend)

## S 版吻垫、唇线与下颌

[正面](https://husky-hood.pupplay.men/?version=S&view=front)　·　[45°](https://husky-hood.pupplay.men/?version=S&view=45)　·　[侧面](https://husky-hood.pupplay.men/?version=S&view=side)　·　[R 版对照](https://husky-hood.pupplay.men/?version=R&view=45)　·　[上色参考 PDF](docs/Paint-Guide-S.pdf)

[![设计图、R 版和 S 版三视图](review/Husky-S-Views.png)](https://husky-hood.pupplay.men/?version=S&view=45)

S 版保留了 R 版的 56 cm 头模、贯穿眼孔、鼻尖位置和三色喷涂。在鼻尖向后 46.4 mm、向下 14.4 mm 处，吻垫外宽由 60.5 mm 增至 68.7 mm。嘴角抬高约 3.5 mm，下颌与脸颊之间的转折更平缓。

[下半脸对照](review/Husky-S-Muzzle.png)　·　[30° 对照](review/Husky-S-30.png)　·　[同机位细节](review/Husky-S-Detail.png)

在 [S 版 Blender 工程](docs/Husky-S.blend)中，形态键 39、40、41 分别控制吻垫饱满度、嘴角弧线、下颌与脸颊的过渡。三项默认均为 1，同时归零可恢复 R 版几何。壳厚目标为 3 mm，测厚中位数约 3.02 mm，局部保留加厚。静态检查未发现穿模，穿戴和翻模效果仍需打样确认。

## R 版吻部、嘴角和下颌

[正面](https://husky-hood.pupplay.men/?version=R&view=front)　·　[45°](https://husky-hood.pupplay.men/?version=R&view=45)　·　[侧面](https://husky-hood.pupplay.men/?version=R&view=side)　·　[上色参考 PDF](docs/Paint-Guide-R.pdf)

[![设计图、Q 版和 R 版的三视图](review/Husky-R-Views.png)](https://husky-hood.pupplay.men/?version=R&view=45)

R 沿用 56 cm AM-056 头模和贯穿眼孔。相对 Q 版试样，鼻尖前移 7.2 mm、下移约 4.9 mm，嘴角向后延伸，收窄唇线并修圆下颌。参见[同机位局部对比](review/Husky-R-Detail.png)与[图像比例估算](review/Husky-R-Ratios.png)。

[Blender 工程](docs/Husky-R.blend)的形态键 36、37、38 分别调整鼻梁与鼻尖、吻垫与嘴角、下颌。默认均为 1，同时归零可恢复 Q 版几何，喷色保持 R 版。乳胶壳以 3 mm 为目标，测厚中位数约 3.02 mm，鼻部、额顶和拉链等位置有局部加厚。静态检查未发现穿模，实际穿戴和成型需打样确认。

## O 版耳廓

[O 正面](https://husky-hood.pupplay.men/?version=O&view=front)　·　[45°](https://husky-hood.pupplay.men/?version=O&view=45)　·　[侧面](https://husky-hood.pupplay.men/?version=O&view=side)　·　[M 版对照](https://husky-hood.pupplay.men/?version=M&view=front)　·　[上色参考 PDF](docs/Paint-Guide-O.pdf)

[![设计图、M、O 的正面、斜侧和侧面对照](review/Husky-O-Views.png)](https://husky-hood.pupplay.men/?version=O&view=front)

O 在 M 的基础上向后延展耳根，调整耳尖高度、倾角和耳窝。两版共用 AM-056 头模、眼孔、鼻尖、颈口和拉链。O 与假人的静态网格检查未发现相交，实际穿戴效果仍需打样。

[侧面耳位](review/Husky-M-O-Ear-Position.png)　·　[正面高度对照](review/Husky-O-Front.png)

在 [O 版 Blender 工程](docs/Husky-O.blend) 中选中 Hood，形态键 28 至 30 分别控制耳根展开、耳尖高度与倾角、耳窝形状。默认值均为 1，全部调到 0 可恢复 M 版几何。顶点色独立于形态键，可在 [M 版工程](docs/Husky-M.blend) 查看原喷色。

## K-61.4 前颈圆弧

[正面](https://husky-hood.pupplay.men/?version=K-61.4&view=front)　·　[45°](https://husky-hood.pupplay.men/?version=K-61.4&view=45)　·　[侧面](https://husky-hood.pupplay.men/?version=K-61.4&view=side)　·　[后颈](https://husky-hood.pupplay.men/?version=K-61.4&view=back)

[![前颈切口同机位对照，第三列为发布版](review/K61.4-neckline.png)](https://husky-hood.pupplay.men/?version=K-61.4&view=45)

发布版为上图第三列。相对 K-61.3 试样，前颈下缘中点抬高 4 mm，保留连续圆弧。距中线 20 mm 处的切口比中点高约 1.7 mm。相对上一公开版 K-61.1，本版还延长了拉链顶端的乳胶，修圆后颈下摆，放缓侧颈切口的转折。

头模、眼孔、鼻尖和三色喷涂保持原样。闭合拉链后，原 14.3° 斜截面内围约 36.4 cm。静态网格检查未发现与假人相交，活动余量与材料伸缩仍需实物验证。

[三色上色参考](https://husky-hood.pupplay.men/docs/Paint-Guide-K-61.4.pdf)　·　[完整模型包，含 Blender、GLB、毫米 STL 和对照图](https://husky-hood.pupplay.men/docs/Husky-K-61.4.zip)

## K-61.1 曲面微修

[正面](https://husky-hood.pupplay.men/?version=K-61.1&view=front)　·　[45°](https://husky-hood.pupplay.men/?version=K-61.1&view=45)　·　[侧面](https://husky-hood.pupplay.men/?version=K-61.1&view=side)　·　[俯视](https://husky-hood.pupplay.men/?version=K-61.1&view=top)

[![K-61 和 K-61.1 同机位对比](review/K61.1-views.png)](https://husky-hood.pupplay.men/?version=K-61.1)

K-61.1 修顺两耳之间沿前额延伸的浅脊和外眼角下方的细小折痕，局部位移最大约 0.28 mm。头模、眼孔、鼻尖、颈围、拉链和喷色保持 K-61 的设置。切换到 K-61 可在同一视角查看原版。

[反光条纹检查](review/K61.1-surface.png)　·　[三色上色参考](https://husky-hood.pupplay.men/docs/Paint-Guide-K-61.1.pdf)　·　[完整模型包，含 Blender 和毫米 STL](https://raw.githubusercontent.com/longern/husky-hood/abf6863e9923819c56e819c28fca351158528690/docs/Husky-K-61.1.zip)

## K-61 颧部和颈围

[![K-61、K-60 喷色试样与原设计图的颧部对照](review/K61-cheek.png)](https://husky-hood.pupplay.men/?version=K-61&view=30)

[正面、45°、侧面与人耳附近喷色](review/K61-views.png)　·　[颈部截面](review/K61-neck.png)　·　[三色上色参考](https://husky-hood.pupplay.men/docs/Paint-Guide-K-61.pdf)　·　[完整模型包，含 Blender 和毫米 STL](https://raw.githubusercontent.com/longern/husky-hood/abf6863e9923819c56e819c28fca351158528690/docs/Husky-K-61.zip)

K-61 保留原假人、贯穿眼孔、鼻尖位置和 60% 的太阳穴外扩。收窄眼下颧部，沿人耳前方把灰白分界顺接到后颈，颈侧和后颈收紧，拉链随新轮廓移动。沿原来的 14.3° 斜截面测量，拉链闭合时内围由 37.6 cm 减至 36.4 cm，假人同截面为 33.9 cm。

在 [K-60](https://husky-hood.pupplay.men/?version=K-60&view=30) 和 [K-61](https://husky-hood.pupplay.men/?version=K-61&view=30) 之间切换可以保持 30° 机位。上图中的 K-60 喷色试样与网页 K-60 的几何相同，喷色有差别。原设计图未标注机位，百分比只比较两版模型。

## 查看模型

网页默认展示 S 版的正视图，首次加载的头套与头模共约 39.5 MB。切换版本时会保持机位、灯光和透明度。下载的 GLB 仅含头套与拉链，单位为米。三色上色参考 PDF 随版本切换。

### K 系列早期太阳穴对照

[![K 系列太阳穴正面轮廓对比](review/Husky-K-Temples.png)](https://husky-hood.pupplay.men/?version=K-60&view=front)

| 版本 | 太阳穴外扩 | 单侧最大内收 |
| --- | ---: | ---: |
| [J2](https://husky-hood.pupplay.men/?version=J2&view=front) | 原版参照 | 3.98 mm |
| [K](https://husky-hood.pupplay.men/?version=K&view=front) | 0% | 4.88 mm |
| [K-60](https://husky-hood.pupplay.men/?version=K-60&view=front) | 60% | 2.58 mm |
| [K-T](https://husky-hood.pupplay.men/?version=K-T&view=front) | 100% | 1.05 mm |

内收量取正交投影上同侧外缘与基准连线之间的最大水平距离。基准线连接高度 154 mm 和 248 mm 处的外缘，采样间隔为 0.5 mm。K 系列保留 AM-056 人头、贯穿眼孔、后中拉链和 J2 鼻尖位置。三档均已检查静态网格与头模的相交情况，实际佩戴、视野和通风仍需打样验证。

[正面、45° 与侧面](review/Husky-J2-K-60-views.png)　·　[原设计图对照](review/Husky-K-60-Design.png)　·　[Blender 灯光下的 J2 和 K](review/Husky-J2-K-Cycles.png)　·　[K-60 模型包，含 STL、GLB、PDF 和测量说明](https://husky-hood.pupplay.men/docs/Husky-K-60.zip)

拖动可旋转，滚轮可缩放。开启「头套半透明」可检查眼孔、耳侧和后脑的相对位置。手机上点击右上角的设置按钮。可通过版本按钮或 `?version=J2&view=side` 这类链接打开旧版。H、I 和 J 已从发布目录移除，可在 [Git 历史](https://github.com/longern/husky-hood/tree/36835de22b3e1efeb4fb81d7b3eccaad80a8b109/docs) 中取回。支持 `?view=top`、`?view=front`、`?view=45`、`?view=side&opacity=35` 等视图。

## 编辑 Blender K

[K-61.4 工程](docs/Husky-K-61.4.blend) 默认使用第三列的圆弧切口。选中 Hood，保持第 16 项 `Neckline curve` 为 1。第 17 项 `Front lift` 设为 0、0.5、1 时，分别对应 K-61.3 原版、抬高 2 mm、抬高 4 mm。第 18 项 `Level front` 默认为 0，调到 1 可查看近水平切口。

[K-61.1 工程](docs/Husky-K-61.1.blend) 中选中 Hood，在形态键面板调整第 13 项 `Surface polish`。保持其他项为默认值，设为 1 可查看微修结果，设为 0 可还原 K-61。

[K-61 工程](docs/Husky-K-61.blend) 默认使用 30° 相机。形态键 10 保留 0.60，第 11 项 `Neck taper` 和第 12 项 `Cheek profile` 默认均为 1。将这两项调到 0 可恢复 K-60 的轮廓，仍保留新喷色。后中拉链跟随第 11 项，J2 参照场景保留独立的拉链。

[旧版 Blender 4.3.2 工程](docs/Husky-K.blend) 内有 K 与 J2 两个场景，共用头模、拉链、相机和灯光。在 K 场景选中 Hood，在物体数据属性中找到形态键。工程默认保留 K 原型，将第 10 项 `Temple blend` 从 0 调到 0.60 即可复现 K-60 外形。前九项分别控制耳朵、脸颊、眼区和吻部。

保持控制网格的顶点顺序、镜像、二级细分和几何节点顺序，以保留细节与顶点色。工程内嵌操作说明，也可查看[形态键与导出说明](model/Husky-K-readme.txt)。网页使用导出的静态 GLB，修改工程后需重新导出相应版本并构建网页。

## J2 颧部与耳根修整

[比较修整前后的侧面、45° 和后上方](review/J2-fairing.png)。J2 保留原始头模、脸宽、眼孔、鼻尖及后脑拉链，放缓了眼孔下方到吻部的转折，并消除了耳根后侧形成的多边形折线。网页使用原灯光。

建模后运行 `python model/validate.py` 会对左右两侧各取两条截线，计算沿曲面 10 mm 范围内两端切线的方向差。颧部取 Y = 145 mm，头顶取 Z = −25 mm。颧部原取样点的角度由约 22.1° 降至 10.1°，耳根后方由约 25.4° 降至 3.5°。脚本同时检查相邻区域的最大角度。

## 头模与光照

[查看假人眼部](https://husky-hood.pupplay.men/?view=eyes&mask=off)　·　[查看佩戴效果](https://husky-hood.pupplay.men/?view=eyes)　·　[调整前后对比](review/J2-skin.png)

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

重建后运行 `npm run build` 刷新页面中的文件版本号。重建会更新 `docs/Husky.glb` 和 `docs/Paint-Guide.pdf`。含头模的组合文件保存为 `build/Husky-AM056.glb`。Blender K 系列的 GLB 和 PDF 不受重建影响。重建时使用 `model/design.py` 中从 I 版提取的鼻尖坐标 `NOSE_TIP_MM`。

## 静态装配检查

在项目根目录运行 `python model/check_fit.py` 检查 J2，或运行 `python model/check_fit.py docs/Husky-O.glb` 检查 O 版，使用包围球筛选和分离轴测试检查头套、拉链与原假人之间的三角面相交。此检查仅针对当前静态姿态。[J2 纵切面与间隙采样](review/J2-fit.png) 中的最小采样值是头模顶点到壳体的距离估算，不能代替实物试戴。

## 素材

AM-056 使用 [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 的 CC0 基础网格、亚洲男性形态和眼部资产。Three.js 采用 MIT 许可，详见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
