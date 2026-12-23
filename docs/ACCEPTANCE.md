# 学习研究档案插件 · 验收记录

日期：2026-12-22　环境：Windows，DSH 0.3.0-rc.4，运行 GUI `http://127.0.0.1:59344/`，当前模型 `deepseek-official / deepseek-flash`。

## 交付目标

1. 去掉独立 Web/桌面式 API Key、供应商、Base URL、模型名配置；使用 DSH 当前模型完成导入提取与资料问答。
2. 在 DSH 插件页之外，提供 **左侧栏一级入口「学习档案」**，点击即可进入完整工作台。
3. 导入/问答由用户可编辑的预命令驱动；支持 PDF、Office、图片 OCR 本地解析，并保留旧版 SQLite 学习进度迁移。

## 自动化验收

```powershell
node --check dsh-study-assistant/index.js
node --check dsh-study-assistant/client.js
python -X utf8 -B -m py_compile dsh-study-assistant/extract_docs.py dsh-study-assistant/legacy_migrate.py
node --test --test-isolation=none dsh-study-assistant/test/plugin.test.mjs
```

- JS 语法检查、Python 编译检查：通过。
- Node 测试：**10/10 通过**（0 失败、0 跳过），用时约 0.8 秒。
  - 默认 3 条预命令作用域、标题、提示词。
  - JSON 解析容忍代码围栏；重复知识点、关系端点/类型/自环清理。
  - 预命令校验（两类都必须保留、ID 去重）、提示词拼接、摘要不包含原始全文、错误信息凭据脱敏。
  - 完整 HTTP：保存/校验/恢复预命令 → 文本导入调用假 DSH 模型（验证 provider/model/system/messages）→ 问答调用同一假模型 → 状态持久化 → Origin/Content-Type/空问题拒绝 → 删除资料、清空历史。
  - 二进制 PDF：真实 `gradient_handout.pdf` → 本机 `pypdf` 提取 372 字 → 假模型收到含 “Gradient Descent / negative gradient direction” 的文本 → 返回 3 个结构化态中的测试知识点并落库。
  - 旧库迁移：合成 `legacy-progress.db`（`test/fixtures/`，非真实用户数据）→ 2 份资料、2 KP、1 条先修、2 题，已学习 1、作答 3 次不变；矩阵定义“矩阵是由行和列构成的数表。”、掌握度 0.815、已学习/人工编辑标记保留；脱离题进入独立题库；原文件哈希逐字节相同；备份文件逐字节相同；二次上传幂等；非 SQLite 400；全程 0 次模型调用。
- 本地解析器直接验证：
  - `demo.docx` → `docx-xml`，标题/段落/表格“学习率 | 控制每次更新的步长”保留。
  - `demo.xlsx` → `xlsx-xml`，工作表名/字段/两行知识点保留。
  - `demo.pptx` → `pptx-xml`，幻灯片标题/两行正文保留。
  - `gradient_handout.pdf` → `pypdf-text`，372 字。
  - `scan_doc.pdf` → `pypdf-text+windows-ocr`，`ocr_pages=[1]`；Windows OCR 对合成图识别出正文（“引用”识别为近形字，提示 OCR 需核对）。
- 进程 I/O 加固：`runPython` 改为把 stdout/stderr 重定向到常规文件，再读取并解析，不再依赖 Windows 沙箱可能禁止的匿名管道；超时/输出上限/ENOENT 错误提示保留，临时目录在 `finally` 清理。

## 真实运行窗口验收

1. 通过插件管理停用再启用 `include:dsh-study-assistant`，刷新 DSH 页面后确认加载的是最新宿主代码（`limits` 含 `uploadBytes/dbBytes`，`state` 含 `migrations`）。
2. 页面根地址仍为 DSH 本体；左侧栏在「插件市场」下方显示带书本图标的 **学习档案**，点击后中央直接渲染插件工作台（纸面学术风格），无外部跳转或独立服务。
3. **迁移**：页面用 `DataTransfer` 向「迁移旧学习库」真实文件控件提交 `legacy-progress.db`，界面提示“旧版迁移完成：新增 2 份资料、2 个知识点、2 道题；已学习 1 个，作答记录 3 次已保留。旧数据库未被改动。”，侧栏计数 2 份；打开迁移资料可见「旧版进度 · 已学习 / 未学习」。见 `docs/evidence/02-migrated-legacy.png`。
4. **PDF 导入**：页面向「选择文件」控件提交 `gradient_handout.pdf`，约 8.8 秒后提示“《梯度下降与学习率讲义》提取完成：3 个知识点、2 条显式关系、4 道练习。文件解析方式：pypdf-text。”；`/state` 返回文档名、提取方式、元数据 `{pages:1,processed_pages:1,ocr_pages:[],chars:372,format:'pdf'}`、`originalBytes:20198`、模型 `deepseek-official/deepseek-flash`，不含正文 `rawText`。见 `docs/evidence/03-pdf-imported.png`。
5. **知识图谱**：真实抽取 9 点/7 关系数据的章节泳道图渲染、关系图例、节点选中时右侧显示定义/理解要点；原生 1280 窗口下图谱已改单列布局避免详情面板挤压与残影。见 `docs/evidence/04-knowledge-graph.png`（取自前一轮真实 DSH 模型提取结果）。
6. **资料问答**：真实 DSH 模型根据资料回答“变量作用域是什么？它分为哪两类？”，输出结论/为什么/怎么用，标注引用知识点和“一般性推理/资料不足”；保存为本机问答记录。见 `docs/evidence/05-qa-answer.png`。
7. **预命令**：可编辑/新增/删除/恢复，界面显示 3 条内置预设；截图 `docs/evidence/06-preset-commands.png`。修改即保存并用于下一次请求（自动化与服务端保存/恢复/使用均验证）。

## 清理与边界

- 上述迁移/导入/问答写入的是插件自己的 `app/dsh_study_data`。完成证据采集后清理合成测试数据，交付为空白资料库 + 3 条内置预命令；旧版 `study.db` 源文件未被插件修改。
- 未使用真实用户的 API Key 或不再配置供应商；运行消耗由 DSH 当前会话的模型账户承担。
- OCR 准确度由原图质量与 Windows 语言包决定；对关键术语建议人工核对后使用。
- `app/qa/plugin_tests/inputs/.dsh-study-ocr-*` 是早期失败尝试创建的受限临时目录（DSH 沙箱 ACL 导致无法读取/删除），不参与运行或验收。

## 增量验收：目标校准的四科能力评估与差异化知识图谱（2026-12-22）

### 实现范围

- `ability.js`：四科（数学、物理、英语、人工智能）× 四档的可解释目标画像。每科每档有自己的四维权重、词簇关键词、通过线与描述；每科有独立四维标签、图形颜色/形状/说明。`buildAbilityReport(state, subject)` 依据资料摘要、知识点名称/别名/标签/章节/定义、旧版 `mastery/learned` 能力证据及用户维度自评评分；返回总分、档位、分差、每维得分/权重/覆盖/自评与命中知识点。它不是知识抽取器，也不调用任何外部服务。
- `index.js` 接入 `GET /study-archive/ability`、`POST /study-archive/ability/targets`、`POST /study-archive/ability/ratings`；目标与自评保存在 state，JSON 校验拒绝未知学科/档位/越界自评；旧 state 自动迁移补默认目标与空自评。导入/删除/提取后无需重新配置，评分随资料与进度即时重算。
- `client.js` 增加“能力评估”主标签：四科卡片显示总分、档位、通过线、分差、资料数/去重命中点数；点击学科查看并设置四个目标档位，切换即时重新评分；四维条形得分、公式、覆盖词簇、自评与保存/恢复控件；保留纸面学术风。
- 图谱从所有章节挤在单行泳道改为“四科分带 + 学科专属形状/颜色/图例”的差异化布局：数学蓝圆（定义—定理—推导）、物理赭菱形（模型—规律—守恒）、英语紫圆角方块（词法—语篇—表达）、AI 青绿六边形（基础—模型—工程—前沿）。支持学科筛选、章节顺序、标签自适应换行、选中知识点详情、节点 hover 相邻高亮。纯前端可视化，不引入第三方依赖。

### 自动化

- `node --check ability.js/index.js/client.js`：通过。
- `node --test --test-isolation=none test/plugin.test.mjs test/ability.test.mjs`：**15 tests / 15 pass / 0 fail**（原 10 项全部保持，新 5 项为能力规则）。
- `ability.test.mjs` 覆盖：四科四档结构与权重和=1；材料分类优先级与四科身份；state 目标/自评归一化；同一纯四级证据在 CET-4 与 CET-6 下得分与通过线不同（六级更严格）；自评和掌握证据仅在存在资料证据时影响分数；四档权重各自不同。
- 运行中的宿主经停用/启用 `include:dsh-study-assistant` 重载；确认新 `ability.js` 已被加载（报告含目标/自评、命中点已去重），无新增依赖。

### 真实 DSH 窗口实测（隔离合成样例）

1. 为验证四科，用现有插件接口临时写入 4 份合成样例（calculus / university_physics / cet_reading / ai_foundations，各 4 知识点+1题），不含任何用户资料；验收后已还原备份并删除临时组件文件。备份为原状态：资料 0、默认目标、空自评。
2. 能力评估总览成功显示四科：数学 53（L2 大学数学基础，通过线 65，距线 12）、物理 5（L3 四大力学/考研进阶，通过线 72，距线 67）、英语 68（初始 L2 CET-4，线 65，已达线）、AI 42（L2 机器学习基础，线 68，距线 26）；平均 42。截图 `docs/evidence/07-ability-overview.png`。此时发现证据点在多维重复计数的展示缺陷，已改为按知识点 key 去重。
3. 在英语维度切换到 CET-6 目标后，界面立即显示 `ENG · L3 · 大学英语六级 CET-6`、通过线 72、分数 68→74；另外填入英语 3 个维度自评并保存后（写作表达=4、阅读=3、词汇=4），分数 74→78；通过后端 `GET /state` 独立核对 `ability.targets.english='cet6'`、`ratings.english={lexis:4,reading:3,writing:4}`。注意：样例资料刻意同时包含六级高阶词，因此切换后分数高于四级；同份纯四级证据下六级分数低于四级的严格性由自动化测试单独证明，避免把“换标签”冒充差异化标准。
4. 最终去重后四卡显示“1 份资料 · 4/1/4/3 个命中点”分别对应数学/物理/英语/AI；物理只有 1 个知识点满足其高阶目标词簇，显示如实反映覆盖不足，而不是解析失败。能力评估总分 45，平均 45。
5. 图谱全学科实拍 1280×800：`docs/evidence/08-subject-graph-all.png` 显示数学、物理、英语、AI 四带，不同节点形状和色彩、章节标题、实线/虚线关系均可读；前端 DOM 核对 SVG 为 920×736、学科分带标题与四个筛选 chips（全部16/数学4/物理4/英语4/AI4）。点击“物理”后 SVG 920×280，DOM 中仅余物理带 4 节点，无数学带；截图 `docs/evidence/09-subject-graph-physics.png`。全科/单科切换、标签换行、页面滚动均无产品运行时异常。
6. 还原后再次读取运行中的 `/study-archive/state`：`documents.length=0`、目标为默认（math college / physics college / english cet4 / ai ml）、四科 ratings 均为空；刷新页面显示资料库/能力评估/知识图谱计数 0、平均 0，无错误；shell `plugin.test.mjs` 回归中的真实 DSH 数据未写入。

### 边界

- 能力评估是目标就绪度的可解释估算，不是官方 CET、高考、考研、竞赛或心理测量分数；不声称预测真实考试结果。词簇是通用学科关键词起步集，后续可按教研需要扩展每档词簇与权重。
- 领域分类依赖模型给出的 `subject` 标签（提示词中已要求四科枚举），对历史无标签记录采用有限关键词回退；未知/其他学科计入“其他”不进入四科分子，但可在资料库与知识图谱中查看。若模型标注错误，分类随之变化，这是可解释规则的已知边界。
- 本次四科样例只在运行中用于验收；实际用户资料未被替换、未被上传到任何测试位置。旧桌面/旧 Web 仅作历史归档，已退役入口不作为产品运行，当前实际入口为 DSH 左侧栏“学习档案”。

## 2026-12-22 · 百科式分块、公式推导与 LaTeX 排版

- 新增 `knowledge_catalog.js`：四个大学科 → 固定大分支 → 规范知识条目（含 ID、名称、别名、关键词与适用档位）。提取提示词要求模型只将资料映射到目录条目、合并同一规范条目的多处内容；不再鼓励把每个小名词拆成独立知识点。结构归一化按 `unitId` 写入规范名称、学科、分支、章节、目录关键词，未知条目被丢弃；无 `unitId` 的旧格式继续按名称兼容读取。
- 每个知识点新增规范字段 `unitId / branch / branchId / catalogKeywords / keyFormula / derivation`。`normalizeKeyFormula` 去掉模型常加的 `$…$`/`$$…$$`/`\[…\]` 外壳并限制长度；`normalizeDerivation` 支持字符串数组、换行文本与对象步骤，去掉“第 1 步：/1./①”等重复编号，最多 12 步。默认导入预命令升级为百科提取；旧版内置提示词自动升级为新版，用户手工改过的提示词和自定义命令不动。
- `client.js` 新增安全的 KaTeX 文本渲染器（同源静态资源、无需新依赖），支持行内/独立公式、转义 `\$`、未就绪回退源码、错误不抛出、不启用信任命令；新增核心公式卡与编号推导区块，接入资料库知识点、图谱详情、定义/why/题目解析。`index.js` 提供仅白名单文件的 `/study-archive/assets/*` 本地静态资源。
- 四科合成样例 `docs/samples/encyclopedia-walkthrough.md` 通过真实浏览器文件输入交给运行中的 `deepseek-flash`。返回 5 个规范条目，四科各命中；5 条均有非空核心公式和 5 个推导步骤。页面实测 `window.katex=true`、61 个 KaTeX 节点（13 个独立公式）、5 个公式卡、5 个推导区、0 个 KaTeX 错误；截图 `10-formula-derivation.png`。
- 真实模型返回 3 条有依据的跨学科/内部关系（数学→AI 先修、数学→物理关联、AI→AI 先修）。修复图谱按文档级学科限制端点而丢弃跨学科关系的问题：先按规范名称消歧，再按各自知识点学科绘线。全学科图谱显示 3 条关系，单看 AI 时保留内部先修连线；截图 `11-encyclopedia-graph.png`。
- `ability.js` 的词簇匹配在名称/定义/why/标签之外纳入分支、目录 ID、核心公式、推导与目录关键词，让新规范条目仍能进入四科覆盖评分；运行时新样例四科均有证据得分，截图 `12-ability-canonical.png`。目标档位、权重、通过线与自评计算未改变。
- 回归：`node --check index.js client.js ability.js` 全部通过；`node --test --test-isolation=none test/plugin.test.mjs test/ability.test.mjs` **18/18 通过**（新增百科规范归一、旧提示词升级保护、KaTeX 资源与目录 HTTP 三项，原 15 项全部保留）。
- 验收后将 `/study-archive/state` 初始化回空资料库（测试状态仅含本轮唯一合成样例，删除后重新读取为空），本轮合成证据未混入产品数据。插件仍通过左侧“学习档案”进入，不新增 API Key/供应商设置。

## 2026-12-22 · 最终增量：公式修复、原书定位、知识点专属练习、练习证据评分

> 本节取代上文“能力评估按词簇覆盖与自评计分”的旧口径。最终版中，上传资料与自评**不再贡献任何分数**；资料只用于组织知识点和诊断主题覆盖。

### 1. 公式与学术排版

- `normalizeDerivation` 去除模型返回的“第 1 步：/Step 1”等序号，界面只保留一套编号；旧缓存显示也兼容去除。KaTeX 渲染覆盖公式卡、编号推导、摘要、定义、why、标签、题干、参考答案与解析；本地同源 `vendor/katex` 资源不依赖 CDN。
- 合成四科样例实际由 `deepseek-flash` 生成 5 个规范知识点、3 条关系、8 道题；浏览器实测 `window.katex=true`、61 个 `.katex` 节点、13 个独立公式、5 个公式卡、5 个推导区、**0 个 KaTeX 错误**。证据：`docs/evidence/10-formula-derivation.png`、`15-longfile-formula.png`。
- 长讲义复验：约 26,382 字符的 `long-calculus-handbook.md` 分 3 片并发读取，全部成功（目标 9,000 字符、重叠 450、并发 3，约 153 秒），得到 10 个规范知识点、10 条关系、6 道专属练习；每个知识点都有核心公式与 3–5 步推导。见 `13-longfile-progress.png`、`14-longfile-complete.png`。

### 2. 快速定位知识点与原书内容

- 工作台右上角常驻「⌕ 定位知识点」，支持 `Ctrl+K`；按名称/别名/章节/原文术语快速调用知识点并跳转到对应讲解与专属练习。`GET /study-archive/locator` 返回匹配条目、资料与出处片段。
- 知识抽取保留来源页/段位置（`sourceRefs/locator`）；解析 PDF 保留 `[第 N 页]`，文本与 Office 按段定位。资料库的「重新精读 · 升级结构」可为旧资料重新生成规范结构、公式推导、教材习题绑定及原文位置；不删除资料、不改写旧库。
- 真实旧讲义迁移后可见 `SOURCE PAGE 29 / 原书第 29 页` 等原文摘录与定位标签；演示合成教材的题目可点「⇩ 定位原出处」查看页码/原文。

### 3. 专属练习与教材习题

- 新增独立主标签「专属练习」：按资料与规范知识点列出题目、标准答案/解析、来源、原书出处和建议练习维度。优先保留并绑定资料中已有课后练习/例题，其次使用模型随知识点生成的专属题，不足时提供明确的自动练习并标注。
- 提取提示词与结构归一化要求每个规范知识点有对应练习；服务 `POST /study-archive/practice/attempt` 记录首次真实作答（`correct`、耗时、维度），重复提交不重复计分，错题也保留为学习证据。
- 真实旧题库的 6 道教材题全部可显示并作答；历史题没有显式 `abilityDimension` 时按「概念/方法/推理/应用」轮换分配主维度，旧资料仅剩单一知识点时未绑定 `pointId` 的题也自动归入该点。实际页面见 `15-practice-after-real-attempt.png`。

### 4. 能力评估（练习证据口径）

- 四科（数学/物理/英语/人工智能）各 4 个目标档位仍有各自的维度权重、诊断词簇与通过线；切换目标只改变口径与阈值。
- **单题只计一个主维度**：`DIMENSION_IDS` 四科各自四维（如数学：概念理解/方法运算/推理证明/建模应用；英语：词汇语法/阅读理解/写作表达/听说译用），模型可用 `abilityDimension` 指定，缺省依规范知识点与题型轮换。
- **维度分 = 100 × 该维度首次作答答对次数 ÷ 该维度首次作答总次数**；无作答为 0。该科总分为四维加权和，同时显示练习次数、答对次数、正确率与通过线分差。上传资料、知识点数与自评不计分；评估对象明确标注是练习证据画像，不等同官方考试或心理测量结论。
- 真实旧资料窗口验证：原始状态 0 练习 → 0 分；作答第一道（概念理解主维度）正确后，实际报告数学 **25 分**：概念理解 100/100、其余 3 维各 0 分；总体平均分 6（25÷4 四舍五入）。测试提交只发生在隔离验收数据与临时验证中；最终已从原始备份恢复真实数据，`attempts=0`、各科分数回到 0，保留用户的原始资料与 6 道教材题，未删除或替换个人资料。证据：`16-ability-evidence-by-dimension.png`、`17-ability-after-one-attempt.png`（验收中的作答态，非最终用户数据）。

### 5. 最终自动化与交付

- `node --check index.js client.js ability.js study_model.js knowledge_catalog.js` 通过；Python 编译检查通过。
- `node --test --test-isolation=none test/*.test.mjs`：**24 tests / 24 pass / 0 fail**。其中 `ability.test.mjs` 5 项（同证据 CET-6 更严格、练习证据单维隔离与加权、四科四档结构等）；`plugin.test.mjs` 15 项（目录/公式/旧资料兼容/专属练习绑定/HTTP 端点/KaTeX 资源/解析/迁移等）；`largefile.test.mjs` 4 项（分块不丢正文、并发、失败片段、跨片关系）。
- 运行中 DSH 通过停用→启用 `include:dsh-study-assistant` 加载最新代码；左侧栏「学习档案」可用；本节验收结束时真实数据为原书迁移后的 1 份资料/1 个规范知识点/6 道教材题，`app/dsh_study_data/state.json` 已还原为 54,634 字节（SHA-256 `E3CC46ED…48AF`），无验收作答。临时备份目录、临时测试日志与合成后台服务均已清理。该 1 点状态是真实 PDF 最终重抽前的基线，后续以最终复验为准。
- 图像索引：`docs/evidence/15-practice-after-real-attempt.png`（真实专属练习），`16-ability-evidence-by-dimension.png`（练习证据评分），`10-formula-derivation.png`、`15-longfile-formula.png`（公式），`13-longfile-progress.png`、`14-longfile-complete.png`（长文件）。

## 2026-12-22 22:02 · 阶段复验：前 32 页真实 PDF 重抽与图谱可读性（已被全本修复取代）

- 保留真实资料：先用运行中插件对真实微积分 PDF 调用 `POST /study-archive/documents/reextract`（不是导入合成文件）。重抽前备份为 `app/build/before_final_pdf_reextract_20261222_2201.json`（54,634 字节，SHA-256 `E3CC46ED863F419AC00A8B788B4D800C5550774FC3FDC56A4F9671E451CB48AF`）；结果成功写回，`deepseek-official / deepseek-flash` 耗时约 75 秒。
- 重抽结果《无穷级数与幂级数》，仍只有原来的 1 份真实资料、0 次作答；`app/dsh_study_data/state.json` 最终约 **91,098 字节**（SHA-256 前 16 位 `d540d47a4546bb09`）。4 个规范点全部是 `math.calculus.series.*`：常数项级数的概念、性质与基本判别；正项级数的审敛法；交错级数与任意项级数；幂级数的收敛半径、收敛域与和函数。各点有独立的核心公式、3–6 步推导、why/tags、原书 `sourceAnchors.pages`（页码+摘录+匹配词）。
- 4 条显式关系：常数项→正项（先修）、正项→交错（先修）、正项→幂级数（关联）、交错→幂级数（先修）；每条带原书依据句。15 道题分布 2/5/3/5 道，含单选/判断/填空/简答及解析、主维度、`pointId`；4 道 `textbook-exercise` 带 `sourcePage/sourceQuote`（p18、p20、p25、p29）。
- 浏览器重载后实际页显示：1 份资料、专属练习 0、能力评估 0（无作答）、知识图谱 4 个知识点/4 条关系、问答 0、预命令 3；资料页有“4 个知识点 · 15 题”，题卡公式正常渲染。
- 发现并修复真实图谱排版：原先同一章节 `数学 / 微积分` 的 4 个点落入 2×2 子格，节点间连线穿过名称、长标签在窄列中挤压。`layoutGraph` 现在对 2–4 点章节用单行全宽排布；标签换行优先在中文标点断开并放宽到 20 字；同一行节点间的有向/无向关系绘制为上方弧形路径（让开下方标题），同时取消空白阶段的最小固定高度。浏览器实测 SVG 920×280：节点标签包围盒 x 范围 45–221、306–396、513–625、698–876，互不重叠；绘制 3 条先修 + 1 条关联弧形路径，无运行时报错。截图 `docs/evidence/18-real-graph-after-layout.png`。
- 验收后复核：`node --check dsh-study-assistant/client.js` 通过；`node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs` **24/24 通过**；真实最终状态无测试作答、无合成文档。面板文字明确：评估只按练习首次作答，上传资料/自评不计分（开放题核对参考答案后的答对/答错选择作为真实练习证据计分）。

## 2026-12-22 22:37 · 全本 OCR 修复：277 页扫描微积分教材

### 根因与修复

- 上述 22:02 复验只得到 4 个级数知识点，不是模型漏读，而是原文缺失：真实 PDF 是 277 页纯扫描教材，`extract_docs.py` 曾把 `MAX_OCR_PAGES` 限制为 32，前端提示“OCR 仅处理前 32 页”，后续章节课本内容从未交给模型。
- 将解析上限改为 `MAX_OCR_PAGES=360`、`MAX_PDF_PAGES=1000`：逐页先取文字层，仅对有效字符不足 24 的页调用 Windows OCR；到安全上限才截断。对本次原书识别并读入 **277 页、178,253 字符**，`truncated=false`、`warnings=[]`，原文件未改。
- `knowledge_catalog.js` 升为 `2026.12.encyclopedia.3`：扩充/细分高数下册相关规范单元（常数项/正项/交错/幂级数/函数展开/近似与欧拉/Fourier/反常积分/Γ函数；多元函数概念、极限连续、偏导全微分、复合隐函数、极值、几何应用；二重/三重/重积分应用；第一/二类曲线、Green、第一/二类曲面、Gauss/Stokes/场论；空间向量、平面直线、曲面曲线）。保留旧 unitId 的兼容读取/加权规则。
- `extractLongStructured` 已具备完整长文 map-reduce，本次真实内容按 9,000 字符目标、450 重叠、并发 3 切成 22 窗，窗口重试及汇总无失败。修复读取端并未引入新 API 或独立模型配置，抽取仍走 `deepseek-official / deepseek-flash`。
- 真实全本的知识图谱初次呈现 27 点按宽泛 subfield 分组为 2 章，且密集标签互压。`client.js` 的 `layoutGraph` 改为按实际 `chapter` 分块（最多 5 列；多行章内用折行/提高行距）、标签优先在分隔符/中文标点处换行并遵守最大宽度，叶括注优先不拆。关系归一化改为先收集再删自环/重复与环路：本次模型结果有 27 条，清理 2 条形成循环的“先修”边后保留 25 条，新增回归断言先修子图无环。

### 真实全本结果（`app/dsh_study_data/state.json`）

- 最终状态大小 **709,240 字节**，SHA-256 `94177cf8b5afce760a1ae807321239e668cb7bd3701a175cac93c74b14d882f5`；保留用户原资料 1 份、零合成文档、零作答记录（`attempts.length=0`）。资料标题模型归为《微积分下册：级数、空间解析几何与多元积分》，`catalogVersion=2026.12.encyclopedia.3`。
- 解析 metadata：`{pages:277, processed_pages:276, ocr_pages:[1,…,277], truncated:false, chars:178253, format:'pdf'}`；窗口记录约 770 秒、22/22 成功。无截断/无 OCR 失败警告。（第 258 页起为答案/附录，模型按正文与参考答案使用已在提示词范围内。）
- **27 个规范知识点**：全部是 `math.*` 目录单元；逐章 第6章无穷级数 9、第7章向量与空间解析几何 3、第8章多元函数微分学 5、第9章重积分 3、第10章曲线曲面积分与场论 7。每点有定义、非空核心公式、4–5 步编号推导、why/标签与 `sourceAnchors` 原书页/摘录/匹配词。
- **25 条显式关系**：先修 12、关联 10、易混 2、包含 1；全部有 evidence，无自环、无重复 `(from,to,type)`。关系清理只删模型给出的错误/循环先修边，不改变用户作答证据。
- **114 道专属练习**：单选 56、简答 27、判断 20、填空 11；教材习题 43、模型生成 71；83 题带原书页码/引文，全部有参考答案与解析、主维度、pointId，0 个占位解析。维度分布：概念 37、方法 43、推理 22、应用 12；每点 1–8 题。
- 浏览器窗口（1280×800，DSH 实际页面）显示资料 1、专属练习 0（尚无作答）、能力评估 0、知识图谱 27、问答 0、预命令 3；成功提示写明“27 个知识点、27 条显式关系、114 道专属练习，长资料分块精读 22/22 成功，所有原书页码摘录/LaTeX公式与能力口径已按新结构更新”。截图 `docs/evidence/19-full-ocr-library.png`、`20-full-ocr-graph-top.png`、`21-full-ocr-graph-bottom.png`。
- 图谱最终 SVG 结构真实显示 5 章分区：第 6/7/8 章在上排，第 9/10 章在下排，27 节点全部在画布内；标签两行且彼此不重叠，显式关系弧线/箭头及学科图例保留。底部目检截图包含第 9/10 章全部节点。

### 最终自动化

- `node --check dsh-study-assistant/index.js`、`client.js`、`knowledge_catalog.js` 通过。
- `node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs`：**26 tests / 26 pass / 0 fail / 0 skipped**。新增：真实七类微积分/几何规范单元必须保留各自章节（防止再次被挤进 2 个大类）；结构化关系先修图必须无环。原有 24 项全部保持通过。
- `extract_docs.py` 已 `py_compile`；长文/评分/迁移/KaTeX等核心行为未回归。测试与截图过程未写回真实作答；最终状态保持 0 attempts。

### 已知边界

- 全本已读入并覆盖教材五章，但 OCR 对扫描公式、上下标、个别近形字仍可能误读；模型生成的定义/推导也可能需要人工核验。每点的来源锚点保留原书页码/摘录，适合回查；不把 OCR 文本或生成公式声称为逐字无误的官方电子版。
- 只支持有可读扫描件的 PDF；若后续教材远超 1,000 页或扫描页超过 360，安全上限仍会截断并明确 warning，应拆分后再导入。公式图片的 OCR 噪声属于已知输入质量限制。

## 2026-12-23 00:00 · 英语独立学习路径、先选学科与每日背诵检测

### 需求与实现

- **先选学科：** 资料库默认显示四科学科卡（数学、物理、英语、人工智能），每卡显示资料/知识点或英语词量；点击学科后才呈现该科资料内容，并可随时切换或返回全部学科。专属练习默认显示“今天要练哪一科？”，选中后才进入对应训练；英语练习另有「题库专项练习 / 每日单词检测」切换。没有英语资料时明确提示“暂无英语资料；导入单词书或题库后会自动分流”。
- **导入本地分流：** `english.js` 的 `detectEnglishMaterial` 结合文件名提示与内容证据，在调用模型前判定 `wordbook` 或 `qbank`；识别成功时设置 `subject=english`、`commandId=english-local`，不消耗 DSH 模型调用。修复了首轮短词表（3 个带音标/词性/中文释义的词条）因词数低于阈值而落入普通模型抽取的问题：≤12 行的短文本中至少 2 个显式词条且占比至少 50% 也判为单词书；长英文文章仍不会因零散单词被误分流。
- **单词书：** 以普通词汇卡片呈现，只保留单词、音标、词性、中文释义和例句（若原文提供），不再生成“定义→定理→推导”逻辑图谱。导入后直接进入英语词书视图；英语筛选的知识图谱显示为单词书，不再绘制逻辑关系节点。
- **两种排版：** A–Z 顺序按首字母分段展示；随机排版按持久化 seed 打乱，点「重新打乱」换新 seed 并立即重排。两种状态均不改变词条本身。
- **每日背诵与检测：** 英语词书页提供选书、每次词量（1–该书词量，最多 100）、出词方式（随机抽取 / 按词序依次生成）与「生成今日检测」。当日清单持久化在 `state.english.sessions`；随机模式不放回抽取，顺序模式按持久化 `cursor` 推进到下一组；显示「今日清单 N 词 / 随机抽取或顺序生成 / 已检测 x/N / 记住 r / 待复习 w」。点「显示释义并自测」才展开答案，之后标记“记住了”或“还没记住·再复习”，结果写入 `seenKeys / reviewKeys`；重新进入页面仍恢复上次选书、数量、方式和当日清单。
- **英语题库：** 导入题库自动进入专项练习；按专项（如词汇辨析、语法结构、翻译表达、综合练习）筛选。单选题选项点击即判并锁定，显示参考答案与解析；填空/简答题可先核对参考答案再自评。英语作答记录在 `state.english.attempts`，不写入知识点能力维度，不抬高四科能力总分；题库题也不作为逻辑知识点出图谱。

### 运行中窗口验收（使用合成英语样例；验收后已还原真实状态）

- 以临时合成样态验证了 1 本词书（16 词）和 1 个题库（5 题，3 个专项）。首页英语卡正确汇总“词书1本（16词）·题库1个（5题）”；资料库英语页只显示词书/题库及英语词卡，不再混入数学知识树。
- 真实文件控件上传隔离短词书 `e2e-english-words.txt`（3词、无文件名提示）：状态记录 `subject=english`、`materialType=wordbook`、`commandId=english-local`、`words=3`、`points=0`；真实上传隔离题库 `e2e-bank.txt`（3题、含选项/答案/解析）：状态记录 `materialType=qbank`、`questions=3`，界面自动切到英语题库并显示成功提示。
- 每日检测在真实窗口生成 10 词随机清单，首词揭示音标/词性/释义后标记“还没记住”，计数变为已检测 1/10、待复习 1；改为顺序生成 4 词后显示 apple / balance / strategy / ability，模式与数量在切换后保持。随机词书排版两次呈现不同顺序（effort/develop/balance… → strategy/balance/opportunity…），点 A–Z 后按 A、B、C… 分组恢复；KB/Markdown 中的音标及中文均正常渲染。
- 英语题库专项作答 1 题：点击正确选项后显示“已记录英语作答：答对”、进度“1 次作答 · 答对 1 次 · 1 个可学知识点”等英语侧反馈，解析显示；四科能力评估仍为 **0**，顶部「练习」仅计英语练习 1 次，知识点练习仍为 0。由此验证英语作答与知识点能力评分隔离。
- 证据目录 `docs/evidence/english/`：`01-english-library.png`（英语分流后的资料页）、`02-daily-sequential-session-restored.png`（顺序模式与数量恢复）、`03-wordbook-random-shuffled.png`（随机无逻辑卡片排版）、`04-wordbook-az-ordered.png`（A–Z 分段）、`05-practice-subject-first-english-bank.png`（先选科+英语题库）、`06-english-bank-answered-explanation.png`（英语作答与解析）、`07-daily-word-revealed.png`（揭示释义自测）、`08-browser-upload-qbank-auto-practice.png`（真实上传后自动进入题库练习）、`09-english-attempt-separate-from-ability.png`（英语作答后能力仍 0）、`10-final-restored-original-data.png`（恢复后首页）、`11-english-graph-is-wordbook-daily.png`（知识图谱选英语即为单词书+每日检测）。均为合成验收态截图，不是用户真实英语资料。

### 自动化与数据恢复

- `node --check dsh-study-assistant/index.js`、`client.js`、`english.js` 通过；`node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs`：**29 tests / 29 pass / 0 fail**。
- `test/plugin.test.mjs` 新增英语用例覆盖：①本地词书导入、排版偏好持久化（A–Z/随机）、每日顺序与随机生成、未记住词进入复习并在下次随机清单中优先、数量上限校验；②题库本地识别、专项分类、作答只写英语记录而不写知识点能力；③3 行短词表本地识别且 `env.calls.length === 0`。
- 验收后已将 `app/dsh_study_data/state.json` 从 `app/qa/study_state_before_english.json` 原样恢复，两份备份/最终 SHA-256 均为 `77bde11a1e76d5604b07685dc110d3e37a47e48069d5f74770d6aea80720e3c9`。最终真实状态：**3 份数学资料、40 个知识点、284 道题、0 条作答，无英语测试资料或背诵记录**。未改动用户原始 PDF 或已有学习数据。

### 已知边界

- 本次验收的英语词书/题库为合成样例；真实用户如导入特别不规则的长篇词表或非标准题库版式，识别器会优先依据显式词条或题目结构，无法确定时仍保留原有的普通资料模型提取通道（非英语模式）。后续可按用户真实词书/题库格式继续补充解析模式。
- 每日检测是背诵清单和自测记录（记住/待复习），不是语音发音评分；音标按输入文本展示，没有音标数据时显示“暂无音标”。随机模式的每日清单当日保持稳定，点「生成今日检测」才生成新清单；顺序模式每生成一次推进游标，到末尾自动循环。

## 2026-12-23 00:35 · 真实扫描词书碎片修复与自检

### 现象、根因与范围

- 用户在真实界面导入扫描 PDF 词书并生成每日检测后，卡片出现 `#01 li`、释义 `e; p; d` 等碎片。旧词书共 6,768 条，混入大量目录/索引词头；原始 OCR 全文 267,549 字符、含 984 页来源标记，问题发生在本地文本解析，不是 DSH 模型生成了错误逻辑点，也无需重新 OCR。
- 根因在 `english.js` 的通用 `WORD_LINE_RE`：对于没有词性/释义标记的纯英文索引行发生回溯，例如 `lifetime` 被拆成词 `lifetim` + 释义 `e`。原 `POS_PREFIX_RE` 还缺少 `a.`、`ad.`，且不支持同行音标词典的多行音标、词头变体、跨页注记/附录边界。

### 修复与自动化

- `parseWordbook` 新增带同行音标的独立词典解析路径，旧表格/分隔词表与题库解析保持。词典解析会：保留多读音/跨行音标；拼接跨行、跨页的中文释义；归一词头变体 `catalog(ue)`/`fulfil(l)`/`systematic(al)`；提取 `gram` 的 `(＝gramme)` 前缀词性与释义；忽略 `[第 N 页]` 与章节标题；在附录、索引或 `［记］/［考］/注意：` 等注记处停止，防止后续行污染当前词条；`a./ad.` 词性保留；重复词条按完整度合并。`parseWordLine` 对纯英文索引行直接返回空，不再生成回退拆字项。书名去掉 `▪ …` 来源串和 `z-library` 尾注。
- **真实原文解析前后：** 6,768 碎片 → **2,671 条**完整词条（原始候选 2,676 条，合并 5 个重复）；合法词头最长正常、抽查缺音标/词性/空释义 **0**，最长释义 82 字；`witness` 不再吞入后续 advertisement/章节文本，`advertisement` 双音标、`catalog`、`systematic`、`telecommunication`/`sue` 分条、`focus` 跨页释义合并、`process` 多义合并、`gram` 正常。词语“li/e”这类来自索引碎片的问题在该书解析结果中消失（正常单词仍可能释义为一个汉字，如“电/碳”）。
- `test/plugin.test.mjs` 导入 `parseWordbook`，新增两项用例：①合成扫描词书摘录覆盖多行/双音标、变体括号、跨页、多读音词性、章节与注记、附录/索引不污染，并断言标题清理；②无标注释义索引 `lifetime/leisure/vitamin/zone` 零输出。2026-12-23 00:35 复跑 `node --check english.js`、`node --check test/plugin.test.mjs` 与 `node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs`：**31 tests / 31 pass / 0 fail / 0 skipped**（前轮 29 项全部保持通过；第30、31项为本次扫描词典/索引回归）。

### 真实数据原地修复与 UI 复验

- 修改前把真实 `app/dsh_study_data/state.json` 留档到 `app/qa/study_state_before_wordbook_fix.json`（SHA-256 `ed44acfaa7006f07f0f7f170af14b80cfb25c02268b24489c3f92fe19ea326ca`），仅作损坏取证。随后直接对 state 中真实词书的 `rawText` 重新运行解析，不重新 OCR、不触碰 PDF 原文件，也未走合成模型输出。
- 真实英语资料 id `105323dd-5ea1-4fe4-baec-24ba0b6d1548`：标题清理为《四级词汇词根+联想记忆法（便携版）》；`words` 由 6,768 改为 2,671，`extraction.metadata.itemCount` 改为 2,671，保留 `rawText`、来源/页数 metadata 和原文件。用户此前仅生成过每日检测随机清单（10 个都是坏词，0 次检测/标记），故重建当日随机 10 词：`skillful, shelter, weaken, worthy, click, voltage, honey, disposal, cheerful, convenience`；`attempts` 仍为空，排版偏好仍为 A–Z、随机 seed 保持不变，未改写数学资料或学习进度。
- **最终真实状态**：4 份资料（3 份数学 + 1 份真实英语词书）；数学仍 40 个知识点、284 道题；英语词书 2,671 词、题 0；`english.attempts=[]`。最终 `app/dsh_study_data/state.json` SHA-256 `10c211b1fa128dbdb338d44d6d2ceb2910aa01ad5032299f5993feb8b284db54`。验收未向真实状态写入测试题或截图用合成文档；与早先 `study_state_before_english.json` 的 3 资料备份不同，最终应保留修复后的词书。
- **实际 DSH 窗口复验：** 重新加载侧栏「学习档案」→首页显示 4 份资料；英语卡显示 2,671 个单词（1 份英语词书、0 题库）；进入英语后显示干净书名和 2,671 词条。每日区显示 10 个正确单词，点击第一词「显示释义并自测」展示 `skillful`、音标 `ˈskilfəl`、`a. 灵巧的，娴熟的`，无 `li/e; p; d`。截图 `docs/evidence/english/12-real-scanned-wordbook-repaired.png`（1280×800，来自正在运行的真实插件页面）。

### 已知边界

- 扫描版辞书的 OCR 公式符号/音标可能有识别误差，本修复不重刻 OCR，原文字段保留用于核对；特殊版式如词条与释义不在同一行、仍由原有表格/分隔/通用资料流程处理。若用户之后重新上传同一原始 PDF，会走新解析器，无需手工修复。

## 2026-12-23 00:50 · 能力评估收紧：Wilson 95% 置信下界 + 知识面门槛

### 需求与结论

- 用户 m07322 指出：只答对四道最开始的题就被判“能力好/达到目标档位”过于宽松。实现阶段独立复核真实状态：数学 4 次首次作答全对，但全部落在同一个知识点；旧公式给原始加权正确率 75 分及 `achieved`，确实高估了整体能力。本次已升级为偏保守的目标就绪度评分，真实数据只读验算，未改写用户作答/资料。
- **口径声明：** 本节取代此前“维度分 = 100 × 首次正确率”“仅加权正确率即可达标”的旧口径（含旧截图 07/12/16/17 的历史报告数值）；权重、目标档位、每题单一主要维度、同题最早作答、上传/自评不计分、英语题库与四科隔离均保持。

### 算法（`ability.js`, `RUBRIC_VERSION=2026.12.2`）

1. 每个维度只统计该维度首次真实作答：`accuracy = correct / total`，无作答维度分 0。
2. **统计保守性：** 维度分 `score = round(100 × WilsonLowerBound(correct,total,z=1.96))`。`accuracy`/`mastery` 仍保留为原始正确率百分数用于解释，但不再作为大号得分。单题 1/1 下界仅 20.65 分，2/2 为 34.24 分；更多稳定证据才逐步上升（6/6≈60.97，8/8≈67.56）。
3. **知识面广度：** 按学科统计已作答的不同 `pointKey` 数；目标档 L1–L4 的覆盖门槛 `breadthTarget` 分别为 4 / 8 / 10 / 12。`breadthFactor = min(1, √(已覆盖不同知识点数 / breadthTarget))`；`score = round(lowerBoundScore × breadthFactor)`，其中 `lowerBoundScore = round(Σ 100×WilsonLowerBound×目标权重)`。
4. **允许判达标的双门槛：** `evidenceSufficient = 有作答 && 作答次数 ≥ breadthTarget && 覆盖不同知识点数 ≥ breadthTarget`。若不足，等级固定为 `limited`（证据尚少），即使分数越过通过线也不显示“已达线/达标”；达到门槛后按分数与通过线：≥通过线 achieved，≥80%通过线 near，否则 building。返回字段新增 `rawScore / lowerBoundScore / breadthTarget / breadthFactor / evidenceSufficient / accuracy / lowerBound`，`assessment.scale='conservative-practice-evidence'`。
5. 内容仍只决定“可学地图”与知识点归属，不赋分；自评只作反思。没有引入题目难度模型：当前真实记录不含难度标签，因此通过统计置信度与知识覆盖面控制早期高估，而不虚构“题目难度分”。

### 真实数据验算（只读，不写入测试作答）

- 真实状态：4 份资料（3 数学 + 1 真实英语词书），数学 40 个知识点 / 284 题，英语词书 2,671 词；数学 4 次首次作答全对且只覆盖 1 个知识点。
- 旧口径：数学 L2 得分 75，错误显示已达线。新口径：`rawScore=75`（仅作对照）→ `lowerBoundScore=19` → `breadthFactor=35%` → **7 分**；`breadthTarget=8`、`evidencePointCount=1`、`evidenceSufficient=false`，等级 `limited` “证据尚少”，距通过线 58；四个维度：概念 34（2/2 原始 100%）、方法 21（1/1 原始 100%）、推理 21（1/1 原始 100%）、应用 0（0/0）。总体平均分 2，达标科数 0，总作答仍 4。
- 真实窗口（DSH 侧栏「学习档案」→「能力评估」，1280×800）已重新载入并实拍：顶部平均分 2；数学卡显示 7/100、“证据尚少”、4 次练习答对 4 次原始正确率 100% 但只覆盖 1/8 个知识点，MATH.L2 不再显示已达线；展开区明确列出 `原始加权正确率折算 75 分 → 95% 保守下界 19 分 × 知识面覆盖 35% = 7 分` 及“证据尚少：已作答4次（答对4），只覆盖1/8个知识点，暂不判定达标”；维度卡均标明实际练习作答、首次正确率与保守得分。证据截图 `docs/evidence/ability-strict/01-readiness-7-evidence-insufficient.png`、`02-wilson-breadth-and-dimensions.png`。

### 自动化回归

- `node --check dsh-study-assistant/client.js`、`ability.js` 通过；`node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs`：**33 tests / 33 pass / 0 fail / 0 skipped**。
- 新增/更新覆盖率：真实形态 fixture 的四题同点 raw75→lower19→breadth35→score7，`grade=limited`、`achievedCount=0`；全部四维原始 100% 但每维仅 1–2 次时维度分 34/21/21/0；广泛持续证据 24 题覆盖8点→61分证据充分但仅 near（未过65）；32题覆盖8点→68 achieved；32题只刷1点→24 limited；CET4/CET6 旧英语证据 fixture 新保守总分为 14/13（原始加权80/85），两者仍体现目标权重/通过线差异且均不因小样本判优；百科导入 in-place 回归的 rightMath 由旧25/维度100 更新为 total3、维度21、raw25、lowerBound5、breadth50、limited。没有弱化任何原有维度隔离、首次作答或资料不赋分断言。

### 状态与范围

- 本次只在 `ability.js`、`client.js`、`test/ability.test.mjs`、`test/plugin.test.mjs`、`README.md`、`docs/ACCEPTANCE.md` 及新截图目录修改；测试全在隔离 fixture 中运行，未向真实状态写入任何内容。最终真实 `app/dsh_study_data/state.json` SHA-256 `a8bfa5275cead5fcd44784f1f588c2d74ac71d34490fc0d732784bda58148f66`（4份资料，含修复后的真实词书）。此前词书修复的 `study_state_before_wordbook_fix.json` 是损坏取证备份，不应恢复覆盖当前修复态。

## 2026-12-23 01:25 · 英语四级真题册：去听力、原文复现与答案隔离

### 用户反馈与根因

- 用户导入真实《大学英语四级历年真题及详解（2017.6–2019.12）》后反馈三点：笔试真题不应再生成没有音源的听力题；做题时看不到完整原文（尤其选词填空、匹配、仔细阅读）；担心答案出现在题目展示里。核对真实状态：原导入把 OCR 混排的真题切片按普通题库逐题解析，导致选项/原文/答案/解析混杂，且混入听力题；这是真题册排版未被结构化识别，不是资料缺失。
- 原始状态与备份：导入后 live 有 5 份资料，English 为 1 真实词书 + 1 真题册；修复前真题册 2017 条（含英文词表等被误认的片段），rawText 约 431,999 字符。随后完整 OCR 日志补全为 742,289 字符、224 页；修复前备份 `app/qa/study_state_before_exam_fix.json` 保留损坏取证，不应恢复。

### 解析与内容

- 新增 `exam_bank.js`，仅在 `english.js` 的 `isCetExamBooklet` 判定为 CET 历年真题册时启用；取 2017.06 至 2019.12 的 18 套试卷，忽略听力（包括 `Listening Comprehension` 下的短篇/长对话/篇章及听力答案），保留 **写作 18、选词填空 180、长篇阅读 180、仔细阅读 180、翻译 18，共 576 题**。事实可复核：18×32。
- 段落结构归一化为 `q1…q576`：`examKey`（2017.06-1 等）、标题、题型、原文标题/`passageId`/`passage`、题干、选项（`[{key,text}]`）、`answerKeys`、`answerRaw`、`answer`、`explanation`、`renderMode`（需要选词/匹配的 `dropdown` 或单选/开放）。选词填空保留十个空和完整 A–O 词库；长篇匹配保留标题和 A–P 段落再列 10 条陈述；两篇仔细阅读分别共享原文；写作/翻译保留完整 prompts。
- **答案隔离：** 展示字段只包括题干、原文、无标记选项与提示，不包含 `answerKeys/answerRaw/answer/explanation`；组件仅在首次作答/核对后渲染参考答案与解析。选词填空原文保留空位与全词库，不按答案位置标注；长篇匹配的段落下拉 A–P 为固定选项。独立审计对 576 题逐题核对 `issues=[]`：显示字段无“参考答案/故选/【答案与解析】/【全文翻译】”或答案/解析前 24 字重合；无 `[第 N 页]` 残留；540 客观题均有有效选项/answerKeys/answer；36 开放题 answer/explanation 非空；72 个独立阅读原文，540 题带原文或词库。
- **OCR 清理：** 解析先抓取 `Part III Reading Comprehension` 等正文，遇到答案/翻译角标截断；去除题末/解析内嵌页码脚标与页眉噪声；针对 2018.06 三套选词词库原低清 OCR 丢失，按高清页面复核词表写入解析器并给出明确 warning；2019.12-3 第 33 空由题号修复。最终 warning 4 条（3 条高清核对词库，1 条空位修复），无模型生成原文。

### 界面实测与交互

- `client.js` 的 `EnglishBankPanel` 对真题册切换为试卷式 UI：标题、18 套、已答数量、题型 chips；切换试卷/题型；共享 `EnglishPassage` 原文后紧跟同组题目。选词/匹配为下拉提交，阅读为单选提交，写作/翻译为输入→核对参考答案→自评；所有反馈先有“已作答/提交本题”再显示答案与解析，提交后显示颜色/状态。
- 1280×800 实际 DSH 侧栏窗口：先选学科→英语（"题库专项（576题）· 单词书（2671词）· 每日检测"）→真题题库（18套，已作答0/576）；选词填空10显示 `(26)–(35)` 十个空、原文556+字及 A–O（A arrived … O test）；`#eq-select-q2` 选 `I. relatively` 后提交，出现“已记录首次作答：答对。”、REFERENCE `I. relatively` 与中文解析，state `english.attempts` 增加 q2 correct。长篇阅读10显示全文 A–P 段落、题36–45 下拉；q12 选 H 正确后出现“H. 段落 H”与 H段解析并落 state。测试仅写临时尝试，随后恢复最终无作答状态。
- 作答详情仍只存 `english.attempts`，不修改四科知识点能力分；不恢复旧的宽松得分，能力评估仍为保守下界（真实数学 7 分“证据尚少”）。
- 截图：`docs/evidence/exam/01-exam-center.png`、`02-cloze-before-submit.png`、`03-cloze-selected-before-submit.png`、`04-cloze-after-submit.png`、`05-matching-passage.png`、`06-matching-statements-before-submit.png`、`07-matching-after-submit.png`、`08-final-restored.png`。均为实际插件页面，1280×800。

### 自动化与最终状态

- `exam_bank.test.mjs` 新增 3 项：完整合成真题样张解析（去听力、4篇阅读共享、写作/翻译原文与开放题、客观题答案、无泄漏、无页码脚标）、支持高清单栏 A–O 词库但无答案标记、非真题英本题库不由真题解析器接管。`node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs`：**36/36 通过，0失败，0跳过**（约2.5s）；`node --check` 对 `exam_bank.js`、`english.js`、`client.js` 通过。旧31项测试全部保留通过。
- 原位重解析后已核对最终真实状态：**5 份资料**——3 份数学（40 个知识点、284 道题）、1 份真实词书（2,671 词）、1 份真实真题册（576 题、18 套）；`english.attempts=[]`，英文题库作答不混入知识点评分。最终 `app/dsh_study_data/state.json` SHA-256 `fa6958e56a75dc502509dc26c4552b32dc4fb6aad065e99457fd8d6b94df068e`；测试用中间备份 `app/qa/study_state_exam_bank_final.json` 仅作回滚不覆盖最终态。
- 边界：听力没有音频源故不生成任何听力题；OCR 仍可能有同形字（例如原文个别单词/标点），已尽量保留原文并清理明显噪声，但不声称对 PDF 做逐字人工校对；开放题自评属于用户真实反馈，不是自动评分。本次仅改英语真题与文档/测试，不改旧桌面/旧Web 入口。

## 2026-12-23 08:45｜图谱缩放拖动、多文件导入、防重载、移除旧知识库功能

本节是当前版本的最新验收记录。上方段落中出现的 `legacy_migrate.py`、旧桌面/旧 Web 入口、`app/dsh_study_data`、完整迁移流程及当时的状态哈希均为历史记录，已由本节取代；旧迁移能力已下线，不再验收或交付。

### 改动与验证

- **知识点图谱交互：** `client.js` 的图谱画布加入 55%–400% 缩放及平移状态；按钮支持放大、缩小、复位，滚轮以指针位置为中心缩放，放大后按住画布可拖动，平移被限制在有效范围，切换学科/筛选会复位。实际 1280×800 DSH 页面在 47 个数学知识点的图谱上验证：100% → 放大到 156% → 指针拖动后节点整体平移且比例保持 → 复位 100% → WheelEvent 放大到 144%。提示文字同步说明滚轮和拖动方式。无关的教研/能力评分与题目数据未被修改。
- **多文件批量导入：** 资料库 `<input type="file">` 支持 multiple，按钮改为「选择文件（可多选）」，拖拽亦可多选；`importFiles` 队列逐个调用原导入流程，每个成功文件即时落库，用 try/catch 隔离单文件错误并在全部结束后汇总成功/失败，不调用模型处理英语词书/题库。真实界面通过 `DataTransfer` 同时导入合成词书与题库：成功提示「批量导入完成：成功 2 份、失败 0 份」，词书进入阅读入口、题库进入练习入口；该测试写入用户目录并随后恢复备份，无临时材料遗留。
- **导入不再重载断开：** 根因是真实状态文件写在插件工作区内 `D:/DeepseekMath/app/dsh_study_data`，被 DSH 的文件监听器当成插件源码改动而触发热重载。修复为默认数据目录 `join(homedir(), '.dsh', 'dsh-study-assistant-data')`，并从 `cordis.patch.yml` 移除旧工作区 `config.dataDir` 覆盖。将用户 7 份资料的旧状态原样复制到新目录（备份 `app/qa/study_state_before_relocation_20261223.json`，SHA-256 `96479dfbc347e7911d6f5ee892521946e13e735d9e57deab703887c6151048cd`），删除旧工作区重复文件。之后停用并重新启用插件，真实界面完整显示 7 份资料、数学 56 知识点/330 题、英语 2,671 词与 576 真题；再次批量导入时新目录状态字节数由 8,280,706 增至 8,293,880、docs=9，等待后页面保持在线，旧 `app/dsh_study_data` 未重建。
- **删除旧知识库相关功能：** 删除旧迁移脚本 `legacy_migrate.py`、合成旧库 fixture、迁移 UI 容器/按钮/状态、`migrations` 字段、`dbBytes` 限额、`/migrate` 路由及其 Content-Type 放行、旧 `mastery` 进度条展示、初始化 API 的旧元数据字段、对应测试与 CSS；清理 client/index 中旧迁移和旧入口文案。保留当前资料库、题库、词书、能力评估和全部真实学习记录。当前源文件搜索 `legacy_migrate`、`/migrate`、`migrations`、`dbBytes`、旧迁移按钮文本均为 0 命中；旧图 `docs/evidence/02-migrated-legacy.png` 不再是产品入口证据。
- **自动化：** `node --check` 检查 `client.js`、`index.js`、`ability.js`、`exam_bank.js` 通过；最终 `node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs` **36/36 通过，0 失败，0 跳过**（约 2.5 秒）。新增/调整断言覆盖旧迁移路由已移除、初始化不再暴露旧元数据；全部既有百科/公式/能力评分/英语/真题测试继续通过。

### 当前状态

- 用户数据：**7 份资料**（数学 5 份：56 个知识点、330 道题；英语 2 份：1 本词书 2,671 词、1 本真题册 576 题）；知识图谱 2,727 节点；练习 4、评估 2 为原有数学记录；英语作答保持为空。恢复后状态与迁移前备份完全相同。
- 真实运行数据路径：`C:\Users\26400\.dsh\dsh-study-assistant-data\state.json`（位于工作区之外）。源码中的工作区数据副本已清理。迁移前的整体备份只放在 `app/qa/` 作回滚用途。
- 最新证据：`docs/evidence/current-upgrade/restored-home-7-docs.png`、`graph-100-percent.png`、`graph-zoom-156-percent.png`、`graph-pan-156-percent.png`、`graph-wheel-144-percent.png`、`batch-import-success.png`。
- 已知边界：图谱缩放范围和当前显示比例会在切换学科时复位，不持久化每科视角；批量导入是逐份串行而非并行，以免重复占用模型与本地 OCR；旧知识库迁移被作为过时功能移除，不会迁移或修改任何外部旧软件目录。

## 2026-12-23 13:30｜后台导入防断连、内容领域识别、最终真实数据复核

本节为最新验收记录，取代上一节中关于同步长请求、文件名参与英语分流、测试 36/36 以及数学 56 个知识点的旧记录；上一节其余功能仍有效。

- **长文件断连根因与修复：** 原导入 POST 一直等到本地解析或长文分块模型调用完成；长任务可超过 host 的长请求窗口，客户端 `api()` 把网络中断统一显示成「无法连接 DSH 插件服务」。现 `index.js` 新增内存任务表（单 worker 顺序队列），`POST /study-archive/jobs/import` 只接收解析后的文件批次后立即返回 202/jobId，后台执行原 `importOne`；`GET /study-archive/jobs/:id` 返回 queued/running/done/error、当前文件、阶段说明、进度、单项结果和失败原因。前端 `apiUploadJob` 仅用短请求提交/轮询，`importFiles` 改为异步轮询，页面顶部显示进度；任务结果按成功/失败分别汇总，单项失败不会变成整批连接错误。host 数据目录移至用户目录后，新状态写入不再触发工作区热重载。
- **内容领域识别：** 新增 `domain.js`（纯函数、零依赖）。`classifySubjectContent` 以数学/物理/人工智能的术语、符号、典型结构与负向词按置信度评分，高置信才路由、模糊则交回模型；不再用 `latin ratio`、英文标题或文件名当作英语学科证据。`ability.js` 的分类改为优先内容文本；`normalizeStructured` 只采信结构化学科结果或用正文重判，不因英文标题把数学改成英语；`index.js` 本地英语分流先检查结构，若正文是高置信数学/物理/人工智能则拒绝分流走模型。`english.js` 的 `detectEnglishMaterial` 只看词条/题库显式结构，支持误导性文件名与英文写数学正文。
- **自动化：** `node --check index.js client.js ability.js english.js exam_bank.js domain.js` 通过；`node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs` **38/38 通过，0 失败，0 跳过**。新增/更新断言覆盖：后台导入受理、进度、完成、失败传播、旧数据保留；内容分类（英文数学习题不被当词书/题库、中文标题不妨碍英语词条）；旧知识库迁移入口/路由/测试与相关状态彻底移除。另清理了遗留的 `__pycache__/legacy_migrate.cpython-314.pyc` 与旧迁移截图 `docs/evidence/02-migrated-legacy.png`。
- **真实 DSH 页面验证（1280×800）：**
  - 约 1000 字英文写的数学资料故意命名 `english-vocabulary-notes.txt`，页面显示后台进度且无断连；真实模型因输出预算返回 `max-tokens` 时，红色提示落在该任务，页面仍在线、资料计数不变。这是失败路径真实测试，不宣称该次成功提取。
  - 较小英文微积分文本仍用假名 `english-vocabulary-demo.txt`：真实 `deepseek-flash` 最终成功，状态把资料归入**数学**（新增 1 个知识点、4 道练习），可见状态从 7→8 份资料且页面始终在线；截图 `docs/evidence/async-routing/03-real-model-english-written-calculus-routed-math.png`。
  - 内容路由：名为 `高等数学题库与真题.txt` 的正文是 apple/book/cat/dog 四个带音标词性的词条，后台完成并自动进入英语单词书（4 词条）；截图 `.../04-misleading-math-name-wordbook-routed-english.png`。再次同时上传 `物理力学真题.txt`（3 条词条）与 `线性代数期末试卷.txt`（2 道带选项/答案/解析的语法题），后台批量提示「成功 2 份、失败 0 份」，分别进入英语词书与题库；截图 `.../05-multi-file-background-content-routing-success.png`。这些均为合成验收样例。
  - 图谱交互真实页面复核：47 个以上数学节点的历史/当前视图均能按钮放大到 156%、PointerEvent 拖动后节点整体平移且缩放保持、复位到 100%、WheelEvent 放大到 144%；截图 `docs/evidence/current-upgrade/`。
- **最终真实状态恢复：** 验收前先另存了当时 live 数据（`app/qa/study_state_before_async_ui_test_20261223.json`，包含用户新增的《算术张量几何》）。测完停用插件并用该备份覆盖 live，再启用并重载页面。最终 `C:\Users\26400\.dsh\dsh-study-assistant-data\state.json` 与备份逐字节一致，SHA-256 `76eaee50890a67ef2f990d39dd7a61a97077a20663343c9fc21da231b302fa2e`：**7 份资料**（数学 5 份共 59 知识点/497 题；英语 2 份：真实扫描词书 2,671 词 + 真题册 576 题），知识图谱 2,730 节点，保留原有 4 次数学作答/0 次英语作答；测试新增的 4 份资料及 1 次模型成功资料已全部撤销。旧 `app/qa/study_state_before_relocation_20261223.json` 是较早的 56 点备份，禁止用于覆盖当前态。
- **文件与证据：** 主要改动 `dsh-study-assistant/domain.js`、`index.js`、`client.js`、`english.js`、`ability.js`、相关测试与 README；界面证据 `docs/evidence/async-routing/01…05` 以及 `docs/evidence/current-upgrade/`。真实资料没有上传到任何外部站点，所有验收输入为本地合成样例。
- 已知边界：后台任务表位于当前插件进程内存，浏览器轮询独立于模型调用连接；host/插件被杀或重启会中断正在运行的进程内任务（已成功的文件已分别落盘，可重试失败文件）。批量队列单 worker 串行，避免并发模型/OCR 资源争用；内容领域识别对多学科混合文本可给低置信并交模型，最终学科仍以模型结构化结果与正文重判结合。

## 2026-12-23 13:55｜长资料自适应分窗与失败片段原地补读

### 问题与实现

- **根因复核：** 真实状态中《算术张量几何》23 窗有 4 个失败（第16/20/21窗 `max-tokens`、第17窗无效 JSON），《微积分（下册）》22 窗有 1 个失败（第11窗无效 JSON）。旧逻辑遇到失败仅记为部分成功；原长文提示词没有充分限制每窗输出规模，窗口固定 9,000 字过大，错误详情直接拼接导致提示冗长。
- **每窗输出收敛：** `index.js` 常量更新为 `DIRECT_IMPORT_CHARS=9000`、`CHUNK_TARGET_CHARS=6500`、`CHUNK_OVERLAP_CHARS=350`、`CHUNK_MAX_POINTS=6`、`CHUNK_MAX_QUESTIONS=8`、`MIN_SPLIT_TARGET_CHARS=1800`。分片系统提示强调片段编号、不是重讲第一段、每点 3–4 步推导和严格 JSON；`generate()` 保留 `MODEL_OUTPUT_LIMIT` / `MODEL_UNFINISHED` 等错误码。
- **只拆失败窗：** 新 `extractAdaptivePartials` 对正常窗口一次调用；仅当失败原因为 max-tokens 或无效 JSON 且窗口长度足以安全二分时拆成重叠子窗（目标递减，最低约1,800字），记录 coverage 后才把原窗计入完成。终态 `adaptiveSplits` 统计拆窗次数；无法恢复的原窗及原因如实留在 `failedChunks/warnings`。
- **补齐接口与界面：** `repairFailedChunks` 从原文按原 `chunkTargetChars/overlapChars` 重建窗口，只用旧 `failedChunks[].chunk` 选择待补窗；旧知识点按 `unitId` 保留原 ID / 学习记录，旧题对象优先保留并合并补回题（新题去重）。新 API `POST /study-archive/documents/retry-failed`，支持后台 job 与 `/import-progress` 轮询；资料详情页显示「补齐失败片段（N）」按钮，成功后刷新状态并提示「失败片段已全部恢复，原有知识点与作答记录保持不变」。

### 自动化验证

- `node --check index.js client.js` 通过。
- `node --test --test-isolation=none dsh-study-assistant/test/*.test.mjs`：**40 tests / 40 pass / 0 fail / 0 skip**。
- 新增/更新：background import 内容路由保留；不可恢复错误仍如实部分完成；`adaptive large import splits only invalid-JSON or max-token windows and recovers their text`（第2窗超长、第3窗非JSON，只拆这两窗，全窗覆盖、无失败警告）；`retry-failed background job repairs only failed chunks while preserving IDs and existing content`（202后台、进度轮询、只重读失败窗、旧知识点/旧题 ID 保留、新题入列去重、已清空失败后再次补读返回400）。
- 测试采用隔离内存状态/合成资料，未写入真实数据。

### 真实 DSH 窗口修复（`deepseek-official / deepseek-flash`）

1. **《算术张量几何：局部映射、误差分解与算术转移》**
   - 修复前：23 窗仅 19 窗成功；11 个知识点、16 条关系、88 题；4 条失败提示（第16/20/21窗 max-tokens，第17窗无效 JSON）。
   - 在真实页面点击「补齐失败片段（4）」，后台只读取4个失败窗；页面显示「第21段响应超出预算，正在读取更小窗口（2206字）」等自适应进度，期间保持在线。
   - 修复后：**23/23 窗完成、0 失败、0 警告、14 个知识点（+3）、19 条关系（+3）、114 题（+26）**；`adaptiveSplits=2`；`lastRepair={attempted:4,recovered:4,remaining:0,elapsedMs:317110}`（约5分17秒）。原 11 个知识点 ID 全保留，原88题全部保留且题面/答案一致，新增26题绑定知识点。
2. **《微积分（下册）：级数与多元微积分》**
   - 修复前：22 窗仅 21 窗成功；26 个知识点、23 条关系、108 题；1 条警告（第11窗无效 JSON）。
   - 页面点击「补齐失败片段（1）」，只补读第11窗；本次模型直接返回有效结构，无需再拆窗。
   - 修复后：**22/22 窗完成、0 失败、0 警告、27 个知识点（+1）、24 条关系（+1）、113 题（+5）**；`adaptiveSplits=0`（未追加拆分）；`lastRepair={attempted:1,recovered:1,remaining:0,elapsedMs:86996}`（约87秒）。原26点/108题全部保留。


### 最终真实状态与边界

- 真实状态路径 `C:\Users\26400\.dsh\dsh-study-assistant-data\state.json`；验收前备份 `app/qa/study_state_before_adaptive_repair_20261223.json`（SHA-256 `76eaee50890a67ef2f990d39dd7a61a97077a20663343c9fc21da231b302fa2e`），修复后 `app/qa/study_state_after_adaptive_repair_20261223.json`。
- 修复后总体：**7 份资料（数学 5 份、英语 2 份）**；数学 **59→63 个知识点、1,073→1,104 道题**；另外未受损的三份数学资料逐项保持不变（概率论8点125题、一元微积分9点106题、线性代数5点70题）；英语词书2,671词/真题册576题保持不变；练习4、评估2保留。真实状态 SHA-256 `736969f3e5cebd00b13796e59dcbf46a280303890533f2c80eeff2a8a5bbb1b8`（8,031,893 字节）。英语资料原有的 OCR/词书提示（4条及1条）不属于长文失败窗，保持原样。
- 证据截图：`docs/evidence/adaptive-repair/01-before-tensor-repair-4-failed.png`、`03-adaptive-smaller-window-progress.png`、`04-tensor-repair-success-14-points-114-questions.png`、`05-before-calculus-repair-1-failed.png`、`08-calculus-repair-success-all-failures-cleared.png`。
- 边界：自动拆窗只处理可归因于输出长度/JSON 完整性的失败；网络或服务错误仍先按原方式重试，耗尽后保留为可补读失败窗。补读取决于对应原文窗可重新读取；若模型持续超长会继续拆到更小窗口，最小原文片段低于拆分阈值仍失败时会明确保留警告，绝不补造。长任务仍是插件进程内后台任务，重启会中断正在运行的调用；完成的窗口/资料结果在结束时整体落盘。

## 2026-12-23 22:35｜v1.2.0：文件夹式两步导入、可停止提取、词书逐词修复与图谱可读性

本节记录最新版本，上一节中“首屏先选学科”“导入即自动提取”“当前44/…”以外的旧 UI 描述由本节取代；已交付的知识评估、英语真题、自适应补读等后端能力继续保留。

### 1. 资料文件夹与两步流程（真实 DSH 界面 1280×800）

- **不再按学科分入口**：`client.js` 资料库首屏改为 `LIBRARY / FILES & FOLDERS · 我的资料文件夹`，所有资料统一以响应式文件夹卡片列出，显示类型、提取状态、标题、原文件名、知识点/题数或词数；不再先选数学/物理/英语/人工智能。分类仅在提取成功后按内容/模型结果自动归入相应学科。
- **第一步 · 录入原文**：真实文件控件上传合成 `two-stage-ready.txt`（53 字符、三条英文词条）后，只解析保存原文并登记为“待提取 / 原文已导入”，提示“已导入：原文…已保存在本机。第一步导入完成，请点击「开始提取知识点」进入第二步。”；没有调用模型或提前分词，不产生知识库记录。
- **第二步 · 提取知识点**：点击“查看 / 开始提取”后显示第二步操作区；开始后后台任务运行并非阻塞页面，可点“停止当前流程”。真实停止测试：上传 5,321 字符合成文本后，点击开始并在约 250ms 后停止；状态中该资料 `processingStatus='pending'`、`points=0/questions=0/rawText` 原样保留、无模型写入；界面提示“已停止提取，已保存的旧内容保持不变”，可再次开始。取消由 `AbortController` 传递到实际正在执行的模型调用/本地解析任务。
- **进度可见性**：阶段轮询显示当前文件、当前阶段、分块编号与总片段数及进度百分比；新的资料提取/补读以及英语本地词库提取均走同一后台任务机制，避免长请求断连。此版本还保留上一版 `domain.js` 正文领域识别、后台任务与依赖预检；模型失败只显示为该任务的可读错误，不使页面脱线。
- **验收清理**：所有合成资料仅用于隔离验收；验收结束后停用插件、从只含用户真实资料的快照恢复并重启。最终 `C:\Users\26400\.dsh\dsh-study-assistant-data\state.json` 为 9 份资料（数学6份、英语3份：真实四级词书、六级词书、真题题库），不含 `stop-flow-smoke.txt`、`two-stage-ready.txt` 或英语合成词书。

### 2. 英语单词书逐词拆分、多本并存与切换

- **真实旧数据自动修复**：用户现有《星火英语六级词汇星火式巧记速记（马德高）》原先只解析出 1 条 `li` 碎片；`repairLegacyWordbooks()` 在服务初始化时对旧词书根据已保存 OCR 原文原地重新解析，写回新词表，不重新 OCR/不重复导入。真实结果：**1 → 1,168 个词条**，标题清理为 `星火英语六级词汇星火式巧记速记 (马德高)`，原有 OCR 质量提醒保留（`warnings=1`）。
- **不覆盖原四级词书**：原《四级词汇词根+联想记忆法（便携版）》仍为 **2,671 词**（`dedupe:0`、缺失音标/词性/释义 0、无碎片词）；两本并存后英语共 **2 本词书、3,839 词条**，页面分别显示 1,168 与 2,671 词。资料文件夹亦同时保留两张词书卡片。
- **拆词解析规则**：`english.js parseWordbook()` 为音标词典新增专用 `parsePhoneticDictionary()`：逐行匹配独立词头+同行音标+词性/中文释义，支持主/次重音、跨行多音标、跨行释义、词性前缀与常见拼写变体；遇到附录/索引/页眉/无音标注释时停止吸收，纯英文索引行不再被通用正则回溯拆成碎片。
- **每日检测切书**：`EnglishDailyPanel` 下拉切换单词书后立即自动调用生成目标词书的新清单（不再停留在上一本）；真实切换到六级词书得到 10 个六级词（OCR 个别形近字母仍需人工核对），原有四级书与其 2,671 词仍在。英语词书/题库及真题作答继续与数学知识点能力分隔离。

### 3. 更宽、更易读的数学知识图谱与更细的数学知识块

- **图谱排版**：增大画布高度并优化高密度章节的多列布局、长标签宽度换行与截断、省略边界；保留节点 shape/主题色、滚动缩放、按钮缩放、拖拽平移、复位；窄/宽屏以及多个数学项目实测可读性较旧版提升。真实状态知识图谱共 3,954 个节点（数学 6 份共 115 个知识点 + 英语两本词书 3,839 个词条；英语词书在独立背诵视图展示，不参与数学逻辑关系图）。
- **定义/解释细化**：抽取预设升级到本版，复杂主题需拆为 `subpoints` 二级知识块，每块包含独立定义、核心公式/关键条件、3–6 步推导或思路主线、易错辨析；结构归一化对子块去重、限制数量、容错旧数据，前端独立渲染二级知识块、公式块与推导步骤，避免只有一句定义。
- **回归**：`node --check index.js client.js ability.js knowledge_catalog.js` 通过；`node --test --test-isolation=none test/*.test.mjs` **44/44 通过，0 失败，0 跳过**（约 5 秒），含真实/合成自适应拆窗补读、两步导入取消、词书逐词修复与不覆盖其他词书、领域识别、能力评分等。

### 4. 下载安装与 GitHub 发布

- **安装规则已在 README 置顶**：克隆后必须先 `python -m pip install -r requirements.txt` 安装 `pypdf`/`pypdfium2`/`Pillow`；Windows 扫描件/图片另需系统自带 OCR 中文语言包；OCR/PDF 不是自动随源码下发。打开插件会通过 `GET /study-archive/dependencies` 预检，并在缺失时提供“自动安装缺失依赖”，对应 CLI `python -X utf8 -B extract_docs.py --check-deps` / `--install-deps`。KaTeX 离线资源已随 `vendor/` 打包，无额外模型下载、无内置 API Key。
- **发布版本与最终真实状态**：`package.json` 升级为 `1.2.0`；README 安装、功能、两步流程、测试数字同步更新；GitHub 仓库 `PandA11457/dsh-study-assistant` 的 main 分支提交完整源码、vendor、docs 与测试。最终 live `state.json`（SHA-256 `51f9c31d169258df2e030aa39524ba4d4b01f9a40624bcf54594b1899d9397ed`，10,460,025 字节）含 **9 份用户资料**：数学 6 份共 **115 个知识点/770 道题**，英语 2 本词书（2,671 + 1,168 词）与 1 本真题题库（576 题），英语作答 0；测试资料与临时停止样例均已清除。部署验证以提交后 GitHub Contents API 对比本地文件哈希为准。
