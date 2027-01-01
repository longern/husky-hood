# Husky Hood

[打开 S18 头套](https://husky-hood.pupplay.men/)　·　[设计图视角 32°](https://husky-hood.pupplay.men/?view=32)　·　[45°](https://husky-hood.pupplay.men/?view=45)　·　[侧面](https://husky-hood.pupplay.men/?view=side)　·　[半透明背面](https://husky-hood.pupplay.men/?view=back&opacity=35)　·　[去耳背面](https://husky-hood.pupplay.men/?view=back&ears=off)

在首页点击「加载模型」后显示 **S18 哈士奇乳胶头套**，搭配头围 56 cm 的 AM-056 头模。眼孔贯通，每眼一片冲孔 PVC，暖白眼周也有孔。点击「动捕」时才加载独立的 S18 全身角色。

[头套 GLB](https://husky-hood.pupplay.men/docs/Husky-S18.glb)　·　[Blender 工程](https://husky-hood.pupplay.men/docs/Husky-S18.blend)　·　[手工上色参考](docs/Paint-Guide-S18.pdf)　·　[设计图与尺寸剖面](docs/Husky-S18-design.pdf)　·　[三视图原图](docs/Husky-S18-design.png)

![前视、斜侧与侧视。上排为设计图，下排为同一 S18 模型的 Blender 渲染](review/Husky-S18-compare.jpg)

## S18 尺寸与装配

[眼线与头顶的高度对照](review/Husky-S18-height.jpg)　·　[同距离四视图](review/Husky-S18-four.jpg)

从眼片印花瞳心线量到两耳之间的正中头顶，实测 110.3 mm，约为正面最大脸宽 179.1 mm 的 61.6%。以 AM-056 自身的眼位估算，高度约为 110.9 mm。标称壳厚 3 mm，冠顶部约 3.09 mm。静态装配时头顶区域最小间隙约 1.49 mm，全壳与头模最小间隙约 1.15 mm。

**仅供假人试装。** 口鼻为封闭造型，眼片显著遮光。真人使用前需独立设计通风、验证视野、眨眼净空及快速摘脱。静态检查无法预测乳胶变形、材料收缩或不同头型的松紧。

在 Blender 4.3.2 的 `S18 | Edit` 场景中选择 Hood。未压缩的工程约 80.0 MB，保留 15 个形态键。01–12 控制耳、颊、眉眼、吻部、颈部等局部形状，60–62 控制圆颊、吻垫与唇线。请保留拓扑、修改器顺序及隐藏的细节对象。修改后需复查眼片装配和间隙。具体操作见工程中的 `S18 - READ ME`。

[S18 基础建模源包](model/Husky-S18-source.zip)从 S17b 生成头套与带软框的中间版本。单片眼片的转换步骤见下文。使用独立目录，按压缩包内的 README 将[基准提交](https://github.com/longern/husky-hood/tree/a0326d27a8895f72a4fac38adda4359aea5f8ff1)检出到相邻的 `husky-hood` 目录。

### 头套喷色

以[上色参考](docs/Paint-Guide-S18.pdf)为准。眼内角留暖白，眉心白纹向上收尖，外眼角的灰白边界沿脸颊弧线延伸到领口。头套和两只动捕哈士奇共用[分色曲线](model/husky-pattern.json)。头套页对暖白区域做了白平衡补偿，GLB 和 Blender 保留暖白底色。外部渲染时，灯光和色彩管理会影响观感。

从源包重新生成头套时，在当前仓库根目录运行以下命令。每次从源包产出的原始 GLB 开始，避免重复叠加喷色。

```sh
python model/spray_s18.py ../S18/final/Husky-S18.glb docs/Husky-S18.glb
python model/crown_preview.py
blender -b docs/Husky-S18.blend --python-exit-code 1 -P model/spray_blender.py -- build/Husky-S18.blend
blender -b build/Husky-S18.blend --python-exit-code 1 -P model/spray_blender.py -- --check
```

检查通过后，用 `build/Husky-S18.blend` 更新发布工程，再运行 `npm run build`。修改分色曲线时，还需重新烘焙动捕贴图并更新[两款哈士奇](model/live/README.md#哈士奇2)。

## S18 直播动捕

[首页](https://husky-hood.pupplay.men/)　·　[独立动捕页](https://husky-hood.pupplay.men/live/)　·　[查看角色三视图](live/S18-Views.png)　·　[下载 VRM 0.x](https://husky-hood.pupplay.men/live/S18-Live.vrm)　·　[下载 VRM 1.0](https://husky-hood.pupplay.men/live/S18-Live-1.0.vrm)　·　[下载直播版 Blender 工程](https://husky-hood.pupplay.men/live/S18-Live.blend)

手机底栏从左到右依次为**角色、配件、摄像头、动作、视角**。「视角」可切换半身、全身或面部，调节缩放、回正、进入全屏或切换纯净画面。未开启摄像头时，可在「动作」里选择「站立」或「演示」，默认演示。开启摄像头后，轻点顶部的追踪状态可重新校准。

在「角色」里选择[哈士奇](live/S18-Live-1.0.vrm)、[哈士奇2](live/S18-Husky2-1.0.vrm)、[柴犬](live/S18-Shiba-1.0.vrm)、[白虎](live/S18-Tiger-1.0.vrm)或[灰犬](live/GrayDog-1.0.vrm)。每个角色都有独立的 VRM 1.0 文件。在线版默认加载哈士奇，其余角色在首次选中时才下载并缓存。柴犬保留原有骨架和表情，调整了耳朵、脸颊、吻部和口腔。金黄与奶白的分区参考[赤柴实拍](https://commons.wikimedia.org/wiki/File:Redshibaurajiro.jpg)。

立体哈士奇的 VRM 1.0 内含[哑光乳胶和印刷眼片材质](model/live/README.md#立体哈士奇的哑光乳胶和印刷眼片)。支持标准 glTF PBR 和第二套 UV 的播放器可以直接读取喷色、粗糙度、表面法线和多姿势烘焙遮蔽。灯光、活动阴影和曝光由各播放器控制。

白虎有独立的头身、毛皮、爪垫和带弹簧骨的尾巴。白虎的 VRM 包含底绒贴图、毛根明暗和随骨骼运动的毛束。网页按角色在屏幕上的大小调整绘制量，随动作更新毛发遮挡和多次散射近似。其他 VRM 播放器可用标准材质显示毛束，动态阴影和光泽会有差异。

[哈士奇2](review/Husky2-Views.png)沿用哈士奇的网格、骨骼、权重和全部表情，改用平涂色块、双色虹膜和随视角变化的轮廓线。选择哈士奇2或灰犬时，播放器自动切换到三渲二。下载的 VRM 内含 MToon 材质、表情、手指和尾部弹簧骨。在其他播放器中，描边效果取决于它对 VRM 1.0 和 MToon 1.0 的支持。

所有内置角色都能戴圣诞帽。硅胶束带适配哈士奇、哈士奇2和柴犬，可以和圣诞帽叠加，切换到白虎或灰犬时会自动取下。再点一次可取下单件，选「无配件」可全部取下。切换到「视角 → 全身」可查看腿带。配件和动作与下载的 VRM 分开保存。

内置动作都可在[动作目录](docs/motions/)单独下载。也可以点「动作 → 打开 VRMA」播放本机的单片段 `.vrma` 文件（最大 16 MiB）。文件留在本机。角色接地、循环、取景和实时面捕由播放器处理，其他软件播放同一文件时可能有差异。

「动作」里的挥手、欢呼来自 [KayKit Character Animations 1.1](https://kaylousberg.itch.io/kaykit-character-animations) 的 Waving 和 Cheering，点头来自 [Quaternius 的 RobotExpressive](https://github.com/mrdoob/three.js/tree/r180/examples/models/gltf/RobotExpressive) 的 Yes。三段均为 CC0，已按 S18 的关节和臂长重新适配。点击播放一次，结束后自动回到演示、静止或实时追踪。动作期间可以继续眨眼、说话。

「动作」里有两支循环舞蹈，点选时才下载。开启摄像头后，口型和表情继续跟随面捕。直接选其他动作即可切换，选「实时追踪」可恢复身体追踪。

- 「摇摆爪舞」共 8 拍，120 BPM，每轮 4 秒。窄屏默认取景会拉远以容纳双爪。
- 「[霹雳舞](docs/motions/breaking.vrma)」每轮 30 秒，从站立交叉步转入地板扫腿、倒立定格，再起身收势。适合 104 BPM 的 4/4 拍放克或嘻哈碎拍。剪辑时将首拍对准动作起点，前 4 拍引入，随后是 6 个八拍。VRMA 不含音乐。镜头默认拉到全身，转身和倒立时面捕的头部朝向跟随舞者的身体。

霹雳舞改编自 [CMU 动捕库 85_12，LongSequenceGood](https://github.com/una-dinosauria/cmu-mocap/blob/09a07f54f3bbb58797325f009282d0b2048a2871/data/085/85_12.bvh)，使用 Bruce Hahne 的 [BVH 转换版](https://sites.google.com/a/cgspeed.com/cgspeed/motion-capture/the-motionbuilder-friendly-bvh-conversion-release-of-cmus-motion-capture-database/readme-file-for-the-bvh-conversion-release)。The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

内置角色和导入的 VRM 角色都可以选择「动作 → 四点支撑」。角色用双手和双膝着地，镜头自动切到斜侧面全身。保持姿势时仍可转头、眨眼和说话。选择站立、演示、实时追踪或其他动作时，角色会先起身。

手机上点右上角齿轮或从屏幕底边上滑打开设置，向下拖动标题栏或轻点面板外即可收起。横竖屏下设置都从底部展开，角色取景保持不变。桌面端的设置默认在预览右侧，点底栏「设置」可收起。两端都支持拖动旋转、滚轮或双指缩放，默认使用白棚背景，可在「设置 → 画面」切换为深色或绿幕。

角色加载时即可调整追踪、动作响应和画面，也可以点击下载。预览和下载共用同一份 VRM 数据。首次下载需要等文件传完，预览失败仍可保存文件。从首页直接点「动捕」或打开[独立动捕页](https://husky-hood.pupplay.men/live/)，都可以跳过静态头套和假人模型的加载。如果已经加载了头套，切入动捕会释放头套渲染器及其 GPU 资源，返回后用本页保留的模型文件恢复视角和配件。

切换角色时，头像上的圆环显示下载进度。收起菜单后，圆环会显示在「角色」按钮上。下载完成后圆环会旋转，直到新角色出现在画面里。若加载失败，点带重试图标的头像即可重新加载。

打开角色菜单即可导入或下载模型。可以导入本机的 VRM 0.x 或 1.0 文件，桌面也可直接拖入。换模保留已开启的摄像头，文件只在本机解析。选择内置角色后可点相应的下载按钮保存播放器正在使用的 VRM 1.0，换模后可一键恢复。

「关节与吻部修正」默认开启。S18 的蒙皮、30 个骨骼约束、尾巴弹簧骨和 83 个动态修正通道都在 VRM 1.0 文件里。网页将动作映射到这些通道。关闭修正可对比只使用基础绑定和常规表情的效果。第三方软件是否自动应用额外修正，取决于它能否根据关节角度与手掌接地状态驱动自定义表情。[查看同姿势渲染对照](review/S18-VRM.png) · [绑定与导入说明](model/live/README.md)

[查看唇线开合对照图](review/S18-Lips.png)。三行分别是正面、45° 与侧面，三列分别是闭嘴、张口 50% 与完全张口。动捕版按 S18 唇线制作了吻部开口与口腔内衬。

动捕眼型沿用头套默认「原版」的尖角、眼线和暖白眼周，省去 PVC 冲孔。眨眼时上眼皮从黑眼线内沿向下覆盖虹膜，两端眼角固定。[对比头套与新旧动捕眼型](review/S18-EyePrint.png)　·　[查看眨眼与视线](review/S18-Eyes.png)　·　[连续动作预览](review/S18-Live-Blink.mp4)

[查看连续屈伸视频](review/S18-Elbow.mp4)　·　[侧面屈肘对照](review/S18-ElbowBend.png)　·　[伸展和斜视对照](review/S18-ElbowAngles.png)　·　[挥手和前伸](review/S18-ElbowLive.png)　·　[屈肘和上举](review/S18-ElbowLift.png)

上臂和前臂现在随屈肘角度逐渐贴近。肘窝的软组织挤压在建模时求解并烘焙，网页和 Blender 按姿势插值播放。大角度屈肘时保留细小间隙以降低穿插风险。

上一次肩部调整中，网页和直播版 Blender 工程用左右独立的上臂扭转骨和姿势修正，减轻抬臂、屈肘及旋转时肩下方的塌陷。查看[挥手、侧平举屈肘和前抬对比](review/S18-ArmFlex.png)与[过渡、平举和过头屈肘对比](review/S18-ArmLift.png)。外部 VRM 1.0 播放器需支持扭转约束并另配形态键驱动，VRM 0.x 兼容版保留原绑定。

在直播版 Blender 工程中选择骨架 `S18 · Live`，在对象自定义属性中拖动 `jawOpen` 可预览开合。张嘴后用 `tongueOut` 控制伸缩，`tongueSide` 控制左右偏转，`tongueHeight` 控制抬高或下垂，`tongueCurl` 控制舌尖卷曲。[查看伸舌效果对比](review/S18-Tongue.jpg)。[查看下颌控制和检查方法](model/live/README.md#下颌和口腔)。

摄像头动捕需要浏览器在页面和独立 Worker 中都能使用 WebGPU。人脸、表情、身体和双手的模型推理以及角色渲染都使用 WebGPU。缺少 WebGPU 时，支持 WebGL 2 的设备仍可预览角色，摄像头动捕不可用。

1. 用新版 Chrome 或 Edge 打开首页，点右上角「动捕」进入角色演示。角色加载时就能点击「开启摄像头」。只有点击后才请求视频权限，视频就绪后再加载所选识别模型。手机上轻点顶部状态，再点「查看摄像头」可提前调整机位。真人画面默认隐藏，收起状态面板时也会隐藏。角色和基础追踪都就绪后自动开始跟踪。页面在本机识别动作，不申请麦克风权限，不录制或上传画面。
2. 面向镜头，露出双肩，双眼自然睁开、嘴巴轻闭。识别到面部后点工具栏上方的「校准」，成功后快捷按钮会收起。也可在「设置 → 追踪」校准和查看追踪状态。先用「面部」检查左右眨眼、视线和口型，再切到「半身」观察转肩和抬手。在「设置 → 动作响应」可调整口型幅度和动作平滑程度。
3. 「设置 → 追踪 → 模型与性能」里的面部追踪默认使用「GLR-Small + GNM」，可细化眼睑、眉毛、嘴形和舌部动作。「GLR-Small · 含舌部」保留原有的几何解算。两者共用识别模型，就绪后可以直接切换，请在切换后重新校准。正对镜头时自动辅助估计伸舌幅度，不用另外下载模型。摄像头授权后，GLR 与基础追踪包并行加载。首次从 [Hugging Face](https://huggingface.co/google/glr-v4) 下载约 33 MB 模型，从 jsDelivr 获取约 11 MB 运行库。手机上点顶部状态，展开「详细数据」，点「3D 解算」可拖动拟合人脸，旁边的口腔侧视图用白点标出舌尖，虚线表示唇面。「辅助估计」旁的百分比表示角色的目标伸舌幅度。点「查看眼部」可放大左右眼，观察上下眼睑、虹膜和各自的闭合百分比。点「查看口腔」切回舌部。可尝试伸缩、左右偏转、上下移动和轻微卷舌。正对镜头时若提示深度不明，可向一侧微转 15° 至 30°。GLR 加载失败时可手动切回 MediaPipe。
4. 「模型与性能」里的身体追踪默认使用 Pose Full。需要省电或设备发热时，可切换到 Pose Lite。尽量让双肩、双髋同时入镜，便于区分转身、扭腰和耸肩。切换身体模型后建议重新校准。选「InstantHMR」后，摄像头就绪才会加载 Medium-commercial Fit 1。第一次需要联网下载约 125 MB，已校验的资源可在浏览器缓存。模型准备时沿用当前 Pose 档位。InstantHMR 可以分段驱动脊柱和锁骨，加载失败会恢复基础跟踪。切换时摄像头保持开启。
5. 想让画面跟随真人位置时，打开「设置 → 画面 → 匹配摄像头视角」，站直看向镜头并在「设置 → 追踪」里校准。虚拟相机会跟随左右位置和远近。长边视角默认按 68° 估计，已知镜头视角时可调整。改变手机朝向或机位后请重新校准。点任一景别或「回正」退出匹配。
6. 手持手机只拍脸时，可在「设置 → 追踪」打开「仅面部追踪」。此时暂停身体和双手识别，并关闭镜头匹配。开镜前就选择此项，可省去身体和手部模型的首次下载。关闭后恢复原来的部位选择。需要做手势时，在「设置 → 追踪」打开「双手与手指」。开启摄像头并勾选后，首页才会下载约 5.9 MB 的手部模型。保持手腕和手指完整入镜，想让手腕跟着转动时请同时开启手臂跟踪。
7. 直播时可在「设置 → 画面」选择绿幕。确认取景后，手机上点「视角 → 纯净画面」，桌面点预览右上角的「纯净画面」。进入后继续动捕，隐藏操作界面、提示和真人预览，锁定镜头操作。双击画面或按 Esc 退出。全屏可独立使用，轻点即可唤出全屏工具栏。
8. 从首页进入时，点左上角的返回箭头退出动捕。网页会关闭摄像头、停止识别，并保留刚才的头套视角、缩放和眼片印花。

摄像头打开后，「画面」统计每秒完成渲染的帧数，「面捕」统计每秒实际采用的人脸结果数。持续掉帧时会自动降低画面分辨率和识别频率。使用 GLR 时，手动校准会锁定本次追踪的脸型。支持半精度的设备在 GLR 就绪后可从「设置 → 追踪 → 模型与性能」试用 FP16，默认使用 FP32。切换后请重新校准。

页面使用 VRM 1.0，支持五组口型、独立眨眼、视线、头部、上身和四肢跟踪。全身入镜时可跟踪双腿，双脚定点下蹲时骨盆会随屈膝后移。脚趾没有单独跟踪。单目摄像头在遮挡和大角度侧身时可能丢失动作。模型带五指骨骼和尾巴弹簧骨骼。直播角色沿用 S18 头套，连体服基于 MakeHuman HM08 在 Blender 中重建。打开直播版工程的 `Suit` 可以直接编辑四边面、手套和四趾足爪。肩、肘、髋和膝采用 MPFB 的 Rigify 人体权重。建议使用支持节点约束的 VRM 1.0 播放器。VRM 0.x 兼容版将辅助骨权重合并到相邻骨骼，大幅屈肘时轮廓会有差异。

眼睛可独立眨动，闭合时以上眼睑下落为主。转头时上下颌一起随头骨转动。说话时下排牙齿、牙龈和舌头随下颌运动，舌面随元音略微抬起或后收。网页可单独抬眉和闭口噘唇，第三方播放器的噘唇效果取决于对自定义表情 `pucker` 的支持。动捕网格仅用于实时显示，制作实物请下载上方的头套模型。

在线动捕页和首页动捕窗口共用 Cache Storage。内置角色、基础追踪和手部识别包来自本站，增强模型的权重来自 Hugging Face。缓存有效时复用已校验的文件，无需 Service Worker。浏览器禁用缓存或存储空间不足时仍可联网使用。

GLR-Small 和 InstantHMR 首次使用需要连接 Hugging Face 与 jsDelivr。浏览器允许时，两者会把校验过的资源存入 Cache Storage。GLR-Small 通过 LiteRT.js 调度 WebGPU。InstantHMR 通过 ONNX Runtime Web 调度 WebGPU，禁止模型算子回退到 CPU。参见 [InstantHMR](https://github.com/Naturalpad-studio/InstantHMR) 和 [SAM License](docs/InstantHMR-SAM.txt)。页面开发和模型重建见[动捕说明](model/live/README.md)。

## S18 单片式 PVC 眼片

[四款眼片放大对比](review/S18-PVC-Prints.png)　·　[查看眼部](https://husky-hood.pupplay.men/?view=eyes&eyeMesh=on)　·　[取下眼片](https://husky-hood.pupplay.men/?view=eyes&eyeMesh=off)　·　[单片眼片 GLB](docs/Husky-EyeMesh-S18.glb)　·　[四款 A4 眼片纸样 PDF（1∶1）](docs/Husky-S18-PVC.pdf)

在「配件 → 异色瞳眼片」下切换眼神。四款共用同一套几何，暖白眼周、眼线和虹膜直接印在同一片冲孔 PVC 上。右上角「下载 → 冲孔眼片」会导出当前选择的印花。头套和眼片用相同单位及原坐标导入即可对齐。

[原版](https://husky-hood.pupplay.men/?view=eyes&gaze=original)　·　[亲和](https://husky-hood.pupplay.men/?view=eyes&gaze=soft)　·　[清朗](https://husky-hood.pupplay.men/?view=eyes&gaze=balanced)　·　[锐利](https://husky-hood.pupplay.men/?view=eyes&gaze=keen)

眼片默认开启，印花瞳心距 72.74 mm。佩戴者左眼冰蓝、右眼橙棕。单向弯曲的 PVC 片内半径为 29.07 mm，平面展开约 36.72 × 23.90 mm。按[冲孔卷材](https://detail.1688.com/offer/639745885543.html)的规格，每片有 647 个直径 0.50 mm 的贯穿孔，中心距 1.00 mm，片厚 0.45 mm，采用 60° 错排。眼片周边与乳胶壳之间有约 0.6–1.3 mm 间隙，需另做内侧固定。

纸样按 100% 实际尺寸打印，先核对 50 mm 校准线。上方放大图标示孔位。下方四对实尺印花用于预冲孔材料，裁剪区不印孔点。

在 Blender 中选中 `EyeMesh`，打开「物体属性 → 自定义属性 → 眼片印花」。0 为原版，1 为亲和，2 为清朗，3 为锐利。切换到材质预览或渲染模式查看。

### 重建眼片

`EyeMesh` 包含左右两个独立实体。原版印花保存在 GLB 顶点色中，另三款只保存正面 RGB 数据，共 475,812 字节。四款的背面、孔壁和轮廓一致。

仅在从基础建模源包重建时，先运行 `python model/eye_sheet.py ../S18/final/Husky-EyeMesh-S18.glb docs/Husky-EyeMesh-S18.glb`，输入路径按源包所在目录调整。它将原软框的正面配色转印到 PVC，再移除框体。仓库中的 GLB 已完成此步。

在仓库根目录运行以下命令更新三款印花、纸样和 Blender 工程。生成纸样需要 NumPy、SciPy、Pillow、Inkscape 和 Noto Sans CJK SC。

```sh
python model/eye_print.py --prints-only
python model/eye_paper.py
blender -b docs/Husky-S18.blend --python-exit-code 1 -P model/eye_blender.py -- build/Husky-S18.blend
blender -b build/Husky-S18.blend --python-exit-code 1 -P model/eye_blender.py -- --check
```

检查通过后，用 `build/Husky-S18.blend` 更新 `docs/` 下的同名工程。若改动几何，按下文步骤重新烘焙遮光和检查装配。最后运行 `npm run build` 更新下载信息。

## 查看与编辑

拖动旋转，滚轮缩放。触屏上用双指缩放。查看器优先使用 WebGPU，依次回退到 WebGL 2 和 CPU 渲染。

底部工具栏按用途分组。点击面板外部或按 Esc 可以收起面板。

| 工具 | 功能 |
| --- | --- |
| 视角 | 正面、30°、45°、侧面、背面、顶部、眼部、拉链。窄屏上的缩放按钮也在这里 |
| 显示 | 显示头套、显示头模、隐藏狗耳、网格线框 |
| 材质 | 选择乳胶光泽，切换乳胶微纹理，开启头套半透明并调整不透明度 |
| 配件 | 后中拉链、异色瞳眼片及四种眼神、头模眼周彩绘 |
| 旋转、重置 | 开始或暂停自动旋转，或回到正面并恢复默认缩放 |

点击右上角的「下载」可选择 S18 头套模型、Blender 工程、上色参考、设计图与尺寸剖面、三视图、冲孔眼片模型或四款 1∶1 眼片纸样。菜单会显示文件格式和大小。

「配件」中的「后中拉链」默认开启。关闭时隐藏拉链带、链齿和拉头，并用连续的乳胶曲面补齐后脑至后颈的开口。用[有拉链](https://husky-hood.pupplay.men/?view=back)和[无拉链](https://husky-hood.pupplay.men/?view=back&zipper=off)对比背面。首次关闭时按需加载约 1.12 MB 的增量补面，有无拉链共用同一份 S18 网格。开关只影响网页预览，下载的 GLB 和 Blender 工程均保留拉链。

「隐藏狗耳」使用 `Dome-S18.bin` 临时补齐头顶，方便观察轮廓。补面仅供预览，下载的 GLB 和 Blender 工程都保留双耳。

壳厚目标为 3 mm。眼孔圆边局部较薄，鼻部和拉链附近有加厚。默认姿态下未发现网格自相交或与头模穿插。实际视野、眨眼空间、通风和乳胶成型仍需打样确认。

## 旧版存档

[S17b 唇线版、S12 眼网和可编辑工程](https://github.com/longern/husky-hood/tree/a0326d27a8895f72a4fac38adda4359aea5f8ff1/docs)可从 Git 历史恢复。动捕角色现在直接从 `docs/Husky-S18.glb` 构建。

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

Blender 工程已内嵌贴图。选中 S18 头套，打开「对象属性 → 自定义属性 → 乳胶微纹理」。用材质预览或渲染模式看效果。右上角场景菜单切到 `S18   |   Studio`，按 F12 可用 Cycles 渲染灰色背景棚拍。摄影棚与默认编辑场景共用头套、头模和配件。背景纸只在摄影棚场景中。

微法线仅连接着色器，不产生几何位移。导出 STL 时无需关闭微纹理。在默认编辑场景里只选中头套，勾选「仅选中物体」，可避免一起导出头模、眼片与拉链。下载的 GLB 使用平切下摆和更新后的喷色。

重建 S11 下摆和棚拍场景的脚本及步骤见 [S11 存档](https://github.com/longern/husky-hood/tree/93754638d477c809f2f2cc627e62e222cc2cfcc9#棚拍预览与打印)。S18 可用以下命令更新头模遮光与网页。

```sh
blender -b --factory-startup --python-exit-code 1 -P model/bake_occlusion.py
npm run build
```

`docs/Hood-shadow.bin` 按 AM-056 的顶点顺序依次保存无眼网和安装眼网后的遮光比例。头模、眼片或头套几何改变后需重新生成。只改网页布光或材质参数时运行 `npm run build` 即可。

## 本地运行

仓库已包含 GitHub Pages 的静态页面。在根目录运行 `npm start`，访问 <http://localhost:3000/> 或 <http://localhost:3000/docs/>。两个入口共用 `docs/` 下的模型和 `live/` 下的动捕角色。预览服务需要 Python 3。

### 前端开发

使用 Node.js 22.18 以上版本，推荐 Node.js 24。首次安装依赖后，用 Vite 在 <http://localhost:5173/> 开发，支持热更新。

```sh
npm ci
npm run dev
```

| 路径 | 职责 |
| --- | --- |
| `src/app/` | Preact 页面、Signals 状态、网址参数、图层联动和异步操作 |
| `src/ui/` 和 `src/viewer.css` | 工具栏、下载、面板焦点和响应式样式 |
| `src/viewer/` | Three.js 场景、相机、材质、补面、眼网导出和 WebGPU / WebGL 2 / CPU 后端 |
| `src/motion/` | 动捕弹窗、按需加载、重试、会话释放和与独立播放器的接口 |
| `model/live/` | 首页和独立版共用的动捕、绑定、渲染与模型构建代码 |
| `src/assets.json` | 相对 `docs/` 的静态资源路径。更新模型时在这里切换文件名 |
| `src/index.html`、`scripts/` 和 `vite.config.mjs` | HTML 模板、预渲染、版本校验值、开发服务和分包 |

查看器直接处理每帧相机与材质变化。界面通过 `src/app/store.ts` 里的 `Scene` 接口发出操作。进入动捕时保留查看器并暂停绘制，返回时释放动捕会话。网页共用同一份 Three.js，动捕脚本和 VRM 在点「动捕」后加载，模型推理包继续按权限和开关加载。[独立动捕页](live/)和首页共用一套按需加载逻辑，详见[动捕说明](model/live/README.md)。

### 构建与验证

按改动范围选择验证。浏览器检查使用已构建的站点，先运行 `npm start`，再在另一个终端执行对应命令。

| 改动 | 验证 |
| --- | --- |
| 颜色、尺寸、描边等样式 | `npm run build` 后查看相关视图，布局变化时再看窄屏和横屏 |
| 动捕菜单、设置抽屉、全屏 | `npm run test:ui` 用触摸和键盘操作界面，拦截角色和渲染器下载 |
| 状态、模型装配、绑定和动捕算法 | `npm test`，也可单跑相关文件，如 `node --test tests/live-glr.mjs` |
| 摄像头、渲染、资源加载或发布验收 | `npm run test:browser` 包含轻量界面检查、头套查看器、真实 WebGPU 渲染、识别包和模拟摄像头 |

`npm run build` 先检查 TypeScript，再生成带有初始界面和下载链接的静态页面。修改源码、下载文件或补面后重新构建。发布时一起提交根目录 `index.html`、`live/index.html`、`docs/index.html`、`docs/studio.js`、`docs/viewer.css`、`docs/app.js`、`docs/mocap.js`、`docs/chunks/` 和实际变动的资源。GitHub Pages 从 `main` 根目录直接发布。以上页面、脚本和样式由构建生成，`docs/chunks/` 专供分包文件，构建只清理该目录中过期的散列文件。

浏览器测试默认使用 `/usr/bin/chromium`，可用 `CHROMIUM` 指定路径。测试其他已构建的本地站点时将 `SITE_URL` 设为带末尾斜杠的站点根地址。

`python model/zipper_preview.py` 从 S18 生成无拉链补面 `docs/Back-S18.bin`。`python model/crown_preview.py` 生成去耳补面。两者依赖 S18 的顶点顺序。替换网格后需要重新检查补面范围及头模间隙。

## 静态装配检查

在 Python 3.12 虚拟环境中安装依赖后运行检查。默认检查 S18。加上 `--eye-mesh` 后还会分别检查眼网与头套、头模的静态相交。

```sh
python -m pip install -r model/requirements.txt
python model/check_fit.py --eye-mesh
```

脚本以包围球筛选候选三角面，再用分离轴测试检查头套、拉链与原假人之间的相交。修改 Blender 工程后需导出对应版本的 GLB 并重新检查。仓库中的 `model/rebuild.sh` 仅用于重建历史 J2 网格，会在本地生成 `docs/Husky.glb` 和 `docs/Paint-Guide.pdf`。详见[历史重建说明](https://github.com/longern/husky-hood/blob/bfa95c298c30c015e594fad4b1267defe0a69728/README.md#重建-j2-版)。

## 素材

AM-056 使用 [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 的 CC0 基础网格、亚洲男性形态和眼部资产。[Three.js](THREE-LICENSE.txt)、[Preact 与 Signals](PREACT-LICENSE.txt) 采用 MIT 许可。
