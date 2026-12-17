# S11 直播角色

仓库根目录的 `live/` 是静态发布目录。网页使用带异色瞳和连体服的 VRM 1.0 角色，另附 VRM 0.x、可编辑 Blender 工程和三视图。角色仍使用[存档中的 S11 头套](https://github.com/longern/husky-hood/tree/93754638d477c809f2f2cc627e62e222cc2cfcc9/docs)。

## 网页

在仓库根目录执行 `npm ci` 安装构建依赖。修改 `shell.html`、`view.mjs`、`motion.js` 或 `track.js` 后运行以下命令。

```sh
python model/live/pack.py
python model/live/pack.py --check
python -m http.server 3000
```

访问 <http://localhost:3000/live/>。远程访问摄像头需要 HTTPS。网页默认播放演示，开启摄像头后才在 Worker 内创建 MediaPipe 人脸与姿态识别器。关闭时停止视频流并终止 Worker。

`pack.py` 将 `live/S11-Live-1.0.vrm` 和浏览器代码压入同一个 HTML。重建时优先复用已发布 HTML 中经 SHA-256 校验的 MediaPipe 文件。如果原网页不存在，构建脚本会从固定版本的上游地址获取这些文件。校验模式不写文件。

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
