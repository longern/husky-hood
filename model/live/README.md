# S18 直播角色

仓库根目录的 `live/` 是静态发布目录。网页提供哈士奇、哈士奇2、柴犬、白虎和灰犬五个独立的 VRM 1.0 角色。哈士奇另附 VRM 0.x、可编辑 Blender 工程和三视图。哈士奇头部以 [S18 头套](../../docs/Husky-S18.glb) 为源模型，按全身设计图调整了头身比。

### 哈士奇2

[哈士奇2 VRM 1.0](../../live/S18-Husky2-1.0.vrm) 在哈士奇原版上更换贴图和材质。选择角色时自动使用 MToon 1.0，保留原版的取景、动作修正和配件位置。独立文件包含分层明暗、轮廓线、异色瞳和随眼睑移动的眼线。

[分色曲线](../husky-pattern.json)用头套坐标中的贝塞尔曲线控制眉心和眼周，用动捕静止姿势下的高度、方位角和斜率控制脸侧。长度以毫米计，角度以度计。`collar.paint_bib` 在领口取头套色线的位置与切线，沿连体衣向下过渡。只改动服装的 U 坐标，V 坐标仍保留遮光数据。转头时头套与衣服分别随各自的蒙皮变形。

单独调整哈士奇2时，在 [husky2.mjs](husky2.mjs) 的 `lash` 和 `waterline` 里修改上下眼线。眼线随眼睑移动，`hoodControls` 单独控制眼眶与太阳穴的轮廓线。眼下保持白色，侧脸的明暗和反光由 MToon 与 MatCap 根据光线和视角生成。

更新原版后，在仓库根目录运行 `node model/live/husky2.mjs`，再运行 `npm run package:avatars` 和 `npm run build` 更新增强配置与资源校验值。`tests/live-player.mjs` 会逐字节核对两份 VRM 的非图片数据。

### 灰犬

[灰犬 VRM 1.0](../../live/GrayDog-1.0.vrm) 是独立的全身角色。[生成器](gray-dog/) 用 VTK 合并头顶的毛束，网页和 VRM 播放器无需安装 VTK。可在仓库根目录重建角色、识别包和网页资源。

```sh
python3 -m pip install numpy scipy pillow vtk==9.3.1
python3 model/live/gray-dog/build.py
python3 model/live/pack.py
python3 model/live/pack.py --check
npm run build
```

单独试模可给 `build.py` 加 `--output /tmp/GrayDog.vrm`。改造型时，`ears.py` 定义两只耳朵的截面和折向，`face.py` 控制头型、角和小船，`eyes.py` 和 `muzzle.py` 处理视线、眨眼和口型，`coat.py` 和 `suit.py` 分别处理躯干和四肢。模型正视图左侧是角色的右耳。

`cheeks.py` 用同一个曲面坐标给脸和颊毛着色。两道橙蓝纹在颊毛回卷前收尖。侧毛的轮廓通过网格法线和 MToon 描边宽度贴图生成，保留自定义法线后，转到侧面也能减少毛束内部的重线。`mitts.py` 定义四个指套和掌垫，保留标准五指骨，无名指和小指共同带动外侧指套。

`crown.py` 定义额前、头顶和后脑的毛束截面，`merge.py` 将毛根融合为闭合网格。调整尾巴时，`tail.py` 中的 `CLUMPS` 控制每簇毛沿尾巴周向的位置、宽度和翘起幅度。尾巴共用一张连续网格，通过三次 B 样条权重跟随七节弹簧骨弯曲。

`avatar.py` 写入 52 个人形骨骼节点、7 节尾链、17 个预设表情和 9 个自定义通道。材质使用 `VRMC_materials_mtoon` 的世界坐标描边，部分毛束以宽度贴图减弱根部的描边。支持 MToon 1.0 的播放器能按视角生成轮廓线。只支持 glTF 基础材质的查看器会丢失这些轮廓。网页会为灰犬单独调整取景。灰犬与哈士奇2共用三渲二布光，其余内置角色使用白棚。手臂避让和地面接触由播放器计算，独立 VRM 播放器的动作效果会有差异。

### 白虎

[白虎 VRM 1.0](../../live/S18-Tiger-1.0.vrm) 以实物正面、侧面和抬掌照片为造型参考。背部条纹与尾部由可见的两侧纹路延伸。眼窝、印花虹膜、上下眼皮、眉、吻垫、口腔和毛束随表情形变。手爪有四个指套和一块中央掌垫，保留人形五指骨骼。脚底仍为深色。尾部使用标准 `VRMC_springBone`，包含躯干和大腿碰撞体。地面接触由网页播放器处理。

从仓库根目录运行下列命令。生成器需要 Python、NumPy、SciPy 和 Pillow。带毛束的模型还需要支持 C++17 的编译器（Linux 或 macOS，默认调用 `c++`，可用 `CXX` 指定路径）。编译器只用于离线烘焙，网站构建与播放不需要它。保留 `live/S18-Live-1.0.vrm`，生成器从中读取人形骨架层级和表情通道名。白虎的身体、蒙皮、贴图和毛发由 [tiger/](tiger/) 生成。

```sh
python3 model/live/tiger/build.py
npm run package:avatars
npm run build
node --test tests/live-tiger.mjs
```

- 修改脸型和表情时，使用 `python3 model/live/tiger/build.py --portrait --output /tmp/tiger-head.vrm` 单独检查头部。头部的尺寸以毫米计。眼眶开口由 `head.py` 和 `eyes.py` 共用，口腔内壁与上、下唇共用采样行。
- 鼻根弧度由 `head.py` 的 `fill_bridge` 控制。[inset.py](tiger/inset.py) 将粉色鼻头嵌入吻垫，[cheeks.py](tiger/cheeks.py) 连接眼下、吻垫与下巴。各材质在接缝处共用顶点位置和法线，过渡面随 VRM 口型一起变形。
- `body.py` 和 `paws.py` 控制填充轮廓、虎纹、足爪着地采样和理毛方向。胸背与袖顶共享肩部曲面过渡、花纹边界和毛流。`coat.py` 用固定随机种子分布短绒和长毛，毛根按所在三角形绑定，关节附近的毛尖还会部分跟随下方布面。调试时可用 `--density 0` 只看底层网格，请另指定输出路径。
- [groom.py](tiger/groom.py) 在绑定姿势下调用 [visibility.cpp](tiger/visibility.cpp)，估算毛根、毛束中段和末端的入射光，把基础遮挡写入顶点色。头部和身体分别计算可见性，裁剪时保留会随关节运动或表情变化而露出的区域。烘焙程序编译在临时目录，模型内只存结果和声明式参数。
- `--density` 决定实际生成的毛束数量。`groom.py` 的 `fibre_profile` 记录各部位远景最低绘制比例、从最低比例过渡到全部毛束的屏幕像素密度范围和可选光照参数。`npm run package:avatars` 校验并保留它们，补全舞台配置并更新角色清单。修改白虎不需要重打面捕或姿态识别包。
- [mitts.py](tiger/mitts.py) 用同一圈顶点位置和蒙皮权重连接白绒与粉色肉垫。掌心按填充短绒布估材质，基础颜色、粗糙度和绒面纹理都嵌在 VRM 里。支持 `KHR_materials_sheen` 的播放器还会显示织物反光。
- 食指、中指和外侧指套的爪尖采用中节和末节各一半的权重，让厚指套在握拳时保留弧度。无名指和小指共用外侧指套。标准 VRM 以无名指为主驱动，避免两指反向弯曲时压扁指套。网页读取手骨上的 `fingerPockets: 4` 标记，兼容白虎的 `tigerMitt` 字段。具有完整手指映射和四指套标记的角色会混合两指的关节旋转，再限制相邻指套的靠拢幅度。
- 下载的 VRM 使用 glTF 双面裁切材质。网页的 [fibre-cards.mjs](fibre-cards.mjs) 会从纹理坐标求毛束切向，计算各向异性高光。远景从索引末段保留外层毛，近景逐渐补足内层。光照和密度配置见[角色扩展说明](AVATAR.md#毛束之间的遮挡与散射)。第三方软件可直接使用文件里的蒙皮毛束。
- 躯干、袖子、双腿、手套和尾部的底绒与毛束在生成时绑定到同一组截面。网页根据关节弯曲、接触和运动加速度计算倒毛、填充物形变与回弹。参数和第三方播放器兼容性见[毛束受压和填充物](AVATAR.md#毛束受压和填充物)。
- 白虎的胸围、掌宽和头部轮廓与乳胶服不同。它使用单独的手臂避让范围，不应用乳胶服的局部挤压形态键。圣诞帽可用，量身制作的硅胶束带只适配哈士奇、哈士奇2和柴犬。

### 播放器与跨软件交付

[独立构建、外置角色目录与 VRM 增强协议](AVATAR.md) 说明如何单独发布播放器和角色。重新导出内置角色后，先执行 `npm run package:avatars` 更新绑定和目录，再执行 `npm run build`。

首次进入动捕页后，在角色库中选择角色或点「打开 VRM 文件」。在舞台上可从角色面板切换角色或保存本机副本。使用内嵌纹理、骨骼完整的 VRM 0.x 或 1.0 文件。选错文件会保留原角色。开启摄像头后仍可切换、恢复角色，退出时停止采集。只支持 WebGL 的浏览器可以预览和播放演示，实时识别需要 WebGPU。

桌面端在顶栏的「更多操作」菜单中查看当前可用的命令。按 ⌘O（Windows 和 Linux 上为 Ctrl+O）打开 VRM 文件，在角色库中按 ⌘F 或 Ctrl+F 搜索名称和文件名。舞台上按 1、2、3 切换半身、全身和面部取景，按 F 切换全屏，按 I 展开或收起动捕设置。

手机端点底栏最左侧的角色图标，再点当前角色名称右边的「下载 VRM」保存文件。打开本机文件后，可在同一面板中选择「保存到本机角色库」。

- `avatar-runtime.mjs` 处理本地读取、模型版本、MToon 材质和人形骨骼适配。没有独立眨眼时使用合并眨眼，没有完整元音时将缺少的开口量合并到 aa。缺少可选骨骼时跳过相应动作，摄像头会按肩宽重新匹配。其他角色保留自己的材质，不套用 S18 的碰撞体和衣服修正。
- `portable.py` 将 S18 服装的色带和环境遮蔽分开存储为标准 PBR 贴图。首页动捕和独立动捕页共用棚灯与材质。其他 VRM 引擎使用各自的灯光和着色器。
- `studio.mjs` 和 `studio-light.mjs` 共用固定的白棚布光、曝光和主光阴影范围。S18 头套和连体服按表面的位置与朝向采样棚内反射光。所有动作和实时跟踪使用同一套照明。
- 立体哈士奇直接读取 VRM 1.0 中的哑光喷色和 PVC 印刷眼片。印刷图随视线移动，反光由曲面和棚灯产生。网页根据模型中的眼片中心、眉缘前伸量和上眼睑形态键估计动态遮光。未内嵌这套材质的旧版 S18 和柴犬仍使用 `eye-optics.mjs` 的角膜效果，白虎与两款 MToon 角色保留各自的材质。
- `hinge_fit.py` 按左右肘膝的多个屈曲角拟合上段、半角支撑骨与下段的蒙皮权重。使用 glTF 的 `WEIGHTS_0` 稀疏覆盖保留原始密集权重，重烘焙从原权重开始。修正形态键和法线只保留剩余变形，避免与基础支撑重复叠加。
- 83 个动态衣服形态键可按 `VRMC_vrm.expressions.custom` 中的 `s18_形态键名` 绑定。例如 `s18_leftElbowPress110` 控制左肘 110° 接触，`s18_rightKneeFlex` 控制右膝弯曲。静态肌肉轮廓 `ArmContours` 保持默认权重 1。VRM 自定义表情声明形状与权重的对应关系，额外的动作驱动由播放器执行。第三方软件需要支持并映射这些通道才能复现全部挤压效果。
- 默认启用「关节与吻部修正」。关闭后保留文件内的蒙皮、骨骼约束、尾巴弹簧、常规面部表情和相同镜头，停用附加形态键驱动与下颌分段重采样。这个对照仅表示同一套动作输入下的基础效果。VRM 0.x 沿用旧的兼容绑定。

动捕版的开口、口腔边缘和唇线贴图共用 `oral.py` 中的 `LIP_PROFILE`。坐标取自静态头套外表面，单位为毫米。曲线最后一点控制嘴角位置。更换嘴部造型后需重新取样，重新烘焙贴图、切分上下唇并检查五个元音。只改动捕版，实物模型不切口。

### 播放器配件

哈士奇、哈士奇2和柴犬共用 S18 身体，首次选中「硅胶束带」才创建网格。用 `harness.mjs` 里的 `pattern` 调整 8 个铁环的位置、半径以及各段带宽，坐标基于 T 姿，单位为毫米。上臂带和小腿带独立闭合。肩带越过锁骨，后腰带向上绕开尾根。

`harness-fit.mjs` 将带面和铁环采样点绑定到连体服三角面，通过重心坐标跟随骨骼蒙皮和姿势修正。WebGPU 复用稀疏形态数据，无需从显卡读回。铁环作为刚性实例旋转。肩部使用抬臂时的避让曲线，佩戴时会为贴身收臂和并腿预留空间。

`harness-tension.mjs` 按每帧姿势求解预紧带的静态平衡。胸前、腰侧和髋部的带子先在环间拉直，身体只能把带子向外撑开。胸带两边分别检测支撑，腰侧和髋部的带头可绕环转动。环绕身体的带子保留原有绕向，限制横向滑动。根据整段长度近似等体积调整宽度和厚度，反折端尺寸保持不变。模型假定工作范围内始终有预紧力，未模拟松弛后的垂坠、惯性或硅胶回弹滞后，极端姿势仍需单独验证。更换身体拓扑后应复查版型和适配条件。

### 尺寸与局部调整

动捕模型以米为单位，耳间头顶到脚底约 181.4 cm，含耳尖约 186.9 cm。头顶到下颌约 26.6 cm，按不计耳朵的身高约为 6.8 头身。为配合全身图，`avatar.py` 的 `HOOD_FIT` 在领口基准上按宽、高、前后分别放大至实物头套的 119%、115%、116%。56 cm 头围对应静态实物头模。请勿用动捕模型作为翻模尺寸依据。

`blender_live.py` 在 `rig_fit.bind` 后运行一次 `torso.finish`。在原始控制网格上利用骨骼权重和足爪、腿部选区限定改动。Blender 中的 `FIT 07` 选中躯干和两臂，`FIT 08` 单独选中袖子与手套，均与蒙皮权重独立。调整肩宽时由脚本同步移动两侧肩关节、辅助骨、手掌垫及 VRM 的逆绑定矩阵。胸腹起伏来自控制网格，第一套 UV 同步处理凹处的明暗。导出前检查细分后的腿足和领口上缘是否移位。细调时可在对应选区内使用下文的形态键工作流。

相对上一版，锁骨、肩关节及整条手臂上移 18 mm，肩宽不变。`torso.py` 中的 `shoulder_line` 在 T 姿下按到身体中线的距离设置截面，分别控制袖子的外侧、内侧、前侧和后侧。改动腋后褶附近的截面时也要检查 VRM 0.x 的前伸内旋姿势，该版本没有肩部辅助骨。`elbow.js` 中的 `relaxedArm` 控制网页的放松站姿，跟踪到手臂后由动捕接管。

`trunk.finish` 在 `torso.finish` 之后运行。它重塑胸腹和背部，把腋下接触形变分别写入 `Suit` 的 `leftAxilla`、`rightAxilla` 形态键。Blender 读取上臂相对于上胸的姿态，网页根据同一组下垂角和前伸角计算权重。手臂贴近时，前腋襞从上臂内侧前方掠过。抬臂后，形态键回到零。两侧可独立动作。调整形态键时一起核对 `trunk.py` 的驱动表达式与 `elbow.js` 的 `axillaWeight`。

自然垂臂时，躯干沿背阔肌向腰侧收窄。`axillary.latissimus` 在绑定姿态塑造从肋侧向腋后襞延伸的底形。`fold_path` 在垂臂姿态中让腋褶两侧沿同一条弧线转弯，再反算回 `Axilla`。前腋襞上方仍能与上臂重叠，下方保留渐开的间隙。`axillary.flank_support` 限定 `trunk.contact` 横向包覆的区域，`fold_inset` 控制腋褶上端，`fold_shear` 控制前伸内旋时的相对滑动。VRM 0.x 仅使用基础 `Axilla` 修正。

VRM 1.0 在两个姿势下离线求解局部四面体的准静态接触。第二次求解以初次贴合的形状为参考构形，把进一步内收产生的骨骼位移作为载荷，先释放腋褶边缘再计算接触。接触约束的目标间距为 0.18 mm，深度内收时为 0.225 至 0.305 mm。实际距离还会受到三角面离散和形态键插值的影响。以蒙皮后的胸壁近似深层支撑，法向约束强、切向约束弱。上臂内侧随垂臂贴近，躯干侧不预设向外的推力。网页按姿势混合结果，不逐帧求解肌肉和筋膜。`Axilla` 和 `ArmContact` 共用 `axillaCompression` 曲线。下垂角为包含绑定修正的弧度值，自然站姿为 1.303，内收到 1.36 时保留约 38% 的基础形变。`AxillaPress` 在 1.30 到 1.36 之间补入深度挤压，前伸和转臂时减弱。Blender 控制笼与 VRM 网格采样不同，接触量单独校正。

VRM 1.0 发布前，`shoulder_fit.py` 把多姿势接触结果的一部分拟合到默认网格和原有的四个骨骼权重。在手臂前伸、下垂、内旋的样本上同时约束相交和腋后襞曲率。左右按位置和关节名镜像。普通播放器按 VRM 1.0 约束和默认形态键显示，保留上臂与躯干之间逐渐张开的空隙。本站默认根据动作驱动同一份文件里的剩余形变。下垂角在 1.235 到 1.30 之间逐渐加载 `ArmContact`。抬臂时卸载，避免上臂牵出背阔肌尖角。无需第二份网页专用模型。

以下局部重烘焙命令使用完整导出步骤保留的 `build/live/S18-unfitted.vrm`。该文件是拟合前的接触解，未保留时先按下文从基础网格导出。Blender 控制笼使用此阶段的原始修正。发布 VRM 的 `Suit.extras.shoulderFit` 标记表示默认网格已改变，其修正只包含剩余位移，不能用于重烘焙或直接写回 Blender。用 `tests/live-rig.mjs` 核对两种播放方式的截面、收臂时的回折和转身时的独立开口，用 `tests/live-contact.py`、`tests/live-arm-blender.py` 检查贴合与穿模。

可选的连续碰撞测试用普通 Python 安装 `ipctk==1.6.2` 后运行 `python3 tests/live-contact.py --ccd`。测试覆盖左右腋下在三条收臂轨迹上的线性顶点运动，分别使用默认权重和自动姿势驱动。IPC 只参与离线验证。VRM 1.0 的自定义表情保存了形变数据，普通播放器需要实现关节角度到 `s18_*` 表情权重的映射才能复现本项目的接触效果。

```sh
OPENBLAS_NUM_THREADS=1 python3 model/live/softbody.py --axilla-only build/live/S18-unfitted.vrm
blender -b live/S18-Live.blend --python-exit-code 1 -P model/live/arm_blender.py -- build/live/S18-unfitted.vrm build/S18-pressed.blend --axilla-only
OPENBLAS_NUM_THREADS=1 python3 model/live/shoulder_fit.py build/live/S18-unfitted.vrm build/live/S18-shoulders.vrm
OPENBLAS_NUM_THREADS=1 python3 model/live/wrist_fit.py build/live/S18-shoulders.vrm live/S18-Live-1.0.vrm
blender -b --factory-startup --python-exit-code 1 --python model/live/bake_s18_contact.py
node model/live/bake-s18-finish.mjs live/S18-Live-1.0.vrm
node model/live/husky2.mjs
node model/live/shiba.mjs
```

在 `trunk.py` 的 `front_panel` 中，`sections` 的首列为离地高度，后续各列按 `radii` 对应的横向位置填写前后深度，均以毫米计。左右镜像后做双三次样条插值。胸肌下缘和腹部横纹在曲面上单独过渡。乳头处沿用 HM08 的同心边环，在同一层乳胶上做小幅起伏。调整位置时同时改动边环位移和隆起中心，避免在稀疏面上出现尖角。网页使用棚灯和材质反射，外部 VRM 软件使用各自的灯光。

`pectoral_relief` 在胸前控制网格成形后沿前后方向微调胸肌。下缘弧线由 `t` 定位，`lower` 控制弧线上方的饱满度和下方的回收量。`groove` 和 `inner` 分别控制胸中缝与两侧内缘，`upper` 和 `bridge` 让中缝向锁骨和上腹逐渐过渡。这些数值用于细分前的网格。修改后在导出的 VRM 上核对正面、左右 45° 和抬臂姿势，避免中缝变成一条直折线。

`abdominal_relief` 在同一控制网格上塑造腹直肌起伏，腱划向腹中线略微下斜，在肚脐和侧腰处减弱。调整后检查正面、侧倾和弯腰姿势，避免横纹在腰侧连成硬折线。

`posture.py` 在连体衣精修后调整站姿。纵向曲线用毫米表示各高度的前后位移，衣服、后拉链和头套在领口共用这条曲线。离地 1550 mm 以上整体前移 32 mm，保持口型、眼睛和牙齿的局部坐标不变。`export.py` 对脊柱、颈和头关节做相同的位移，再计算父子偏移和逆绑定矩阵。小腿肚上移并向踝部收窄，足底与膝关节不动。修改曲线后从 `export.py` 开始重建两份 VRM 和 Blender 工程，再重新烘焙姿势修正。

两份 VRM 使用 glTF 稀疏形态键保存局部顶点和法线。VRM 不携带 Blender 的驱动表达式，第三方软件需按动作驱动同名形态键。未配置时使用基础蒙皮。这是姿势修正，无法模拟所有软组织受力或碰撞。

### 动捕版关节修正

当前发布的 VRM 1.0 和 Blender 工程使用 C 版肩臂与大腿造型。股四头肌保存在基础网格中，三角肌轮廓位于 `ArmContours`。抬臂时，`SleeveSide`、`SleeveCurl`、`SleeveHigh`、`SleeveHighCurl` 与 `ArmRaise` 共同修正肩颈过渡。左右两侧分别使用 `left`、`right` 前缀。C 版是在原烘焙结果上精修的，重新执行基础建模或完整烘焙会覆盖这些调整。请先保留发布工程，重建后核对下垂、平举和过肩姿势。

VRM 1.0 的 `Suit` 在原有两个腋下形态键上增加了 82 个稀疏形态键。`ArmContours` 默认开启，勾勒肱二头肌、肱三头肌和肱肌。`flex.mjs` 按骨骼角度驱动其余修正，包括手臂贴身、屈肘、抬臂、屈腕、十指弯曲、颈部前后倾、腰部前后和侧弯、屈髋、髋外展、并腿、屈膝与踝关节屈伸。上臂肌腹和肘尖用解剖轮廓控制，屈肘时前侧肌腹向肩侧移动。VRM 0.x 只同步手套蒙皮和指骨转轴。

左右上臂各加一根 `UpperArmTwist` 骨分担轴向旋转。每侧的九个 `Sleeve` 形态键覆盖挥手、前伸、内外旋和过头等姿势。`arm-poses.json` 依次保存下垂、前伸、轴向转动和屈肘的角度，单位为弧度。`radius` 是对应四个方向的插值半径。`arm_psd.py` 在蒙皮后沿上臂取多个截面，按面积和局部体积约束求解轮廓，反算到绑定空间，再用多组姿势拟合法线。网页用归一化高斯径向基函数混合修正，手臂放回身侧时逐渐停用，保留原有的腋下接触修正。

`arm_blender.py` 将位移转到可编辑的四边面控制笼，保留 UV 和细分，用 Blender 驱动器读取骨骼旋转。网页与 Blender 使用同一组姿势参数，控制笼细分后的轮廓可有小幅差异。外部 VRM 1.0 播放器需支持 `VRMC_node_constraint` 的 X 轴 roll，并参照 `flex.mjs` 驱动形态键。

#### 关节与接触

[查看连续动作演示](../../review/S18-Joints.mp4)　·　[上肢对照](../../review/S18-JointsUpper.png)　·　[下肢对照](../../review/S18-JointsLower.png)　·　[侧面轮廓和落脚](../../review/S18-JointsProfile.png)　·　[网页与 Blender 对照](../../review/S18-JointsBlender.png)

演示使用合成的骨骼输入，在网页场景中连续渲染，分别展示双臂抬举、转腕握拳、宽站下蹲和单腿屈膝。

手掌的轴向转动由每侧三根 `ForearmTwist` 骨分担。它们与手掌同属前臂，绕手掌的绑定轴旋转，依次跟随 1/3、2/3 和完整的转角。二次 B 样条分配相邻辅助骨的蒙皮权重。转腕的回归测试跟踪前臂四个截面上的同一圈网格。调整腕骨位置后要重做绑定和逆绑定矩阵。

`wrist_fit.py` 在肩部拟合之后重塑掌根、桡骨茎突和尺骨头。每侧有近端和远端两组支撑骨，分别跟随手掌旋转的 1/3 和 2/3。每组在旋转节点前后各补一半剩余的 X 轴扭转，单纯旋腕时完整跟随。蒙皮权重从前臂向两组支撑骨和手掌依次过渡，每个顶点最多四个权重。支持 `VRMC_node_constraint` 的 VRM 1.0 播放器可直接使用这一层。

离线计算 `WristFlex` 和 `WristExtend` 时，骨点和肌腱附近的表面与骨架跟得更紧，掌根有更大的位移余量。按蒙皮矩阵估计掌面法向的缩短量并局部补偿，在弯曲后的网格上重算法线，再反算回绑定空间。网页用 `wristBend` 从手掌相对前臂的旋转中去掉轴向扭转，按 0° 到 82° 的屈伸角平滑驱动两侧形态键。摄像头关节限幅由 `hand-motion.mjs` 单独控制。

`s18_leftPalmPress` 和 `s18_rightPalmPress` 各自绑定连体服与独立掌垫的同侧形变。形状在伸腕时按掌根到支撑平面的距离离线计算，压平接触区并向两侧扩展。网页用手掌朝向、背伸角和掌根距地高度估计承重，悬空或翻掌时卸载。这是接地近似，未测量真实受力。第三方软件需要映射自定义表情才能使用这些额外修正。

`tests/live-contact.py` 跟踪前臂在屈伸和旋转中的截面朝向与宽厚，检查基础绑定与追加修正下的三角面相交。`tests/live-gestures.mjs` 用两份 VRM 检查接地间隙、掌垫联动和抬手卸载。

`AxillaFold` 根据前伸、内收和上臂轴向转动联合驱动。膝窝和腋下的局部平滑在受力姿势下完成，再用蒙皮矩阵反算回绑定空间。裆部权重沿网格到中线的距离逐渐过渡，避免把左右大腿内侧误当作同一片表面。

Blender 工程有 82 个连体服形态键。VRM 1.0 导出时增加左右掌根承重修正，共 84 个。可编辑工程里保留原有控制笼和细分，单独校正腋下、肘窝和大腿内侧的接触量。手指转轴及前臂辅助骨同步自 VRM 1.0。修改后请检查握拳、自然垂臂、并腿及最大转腕。

网页的手部避让使用跟随头部运动的球体近似头套、耳朵和吻部。抬臂时按手指和前臂的距离减少屈肘量，双臂上举时再检查双手的相对位置。接近头套时，虚拟手臂角度可能偏离摄像头测量值。该逻辑在动捕驱动中运行，第三方 VRM 播放器需要自行实现。

#### 肘部与软组织接触

`elbow-poses.json` 以度数记录可见屈肘角，`offset` 为两段手臂绑定方向在屈肘平面内的偏差，单位为弧度。`elbow_psd.py` 在伸展、45°、90°、110° 和 125° 分别塑造肌腹、鹰嘴、肘窝与前臂。伸展轮廓并入 `ArmContours`，其余四档按重叠的平滑曲线累积，同时用变形后网格拟合法线。左右臂分别计算。

`elbow_contact.py` 在 100° 至 125° 每 5° 求解一次局部四面体弹性层，按投影后的点面与边边间距限制两侧穿插。屈肘时深层锚点带动组织靠近，表面受压后仍能沿接触面滑动。求解器的目标间隙为 0.39–0.49 mm，插值及肩部旋转会改变实际间隙。每侧六个 `ElbowPress` 形态键保存位移和法线，网页和 Blender 每侧最多混合两个接触样本。该模拟只覆盖肘窝区域，参数未经人体实测标定。运行时不解算任意物体碰撞。

`arm_blender.py` 测量细分和骨架修改器执行后的间距，单独校正控制网格的接触形态键。手工修改后，建议以 105°、107.25°、110°、120°、125° 检查两臂的细分表面，并观察前伸和外旋时的肘尖轮廓。[查看同机位连续屈伸](../../review/S18-Elbow.mp4)。

#### 其他关节与构建

两份 VRM 导出后，`softbody.py` 的 `fit_gloves` 在绑定姿势中把指节转轴移进手套，同时更新逆绑定矩阵，沿网格连接关系平滑指根权重。`glove.py` 在手掌和手指上调整掌弓、指节与横截面，缩短四指肉垫的近端并将它们绑定到末节。`gloveFit` 和 `handSculpt` 标记可防止重复施加。修改基础造型或转轴时请从未处理的控制笼重新导出。

VRM 1.0 用十个 `Curl` 形态键补偿线性蒙皮在指节弯曲时的压扁。指背按骨骼权重恢复厚度，掌侧保留压缩空间。网页和 Blender 对四指使用相同的非线性屈曲曲线。拇指按掌骨旋转驱动，修正虎口褶皱。独立播放器需要自行驱动这些键。VRM 0.x 保留静态造型与指垫绑定。已有扭转骨的旧版发布工程可用 `arm_blender.py` 在输出文件名后加 `--hands-only`，单独更新手部。请保留输入工程备份。

每条腿使用两层屈膝修正。`KneeFlex` 在原有弹性层上加入髌骨和膝窝两侧的支撑。`KneePress` 控制大腿后侧和小腿肚之间的间距，约 82° 到 98° 时权重最大，约 119° 时卸载完毕，此时基础形变已使两侧靠近。调整 `softbody.py` 的 `knee_relief` 或 `knee_press` 后，检查侧面、后斜面和正背面。修改驱动曲线时同步更新 `flex.mjs` 及 `tests/live-contact.py` 的 `knee_weights`。

在 Blender 基础模型重建和 VRM 导出完成后，从仓库根目录依次执行以下命令。`softbody.py` 应在肩部拟合前烘焙形态键。重建时先重新导出基础 VRM。`arm_blender.py` 每次读取 `build/live` 中还未加入扭转骨的工程，覆盖 `live/` 中的发布工程。手工修改请先另存。先校验动作再按下节重建网页。

```sh
OPENBLAS_NUM_THREADS=1 python model/live/softbody.py
cp live/S18-Live-1.0.vrm build/live/S18-unfitted.vrm
blender -b build/live/S18-Live.blend --python-exit-code 1 -P model/live/arm_blender.py -- build/live/S18-unfitted.vrm live/S18-Live.blend
OPENBLAS_NUM_THREADS=1 python3 model/live/shoulder_fit.py build/live/S18-unfitted.vrm build/live/S18-shoulders.vrm
OPENBLAS_NUM_THREADS=1 python3 model/live/wrist_fit.py build/live/S18-shoulders.vrm live/S18-Live-1.0.vrm
blender -b --factory-startup --python-exit-code 1 --python model/live/bake_s18_contact.py
node model/live/bake-s18-finish.mjs live/S18-Live-1.0.vrm
node model/live/husky2.mjs
node model/live/shiba.mjs
blender -b live/S18-Live.blend --python-exit-code 1 -P tests/live-arm-blender.py
blender -b --factory-startup --python-exit-code 1 -P tests/live-contact.py
node --test tests/live-*.mjs
```

`axillary.py` 分别为放松站姿和深度内收建立局部四面体层，用超弹性应变能、内层附着、表面张力和无摩擦接触求解，然后将位移反算到绑定空间。第二次求解时，大臂侧的相对刚度设为躯干侧的 1.12 倍，两侧位移由接触约束共同决定。其余关节在 `softbody.py` 里使用简化的局部弹性层，每个表面三角形连接一个随骨骼移动的深层锚点。并腿时约束左右大腿内侧的间距。这些参数按角色外形调校，未用真人组织或乳胶材料实测标定。网页插值已烘焙的位移，极端组合姿势仍可能相交。

「设置 → 追踪」中的「双腿」默认开启。髋、膝、踝都在镜头内且置信度足够时才启用，丢失后平滑回到站姿。深屈膝限制在约 105°，并腿幅度随抬膝减小。宽站下蹲时两腿的屈曲平面随开度和屈髋程度向外转。脚底按鞋底网格的最低支撑点校正高度。换鞋后用 `python model/live/sole.py` 更新相对踝关节的毫米坐标。两侧脚踝接近等高、前后位置相近且同时屈膝时，网页把脚踝共同的前后位移反向施加到骨盆。迈步或抬脚时逐渐解除补偿。此方法只减少双脚下蹲的滑动，无法在任意步态下锁定脚掌。测试脚本检查两侧腋下、肘、腕、髋、膝、踝及颈腰等局部的非相邻三角面。采样通过仅覆盖测试中的角度和组合。

## 网页

首页点「动捕」后，在同一文档内打开全屏对话框。进入前只加载启动按钮和对话框逻辑。角色演示和摄像头跟踪分开加载。静态头套和头模只在点击「加载模型」后请求。首页直接进入动捕或访问 `/live/` 都不会下载这两份 GLB。

在线模式下，`remote-assets.mjs` 对内置 VRM 和七个 `Live-*.bin` 使用同源 Cache Storage 分区 `husky-motion-v1`。缓存键带文件内容版本，读取和写入前均校验文件大小和 SHA-256。发布期间若 CDN 返回 404 或文件大小、摘要不匹配，会保留原版本号并更换请求地址重试一次。校验通过并写入新版本后才清理同路径旧版本。GLR 和 InstantHMR 通过各自的 Worker 在独立分区校验、复用和更新固定版本的外部资源。存储不可用时可以直接联网加载。无需 Service Worker。开发服务器上的无版本资源跳过持久缓存。

| 操作 | 新加载的资源 |
| --- | --- |
| 打开首页 | 只获取基础界面，头套和动捕模型均未加载 |
| 点「加载模型」 | 加载头模和头套，无动捕资源 |
| 点「动捕」或打开独立页 | `docs/studio.js` 先显示设置和角色菜单，随后并行加载 `docs/mocap.js` 和 `live/S18-Live-1.0.vrm`。预览和下载复用同一次请求 |
| 切换到哈士奇2、柴犬、白虎或灰犬 | 首次选择时只下载对应角色的 VRM，后续从 Cache Storage 校验读取。切回哈士奇复用本次会话的初始文件 |
| 点「开启摄像头」并授权 | `docs/Live-Tracking.bin`，约 2.56 MB，含 WebGPU 推理代码、人脸框定位和共享人体检测器 |
| 同时加载所选姿态模型 | 默认 `docs/Live-Full.bin` 约 6.00 MB，选 Pose Lite 时改用 `docs/Live-Lite.bin` 约 2.60 MB |
| 摄像头就绪且选中 MediaPipe | `docs/Live-Face.bin` 约 3.12 MB，含 478 点人脸和表情模型 |
| 摄像头就绪且选中 GLR-Small | `docs/Live-GLR.bin` 约 118 KB，首次加载约 33.36 MB 权重和 11.41 MB 运行库 |
| 摄像头就绪且选中 InstantHMR | `docs/Live-HMR.bin` 约 14 KB，首次通过 CDN 获取约 95.85 MB 权重和约 28.87 MB 运行库 |
| 摄像头就绪且开启「双手与手指」 | `docs/Live-Hands.bin`，约 5.9 MB，含手部模型及独立 Worker |

`src/motion/MotionDialog.tsx` 和 `src/motion/session.ts` 负责切换模式和取消加载。`src/motion/studio.ts` 把 `stage.html` 和 `stage.css` 挂载到 Shadow DOM，隔离两套工具栏和样式。独立版与首页共用 `stage-session.mjs`、`stage-ui.mjs`、`view.mjs` 和 `motion.js`。设置分为追踪、动作和画面三个标签页。桌面使用右侧栏，手机横竖屏共用 `settings-drawer.mjs` 的底部抽屉，展开时保持预览尺寸和取景。切换布局时根据预览区的实际尺寸重新取景，保留当前景别和手动缩放。关闭摄像头时终止 Worker、停止视频流并释放临时地址。退出动捕还会取消动画、解除事件监听、释放渲染资源和动捕页面的 GPU 设备。

首页进入动捕时，`src/viewer/index.ts` 会中止头套页的渲染会话，包括尚未完成的模型请求。已读取的模型文件以 Blob 形式保留到页面关闭。返回时重新创建渲染器，并按当前屏幕尺寸恢复视角、缩放、自动旋转和配件。

在仓库根目录执行 `npm ci` 安装依赖。修改共用界面、渲染、跟踪逻辑或 VRM 后按以下顺序重建独立版和首页。

```sh
python model/live/pack.py
python model/live/pack.py --check
npm run build
npm start
```

访问 <http://localhost:3000/>，独立页位于 <http://localhost:3000/live/>。远程访问摄像头需要 HTTPS。启动本地预览后，在另一终端运行 `npm run test:ui` 检查菜单、全屏和抽屉交互，或运行 `npm run test:browser` 做完整回归。可用 `node --test --test-name-pattern="camera denial" tests/motion.mjs` 单独检查权限异常和摄像头释放。默认使用 `/usr/bin/chromium`，可通过 `CHROMIUM` 指定浏览器路径，通过 `SITE_URL` 指定本地预览地址。测试使用模拟视频流。

`npm run build` 生成轻量在线入口 `live/index.html`。`pack.py` 生成按需加载的 `docs/Live-Tracking.bin`、`docs/Live-Full.bin`、`docs/Live-Lite.bin`、`docs/Live-Face.bin`、`docs/Live-Hands.bin`、`docs/Live-HMR.bin`、`docs/Live-GLR.bin`。两档 Pose 和 MediaPipe 人脸与手部模型按选择解压。GLR-Small 和 InstantHMR 首次加载权重时需要联网。页面另附 InstantHMR 的 SAM 协议。首页只在摄像头授权后读取识别包。重建时复用现有识别包中经 SHA-256 校验的 MediaPipe 权重。缺少权重时，脚本从上游下载固定版本并核对摘要。`--check` 只读取本地资源。

### 预览线程

进入动捕页时，`camera-session.mjs` 绑定摄像头按钮，独立于角色下载和渲染器。用户点击并授权视频后，可在角色加载期间点「查看摄像头」调整机位。视频默认隐藏。视频开始播放后，所选面部识别和基础姿态包并行加载。角色首帧与基础跟踪 Worker 均就绪时才开始提交实时帧，沿用同一条视频流。关闭摄像头、退出动捕、预览失败或回退到 WebGL 时会释放摄像头和识别资源，已取消请求的延迟授权也会立即释放。重试预览不会自动申请权限。

从动捕入口进入时，短期运行的资源 Worker 读取 VRM，校验长度和 SHA-256，并处理 Cache Storage 缓存。Worker 返回一个可复用的 Blob 并退出。预览、下载和恢复默认角色共用这个 Blob，页面无需复制模型字节。即使预览失败，已经开始的下载也能完成。

渲染模块与角色并行加载。首次加载时圆环居中显示。切换角色时，`load-ring.mjs` 把同一份下载进度同步到目标头像和「角色」按钮，菜单开合决定显示哪一个。解析和绘制期间圆环旋转，首帧绘制完成后才更新选中状态。角色菜单里的头像由预览帧裁切。

可在浏览器性能面板中分别查看 `Husky avatar` 和 `Husky preview`。检查页面响应时，分别观察主线程长任务、输入事件延迟和第一帧实际显示时间，GPU 合成延迟也会影响点击反馈。

支持 Worker WebGPU 和 OffscreenCanvas 的浏览器会在独立的渲染 Worker 中解析 VRM、更新骨骼表情和绘图。页面线程负责设置、摄像头、镜头操作和动作参数，每次只提交一帧。渲染 Worker 启动失败时，播放器会换一张画布在主线程重试。关闭动捕页时，预览和识别 Worker 分别终止。

首次加载时，渲染 Worker 利用摄影棚环境贴图的提交完成时间估计 GPU 繁忙程度。等待达到 50 毫秒时，先在隐藏的 48 × 48 画布上逐个预热网格，上一批绘制和下一批编译可以重叠，绘制之间等待浏览器的动画帧回调。代价是首次显示可能更晚。常规显示使用实际画布尺寸，已显示后的角色切换跳过分批试绘。演示时点击按钮会让出一次绘制机会，摄像头跟踪不受这一调度影响。

可在开发者工具检查 `.studio` 的 `data-render-thread`（`worker` 或 `main`）和 `data-renderer`。在独立页调试时，`window.setview()` 和 `window.renderOnce()` 返回可等待的绘制结果。要直接检查 `window.vrm` 对象，请打开 `/live/?renderer=main`，因为场景对象归渲染线程所有。

`suit-morph.mjs` 将 S18 服装的相对位置和法线形变按顶点压紧，权重发生变化时在蒙皮之前用 WebGPU 计算一次。VRM 文件保持原样，其他角色与 WebGL 预览沿用 Three.js 的形变路径。

### GLR-Small 面部追踪

「面部追踪」默认使用「GLR-Small + GNM」，也可选择「GLR-Small · 含舌部」或 MediaPipe。使用任一 GLR 模式时，摄像头授权且视频就绪后，GLR 的独立 Worker 与基础包并行加载。三种模式共用轻量人脸框定位器。直接启动 GLR 时不会下载 MediaPipe 的 478 点人脸网格和表情模型。由 MediaPipe 切到 GLR 后也会停止这两项推理。身体和手部追踪独立运行。看到「729 点」后，睁眼、轻闭嘴巴、正视镜头并校准。

- 原版使用 GNM 形状与表情基底恢复三维关键点，再按角度和距离驱动角色。「GLR-Small + GNM」复用同一组三维点及相机，在 `gnm-xr.mjs` 中额外对左右眼、嘴部和舌部分区求解 OpenXR 表情权重。校准帧作为睁眼、闭嘴的参考，隐藏的舌头使用个体化中立模型。眼部区分闭合、收紧和上下看。嘴部用 OpenXR 61、62 估算上唇抬升，减少露齿带来的下颌误开。嘴角跨度扣除下颌下落造成的变窄和横向拉伸后，再估算噘嘴和微笑。舌部只在通过原有可见性检查后修正伸出和偏转，保留唇面接触点和卷曲解算。正面深度仍有歧义。
- 两种 GLR 模式只使用校准时看清的虹膜计算视线。若一眼受遮挡，仍可独立眨眼，视线由另一眼驱动，双眼清晰后重新校准即可恢复双眼参与。两眼虹膜都不清晰时保留此前的校准值。
- 两种 GLR 解算均使用 WebGPU 做神经网络推理，在同一 Worker 内用 JavaScript 解小规模约束方程。GNM 新增的相对形变数据由 `gnm-basis.py` 写入 `gnm-xr-data.mjs`。就绪后互切保留编译好的网络，丢弃旧帧和校准状态。摄像头画面和校准参考均不写入缓存。
- 可运行 `python3 tests/gnm-benchmark.py build/glr` 对比同一组带噪的已知 OpenXR 投影。输入目录与 `gnm-basis.py` 相同。每组脸型经中立校准后分别测单帧，误差按归一化通道计算。加上 `--mixed` 使用另一组脸型，叠加眼睑收紧、上唇抬升、下唇下压和嘴角横向拉伸。两组测试都在表情解算输出端计算平均绝对误差，不含图像识别、跨帧确认、VRM 增益和渲染。
- 离线参考使用 [Google GNM Head Prediction](https://github.com/google/GNM/blob/69a73d4/gnm/prediction/examples/fit_gnm_to_video.py) 和官方 OpenXR 映射器。四段示例先由 GLR-Small 跟踪整段，再按零起算的第 2、7、…、97 帧各抽取 20 帧，使用带相机参数的 GMR 初始化、PnP 和两阶段拟合。CPU 对照每阶段 100 步，时间拟合按每段 20 帧分块。对齐左右眼闭合、下颌、嘴角上提、噘嘴和伸舌五组信号，左右眼分别计算误差后取平均。视频结果只表示与参考的一致程度。第 1、2 段用于调整，第 3、4 段用于复核。四段都曾用于舌部先验。
- [Google GLR-Small v4](https://huggingface.co/google/glr-v4/tree/e7139c988ea7c1c6f0fc481fc0a5d7198f0f217a/v4_0/tflite/glr_head_small) 从 448×448 RGB 人脸裁图预测 729 个二维坐标及方差。GLR 在 WebGPU 推理。随后同一 Worker 用 JavaScript 做弱透视加权最小二乘拟合。`glr-pose.mjs` 联合估计姿态、尺度、平移和 64 个面部系数，再单独拟合 66 个舌部点。`glr-face.mjs` 测量眼睑、虹膜、嘴角和舌部动作。`glr-solve.mjs` 将测量值和校准帧转换为表情。连续两帧确认单眼闭合或伸舌，双眼同时眨眼保留快速响应。
- `glr-track.mjs` 在两帧间对齐眼角，按每个观测的预测方差、局部运动和帧间距平滑关键点。有效帧间距小于 250 ms 时用上一帧相机姿态初始化，同时给表情和舌部参数加时间约束。首帧和快速转头时使用四轮迭代，连续帧通常只需两轮。手动校准后固定 20 个脸型系数，后续只拟合 6 个相机增量和 44 个表情系数，舌部继续单独拟合。跟丢时释放上一帧状态，关闭摄像头或重启 GLR 后清除固定脸型。所有状态只在内存中保存。
- 眼睑闭合根据四对眼睑点中支持度第三高的一对连续加权。舌头首次伸出时需要较强证据，连续跟踪时允许更大的不确定度。明显遮挡、嘴唇闭合或舌头收回时立即退出，角色再按原有顺序收舌、闭嘴。
- 默认按 FP32 推理。GLR 就绪且设备支持 `shader-f16` 时可试用「FP16 半精度」，沿用原权重及缓存，重建 GLR Worker。半精度失败时自动尝试一次 FP32。切换后请重新校准。速度和输出误差取决于设备及驱动，建议同一场景观察「画面」和「面捕」两个读数。
- 评估过 [Google OpenXR Expression Mapper](https://huggingface.co/google/gnm-expression-mapper-v4)。它接收完整的 383 维 GNM 表情参数。用当前精简基底估计的参数填入对应通道并将缺失项补零，在已知投影测试中无法充分还原闭眼和伸舌。网页保留几何解算，不额外下载该模型。
- [Google GNM v4](https://huggingface.co/google/gnm-v4/tree/main/v4_0) 的均值、形状和表情基底仅保留 GLR 对应的 729 行，按模式量化为有符号 8 位增量。`gnm-basis.py` 列出所需的两个 NPZ、关键点元数据及校验值。如需更新，安装 NumPy、SciPy 后运行 `python3 model/live/gnm-basis.py build/glr`，再按上文打包。数据随 GLR 包加载，选择 MediaPipe 时无需获取。
- 眼部用每眼四对上下眼睑点相对眼球中心的张角估计闭合程度。全脸拟合对快速闭眼有平滑作用，如果至少三对清晰的眼睑观测在补偿头部姿态后吻合，则按闭合处理。每眼八个虹膜点的中心回投到眼球表面，再转回头部坐标，估计视线。眉毛高度以眼窝为参照，嘴角高度扣除下颌张开造成的下移。
- 未手动校准时，从近正面、清晰且稳定的八帧样本分别估计两眼的睁眼幅度。手动校准会覆盖这两个参考值，并设定视线、眉毛和嘴角等中立值。光照不佳、眯眼启动或大幅转头时建议重新正视镜头校准。GLR 的闭合比例直接驱动左右眨眼，沿用 S18 上眼睑完成约八成行程的形态键。
- 打开「3D 解算 → 查看眼部」可对照上眼睑（青色）、下眼睑（橙色）和估计的虹膜位置。百分比是方向按自拍镜像标注、经过误触过滤的闭合目标。角色会在时间上平滑过渡。置信度不足的眼睛标为「未确认」。
- 唇面通过上下内唇中心，与嘴角连线平行。前端舌点到此面的最大有符号距离用作伸出量。±2 mm 以内映射到 S18 的抵唇姿势。舌尖相对下唇的位置控制高度，舌背三段的转角变化控制上卷和下卷，左右移动取对称点的加权中心。侧偏和卷曲受到舌头露出长度及牙齿间隙限制。
- 正面深度不确定时，`glr-tongue.mjs` 以眼角连线为基准，比较舌前部与后部的投影宽度、预测标准差及舌尖三处宽度。强伸舌信号会为三维拟合提供额外的深度约束。明显收回的信号可抑制露齿笑时不可靠的伸舌。侧脸深度可靠时保留几何结果。`glr-pose.mjs` 复用舌部方程的 Cholesky 分解，沿改变舌尖深度所需代价最小的方向调整整组舌点。修正不改变脸型、双唇、下颌或下一帧的参数先验。
- 只有关键点已提示伸舌时，才会复用 GLR 输入图中上唇下方的三个窄条，共 102 次像素采样，用中间与两侧的亮度和色差辅助估计抬舌。颜色本身不能触发伸舌。阴影、口红、彩色光源或遮挡都可能干扰方向，连续两帧确认和遮挡检测仍然生效。
- 伸舌回归的五个系数及偏置来自 [Google GNM 的四段 Veo 合成样片](https://github.com/google/GNM/tree/main/gnm/prediction/fitter/sample_data)，每段等间隔抽取 20 帧。用 [GMR v4](https://huggingface.co/google/gmr-v4) 的表情参数经 [OpenXR 映射器](https://huggingface.co/google/gnm-expression-mapper-v4) 得到的 `tongue_out` 作为软标签，标准化后拟合带 L2 正则的逻辑回归，打包时只需六个常数。这些样片上的对照用于回归检查，无法证明对其他人脸的精度。手机端无需下载或运行 GMR、映射器或完整 GNM 拟合器。
- 「3D 解算」显示同一帧的拟合网格和口腔侧视图，可同时打开摄像头预览。启用补偿时「辅助估计」显示两帧确认后的伸舌目标百分比。其他情况下的距离为单目估计，无法直接测出真人舌尖的绝对深度。证据不足时会抑制伸舌并提示。微转 15° 至 30° 可增加深度线索。卷曲来自稀疏点的曲线估计，无法辨别被遮挡的舌根或所有翻卷细节。仅打开此视图时才向页面传递三维坐标。
- `glr-worker.mjs` 通过 [LiteRT.js 2.6.0](https://www.npmjs.com/package/@litertjs/core/v/2.6.0) 的 WASM 运行库调度 WebGPU，检查输出张量所在设备。`glr-graph.mjs` 使用 [FlatBuffers](https://github.com/google/flatbuffers) 在内存中把四处矩阵乘法的左输入转置改成显式转置，避免该版本 GPU 编译器误用转置前的形状。原始权重保持不变。上述项目及模型采用 [Apache 2.0](vendor/APACHE-2.0.txt)。
- `remote-assets.mjs` 对固定地址的下载和缓存做长度与 SHA-256 校验。GLR 的缓存名为 `husky-glr-v1`。缓存损坏会重新下载，浏览器禁用缓存时仍可联网使用。图片和关键点只在本地处理。
- 每次最多提交一帧。超过 500 ms 的结果丢弃，失去追踪后表情平滑回到中立。下载或推理失败时显示错误，保持用户选定的模式，可手动切换到 MediaPipe。离开页面、关闭摄像头或切换模型会终止 GLR Worker 并清除面部校准样本。

### 可选的 InstantHMR 身体追踪

默认使用 Pose Full。Full 和 Lite 共用人体检测器、上一帧的跟踪框和相机纹理。切换时按需读取新的关键点网络，在两帧之间替换并释放旧 GPU 缓冲区。下载失败会保留当前档位。

选择「InstantHMR」后，`hmr-capture.mjs` 等待摄像头授权和基础跟踪就绪，再启动单独的模块 Worker。已有的 Pose 档位继续提供检测和可见性判断。直接以 InstantHMR 开启摄像头时，用 Lite 做这一步。首次有效拟合到达前由 Pose 继续驱动。切换时重置躯干滤波和镜头基准，保留表情跟踪和手部开关。若单次拟合等待超过 150 ms，会逐步减少新帧提交，让身体推理有时间完成。结果返回后立刻恢复。切回 Pose、停用摄像头或离开页面会终止 Worker。连续三次姿势校验未通过时暂用当前 Pose 档位，后续继续尝试匹配。下载、校验或推理报错会切回当前 Pose 档位，重新选择可重试。

- 权重来自 [InstantHMR 固定版本](https://huggingface.co/momolesang/InstantHMR/tree/fcde80ffe1181c946ef99251484c80083e8faede)。使用 `instanthmr-medium-commercial-fit1.onnx` 和 `mhr-body.onnx`，受 [SAM License](../../docs/InstantHMR-SAM.txt) 约束。[官方项目](https://github.com/Naturalpad-studio/InstantHMR)另有非商用版本，请留意区别。仓库未收录任何 InstantHMR 权重。
- [ONNX Runtime Web 1.31.1](https://www.npmjs.com/package/onnxruntime-web/v/1.31.1) 来自 jsDelivr。此模式用 WASM 初始化与调度，执行提供程序限定为 WebGPU，固定单人批量并禁用 CPU 算子回退。优先使用 shader-f16，设备不支持或半精度图无法创建时，`hmr-expand.mjs` 在 Worker 内把同一文件的半精度常量、类型声明和转换指令展开为 FP32。此转换器只接受已固定的 Fit 1 图。旧设备内存和 GPU 时间开销可能较大。
- `hmr-worker.mjs` 固定全部五个外部文件的地址、长度与 SHA-256，逐个读取校验，尽可能缓存原文件。仅请求公开静态资源，浏览器会连接上述服务。视频帧和姿态数据均在设备本地处理。升级权重需同时复核校验值、接口、裁剪参数、关节顺序和许可。
- `track.js` 只在新 Worker 空闲时转交同一帧图像和当前 Pose 关键点。复用原模型定位单人及判断可见性，避免另行下载检测器。`hmr-pose.mjs` 从入镜点构造人体框，按 Fit 1 规则生成 288 × 288 RGB 图、角度条件、像素裁剪框和相机参数。用模型的二维点、解码的三维点和深度有效性校验解算姿势。取 MHR70 中驱动身体的肩、髋、四肢等点，映射至同一套 VRM 骨骼和镜头拟合。眨眼、口型和手指仍分别由专用模型控制。
- `mhr-torso.mjs` 还读取同次推理返回的 204 维 `mhr_params`。按上述版本 `mhr-body.onnx` 的稀疏旋转矩阵、关节静置方向和 ZYX 顺序恢复骨盆、四段脊柱和双侧锁骨。去掉静置旋转后转成镜像的 VRM 坐标，合并腰部两段，提取相对于均匀弯曲的偏差。锁骨取抬升和前伸两个分量，抬臂时逐渐交给原有肩臂联动。升级解码器时需对照新图复核关节编号、旋转基和 `tests/live-torso.mjs` 中的参考值。
- 用 `node --test --test-isolation=none tests/live-*.mjs` 检查关节映射、转精度、缓存包组成、追踪和取消流程。启动本地网站后用 `node --test --test-name-pattern="trackers" tests/motion.mjs` 检查识别包并行加载和网络失败时的回退。高精度逐设备验收时，先用 Pose Full 启动，再切换并确认状态显示 WebGPU 和实际精度，复测半身、全身、镜头匹配、重新校准及切回 Pose。手机实时帧率须在目标设备上单独测量。

### WebGPU 动捕

摄像头动捕要求页面和专用 Worker 都可以请求 WebGPU 设备。VRM 渲染优先使用独立 Worker。人脸和姿态共用一个 Worker、一个设备和一份相机纹理，手部开关控制另一个 Worker。渲染和每个 Worker 都限制在途帧数。只有 WebGL 2 的浏览器可预览角色，无法启动摄像头动捕。原版识别包没有 WebAssembly 或 CPU 推理后端。

- `live-budget.mjs` 独立统计 GPU 队列完成的画面与实际采用的面捕结果，每秒更新。画面帧率不等于屏幕刷新率。连续两次低于 27 fps 时降低渲染分辨率和识别频率，连续四次高于 36 fps 时逐级恢复。各档面捕请求上限依次为 30、24、20、15 Hz，姿态请求目标为 14 或 12 Hz。两路各自按时间调度，不追补过期帧。实际频率还受相机、渲染循环和推理速度限制。
- `gpu-graph.mjs` 解析固定版本的模型图，安排缓冲区和计算步骤，跳过未使用的分割输出。两套 Pose 的人体检测器编译后权重和指令一致，发布时只保留 Full 的检测器。替换上游模型时要检查算子、形状、关键点顺序和输出含义。
- `gpu-net.mjs` 和 `gpu-kernels.mjs` 用 WGSL 执行图像裁切、卷积、表情网络和身体热图细化等计算。使用 32 位浮点运算，无需设备支持 `shader-f16`。
- `gpu-vision.mjs` 和 `gpu-face.mjs` 用 JavaScript 调度推理、合并检测框、跟踪区域、投影关键点和解算头部旋转。校准、时间平滑与骨骼驱动也保留在 JavaScript 中。

运行 `node --test tests/live-webgpu.mjs` 可核对发布包组成、两档 Pose 和其他网络的输出尺寸、调度范围和姿态结果回读量。浏览器集成测试使用 Chromium 软件适配器，无法据此估算手机上的帧率或功耗。

### 实时棚光

首页动捕和独立动捕页共用同一套灯光。白棚使用四盏固定的矩形灯。左前方的高位柔光箱照亮脸部和躯干，右前方的大面积补光箱提亮蓝眼一侧，左右后方的竖直条形灯勾勒肩臂轮廓。Three.js 通过 LTC 计算面光源直射，输出采用 Neutral 色调映射。VRM 和角色 Blender 文件不包含这套网页灯光，导入其他软件后需在当地场景中布光。

`bake_studio.py` 在 Blender Cycles 中搭建白墙、白地、顶棚和黑色遮光板，使用最多五次漫反射反弹烘焙空棚。四块发光板对相机射线不可见，避免与实时直射重复计光。75 个探针各存储 9 个二阶球谐系数。网页将系数打包到一张 3 × 5 × 15 的 RGBA16F 体纹理中，在相邻探针之间做三线性插值。镜面反射使用同一空棚的全景图，按粗糙度预过滤。角色移动时会改变接收到的光，棚壁上的反射光不会因角色的遮挡重新烘焙。

普通构建直接使用 `studio-bake.json`。需要改动灯位、功率、遮光板或房间尺寸时，修改烘焙脚本，从仓库根目录执行以下命令。脚本会在空场景中运行，产物包含实时面光源的参数。

```sh
blender --background --factory-startup -t 4 --python-exit-code 1 --python model/live/bake_studio.py
node --test tests/live-surface.mjs
npm run build
python3 model/live/pack.py
```

### 立体哈士奇的哑光乳胶和印刷眼片

原版哈士奇的头套、身体和尾巴共用 [`finish.charcoalRGB`](s18-surface.mjs) 定义的冷炭灰（sRGB `#46474C`）。烘焙时在线性空间抵消各材质的 `baseColorFactor`，再叠加喷涂颗粒，保留银灰过渡、暖白、耳内粉色和鼻头。此色值指受光前的底色，渲染时会随朝向和反光变化。

原版哈士奇的 VRM 1.0 在烘焙时单独应用 [suitPigment](s18-coat.mjs)。胸腹的暖白向下收成圆角 V 形，前臂内侧的白色延伸至肘部，深灰背部向腰侧及后腿内侧过渡为银灰。分色参考[前胸](https://images.dog.ceo/breeds/husky/n02110185_2736.jpg)、[腰侧](https://images.dog.ceo/breeds/husky/n02110185_10967.jpg)和[后腿](https://images.dog.ceo/breeds/husky/n02110185_10898.jpg)实拍。调整时使用 T 姿势下的毫米坐标，保留领口原有的分界线。VRM 0.x 和 Blender 工程保留基础分色，哈士奇2和柴犬也从基础分色生成。

预览和下载使用同一份 VRM 1.0。更新网格、顶点顺序、眼片或口腔形态后，先重新运行 Blender 采样。此步骤会调用 Node 读取动捕姿势，需先安装项目依赖。单独修改喷色、虹膜印花、粗糙度或法线时，从第二行开始。烘焙脚本会调用 Python 3、NumPy、SciPy 和 Pillow 生成眼片与脚底。省略 Node 命令中的输出路径会另存到 `build/live/S18-Live-1.0.vrm`，方便在发布前用「打开本机 VRM」比对。

```sh
blender -b --factory-startup --python-exit-code 1 --python model/live/bake_s18_contact.py
node model/live/bake-s18-finish.mjs live/S18-Live-1.0.vrm
npm run package:avatars
npm run build
```

- `bake_s18_contact.py` 用余弦加权的半球射线估计近场遮蔽，按顶点顺序保存到 `s18-contact.json`。头套每点采样 160 条射线，范围 77 毫米，包含闭嘴、半张嘴、张嘴、眨眼和四种转头姿势。衣服每点采样 192 条射线，范围 125 毫米。`s18-contact-poses.mjs` 复用播放器的骨骼和形态键，和原始姿势一起覆盖垂臂、抬臂、前伸下蹲和合臂。壳体和衣服分别以 17% 和 43% 的权重将跨姿势均值混入最小遮蔽，减轻固定暗斑。眼部与口腔取多个表情中的最小遮蔽。
- `bake-s18-finish.mjs` 生成单一 VRM 1.0。颜色贴图为 sRGB，遮蔽读线性 R、粗糙度读线性 G，金属度为 0。第二套 UV 供乳胶微法线或眼部、口腔遮蔽使用。衣服主 UV 的横轴选择颜料，纵轴读取可见度。视线形态键增加法线差值，原位置、蒙皮和表情绑定保持一致。可用标准 glTF PBR 查看，用「打开本机 VRM」也能在本站复核。
- `s18-surface.mjs` 保存颜料增益和粗糙度。白色的基准粗糙度为 0.595，深灰为 0.43。`s18-coat.mjs` 在静止网格的毫米坐标中生成喷涂密度和边缘变化，从多尺度高度场导出切线空间法线。颜色交界处共用同一层乳胶底纹。头套使用 2048² 法线图，为鼻头保留独立纹理区域。衣服使用 512² 平铺法线，原始喷涂颗粒的采样间距不变。
- 中尺度起伏按局部薄板的小斜率近似估计。对波长 λ、波数 k = 2π/λ 的每个模态，拉伸后的高度与松弛时高度之比为 `1 / (1 + 12 (1 + ν) ε / (t k)²)`。取头套参考厚度 t = 3 mm、泊松比 ν = 0.49、等双轴应变 ε = 0.75%，波长约 18–95 mm。这组假设与初始频谱产生约 0.15 mm 的均方根高度。衣服沿用同一视觉尺度。数值未经实物标定，局部 UV 伸缩会影响显示尺度。该近似只用于离线计算贴图斜率，不改变网格、打印尺寸或穿戴间隙。
- 原版哈士奇的 VRM 1.0 用 `iris.py` 的 `atlas(shade=.40)` 保留虹膜中段 40% 的预绘阴影。以下缘亮部为基准，调整在深色外圈前逐渐减弱。瞳孔、放射纹与印刷高光独立绘制。兼容版和 Blender 基础贴图沿用 `atlas()`。
- `paw_sole.py` 只重建原版哈士奇 VRM 1.0 的脚底。每脚四个趾垫和一个三叶形掌垫与暖白底连成一张网格。保留外沿八圈和原来的脚背接缝，在新的接触面上插值脚掌与脚趾的蒙皮权重。调整 `PADS` 的毫米参数后，从第二行重新烘焙即可。颜色、粗糙度和接触遮蔽随 VRM 导出，手掌仍使用原来的深色材质。
- `s18-source.mjs` 在重复烘焙或生成柴犬、哈士奇2时，从同批次的 0.x 兼容文件恢复初始配色、UV 和脚底网格，并保留 1.0 骨架和姿势修正。更换原始分色或网格时要成对更新两个导出文件。播放器只加载选中的角色，不需要下载兼容文件。
- `panel-visibility.mjs` 是播放器的通用光照近似。根据可见立体角估计法线方向的锥形开口，以等面积圆盘近似各矩形灯的视角，按两者重合程度衰减直射光。房间反弹来自白棚探针，亮面附近的间接光使用多次反射的环境遮蔽近似。网页还会把上臂、躯干两侧和大腿近似成随骨骼运动的胶囊体，在顶点上估计邻近表面遮挡。与烘焙遮蔽取较强值，避免同一处重复变暗。其他引擎可用自己的面光源、接触阴影和全局光照替代。VRM 不包含棚灯、实时阴影、胶囊遮挡、动态眼睑遮光或曝光设置。

Three.js r180 的矩形灯没有原生阴影。主灯中心的零强度聚光灯提供深度，PCF 过滤后的可见度通过 TSL 阴影节点只作用于主灯。此处用单一视点近似柔光箱的遮挡，无法精确模拟半影随遮挡距离的变化。进入动捕时，视口宽度小于 720 像素采用 512² 阴影贴图，其余采用 768²。调整布光时同步移动阴影相机。乳胶法线按变形后的曲面和第二套 UV 重建切线方向，避开 r180 蒙皮切线退化的问题。升级 Three.js 后运行 `npm run test:browser` 检查 WebGPU 着色器与摄像头启停，再检查低头、抬臂时的投影。仅调整虹膜着色时可单跑 `node --test --test-name-pattern="iris" tests/motion.mjs`。

## 动作和表情

[动作目录](../../docs/motions/catalog.json)中的每个条目对应一个同名的二进制 VRMA 1.0 文件。原有动作以 60 Hz 采样旧版归一化骨架，保留髋部平移、关节和手指旋转，演示和舞蹈另含表情或视线轨道。动作可用支持 VRM Animation 的工具单独编辑，下载 VRM 时不打包动作。

要增加动作，把 `<id>.vrma` 放入 `docs/motions/`，在目录中增加同名键并运行 `npm run build`。例如 `"bow": {"label":"鞠躬","play":"once"}`。目录顺序决定各组内的排列。构建会计算大小和 SHA-256，`npm run build:player` 也会复制这些文件。

- `play` 支持基础姿势 `base`、单次 `once`、循环 `loop` 和保持末帧 `hold`。保持动作通过 `reverseSeconds` 指定起身时间。`framing: "wide"` 让窄屏取景适当拉远，`framing: "full"` 随动作淡入切至全身，`span` 按身高倍数指定最小横向取景范围。手动选景可覆盖。
- `mask` 限定躯干、左右手臂或双腿，`head: "add"` 将点头等头颈动作叠加到当前姿态。`restEnds` 表示片段两端已有站立过渡。`quietArms` 在特写和其他动作期间淡出演示的手臂。`face: "replace"` 让舞蹈表情接管演示表情。摄像头开启时，口型、眨眼、视线和舌头始终由实时输入控制。
- `floor: "feet"` 校正脚底高度并固定双踝中点。`floor: "palms"` 用于四点支撑，`quadruped.mjs` 按当前角色测量掌垫、膝盖和鞋底，调整脚踝、手腕、躯干倾角及取景。切换角色后首次使用会重新测量。缺少可测表面时按骨长估算。接地、镜头和实时叠加由播放器执行，其他软件可按自己的规则播放同一段 VRMA。
- `floor: "contacts"` 用于手脚轮流承重的地板动作。保留片段中的腕肘姿势，实时转头叠加在舞者自身的朝向上。足底、膝、肘和手部按支撑点估算高度，接触点低于地面时才抬高骨盆，允许腾空。霹雳舞使用 CMU 85_12 的 120 Hz 采集数据，去掉首尾准备时间，修正左腿丢帧，按着地和支撑时刻重定时到 104 BPM，重定向后以 60 Hz 采样并精简关键帧。

`gestures.mjs` 按需获取动作，校验后存入 Cache Storage。渲染线程用 `@pixiv/three-vrm-animation` 解析一次，在切换角色时重新绑定骨架。逐帧只传动作编号、时间和混合参数。「打开 VRMA」直接读取本机单片段文件并播放一次，支持内嵌二进制、浮点关键帧及 LINEAR 或 STEP 插值，文件上限为 16 MiB。临时文件不上传，也不写入缓存。

三段外部动作数据采用 CC0。挥手和欢呼取自 Kay Lousberg 的 [KayKit Character Animations 1.1](https://kaylousberg.itch.io/kaykit-character-animations)，点头取自 Tomás Laulhé（Quaternius）的 [RobotExpressive](https://github.com/mrdoob/three.js/tree/r180/examples/models/gltf/RobotExpressive)，由 Don McCurdy 转换。原始文件见 [Rig_Medium_Simulation.glb](https://raw.githubusercontent.com/GeorgeQLe/assets-kaykit-3d-characters/af08a62d3669370ec4636ae6314b38cdcd5dd759/assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_Simulation.glb) 和 [RobotExpressive.glb](https://raw.githubusercontent.com/mrdoob/three.js/r180/examples/models/gltf/RobotExpressive/RobotExpressive.glb)。

哈士奇、哈士奇2和柴犬分别发布为 `live/S18-Live-1.0.vrm`、`live/S18-Husky2-1.0.vrm`、`live/S18-Shiba-1.0.vrm`。网页按需读取、校验和缓存。制作阶段可从仓库根目录运行 `node model/live/shiba.mjs`，根据哈士奇 VRM 重建柴犬的网格、表情位移、法线、切线和四张贴图。导出保留同一套骨架、权重、弹簧骨和表情通道。这个变体依赖当前 S18 的静止姿势和贴图布局，更新 S18 后需要重新核对。圣诞帽由 `santa-hat.mjs` 在首次佩戴时生成，依附原始头骨，属于播放器配件。

「跟踪双手与手指」默认关闭。`hand-capture.mjs` 在摄像头就绪且用户启用时，单独加载和停止 `hand-worker.js`。WebGPU 运行手掌检测和手部关键点两个网络，最多识别两只手，每只手 21 个关键点。手部识别每次只处理一帧，发帧间隔至少 55 毫秒，避免堆积。关闭开关会取消手部下载、终止对应 Worker，同时保留面部和躯干跟踪。

`hand-motion.mjs` 用姿态模型的腕点、左右手标签和上一次的位置分配双手。在手掌坐标系里结合世界坐标和画面坐标，估计指节弯曲和张开角度。屈指时拇指绕开食指，再根据中指位置向掌心靠拢。两组带深度的关键点都显示拇指与食指靠近时，按指尖间距相对掌宽的比例混入针对 S18 拟合的捏合角度，其余三指仍独立跟踪。启用手臂跟踪并有对应姿态时才驱动手腕。单手丢失约 290 毫秒后逐渐回到食指较直、小指较弯的休息姿态。单目摄像头看不到的指尖需要估计，手指交叠、手背朝向镜头或快速翻腕时可能有误差。

`node tests/live-hands.mjs` 检查双手分配、手指屈伸、丢帧与取消下载。启动本地服务后，`node --test --test-name-pattern="camera hands" tests/motion.mjs` 用模拟摄像头检查加载和退出。设置环境变量 `HAND_FIXTURE` 为一张单手 JPEG 的本地路径还能验证实际识别结果。

`landmarks.mjs` 按图像宽高比换算特征点，在眼角连线和它的垂线上测量视线。镜头位置改变后，应重新正视镜头，睁眼、轻闭嘴、放松双肩，再点「设置 → 追踪 → 校准」。丢失面部时表情逐渐回到中性，头部随仍可见的肩膀转动。

`landmarks.mjs` 用双肩连线和髋部到肩部的方向求出胸廓坐标系，在这个坐标系中测量上臂方向和手肘弯曲平面。双髋可见时，肩髋中心连线用于估计侧倾，肩线相对中轴的高低差驱动锁骨，髋线单独控制骨盆转向。肩部短时低置信度时最多沿用 300 毫秒的胸廓朝向，只更新可见一侧手臂。髋部持续出画时，Pose 只能由肩线估计转身和侧倾，难以区分单侧耸肩。转身角按最短路径滤波。大腿在骨盆朝向下求解，深蹲的重心补偿沿角色朝向施加。`face-motion.mjs` 从骨盆到胸廓分段驱动脊柱，保留 InstantHMR 的局部曲率，最后一节补足到目标朝向，避免头部和手臂重复旋转。`elbow.js` 的 `trackedArm` 补偿 S18 的初始肘腕偏移，`createArmDriver` 根据胸、腰、髋和同侧大腿的位置为前臂和手部留出空间。避让可能使手臂略微外移，改变骨长或衣身厚度后须复测侧倾、转身挥手和手臂内收。此逻辑只在网页中运行。

`gpu-vision.mjs` 在人体检测和关键点跟踪之间保留稳定的裁剪区域，减少静止时反复偏移。身体关键点同时参考入镜概率、可见性和画面边界。髋部采用不同的进入与退出阈值，髋部短暂丢失时保留上次的躯干轴。`body-motion.mjs` 按采集时间更新滤波器，只在有新数据时更新一次。当前帧尚在推理时，最多暂留上次有效姿势 8 秒。已经收到识别失败的消息时，按较短的超时逐渐回正。面部横移不再驱动躯干侧倾。

「匹配摄像头视角」默认关闭。启用后，在可见的肩、髋、肘、膝、鼻和耳部选取最多 11 对图像点和三维点。以角色肩宽定标，在已知相机坐标轴的条件下拟合针孔投影的三维平移，按重投影误差降低离群点的权重。机位朝向由站直时的校准姿态确定，髋部不可见时假定校准时视线水平，用双眼在画面中的高度估计俯仰。跟踪过程中只调整位置和距离，避免把转身抵消。默认视角为输入图像长边的 68°，不代表设备实测焦距。单镜头不能独立辨别相机在移动还是人物在移动，也无法直接恢复真实米制距离。横竖屏切换后应重新校准。用 `node tests/live-body.mjs` 检查镜像投影、遮挡、抑制抖动和转身响应。

`face-motion.mjs` 分开处理视线、眼睑、眉毛、下颌和口型。五个元音按导出模型的实际开口幅度混合，`pucker` 允许闭口收唇。头部先扣除躯干旋转，再由颈部和头骨共同完成剩余转角。小幅点头时颈部承担约 44% 的俯仰角，大幅俯仰时颈部的转角平滑趋近 0.29 弧度。时间滤波、丢帧处理和校准由网页执行，外部 VRM 播放器使用自己的驱动逻辑。

在仓库根目录执行 `node tests/live-face.mjs` 测试眨眼时序、口型混合、相机宽高比和姿态合成。用 `node tests/live-rig.mjs` 检查两份 VRM 的眼睑行程、头骨权重、表情绑定和四肢辅助骨。

## 角色重建

需要 Python 3.12、Blender 4.3 和仓库中的 `docs/Husky-S18.glb`。Blender 运行脚本时也需要能导入 NumPy 和 SciPy。若 Blender 自带独立 Python，请为其安装对应版本的依赖。下列命令在独立构建目录内生成模型。先检查姿势、眨眼、嘴部形变和颈部接缝，确认后将两份 VRM 复制到 `live/`，基础 Blender 工程留在 `build/live/`，回仓库根目录执行上方「动捕版关节修正」中的烘焙和校验，再重新打包页面。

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

`rig_fit.py` 通过 HM08 原始顶点编号转移 MPFB 的 Rigify 人体权重，沿衣服边线平滑过渡，保留独立手套、脚爪和领口的绑定。左右各有肩、肘、前髋、后髋和膝盖五根辅助骨。Blender 使用局部旋转复制约束，VRM 1.0 使用 `VRMC_node_constraint`。完成关节修正后，VRM 1.0 包含 52 根人形骨、7 根尾骨、10 根关节辅助骨、2 根上臂扭转骨、6 根前臂扭转骨和 6 根腕部支撑链骨骼，共 83 根。Blender 仍用腕部拟合前的控制笼，保留 6 根口部控制骨，共 83 根。VRM 0.x 使用 59 根骨骼。导出时先将辅助骨权重分配到父骨与活动骨，再单独加宽腋下和肘窝的权重过渡，减轻屈肘时的挤压。

构建时在 Blender 中采样 45°、80°、105°、124° 四个屈肘姿势。用 Corrective Smooth 平滑袖子，在肘尖附近提高 Preserve Volume 的影响。SciPy 的非负最小二乘求解器将四组目标位置共同拟合到上臂、肘部辅助骨和前臂。采样结束后移除临时修改器，工程与 VRM 直接使用拟合后的蒙皮权重。VRM 1.0 播放器需要支持[节点旋转约束](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_node_constraint-1.0/README.md)才能还原辅助骨的效果。

`collar.py` 使头套切口和连体服衣领共用一组截面。`grain.py` 生成独立的纹理坐标和微纹理法线贴图，衣服的第二套 UV 来自 Blender 的分岛展开。头套的适配比例、颈部修形与开口只在动捕导出中生效。

### 眼线、视线与眨眼

`eyelids.py` 从 [S18 原版 PVC 眼片](../../docs/Husky-EyeMesh-S18.glb)读取正面顶点色，在冲孔之间插值，得到连续的眼线和暖白眼周。可动的睑缘沿着黑眼线与眼球相接的内沿。上、下眼睑共用两个固定眼角，中央的眼裂高约 16.3 mm，单位为放大前的头套局部毫米。若改了原版印花轮廓，需重新采样 `margin` 的上下边界，并在 `closure` 中核对闭合弧线。

上眼皮在中央承担约 82% 的闭合行程。眼皮伸展时，眼线随睑缘内卷。头套只在眼眶附近轻微变形。Blender 中同时调整 `Hood`、`Eyelids` 和 `Eyes` 的 `blinkLeft` 或 `blinkRight` 形态键。VRM 预设已将三处绑定在一起。

`iris.py` 绘制完整的蓝色和橙棕色虹膜，印花瞳距为 72.74 mm。`avatar.eye_surface` 为活动眼睑预留了 2.2 mm 的后移量。四个视线形态键只驱动 `Eyes`。使用 `tests/live-jaw.py` 检查两份 VRM 在五档眨眼和七组视线组合下的眼皮、眼球间隙。用 [眼片和动捕对照图](../../review/S18-EyePrint.png) 和 [WebGPU 动作对照](../../review/S18-Eyes.png) 复核眼角。

## 下颌和口腔

在 Blender 的大纲视图选择骨架 `S18 · Live`，打开对象属性中的自定义属性，将 `jawOpen` 从 0 拖到 1。下颌骨 `Jaw` 最多旋转 20.25°，下牙和牙龈随骨骼刚性转动。左右嘴角分别由 `LipCorner.L` 和 `LipCorner.R` 调整。舌头从根部到舌尖分别由 `TongueRoot`、`TongueMid`、`TongueTip` 控制。手动偏移这些骨骼后需重新检查间隙。源脚本构建 VRM 时不会读取手动调整的姿势。

`tongue.py` 根据哈士奇的[正面](https://images.dog.ceo/breeds/husky/n02110185_4030.jpg)和[侧面](https://images.dog.ceo/breeds/husky/n02110185_2672.jpg)照片调整露在唇外的部分，保留舌背中沟，舌尖宽而圆。[三视图对比](../../review/S18-Tongue.jpg)左列是伸舌初稿，右列是调整后。在 Blender 里先将 `jawOpen` 设为 1，再拖动 `tongueOut`（0 到 1），以及 `tongueSide`、`tongueHeight`、`tongueCurl`（−1 到 1）。这是一组预制形态键，未运行实时软体求解。

两份 VRM 都包含 `tongueLift`、`tongueOut`、`tongueLeft`、`tongueRight`、`tongueUp`、`tongueDown`、`tongueCurlUp`、`tongueCurlDown` 八个自定义表情。网页在张口后先抬舌越过门齿，再逐渐从抬舌过渡到伸舌，最后叠加左右偏转、上下移动和舌尖卷曲。收回时按相反顺序运动。第三方播放器需要支持并映射这些表情，同时联动下颌。可以参考 `face-motion.mjs`，避免闭嘴时直接应用伸舌权重。

`jaw.py` 在角色适配后的尺寸下计算转轴，位于嘴角后方 14 mm。改动 `BACK_MM` 或 `ANGLE` 后，从 `export.py` 起重新构建。嘴角位置仍由 `oral.py` 的唇线决定。离线计算时，下颌、唇边和脸颊使用不同的附着强度和边长约束。下唇与内衬共用一条活动边缘，舌体的 `wide` 和 `round` 可叠加在张嘴动作上。该算法近似动画中的拉伸，未按实测乳胶力学参数标定。

VRM 0.x 和 1.0 都使用同一组开口形态键和法线。闭口是基础形状，`jaw25`、`jaw50`、`jaw75`、`open` 对应四个开度。两份模型均保留五个元音和闭口收唇预设。网页在每次 `vrm.update()` 之后按实际开度取相邻两档插值。外部播放器按自己的方式混合元音，单独拉动 `aa` 时可能只做首尾插值。

在仓库根目录运行以下检查。第一项验证两份 VRM 的转轴、法线、表情绑定和唇缘贴合。第二项在 Blender 里比较五档开度与归零后的顶点位置，检查牙齿、舌头和口腔内衬是否穿出外表面，以及上下牙弓和舌头之间的穿插。

```sh
node tests/live-rig.mjs
blender -b live/S18-Live.blend --python-exit-code 1 -P tests/live-jaw.py
```

## 直接修改身体

打开 `live/S18-Live.blend`，选择 `Suit`。用 `FIT` 开头的顶点组选择颈部、肩、手套、足爪、胸或腿。可以直接用比例编辑、抓取和平滑笔刷微调。保留细分和骨架修改器，切换姿态模式检查弯肘。大幅移动手掌或背部时也要检查独立的掌垫和拉链。工程使用第一套 UV 控制象牙白和炭灰色过渡，第二套 UV 控制表面细纹。

手工编辑后请另存工程。脚本重建使用源网格，无法自动读取另存的手工改动。VRM 文件仍由导出流程单独生成。

`motion.js` 和 `elbow.js` 在抬臂和前伸时让锁骨分担转动，保持上臂指向，再用上臂轴向转动确定屈肘平面，前臂沿固定轴弯曲，手腕补偿上臂的轴向转动。网页对可见屈肘角做平滑限幅，上限约 125°。网页直接使用文件内的蒙皮权重。网页的锁骨联动和活动范围限制由 JavaScript 驱动，外部播放器使用自己的动作解算。实际效果取决于播放器的约束支持、动捕输出和动作幅度。大角度动作仍可能穿插。

运行 `node --test tests/live-rig.mjs tests/live-face.mjs` 检查导出结果。手臂测试会检查两侧屈肘时肘尖到转轴的距离、上臂指向和手腕转动的连续性。

## 第三方组件

- [MakeHuman HM08](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 的四个原始数据文件已存入 `hm08.zip`，保留文件内的 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 标记。分别来自 `3dobjs/base.obj`、`rigs/default_weights.mhw` 和 `targets/macrodetails/` 下的 `asian-male-young.target`、`universal-male-young-maxmuscle-averageweight.target`。

- `mpfb-hm08.npz` 保存 [MPFB2 的 Rigify 模板权重](https://github.com/makehumancommunity/mpfb2/blob/232321450cb8f1090efb30dd70465c6749dc94d6/src/mpfb/data/rigs/rigify/weights.human_toes.json)中躯干、手臂、腿部和相关辅助骨的顶点编号与权重，按原组名存为两列 float32 数组。原文件标注为 CC0。
- [three.js](https://github.com/mrdoob/three) 使用 [MIT 许可](../../THREE-LICENSE.txt)。
- [@pixiv/three-vrm 3.6.1](https://github.com/pixiv/three-vrm) 的模块保存在 `vendor/`，使用 [MIT 许可](vendor/THREE-VRM-LICENSE.txt)。
- `gpu-face.mjs` 采用 [MediaPipe](https://github.com/google-ai-edge/mediapipe) 的人脸参考点、权重和表情输入顺序，使用 [Apache 2.0 许可](vendor/APACHE-2.0.txt)。[Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker)、[Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) 和 [Pose Landmarker Lite](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) 使用 Google 发布的 float16 模型。下载地址和校验值记录在 `pack.py` 中。

## 可选的局部微调层

为兼容现有流程，形态键与环境变量沿用 S16 的名称。旧模型的形态键偏移不能直接套到顶点不同的头套上。此方法适合小幅修圆脸颊、耳尖和手臂外轮廓。用 Blender 的相对形态键 `S16 Fit` 记录偏移。它与眨眼、开口等形态键叠加，保留原先的骨骼和权重。无需发布另一套模型。

在仓库根目录用以下命令从直播角色生成工作副本，文件名应当尚未使用。复制工作副本到其他电脑也能编辑。

```sh
blender -b live/S18-Live.blend --python-exit-code 1 -P model/live/fit_layer.py -- prepare S18-Fit.blend
```

打开 `S18-Fit.blend`，在 `Hood` 或 `Suit` 的物体数据属性中选中 `S16 Fit`，数值设为 1。在编辑模式用比例编辑移动顶点，或用雕刻模式微调，关闭动态拓扑。把数值在 0 和 1 之间切换就能比较修改前后。保存文件前回到物体模式。增量文件记录形态键的完整偏移，不记录滑块数值、其他形态键、物体变换或权重修改。

```sh
blender -b S18-Fit.blend --python-exit-code 1 -P model/live/fit_layer.py -- save S18-Fit.npz
```

将 `S18-Fit.npz` 和模型的源版本号一并保管。按上面的角色重建流程生成原版 GLB 和两份 `.base` 后，在同一构建目录里执行最后一步。需要保留原版时请用另一个构建目录。

```sh
cd build/live
S16_FIT=../../S18-Fit.npz blender -b --factory-startup --python-exit-code 1 -P ../../model/live/blender_live.py
```

两份 VRM 会把微调合入静止形状，Blender 工程保留可继续编辑的 `S16 Fit`。不设置 `S16_FIT` 即按原造型重建。网格连接、顶点顺序或基础坐标不匹配时，脚本拒绝套用增量。制作实物的头套和中间 GLB 保持原样。

眼球、眼睑、口腔、牙齿、掌垫和拉链是独立网格。移动它们周围的轮廓时，需要单独核对贴合和穿插。修改眼孔、嘴缝、关节位置、肢体长度或拓扑时，应在源模型里同步调整相关部件及绑定。交付前至少检查闭眼、转头低头、大幅张嘴和屈肘。
