# v5 M1-B：`Cliopatria` 历史多边形数据接入评估

> **状态**：架构评估与清洗规范定稿（待 M1-A 验收后启动数据拉取与清洗）。  
> **数据来源**：[Seshat-Global-History-Databank/cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria)（Zenodo 归档版许可：**CC BY 4.0**）。

---

## 一、现状断层审计（现有 19 张快照）

仓库当前 `data/historical/` 来自 `aourednik/historical-basemaps`（**GPL-3.0**），共 19 张快照，存在以下显著宏观断层：

| 断层区间 | 跨度 | 缺失的核心政权 / 转折 | M1-A 当前缓解 |
| :--- | ---: | :--- | :--- |
| `-500 → 1` | 500 年 | 秦统一、亚历山大东征、汉武帝全盛、罗马共和国向帝国过渡 | `PolityLifecycle` 动态核心区 + 继承弧线 |
| `1 → 500` | 500 年 | 罗马极盛（117）、三国两晋、萨珊崛起 | 动态核心区 + 古代模糊边界 |
| `500 → 1000` | **500 年** | **隋、唐、突厥、倭马亚、阿拔斯、加洛林**（完全不出现） | `isGapYear` 断层补偿 |
| `1000 → 1300` | 300 年 | 辽宋金夏并立、蒙古帝国极盛、阿拔斯陷落 | 动态核心区 + 继承弧线 |
| `1914 → 1938` | 24 年 | **1918 四帝国同时崩溃**、苏联诞生、土耳其建国 | `dissolutions` + 1918 快捷链 |

---

## 二、`Cliopatria` 接入设计与预算控制

### 2.1 清洗管线（`scripts/build-cliopatria-snapshots.py`）
1. **输入**：离线下载的 `cliopatria.geojson`（保留 Zenodo release 版本号、DOI 与包内 `LICENSE` 校验哈希）。
2. **几何简化**：使用 `shapely` / `topojson` 按 zoom 1–4 可视精度执行 Douglas-Peucker 简化（tolerance ≈ `0.15°`），剔除极小飞地碎片，单张快照目标 **≤ 35 KB gzip**（全量懒加载，**首屏增量 0 KB**）。
3. **字段映射**：保持与 `js/historical.js` 兼容的 GeoJSON `FeatureCollection` 格式（`year`, `features[].properties.name / color / kind / from / to`, `labels[]`），无缝复用既有 `_drawPolys`（含 1648 年前古代模糊边界）与卷帘对比功能。
4. **首批 14 张新增关键年份快照**：
   `-221`（秦）、`-100`（汉武/罗马共和）、`200`（东汉/罗马）、`600`（隋/萨珊/拜占庭）、`750`（唐盛世/阿拔斯/法兰克）、`850`（晚唐/凡尔登三分）、`1150`（宋金/阿拔斯衰）、`1280`（元/蒙古四大汗国）、`1400`（明初/帖木儿）、`1550`（明/奥斯曼/莫卧儿/西班牙）、`1650`（清初/威斯特伐利亚后）、`1750`（康乾/大英/俄）、`1850`（工业革命前夜）、`1918`（四帝国崩溃）。

---

## 三、合规、许可与中方口径校验清单

1. **CC BY 4.0 署名**：在 `index.html` 的 `#about-modal` 及 `data/historical/README.md` 中完整列明 `Cliopatria` 作者、Seshat 项目与 Zenodo DOI；同时保留原有 `aourednik/historical-basemaps`（GPL-3.0）的兼容或明确替代边界（避免许可证混杂）。
2. **具体 release 二次核对**：真正下载入库时须人工打开包内 `LICENSE` 与引用规范文件确认无附加限制。
3. **中方历史疆域逐张审校红线**：对涉及中国的 14 张快照（汉西域、唐安西/北庭都护府、元宣政院辖地、明奴儿干都司、清疆域）必须逐张输出对照截图经人工核验，严禁照搬带版权限制的地图集底图，也不得以西方单一视角直接覆盖发布。
4. **现代国界严格隔离**：`Cliopatria` 仅用于 `year <= 1994` 的历史示意层；现代底图与台湾口径（`code=TWN`, `parent=china`, 标题 `台湾`, kicker `中国台湾 · 东亚`, 排除出 `196` 现代主权国家列表）保持不变。面向中国大陆公开发布前，仍须同步评估《地图管理条例》审图号要求。
