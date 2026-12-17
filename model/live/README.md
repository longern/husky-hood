# S16 直播角色

仓库根目录的 `live/` 是静态发布目录。网页使用带异色瞳和连体服的 VRM 1.0 角色，另附 VRM 0.x、可编辑 Blender 工程和三视图。头部以 [S16 圆颊版](../../docs/Husky-S16.glb) 为源模型，按全身设计图调整了头身比。

## 网页

首页点「动捕」后，在同一文档内打开全屏对话框。进入前只加载启动按钮和对话框逻辑。角色演示和摄像头跟踪分开加载。

| 操作 | 新加载的资源 |
| --- | --- |
| 浏览 S16 头套 | 无动捕资源 |
| 点「动捕」 | `docs/mocap.js` 及 `live/S16-Live-1.0.vrm`，约 12.0 MB |
| 点「开启摄像头」并授权 | `docs/Live-Tracking.bin`，约 11.3 MB，含识别代码、WebAssembly、人脸和姿态模型 |

`motion-panel.js` 负责切换模式和取消加载。`inline.js` 把 `stage.html` 挂载到 Shadow DOM，隔离两套工具栏和样式。独立版与首页共用 `view.mjs` 和 `motion.js`。关闭摄像头时终止 Worker、停止视频流并释放临时地址。退出动捕还会取消动画、解除事件监听、释放 WebGL 资源。

在仓库根目录执行 `npm ci` 安装依赖。修改共用界面、渲染、跟踪逻辑或 VRM 后按以下顺序重建独立版和首页。

```sh
python model/live/pack.py
python model/live/pack.py --check
npm run build
npm start
```

访问 <http://localhost:3000/>，独立页位于 <http://localhost:3000/live/>。远程访问摄像头需要 HTTPS。启动本地预览后，可在另一终端运行 `node --test tests/motion.mjs` 验证延迟加载、失败重试和摄像头关闭。默认使用 `/usr/bin/chromium`，可通过 `CHROMIUM` 指定浏览器路径，通过 `SITE_URL` 指定本地预览地址。测试使用模拟视频流。

`pack.py` 生成可离线打开的 `live/index.html` 和首页按需加载的 `docs/Live-Tracking.bin`。离线页内嵌完整资源，首页只在摄像头授权后读取识别包。重建时优先复用离线页中经 SHA-256 校验的 MediaPipe 文件。如果原网页不存在，构建脚本会从固定版本的上游地址获取这些文件。校验模式不写文件。

## 角色重建

需要 Python 3.12、Blender 4.3 和仓库中的 `docs/Husky-S16.glb`。Blender 运行脚本时也需要能导入 NumPy 和 SciPy。若 Blender 自带独立 Python，请为其安装对应版本的依赖。下列命令在独立构建目录内生成模型。先检查姿势、眨眼、嘴部形变和颈部接缝，确认后再将两份 VRM 和 Blender 工程放进 `live/`，重新打包页面。

```sh
python -m pip install -r model/requirements.txt xatlas==0.0.11
mkdir -p build/live
cd build/live
blender -b --factory-startup --python-exit-code 1 -P ../../model/live/body.py
python ../../model/live/bake.py
python ../../model/live/muzzle.py
python ../../model/live/export.py
blender -b --factory-startup --python-exit-code 1 -P ../../model/live/blender_live.py
```

`hm_fit.py` 读取 MakeHuman HM08 的身体四边面、成年男性体型与关节权重，去掉原始头部、足部和辅助网格，再将关节对齐到直播角色的 T 姿势。`body.py` 在 Blender 中从原颈环和踝环延伸领口与四趾足爪，保存控制网格 `pattern.blend` 和细分结果 `body.npz`。未在服装里面叠放另一层人体。

`bake.py` 将头套顶点色投射到低面数模型。`avatar.py` 生成身体基础权重、掌垫、异色瞳、口型和表情。`export.py` 写出两份供构建使用的 `.base` 文件和用于 Blender 导入的 GLB。运行最后一步 `blender_live.py` 才会生成可播放的 VRM 和 Blender 工程。

`rig_fit.py` 通过 HM08 原始顶点编号转移 MPFB 的 Rigify 人体权重，沿衣服边线平滑过渡，保留独立手套、脚爪和领口的绑定。左右各有肩、肘、前髋、后髋和膝盖五根辅助骨。Blender 使用局部旋转复制约束，VRM 1.0 使用 `VRMC_node_constraint`。两者都包含 52 根人形骨、7 根尾骨和 10 根辅助骨。工程只保留用于变形的骨骼，不包含整套 Rigify 动画控制器。VRM 0.x 将相同的权重按比例分配到辅助骨对应的父骨与活动骨，使用 59 根骨骼。

`collar.py` 使头套切口和连体服衣领共用一组截面。`grain.py` 生成独立的纹理坐标和微纹理法线贴图，衣服的第二套 UV 来自 Blender 的分岛展开。头套的适配比例、颈部修形与开口只在动捕导出中生效。

`oral.py` 沿嘴缝分割内外层。下颌绕铰点旋转，唇缘以边长约束在构建时计算拉伸，再导出为形态键。下牙和舌头随开口一起运动。该方法是实时动画近似，不用于预测实际乳胶受力或检测佩戴间隙。

## 直接修改身体

打开 `live/S16-Live.blend`，选择 `Suit`。用 `FIT` 开头的顶点组选择颈部、肩、手套、足爪、胸或腿。可以直接用比例编辑、抓取和平滑笔刷微调。保留细分和骨架修改器，切换姿态模式检查弯肘。大幅移动手掌或背部时也要检查独立的掌垫和拉链。工程使用第一套 UV 控制象牙白和炭灰色过渡，第二套 UV 控制表面细纹。

手工编辑后请另存工程。脚本重建使用源网格，无法自动读取另存的手工改动。VRM 文件仍由导出流程单独生成。

`motion.js` 和 `elbow.js` 使用上臂转动确定屈肘平面，前臂沿固定轴弯曲，手腕补偿上臂的轴向转动。屈肘角度平滑限幅到约 127°。网页直接使用文件内的蒙皮权重。实际效果取决于播放器的约束支持、动捕输出和动作幅度。大角度动作仍可能穿插。

## 第三方组件

- [MakeHuman HM08](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 的四个原始数据文件已存入 `hm08.zip`，保留文件内的 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 标记。分别来自 `3dobjs/base.obj`、`rigs/default_weights.mhw` 和 `targets/macrodetails/` 下的 `asian-male-young.target`、`universal-male-young-maxmuscle-averageweight.target`。

- `mpfb-hm08.npz` 保存 [MPFB2 的 Rigify 模板权重](https://github.com/makehumancommunity/mpfb2/blob/232321450cb8f1090efb30dd70465c6749dc94d6/src/mpfb/data/rigs/rigify/weights.human_toes.json)中躯干、手臂、腿部和相关辅助骨的顶点编号与权重，按原组名存为两列 float32 数组。原文件标注为 CC0。
- [three.js](https://github.com/mrdoob/three) 使用 [MIT 许可](../../THREE-LICENSE.txt)。
- [@pixiv/three-vrm 3.6.1](https://github.com/pixiv/three-vrm) 的模块保存在 `vendor/`，使用 [MIT 许可](vendor/THREE-VRM-LICENSE.txt)。
- [MediaPipe Tasks Vision 0.10.20](https://github.com/google-ai-edge/mediapipe) 使用 [Apache 2.0 许可](vendor/APACHE-2.0.txt)。[Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) 和 [Pose Landmarker Lite](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) 使用 Google 发布的 float16 模型。下载地址和校验值记录在 `pack.py` 中。
