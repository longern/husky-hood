# S11 直播角色

仓库根目录的 `live/` 是静态发布目录。网页使用带异色瞳和连体服的 VRM 1.0 角色，另附 VRM 0.x、可编辑 Blender 工程和三视图。角色仍使用[存档中的 S11 头套](https://github.com/longern/husky-hood/tree/93754638d477c809f2f2cc627e62e222cc2cfcc9/docs)。

## 网页

首页点「动捕」后，在同一文档内打开全屏对话框。进入前只加载启动按钮和对话框逻辑。角色演示和摄像头跟踪分开加载。

| 操作 | 新加载的资源 |
| --- | --- |
| 浏览 S12 头套 | 无动捕资源 |
| 点「动捕」 | `docs/mocap.js` 及 `live/S11-Live-1.0.vrm`，约 8.2 MB |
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

需要 Python 3.12、Blender 4.3 和存档中的 S11 头套。下列命令在独立构建目录内生成模型。先检查姿势、眨眼、嘴部形变和颈部接缝，确认后再将两份 VRM 和 Blender 工程放进 `live/`，重新打包页面。

```sh
python -m pip install -r model/requirements.txt xatlas==0.0.11
mkdir -p build/live
git show 93754638d477c809f2f2cc627e62e222cc2cfcc9:docs/Husky-S11.glb > build/live/Husky-S11.glb
cd build/live
python ../../model/live/body.py
python ../../model/live/bake.py
python ../../model/live/muzzle.py
python ../../model/live/export.py
blender -b --factory-startup --python-exit-code 1 -P ../../model/live/blender_live.py
```

角色采用 59 根骨骼，其中 52 根映射到人形骨架，另外 7 根控制尾巴。`body.py` 生成连体服和爪形，`bake.py` 将 S11 头套的顶点色投射到低面数模型。`avatar.py` 负责蒙皮、掌垫、异色瞳、口型和表情。`export.py` 分别写入 VRM 0.x 和 VRM 1.0 的骨骼、表情及物理扩展，另输出供 Blender 导入的 GLB。Blender 工程可编辑网格、蒙皮和形态键，VRM 扩展由导出脚本维护。

## 第三方组件

- [three.js](https://github.com/mrdoob/three) 使用 [MIT 许可](../../THREE-LICENSE.txt)。
- [@pixiv/three-vrm 3.6.1](https://github.com/pixiv/three-vrm) 的模块保存在 `vendor/`，使用 [MIT 许可](vendor/THREE-VRM-LICENSE.txt)。
- [MediaPipe Tasks Vision 0.10.20](https://github.com/google-ai-edge/mediapipe) 使用 [Apache 2.0 许可](vendor/APACHE-2.0.txt)。[Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) 和 [Pose Landmarker Lite](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) 使用 Google 发布的 float16 模型。下载地址和校验值记录在 `pack.py` 中。
