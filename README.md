# DSH Study Assistant · 学习研究档案

一个原生嵌入 [DeepSeek Harness](https://github.com/deepseek-ai) 的学习工作台插件。它把资料变成可复习的知识结构，并在同一个界面里完成阅读、练习、能力评估、知识图谱和基于资料的问答。

> 数据默认只保存在本机；模型调用使用 DSH 当前的模型配置，插件不保存单独的 API Key。
>
> 当前发布版本：**1.1.0**。

## 功能

- **资料库**：按数学、物理、英语、人工智能先选学科再看资料。
- **多文件导入**：一次选择或拖拽多份文件。队列逐份处理，单份失败不会中断其他文件，结束时给出成功/失败汇总。
- **本地解析**：文本 / Markdown / CSV / JSON / TeX、PDF、Word、Excel、PowerPoint、图片；Windows 上可用内置 OCR 处理扫描页。
- **长资料防截断**：后台分窗读取；只有遇到输出上限或无效 JSON 的窗口才自动二分重试，其他窗口不重跑。已保存的部分结果可在界面点「补齐失败片段（N）」补读，原有知识点/题目 ID 和学习记录保留。会清理 OCR/模型文本中的非法 Unicode 代理字符，避免请求 JSON 解析失败。
- **知识点与公式**：定义、核心公式、分步推导、易错点、知识标签；公式使用随插件分发的离线 KaTeX 渲染。
- **领域识别基于正文**：数学/物理/人工智能由正文术语证据判断，而不是因为语言是英文或标题带某词就误判；仅当正文明确是词条或题库结构时才本地分流为英语材料。
- **英语学习**：自动区分英语单词书与题库。词书进入背诵视图（A–Z / 随机排版、每日抽词、自评与复习）；题库进入专项练习。CET 历年真题册会忽略无音频的听力部分，按试卷/题型展示原文后再作答。
- **练习与能力评估**：每个知识点有专属练习，保留首次真实作答；评估仅采用练习证据，保守估计能力并显示证据是否充分。
- **知识图谱**：四科分带、章节分组、差异化节点形状与关系连线；支持滚轮缩放、按钮缩放、复位和放大后的拖拽平移。
- **资料问答**：基于本地资料证据调用当前 DSH 模型回答，保留问答记录。
- **预命令**：可编辑的导入、问答和练习提示词。

## 安装

环境：可运行 DSH 桌面端或 Web 端的 Node.js 环境；**要读取 PDF / Word / Excel / PowerPoint / 图片 / 扫描件，必须准备本机 Python 预处理环境**。仅克隆插件源码不会自动带上这些 Python 轮子或 Windows OCR 语言包。

1. 克隆本仓库：

   ```powershell
   git clone https://github.com/PandA11457/dsh-study-assistant.git
   ```

2. **下载后的预处理步骤（先做这一步）**：确认 `python --version` 或 `python3 --version` 为 Python 3.10+，然后在仓库目录执行：

   ```powershell
   python -m pip install -r requirements.txt
   ```

   这会安装 `pypdf>=5.0`、`pypdfium2>=4.0`、`Pillow>=10.0`。首次执行需要联网。插件使用的 KaTeX 已放在 `vendor/`，**无需额外下载**；模型就是 DSH 当前模型，也**无需额外模型权重或 API Key**。

3. **Windows 扫描件 / 图片特别检查**：确认 Windows 10/11 已安装中文（简体）语言的光学字符识别组件；可用语言例如 `zh-Hans-CN`。Linux/macOS 不支持 Windows 内置 OCR，只能使用文本层 PDF、Office 与文本资料。无需 Tesseract。
4. 在 DSH 的 **插件 → 添加插件** 中选择克隆得到的 `dsh-study-assistant` 目录（它本身就是 DSH bundle 的包根目录）。也可以让 DSH 的 `plugin_manager` 把该目录作为本地 bundle 安装。
5. 启用插件并刷新页面。左侧栏会出现 **学习档案**，插件页也会注册学习面板。

### 如果不确定缺不缺，让插件自己检查

```powershell
python -X utf8 -B extract_docs.py --check-deps
# 或者一键安装缺失包后再检查
python -X utf8 -B extract_docs.py --install-deps
```

也可以用 `npm run check-deps` / `npm run install-deps`。打开 **学习档案** 时插件还会自动调用本机预检：缺少 Python 包会在页面顶部提示并提供 **自动安装缺失依赖** 按钮（等价于用当前 Python 执行 `pip install -r requirements.txt`，完成后自动复检）；OCR 不可用时会显示具体原因。若 `python` 命令找不到解释器，请安装 Python 并勾选加入 PATH，或通过 `DSH_STUDY_PYTHON` 指定解释器的绝对路径。

没有 Python 时，纯文本、Markdown、英语词书/题库等仍可使用；PDF、Office、图片导入会显示可读的缺少组件提示，不会静默失败或假装提取成功。

## 使用流程

1. **资料库** 选择学科，或直接一次导入多份文件。英语的材料会在本地分流，不调用模型生成逻辑知识点。
2. 数学/物理/人工智能资料使用当前 DSH 模型抽取知识结构；长资料会自动分块、归并并保留已成功完成的块，失败窗口可自动拆小读取或在之后单独补读。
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
node --test --test-isolation=none test/ability.test.mjs test/dependencies.test.mjs test/exam_bank.test.mjs test/largefile.test.mjs test/plugin.test.mjs
```

当前自动化：**42 项测试全部通过**，覆盖知识目录与公式归一化、关系去环、长文分块/自适应拆窗/补读、能力评估证据规则、内容领域识别、英语词书/题库分流、CET 真题去听力与答案隔离、依赖预检、HTTP 流程与数据目录行为。

### 目录

```text
index.js               Host 路由、状态持久化、模型调用、资料解析桥接
client.js              DSH Web 客户端插件与学习工作台界面
knowledge_catalog.js   四科目标目录与默认预命令
study_model.js         知识点规范化、定位与练习键
ability.js             目标档位与保守能力评分
english.js             词书/题库识别、扫描词典解析、每日检测与英语作答
exam_bank.js           CET 真题册结构解析、去听力、原文/答案分离
domain.js              基于正文的数学/物理/人工智能领域证据判断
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
