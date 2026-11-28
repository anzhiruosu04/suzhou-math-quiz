# 苏州中考数学 · 在线刷题

2022–2026 年苏州市中考数学真题（135 题）的静态刷题站。纯前端、无后端，进度存在浏览器 localStorage，可直接部署到 GitHub Pages。

线上地址：https://anzhiruosu04.github.io/suzhou-math-quiz/

## 功能

- **按考点练习**：17 个考点（T01–T18，缺 T14）分组，按年份 / 题型 / 随机 / 未做 / 错题 / 收藏组卷。
- **题库浏览**：关键词 + 年份 + 题型 + 考点筛选，点题即可单独练。
- **整卷模拟**：按年份 27 题、130 分、120 分钟倒计时；选择填空自动判分，解答题交卷后自评；成绩入库。
- **错题本 / 统计**：正确率、考点掌握、近 5 周练习热力、模考记录。
- **每题原图**：135 道题每题一张裁剪好的原题图（2022 由解析版 PDF 渲染裁切，其余年份裁自扫描页），可点击放大，并可直接跳到原卷 PDF 对应页。
- **原卷扫描件**：2023–2026 每年 8 页试卷 + 6–8 页答案，可放大查看；2022 为数字版 PDF。
- **进度导入导出**：JSON 备份/恢复，换设备不丢。

## 判分方式

| 题型 | 判分 |
| --- | --- |
| 选择题 | 选项字母比对 |
| 填空题 | 文本规范化 + 数值等价（全角/半角、空格、√、π、°、分数与小数、上标） |
| 解答题 | 不自动判分，对照参考答案自评；被判错时可「我其实写对了」改判 |

公式统一用 Unicode 纯文本呈现（`√3/2`、`x²`、`10⁷`、`∠ABC`），每题附原卷裁剪图可核对，不使用 LaTeX 字体。

## 目录

```
site/
  src/             React 19 + TypeScript 源码
    lib/core.ts    题库类型、判分、组卷、localStorage 进度
    pages/         Home / Browse / Practice / Exam / Scan / Stats / Settings
  data/curated/    人工校订后的题干（覆盖 OCR 文本，改题改这里）
  public/          pages/（整页扫描 WebP）、crops/（单题裁剪 WebP）、pdf/（原卷）
  src/data/questions.json   题库数据（由本地题库仓库的 tools/build_data.py 生成）
```

题目原始素材（Markdown 题目卡片、`附件/` 扫描图、`原卷/` PDF）和生成脚本 `build_data.py` / `build_assets.py` 放在本地题库仓库里，不随站点发布；站点仓库只保留生成好的 `data/curated/*.json`、`src/data/questions.json` 与 `public/` 资源，单独 clone 下来也能直接 `npm run build`。

## 本地开发

```bash
cd site
npm install
npm run dev        # http://localhost:5173
npm run build      # 产物在 site/dist
npm test           # 判分 / 进度状态机 / 全部路由 SSR 渲染
```

`npm test` 跑三个脚本（都在 `site/scripts/`）：

- `state_test.mjs`：错题本、收藏、统计、六种组卷、模考记录、导入导出、改判幂等；
- `judge_test.mjs`：填空题判分用例（等价式如 `a²+ab` 与 `a(a+b)` 判为不等价，走界面「我其实写对了」）；
- `ssr_smoke.mjs`：用 Vite SSR 渲染 13 条路由，防止改坏页面；
- `content_test.mjs`：把 6 道不同年份的单题页真正渲染成 HTML，检查题干/选项出现、图片与「原卷 PDF 第 N 页」链接指向的文件真实存在（含 2024-06 跨页散点图）。

## 部署

站点是纯静态页面（无后端），`main` 放源码与题库数据，`gh-pages` 放构建产物，GitHub Pages 从 `gh-pages` 分支的根目录发布。

```bash
cd site
npm run build                     # 产物在 site/dist
python ../tools/publish.py        # 构建 → 同步 dist → 提交并强推 gh-pages（本地题库仓库里的脚本）
```

改了题目就重新生成一次 `src/data/questions.json`（在本地题库仓库跑 `python tools/build_data.py`），再发布。

## 已知限制

- 2022 年原卷是矢量 PDF（其余年份是扫描图），所以 2022 的题目图是从「解析版 PDF」渲染后按题截取的，没有整页扫描图（页面上的「整页原图 / 整卷扫描页」按钮对 2022 不显示），但每道题仍能看原题图和「原卷 PDF 第 N 页」；
- 跨页的题（2022 有 7 道）会多出一张「题干/选项续页」图；
- 55 道解答题的参考答案写的是「见原卷解析」，交卷后按 0 / 部分 / 满分自评计分；
- 少数图形题的原图会带上旁边那道题的图（扫描件里两题图并排），已在题目里注明；
- 等价但不同形的代数式（如 `a²+ab` 与 `a(a+b)`）判分判不出等价，界面提供「我其实写对了」改判。


## 说明

题目与扫描件整理自公开的苏州中考真题资料，仅供个人学习使用；题面以原卷截图为准。发现错漏欢迎提 issue。
