# MoCap Studio

实时动作捕捉 & 3D 模型驱动系统 —— 用摄像头捕捉人体姿态，实时驱动 3D 模型做出相同动作。

## 功能特性

- **实时姿态捕捉**：基于 MediaPipe Pose，通过摄像头检测 33 个人体关键点
- **多格式模型支持**：GLB / GLTF / FBX / OBJ / STL / DAE / PLY / 3DS
- **骨骼自动映射**：自动识别模型骨骼并映射到人体关键点
- **无骨骼模型兼容**：内置可视化骨架，即使模型无骨骼也能追踪
- **内置示例模型**：点击即可加载示例人形模型
- **拖拽加载**：直接拖拽模型文件到 3D 视口
- **实时预览**：左侧 3D 视口 + 右侧摄像头预览 + 骨骼可视化
- **可调节参数**：平滑度、动作幅度、镜像模式

## 快速开始

### 1. 启动本地服务器

```bash
cd mocap-studio
npx serve .
```

或用 Python：

```bash
cd mocap-studio
python -m http.server 8000
```

### 2. 打开浏览器

浏览器访问 `http://localhost:8000`（需要 HTTPS 或 localhost，因为摄像头 API 需要安全上下文）

### 3. 使用步骤

1. 点击「开启摄像头」授权摄像头
2. 点击「加载示例模型」或「加载模型文件」导入 3D 模型
3. 点击「开始追踪」
4. 移动身体，3D 模型会实时跟随！

## 支持的模型格式

| 格式 | 扩展名 | 骨骼支持 |
|------|--------|----------|
| glTF 2.0 | .glb, .gltf | ✅ 完整 |
| FBX | .fbx | ✅ 完整 |
| Collada | .dae | ✅ 完整 |
| Wavefront OBJ | .obj | ⚠️ 可视化骨架 |
| STL | .stl | ⚠️ 可视化骨架 |
| PLY | .ply | ⚠️ 可视化骨架 |
| 3DS | .3ds | ✅ 部分 |

## 技术栈

- **Three.js** — 3D 渲染引擎
- **MediaPipe Pose Landmarker** — 姿态检测（33 关键点）
- **原生 JavaScript ES Modules** — 无框架依赖

## 快捷键

| 按键 | 功能 |
|------|------|
| `R` | 重置视角 |
| `F` | 聚焦模型 |
| `T` | 切换追踪 |
| `S` | 切换骨骼线 |
| `L` | 切换关键点 |

## 项目结构

```
mocap-studio/
├── index.html          # 主页面
├── css/
│   └── style.css       # 样式
├── js/
│   ├── main.js         # 主入口 & Three.js 场景
│   ├── pose-detector.js # MediaPipe 姿态检测
│   ├── model-loader.js  # 多格式模型加载器
│   ├── skeleton-mapper.js # 骨骼映射 & 动作同步
│   └── ui-controller.js # UI 控制逻辑
├── models/             # 示例模型目录
└── README.md
```

## 浏览器兼容性

- Chrome / Edge 90+
- Firefox 90+
- Safari 15+
- 需要 WebGL 2.0 和 WebRTC（摄像头）