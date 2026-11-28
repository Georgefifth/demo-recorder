# 视频生成引擎全方位质感与多样性重构技术规范 (OPTIMIZATION_SPEC)

> **状态**：✅ 第一阶段（底层重构）与第二阶段（四步进阶计划）已全部落地并完成真机渲染验证  
> **目标**：彻底消灭 Demo 视频中的“僵硬死板”、“机械 AI 感”与“千篇一律的模板化”，在坚持代码驱动（Playwright + ffmpeg + edge-tts，无黑盒生成式 AI）的前提下，实现媲美 **Screen Studio / Apple / Stripe 宣传片** 级别的工业级质感与多维度多样性。

---

## 一、 现状痛点与技术根因审计 (Root Causes — All Resolved)

通过对 `record-demo.js`、`lib/capture.js`、`lib/post.js`、`card.html`、`themes.js` 以及历史项目（`green-shift-hacks`、`aqx-sports`、`GitQuest`、`Beli`、`HerWay`）的深度审计，定位并彻底解决了以下 **8 大核心问题**：

| 序号 | 痛点现象 | 原代码定位 | 根因机制 | 已落地的工程解决方案 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **字体失效与千篇一律** | `card.html`<br>`font-family: "DejaVu Sans"` | 原 `card.html` 写死系统默认字体且未加载任何 Web 字体，导致无论选什么 preset，渲染出来的全是同一个无衬线字体。 | 在 `themes.js` 与 `card.html` 中接入 Google Fonts（`Fraunces`、`Space Grotesk`、`Plus Jakarta Sans`、`Syne`、`Cormorant Garamond`、`JetBrains Mono`），每个 preset 拥有独立的字体体系与背景肌理。 |
| **2** | **卡片只有单一居中版式** | `card.html`<br>单一 `.card` 居中结构 | 全局只有“胶囊标签 + H1 + 居中副标题”一种结构，导致所有视频转场卡外观雷同。 | 在 `card.html` 中内置 **6 大结构化版式 (`card.layout`)**：`hero`、`split`、`compare`、`metrics`、`steps`、`terminal`。 |
| **3** | **AI 盲写 `slides.html` 同质化严重** | 缺乏非暗黑风格的参考模板 | Agent 在无参考物时写出的 `slides.html` 全部退化为 `#0B0F17` 深灰底 + `#10B981` 翠绿标签。 | 新建 **`references/templates/` 参考模板库**（4 套动态 HTML 幻灯片模板 + 4 套 `scene-arcs.js` 叙事结构模板），并在 `lib/capture.js` 中支持直接录制带实时 CSS 动画的活体 HTML 幻灯片（`card: { html, slide }`）。 |
| **4** | **裸奔的全屏浏览器视口** | `lib/capture.js`<br>全屏 1080p 裸录 | 网页直接撑满全屏，边缘生硬，缺乏现代产品宣传片的桌面景深与包装感。 | 新建 **`lib/frame.js`**：默认开启 **Screen Studio 级悬浮 macOS 桌面窗口包装 (`frame: "macos"`)**——将浏览器画面内缩至 88%，顶部自动渲染红黄绿交通灯与当前域名胶囊（如 `🔒 herway-tau.vercel.app`），投射 3D 弥散阴影于主题联动壁纸之上，并在聚焦时平滑推入窗口内部。 |
| **5** | **画面死锁冻结 (Freeze-Hold)** | `lib/post.js`<br>`tpad=stop_mode=clone` | 旁白长于操作时纯静态克隆最后一帧，出现长达 10~17 秒的死画面。 | 1) `zoomFilter` 全程叠加 **Ken Burns 微幅呼吸推镜 (`1.0 -> 1.032x`)**；<br>2) 长等待（`wait >= 1400ms`）自动触发光标微幅呼吸漂移（`__demoIdleDrift`）；<br>3) 卡片全系内置交错入场动效与 `kenBurns` 缓动。 |
| **6** | **机械直线光标与生硬变焦** | `lib/capture.js` & `lib/post.js` | 光标走直线匀速移动、落点死锁正中心；变焦为线性折线。 | 新建 **`lib/cursor.js`**：实现**三次贝塞尔曲线轨迹 + 法线随机偏置 + 长距离微过冲（Overshoot）+ 落点离散化 + 点击按压缩放反馈**；`lib/post.js` 升级为**余弦平滑缓动 (`0.5 - 0.5*cos(PI*t)`)**。 |
| **7** | **字幕按字数盲猜时间轴、样式单调** | `lib/post.js`<br>`chunkCue` | 按字符长度比例估算时间，遇到语音停顿即脱节；字幕全白无重点。 | 接入 `edge-tts --write-subtitles` 提取**精确到毫秒的真实句子边界时间轴（VTT）**；同时在 ASS 渲染器中自动识别 `'单引号关键词'` 与数字指标（如 `50ms`、`100%`），自动渲染为主题 `accent` 强调色。 |
| **8** | **听觉真空与单一背景音** | `lib/post.js`<br>仅有干声 TTS | 无交互音效、无差异化配乐。 | 新建 **`lib/audio.js`**：零外部依赖合成 48kHz PCM 音效（鼠标清脆点击、机械键盘敲击、转场 Whoosh）以及 **4 套与视觉预设自动匹配的程序化 BGM**（`cyber-pulse`、`warm-keys`、`crisp-minimal`、`ambient`），通过 FFmpeg `sidechaincompress` 实现人声自动闪避。 |

---

## 二、 四步进阶计划完成清单

1. ✅ **第一步：Screen Studio 级悬浮 macOS 桌面画布包装 (`lib/frame.js` + `lib/post.js`)**
   - 自动根据当前视频的 `preset`（背景色、强调色、明暗主题）与首个 `url` 域名生成 1920×1080 RGBA 桌面画框层 `macos-frame.png`。
   - 实机场景自动内嵌于悬浮窗口中，Focus 坐标自动映射至窗口内部视口，支持 `--no-frame` 随时切换。
2. ✅ **第二步：基于 `edge-tts` VTT 真实时间戳的字幕同步与关键词高亮 (`lib/post.js`)**
   - 解析 `vo-XX.vtt` 真实发音时间段，告别按字数比例盲猜。
   - 自动将 `'quoted'` 词汇与百分比/延迟/倍数等核心指标高亮为当前主题的 `accent` 色（BGR 自动转换）。
3. ✅ **第三步：多风格程序化 BGM 曲库 (`lib/audio.js`)**
   - `cyber-pulse`（115 BPM 电子脉冲琶音 + 低频 Sub-bass，自动匹配 `terminal` / `dark-premium`）
   - `warm-keys`（电钢琴和弦进行 `Fmaj7 -> Em7 -> Dm7 -> Cmaj7`，自动匹配 `editorial` / `playful` / `luxury`）
   - `crisp-minimal`（120 BPM 玻璃马林巴律动 + 柔和节拍，自动匹配 `swiss` / `neo-brutal`）
   - `ambient`（温暖环境长音垫）
4. ✅ **第四步：全局 `demo-recorder` Skill 同步与真机 Before/After 渲染对照**
   - 已同步更新 `/home/yap/.config/opencode/skills/demo-recorder/SKILL.md` 与仓库 `AGENTS.md`、`DESIGN.md`，将防同质化协议（先读参考图、混搭至少 3 种版式、优先使用活体 HTML 幻灯片、开启 `--bgm` 与关键词高亮）写入 Agent 标准流程。
   - 使用线上真实项目 `HerWay` (`https://herway-tau.vercel.app/`) 完成了 Before vs. After 对照渲染与抽帧核验。

---

## 三、 第三阶段收官优化完成清单 (Final Polish — 4 Steps)

1. ✅ **非点击式视觉聚光灯动作 (`spotlight` Action — `lib/cursor.js` & `lib/capture.js`)**
   - 新增 `{ type: "spotlight", sel: "...", label?: "...", ms?: number }`：光标沿贝塞尔曲线滑向目标但不触发点击，目标四周浮现呼吸感高亮描边与顶部胶囊标签（如 `★ SAFEST PICK · VERIFIED SCORE`），同时背景自动压暗 34%，并自动记录 `__focus` 坐标触发后期镜头平滑推近。
2. ✅ **随主题自动匹配的多音色主持人系统 (Voice Personas — `themes.js` & `lib/post.js`)**
   - 告别单一 `ChristopherNeural` 播音腔，未锁死 `--voice` 时自动按 `preset` 匹配微软 Copilot 对话级神经元音色（`AndrewMultilingualNeural`、`AvaMultilingualNeural`、`RyanNeural`、`EmmaMultilingualNeural`、`BrianMultilingualNeural`、`AriaNeural`、`SoniaNeural`）。
3. ✅ **`--check` 内置防同质化与节奏静态检查器 (`lint()` — `lib/schema.js`)**
   - 自动检测并告警：未显式指定 `card.preset`、所有卡片使用单一版式、连续两张卡片版式雷同、实机场景缺少任何聚焦动作（提示补充 `spotlight`）。
4. ✅ **双向平滑转场与零 DTS 告警音频拼接 (`lib/post.js`)**
   - 为独立场景切换补齐 `0.18s` 淡出 + `0.20s` 淡入；在 `concat` 阶段使用 `-c:v copy -af aresample=async=1:first_pts=0` 重整音频时间戳，彻底清零 FFmpeg `Non-monotonic DTS` 告警。

---

## 四、 第四阶段深层架构根治完成清单 (Deep Root-Cause Fixes — 5 Items)

1. ✅ **TTS 前置驱动录制 (Pre-TTS Audio-Guided Capture — `record-demo.js` + `lib/post.js` + `lib/capture.js`)**
   - 新增 `prepareVo()`：在启动 Playwright 录屏前先行生成全部场景的语音与 VTT 字幕，精确测出 `s.__voDur`。
   - `capture.js` 根据 `s.__voDur` 自动保持真实网页活体运行与光标自然呼吸（`holdForVoIfNeeded`），使录制出的原生视频时长直接覆盖旁白时长（日志显示 `(live-matched)`），**从根源上消灭了 `tpad` 静态死帧克隆**。
2. ✅ **拟真触控板平滑滚动 (`smoothScrollIntoView` — `lib/cursor.js` & `lib/capture.js`)**
   - 废除 0ms 瞬移的 `scrollIntoViewIfNeeded()`，改用 460ms 三次贝塞尔缓动滚动（`window.__demoSmoothScroll`），自动识别最近可滚动容器并平滑滚入视口黄金区域。
3. ✅ **全局动态主题强调色注入 (`window.__DEMO_ACCENT__` — `lib/cursor.js` & `lib/capture.js`)**
   - 自动提取视频的 `accent` 强调色注入浏览器上下文，使点击同心波纹（`__demoFx`）、聚光灯呼吸发光框与胶囊标签（`__demoSpotlight`）全部动态匹配当前主题色（如 `HerWay` 的 `#a78bfa` 紫罗兰）。
4. ✅ **Session 内 Overlay 卡片与 macOS 悬浮窗零跳变衔接 (`lib/post.js`)**
   - 当卡片位于连续 `session` 内部时（`m.session && m.isCard`），保持 `macos-frame` 悬浮窗口容器不变，消除 Overlay 淡入淡出时的 88% $\leftrightarrow$ 100% 尺寸跳变。
5. ✅ **多网址切换时 macOS 标题栏域名胶囊动态更新 (`lib/capture.js` & `lib/post.js`)**
   - 实时追踪每个场景与 `goto` 动作的 `url`，按需生成并缓存 `macos-frame-<slug>.png`，使悬浮窗口顶栏的 `🔒 domain/path` 随页面导航真实更新。
6. ✅ **悬浮窗内嵌视口严格锁定 16:9 整数尺寸 (`1664×936`) 与 `SAR 1:1` (`lib/frame.js` & `lib/post.js`)**
   - 消除扣减标题栏高度导致的 4% 纵向挤压与 `SAR 1828:1899` 采样比偏移，全片所有分段 100% 保持 `SAR 1:1 DAR 16:9`。
7. ✅ **等待 Web 字体就绪 (`document.fonts.ready`) + 自动裁切页面加载白屏期 (`trimStart` — `lib/capture.js` & `lib/post.js`)**
   - 在 `openCardPage` 与 `page.goto` 完成后等待字体加载并重置入场动画，精确记录 `readyWallSec` 并在后处理自动裁掉加载期的空白帧。
8. ✅ **非匀速拟真节奏打字 (`humanType`) 与无上限逐键音效同步 (`lib/capture.js` & `lib/audio.js`)**
   - 废除固定 45ms 节拍器式打字，加入 $\pm 35\%$ 节奏波动与空格/标点/回车微停顿，并将每一键的精确时间戳写入 `keyTimes`，实现任意长度文本 1:1 机械键盘音效同步。
