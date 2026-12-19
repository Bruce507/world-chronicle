# 寰宇时序（World Chronicle）v4 推倒重做交接文档（方案 A）

> **核心授权**：用户已对旧版遗留的简陋火柴人/粗框积木明确表示失望，并授权**完全覆盖替换旧版**、按**方案 A**推倒重做——彻底清零所有火柴人、积木房子与错代单位，将动态演出升级至类似策略游戏的地图质感，并用 **L1 + L2 铜版淡彩底板体系**覆盖全部 **521/521** 个事件。

---

## 一、当前基线与保留资产

- **主开发仓**：`/Users/lk/Antigravity开发目录/world-chronicle`（分支 `main`，提交 `d1c87f7`，资源版本 `20261218c`）
- **镜像同步仓**：`/Users/lk/Projects/world-chronicle`（每次阶段提交后同步，排除 `node_modules`）
- **备份标签**：`v2-legacy` 指向原版基线 `496907a`
- **绝对禁碰旧仓**：`/Users/lk/Claude Code开发目录/世界时序地图`
- **线上地址**：`https://bruce507.github.io/world-chronicle/`（GitHub Actions 自动从 `main` 部署；Cloudflare 静态资产已绑定 `Bruce507/world-chronicle`）
- **可直接复用的核心资产**：
  - `assets/plates/`：28 张已核验 `960×720` 铜版淡彩 WebP 底板（覆盖全球 10 大区，每区 ≥ 2 张，由 [js/plates.js](file:///Users/lk/Antigravity开发目录/world-chronicle/js/plates.js) 驱动，含 8 组 2.5D 着色器：`sea_glint`、`desert_sun`、`firelight`、`water_dawn`、`ink_mist`、`starfield`、`gold_rays`、`steam_plume`）
  - `data/event_details.json`：157 条完整双语史志（359 来源，机构占比 `27.6%`，28 张 L1 底板事件已 100% 满配）
  - `data/campaigns.json` + [js/wargame.js](file:///Users/lk/Antigravity开发目录/world-chronicle/js/wargame.js)：40 场战役参谋部推演、一战/二战全球战局联动与核爆联动（`atomic_endgame`）
  - [js/narrative.js](file:///Users/lk/Antigravity开发目录/world-chronicle/js/narrative.js)：缩放 LOD、同时代弧线、时代幕帘对比、路线导览
  - [js/app.js](file:///Users/lk/Antigravity开发目录/world-chronicle/js/app.js)：`1200×630` 铜版插画分享卡、侧栏 `· 版画` 角标、PWA 离线壳、多语言
  - `_headers` + `assets/og-cover.jpg`：Cloudflare CDN 缓存与 OpenGraph 预览封面

---

## 二、用户实机抽查暴露的致命根因（绝不重犯）

用户在线上网页随手点击 1945–1948 年节点，4 张截图中竟没有一张呈现新版铜版画，反而全部命中旧版简陋几何兜底：

1. **广岛原子弹（`hiroshima`，1945）**：走了 `theatre.js` 旧版 `drawAtomic`——一排复制粘贴的棕灰三角形小房子 + 几个半透明棕色椭圆叠成的蘑菇云。
2. **菲律宾独立（`philippine-independence`，1946）**：走了 `theatre.js` 旧版 `drawFounding`——巨大的粗黑描边矩形 + 三角屋顶 + 7 个一模一样的火柴人。
3. **柏林空运（`berlin-airlift`，1948）**：因未命中 40 场战役又无底板，走了 `theatre.js` 旧版 `drawWarEmblem`（[js/theatre.js#L2034-L2079](file:///Users/lk/Antigravity开发目录/world-chronicle/js/theatre.js#L2034-L2079)）——**1948 年冷战空运竟然画了两排举长矛圆盾的古代火柴人 + 一匹黑马**，并且出现**两个「柏林空运」标签重叠**！
4. **根本症结**：28 张定制底板仅覆盖 `5.4%`（28/521），剩下 `94.6%`（493/521）仍留着旧版火柴人与积木兜底，导致普通用户随手一点就觉得“简陋、和旧版没区别”。

---

## 三、v4 推倒重做架构与铁律（方案 A）

### 铁律 1：彻底清零火柴人 / 积木房子 / 错代单位
- 全面清除 `js/theatre.js` 中的简陋几何与火柴人渲染分支：`drawWarEmblem`、`drawFounding`、粗陋版 `drawAtomic`、`drawCity`、`drawMonument`、`drawCraft`、`drawRevolution` 等。
- **验收标准**：521 个事件中的**任何一个**都绝不允许再出现火柴人、粗黑框矩形房子或跨时代长矛圆盾兵。
- 修复 `berlin-airlift` 等事件的重复重叠标签（梳理 `drawLabels` 与 `map.js` / `narrative.js` 节点标签去重逻辑）。

### 铁律 2：策略游戏级地图动态演出（*Victoria 3 / EU / Civ / HoI* 质感）
凡是需要动态展示的地方，必须具备**符合时代与地理语义的精致地图动效**，禁止静态死图或廉价卡通符号：
1. **空运 / 现代航空与后勤**（`berlin-airlift`、`d-day` 等）：真实空中走廊弧线、编队运输机/战机剪切轮廓 + 尾迹凝结云 + 补给脉冲与雷达扫描圈。
2. **战争与军事冲突**（覆盖**全部**战争事件，不止现有 40 场）：参谋部风向箭头推进、战线交锋火花/虚实线消长、符合年代的单位/舰队符号（古典方阵旗标 / 帆船舰队 / 线列炮火 / 堑壕铁丝网 / 现代装甲与航空箭头）、世界大战多战区全球联动。
3. **建国 / 独立 / 政制变革**（`philippine-independence` 等）：直接在真实国家/政权多边形边界上做**主权疆域逐段点亮与暖金描边扩散** + 精致铜印纹章与升腾光尘——**严禁画大黑框和 7 个火柴人**。
4. **核爆 / 灾变 / 瘟疫**（`hiroshima`、`nagasaki`、地震/海啸/疫情）：地图级分层冲击波同心环、热闪光脉冲、地震波纹/火山灰羽流/疫病扩散弧线（保留 `hiroshima` / `nagasaki` 二战全球战局联动）。
5. **贸易 / 探索 / 迁徙**：航向严格沿切线前进（零倒船）、海面尾迹、驼队/舰队节奏化呼吸流光与沿途节点点亮。

### 铁律 3：L1 + L2 铜版淡彩体系达成 521/521（100%）视觉底线
- **L1 专属定制底板**：现有 28 张继续保留；**首批优先补齐高热事件**：`hiroshima`、`nagasaki`、`berlin-airlift`、`end-of-world-war-ii`、`d-day`、`battle-of-stalingrad`、`philippine-independence` 等。
- **L2 时代 × 主题通用铜版母版（16–18 张 WebP）**：映射到 `data/scene_variants.json` 全部 **56 个场景家族**，确保另外 400+ 事件点开时**统一呈现 19 世纪博物志铜版美学**，叠加对应动态着色器（在现有 8 组基础上新增 `atomic_pulse`、`air_corridor`、`sovereign_glow`、`digital_grid`）与上述游戏级地图地理动态。
- **加载策略**：底板严格按需加载、不撑大首屏 gzip 预算（当前 `first screen ≤ 780 KB`、`everything ≤ 900 KB`）；`_headers` 已配好 `/assets/plates/*` 一年不可变 CDN 缓存。

---

## 四、推荐分期推进顺序

1. **Phase 1（先彻底止血 + 游戏级动态引擎）**：
   - 清空 `js/theatre.js` 所有火柴人/积木兜底分支，修复 `柏林空运` 双标签重叠；
   - 实现建国疆域点亮、空运走廊与机群、核爆/灾变分层冲击波、全战争通用时代战术箭头；
   - **必须先实机截图验收 `hiroshima`、`philippine-independence`、`berlin-airlift` 三个反面教材**，确认彻底脱胎换骨后再进下一阶段。
2. **Phase 2（L2 通用母版体系 + 高热 L1 底板扩产）**：
   - 生成并核验 16–18 张 L2 时代×主题通用铜版母版（零文字、零边框、可羽化圆裁），接入 `js/plates.js` 的 `family -> archetype` 回退映射；
   - 补齐 `hiroshima`、`nagasaki`、`berlin-airlift`、`end-of-world-war-ii` 等高热 L1 底板；
   - 补齐 4 组新动态着色器（`atomic_pulse`、`air_corridor`、`sovereign_glow`、`digital_grid`）。
3. **Phase 3（全站随机抽查 + 回归收口）**：
   - 在 8 项自动化套件全绿基础上，**随机抽查 12–15 个非 L1 事件**（横跨史前、古代、中世纪、近现代、冷战、数智、各洲）逐一截图人工目视审核，确认零火柴人、零错代、零标签重叠；
   - 更新资源版本（`node scripts/bump-version.mjs`），本地提交至 `main`（不 push），同步镜像仓 `/Users/lk/Projects/world-chronicle/`。

---

## 五、不可突破的硬约束与验证清单

- **禁止操作**：严禁 `git push` / 发 PR / 改 `remote`；严禁碰 `/Users/lk/Claude Code开发目录/世界时序地图`。
- **必须保持**：521 事件 / 56 家族映射语义；Hero 32 / Tier B 57 可用；16 秒静态末帧；`390×844` 零横向溢出；台湾模型（`type=modern`、`code=TWN`、`parent=china`、标题“台湾”、kicker“中国台湾”、不计入现代国家）。
- **每阶段验收**：
  - `node --check js/*.js scripts/*.mjs`
  - `node scripts/validate-data.mjs && node scripts/build-data.mjs && node scripts/build-scene-taxonomy.mjs`
  - 起本地服务 `python3 -m http.server 8001 --directory "/Users/lk/Antigravity开发目录/world-chronicle"` 后跑全 8 项：`data-qa`、`entity-i18n`、`perf:budget`、`pwa`、`a11y`、`content-check`、`webkit`、`PW_CHANNEL=chromium node scripts/ux-smoke.mjs`（结束后停服务并确认 8001 端口空闲）
  - **视觉红线**：未亲眼 `read_file` 审查实机截图（特别是 `hiroshima`、`philippine-independence`、`berlin-airlift` 及随机非 L1 事件）前，绝不宣称完成。
- **诚实边界**：未实测的真机性能、NVDA/VoiceOver 人工听读、iOS PWA 安装、ES/FR/AR 母语审校、盲测 Gate 2/3 不得写成“已验证”。
