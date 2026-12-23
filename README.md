# DSH Study Assistant · 学习研究档案

一个原生嵌入 [DeepSeek Harness](https://github.com/deepseek-ai) 的学习工作台插件。它把资料变成可复习的知识结构，并在同一个界面里完成阅读、练习、能力评估、知识图谱和基于资料的问答。

> 数据默认只保存在本机；模型调用使用 DSH 当前的模型配置，插件不保存单独的 API Key。

## 功能

- **资料库**：按数学、物理、英语、人工智能先选学科再看资料。
- **多文件导入**：一次选择或拖拽多份文件。队列逐份处理，单份失败不会中断其他文件，结束时给出成功/失败汇总。
- **本地解析**：文本 / Markdown / CSV / JSON / TeX、PDF、Word、Excel、PowerPoint、图片；Windows 上可用内置 OCR 处理扫描页。
- **知识点与公式**：定义、核心公式、分步推导、易错点、知识标签；公式使用随插件分发的离线 KaTeX 渲染。
- **英语学习**：自动区分英语单词书与题库。词书进入背诵视图（A–Z / 随机排版、每日抽词、自评与复习）；题库进入专项练习。CET 历年真题册会忽略无音频的听力部分，按试卷/题型展示原文后再作答。
- **练习与能力评估**：每个知识点有专属练习，保留首次真实作答；评估仅采用练习证据，保守估计能力并显示证据是否充分。
- **知识图谱**：四科分带、章节分组、差异化节点形状与关系连线；支持滚轮缩放、按钮缩放、复位和放大后的拖拽平移。
- **资料问答**：基于本地资料证据调用当前 DSH 模型回答，保留问答记录。
- **预命令**：可编辑的导入、问答和练习提示词。

## 安装

环境：可运行 DSH 桌面端或 Web 端的 Node.js 环境；需要处理 PDF / Office / 图片时另装 Python 3 与下方依赖。

1. 克隆本仓库：

   ```powershell
   git clone https://github.com/PandA11457/dsh-study-assistant.git
   ```

2. 在 DSH 的 **插件 → 添加插件** 中选择克隆得到的 `dsh-study-assistant` 目录（它本身就是 DSH bundle 的包根目录）。也可以让 DSH 的 `plugin_manager` 把该目录作为本地 bundle 安装。
3. 启用插件并刷新页面。左侧栏会出现 **学习档案**，插件页也会注册学习面板。

可选的本机解析依赖：

```powershell
python -m pip install -r requirements.txt
```

没有 Python 或相关库时，纯文本、Markdown、英语词书/题库等可直接使用；涉及 PDF、Office、扫描件 OCR 的导入会给出可读错误。

## 使用流程

1. **资料库** 选择学科，或直接一次导入多份文件。英语的材料会在本地分流，不调用模型生成逻辑知识点。
2. 数学/物理/人工智能资料使用当前 DSH 模型抽取知识结构；长资料会自动分块、归并并保留已成功完成的块。
3. 在 **练习** 中选择学科。英语可做题库专项或每日单词检测。
4. 在 **能力评估** 中设定目标档位、查看各维度得分与证据；在 **知识图谱** 中查看全貌并缩放拖动定位知识点。
5. 在 **资料问答** 中向当前模型提问，回答附带本地资料依据。

## 数据与隐私

- 状态文件默认位于 `~/.dsh/dsh-study-assistant-data/state.json`，位于源码/工作区目录之外，因此导入不会触发 DSH 工作区热重载。
- 可在插件配置中通过 `dataDir` 覆盖数据目录。
- 插件不上传资料到第三方；资料抽取和问答通过用户当前配置的 DSH 模型进行。API Key 由 DSH 管理。
- 不要把自己的 `state.json`、词书/题库原件、个人截图或任何 Token 提交到 Git 仓库；本仓库的 `.gitignore` 已排除常见本地状态和缓存。

## 配置

`cordis.patch.yml` 只负责声明插件。`dataDir` 为可选配置；未配置时使用上述用户目录。模型的选择、路由、额度与凭据全部沿用 DSH 自身。

## 开发与验证

```powershell
node --check index.js
node --check client.js
node --test --test-isolation=none test/ability.test.mjs test/exam_bank.test.mjs test/largefile.test.mjs test/plugin.test.mjs
```

当前自动化：**36 项测试全部通过**，覆盖知识目录与公式归一化、关系去环、长文分块与容错、能力评估证据规则、英语词书/题库分流、CET 真题去听力与答案隔离、HTTP 流程与数据目录行为。

### 目录

```text
index.js               Host 路由、状态持久化、模型调用、资料解析桥接
client.js              DSH Web 客户端插件与学习工作台界面
knowledge_catalog.js   四科目标目录与默认预命令
study_model.js         知识点规范化、定位与练习键
ability.js             目标档位与保守能力评分
english.js             词书/题库识别、扫描词典解析、每日检测与英语作答
exam_bank.js           CET 真题册结构解析、去听力、原文/答案分离
extract_docs.py        本地 PDF/Office/图片解析与 Windows OCR 桥
vendor/katex/          离线 KaTeX 与字体（MIT，见 LICENSE）
locale/                中文 / 英文界面文案
test/                  Node 内置测试套件
```

## 已知边界

- 扫描件 OCR 受原书清晰度和系统 OCR 语言包影响，**仍需人工核对关键术语和公式**；不会伪造不存在的内容。
- 真题解析对版式复杂或 OCR 缺词的页面会给出 warning，必要时会按高清页人工补全词库/空位。
- 图谱视图缩放状态不持久化，切换学科会复原。
- 英语题库作答单独记录，不计入数学等四科知识点能力分。

## License

[MIT](LICENSE)。第三方组件及其许可证见各自目录（例如 `vendor/katex/LICENSE`）。
