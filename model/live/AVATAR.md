# 独立播放器与增强 VRM

## 发布

普通网站保留原有角色和头套页。运行 `npm run build:player` 可单独构建动捕播放器。把 `build/player/` 的内容部署到 HTTPS 静态站点，或在开发机上运行 `python3 -m http.server 3000 --bind 127.0.0.1 --directory build/player`。不能直接双击 HTML 使用模块 Worker。播放器不需要头套文件、Blender 工程或任何角色文件。摄像头识别用的包仍然按需加载，部分追踪方案还需要联网获取模型权重。

| 入口 | 行为 |
|---|---|
| 普通网站的 `/live/` | 首次进入显示角色库，选择后加载模型。分享链接可用 `/live/?avatar=husky2` 指定角色 |
| 独立播放器首页，或普通网站的 `/live/?library=local` | 空载启动，点击打开本机 VRM 或拖入文件。不会先下载内置模型 |
| 播放器入口加 `?library=catalog` | 从页面同级的 `avatars.json` 读取独立角色目录。可添加同源的 `portrait` 字段指定 WebP 缩略图。目录不可用时仍可打开本地文件 |

播放器只在上次成功打开的角色仍有本机缓存时自动恢复。失效或未经校验的缓存不会触发后台下载。每次进入舞台都要手动开启摄像头。舞台内切换会保留追踪，返回角色库会停止摄像头并释放渲染器。

本机导入的文件默认只供当次使用。可在舞台的角色面板中选择「保存到本机角色库」，将模型存入该站点的 Cache Storage。缩略图、名称和最近使用的标识保存在本机浏览器中。长按卡片或点省略号可下载文件或移除副本。清理站点数据、存储空间不足等情况可能导致缓存丢失，请保留原件。

在角色生成流程结束后执行 `npm run package:avatars`。它按当前节点索引为仓库的六份 VRM 写入配置，并更新 [avatars.json](../../live/avatars.json) 中的五个线上条目。更新普通网站时接着执行 `npm run build` 生成新的资源校验值。独立目录模式只需发布角色和清单，可先上传文件再原子更新清单。URL 相对清单解析，远程 HTTPS 对象存储要允许跨域读取。清单中的 `bytes` 和小写 `sha256` 对应最终文件。下载缓存仍由 Cache Storage 管理。

第三方建模师可以使用普通 VRM，也可以在导出时添加下述配置。自定义作者脚本可调用 [withProfile](../../scripts/avatar-profiles.mjs) 重写 GLB 的 JSON 块。仓库内的 `authorProfile` 只负责本项目几份模型的标记，不要套用到拓扑不同的文件上。

## 可选配置 v1

在 glTF 根对象下保留 `extras["men.pupplay.avatar"]`。此字段是本播放器的自定义约定。标准 VRM Humanoid、表情、材质和动作约束仍随文件交付。其他软件可忽略附加数据，重新导出可能丢失配置。旧版未标记的文件按普通 VRM 播放。节点引用为当前文件的 glTF 节点索引，重排后必须重新绑定。

```json
{
  "extras": {
    "men.pupplay.avatar": {
      "version": 1,
      "effects": [
        {"id":"studio-pbr","version":1,"nodes":[3,6]},
        {"id":"contact-ao","version":1,"node":3,"reach":0.1,
         "segments":[[["leftUpperArm",0.06],["leftLowerArm",0.045]]]},
        {"id":"joint-curves","version":1,"curves":[
          {"joint":"leftLowerLeg","axis":"x","output":"kneeFold","points":[[0,0],[1.2,1],[2.2,0.4]]}
        ]}
      ]
    }
  }
}
```

上例假设节点 3 和 6 为单图元标准 PBR 网格，模型带有自定义表达式 `kneeFold`。关节输入为归一化人形骨骼局部旋转，单位为弧度，按 Three.js 当前 Euler 顺序读取。曲线横坐标严格递增，线性插值，超过首尾取端点值。输出为 0 到 1 的表达式权重。

加载时检查图的版本、数值范围、绑定对象和依赖。每种效果最多声明一次，重复项或未知版本跳过。固定的材质图在加载时用 TSL 构建，由 Three.js 编译并缓存。文件无法指定着色器源码、脚本地址或动态模块。白棚灯光和设备选择归舞台管理。

| 节点 | 数据与约束 |
|---|---|
| `studio-pbr` | 选中的标准表面使用法线细节和棚灯遮光。保留贴图，排除 MToon 和物理扩展材质 |
| `contact-ao` | 指定接收表面的节点。使用同一材质的选中表面共享遮光。最多 12 段，每端为 [关节, 半径]，可再接三个局部偏移，长度单位为米 |
| `printed-eye` | 引用 eyes、lids、hood。依赖分区 UV、成对眼睑条带和左右 blink 变形。依赖缺失时保留普通眼片 |
| `spray-coat`、`cornea` | 原有喷涂和仿角膜材质模板，需要对应 UV 布局。只适用于同种制作方式 |
| `illustration` | 为使用 MToon 的角色启用插画舞台。与写实棚拍管线互斥 |
| `fibre-cards` | 最多 24 个具有顶点色、法线、UV 和索引的毛束网格。patches 给出节点和最低保留比例，detail 为每米像素数范围 |
| `arm-clearance`、`spring-floor` | 手臂避让体积及尾巴弹簧的地面高度，单位为米 |
| `garment`、`strap-fit` | 校验服装网格、肩部采样、肘部曲线及束带适配。需要同一套形态键语义和拓扑约定 |
| `morph-sequence` | 在 VRM 表情更新后，将离散开口形态的加权位置重新分配给相邻两个采样。最多 16 个形态和 16 个网格 |
| `framing`、`headwear` | 角色取景宽度、面部构图和头饰偏移 |
| `joint-curves` | 每帧在渲染线程计算，最多 96 条，每条最多 32 个点。优先于相同输出的异步计算 |

### 可选数值扩展

只有显式声明 `numeric-kernel` 才启动额外 Worker。常规关节、下颌与眼睑效果同步完成。内置角色不依赖异步结果。以下示例为一个伸展修正表达式。

```json
{"id":"numeric-kernel","version":1,
 "inputs":[{"joint":"leftLowerLeg","axis":"x"}],
 "outputs":["stretch"],"ops":["in0","abs",0.75,"mul",1,"min"]}
```

运算采用后缀表达式。输入名为 in0 至 in31，可用有限数值、abs、neg、floor、sqrt、add、sub、mul、div、min、max。最后留在栈上的数值依次对应输出。最多 32 个输入、16 个输出和 256 项操作。Worker 从白名单生成只有一个函数的 Wasm，不接受外部二进制或任意 JavaScript。没有内存、循环、调用、导入和系统接口。每次只传一整组数字，最多一帧在途。结果到达后供后续帧使用，因此不适合要求同帧对齐的嘴型。启动超过 5 秒、一次回传超过 1 秒、验证失败或非有限结果会停用该扩展。切换或退出时终止 Worker。

文件上限 128 MiB，JSON 块上限 8 MiB。另有限制节点数、访问器元素数、嵌入的 PNG/JPEG 尺寸及效果数量。只读取自包含 VRM。上述限制减少异常资源带来的压力，不能保证任意第三方文件都适配手机显存。目录及下载文件的 SHA-256 校验用于识别缓存错配，不能验证作者身份。
