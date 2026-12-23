import { mkdir, mkdtemp, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises'
import { closeSync, openSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { homedir, tmpdir } from 'node:os'
import {
  normalizeSubject,
  classifyMaterial,
  normalizeAbility,
  setAbilityTarget,
  setAbilityRating,
  buildAbilityReport,
  RUBRICS,
  SUBJECT_META,
  RUBRIC_VERSION,
  DEFAULT_ABILITY,
} from './ability.js'
import {
  CATALOG_VERSION,
  catalogForPrompt,
  catalogSummary,
  publicCatalog,
  resolveCatalogUnit,
} from './knowledge_catalog.js'
import { enrichStudyDocument, locatePoint, pointPracticeKey } from './study_model.js'
import { classifySubjectContent, resolveContentSubject } from './domain.js'
import {
  normalizeEnglish,
    setEnglishPreferences,
    detectEnglishMaterial,
    parseWordbook,
    parseQuestionBank,
    createDailySession,
    checkDailyWord,
    recordEnglishAttempt,
} from './english.js'

export const name = 'dsh-study-assistant'
export const inject = ['llm', 'agentDefaultModel']

const ROUTE = '/study-archive'
// Large sources are never sent to the model in one piece.  The limits below
// describe what can be accepted/stored; the map-reduce reader below decides
// how many model calls a document needs.
const MAX_UPLOAD_CHARS = 3_000_000
const MAX_UPLOAD_BYTES = 80 * 1024 * 1024
// Keep each model request comfortably below its output budget. Dense textbooks
// can contain many catalog units per 1k characters; smaller reading windows
// plus the per-window entry cap below prevent a single verbose response from
// hitting max-tokens and losing the whole window.
// Smaller windows leave headroom for a dense response's JSON. If a window is
// still too dense for the model's output budget, the adaptive reader below
// splits only that window into smaller ones and keeps the successful pieces.
const DIRECT_IMPORT_CHARS = 9_000
const CHUNK_TARGET_CHARS = 6_500
const CHUNK_OVERLAP_CHARS = 350
const CHUNK_CONCURRENCY = 3
const CHUNK_MAX_POINTS = 6
const CHUNK_MAX_QUESTIONS = 8
const MIN_SPLIT_TARGET_CHARS = 1_800
const MAX_COMMANDS = 16
const MAX_DOCUMENTS = 100
const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const BINARY_EXTENSIONS = new Set(['.pdf', '.docx', '.docm', '.xlsx', '.xlsm', '.pptx', '.pptm', '.png', '.jpg', '.jpeg', '.bmp', '.tif', '.tiff', '.webp'])

const LEGACY_ENCYCLOPEDIA_EXTRACT_PROMPT = `你是严谨的学习研究助理。请把资料整理成一部可复习的百科式学习档案，而不是逐句摘抄或拆成零碎名词：
1. 先通读全文，确定它实质讲解了哪些大块知识。每个知识点必须对应下方固定目录中的一个规范条目；保留目录中的大学科、大分支与章节级粒度，不自行发明更小的条目。资料只是提到某分支的名词而没有展开讲解时，不为它建立知识点。
2. 同一规范条目只写一次，把分散在全文各处的相关内容合并；定义要准确、自洽，保留条件、符号和适用边界。删除页眉页脚、出处噪声和残句。
3. 讲解以公式推导为主线：先给核心公式，再用 3–6 个有序步骤说明「从哪里出发、依据什么定理或变换、怎样得到下一步、最终结论是什么」。数学与物理推导必须用 LaTeX，行内用 $...$，独立公式用 $$...$$；英语与人工智能写出规则、算法或论证的步骤链，量化和逻辑表达同样使用 LaTeX。
4. 不要只罗列结论或泛泛说“很重要”。若资料没有给出某一步的证明或条件，请明确说明，不要补造原文没有的定理、数据或引文。
5. 只保留有依据的相互关系：包含、先修、关联、易混，并给出原文或公式依据。
6. 出题聚焦公式条件、推导步骤、适用边界和易错点；答案与解析完整。
7. 扫描教材的 OCR 可能有乱码、上下标识别错误或断行。按章节标题、连续小节和上下文判断它讲解的范围，不要因为公式局部不清就漏掉整个知识点；对无法可靠复原的公式符号或证明，明说 OCR 原文不清，只写有把握的定义、方法与边界，不要编造。`

const DEFAULT_EXTRACT_PROMPT = `你是严谨的大学课程助教。请把资料整理成能独立复习、能据此解题的百科式学习档案；不是逐句摘抄，也不是把一整章压成几句口号：
1. 先通读全文，确定它实质讲解了哪些知识。每个知识点必须对应下方固定目录中的一个规范条目；保留目录中的大学科、大分支与章节级粒度。同一规范条目只写一次，把分散在全文各处的相关内容合并；定义要准确、自洽，保留条件、符号和适用边界，删除页眉页脚、出处噪声和残句。
2. 复杂条目不能只给一句定义。每个条目必须给出「细讲 subpoints」：用 4–10 条编号不到的短段落，把该条目涉及的子概念、各类情形、定理条件、判别步骤、常用方法、公式变形、几何/物理意义、对比与易错点逐项讲清。一个复杂章节含多个独立定理或方法时，应分别写成细讲点（例如：定义与基本性质、判别法一及其适用条件、判别法二、边界情形、典型反例、与相邻概念的区别）。篇幅足够的教材条目细讲应充实，通常 6–10 条；薄资料 3–5 条即可，不得为凑数重复或编造。
3. 讲解以公式推导为主线：keyFormula 给最核心的公式；derivation 用 3–6 个有序步骤说明「从哪里出发、依据什么定理或变换、怎样得到下一步、最终结论是什么」，关键中间式不能省略。数学与物理推导必须用 LaTeX，行内用 $...$，独立公式用 $$...$$；人工智能写出规则、算法或论证步骤链。
4. subpoints 的每一条都要有实质信息，不能只写“注意条件”“多练习”这类空话。可写「条件」「结论」「做法」「反例/易错」「几何意义」等引导词，再用完整句子说明；涉及公式时使用 LaTeX。若资料没有给出某一步证明或条件，明确说明“资料未展开”，再仅给有把握的边界，不补造原文没有的定理、数据或引文。
5. 只保留有依据的相互关系：包含、先修、关联、易混，并给出原文或公式依据。
6. 出题聚焦公式条件、推导步骤、适用边界和易错点；答案与解析完整，解析至少说明“为什么用此方法、关键一步是什么”。
7. 扫描教材的 OCR 可能有乱码、上下标识别错误或断行。按章节标题、连续小节和上下文判断讲解范围，不要因为局部不清就漏掉整个知识点；无法可靠复原的公式要如实注明 OCR 原文不清，只写有把握的内容。可在目录允许范围内将内容最具体、实际展开的条目分别提取，不能只输出几个最泛的章节名。`

const DEFAULT_ASK_PROMPT = `你是资料库导师。请优先依据提供的资料库证据回答：
1. 先用一两句话给出直接结论，再分点解释「为什么」和「怎么用」，不要只复述原文。
2. 点名所依据的知识点；若资料没有覆盖，明确说「当前资料不足」，再单独标注哪些是一般性推理，不要把推测说成资料原文。
3. 涉及数学、物理或量化关系时，用 LaTeX 呈现公式和推导：行内用 $...$，独立公式用 $$...$$，保持符号、条件与推导步骤严谨；不要编造资料中不存在的公式。
4. 必要时给一个简短例子，但不要用纯文本拼凑分式、根号或上下标。`

const DEFAULT_COACH_PROMPT = `你是练习教练。根据资料库中真实存在的知识点，为用户出一组由浅入深的自测题：
1. 先说明考查范围，再给 3–5 道题，混合概念题、判断题、推导题和应用题。
2. 题目后统一给出「参考答案与解析」，解释关键推导步骤、公式适用条件和容易混淆的地方，并指出对应知识点。
3. 公式使用 LaTeX：行内 $...$，独立公式 $$...$$；如用户只问某个知识点，先用一道诊断题检查理解，再给针对性讲解；不要编造资料里不存在的定义。`

// Earlier releases saved these built-in prompts into state.json. They are
// upgraded automatically, while a prompt the user actually edited is kept.
const LEGACY_DEFAULT_PROMPTS = {
  'extract-deep-read': [
    `你是严谨的学习研究助理。请对导入资料做深度精读，而不是逐句摘抄：
1. 识别真正需要掌握的核心概念、方法、公式、结论与易错点；合并同义词与重复定义，剔除页眉页脚、出处噪声和支离破碎的残句。
2. 先判断资料主要属于哪个学习领域：数学、物理、英语或人工智能（通识杂项写“通用”），在 subject 字段中只填一个；用「学科 → 章节 → 知识点」组织章节，不要把所有概念堆在同一个分类里。
3. 每个知识点给出准确、自洽、可独立阅读的定义，并说明用途或为什么重要；公式和符号保持原意。
4. 只保留有根据的关系：包含（组成/分类）、先修、关联、易混。evidence 必须指出原文依据或明确的概念依据，不要编造页码或引文。
5. 出题聚焦理解与易错点，答案和解析必须完整；没有把握的内容不要脑补。`,
    LEGACY_ENCYCLOPEDIA_EXTRACT_PROMPT,
  ],
  'ask-tutor': `你是资料库导师。请优先依据提供的资料库证据回答：
1. 先用一两句话给出直接结论，再分点解释「为什么」和「怎么用」，不要只复述原文。
2. 点名所依据的知识点；若资料没有覆盖，明确说「当前资料不足」，再单独标注哪些是一般性推理，不要把推测说成资料原文。
3. 遇到公式、步骤或代码，使用清晰的 Markdown 呈现；必要时给一个简短例子。`,
  'ask-coach': `你是练习教练。根据资料库中真实存在的知识点，为用户出一组由浅入深的自测题：
1. 先说明考查范围，再给 3–5 道题，混合概念题、判断题和应用题。
2. 题目后统一给出「参考答案与解析」，解释容易混淆的地方，并指出对应知识点。
3. 如用户只问某个概念，先用一道诊断题检查理解，再给针对性讲解；不要编造资料里不存在的定义。`,
}

function upgradeBuiltinCommands(commands) {
  const fresh = defaultCommands()
  if (!Array.isArray(commands) || !commands.length) return fresh
  return commands.map((command) => {
    const replacement = fresh.find((item) => item.id === command?.id)
    const legacy = LEGACY_DEFAULT_PROMPTS[command?.id]
    if (!replacement || command.builtin !== true) return command
    const previous = Array.isArray(legacy) ? legacy : [legacy || replacement.prompt]
    if (!previous.some((prompt) => String(command.prompt || '').trim() === String(prompt).trim())) return command
    return replacement
  })
}

function defaultCommands() {
  return [
    {
      id: 'extract-deep-read',
      title: '深度精读 · 结构化提取',
      scope: 'import',
      description: '用于导入：按四科百科目录归类，生成公式推导、LaTeX 讲解与练习。',
      prompt: DEFAULT_EXTRACT_PROMPT,
      builtin: true,
    },
    {
      id: 'ask-tutor',
      title: '苏格拉底式答疑',
      scope: 'ask',
      description: '用于问答：先结论后解释，并区分资料证据与一般推理。',
      prompt: DEFAULT_ASK_PROMPT,
      builtin: true,
    },
    {
      id: 'ask-coach',
      title: '练习教练 · 出题与解析',
      scope: 'ask',
      description: '用于问答：围绕资料知识点生成由浅入深的自测题与解析。',
      prompt: DEFAULT_COACH_PROMPT,
      builtin: true,
    },
  ]
}

function clip(value, max) {
  const text = typeof value === 'string' ? value : value == null ? '' : String(value)
  return text.length > max ? `${text.slice(0, max)}…` : text
}

function cleanError(error) {
  let message = error && typeof error === 'object' ? error.message || String(error) : String(error)
  message = message
    .replace(/\b(?:sk-|Bearer\s+)[A-Za-z0-9._-]+/gi, '[redacted]')
    .replace(/authorization\s*[:=]\s*[^,\s}]+/gi, 'authorization=[redacted]')
  return clip(message || '未知错误', 500)
}

function httpError(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

async function runPython(scriptName, args, timeoutMs = 240_000) {
  const python = process.env.DSH_STUDY_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
  const scratch = await mkdtemp(join(tmpdir(), 'dsh-study-python-'))
  const stdoutPath = join(scratch, 'stdout.txt')
  const stderrPath = join(scratch, 'stderr.txt')
  let outFd
  let errFd
  try {
    // Redirect to regular files instead of named pipes: this also works under
    // Windows job objects / restricted shells that disallow anonymous pipes.
    outFd = openSync(stdoutPath, 'w')
    errFd = openSync(stderrPath, 'w')
    const code = await new Promise((resolve, reject) => {
      let settled = false
      let child
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        try { child?.kill() } catch {}
        reject(httpError('本地文档解析超时。请缩小文件后重试；扫描版 PDF 可先拆分页数再导入。', 422))
      }, timeoutMs)
      try {
        child = spawn(python, ['-X', 'utf8', '-B', join(SCRIPT_DIR, scriptName), ...args], {
          windowsHide: true,
          stdio: ['ignore', outFd, errFd],
          env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
        })
      } catch (error) {
        settled = true
        clearTimeout(timer)
        reject(httpError(`无法启动本地文档解析器：${cleanError(error)}`, 500))
        return
      }
      child.on('error', (error) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(httpError(error?.code === 'ENOENT'
          ? `找不到 Python 解释器（${python}）。请确认本机已安装 Python 3，且 pypdf / pypdfium2 / Pillow 可用；扫描版 PDF 还需要 Windows 10/11 内置 OCR。`
          : `无法启动本地文档解析器：${cleanError(error)}`, 500))
      })
      child.on('close', (exitCode) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(exitCode)
      })
    })
    const [stdoutBuffer, stderrBuffer] = await Promise.all([readFile(stdoutPath), readFile(stderrPath)])
    if (stdoutBuffer.length > 40 * 1024 * 1024) throw httpError('文档解析输出过大，已停止读取。', 413)
    const raw = stdoutBuffer.toString('utf8').trim()
    let parsed
    try {
      parsed = JSON.parse(raw.split(/\r?\n/).filter(Boolean).pop() || '')
    } catch {
      const detail = stderrBuffer.toString('utf8').trim().split(/\r?\n/).filter(Boolean).pop()
      throw httpError(`本地文档解析器没有返回有效结果（退出码 ${code}）${detail ? `：${clip(detail, 280)}` : '。'}`, 500)
    }
    if (!parsed?.ok) throw httpError(parsed?.error || '文件解析失败，未提取到可用文字。', 400)
    return parsed
  } finally {
    if (outFd !== undefined) try { closeSync(outFd) } catch {}
    if (errFd !== undefined) try { closeSync(errFd) } catch {}
    await rm(scratch, { recursive: true, force: true }).catch(() => {})
  }
}

function normalizeSelection(ctx) {
  let selection
  try {
    selection = ctx.get('agentDefaultModel')?.currentSelection?.()
  } catch {
    selection = undefined
  }
  const source = selection?.route ?? selection
  if (!source || typeof source !== 'object') return undefined
  const provider = source.provider ?? source.providerId
  const model = source.model ?? source.modelId ?? source.id
  if (typeof provider !== 'string' || !provider || typeof model !== 'string' || !model) return undefined
  const effort = source.reasoningEffort ?? source.effort
  return {
    provider,
    model,
    ...(typeof effort === 'string' && effort ? { reasoningEffort: effort } : {}),
  }
}

function modelStatus(ctx) {
  const route = normalizeSelection(ctx)
  if (!route) return { available: false, label: '尚未选择 DSH 当前模型' }
  return {
    available: true,
    provider: route.provider,
    model: route.model,
    ...(route.reasoningEffort ? { reasoningEffort: route.reasoningEffort } : {}),
    label: `${route.provider} / ${route.model}`,
  }
}

function cleanModelOutput(text) {
  return String(text ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
}

/**
 * A JS string may contain lone UTF-16 surrogates (for example after a PDF/OCR
 * source was cut in the middle of an emoji or a rare CJK character). JSON
 * serializes those as invalid `\udxxx` escapes, which the model gateway rejects.
 * Preserve valid pairs and replace only malformed units before sending.
 */
function makeWellFormedText(value) {
  const text = String(value ?? '')
  let output = ''
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if (code >= 0xD800 && code <= 0xDBFF) {
      const next = text.charCodeAt(index + 1)
      if (next >= 0xDC00 && next <= 0xDFFF) {
        output += text[index] + text[index + 1]
        index += 1
      } else {
        output += '\uFFFD'
      }
    } else if (code >= 0xDC00 && code <= 0xDFFF) {
      output += '\uFFFD'
    } else {
      output += text[index]
    }
  }
  return output
}

async function generate(ctx, { system, prompt, kind, signal }) {
  const llm = ctx.get('llm')
  if (!llm || typeof llm.stream !== 'function') throw new Error('DSH 模型服务尚未就绪，请稍后重试。')
  const route = normalizeSelection(ctx)
  if (!route) throw new Error('尚未在 DSH 中选择可用模型，请先在 DSH 主界面配置/选择模型。')
  const cancelled = () => Object.assign(new Error('已停止提取，已保存的旧内容保持不变。'), { code: 'USER_CANCELLED' })
  if (signal?.aborted) throw cancelled()
  const budgets = kind === 'import' ? [8192, 16000] : [4096, 12000]
  const timeoutMs = kind === 'import' ? 210_000 : 150_000
  let lastError
  for (let attempt = 0; attempt < budgets.length; attempt += 1) {
    const maxTokens = budgets[attempt]
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      try {
        controller.abort()
      } catch {}
    }, timeoutMs)
    const abortFromCaller = () => { try { controller.abort() } catch {} }
    signal?.addEventListener('abort', abortFromCaller, { once: true })
    let output = ''
    let finish
    try {
      const safeSystem = makeWellFormedText(system)
      const safePrompt = makeWellFormedText(prompt)
      const stream = llm.stream({
        provider: route.provider,
        model: route.model,
        ...(route.reasoningEffort ? { reasoningEffort: route.reasoningEffort } : {}),
        temperature: kind === 'import' ? 0.2 : 0.4,
        maxTokens,
        system: safeSystem,
        messages: [{ role: 'user', content: [{ type: 'text', text: safePrompt }] }],
        signal: controller.signal,
      })
      for await (const chunk of stream) {
        if (chunk?.type === 'text-delta' && typeof chunk.text === 'string') output += chunk.text
        else if (chunk?.type === 'finish') finish = chunk.reason
      }
      if (timedOut) throw new Error('模型响应超时，请稍后重试或缩短预设命令/资料。')
      if (finish !== undefined && finish?.kind !== 'stop') {
        if (finish?.kind === 'max-tokens' && attempt + 1 < budgets.length) {
          lastError = new Error('模型输出达到长度上限，正在以更大预算重试。')
          continue
        }
        const detail = finish?.failure?.message || finish?.message || finish?.kind || '未知原因'
        const failure = new Error(`模型未能完成输出（${clip(detail, 240)}）。请缩短资料或调高预设命令的输出约束后重试。`)
        failure.code = finish?.kind === 'max-tokens' ? 'MODEL_OUTPUT_LIMIT' : 'MODEL_UNFINISHED'
        throw failure
      }
      const text = cleanModelOutput(output)
      if (!text) throw new Error('模型没有返回可显示的文本，请稍后重试。')
      return { text, model: { provider: route.provider, model: route.model } }
    } catch (error) {
      if (signal?.aborted) { lastError = cancelled(); break }
      if (timedOut) lastError = new Error('模型响应超时，请稍后重试或缩短预设命令/资料。')
      else lastError = error instanceof Error ? error : new Error(String(error))
      if (attempt + 1 >= budgets.length) break
      // A transport error is not fixed by a larger budget.
      if (!/max-tokens|length|输出.*上限|预算/i.test(lastError.message)) break
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abortFromCaller)
    }
  }
  const failure = new Error(cleanError(lastError))
  if (lastError?.code) failure.code = lastError.code
  if (signal?.aborted) throw cancelled()
  throw failure
}

function extractionSystem(command) {
  return `你是「学习研究档案」的资料抽取引擎，运行在 DeepSeek Harness 内。必须严格执行用户预设命令，并把预设与下面的输出协议同时满足。

【用户预命令】
${command.prompt}

【预置百科目录 — 唯一允许的知识点归属】
下面的大分支是稳定的“书架”，每个规范条目是一个章节级知识点。不要发明目录外的知识点名称；若资料只涉及目录中的某个分支但原文没有实质讲解，不建立条目。只选资料真正讲到的条目，并把内容归并进去。
${catalogForPrompt()}

【输出协议 — 必须遵守】
只返回一个合法 JSON 对象（UTF-8，不要 Markdown 代码围栏，不要额外说明）。字段如下：
{
  "catalogVersion": "${CATALOG_VERSION}",
  "title": "资料主题（短标题）",
  "subject": "数学 | 物理 | 英语 | 人工智能 | 通用",
  "summary": "120–240 字的核心摘要，说明这份资料讲什么、主线是什么",
  "points": [
    {
      "unitId": "上面方括号内逐字复制的规范条目 id，例如 math.calculus.derivative",
      "definition": "该规范条目的准确、完整、可独立阅读的定义或核心结论（含条件与适用范围）",
      "subpoints": [
        "细讲 1：子概念/情形 A 的完整说明（含条件、结论或公式）",
        "细讲 2：方法或判别法 B 的步骤与适用条件",
        "细讲 3：边界、反例、与相邻概念的区别或易错点"
      ],
      "keyFormula": "最核心的公式或关系，只写 LaTeX 数学源码，不要外面再包 $；没有公式时写空字符串",
      "derivation": [
        "第 1 步：从定义/已知条件出发，写明依据并写出中间式（可含 $$...$$）",
        "第 2 步：说明变形、代入或定理，怎样从前一步得到后一步",
        "第 3 步：得到最终结论，并指出条件、意义或适用边界"
      ],
      "why": "为什么重要、用途或一句话理解要点",
      "tags": ["2–4 个短标签，例如定理名、方法名或易错点"]
    }
  ],
  "relations": [
    {
      "from": "points 中的 unitId",
      "to": "points 中的 unitId",
      "type": "包含 | 先修 | 关联 | 易混",
      "evidence": "原文依据或明确的概念依据；没有依据就不要输出该关系"
    }
  ],
  "questions": [
    {
      "type": "单选 | 判断 | 填空 | 简答",
      "question": "题干（可含 $...$ LaTeX）",
      "options": ["A 选项", "B 选项", "C 选项", "D 选项"],
      "correctOption": 0,
      "answer": "参考答案",
      "explanation": "解析，指出关键点或易错点",
      "point": "关联的 points.unitId",
      "sourceKind": "textbook-exercise | generated",
      "sourcePage": 12,
      "sourceQuote": "原文中的习题或依据摘录；没有原文习题则留空",
      "abilityDimension": "本题主要评估的一个能力维度 id（见约束 5）"
    }
  ]
}
约束：
1. points 必须是大块知识点，一个 unitId 只输出一次；不要把公式里的每个符号、每个小步骤拆成独立知识点。资料很薄时宁可只输出 1–2 个学扎实的条目。
   但同一大分支下若原文确实分节讲了多个规范条目（例如：常数项级数、正项级数审敛、交错级数、幂级数、函数展开、傅里叶级数），必须分别归到各条目，不得把整章压成一个泛泛条目；也不得把同一规范条目按小节重复输出。
   归类时始终选**最具体且被原文实际展开**的条目：多元微分不要都塞进一元导数，重积分不要都塞进一元定积分，曲线/曲面积分不要漏到目录外，向量代数/空间解析几何也不要都归为泛泛的“解析几何基础”。若原文同时讲了一个条目下的若干紧密相关定义与判别法，可合并为目录规定的该章节级条目，不要另造名称；但不同规范条目必须各自保留。
   完整性优先于简略：先按原文目录/章节标题建立“本章讲了哪些节”的清单，再逐节映射到目录。除纯目录页、前言、答案页外，只要某一节有实质讲解，就要产出对应规范条目；不得只挑开头几个或最容易写的几个。OCR 噪声必须结合标题与上下文理解，局部公式不可靠时仍保留该条目并如实说明不确定处，不得凭空补齐推导。
2. 每个条目的讲解以“准确定义 → 多条细讲 → 公式/规则 → 分步推导 → 结论与边界”为主线。subpoints 必须是非空字符串数组：把该条目中不同子概念、定理、判别法、典型方法、适用条件、几何/物理意义、反例、相邻概念对比与易错点分开讲，教材内容充实时通常 6–10 条，确实很薄时至少 3 条；每条应是能独立读懂的一整段，不能只写口号或重复 definition。凡原文实际展开的复杂数学板块（如各类审敛法、多元复合求导、极值充分条件、重积分换元、曲线曲面积分与三大公式）不能压缩成一句泛泛解释。derivation 必须是按先后顺序排列的数组，至少 2 步，禁止只写“由公式可得”跳过推导。数学与物理公式用 LaTeX；英语和人工智能用有序的规则/算法/论证步骤，量化部分同样用 LaTeX。
3. 公式放在 keyFormula 或 derivation 字符串中，行内用 $...$，独立公式用 $$...$$；LaTeX 反斜杠在 JSON 字符串中必须写成 \\\\，例如 \\\\frac、\\\\lim、\\\\nabla。
4. relations 的端点使用 points 中出现的 unitId；questions 的 point 同样使用 unitId。每个 point 在 questions 中至少有一道只考该知识点的专属题（全篇至少「点数」道）；优先采用原文本节末的课后习题或例题改编，并在 sourceKind 写 textbook-exercise、附原文摘录；只有原文没有可用习题时才自编，标 generated。不要把所有题都堆到第一个知识点。单选必须给四个 options 和 0–3 的 correctOption。不编造原文没有的事实、页码或引文；资料未证明的步骤要明确说明是补充推导。
5. 每道题的 abilityDimension 只填一个维度 id：数学 concept | method | reason | apply；物理 concept | model | reason | apply；英语 lexis | reading | writing | communication；人工智能 theory | modeling | engineering | frontier。同一知识点的题尽量覆盖不同维度：判断、解释概念用 concept 类，计算与公式变形用 method/modeling，证明与推导依据用 reason，应用建模用 apply/engineering，外语阅读与交际分别用 reading/communication。`
}

function extractionUser(name, content) {
  return `【导入文件】${name}
【文件正文开始】
${content}
【文件正文结束】

请按预命令、百科目录与输出协议精读这份资料：先做归类，再把每个命中的规范条目写成以公式推导或规则步骤为主线的章节级讲解，最后只返回 JSON。`
}

/**
 * Split a long source into overlapping, boundary-aware reading windows.
 * This is deliberately independent from the model so its behaviour can be
 * tested with deterministic long inputs (and so no text is ever dropped).
 */
function splitSourceIntoChunks(text, options = {}) {
  const source = String(text ?? '').replace(/\r\n?/g, '\n')
  const target = Math.max(MIN_SPLIT_TARGET_CHARS, Number(options.target) || CHUNK_TARGET_CHARS)
  const overlap = Math.max(0, Math.min(Math.floor(target / 4), Number(options.overlap) || CHUNK_OVERLAP_CHARS))
  const directLimit = Math.max(target, Number(options.directLimit) || DIRECT_IMPORT_CHARS)
  if (source.length <= directLimit) return [{ index: 1, total: 1, start: 0, end: source.length, text: source.trim() }]

  const pieces = []
  let start = 0
  while (start < source.length) {
    let end = Math.min(source.length, start + target)
    if (end < source.length) {
      const earliest = start + Math.floor(target * 0.58)
      let boundary = -1
      for (const separator of ['\n\n', '\n', '。', '；', '. ', '; ']) {
        const found = source.lastIndexOf(separator, end)
        if (found >= earliest) {
          boundary = found + separator.length
          break
        }
      }
      if (boundary > start && boundary <= end) end = boundary
    }
    if (end <= start) end = Math.min(source.length, start + target)
    // Never cut a UTF-16 surrogate pair in half. A lone surrogate in the
    // prompt becomes an invalid JSON escape at the model gateway.
    if (end < source.length) {
      const code = source.charCodeAt(end)
      const previous = source.charCodeAt(end - 1)
      if (code >= 0xDC00 && code <= 0xDFFF && previous >= 0xD800 && previous <= 0xDBFF) end += 1
    }
    const raw = source.slice(start, end)
    const leading = raw.length - raw.trimStart().length
    const trimmed = raw.trim()
    if (trimmed) {
      const actualStart = start + leading
      pieces.push({ start: actualStart, end: actualStart + trimmed.length, text: trimmed })
    }
    if (end >= source.length) break
    start = Math.max(start + 1, end - overlap)
    // Overlap boundaries are also potential chunk starts (including the
    // adaptive child windows), so snap forward off the low half of a pair.
    const startCode = source.charCodeAt(start)
    if (startCode >= 0xDC00 && startCode <= 0xDFFF) {
      const before = source.charCodeAt(start - 1)
      if (before >= 0xD800 && before <= 0xDBFF) start += 1
    }
  }
  return pieces.map((piece, index) => ({ ...piece, index: index + 1, total: pieces.length }))
}

function extractionChunkSystem(command, fileName, chunk) {
  return `${extractionSystem(command)}

【大型资料分片阅读协议】
《${fileName}》较长，系统把它切成了 ${chunk.total} 个有少量重叠的连续片段。你本次只阅读${chunk.label || `第 ${chunk.index}/${chunk.total} 个片段`}（这不是从第一段重讲，只抽取本片段）。
1. 只抽取本片段中确实有讲解内容、且能归入百科目录的条目；本片段没有展开的条目不要输出。不要凭记忆补全其他片段，也不要因为目录存在就硬凑。
2. 本片段最多输出 ${CHUNK_MAX_POINTS} 个原文实际展开的规范条目，必须覆盖该片段内每个清晰可辨的小节；若候选超过 ${CHUNK_MAX_POINTS} 个，优先保留讲解最完整、彼此不同的条目，并在 summary 中列出未展开的标题，不要为了凑目录而输出。每个条目的 derivation 用 3–4 步写清关键推导，不要逐字抄写原文或重复同一公式。
3. definition、subpoints、keyFormula、derivation、why 仍按同一协议完整写出本片段能支持的内容。subpoints 每点写 3–5 条有实质信息的细讲（分别讲清子概念/不同判别法/适用条件/易错点），宁精不滥，给 JSON 输出留足余量，不要逐字抄原文。若同一公式或定理在本片段只讲到一部分，只写这部分；不要臆造缺失步骤。
4. summary 用 80–140 字概括本片段讲了什么；title 可写本片段主题或留空，最终标题由汇总阶段决定。
5. relations 只输出本片段中能确定的关系，端点仍用 unitId；questions 每个本片段输出的 point 至少 1 道专属题，但本片段最多输出 ${CHUNK_MAX_QUESTIONS} 道，优先使用原文本节课后习题；单选给 options/correctOption。不得把题只关联到某一个点。没有 point 时返回空数组。
6. 仍然只返回一个合法 JSON 对象；即使本片段是目录、习题或没有命中条目，也返回带 summary、points:[] 的合法 JSON。`
}

function extractionChunkUser(fileName, chunk) {
  const label = chunk.label ? `第 ${chunk.index} 段的缩小窗口 ${chunk.label.replace(/^.*?补读窗口\s*/, '')}` : `第 ${chunk.index}/${chunk.total} 段`
  return `【大型资料分片】${fileName} · ${label}（源文本字符 ${chunk.start}–${chunk.end}；相邻片段有 ${chunk.overlap ?? CHUNK_OVERLAP_CHARS} 字符重叠用于衔接）
【本片段正文开始】
${chunk.text}
【本片段正文结束】

请只根据本片段执行预命令、百科目录与输出协议，返回本片段的 JSON 结果。内容较长时优先保证 JSON 完整闭合，宁可精炼表述，不要省略必要字段，也不要输出片段之外的内容。`
}

function digestSystem() {
  return `你是学习研究档案的总览编辑。根据一份长资料各分片的短摘要，写全篇元信息。只返回一个合法 JSON 对象，不要 Markdown 围栏或解释：
{"title":"全篇主题（短标题，不要照抄文件名）","subject":"数学 | 物理 | 英语 | 人工智能 | 通用（取最主要的一科）","summary":"120–240 字的全篇核心摘要，说明主线、主要分支和内容组织"}
不要编造摘要中没有的主题。`
}

function digestUser(fileName, notes) {
  return `【长资料】${fileName}
【各分片摘要（按原文顺序）】
${notes.join('\n')}

请综合全部片段（尤其注意开头和结尾）生成 title、subject、summary。`
}

/**
 * Deterministically reduce per-chunk catalog points to one rich, coherent
 * section-level entry per unit. Each field is chosen as a whole from the
 * richest supporting chunk rather than concatenated mid-sentence.
 */
function coalesceMappedPoints(partials) {
  const groups = new Map()
  for (const item of partials) {
    for (const point of item.normalized?.points || []) {
      const key = point.unitId
        ? `unit:${point.unitId}`
        : `point:${point.subject || ''}|${point.chapter || ''}|${String(point.name || '').toLowerCase()}`
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(point)
    }
  }
  const result = []
  for (const group of groups.values()) {
    const textScore = (fn) => group.reduce((best, point) => Math.max(best, fn(point).length), 0)
    const pick = (score) => group.reduce((best, point) => score(point) > score(best) ? point : best)
    const derivationScore = (point) => {
      const steps = Array.isArray(point.derivation) ? point.derivation : []
      return steps.reduce((sum, step) => sum + String(step || '').length, 0) + steps.length * 32
    }
    const base = pick((point) => (point.definition?.length || 0) + derivationScore(point) + (point.why?.length || 0) + (point.subpoints || []).reduce((sum, item) => sum + String(item || '').length, 0))
    const definition = pick((point) => point.definition?.length || 0)
    const derivation = pick(derivationScore)
    const formula = pick((point) => point.keyFormula?.length || 0)
    const why = pick((point) => point.why?.length || 0)
    const subpoints = []
    const subSeen = new Set()
    for (const point of group) {
      for (const item of point.subpoints || []) {
        const text = clip(String(item || '').trim(), 2200)
        const fingerprint = text.replace(/^(?:细讲|要点|补充|注意)\s*\d+\s*[：:、.\-]\s*/, '').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 28)
        if (!fingerprint || subSeen.has(fingerprint)) continue
        subSeen.add(fingerprint)
        subpoints.push(text)
        if (subpoints.length >= 16) break
      }
      if (subpoints.length >= 16) break
    }
    const tags = [...new Set(group.flatMap((point) => Array.isArray(point.tags) ? point.tags : []))].slice(0, 10)
    const catalogKeywords = [...new Set(group.flatMap((point) => Array.isArray(point.catalogKeywords) ? point.catalogKeywords : []))].slice(0, 20)
    result.push({
      ...base,
      definition: textScore((point) => point.definition || '') > 0 ? definition.definition : '',
      ...(formula.keyFormula ? { keyFormula: formula.keyFormula } : {}),
      derivation: derivationScore(derivation) > 0 ? derivation.derivation : [],
      why: textScore((point) => point.why || '') > 0 ? why.why : (base.why || ''),
      ...(subpoints.length ? { subpoints } : {}),
      tags,
      ...(catalogKeywords.length ? { catalogKeywords } : {}),
    })
  }
  return result
}

function mergeIntervals(intervals) {
  const sorted = intervals.map((item) => ({ ...item })).sort((a, b) => a.start - b.start || a.end - b.end)
  const merged = []
  for (const item of sorted) {
    const last = merged[merged.length - 1]
    if (last && item.start <= last.end) last.end = Math.max(last.end, item.end)
    else merged.push(item)
  }
  return merged
}

function coversSource(base, intervals, source) {
  const merged = mergeIntervals(intervals
    .filter((item) => item.end > base.start && item.start < base.end)
    .map((item) => ({ start: Math.max(base.start, item.start), end: Math.min(base.end, item.end) })))
  let cursor = base.start
  for (const item of merged) {
    if (item.start > cursor && /\S/.test(source.slice(cursor, item.start))) return false
    cursor = Math.max(cursor, item.end)
    if (cursor >= base.end) return true
  }
  return cursor >= base.end || !(/\S/.test(source.slice(cursor, base.end)))
}

/**
 * Adaptive map step. A normal window is one model call; if a dense window
 * exceeds the model's output budget or returns malformed JSON, only that
 * window is subdivided (with a small overlap) and its successful children
 * cover the original text range. Other windows continue normally.
 */
async function extractAdaptivePartials(ctx, { fileName, command, tasks, content, report = () => {}, totalBase = tasks.length, completedBase = 0, signal }) {
  const queue = tasks.map((task) => ({
    ...task,
    baseIndex: task.baseIndex ?? task.index,
    depth: (task.depth || 0),
    overlap: task.overlap ?? CHUNK_OVERLAP_CHARS,
  }))
  const baseByIndex = new Map(queue.map((task) => [task.baseIndex, task]))
  const intervals = new Map(queue.map((task) => [task.baseIndex, []]))
  const covered = new Set()
  const successes = []
  const leafErrors = []
  let splits = 0
  let order = 0
  let chosenModel

  async function worker() {
    while (true) {
      if (signal?.aborted) return
      const task = queue.shift()
      if (!task) return
      const doneNow = () => completedBase + covered.size
      report({
        stage: 'map', done: doneNow(), total: totalBase,
        detail: task.depth === 0
          ? `正在分块精读第 ${task.baseIndex}/${totalBase} 段（${task.text.length} 字）…`
          : `第 ${task.baseIndex} 段响应超出预算，正在读取更小窗口（${task.text.length} 字）…`,
      })
      let success
      let lastFailure
      for (let attempt = 0; attempt < 2 && !success; attempt += 1) {
        try {
          const chunkView = task.depth === 0
            ? { index: task.baseIndex, total: totalBase, start: task.start, end: task.end, text: task.text, overlap: task.overlap }
            : { index: task.baseIndex, total: totalBase, start: task.start, end: task.end, text: task.text, overlap: task.overlap, label: task.label }
          const result = await generate(ctx, {
            system: extractionChunkSystem(command, fileName, chunkView),
            prompt: extractionChunkUser(fileName, chunkView),
            kind: 'import',
            signal,
          })
          const parsed = parseJsonFromModel(result.text)
          if (!parsed) {
            const invalid = new Error('模型分片输出不是有效 JSON')
            invalid.code = 'INVALID_MODEL_JSON'
            throw invalid
          }
          const normalized = normalizeStructured(parsed, fileName)
          success = {
            baseIndex: task.baseIndex, partStart: task.start, partEnd: task.end,
            order: order++, depth: task.depth, parsed, normalized, model: result.model,
          }
          if (!chosenModel) chosenModel = result.model
        } catch (error) {
          if (signal?.aborted) return
          lastFailure = error
          const canSplitNow = ['MODEL_OUTPUT_LIMIT', 'INVALID_MODEL_JSON'].includes(error?.code)
            && task.text.length >= MIN_SPLIT_TARGET_CHARS * 2
            && task.depth < 4
          if (canSplitNow) break
          if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 700))
        }
      }
      if (success) {
        if (signal?.aborted) return
        successes.push(success)
        const list = intervals.get(task.baseIndex)
        list.push({ start: task.start, end: task.end })
        const base = baseByIndex.get(task.baseIndex)
        if (base && coversSource(base, list, content)) covered.add(task.baseIndex)
        report({
          stage: 'map', done: doneNow(), total: totalBase,
          detail: `分块精读进度 ${doneNow()}/${totalBase}${task.depth > 0 ? '（已用较小窗口恢复）' : ''}。`,
        })
        continue
      }
      const recoverable = ['MODEL_OUTPUT_LIMIT', 'INVALID_MODEL_JSON'].includes(lastFailure?.code)
        && task.text.length >= MIN_SPLIT_TARGET_CHARS * 2
        && task.depth < 4
      if (recoverable) {
        const childTarget = Math.max(MIN_SPLIT_TARGET_CHARS, Math.floor(task.text.length / 2))
        const childOverlap = Math.min(task.overlap, Math.floor(childTarget / 4))
        const parts = splitSourceIntoChunks(task.text, { target: childTarget, overlap: childOverlap, directLimit: childTarget })
        if (parts.length > 1) {
          splits += 1
          const children = parts.map((part, index) => ({
            ...part,
            index: task.baseIndex, total: totalBase, baseIndex: task.baseIndex,
            depth: task.depth + 1, overlap: childOverlap,
            start: task.start + part.start, end: task.start + part.end,
            label: `第 ${task.baseIndex} 段的补读窗口 ${index + 1}/${parts.length}（${part.text.length} 字）`,
          }))
          queue.unshift(...children)
          report({
            stage: 'map', done: doneNow(), total: totalBase,
            detail: `第 ${task.baseIndex} 段响应超出输出预算，已自动拆成 ${children.length} 个更小窗口继续读取…`,
          })
          continue
        }
      }
      leafErrors.push({
        baseIndex: task.baseIndex, start: task.start, end: task.end,
        depth: task.depth, error: cleanError(lastFailure).slice(0, 240),
      })
    }
  }

  await Promise.all(Array.from({ length: Math.min(CHUNK_CONCURRENCY, Math.max(1, queue.length)) }, () => worker()))
  if (signal?.aborted) throw Object.assign(new Error('已停止提取，已保存的旧内容保持不变。'), { code: 'USER_CANCELLED' })
  successes.sort((a, b) => a.partStart - b.partStart || a.order - b.order)
  const failedBases = [...new Set(leafErrors.map((item) => item.baseIndex))].filter((index) => !covered.has(index))
  const failures = failedBases.map((baseIndex) => {
    const parts = leafErrors.filter((item) => item.baseIndex === baseIndex)
    const deepest = [...parts].sort((a, b) => b.depth - a.depth)[0]
    return {
      chunk: baseIndex,
      error: deepest?.error || '模型未能返回该片段的有效结果',
      failedParts: parts.map((item) => ({ start: item.start, end: item.end, error: item.error })),
    }
  })
  return {
    partials: successes.map((item) => ({
      chunkIndex: item.baseIndex, parsed: item.parsed, normalized: item.normalized, model: item.model,
    })),
    failures,
    coveredBaseIndices: [...covered],
    splitCount: splits,
    model: chosenModel,
  }
}

/**
 * Map-reduce reading for long documents. Each chunk is extracted by the
 * currently selected DSH model in parallel (bounded), then the catalog entries
 * are coalesced, relations/questions resolved against the complete point set,
 * and the document title/subject/summary synthesized once from all chunks.
 */
async function extractLongStructured(ctx, { fileName, content, command, report = () => {}, signal }) {
  const chunks = splitSourceIntoChunks(content)
  const startedAt = Date.now()
  report({ stage: 'map', done: 0, total: chunks.length, detail: `正在准备分块精读（共 ${chunks.length} 段，最多 ${CHUNK_CONCURRENCY} 段并行）…` })
  const adaptive = await extractAdaptivePartials(ctx, { fileName, command, tasks: chunks, content, report, totalBase: chunks.length, signal })
  const partials = adaptive.partials
  const failures = adaptive.failures
  const chosenModel = adaptive.model
  if (!partials.length) throw new Error(`长资料分片提取全部失败：${failures[0]?.error || '模型未能返回有效结果'}`)

  const mergedPoints = coalesceMappedPoints(partials)
  const rawRelations = partials.flatMap((item) => {
    const source = item.parsed.relations ?? item.parsed.edges
    return Array.isArray(source) ? source : []
  })
  const rawQuestions = partials.flatMap((item) => {
    const source = item.parsed.questions ?? item.parsed.quizzes
    return Array.isArray(source) ? source : []
  })
  const baseName = fileName.replace(/\.[^.]+$/, '') || '未命名资料'
  const firstStructuredTitle = partials.find((item) => item.normalized.title && item.normalized.title !== baseName)?.normalized.title
  const subjectCounts = new Map()
  for (const point of mergedPoints) {
    if (!point.subject) continue
    subjectCounts.set(point.subject, (subjectCounts.get(point.subject) || 0) + 1)
  }
  const majoritySubject = [...subjectCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  const partialSummaries = partials.map((item) => item.normalized.summary).filter(Boolean)
  let title = firstStructuredTitle || baseName
  let subject = majoritySubject
  let summary = clip(partialSummaries.join(' '), 1800)
  const warnings = []
  for (const failure of failures) {
    warnings.push(`第 ${failure.chunk} 段未能读取（${failure.error}），其余片段已保留。`)
  }

  // One short, bounded call summarizes the whole document from per-chunk
  // summaries instead of from the full raw text.
  try {
    report({ stage: 'synthesize', done: chunks.length, total: chunks.length, detail: '分片精读完成，正在生成全篇标题与摘要…' })
    const notes = partials.map((item) => `第${item.chunkIndex}段：${clip(item.normalized.summary || item.normalized.title || '（本段无摘要）', 100)}`)
    const digested = await generate(ctx, { system: digestSystem(), prompt: digestUser(fileName, notes), kind: 'import', signal })
    const parsedDigest = parseJsonFromModel(digested.text)
    if (parsedDigest) {
      if (typeof parsedDigest.title === 'string' && parsedDigest.title.trim()) title = clip(parsedDigest.title.trim(), 140)
      const normalizedSubject = normalizeSubject(parsedDigest.subject)
      if (normalizedSubject) subject = normalizedSubject
      if (typeof parsedDigest.summary === 'string' && parsedDigest.summary.trim()) summary = clip(parsedDigest.summary.trim(), 1800)
    } else {
      warnings.push('全篇总览不是有效 JSON，标题与摘要使用分片结果合并。')
    }
  } catch (error) {
    if (signal?.aborted) throw error
    warnings.push(`全篇总览生成失败（${cleanError(error)}），标题与摘要使用分片结果合并。`)
  }
  const structured = normalizeStructured({
    title,
    ...(subject ? { subject } : {}),
    summary,
    catalogVersion: CATALOG_VERSION,
    organization: 'encyclopedia',
    points: mergedPoints,
    relations: rawRelations,
    questions: rawQuestions,
  }, fileName)
  report({ stage: 'finish', done: chunks.length, total: chunks.length, detail: '正在整理并保存提取结果…' })
  return {
    structured,
    model: chosenModel,
    warnings,
    stats: {
      mode: 'chunked-map-reduce',
      chunks: chunks.length,
      completedChunks: adaptive.coveredBaseIndices.length,
      failedChunks: failures,
      adaptiveSplits: adaptive.splitCount,
      chunkTargetChars: CHUNK_TARGET_CHARS,
      overlapChars: CHUNK_OVERLAP_CHARS,
      chunkMaxPoints: CHUNK_MAX_POINTS,
      chunkMaxQuestions: CHUNK_MAX_QUESTIONS,
      minSplitTargetChars: MIN_SPLIT_TARGET_CHARS,
      concurrency: Math.min(CHUNK_CONCURRENCY, chunks.length),
      elapsedMs: Date.now() - startedAt,
    },
  }
}

function questionIdentity(question) {
  return [
    String(question?.question || '').replace(/\s+/g, ' ').trim().toLowerCase(),
    String(question?.answer || '').replace(/\s+/g, ' ').trim().toLowerCase(),
    (Array.isArray(question?.options) ? question.options : []).map((item) => String(item).replace(/\s+/g, ' ').trim().toLowerCase()).join('\u0001'),
  ].join('\u0000')
}

/**
 * Read only the windows that failed in an earlier map-reduce pass, then merge
 * their normalized structures into the existing document. Existing point and
 * question IDs stay intact so learning progress is never invalidated.
 */
async function repairFailedChunks(ctx, { fileName, content, command, document: original, report = () => {}, signal }) {
  const startedAt = Date.now()
  const oldStats = original?.extraction?.large
  if (!oldStats || !Array.isArray(oldStats.failedChunks) || !oldStats.failedChunks.length) {
    throw badRequest('这份资料没有需要补齐的失败片段。')
  }
  const oldTarget = Number(oldStats.chunkTargetChars) || CHUNK_TARGET_CHARS
  const oldOverlap = Number.isFinite(Number(oldStats.overlapChars)) ? Number(oldStats.overlapChars) : CHUNK_OVERLAP_CHARS
  const baseChunks = splitSourceIntoChunks(content, { target: oldTarget, overlap: oldOverlap, directLimit: oldTarget })
  const attempted = new Set(oldStats.failedChunks.map((item) => Number(item.chunk)).filter((index) => Number.isInteger(index)))
  const tasks = baseChunks.filter((chunk) => attempted.has(chunk.index))
  if (!tasks.length) throw badRequest('没有找到可以补齐的失败片段；原文分块方式可能已变化，请使用「重新精读」。')
  const completedBase = Math.max(0, baseChunks.length - attempted.size)
  report({ stage: 'map', done: completedBase, total: baseChunks.length, detail: `正在只补读 ${tasks.length} 个失败片段（成功片段保持不动）…` })
  const repaired = await extractAdaptivePartials(ctx, {
    fileName, command, tasks: tasks.map((chunk) => ({ ...chunk, baseIndex: chunk.index })),
    content, report, totalBase: baseChunks.length, completedBase, signal,
  })
  if (!repaired.partials.length) {
    throw new Error(`补读仍未成功：${repaired.failures[0]?.error || '模型未能返回有效结果'}。原资料与已有学习记录保持不变。`)
  }
  const oldPoints = Array.isArray(original.points) ? original.points : []
  const oldIdByUnit = new Map(oldPoints.filter((point) => point.unitId).map((point) => [point.unitId, point.id]))
  const mergedRawPoints = coalesceMappedPoints([
    { normalized: { points: oldPoints } },
    ...repaired.partials.map((item) => ({ normalized: { points: item.normalized.points || [] } })),
  ])
  const oldRelations = Array.isArray(original.relations) ? original.relations : []
  const oldQuestions = Array.isArray(original.questions) ? original.questions : []
  let title = original.title
  let subject = original.subject
  let summary = original.summary
  const newRawRelations = repaired.partials.flatMap((item) => {
    const source = item.parsed.relations ?? item.parsed.edges
    return Array.isArray(source) ? source : []
  })
  const newRawQuestions = repaired.partials.flatMap((item) => {
    const source = item.parsed.questions ?? item.parsed.quizzes
    return Array.isArray(source) ? source : []
  })
  const candidate = normalizeStructured({
    title,
    ...(subject ? { subject } : {}),
    summary,
    catalogVersion: CATALOG_VERSION,
    organization: 'encyclopedia',
    points: mergedRawPoints,
    relations: [...oldRelations, ...newRawRelations],
    questions: newRawQuestions,
  }, fileName)
  // Keep every old point ID. New points from repaired children receive normal
  // fresh IDs and are subsequently linked by enrichStudyDocument.
  const points = candidate.points.map((point) => {
    const oldId = point.unitId ? oldIdByUnit.get(point.unitId) : undefined
    return oldId ? { ...point, id: oldId } : point
  })
  const seenQuestions = new Set()
  const questions = []
  for (const question of [...oldQuestions, ...candidate.questions]) {
    const key = questionIdentity(question)
    if (seenQuestions.has(key)) continue
    seenQuestions.add(key)
    questions.push(question)
  }
  const covered = new Set(repaired.coveredBaseIndices)
  const oldFailedKept = oldStats.failedChunks.filter((item) => !attempted.has(Number(item.chunk)))
  const failedChunks = [...oldFailedKept, ...repaired.failures]
  const warningPattern = /^第\s+(\d+)\s+段未能读取/
  let otherWarnings = (Array.isArray(original.extraction?.warnings) ? original.extraction.warnings : []).filter((text) => {
    const matched = warningPattern.exec(String(text))
    return !matched || !attempted.has(Number(matched[1]))
  })
  const newWarnings = repaired.failures.map((failure) => `第 ${failure.chunk} 段未能读取（${failure.error}），其余片段已保留。`)
  // A malformed Unicode character could also have broken the earlier
  // whole-document digest. Once every chunk is present, retry that small call
  // from the saved summaries so a repaired document no longer keeps a stale
  // "titles/summary fell back" warning.
  const hadDigestWarning = otherWarnings.some((text) => String(text).startsWith('全篇总览'))
  if (failedChunks.length === 0 && hadDigestWarning) {
    try {
      report({ stage: 'synthesize', done: baseChunks.length, total: baseChunks.length, detail: '失败片段已补齐，正在重新生成全篇标题与摘要…' })
      const repairedNotes = repaired.partials.map((item) => `第${item.chunkIndex}段（补回）：${clip(item.normalized.summary || item.normalized.title || '（本段无摘要）', 100)}`)
      const notes = [`既有分篇摘要：${clip(String(original.summary || ''), 1600)}`, ...repairedNotes]
      const digested = await generate(ctx, { system: digestSystem(), prompt: digestUser(fileName, notes), kind: 'import', signal })
      const parsedDigest = parseJsonFromModel(digested.text)
      if (parsedDigest) {
        let refreshed = false
        if (typeof parsedDigest.title === 'string' && parsedDigest.title.trim()) {
          title = clip(parsedDigest.title.trim(), 140)
          refreshed = true
        }
        const normalizedSubject = normalizeSubject(parsedDigest.subject)
        if (normalizedSubject) {
          subject = normalizedSubject
          refreshed = true
        }
        if (typeof parsedDigest.summary === 'string' && parsedDigest.summary.trim()) {
          summary = clip(parsedDigest.summary.trim(), 1800)
          refreshed = true
        }
        if (refreshed) otherWarnings = otherWarnings.filter((text) => !String(text).startsWith('全篇总览'))
      }
    } catch (error) {
      if (signal?.aborted) throw error
      // Keep the original transparent warning if the optional retry fails.
    }
  }
  const warnings = [...new Set([...otherWarnings, ...newWarnings])].slice(0, 30)
  const large = {
    ...oldStats,
    completedChunks: baseChunks.length - failedChunks.length,
    failedChunks,
    adaptiveSplits: (Number(oldStats.adaptiveSplits) || 0) + repaired.splitCount,
    repairedAt: new Date().toISOString(),
    lastRepair: {
      attempted: attempted.size,
      recovered: covered.size,
      remaining: repaired.failures.length,
      elapsedMs: Date.now() - startedAt,
    },
  }
  const extraction = { ...(original.extraction || {}), warnings, large }
  const document = enrichStudyDocument({
    ...original,
    updatedAt: new Date().toISOString(),
    model: repaired.model || original.model,
    title: candidate.title || title,
    ...(candidate.subject || subject ? { subject: candidate.subject || subject } : {}),
    summary: candidate.summary || summary,
    points,
    relations: candidate.relations,
    questions,
    rawText: content,
    extraction,
    note: undefined,
  })
  return {
    document, model: repaired.model || original.model, extraction,
    repairedChunks: covered.size, attemptedChunks: attempted.size, remainingChunks: repaired.failures.length,
  }
}

function stripFence(text) {
  const trimmed = text.trim()
  const fenced = /^```(?:json)?\s*([\s\S]*?)```\s*$/i.exec(trimmed)
  if (fenced) return fenced[1].trim()
  const anywhere = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed)
  return anywhere ? anywhere[1].trim() : trimmed
}

function parseJsonFromModel(text) {
  const base = stripFence(text)
  const candidates = [base]
  const first = base.indexOf('{')
  const last = base.lastIndexOf('}')
  if (first >= 0 && last > first) candidates.push(base.slice(first, last + 1))
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    } catch {}
  }
  return undefined
}

function normalizeType(type) {
  const raw = String(type ?? '').trim().toLowerCase()
  if (/包含|组成|分类|contain|part|compos/.test(raw)) return '包含'
  if (/先修|前置|prereq|learn.*before/.test(raw)) return '先修'
  if (/易混|混淆|对比|confus|contrast/.test(raw)) return '易混'
  if (/关联|相关|relat|associ|see/.test(raw)) return '关联'
  return undefined
}

function normalizeKeyFormula(value) {
  let formula = typeof value === 'string' ? value.trim() : ''
  if (!formula) return ''
  const display = /^\$\$([\s\S]*)\$\$$/.exec(formula)
  const inline = /^\$([^$][\s\S]*)\$$/.exec(formula)
  const bracket = /^\\\[([\s\S]*)\\\]$/.exec(formula)
  formula = (display?.[1] || inline?.[1] || bracket?.[1] || formula).trim()
  return clip(formula, 2400)
}

function normalizeDerivation(value) {
  let items = []
  if (Array.isArray(value)) items = value
  else if (typeof value === 'string' && value.trim()) {
    items = value.split(/\r?\n+/).map((line) => line.trim()).filter(Boolean)
  }
  const steps = []
  for (const item of items) {
    let text = ''
    if (typeof item === 'string') text = item
    else if (item && typeof item === 'object') {
      const title = String(item.title ?? item.name ?? item.label ?? '').trim()
      const body = String(item.text ?? item.explanation ?? item.description ?? item.content ?? '').trim()
      const formula = String(item.formula ?? item.expression ?? item.equation ?? '').trim()
      text = [title ? `${title}：` : '', body, formula ? (formula.includes('$') ? formula : `$$${formula}$$`) : ''].filter(Boolean).join(' ')
    }
    // The reader supplies its own ordered "01, 02, ..." rail. Models often
    // mirror that by starting each item with "第 1 步：" or "1."; remove that
    // duplicated index while preserving the actual step content.
    text = text.trim().replace(/^\s*(?:(?:第\s*)?\d+\s*步\s*[：:、.\-]?\s*|(?:(?:细讲|要点|细节点|补充说明)\s*)\d+\s*[：:、.\-]\s*|第?\s*\d+\s*[.)、:：]\s*|步骤\s*\d+\s*[：:、.\-]?\s*|[①-⑨]\s*|[-*•]\s*)/, '').trim()
    if (text) steps.push(clip(text, 3600))
    if (steps.length >= 12) break
  }
  return steps
}

function normalizeStructured(parsed, fileName) {
  const nameOf = (value) => {
    if (value && typeof value === 'object') {
      return clip(value.unitId ?? value.catalogId ?? value.catalogUnitId ?? value.knowledgeUnitId ?? value.name ?? value.title ?? value.point ?? value.id ?? '', 120).trim()
    }
    return clip(value ?? '', 120).trim()
  }
  const baseTitle = fileName.replace(/\.[^.]+$/, '') || '未命名资料'
  const title = clip(String(parsed?.title || baseTitle).trim(), 140) || baseTitle
  let subject = normalizeSubject(parsed?.subject ?? parsed?.discipline ?? parsed?.domain)
  const summary = clip(String(parsed?.summary || parsed?.overview || '').trim(), 1800)
  const rawPoints = Array.isArray(parsed?.points)
    ? parsed.points
    : Array.isArray(parsed?.knowledgePoints)
      ? parsed.knowledgePoints
      : Array.isArray(parsed?.kps)
        ? parsed.kps
        : []
  const catalogDeclared = parsed?.catalogVersion === CATALOG_VERSION
    || parsed?.organization === 'encyclopedia'
    || rawPoints.some((raw) => raw && typeof raw === 'object' && ['unitId', 'catalogId', 'catalogUnitId', 'knowledgeUnitId', 'keyFormula', 'derivation'].some((key) => key in raw))
  const byKey = new Map()
  for (const raw of rawPoints) {
    const obj = typeof raw === 'string' ? { name: raw } : raw
    if (!obj || typeof obj !== 'object') continue
    const pointName = nameOf(obj.name ?? obj.title ?? obj.concept)
    const catalogRef = obj.unitId ?? obj.catalogId ?? obj.catalogUnitId ?? obj.knowledgeUnitId
      ?? obj.unit ?? obj.unitName ?? obj.catalogName ?? obj.name ?? obj.title ?? obj.concept
    const entry = resolveCatalogUnit(typeof catalogRef === 'object' ? catalogRef : { unitId: catalogRef, name: catalogRef })
    if (catalogDeclared && !entry) continue
    if (!entry && !pointName) continue
    let key
    let candidate
    if (entry) {
      const modelTags = Array.isArray(obj.tags) ? obj.tags.map((x) => clip(String(x).trim(), 32)).filter(Boolean) : []
      const derivation = normalizeDerivation(obj.derivation ?? obj.derivations ?? obj.steps ?? obj.derivationSteps)
      const subpoints = normalizeDerivation(obj.subpoints ?? obj.detailedPoints ?? obj.details ?? obj.keyPoints ?? obj.explanationPoints).slice(0, 12)
      const definition = clip(String(obj.definition || obj.desc || obj.description || obj.content || '').trim(), 6000)
      candidate = {
        id: randomUUID(),
        unitId: entry.unit.id,
        name: entry.unit.name,
        subject: entry.subject,
        branch: entry.branch.name,
        branchId: entry.branch.id,
        chapter: entry.unit.chapter || `${entry.subjectName} / ${entry.branch.name}`,
        definition,
        subpoints,
        keyFormula: normalizeKeyFormula(obj.keyFormula ?? obj.formula ?? obj.coreFormula ?? obj.formulaLatex ?? ''),
        derivation,
        why: clip(String(obj.why || obj.importance || obj.note || obj.usage || '').trim(), 2200),
        tags: [...new Set([...modelTags, entry.branch.name, entry.unit.name])].slice(0, 10),
        catalogKeywords: [...new Set([...entry.unit.keywords, entry.branch.name, entry.unit.name])].slice(0, 20),
        catalogVersion: CATALOG_VERSION,
      }
      key = `catalog:${entry.unit.id}`
    } else if (!catalogDeclared) {
      key = pointName.toLowerCase()
      candidate = {
      id: randomUUID(),
      name: pointName,
      ...(normalizeSubject(obj.subject ?? obj.discipline) ? { subject: normalizeSubject(obj.subject ?? obj.discipline) } : {}),
      chapter: clip(String(obj.chapter || obj.chapterPath || obj.category || '未分章').trim(), 180) || '未分章',
      definition: clip(String(obj.definition || obj.desc || obj.description || obj.content || '').trim(), 5000),
      subpoints: normalizeDerivation(obj.subpoints ?? obj.detailedPoints ?? obj.details ?? obj.keyPoints ?? obj.explanationPoints).slice(0, 12),
      why: clip(String(obj.why || obj.importance || obj.note || obj.usage || '').trim(), 1600),
      tags: Array.isArray(obj.tags) ? [...new Set(obj.tags.map((x) => clip(String(x).trim(), 32)).filter(Boolean))].slice(0, 6) : [],
      }
    }
    if (!candidate) continue
    const old = byKey.get(key)
    const richness = (point) => (point.definition?.length || 0) + (point.subpoints?.join('').length || 0) + (point.derivation?.join('').length || 0) + (point.why?.length || 0)
    if (!old || richness(candidate) > richness(old)) byKey.set(key, { ...candidate, id: old?.id || candidate.id })
  }
  const points = [...byKey.values()]
  if (!subject) subject = points.find((point) => point.subject)?.subject
  const names = new Map()
  for (const point of points) {
    names.set(point.name.toLowerCase(), point.name)
    if (point.unitId) names.set(point.unitId.toLowerCase(), point.name)
  }
  const rawRelations = Array.isArray(parsed?.relations) ? parsed.relations : Array.isArray(parsed?.edges) ? parsed.edges : []
  const relSeen = new Set()
  const relations = []
  for (const raw of rawRelations) {
    if (!raw || typeof raw !== 'object') continue
    const resolveEndpoint = (value) => {
      const rawName = nameOf(value)
      const direct = names.get(rawName.toLowerCase())
      if (direct) return direct
      const catalogEntry = resolveCatalogUnit(value)
      return catalogEntry ? names.get(catalogEntry.unit.id.toLowerCase()) : undefined
    }
    const from = resolveEndpoint(raw.from ?? raw.source ?? raw.src)
    const to = resolveEndpoint(raw.to ?? raw.target ?? raw.dst)
    const type = normalizeType(raw.type ?? raw.kind ?? raw.relation)
    if (!from || !to || from === to || !type) continue
    const key = `${from.toLowerCase()}\u0000${to.toLowerCase()}\u0000${type}`
    if (relSeen.has(key)) continue
    relSeen.add(key)
    relations.push({ id: randomUUID(), from, to, type, evidence: clip(String(raw.evidence || raw.reason || raw.basis || '').trim(), 900) || '模型提取的概念关系（未提供单独依据）' })
  }
  // Several extraction windows can describe the same boundary in opposite
  // directions (for example “coordinates → vectors” and “vectors → planes”).
  // Keep a prerequisite graph acyclic: accept the best-evidenced edge first,
  // then skip only an edge that would create a directed cycle.
  const prerequisiteIds = new Set()
  const prerequisiteEdges = new Map()
  const prereqCandidates = relations
    .filter((relation) => relation.type === '先修')
    .sort((a, b) => b.evidence.length - a.evidence.length)
  for (const relation of prereqCandidates) {
    const fromKey = relation.from.toLowerCase()
    const toKey = relation.to.toLowerCase()
    const canReach = (start, target) => {
      const seen = new Set()
      const stack = [start]
      while (stack.length) {
        const current = stack.pop()
        if (current === target) return true
        if (seen.has(current)) continue
        seen.add(current)
        for (const next of prerequisiteEdges.get(current) || []) stack.push(next)
      }
      return false
    }
    if (canReach(toKey, fromKey)) continue
    prerequisiteIds.add(relation.id)
    if (!prerequisiteEdges.has(fromKey)) prerequisiteEdges.set(fromKey, [])
    prerequisiteEdges.get(fromKey).push(toKey)
  }
  const acyclicRelations = relations.filter((relation) => relation.type !== '先修' || prerequisiteIds.has(relation.id))
  const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : Array.isArray(parsed?.quizzes) ? parsed.quizzes : []
  const questions = []
  const questionSeen = new Set()
  for (const raw of rawQuestions) {
    const obj = typeof raw === 'string' ? { question: raw } : raw
    if (!obj || typeof obj !== 'object') continue
    const stem = clip(String(obj.question ?? obj.stem ?? obj.q ?? '').trim(), 1800)
    let answer = clip(String(obj.answer ?? obj.correctAnswer ?? obj.reference ?? '').trim(), 1800)
    const options = Array.isArray(obj.options) ? obj.options.map((x) => clip(String(x ?? '').trim(), 420)).filter(Boolean).slice(0, 6) : []
    let correctOption
    const rawCorrect = obj.correctOption ?? obj.answerIndex ?? obj.correctIndex
    if (Number.isInteger(Number(rawCorrect)) && Number(rawCorrect) >= 0 && (options.length === 0 || Number(rawCorrect) < options.length)) correctOption = Number(rawCorrect)
    if (!answer && correctOption !== undefined && options[correctOption]) answer = options[correctOption]
    if (!stem || !answer) continue
    const questionKey = [
      stem.replace(/\s+/g, ' ').trim().toLowerCase(),
      answer.replace(/\s+/g, ' ').trim().toLowerCase(),
      options.map((item) => item.replace(/\s+/g, ' ').trim().toLowerCase()).join('\u0001'),
    ].join('\u0000')
    if (questionSeen.has(questionKey)) continue
    questionSeen.add(questionKey)
    const linked = names.get(nameOf(obj.point ?? obj.kp ?? obj.knowledgePoint).toLowerCase()) || ''
    const sourcePage = Number.isInteger(Number(obj.sourcePage ?? obj.page)) && Number(obj.sourcePage ?? obj.page) > 0 ? Number(obj.sourcePage ?? obj.page) : undefined
    const sourceKindRaw = String(obj.sourceKind ?? obj.origin ?? '').trim().toLowerCase()
    const sourceKind = /textbook|exercise|原书|课后|教材/.test(sourceKindRaw) ? 'textbook-exercise' : (/generated|自编|生成/.test(sourceKindRaw) ? 'generated' : (obj.sourceQuote ? 'textbook-exercise' : 'generated'))
    const abilityDimension = clip(String(obj.abilityDimension ?? obj.dimensionId ?? obj.dimension ?? '').trim().toLowerCase(), 24)
    questions.push({
      id: randomUUID(),
      type: clip(String(obj.type || obj.qtype || '简答').trim(), 24) || '简答',
      question: stem,
      answer,
      explanation: clip(String(obj.explanation || obj.analysis || '').trim(), 2400),
      point: linked,
      ...(options.length ? { options, ...(correctOption !== undefined ? { correctOption } : {}) } : {}),
      sourceKind,
      ...(sourcePage !== undefined ? { sourcePage } : {}),
      ...(obj.sourceQuote ? { sourceQuote: clip(String(obj.sourceQuote), 900) } : {}),
      ...(abilityDimension ? { abilityDimension } : {}),
    })
    if (questions.length >= 200) break
  }
  if (points.length > 80) points.length = 80
  const organized = points.some((point) => point.catalogVersion === CATALOG_VERSION)
  return {
    title,
    ...(subject ? { subject } : {}),
    summary,
    ...(organized ? { catalogVersion: CATALOG_VERSION, organization: 'encyclopedia' } : {}),
    points,
    relations: acyclicRelations,
    questions,
  }
}

function publicDocument(doc) {
  if (!doc) return doc
  const { rawText, rawAnalysis, ...rest } = doc
  return { ...rest, rawLength: typeof rawText === 'string' ? rawText.length : 0, hasRawAnalysis: Boolean(rawAnalysis) }
}

function publicState(state) {
  return {
    commands: state.commands,
    catalog: publicCatalog(),
    documents: state.documents.map((doc) => {
      const ready = enrichStudyDocument(doc)
      return {
        ...publicDocument(ready),
        subject: classifyMaterial(ready),
        points: (ready.points || []).map((point) => ({ ...point, subject: classifyMaterial(ready, point) })),
      }
    }),
    history: state.history,
    ability: normalizeAbility(state.ability),
    attempts: Array.isArray(state.attempts) ? state.attempts : [],
    english: normalizeEnglish(state.english),
  }
}

function badRequest(message) {
  const error = new Error(message)
  error.statusCode = 400
  return error
}

function normalizeCommand(input, fallbackScope) {
  if (!input || typeof input !== 'object') throw badRequest('预命令格式不正确。')
  const title = clip(String(input.title ?? '').trim(), 72).trim()
  const prompt = clip(String(input.prompt ?? '').trim(), 16000).trim()
  const scope = input.scope === 'ask' || input.scope === 'import' ? input.scope : fallbackScope
  const description = clip(String(input.description ?? '').trim(), 220).trim()
  if (!title) throw badRequest('预命令需要标题。')
  if (!prompt) throw badRequest(`预命令「${title}」需要提示词内容。`)
  if (!scope) throw badRequest(`预命令「${title}」需要指定用途。`)
  return {
    id: typeof input.id === 'string' && input.id.trim() ? clip(input.id.trim(), 80) : randomUUID(),
    title,
    scope,
    description,
    prompt,
    ...(input.builtin ? { builtin: true } : {}),
  }
}

function validateCommands(input) {
  if (!Array.isArray(input)) throw badRequest('commands 必须是数组。')
  if (input.length === 0) throw badRequest('至少保留一条预命令。')
  if (input.length > MAX_COMMANDS) throw badRequest(`预命令最多 ${MAX_COMMANDS} 条。`)
  const commands = input.map((item) => normalizeCommand(item))
  if (new Set(commands.map((x) => x.id)).size !== commands.length) throw badRequest('预命令 id 不可重复。')
  if (!commands.some((x) => x.scope === 'import')) throw badRequest('至少保留一条「导入提取」预命令。')
  if (!commands.some((x) => x.scope === 'ask')) throw badRequest('至少保留一条「资料问答」预命令。')
  return commands
}

function modelDigest(doc) {
  const lines = [`《${doc.title}》（原文件：${doc.name}；预设：${doc.commandTitle || '—'}）`, `摘要：${clip(doc.summary || '（无摘要）', 900)}`]
  for (const p of doc.points || []) {
    const derivation = Array.isArray(p.derivation) && p.derivation.length
      ? `；推导：${p.derivation.slice(0, 8).map((step, index) => `${index + 1}. ${clip(step, 520)}`).join(' ')}`
      : ''
    lines.push(`- [${p.chapter}] ${p.name}：${clip(p.definition || '', 520)}${p.keyFormula ? `；核心公式：${clip(p.keyFormula, 300)}` : ''}${derivation}${p.why ? `（要点：${clip(p.why, 220)}）` : ''}`)
  }
  if (doc.relations?.length) {
    lines.push(`核心关系：${doc.relations.slice(0, 24).map((r) => `${r.from} —${r.type}→ ${r.to}`).join('；')}`)
  }
  return lines.join('\n')
}

function buildDigest(docs, selectedDocId) {
  let chosen = selectedDocId && selectedDocId !== 'all' ? docs.filter((d) => d.id === selectedDocId) : docs
  if (selectedDocId !== 'all' && selectedDocId && !chosen.length) throw new Error('所选资料已不存在，请刷新后重试。')
  if (!chosen.length) throw new Error('资料库还是空的，请先在「资料库」导入一份资料。')
  chosen = chosen.slice(0, 16)
  const perDoc = Math.max(1600, Math.floor(30_000 / chosen.length))
  const pieces = []
  let used = 0
  for (const doc of chosen) {
    const text = modelDigest(doc)
    const remaining = 34_000 - used
    if (remaining <= 200) break
    const piece = clip(text, Math.min(perDoc, remaining))
    pieces.push(piece)
    used += piece.length
  }
  return pieces.join('\n\n---\n\n')
}

function answerSystem(command) {
  return `你是「学习研究档案」内嵌在 DeepSeek Harness 里的学习助手。请遵循下面的用户预设命令，用中文 Markdown 给出有帮助、可核验的回答。

【用户预命令】
${command.prompt}`
}

function answerUser(digest, question) {
  return `【资料库证据（由已导入资料的知识提取结果组成）】
${digest}

【用户问题】
${question}`
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

function isLoopback(req) {
  const address = req.socket?.remoteAddress
  return address === undefined || address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
}

function isLocalBrowserRequest(req) {
  if (!isLoopback(req)) return false
  const rawHost = String(req.headers?.host || '')
  let host
  try {
    host = new URL(`http://${rawHost}`)
  } catch {
    return false
  }
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(host.hostname)) return false
  const origin = req.headers?.origin
  if (origin !== undefined) {
    try {
      if (new URL(origin).host !== host.host) return false
    } catch {
      return false
    }
  }
  return true
}

function readJsonBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        const error = new Error('请求内容过大，已拒绝。')
        error.statusCode = 413
        reject(error)
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        const error = new Error('请求 JSON 格式不正确。')
        error.statusCode = 400
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

export function apply(ctx, config = {}) {
  const dataDir = typeof config.dataDir === 'string' && config.dataDir.trim()
    ? config.dataDir.trim()
    : join(homedir(), '.dsh', 'dsh-study-assistant-data')
  const stateFile = join(dataDir, 'state.json')
  let tail = Promise.resolve()
  // In-memory, best-effort progress for long map-reduce imports. The client
  // polls while its POST /import is still in flight.
  const importProgress = new Map()
  const jobControllers = new Map()

  function publishProgress(jobId, progress) {
    if (!jobId) return
    importProgress.set(jobId, { ...(importProgress.get(jobId) || {}), ...progress, jobId, updatedAt: new Date().toISOString() })
  }

  function startBackgroundJob(routePath, body, jobId, res) {
    if (!jobId) return sendJson(res, 400, { ok: false, error: '后台任务缺少有效的 jobId。' })
    if (importProgress.get(jobId)?.state === 'running') {
      return sendJson(res, 409, { ok: false, error: '该后台任务仍在处理中，请继续等待原任务完成。' })
    }
    const controller = new AbortController()
    jobControllers.set(jobId, controller)
    publishProgress(jobId, {
      state: 'running', stage: 'queued', done: 0, total: 1, docId: body.docId || '',
      detail: routePath === '/import' ? '已提交后台导入任务，正在准备解析…' : '已提交后台重新精读任务，正在准备原文…',
    })
    // Reply immediately.  A long import (OCR + multiple model calls) can take
    // many minutes; keeping that work behind one HTTP POST lets browser/server
    // request timeouts look like a disconnected plugin even though work goes on.
    sendJson(res, 202, { ok: true, accepted: true, jobId })
    const inner = { ...body, background: false, jobId }
    const fakeReq = Readable.from([Buffer.from(JSON.stringify(inner))])
    fakeReq.method = 'POST'
    fakeReq.url = `${ROUTE}${routePath}`
    fakeReq.headers = { 'content-type': 'application/json', host: '127.0.0.1' }
    fakeReq.socket = {}
    const capture = {
      statusCode: 200, body: '',
      writeHead(status) { this.statusCode = status; return this },
      end(chunk) { if (chunk) this.body += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk) },
    }
    setImmediate(async () => {
      try {
        await handle(fakeReq, capture)
        if (controller.signal.aborted) {
          publishProgress(jobId, { state: 'cancelled', stage: 'cancelled', detail: '已停止，保留已保存的旧内容。', result: undefined })
          return
        }
        let payload
        try { payload = JSON.parse(capture.body) } catch { payload = null }
        const current = importProgress.get(jobId) || {}
        if (capture.statusCode >= 400 || !payload?.ok) {
          const message = payload?.error || `后台任务失败（HTTP ${capture.statusCode}）。`
          publishProgress(jobId, { ...current, state: 'error', stage: 'error', detail: message, error: message, result: undefined })
        } else {
          publishProgress(jobId, { ...current, state: 'done', stage: 'done', done: 1, total: 1, result: payload })
        }
      } catch (error) {
        if (controller.signal.aborted) {
          publishProgress(jobId, { state: 'cancelled', stage: 'cancelled', detail: '已停止，保留已保存的旧内容。', result: undefined })
          return
        }
        const message = cleanError(error)
        publishProgress(jobId, { ...(importProgress.get(jobId) || {}), state: 'error', stage: 'error', detail: message, error: message })
      } finally { jobControllers.delete(jobId) }
    })
  }

  function enqueue(task) {
    const run = tail.then(task, task)
    tail = run.then(() => undefined, () => undefined)
    return run
  }

  // Older builds could mistake a scanned vocabulary book for one enormous
  // dictionary entry.  Re-read its saved raw OCR once with the current local
  // splitter so existing books recover without asking the user to import again.
  function repairLegacyWordbooks(documents) {
    let changed = false
    for (const doc of documents) {
      if (doc?.materialType !== 'wordbook' || typeof doc.rawText !== 'string' || doc.rawText.length < 3000) continue
      if (Array.isArray(doc.words) && doc.words.length > 2) continue
      const parsed = parseWordbook({ name: doc.name || '', content: doc.rawText })
      if (parsed.words.length <= (doc.words?.length || 0)) continue
      doc.words = parsed.words
      doc.title = parsed.title || doc.title
      doc.extraction = {
        ...(doc.extraction || {}),
        warnings: [...new Set([...(doc.extraction?.warnings || []), ...parsed.warnings])],
        repairedAt: new Date().toISOString(),
      }
      changed = true
    }
    return changed
  }

  async function readState() {
    await mkdir(dataDir, { recursive: true })
    try {
      const parsed = JSON.parse(await readFile(stateFile, 'utf8'))
      const next = {
        version: 3,
        commands: upgradeBuiltinCommands(parsed.commands),
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        history: Array.isArray(parsed.history) ? parsed.history : [],
        ability: normalizeAbility(parsed.ability),
        attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
        english: normalizeEnglish(parsed.english),
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      }
      if (repairLegacyWordbooks(next.documents)) await writeState(next)
      return next
    } catch (error) {
      if (error?.code !== 'ENOENT') console.warn('[dsh-study-assistant] state read failed:', cleanError(error))
      return { version: 3, commands: defaultCommands(), documents: [], history: [], ability: normalizeAbility(), attempts: [], english: normalizeEnglish(), updatedAt: new Date().toISOString() }
    }
  }

  async function writeState(state) {
    await mkdir(dataDir, { recursive: true })
    state.updatedAt = new Date().toISOString()
    const tmp = `${stateFile}.${process.pid}.${randomUUID()}.tmp`
    await writeFile(tmp, JSON.stringify(state, null, 2), 'utf8')
    try {
      await rename(tmp, stateFile)
    } catch (error) {
      await unlink(tmp).catch(() => {})
      throw error
    }
  }

  async function handle(req, res) {
    if (!isLocalBrowserRequest(req)) return sendJson(res, 403, { ok: false, error: '仅允许本机 DSH 页面访问。' })
    const url = new URL(req.url || '/', 'http://localhost')
    const sub = url.pathname.startsWith(ROUTE) ? url.pathname.slice(ROUTE.length) || '/' : url.pathname
    try {
      if (req.method === 'GET' && (sub === '/' || sub === '/state')) {
        await tail.catch(() => {})
        const state = await readState()
        return sendJson(res, 200, {
          ok: true,
          state: publicState(state),
          assessment: buildAbilityReport(state),
          model: modelStatus(ctx),
          limits: { uploadChars: MAX_UPLOAD_CHARS, uploadBytes: MAX_UPLOAD_BYTES, documents: MAX_DOCUMENTS },
          dataDir,
          jobs: [...importProgress.values()].filter((job) => Date.now() - Date.parse(job.updatedAt) < 30 * 60_000).map(({ result, ...job }) => job),
        })
      }
      if (req.method === 'GET' && sub.startsWith('/assets/')) {
        let asset = ''
        try {
          asset = decodeURIComponent(sub.slice('/assets/'.length))
        } catch {}
        if (!/^(?:katex(?:\.min)?\.(?:js|css)|fonts\/[A-Za-z0-9_-]+\.woff2)$/.test(asset)) {
          return sendJson(res, 404, { ok: false, error: '资源不存在。' })
        }
        try {
          const content = await readFile(join(SCRIPT_DIR, 'vendor', 'katex', asset))
          const mime = asset.endsWith('.js')
            ? 'text/javascript; charset=utf-8'
            : asset.endsWith('.css')
              ? 'text/css; charset=utf-8'
              : 'font/woff2'
          res.writeHead(200, {
            'content-type': mime,
            'cache-control': 'public, max-age=86400',
            'content-length': content.length,
            'x-content-type-options': 'nosniff',
          })
          res.end(content)
          return
        } catch {
          return sendJson(res, 404, { ok: false, error: '资源不存在。' })
        }
      }
      if (req.method === 'GET' && sub === '/import-progress') {
        const jobId = String(url.searchParams.get('jobId') || '')
        return sendJson(res, 200, { ok: true, progress: /^(?:import-|study-)[A-Za-z0-9_-]{6,90}$/.test(jobId) ? importProgress.get(jobId) || null : null })
      }
      if (req.method === 'GET' && sub === '/dependencies') {
        const checked = await runPython('extract_docs.py', ['--check-deps'], 30_000)
        return sendJson(res, 200, { ok: true, dependencies: checked.report })
      }
      if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '不支持的请求方法。' })
      if (!/^application\/json\b/i.test(String(req.headers?.['content-type'] || ''))) {
        return sendJson(res, 415, { ok: false, error: '请求必须使用 application/json。' })
      }
      const bodyLimit = sub === '/import'
        ? Math.ceil(MAX_UPLOAD_BYTES * 1.38) + 200_000
        : 2_500_000
      const body = await readJsonBody(req, bodyLimit)

      if (sub === '/dependencies/install') {
        const installed = await runPython('extract_docs.py', ['--install-deps'], 300_000)
        return sendJson(res, 200, { ok: true, dependencies: installed.report })
      }
      if (sub === '/jobs/cancel') {
        const ids = [body.jobId, ...(Array.isArray(body.jobIds) ? body.jobIds : [])].filter(Boolean)
        let cancelled = 0
        for (const id of ids) {
          const controller = jobControllers.get(String(id))
          if (controller && !controller.signal.aborted) {
            controller.abort()
            publishProgress(String(id), { state: 'cancelled', stage: 'cancelled', detail: '正在停止任务，已保存的内容不会丢失…' })
            cancelled += 1
          }
        }
        return sendJson(res, 200, { ok: true, cancelled })
      }
      if (sub === '/commands') {
        const commands = validateCommands(body.commands)
        const saved = await enqueue(async () => {
          const state = await readState()
          state.commands = commands
          await writeState(state)
          return commands
        })
        return sendJson(res, 200, { ok: true, commands: saved })
      }
      if (sub === '/commands/restore') {
        const commands = await enqueue(async () => {
          const state = await readState()
          state.commands = defaultCommands()
          await writeState(state)
          return state.commands
        })
        return sendJson(res, 200, { ok: true, commands })
      }
      if (sub === '/ability/targets') {
        const subject = String(body.subject || '')
        const levelId = String(body.levelId || body.level || '')
        if (!RUBRICS[subject]) return sendJson(res, 400, { ok: false, error: '未知的评估学科。' })
        if (!RUBRICS[subject].levels.some((level) => level.id === levelId)) return sendJson(res, 400, { ok: false, error: '所选目标级别不属于该学科。' })
        const updated = await enqueue(async () => {
          const state = await readState()
          state.ability = setAbilityTarget(normalizeAbility(state.ability), subject, levelId)
          await writeState(state)
          return state
        })
        return sendJson(res, 200, { ok: true, ability: updated.ability, assessment: buildAbilityReport(updated) })
      }
      if (sub === '/ability/ratings') {
        const subject = String(body.subject || '')
        if (!RUBRICS[subject]) return sendJson(res, 400, { ok: false, error: '未知的评估学科。' })
        try {
          // Validate the payload before mutating state so malformed dimensions
          // or ratings never leave a partially updated profile behind.
          setAbilityRating(normalizeAbility(), subject, body.ratings)
        } catch (error) {
          return sendJson(res, 400, { ok: false, error: error.message || '自评数据格式不正确。' })
        }
        const updated = await enqueue(async () => {
          const state = await readState()
          state.ability = setAbilityRating(normalizeAbility(state.ability), subject, body.ratings)
          await writeState(state)
          return state
        })
        return sendJson(res, 200, { ok: true, ability: updated.ability, assessment: buildAbilityReport(updated) })
      }
      if (sub === '/attempts') {
        const docId = String(body.docId || '')
        const questionId = String(body.questionId || '')
        const updated = await enqueue(async () => {
          const state = await readState()
          const rawDoc = state.documents.find((item) => item.id === docId)
          if (!rawDoc) throw badRequest('这份资料已不存在，请刷新后重试。')
          const doc = enrichStudyDocument(rawDoc)
          const question = doc.questions.find((item) => item.id === questionId)
          if (!question) throw badRequest('这道题已不存在，请刷新后重试。')
          const point = doc.points.find((item) => item.id === question.pointId)
          if (!point) throw badRequest('这道题还没有绑定到知识点，请重新导入资料后再练习。')
          const record = {
            id: randomUUID(), at: new Date().toISOString(),
            docId: doc.id, questionId: question.id,
            pointId: point.id, pointKey: pointPracticeKey(doc.id, point.id),
            pointName: point.name, subject: classifyMaterial(doc, point),
            dimensionIds: Array.isArray(question.dimensionIds) ? question.dimensionIds : [],
            correct: body.correct === true,
            ...(typeof body.response === 'string' && body.response.trim() ? { response: clip(body.response.trim(), 400) } : {}),
          }
          state.attempts = [record, ...(Array.isArray(state.attempts) ? state.attempts : [])].slice(0, 5000)
          await writeState(state)
          return { record, state }
        })
        return sendJson(res, 200, {
          ok: true, attempt: updated.record,
          assessment: buildAbilityReport(updated.state), state: publicState(updated.state),
        })
      }
      if (sub === '/attempts/clear') {
        const state = await enqueue(async () => {
          const next = await readState()
          next.attempts = []
          await writeState(next)
          return next
        })
        return sendJson(res, 200, { ok: true, assessment: buildAbilityReport(state), state: publicState(state) })
      }
      if (sub === '/english/preferences') {
        const updated = await enqueue(async () => {
          const state = await readState()
          state.english = setEnglishPreferences(state.english, { wordLayout: body.wordLayout })
          await writeState(state)
          return state
        })
        return sendJson(res, 200, { ok: true, english: updated.english })
      }
      if (sub === '/english/daily') {
        const count = Number(body.count)
        if (!Number.isInteger(count) || count < 1 || count > 200) return sendJson(res, 400, { ok: false, error: '每日检测词量请设置为 1–200 的整数。' })
        try {
          const result = await enqueue(async () => {
            const state = await readState()
            const made = createDailySession({
              documents: state.documents, english: state.english,
              docId: typeof body.docId === 'string' && body.docId ? body.docId : 'all',
              count, mode: body.mode === 'sequential' ? 'sequential' : 'random',
            })
            state.english = made.english
            await writeState(state)
            return { session: made.session, state }
          })
          return sendJson(res, 200, { ok: true, session: result.session, state: publicState(result.state) })
        } catch (error) {
          if (/请先导入|没有找到/.test(String(error?.message || ''))) return sendJson(res, 400, { ok: false, error: cleanError(error) })
          throw error
        }
      }
      if (sub === '/english/daily/check') {
        try {
          const result = await enqueue(async () => {
            const state = await readState()
            const checked = checkDailyWord(state.english, { sessionId: String(body.sessionId || ''), key: String(body.key || ''), known: body.known === true })
            state.english = checked.english
            await writeState(state)
            return { session: checked.session, state }
          })
          return sendJson(res, 200, { ok: true, session: result.session, state: publicState(result.state) })
        } catch (error) {
          if (/没有找到|不在本次/.test(String(error?.message || ''))) return sendJson(res, 400, { ok: false, error: cleanError(error) })
          throw error
        }
      }
      if (sub === '/english/attempt') {
        const result = await enqueue(async () => {
          const state = await readState()
          const doc = state.documents.find((d) => d.id === String(body.docId || ''))
          if (!doc || doc.materialType !== 'qbank') throw badRequest('这份英语题库已不存在，请刷新后重试。')
          const question = (Array.isArray(doc.questions) ? doc.questions : []).find((q) => q.id === String(body.questionId || ''))
          if (!question) throw badRequest('这道英语题已不存在，请刷新后重试。')
          const recorded = recordEnglishAttempt(state.english, {
            docId: doc.id, questionId: question.id, correct: body.correct === true,
            response: typeof body.response === 'string' ? body.response : '',
            docTitle: doc.title || doc.name || '', section: question.section || '', questionType: question.type || '',
          })
          state.english = recorded.english
          await writeState(state)
          return { attempt: recorded.attempt, state }
        })
        return sendJson(res, 200, { ok: true, attempt: result.attempt, state: publicState(result.state) })
      }
      if (sub === '/import') {
        const requestedJobId = typeof body.jobId === 'string' ? body.jobId : ''
        const jobId = /^(?:import-|study-)[A-Za-z0-9_-]{6,90}$/.test(requestedJobId) ? requestedJobId : undefined
        const signal = jobId ? jobControllers.get(jobId)?.signal : undefined
        const report = (progress) => publishProgress(jobId, progress)
        if (body.background === true) return startBackgroundJob('/import', body, jobId, res)
        try {
        const originalName = basename(String(body.name || '未命名资料').replace(/\\/g, '/'))
        const fileName = clip(originalName.replace(/[\\/:*?"<>|]/g, '_').trim(), 180) || '未命名资料'
        let content = typeof body.content === 'string' ? body.content.replace(/^\uFEFF/, '').trim() : ''
        let extraction
        if (typeof body.fileBase64 === 'string' && body.fileBase64) {
          if (!BINARY_EXTENSIONS.has(extname(fileName).toLowerCase())) {
            return sendJson(res, 400, { ok: false, error: '该格式需要本地二进制解析，但不在支持列表中。支持 PDF、DOCX、XLSX、PPTX 与 PNG/JPG/BMP/TIFF/WebP 图片。' })
          }
          let bytes
          try {
            bytes = Buffer.from(body.fileBase64, 'base64')
          } catch {
            return sendJson(res, 400, { ok: false, error: '上传的文件数据不是有效的 Base64。' })
          }
          if (!bytes.length) return sendJson(res, 400, { ok: false, error: '文件内容为空，无法提取。' })
          if (bytes.length > MAX_UPLOAD_BYTES) return sendJson(res, 413, { ok: false, error: `单个文件最大 ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB。当前文件约 ${(bytes.length / 1024 / 1024).toFixed(1)} MB，请拆分后导入。` })
          await mkdir(dataDir, { recursive: true })
          const tempDir = await mkdtemp(join(dataDir, 'import-'))
          try {
            const tempInput = join(tempDir, `input${extname(fileName).toLowerCase()}`)
            await writeFile(tempInput, bytes)
            report({ stage: 'parsing', done: 0, total: 1, detail: `正在本机解析《${fileName}》（${(bytes.length / 1024 / 1024).toFixed(1)} MB；PDF / Office / 图片不走外部服务）…` })
            // OCRing a full scanned textbook renders and recognizes hundreds
            // of pages one by one; do not abort a legitimate book at 7 min.
            const parsedFile = await runPython('extract_docs.py', ['--input', tempInput, '--name', fileName, '--max-chars', String(MAX_UPLOAD_CHARS)], 1_200_000)
            content = typeof parsedFile.text === 'string' ? parsedFile.text.trim() : ''
            extraction = {
              method: clip(String(parsedFile.method || ''), 60),
              warnings: Array.isArray(parsedFile.warnings) ? parsedFile.warnings.map((item) => clip(String(item), 400)).slice(0, 12) : [],
              metadata: parsedFile.metadata && typeof parsedFile.metadata === 'object' ? parsedFile.metadata : {},
              originalBytes: bytes.length,
            }
          } finally {
            await rm(tempDir, { recursive: true, force: true }).catch(() => {})
          }
        }
        if (!content) return sendJson(res, 400, { ok: false, error: extraction ? '没有从文件中提取到可用文字，无法交给模型。' : '文件内容为空，无法提取。' })
        if (content.length > MAX_UPLOAD_CHARS) return sendJson(res, 413, { ok: false, error: `单个文件最多 ${MAX_UPLOAD_CHARS.toLocaleString()} 字符。当前 ${content.length.toLocaleString()} 字符，请拆分后导入。` })
        const stateBefore = await readState()
        if (stateBefore.documents.length >= MAX_DOCUMENTS) return sendJson(res, 400, { ok: false, error: `资料库最多保存 ${MAX_DOCUMENTS} 份资料，请先删除不再需要的资料。` })
        if (body.defer === true) {
          // Flow step 1 (all formats): persist the uploaded bytes/parsed text
          // only. Both model extraction and local English structuring happen
          // explicitly in step 2, so every kind of file can be reviewed or
          // cancelled before any expensive or destructive work starts.
          const pendingExtraction = extraction || {
            method: 'text', warnings: [],
            metadata: { format: 'text', characters: content.length, truncated: false },
          }
          const pending = enrichStudyDocument({
            id: randomUUID(), name: fileName, createdAt: new Date().toISOString(),
            commandId: String(body.commandId || ''),
            title: fileName.replace(/\.[^.]+$/, '') || '未命名资料',
            summary: '文件已导入，原文已保存在本机；尚未开始提取知识点。',
            processingStatus: 'pending', importedAt: new Date().toISOString(),
            points: [], relations: [], questions: [], rawText: content, extraction: pendingExtraction,
          })
          const savedPending = await enqueue(async () => {
            const state = await readState()
            state.documents.unshift(pending)
            state.documents = state.documents.slice(0, MAX_DOCUMENTS)
            await writeState(state)
            return { doc: pending, state }
          })
          report({ stage: 'done', done: 1, total: 1, detail: `《${pending.title}》已导入（${content.length.toLocaleString()} 字），等待提取知识点。` })
          return sendJson(res, 200, {
            ok: true, pending: true, document: publicDocument(savedPending.doc),
            extraction: pendingExtraction, state: publicState(savedPending.state),
          })
        }
        const englishGuess = detectEnglishMaterial({ name: fileName, content })
        if (englishGuess.kind) {
          report({ stage: 'english', done: 0, total: 1, detail: `已识别为英语${englishGuess.kind === 'wordbook' ? '单词书' : '题库'}，正在本机整理结构…` })
          const parsedEnglish = englishGuess.kind === 'wordbook'
            ? parseWordbook({ name: fileName, content })
            : parseQuestionBank({ name: fileName, content })
          const itemCount = englishGuess.kind === 'wordbook' ? parsedEnglish.words.length : parsedEnglish.questions.length
          if (!itemCount) {
            return sendJson(res, 400, {
              ok: false,
              error: englishGuess.kind === 'wordbook'
                ? '识别为英语单词书，但没有找到词条。请使用 CSV/TSV/Markdown 表格（word/单词、phonetic/音标、pos/词性、meaning/释义），或每行「word /音标/ 词性. 中文释义」的文本。'
                : '识别为英语题库，但没有找到题目。请使用 CSV/TSV/Markdown 表格（question/题目、A–D/选项、answer/答案、explanation/解析），或编号题文本，每题包含 A–D 选项与「答案：」。',
            })
          }
          const baseExtraction = extraction || { method: 'text', metadata: { format: 'text', characters: content.length, truncated: false }, warnings: [] }
          const englishExtraction = {
            ...baseExtraction,
            warnings: [...new Set([...(Array.isArray(baseExtraction.warnings) ? baseExtraction.warnings : []), ...parsedEnglish.warnings])].slice(0, 20),
            metadata: { ...(baseExtraction.metadata || {}), englishKind: englishGuess.kind, itemCount, detectedBy: englishGuess.reason },
          }
          const englishDoc = {
            id: randomUUID(), name: fileName, createdAt: new Date().toISOString(),
            commandId: 'english-local', commandTitle: '英语本地识别 · 无需模型',
            title: parsedEnglish.title || fileName, subject: 'english', materialType: englishGuess.kind,
            organization: englishGuess.kind === 'wordbook' ? 'wordbook' : 'question-bank',
            summary: englishGuess.kind === 'wordbook'
              ? `英语单词书 · ${parsedEnglish.words.length} 个词条 · 本地识别，无逻辑关系图，可按 A–Z 或随机顺序背诵。`
              : `英语题库 · ${parsedEnglish.questions.length} 道题 · ${new Set(parsedEnglish.questions.map((q) => q.section)).size} 个专项 · 本地识别，可直接进入英语专项练习。`,
            points: [], relations: [], questions: englishGuess.kind === 'qbank' ? parsedEnglish.questions : [],
            ...(englishGuess.kind === 'wordbook' ? { words: parsedEnglish.words } : {}),
            rawText: content, extraction: englishExtraction,
          }
          const readyDoc = enrichStudyDocument(englishDoc)
          const savedEnglish = await enqueue(async () => {
            const state = await readState()
            state.documents.unshift(readyDoc)
            state.documents = state.documents.slice(0, MAX_DOCUMENTS)
            await writeState(state)
            return { doc: readyDoc, state }
          })
          report({ stage: 'done', done: 1, total: 1, detail: englishGuess.kind === 'wordbook' ? `《${savedEnglish.doc.title}》识别为英语单词书：${parsedEnglish.words.length} 个词条。` : `《${savedEnglish.doc.title}》识别为英语题库：${parsedEnglish.questions.length} 道题。` })
          return sendJson(res, 200, {
            ok: true, english: true, materialType: englishGuess.kind, document: publicDocument(savedEnglish.doc),
            extraction: englishExtraction, state: publicState(savedEnglish.state), reason: englishGuess.reason,
          })
        }
        const command = stateBefore.commands.find((c) => c.scope === 'import' && c.id === body.commandId) || stateBefore.commands.find((c) => c.scope === 'import')
        if (!command) return sendJson(res, 400, { ok: false, error: '没有可用的导入预命令，请先在「预命令」中创建。' })
        let result
        let structured
        let largeMeta
        let largeWarnings = []
        if (content.length > DIRECT_IMPORT_CHARS) {
          // Long documents: read every window, then reduce to one document.
          const largeResult = await extractLongStructured(ctx, { fileName, content, command, report, signal })
          result = { model: largeResult.model }
          structured = largeResult.structured
          largeMeta = largeResult.stats
          largeWarnings = largeResult.warnings
        } else {
          report({ stage: 'extract', done: 0, total: 1, detail: `正在调用 DSH 当前模型整体阅读《${fileName}》…` })
          result = await generate(ctx, {
            system: extractionSystem(command),
            prompt: extractionUser(fileName, content),
            kind: 'import',
            signal,
          })
          const parsed = parseJsonFromModel(result.text)
          structured = parsed ? normalizeStructured(parsed, fileName) : undefined
          report({ stage: 'finish', done: 1, total: 1, detail: '模型阅读完成，正在整理并保存…' })
        }
        if (structured) {
          // The model label is only a fallback.  The actual imported text is
          // classified first, so language/title cannot route an English-written
          // calculus book into the English-learning subject.
          const routing = resolveContentSubject(content, normalizeSubject(structured.subject))
          structured.subject = routing.subject === 'general' ? undefined : routing.subject
          structured.subjectSource = routing.source
          structured.subjectEvidence = { scores: routing.scores, share: routing.share, ratio: routing.ratio, evidence: routing.evidence, declared: routing.declared }
        }
        if (extraction) {
          extraction.warnings = [...(extraction.warnings || []), ...largeWarnings].slice(0, 20)
          if (largeMeta) extraction.large = largeMeta
        } else if (largeMeta || largeWarnings.length) {
          extraction = {
            method: 'text',
            warnings: largeWarnings,
            metadata: { format: 'text', characters: content.length, truncated: false },
            ...(largeMeta ? { large: largeMeta } : {}),
          }
        }
        const doc = {
          id: randomUUID(),
          name: fileName,
          createdAt: new Date().toISOString(),
          commandId: command.id,
          commandTitle: command.title,
          model: result.model,
          title: structured?.title || fileName.replace(/\.[^.]+$/, '') || '未命名资料',
          ...(structured?.subject && structured.subject !== 'general' ? {
            subject: structured.subject,
            subjectSource: structured.subjectSource,
            subjectEvidence: structured.subjectEvidence,
          } : {}),
          summary: structured ? structured.summary : clip(result.text, 4200),
          ...(structured?.catalogVersion ? { catalogVersion: structured.catalogVersion, organization: structured.organization } : {}),
          points: structured?.points || [],
          relations: structured?.relations || [],
          questions: structured?.questions || [],
          rawText: content,
          ...(structured ? {} : { rawAnalysis: clip(result.text, 20000) }),
          note: structured ? undefined : '模型的输出不是 JSON 协议格式，已把原文分析保存为摘要；可调整导入预命令后重新导入。',
          ...(extraction ? { extraction } : {}),
        }
        const readyDoc = enrichStudyDocument(doc)
        const saved = await enqueue(async () => {
          const state = await readState()
          state.documents.unshift(readyDoc)
          state.documents = state.documents.slice(0, MAX_DOCUMENTS)
          await writeState(state)
          return readyDoc
        })
        report({ stage: 'done', done: 1, total: 1, detail: `《${saved.title}》提取完成：${saved.points.length} 个知识点。` })
        return sendJson(res, 200, { ok: true, document: publicDocument(saved), model: result.model, extraction })
        } catch (error) {
          report({ stage: 'error', done: 0, total: 1, detail: cleanError(error) })
          throw error
        } finally {
          if (jobId) {
            const timer = setTimeout(() => importProgress.delete(jobId), 120_000)
            if (typeof timer.unref === 'function') timer.unref()
          }
        }
      }
      if (sub === '/documents/reextract') {
        const requestedJobId = typeof body.jobId === 'string' ? body.jobId : ''
        const jobId = /^(?:import-|study-)[A-Za-z0-9_-]{6,90}$/.test(requestedJobId) ? requestedJobId : undefined
        const signal = jobId ? jobControllers.get(jobId)?.signal : undefined
        const report = (progress) => publishProgress(jobId, progress)
        if (body.background === true) return startBackgroundJob('/documents/reextract', body, jobId, res)
        try {
          const docId = String(body.docId || '')
          const before = await readState()
          const original = before.documents.find((item) => item.id === docId)
          if (!original) throw badRequest('这份资料已不存在，请刷新后重试。')
          const content = typeof original.rawText === 'string' ? original.rawText.replace(/^\uFEFF/, '').trim() : ''
          if (!content) throw badRequest('这份资料没有保存可重读的原文，请重新上传 / 导入该文件。')
          if (content.length > MAX_UPLOAD_CHARS) throw badRequest('资料原文超过当前可读取上限，请拆分后重新导入。')
          if (original.processingStatus === 'pending') {
            const englishGuess = detectEnglishMaterial({ name: original.name || '', content })
            if (englishGuess.kind) {
              if (signal?.aborted) throw Object.assign(new Error('已停止处理。'), { name: 'AbortError' })
              report({ stage: 'english', done: 0, total: 1, detail: `已识别为英语${englishGuess.kind === 'wordbook' ? '单词书' : '题库'}，正在本机整理词条与题目…` })
              const parsedEnglish = englishGuess.kind === 'wordbook'
                ? parseWordbook({ name: original.name || '', content })
                : parseQuestionBank({ name: original.name || '', content })
              const itemCount = englishGuess.kind === 'wordbook' ? parsedEnglish.words.length : parsedEnglish.questions.length
              if (!itemCount) throw badRequest(englishGuess.kind === 'wordbook' ? '识别为英语单词书，但没有找到可拆分的词条。请检查文件是否为逐词词典、音标表或 word/音标/释义 格式。' : '识别为英语题库，但没有找到完整题目。请检查题干、选项与答案是否齐全。')
              const baseExtraction = original.extraction || { method: 'text', metadata: { format: 'text', characters: content.length, truncated: false }, warnings: [] }
              const extraction = {
                ...baseExtraction,
                warnings: [...new Set([...(Array.isArray(baseExtraction.warnings) ? baseExtraction.warnings : []), ...parsedEnglish.warnings])].slice(0, 20),
                metadata: { ...(baseExtraction.metadata || {}), englishKind: englishGuess.kind, itemCount, detectedBy: englishGuess.reason },
              }
              const readyDoc = enrichStudyDocument({
                ...original,
                updatedAt: new Date().toISOString(), extractedAt: new Date().toISOString(), processingStatus: 'extracted',
                commandId: 'english-local', commandTitle: '英语本地识别 · 无需模型',
                model: undefined, note: undefined, rawAnalysis: undefined,
                title: parsedEnglish.title || original.title || original.name,
                subject: 'english', materialType: englishGuess.kind,
                organization: englishGuess.kind === 'wordbook' ? 'wordbook' : 'question-bank',
                summary: englishGuess.kind === 'wordbook'
                  ? `英语单词书 · ${parsedEnglish.words.length} 个词条 · 本地识别，无逻辑关系图，可按 A–Z 或随机顺序背诵。`
                  : `英语题库 · ${parsedEnglish.questions.length} 道题 · ${new Set(parsedEnglish.questions.map((q) => q.section)).size} 个专项 · 本地识别，可直接进入英语专项练习。`,
                points: [], relations: [], questions: englishGuess.kind === 'qbank' ? parsedEnglish.questions : [],
                ...(englishGuess.kind === 'wordbook' ? { words: parsedEnglish.words } : {}),
                rawText: content, extraction,
              })
              const saved = await enqueue(async () => {
                const state = await readState()
                const index = state.documents.findIndex((item) => item.id === docId)
                if (index < 0) throw badRequest('这份资料在整理期间已被移除，结果没有保存。')
                state.documents[index] = readyDoc
                await writeState(state)
                return { doc: readyDoc, state }
              })
              report({ stage: 'done', done: 1, total: 1, detail: englishGuess.kind === 'wordbook' ? `《${saved.doc.title}》已拆分出 ${parsedEnglish.words.length} 个词条。` : `《${saved.doc.title}》已整理出 ${parsedEnglish.questions.length} 道英语练习题。` })
              return sendJson(res, 200, {
                ok: true, english: true, materialType: englishGuess.kind, document: publicDocument(saved.doc),
                state: publicState(saved.state), extraction, assessment: buildAbilityReport(saved.state),
                reason: englishGuess.reason,
              })
            }
          } else if (original.materialType === 'wordbook' || original.materialType === 'qbank') {
            throw badRequest('英语单词书与题库由本地结构化导入，无需模型重读；如需更新结构，请重新导入该文件。')
          }
          const command = before.commands.find((c) => c.scope === 'import' && c.id === original.commandId)
            || before.commands.find((c) => c.scope === 'import' && c.id === body.commandId)
            || before.commands.find((c) => c.scope === 'import')
          if (!command) throw badRequest('没有可用的导入预命令，请先在「预命令」中创建。')
          const fileName = original.name || `${original.title || '资料'}.txt`
          let result
          let structured
          let largeMeta
          let largeWarnings = []
          if (content.length > DIRECT_IMPORT_CHARS) {
            const largeResult = await extractLongStructured(ctx, { fileName, content, command, report, signal })
            result = { model: largeResult.model }
            structured = largeResult.structured
            largeMeta = largeResult.stats
            largeWarnings = largeResult.warnings
          } else {
            report({ stage: 'extract', done: 0, total: 1, detail: `正在用 DSH 当前模型重新精读《${original.title || fileName}》…` })
            result = await generate(ctx, {
              system: extractionSystem(command),
              prompt: extractionUser(fileName, content),
              kind: 'import',
              signal,
            })
            const parsed = parseJsonFromModel(result.text)
            structured = parsed ? normalizeStructured(parsed, fileName) : undefined
            report({ stage: 'finish', done: 1, total: 1, detail: '重新精读完成，正在重新整合知识点、关系、公式与专属题…' })
          }
          if (!structured || !structured.points?.length) throw badRequest('模型本次未返回可用的百科知识点结构，原资料与学习证据保持不变，请稍后重试。')
          {
            const routing = resolveContentSubject(content, normalizeSubject(structured.subject || original.subject))
            structured.subject = routing.subject === 'general' ? undefined : routing.subject
            structured.subjectSource = routing.source
            structured.subjectEvidence = { scores: routing.scores, share: routing.share, ratio: routing.ratio, evidence: routing.evidence, declared: routing.declared }
          }
          const extraction = { method: 'text', metadata: { format: 'text', characters: content.length, truncated: false }, ...(original.extraction || {}) }
          extraction.warnings = [...new Set([...(Array.isArray(extraction.warnings) ? extraction.warnings : []), ...largeWarnings])].slice(0, 20)
          if (largeMeta || extraction.large) extraction.large = largeMeta || { ...(extraction.large || {}), reextracted: true }
          const readyDoc = enrichStudyDocument({
            ...original,
            updatedAt: new Date().toISOString(),
            commandId: command.id,
            commandTitle: command.title,
            model: result.model || original.model,
            title: structured.title || original.title || fileName.replace(/\.[^.]+$/, ''),
            subject: structured.subject || original.subject,
            subjectSource: structured.subjectSource || original.subjectSource,
            subjectEvidence: structured.subjectEvidence || original.subjectEvidence,
            summary: structured.summary || original.summary,
            catalogVersion: structured.catalogVersion,
            organization: structured.organization,
            points: structured.points || [],
            relations: structured.relations || [],
            questions: structured.questions || [],
            rawText: content,
            extraction,
            note: undefined,
            processingStatus: 'extracted',
            extractedAt: new Date().toISOString(),
          })
          const saved = await enqueue(async () => {
            const state = await readState()
            const index = state.documents.findIndex((item) => item.id === docId)
            if (index < 0) throw badRequest('这份资料在重新精读期间已被移除，结果没有保存。')
            state.documents[index] = readyDoc
            await writeState(state)
            return { doc: readyDoc, state }
          })
          report({ stage: 'done', done: 1, total: 1, detail: `《${saved.doc.title}》重新精读完成：${saved.doc.points.length} 个知识点、${saved.doc.questions.length} 道专属练习题，已写回原资料。` })
          return sendJson(res, 200, {
            ok: true, document: publicDocument(saved.doc), state: publicState(saved.state),
            assessment: buildAbilityReport(saved.state), model: saved.doc.model, extraction,
          })
        } catch (error) {
          report({ stage: 'error', done: 0, total: 1, detail: cleanError(error) })
          throw error
        } finally {
          if (jobId) {
            const timer = setTimeout(() => importProgress.delete(jobId), 120_000)
            if (typeof timer.unref === 'function') timer.unref()
          }
        }
      }
      if (sub === '/documents/retry-failed') {
        const requestedJobId = typeof body.jobId === 'string' ? body.jobId : ''
        const jobId = /^(?:import-|study-)[A-Za-z0-9_-]{6,90}$/.test(requestedJobId) ? requestedJobId : undefined
        const signal = jobId ? jobControllers.get(jobId)?.signal : undefined
        const report = (progress) => publishProgress(jobId, progress)
        if (body.background === true) return startBackgroundJob('/documents/retry-failed', body, jobId, res)
        try {
          const docId = String(body.docId || '')
          const before = await readState()
          const original = before.documents.find((item) => item.id === docId)
          if (!original) throw badRequest('这份资料已不存在，请刷新后重试。')
          if (original.materialType === 'wordbook' || original.materialType === 'qbank') throw badRequest('英语单词书与题库由本地结构识别，不需要模型补读。')
          const content = typeof original.rawText === 'string' ? original.rawText.replace(/^\uFEFF/, '').trim() : ''
          if (!content) throw badRequest('这份资料没有保存可重读的原文。')
          const command = before.commands.find((c) => c.scope === 'import' && c.id === original.commandId)
            || before.commands.find((c) => c.scope === 'import' && c.id === body.commandId)
            || before.commands.find((c) => c.scope === 'import')
          if (!command) throw badRequest('没有可用的导入预命令，请先在「预命令」中创建。')
          const repaired = await repairFailedChunks(ctx, {
            fileName: original.name || `${original.title || '资料'}.txt`,
            content, command, document: original, report, signal,
          })
          const saved = await enqueue(async () => {
            const state = await readState()
            const index = state.documents.findIndex((item) => item.id === docId)
            if (index < 0) throw badRequest('这份资料在补读期间已被移除，结果没有保存。')
            state.documents[index] = repaired.document
            await writeState(state)
            return { doc: repaired.document, state }
          })
          const remainingText = repaired.remainingChunks ? `，仍有 ${repaired.remainingChunks} 段未成功` : '，失败片段已全部恢复'
          report({ stage: 'done', done: saved.doc.points.length, total: saved.doc.points.length, detail: `《${saved.doc.title}》补齐完成：补回 ${repaired.repairedChunks}/${repaired.attemptedChunks} 段${remainingText}。` })
          return sendJson(res, 200, {
            ok: true, document: publicDocument(saved.doc), state: publicState(saved.state),
            assessment: buildAbilityReport(saved.state), model: repaired.model, extraction: repaired.extraction,
            repairedChunks: repaired.repairedChunks, attemptedChunks: repaired.attemptedChunks, remainingChunks: repaired.remainingChunks,
          })
        } catch (error) {
          report({ stage: 'error', done: 0, total: 1, detail: cleanError(error) })
          throw error
        } finally {
          if (jobId) {
            const timer = setTimeout(() => importProgress.delete(jobId), 120_000)
            if (typeof timer.unref === 'function') timer.unref()
          }
        }
      }
      if (sub === '/ask') {
        const question = clip(String(body.question || '').trim(), 5000).trim()
        if (!question) return sendJson(res, 400, { ok: false, error: '请先输入问题。' })
        const stateBefore = await readState()
        const command = stateBefore.commands.find((c) => c.scope === 'ask' && c.id === body.commandId) || stateBefore.commands.find((c) => c.scope === 'ask')
        if (!command) return sendJson(res, 400, { ok: false, error: '没有可用的问答预命令，请先在「预命令」中创建。' })
        const selectedDocId = typeof body.docId === 'string' && body.docId ? body.docId : 'all'
        const digest = buildDigest(stateBefore.documents, selectedDocId)
        const result = await generate(ctx, {
          system: answerSystem(command),
          prompt: answerUser(digest, question),
          kind: 'ask',
        })
        const scoped = selectedDocId === 'all' ? null : stateBefore.documents.find((d) => d.id === selectedDocId)
        const entry = {
          id: randomUUID(),
          question,
          answer: result.text,
          createdAt: new Date().toISOString(),
          commandId: command.id,
          commandTitle: command.title,
          docId: selectedDocId,
          docTitle: scoped?.title || '整个资料库',
          model: result.model,
        }
        await enqueue(async () => {
          const state = await readState()
          state.history.unshift(entry)
          state.history = state.history.slice(0, 40)
          await writeState(state)
        })
        return sendJson(res, 200, { ok: true, entry, model: result.model })
      }
      if (sub === '/documents/delete') {
        const id = typeof body.docId === 'string' ? body.docId : ''
        if (!id) return sendJson(res, 400, { ok: false, error: '缺少资料 id。' })
        const removed = await enqueue(async () => {
          const state = await readState()
          const before = state.documents.length
          state.documents = state.documents.filter((d) => d.id !== id)
          await writeState(state)
          return before !== state.documents.length
        })
        return sendJson(res, 200, { ok: true, removed })
      }
      if (sub === '/history/clear') {
        await enqueue(async () => {
          const state = await readState()
          state.history = []
          await writeState(state)
        })
        return sendJson(res, 200, { ok: true })
      }
      return sendJson(res, 404, { ok: false, error: '未知接口。' })
    } catch (error) {
      if (!error?.statusCode || error.statusCode >= 500) console.warn('[dsh-study-assistant] request failed:', cleanError(error))
      return sendJson(res, error?.statusCode || 500, { ok: false, error: cleanError(error) })
    }
  }

  ctx.inject(['webServer'], (sub) => {
    sub.effect(() => sub.webServer.register({ kind: 'prefix', path: ROUTE, handler: handle }))
  })
}

export const __test = {
  defaultCommands,
  upgradeBuiltinCommands,
  normalizeStructured,
  normalizeDerivation,
  normalizeKeyFormula,
  catalogForPrompt,
  catalogSummary,
  publicCatalog,
  resolveCatalogUnit,
  CATALOG_VERSION,
  normalizeCommand,
  validateCommands,
  parseJsonFromModel,
  stripFence,
  normalizeSelection,
  modelDigest,
  buildDigest,
  extractionSystem,
  extractionChunkSystem,
  extractionChunkUser,
  digestSystem,
  extractionUser,
  splitSourceIntoChunks,
  coalesceMappedPoints,
  extractLongStructured,
  extractAdaptivePartials,
  repairFailedChunks,
  CHUNK_TARGET_CHARS,
  CHUNK_OVERLAP_CHARS,
  DIRECT_IMPORT_CHARS,
  answerSystem,
  answerUser,
  cleanModelOutput,
  makeWellFormedText,
  generate,
  cleanError,
  normalizeSubject,
  classifySubjectContent,
  resolveContentSubject,
  classifyMaterial,
  normalizeAbility,
  setAbilityTarget,
  setAbilityRating,
  buildAbilityReport,
  RUBRICS,
  SUBJECT_META,
  RUBRIC_VERSION,
  DEFAULT_ABILITY,
}
