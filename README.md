# demo-recorder — Code-Driven Technical Presentation & Hackathon Video Engine

**`demo-recorder`** 是一个专为 Coding Agent（OpenCode / Claude Code / Codex / Cursor）与开发者打造的 **代码驱动型比赛产品展示视频生产引擎**。

它融合了 **Remotion (React + TypeScript)**、**React SVG 工程图解**、**Three.js + GSAP 3D 舞台**、**Playwright 真实网页交互录屏（拟真贝塞尔光标 + Spotlight 聚光灯）**、**Edge-TTS / GPT-SoVITS 语音合成**、**WhisperX 词级字幕对齐**、**Librosa 节拍检测**、**Blender / Manim 专项动画** 以及 **FFmpeg 程序化拟音（Foley SFX）与侧链闪避（Sidechain Ducking）配乐**。

> **核心理念**：拒绝黑盒 AI 生成视频的画面崩坏与“AI 短剧”，拒绝静态 PPT “大段小作文”，也拒绝无光标无重点的“裸录网页乱滚屏”。所有视频由 **动态技术幻灯片/立体架构图解 + 真实产品实机录屏标注 + 事实核查表 (`facts.json`)** 精确合成。

---

## 一、 一键安装与环境配置 (Quick Setup)

克隆仓库后运行 `setup.sh`，即可自动安装 Node 依赖（Remotion / Playwright / Three.js / GSAP / Motion / Lottie）、Playwright Chromium 浏览器、Python 虚拟环境（`edge-tts` / `librosa` / `whisperx`）以及全部 Agent Skills：

```bash
git clone https://github.com/Georgefifth/demo-recorder.git ~/tools/demo-recorder
cd ~/tools/demo-recorder
chmod +x setup.sh
bash setup.sh
```

### 环境自检 (Preflight Check)
```bash
node --version                    # 推荐 Node 20 / 22+
ffmpeg -version | head -1         # 需安装 ffmpeg 与 ffprobe
npx playwright --version          # Playwright Chromium
edge-tts --list-voices | head -3  # Edge-TTS 语音合成
npm run validate                  # 校验默认 Storyboard 与 Fact 规则
npm run smoke                     # 运行全链路回归测试（24 项检查）
```

---

## 二、 全栈 20 大模块能力一览 (技能 → 场景 → 动作 → 声音 → 导出)

| 编号 | 模块 | 用途与调用方式 |
| :--- | :--- | :--- |
| **01** | **`/motion-design-skill`** | 迪士尼 12 动画原则、缓动曲线与多元素编排（`LottieFiles/motion-design-skill`） |
| **02** | **Motion (`motion`)** | React 弹簧物理动画与屏幕切换（`motiondivision/motion`） |
| **03** | **Remotion Skills** | 官方 13 项 Remotion Agent 技能（`remotion-dev/skills`） |
| **04** | **`/hairline`** | 从概念或 SVG 生成可交互等轴测线稿（`@lucasmarkes/hairline`） |
| **05** | **`/anatomy`** | 将系统/机械转化为 4 色调立体结构图解（`anatomy-figures`） |
| **06** | **`/anatomy-reveal`** | 产品三维凸多面体拆解与动态模糊展示短片（`annnguyentt/anatomy-reveal-skill`） |
| **07** | **Blender (Headless)** | `npm run blender` (`scripts/blender-render.py`) 无头渲染 3D 机械旋转与爆炸图 |
| **08** | **Three.js (`@remotion/three`)** | `src/components/ThreeAnatomyStage.tsx`（在 `storyboard.json` 中设 `visual_type: "three_3d_stage"`） |
| **09** | **`@react-three/rapier`** | Three.js 3D 刚体物理引擎 |
| **10** | **`@react-three/postprocessing`** | Bloom 辉光、景深与电影级后处理滤镜 |
| **11** | **`three.quarks`** | 3D 粒子轨迹与遥测粒子云特效 |
| **12** | **Tweakpane** | 在 `npm run dev` (Remotion Studio) 中实时微调相机与爆炸参数 |
| **13** | **GSAP (`gsap`)** | 通过 `gsap.timeline({ paused: true }).seek(frame / fps)` 实现帧级确定性编排 |
| **14** | **Remotion (`4.0.541`)** | 主视频合成引擎（支持 `<Sequence>`、`@remotion/transitions`、`<OffthreadVideo>`、`<Loop>`） |
| **15** | **Manim Community** | `npm run manim` (`scripts/manim-render.py`) 渲染数学公式、控制曲线与算法动画 |
| **16** | **Lottie (`@remotion/lottie`)** | 逐帧同步播放轻量矢量 JSON 动画 |
| **17** | **Openverse API** | `npm run openverse -- --query "click" --out public/audio/sfx.mp3` 免密钥检索下载 CC0/CC-BY 音效 |
| **18** | **`librosa` Beat-Sync** | `npm run beats -- --audio public/audio/opening.mp3 --out public/audio/beats.json` 提取 BPM 与节拍点 |
| **19** | **WhisperX** | `npm run whisperx -- --audio ... --lang en\|zh\|ja` 提取英/中/日文词级强制对齐字幕 |
| **20** | **FFmpeg + 程序化音效** | `lib/audio.js` 零依赖合成点击/打字/Whoosh 音效 + 4 套程序化 BGM + `sidechaincompress` 人声自动闪避 |

---

## 三、 两种工作模式使用指南

### 模式 A（推荐）：Remotion 数据驱动 `storyboard.json` + Playwright 实机混合流水线

适用于需要 **“动态架构图解 + 4 层爆炸图 + 真机实拍 HUD 标注 + 实测数据柱状图”** 的完整比赛展示视频。

#### 1. 编写事实核查表 `project/facts.json`
所有在视频里出现的指标、测试通过数都必须有据可查；未实现或超出范围的功能标记为 `allowed_in_video: false`，`scripts/validate-facts.ts` 会自动拦截夸大表述：
```json
{
  "project_name": "PackPort",
  "facts": [
    {
      "fact_id": "fact_readiness_16_to_100",
      "claim": "Readiness jumps from 16% Hold to 100% Cleared for Export across 3 APAC corridors",
      "status": "verified",
      "evidence": ["src/lib/regulatoryEngine.ts"],
      "allowed_in_video": true
    },
    {
      "fact_id": "fact_out_of_scope",
      "claim": "Automated freight EDI filing",
      "status": "unverified",
      "evidence": [],
      "allowed_in_video": false,
      "forbidden_phrases": ["automated customs brokerage edi filing"]
    }
  ]
}
```

#### 2. 编写分镜配置 `planning/storyboard.json`
支持 8 种内置 `visual_type`（`opening_title`、`problem_flow`、`exploded_view`、`three_3d_stage`、`engineering_concept`、`real_footage_with_annotations`、`technical_validation`、`development_roadmap`、`closing_summary`）以及 7 套视觉主题预设（`dark-premium`、`editorial`、`swiss`、`terminal`、`neo-brutal`、`playful`、`luxury`）：

```json
{
  "project_name": "PackPort · APAC Customs Pre-Flight",
  "preset": "editorial",
  "fps": 30,
  "width": 1920,
  "height": 1080,
  "bgm": "warm-keys",
  "scenes": [
    {
      "scene_id": "opening",
      "kicker": "MEET THE BUILDERS 2026",
      "title": "PackPort · Customs Label Pre-Flight Inspector",
      "subtitle": "Turn detained APAC food labels into print-ready SFA, FSANZ, and CAA over-stickers.",
      "duration": 8.0,
      "narration": "PackPort turns a detained food label into a '100% Cleared' export over-sticker in seconds.",
      "visual_type": "opening_title",
      "fact_ids": ["fact_readiness_16_to_100"],
      "assets": ["images/packport_anatomy.svg"],
      "badges": ["3 APAC CORRIDORS", "16% -> 100% CLEARED", "88×112mm SVG STICKER"],
      "animations": [
        {
          "type": "highlight",
          "target": "DIE-CUT OVER-STICKER",
          "text": "88×112mm Export Over-Sticker Proof",
          "start": 0.8,
          "duration": 5.5,
          "x": 72, "y": 48, "w": 36, "h": 62
        }
      ]
    },
    {
      "scene_id": "live_demo",
      "kicker": "LIVE PRODUCT WALKTHROUGH",
      "title": "One-Click Remediation & SVG Export",
      "duration": 12.0,
      "narration": "Clicking 'Apply All Regulatory Fixes' flips the stamp to '100% Cleared for Export'.",
      "visual_type": "real_footage_with_annotations",
      "fact_ids": ["fact_readiness_16_to_100"],
      "live_capture": {
        "url": "http://localhost:5173",
        "actions": [
          { "type": "waitFor", "sel": "button:has-text('Apply All Regulatory Fixes')" },
          { "type": "click", "sel": "button:has-text('Apply All Regulatory Fixes')" },
          { "type": "wait", "ms": 2000 }
        ]
      },
      "animations": [
        {
          "type": "highlight",
          "target": "100% CLEARED STAMP",
          "text": "16% Hold -> 100% Cleared for Export",
          "start": 0.8,
          "duration": 5.0,
          "x": 64, "y": 46, "w": 48, "h": 30
        }
      ]
    }
  ]
}
```

#### 3. 校验与渲染命令
```bash
# 1. 校验事实核查表、素材路径与防“小作文”字数约束
node ~/tools/demo-recorder/record-demo.js planning/storyboard.json --facts=project/facts.json --check

# 2. 单独渲染某一幕预览（极速调试）
node ~/tools/demo-recorder/record-demo.js planning/storyboard.json --scene=opening --out=output/preview/opening.mp4

# 3. 完整渲染（自动执行 Playwright 实机录制 -> TTS 语音与自适应时长延展 -> Remotion 1080p30 合成 -> Librosa 节拍提取 -> Foley 音效与侧链闪避 BGM 混流）
node ~/tools/demo-recorder/record-demo.js planning/storyboard.json --facts=project/facts.json --bgm --out=submission/assets/demo.mp4
```

---

### 模式 B：经典 `scenes.js` 流水线（Playwright 悬浮 macOS 桌面窗 + 自动变焦推进）

如果你只需要快速编写一个 JS 数组来录制网页交互与转场卡片（Screen Studio 风格悬浮 macOS 窗口 + 三次贝塞尔曲线拟真光标 + 余弦平滑聚焦放大 `1.48x` + 按键打字音效）：

```js
// scenes/my-demo.js
module.exports = [
  {
    name: "title",
    card: {
      preset: "editorial",
      layout: "split", // hero | split | compare | metrics | steps | terminal
      kicker: "CLINICAL SAFETY",
      title: "DoseWise",
      sub: "Photograph your meds — get the whole picture, safely",
      items: [
        "Visual Verification::Check every scanned label before analysis",
        "Deterministic Rules::Curated interaction table catches bleeding risks",
      ],
    },
    duration: 4,
    vo: "DoseWise spots dangerous 'drug interactions' in 15ms — right in your browser.",
  },
  {
    name: "live-app",
    url: "http://localhost:3000",
    session: "main",
    actions: [
      { type: "waitFor", sel: "#search" },
      { type: "fill", sel: "#search", text: "Warfarin + Ibuprofen", typewrite: true },
      { type: "click", sel: "#analyze-btn" },
      { type: "spotlight", sel: "#alert-box", label: "★ BLEEDING RISK FLAGGED", ms: 1800 },
      { type: "wait", ms: 1500 },
    ],
    vo: "Enter your medications and the 'deterministic rule engine' flags severe bleeding risks before you take a dose.",
  },
];
```

运行命令：
```bash
# 使用经典悬浮 macOS 桌面窗 + 自动变焦管线渲染
node ~/tools/demo-recorder/record-demo.js scenes/my-demo.js --bgm --out=output/demo.mp4

# 或者一键将 scenes.js 桥接转换为 Remotion 引擎渲染
node ~/tools/demo-recorder/record-demo.js scenes/my-demo.js --engine=remotion --bgm --out=output/demo-remotion.mp4
```

---

## 四、 命令行参数详解 (CLI Flags)

| 参数 | 说明 |
| :--- | :--- |
| `--check` | 仅运行 Schema 校验、Fact Validation 事实核查与字数密度检查，不启动渲染 |
| `--dry` | 仅执行 Playwright 浏览器实机录制并输出 `timestamps.json`，不执行后期合成 |
| `--scene=<scene_id>` | 仅渲染指定 `scene_id` 的单场景预览视频 |
| `--facts=<path>` | 指定外部项目的 `facts.json` 路径（默认自动查找 `project/facts.json`） |
| `--out=<path>` | 输出 MP4 文件路径或工作目录（支持 `~` 展开） |
| `--bgm[=STYLE\|PATH]` | 开启程序化合成配乐并启用人声自动闪避（可选风格：`cyber-pulse`、`warm-keys`、`crisp-minimal`、`ambient` 或自定义音频路径） |
| `--voice=<NAME\|auto>` | 指定 `edge-tts` 神经元音色（`auto` 会根据当前视觉 `preset` 自动匹配最佳主持人音色） |
| `--rate=<RATE>` | 调节 TTS 语速（默认 `-2%` 自然舒缓语速，并在每幕结尾自动留出 `1.6s` 视觉消化时间） |
| `--lock-duration` | 锁定 `storyboard.json` 中的原始场景时长，不根据语音长度自动延展 |
| `--recapture` | 强制重新运行 Playwright 录制 `live_capture` 场景（默认若已缓存 `live_<scene_id>.mp4` 则直接复用） |
| `--extension=<DIR>` | 在 Chromium `--headless=new` 中加载未打包的 Chrome MV3 浏览器插件目录 |
| `--no-frame` / `--no-zoom` / `--no-cursor` / `--no-sfx` | 在经典 `scenes.js` 模式下关闭 macOS 悬浮窗 / 自动聚焦放大 / 拟真光标 / UI 音效 |

---

## 五、 渲染后逐帧视觉自检 (Mandatory Visual QA)

每次生成 MP4 后，务必使用 `ffmpeg` 抽帧并检查画面：

```bash
mkdir -p qa_frames
ffmpeg -y -loglevel error -i submission/assets/demo.mp4 -vf fps=1/10 qa_frames/f%02d.png
```
检查重点：
1. 标题、流程图节点、右上角胶囊标签是否完整无截断；
2. 实机演示场景（`<PrototypeScene />`）中的高亮框是否准确指向对应的 UI 区域；
3. 底部字幕是否清晰可读，且未遮挡核心操作内容。
