# Husky Hood

哈士奇乳胶头套 3D 查看器。当前发布 **S17b 唇线版**，搭配头围 56 cm 的 AM-056 头模，保留贯穿眼孔、三色涂装与后中拉链。

[打开 3D 查看器](https://husky-hood.pupplay.men/)　·　[45°](https://husky-hood.pupplay.men/?view=45)　·　[侧面](https://husky-hood.pupplay.men/?view=side)　·　[半透明背面](https://husky-hood.pupplay.men/?view=back&opacity=35)　·　[去耳背面](https://husky-hood.pupplay.men/?view=back&ears=off)

| 版本 | 头套模型 | 可编辑工程 | 三色手工上色参考 |
| --- | --- | --- | --- |
| [S17b · 唇线版](https://husky-hood.pupplay.men/) | [GLB](https://husky-hood.pupplay.men/docs/Husky-S17b.glb) | [Blender](https://husky-hood.pupplay.men/docs/Husky-S17b.blend) | [PDF](docs/Paint-Guide-S17b.pdf) |

## S17b 唇线版

从 S16 圆颊版延续眼孔、鼻尖位置和鼻梁坡度。S17 调整了嘴角、鼻下纵沟、吻垫与下颌。S17b 将上唇中央收成圆润的浅 V 形，唇缝沿吻垫下缘延伸至嘴角。实物版保持闭口，只有动捕角色沿唇缝开合。

未压缩的 Blender 工程约 70.9 MB，头套保留 15 个形态键。选中头套，在「物体数据属性 → 形态键」调整轮廓。01–12 控制耳朵、眉眼、颊部、鼻唇和颈围。请保留隐藏的 Detail and paint、Lip offsets 对象和修改器顺序。

60–62 默认均为 1。对比旧版时，依次从 62 开始归零。

- 将 `62  Lip line · S17b` 设为 0 可查看 S17。
- 再将 `61  Lips and chin · S17` 设为 0 可查看 S16 圆颊版。
- 再关闭 `60  Cheek arc · 圆颊` 可查看 S16 原版。

形态键沿用原编号。55（眼孔）、58（轮廓）和 59（吻部）已固定为 S17b 的默认造型。需要单独调整这些参数或查看 S15、S14 时，可下载[清理前的 S17b 工程](https://github.com/longern/husky-hood/blob/1cefaf2bd150d4e7f46e287b4cfe1bb42e259b2c/docs/Husky-S17b.blend)。更早的调形参数见[含 59 个形态键的 S16 工程](https://github.com/longern/husky-hood/blob/c11e624c50b2e44c30325a2075080aaeb7e46206/docs/Husky-S16.blend)。

## S17b 直播动捕

[首页](https://husky-hood.pupplay.men/)　·　[独立动捕页](https://husky-hood.pupplay.men/live/)　·　[查看角色三视图](live/S17b-Views.png)　·　[下载 VRM 0.x](https://husky-hood.pupplay.men/live/S17b-Live.vrm)　·　[下载 VRM 1.0](https://husky-hood.pupplay.men/live/S17b-Live-1.0.vrm)　·　[下载直播版 Blender 工程](https://husky-hood.pupplay.men/live/S17b-Live.blend)

[查看唇线开合对照图](review/S17b-Lips.png)。三行分别是正面、45° 与侧面，三列分别是闭嘴、张口 50% 与完全张口。[新旧下颌对比](review/S17b-Jaw.jpg)使用相同机位，按半开和全开分别展示原版、新版。[观看 45° 开合动画](review/S17b-Jaw.mp4)。

在直播版 Blender 工程中选择骨架 `S17b · Live`，在对象自定义属性中拖动 `jawOpen` 可预览开合。嘴角和舌头可单独调整。[查看下颌控制和检查方法](model/live/README.md#下颌和口腔)。

摄像头动捕需要浏览器在页面和独立 Worker 中都能使用 WebGPU。人脸、表情、身体和双手的模型推理以及角色渲染都使用 WebGPU。缺少 WebGPU 时，支持 WebGL 2 的设备仍可预览角色，摄像头动捕不可用。

1. 用新版 Chrome 或 Edge 打开首页，点右上角「动捕」进入角色演示。点击「开启摄像头」后才会请求视频权限，授权后再加载人脸与姿态识别模型。页面在本机识别动作，不申请麦克风权限，不录制或上传画面。
2. 面向镜头，露出双肩，双眼自然睁开、嘴巴轻闭后点「校准」。先用「面部」检查左右眨眼、视线和口型，再切到「半身」观察转肩和抬手。可在设置中调整口型幅度和动作平滑程度。
3. 「设置 → 身体追踪」默认使用 Pose Lite。选「InstantHMR · 70 点」后，摄像头就绪才会加载 Medium-commercial Fit 1。第一次需要联网下载约 125 MB，已校验的资源可在浏览器缓存。模型准备时沿用原版，首次跟踪成功后请重新校准。可随时切回原版，摄像头保持开启。加载失败会回到原版。
4. 想让画面跟随真人位置时，打开「设置 → 匹配摄像头视角」，站直看向镜头并点「校准」。虚拟相机会跟随左右位置和远近。长边视角默认按 68° 估计，已知镜头视角时可调整。改变手机朝向或机位后请重新校准。点任一景别或「回正」退出匹配。
5. 需要做手势时，在「设置」勾选「跟踪双手与手指」。开启摄像头并勾选后，首页才会下载约 5.9 MB 的手部模型。保持手腕和手指完整入镜，想让手腕跟着转动时请同时开启手臂跟踪。
6. 直播时可在设置中选择绿幕和「纯净画面」，再用直播软件采集窗口。双击画面或按 Esc 恢复工具栏，点「关闭摄像头」停止采集。
7. 点「返回头套」退出动捕。网页会关闭摄像头、停止识别，并保留刚才的头套视角、缩放和眼网印花。

页面使用 VRM 1.0，支持五组口型、独立眨眼、视线、头部、上身和四肢跟踪。全身入镜时可跟踪双腿，双脚定点下蹲时骨盆会随屈膝后移。脚趾没有单独跟踪。单目摄像头在遮挡和大角度侧身时可能丢失动作。模型带五指骨骼和尾巴弹簧骨骼。直播角色沿用 S17b 唇线版头套，连体服基于 MakeHuman HM08 在 Blender 中重建。打开直播版工程的 `Suit` 可以直接编辑四边面、手套和四趾足爪。肩、肘、髋和膝采用 MPFB 的 Rigify 人体权重。建议使用支持节点约束的 VRM 1.0 播放器。VRM 0.x 兼容版将辅助骨权重合并到相邻骨骼，大幅屈肘时轮廓会有差异。

眼睛可独立眨动，闭合时以上眼睑下落为主。转头时上下颌一起随头骨转动。说话时下排牙齿、牙龈和舌头随下颌运动，舌面随元音略微抬起或后收。网页可单独抬眉和闭口噘唇，第三方播放器的噘唇效果取决于对自定义表情 `pucker` 的支持。动捕网格仅用于实时显示，制作实物请下载上方的头套模型。

[离线网页源文件](live/index.html)内嵌角色与原版识别模型。下载原始 HTML 后可用浏览器离线运行原版。选择 InstantHMR 首次需连接 Hugging Face 与 jsDelivr。高精度模式使用 ONNX Runtime Web 的 WASM 运行库调度 WebGPU，禁止模型算子回退到 CPU。参见 [InstantHMR](https://github.com/Naturalpad-studio/InstantHMR) 和 [SAM License](docs/InstantHMR-SAM.txt)。页面开发和模型重建见[动捕说明](model/live/README.md)。

## S12 眼孔与可拆卸眼网

S12 保留原头模和瞳距。单侧眼孔的正面投影从约 28.4 × 15.9 mm 增至 29.0 × 20.5 mm，眼网深色轮廓的高度从约 14.1 mm 增至 16.7 mm。在 Blender 中用 `06  Eye opening` 微调眼孔前，请先隐藏 `S12   |   Removable PVC eyes` 中的眼网和软框，调整后复查配合。如需还原 S11 眼孔，可在上方清理前的 S17b 工程中将 `55  Eye opening · S12` 设为 0。

S12 沿用 S11 的涂装。S11 按三视设计图抬高了白眉，让鼻梁白纹在两眉之间收尖。深灰色沿眉弓、眼尾和太阳穴连续向后下方过渡。后颈和拉链一直到切口都保持深灰，侧颈保留与暖白的过渡。

下摆沿颈部曲面平切，内外转角略微倒圆。前颈最低点比原来抬高约 0.4 mm，拉链位置不变。平切下摆已并入基础曲面。如需恢复卷边，可在原工程中把形态键 `54  Clean cut hem` 调到 0。

[喷色生成说明](model/spray.md)介绍了如何调节分色线与渐变宽度。生成脚本会检查两侧眼尾的六条深灰等值线和原浅斑位置的颜色变化。

S11 延续了 S10 的浅色眼周。S10 参考了 Judge-z 拍摄的异色瞳西伯利亚哈士奇 [Boutros](https://commons.wikimedia.org/wiki/File:Bi-eyed_siberian_husky.jpg)（公有领域）。白眉向下连到脸颊，眼下留白，深灰沿眼孔上缘轻扫。

[佩戴眼网](https://husky-hood.pupplay.men/?eyeMesh=on)　·　[眼网特写](https://husky-hood.pupplay.men/?view=eyes&eyeMesh=on)　·　[下载原版眼网 GLB](docs/Husky-EyeMesh-S12.glb)　·　[S12 网片纸样 PDF（1∶1）](docs/S12-EyeMesh-Pattern.pdf)

在「配件 → 异色瞳眼网」下切换眼神，默认选中「原版」。切换时保留视角和缩放。以下链接可直接打开对应的眼部特写。

[原版](https://husky-hood.pupplay.men/?view=eyes&gaze=original)　·　[亲和](https://husky-hood.pupplay.men/?view=eyes&gaze=soft)　·　[清朗](https://husky-hood.pupplay.men/?view=eyes&gaze=balanced)　·　[锐利](https://husky-hood.pupplay.men/?view=eyes&gaze=keen)

眼网默认开启。[关闭眼网](https://husky-hood.pupplay.men/?eyeMesh=off)后可直接查看假人眼睛。两片单向弯曲 PVC 眼网和暖白色软框一起显示。印花采用短杏仁形，印花瞳心距为 65.1 mm。佩戴者左眼冰蓝、右眼橙棕，正面看时蓝眼在画面右侧。眼网随头套一起隐藏或半透明。「头模眼周彩绘」单独控制假人皮肤，两个开关互相独立。

右上角「下载 → 眼网与软框」会标明选中的眼神，下载的 GLB 包含这款印花。四款共用同一张纸样。Blender 工程保留原版眼网，切换时可隐藏原眼网和软框，导入新下载的 GLB。

网页共用一份眼网模型。原版印花在 GLB 中，另三款仅保存网片正面 RGB 数据，合计 371,160 字节。运行 `python model/eye_print.py --prints-only` 可单独生成 `docs/Eye-Prints-S12.bin`，然后运行 `npm run build` 更新网页。

眼网与头套分别下载。将眼网 GLB 与头套 GLB 按原坐标、相同比例导入即可对齐。网片 `EyeMesh` 和软框 `WarmWhiteFrame` 是两个独立网格。印花颜色保存在网片的 `COLOR_0` 中，暖白色由软框的独立材质控制。修改 `model/eye_print.py` 中的 `LEFT` 和 `RIGHT` 线性 RGB 色表，运行 `python model/eye_print.py` 和 `npm run build` 可只更新印花与页面资源版本。

眼网参考[东莞盛毅 PVC 冲孔卷材](https://detail.1688.com/offer/639745885543.html)的规格，圆孔直径 0.50 mm，孔中心距 1.00 mm，片厚 0.45 mm。模型采用 60° 错排。按平片计算，打孔区约有 115 孔/cm²，理论开孔率约 22.7%。

每片沿左右方向弯成内半径 22 mm 的圆柱面，展开轮廓约 31.1 × 21.0 mm。正面印花、深色背面和 504 个贯穿孔均为实体网片的一部分。最外排孔与裁边之间留出未打孔区域，软框沿眼孔壁变宽或变窄，前后两道圆边包住网片。

在 AM-056 上静态检查时，网片和软框到假人表面的采样最小距离分别约为 1.58 mm 和 1.12 mm。模型未计入胶层、油墨厚度和材料变形。软框材质只用于外观预览，固定强度、眨眼净空与实际视野均需打样验证。

## 查看与编辑

拖动旋转，滚轮缩放。触屏上用双指缩放。查看器优先使用 WebGPU，依次回退到 WebGL 2 和 CPU 渲染。

底部工具栏按用途分组。点击面板外部或按 Esc 可以收起面板。

| 工具 | 功能 |
| --- | --- |
| 视角 | 正面、30°、45°、侧面、背面、顶部、眼部、拉链。窄屏上的缩放按钮也在这里 |
| 显示 | 显示头套、显示头模、隐藏狗耳、网格线框 |
| 材质 | 选择乳胶光泽，切换乳胶微纹理，开启头套半透明并调整不透明度 |
| 配件 | 后中拉链、异色瞳眼网及四种眼神、头模眼周彩绘 |
| 旋转、重置 | 开始或暂停自动旋转，或回到正面并恢复默认缩放 |

点击右上角的「下载」可选择 S17b 头套模型、Blender 工程、上色参考、S12 眼网与软框模型或 1∶1 眼网纸样。菜单会显示文件格式和大小。

「配件」中的「后中拉链」默认开启。关闭时隐藏拉链带、链齿和拉头，并用连续的乳胶曲面补齐后脑至后颈的开口。用[有拉链](https://husky-hood.pupplay.men/?view=back)和[无拉链](https://husky-hood.pupplay.men/?view=back&zipper=off)对比背面。首次关闭时按需加载约 1.10 MB 的增量补面，有无拉链共用同一份 S17b 网格。开关只影响网页预览，下载的 GLB 和 Blender 工程均保留拉链。

「隐藏狗耳」使用 `Dome-S10.bin` 临时补齐头顶，方便观察轮廓。补面仅供预览，下载的 GLB 和 Blender 工程都保留双耳。

壳厚目标为 3 mm。眼孔圆边局部较薄，鼻部和拉链附近有加厚。默认姿态下未发现网格自相交或与头模穿插。实际视野、眨眼空间、通风和乳胶成型仍需打样确认。

## 旧版存档

[S16 圆颊版头套与上色参考](https://github.com/longern/husky-hood/tree/d8cacc9164459553f2700f3870d98ea19cb46f2d/docs)和[S16 动捕角色](https://github.com/longern/husky-hood/tree/d8cacc9164459553f2700f3870d98ea19cb46f2d/live)保存在 Git 历史中。

[S15 头套、工程与上色参考](https://github.com/longern/husky-hood/tree/073c086ed58205e313c34f36ca1e87c2d41b8b98/docs)保存在 Git 历史中。

[S12 头套、工程与上色参考](https://github.com/longern/husky-hood/tree/e72b77c4e62335f18bcfe7ec65a93ef830854c68/docs)可从 Git 历史恢复。S17b 继续使用 S12 的眼网、印花和纸样。

[S11 全身动捕角色、VRM 和工程](https://github.com/longern/husky-hood/tree/1b17d445cd30507079457d59a4b2ba8f66d27545/live)保留在 Git 历史中。

[S11 头套、Blender 工程、上色参考和旧眼网](https://github.com/longern/husky-hood/tree/93754638d477c809f2f2cc627e62e222cc2cfcc9/docs)可从 Git 历史恢复。首次克隆时可使用 `git clone --filter=blob:none https://github.com/longern/husky-hood.git`，按需下载历史文件。

[S10 模型、Blender 工程和上色参考](https://github.com/longern/husky-hood/tree/002180284e925b6cd578ddc560d203325266cea2/docs)保留在 Git 历史中。S11 沿用 S10 的眼网纸样和去耳补面，无拉链补面已按平切下摆重新生成。

S、S4 至 S8 已移出发布目录。可在清理前的提交中下载[旧版模型、Blender 工程和上色参考](https://github.com/longern/husky-hood/tree/729ea67079649e458dae01a60ce25014c3a2e8f5/docs)，或查阅[版本说明与对照图](https://github.com/longern/husky-hood/blob/729ea67079649e458dae01a60ce25014c3a2e8f5/README.md)。

早期版本已移出当前发布目录。可从 Git 历史中查阅 [J2、K 系列、M、O 和 R 的模型与工程](https://github.com/longern/husky-hood/tree/bfa95c298c30c015e594fad4b1267defe0a69728/docs)、[旧版说明与对照图](https://github.com/longern/husky-hood/blob/bfa95c298c30c015e594fad4b1267defe0a69728/README.md)、[K-61 与 K-61.1 模型包](https://github.com/longern/husky-hood/tree/abf6863e9923819c56e819c28fca351158528690/docs) 和 [H、I、J](https://github.com/longern/husky-hood/tree/36835de22b3e1efeb4fb81d7b3eccaad80a8b109/docs)。

## 头模与光照

[查看假人眼部](https://husky-hood.pupplay.men/?view=eyes&mask=off)　·　[查看佩戴效果](https://husky-hood.pupplay.men/?view=eyes&eyeMesh=off)　·　[预览眼周彩绘](https://husky-hood.pupplay.men/?view=eyes&eyePaint=on)

「配件」中的「头模眼周彩绘」默认关闭。开启后，头模的睑缘会出现细窄的炭灰色渐变，保留眼白、虹膜和高光。假人眼妆只用于网页预览。

AM-056 保留原有的几何、眼球和瞳距。皮肤使用暖中性色，不再把头套投影写入顶点色。运行 `python model/skin.py` 可根据 `model/skin-base.npz` 中保存的原始头模灰度重新上色。脚本会先验证顶点顺序。

固定灯组使用左前柔光、右前补光、两侧条形灯和环境光。WebGPU 和 WebGL 2 使用矩形面光源和实时方向光阴影，并按头套的不透明度叠加头模的近距离遮蔽。CPU 模式近似柔光，省略微法线和实时投影。单独导入 GLB 时使用目标软件的灯光。

### 棚拍预览与打印

网页「材质 → 乳胶微纹理」默认开启，放大太阳穴和鼻头可以观察反光变化。网页与 Blender 共用一张边长 48 mm 的平铺法线贴图，沿模型的三个轴投射并按曲面方向混合。纹理来自程序生成的细微起伏，实际乳胶表面取决于模具和涂装。

Blender 工程已内嵌贴图。选中 S17b 头套，打开「对象属性 → 自定义属性 → 乳胶微纹理」。用材质预览或渲染模式看效果。右上角场景菜单切到 `S17b   |   Studio`，按 F12 可用 Cycles 渲染灰色背景棚拍。摄影棚与默认编辑场景共用头套、头模和配件。背景纸只在摄影棚场景中。

微法线仅连接着色器，不产生几何位移。导出 STL 时无需关闭微纹理。在默认编辑场景里只选中头套，勾选「仅选中物体」，可避免一起导出头模、眼网、软框与拉链。下载的 GLB 使用平切下摆和更新后的喷色。

重建 S11 下摆和棚拍场景的脚本及步骤见 [S11 存档](https://github.com/longern/husky-hood/tree/93754638d477c809f2f2cc627e62e222cc2cfcc9#棚拍预览与打印)。S17b 可用以下命令更新头模遮光与网页。

```sh
blender -b --factory-startup --python-exit-code 1 -P model/bake_occlusion.py
npm run build
```

`docs/Hood-shadow.bin` 按 AM-056 的顶点顺序保存头套遮光比例。头模或头套几何改变后需重新生成。只改网页布光或材质参数时运行 `npm run build` 即可。

## 本地运行

在仓库根目录运行 `npm start`，访问 <http://localhost:3000/>。首页同时用到了 `docs/` 和 `live/`，本地预览服务会提供这两个目录。

首次开发运行 `npm ci`。修改 `app.js`、`toolbar.js`、`motion-panel.js`、`docs/viewer.css`、`dome.js`、`eye-paint.js`、`eye-prints.js`、`studio.js`、`latex.js`、`canvas-renderer.js`、`docs/index.html` 或 `docs/` 中的下载文件和补面文件后运行 `npm run build`，将生成的 `docs/app.js`、`docs/mocap.js`、`docs/index.html` 和根目录 `index.html` 一起提交。GitHub Pages 当前从 `main` 分支根目录发布，首页通过相对路径读取 `docs/` 内的资源。

`python model/zipper_preview.py` 可从 S17b 生成无拉链补面 `docs/Back-S10.bin`。补面沿用原有边界顶点，依赖 S17b 的顶点顺序。替换网格后需要重新检查补面范围及头模间隙。

## 静态装配检查

在 Python 3.12 虚拟环境中安装依赖后运行检查。默认检查 S17b。加上 `--eye-mesh` 后还会分别检查眼网与头套、头模的静态相交。

```sh
python -m pip install -r model/requirements.txt
python model/check_fit.py --eye-mesh
```

脚本以包围球筛选候选三角面，再用分离轴测试检查头套、拉链与原假人之间的相交。修改 Blender 工程后需导出对应版本的 GLB 并重新检查。仓库中的 `model/rebuild.sh` 仅用于重建历史 J2 网格，会在本地生成 `docs/Husky.glb` 和 `docs/Paint-Guide.pdf`。详见[历史重建说明](https://github.com/longern/husky-hood/blob/bfa95c298c30c015e594fad4b1267defe0a69728/README.md#重建-j2-版)。

## 素材

AM-056 使用 [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 的 CC0 基础网格、亚洲男性形态和眼部资产。Three.js 采用 MIT 许可，详见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
