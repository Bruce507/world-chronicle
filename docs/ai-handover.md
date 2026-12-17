# 迁移给另一个 AI 的交接说明 / AI handover

Date 2026-12-17。用途：把 寰宇时序（World Chronicle）交给另一个 AI 或另一个开发窗口继续时，先读这一页。仓库本身承载了全部上下文，**不需要**把聊天记录一起搬过去；把仓库给到新 AI，再贴第 4 节的起始提示词即可。

## 1. 项目是什么

- 静态世界历史地图站点：vanilla JS + Canvas，GitHub Pages 部署，**无构建框架、无运行时依赖**（Playwright / axe-core 仅 devDependency）。
- 仓库：`/Users/lk/Claude Code开发目录/世界时序地图`，远端 `https://github.com/Bruce507/world-chronicle`，分支 `main`。
- 线上：`https://bruce507.github.io/world-chronicle/`。
- 用户用 **GitHub Desktop** 推送；AI 侧**禁止** `git push` / 发 PR / 改 remote。每阶段本地提交，结束时工作区干净、本地服务器停掉。

## 2. 当前状态（2026-11-08 收口，已推送）

最新提交 `0ab65ec`，资源版本 `20261109c`，CI 全绿（内容、a11y、data-qa、性能预算、实体覆盖、smoke、PWA），Pages 部署成功。

| 项 | 数值 |
|---|---|
| 事件 / 视觉家族 / 分派错误 | 521 / 56 / 0 |
| Hero 场景 / Tier B 变体 | 32 / 57（urban-war 4、modern 三子构图 16、disaster 12、siege 15、caravel 6） |
| 完整史志 / 简要条目 | 147 / 374 |
| 主题路线 | 6 |
| 来源 | 338（机构 26.0%，88 条；tier 字段已落到每条） |
| 实体标签 ES/FR/AR | 键 724；实体覆盖 60%；实际显示 98% |
| smoke / webkit / a11y / pwa / content | 64 / 15 / 36 / 7 / 147 |
| 性能预算 | 首屏 714/780 KB，懒加载 115/120 KB，全部 829/900 KB，DOM 853/2400 |

已合并/收口：P2 复审、P3 复盘、P4 复盘共 27 项（D1–D20、U1–U22）全部修复或说明；中国"江山时序"已并入中国国家镜头（`?theme=china` 仍可用）；来源分级、去重、盲测包与 D2 剪影增强均已完成。

## 3. 先读哪些文件（按顺序）

1. `README.md` — 项目介绍与结构
2. `docs/window-closeout-2026-11.md` — 最新收口、数字、**未完成清单**（最重要）
3. `docs/review-2026-11-final.md` — 设计与使用者视角最终复盘
4. `docs/blind-test-2026-11/README.md` — 未执行的盲测包（6 名评审）
5. `docs/qa-and-limitations.md` — 已知限制
6. `docs/p3-final-check-2026-11.md`、`docs/ux-review-p4-2026-11.md` — 历史账本
7. `docs/ci-release.md` — CI、版本、发布、回滚

## 4. 给新 AI 的起始提示词（可直接复制）

> 请接手开发"寰宇时序（World Chronicle）"静态世界历史地图站点。仓库：`/Users/lk/Claude Code开发目录/世界时序地图`（GitHub Pages，vanilla JS/Canvas，无构建框架、无运行时依赖）。用户用 GitHub Desktop 推送，**禁止 git push / 发 PR / 改 remote**；每阶段本地提交，结束时工作区干净、本地服务器停掉。
>
> 先读：`README.md`、`docs/window-closeout-2026-11.md`、`docs/review-2026-11-final.md`、`docs/qa-and-limitations.md`、`docs/ci-release.md`、`docs/blind-test-2026-11/README.md`。
>
> 当前基线：提交 `0ab65ec`，资源版本 `20261109c`，CI 全绿；521 事件 / 56 家族 / 32 Hero / 57 Tier B / 147 完整史志 / 6 路线 / 338 来源（机构 26%）/ 实体标签显示覆盖 98%；smoke 64、webkit 15、a11y 36、pwa 7、content 147。
>
> 硬约束：不改 521/56 映射语义；Hero 32、Tier B 57 保持可用；16 秒静态末帧、390×844 无横向溢出、台湾模型（`type=modern`、`code=TWN`、`parent=china`；地图与国家面板标题"台湾"、kicker"中国台湾"、不计入现代国家）不得回退；不伪造历史、来源或数字；盲测/真机/屏幕阅读器没有条件就不写"已验证"。
>
> 测试：`python3 -m http.server 8001 --directory .` 后跑 `node scripts/validate-data.mjs`、`node scripts/build-data.mjs`、`node scripts/build-scene-taxonomy.mjs`、`node --check js/*.js`、`npm run smoke`、`npm run webkit`、`npm run content-check`、`npm run a11y`、`npm run pwa`、`npm run data-qa`、`npm run entity-i18n`、`npm run perf:budget`。改完运行时代码/数据要 `npm run version:bump`。生成物（`js/data_bundle.js`、`data/scene_variants.json`、`docs/scene-coverage.md`）必须与仓库一致，CI 会 `git diff --exit-code` 检查。
>
> 仍未完成（详见 `docs/window-closeout-2026-11.md` §4）：真机性能/内存/发热；NVDA/VoiceOver 人工听读；iOS PWA 安装/离线/分享；ES/FR/AR 母语审校；盲测 Gate 2/3（包已生成，缺 6 名评审）；Hero 32→60 插画；机构来源 35–40%（现 26%）；错误监控（需所有者决策）。在这些外部条件具备前，优先做不依赖外部资源的工作，并如实标注未验证项。

## 5. 迁移方式（给用户）

1. **先把本地提交推上去**（GitHub Desktop → Push），让远端 `main` 等于本地，另一个 AI 从哪里 clone 都一致；本文件也在仓库里。
2. 另一个 AI 只要能访问这个仓库（同一台电脑直接给路径；其他电脑/其他产品用 `git clone` 或 GitHub 链接），不需要导出聊天记录。
3. 把第 4 节提示词原样贴给新 AI，它会先读文档再工作。
4. 如果新 AI 不能访问你的电脑：在 GitHub 上把仓库设为可读（或 zip 整个目录，除 `node_modules`），把 `docs/window-closeout-2026-11.md` 与本节一并给它即可。
5. 不想让新 AI 直接改仓库时，让它先只读文档并给出计划，确认后再动手。

## 6. 注意事项

- 本地 `node_modules` 不随仓库提交；新环境先 `npm install`，再 `npx playwright install chrome webkit`（WebKit 套件需要）。
- 运行测试前先起 `python3 -m http.server 8001`；跑完停掉。
- 所有浏览器脚本已固定 `locale: "zh-CN"`（应用跟随 `navigator.language`）。
- 生成物不要手改；改 JSON 源后重跑构建；资源版本用 `npm run version:bump`。
- 任何"已验证"都要有命令输出或截图作证据；做不到的写"未验证（原因）"。
