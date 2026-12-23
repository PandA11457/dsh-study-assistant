import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, __test } from '../index.js'
import { parseWordbook } from '../english.js'

const {
  defaultCommands,
  normalizeStructured,
  validateCommands,
  parseJsonFromModel,
  buildDigest,
  extractionSystem,
  answerSystem,
  cleanError,
  upgradeBuiltinCommands,
} = __test

test('default preset commands cover import and ask with non-empty instructions', () => {
  const commands = defaultCommands()
  assert.equal(commands.length, 3)
  assert.equal(commands.filter((c) => c.scope === 'import').length, 1)
  assert.equal(commands.filter((c) => c.scope === 'ask').length, 2)
  for (const command of commands) {
    assert.ok(command.title.length > 3)
    assert.ok(command.prompt.length > 30)
    assert.equal(command.builtin, true)
  }
})

test('model JSON parser accepts a fenced payload with surrounding text', () => {
  const parsed = parseJsonFromModel('分析如下：\n```json\n{"title":"变量","points":[]}\n```\n以上。')
  assert.equal(parsed.title, '变量')
  assert.equal(parseJsonFromModel('不是 JSON'), undefined)
})

test('structured normalization removes duplicates and unsupported relations', () => {
  const parsed = {
    title: ' 标题 ',
    summary: ' 摘要 ',
    points: [
      { name: '变量', chapter: '基础', definition: '短定义' },
      { name: '变量', chapter: '基础', definition: '更完整的定义', why: '要点', tags: ['a', 'a'] },
      { name: '函数', chapter: '函数', definition: '封装逻辑' },
      { name: '   ', definition: '没有名称' },
    ],
    relations: [
      { from: '变量', to: '函数', type: '关联', evidence: '依据' },
      { from: '变量', to: '函数', type: '关联', evidence: '重复' },
      { from: '变量', to: '不存在', type: '先修' },
      { from: '函数', to: '函数', type: '包含' },
      { from: '函数', to: '变量', type: '未知类型' },
    ],
    questions: [
      { question: '题干', answer: '答案', explanation: '解析', point: '变量', type: '判断' },
      { question: '没有答案', answer: '' },
    ],
  }
  const result = normalizeStructured(parsed, 'lecture.md')
  assert.equal(result.title, '标题')
  assert.equal(result.points.length, 2)
  const variable = result.points.find((p) => p.name === '变量')
  assert.equal(variable.definition, '更完整的定义')
  assert.deepEqual(variable.tags, ['a'])
  assert.equal(result.relations.length, 1)
  assert.equal(result.relations[0].type, '关联')
  assert.equal(result.relations[0].evidence, '依据')
  assert.equal(result.questions.length, 1)
  assert.equal(result.questions[0].point, '变量')
})

test('prerequisite normalization keeps the better-supported direction and never creates a cycle', () => {
  const parsed = {
    title: '先修关系',
    points: [
      { name: '向量', definition: '向量的运算' },
      { name: '坐标与直线', definition: '坐标系、平面与直线' },
      { name: '曲面积分', definition: '曲面积分' },
    ],
    relations: [
      { from: '坐标与直线', to: '向量', type: '先修', evidence: '较短依据' },
      { from: '向量', to: '坐标与直线', type: '先修', evidence: '更完整的原文依据说明' },
      { from: '坐标与直线', to: '向量', type: '关联', evidence: '可双向关联' },
      { from: '向量', to: '坐标与直线', type: '关联', evidence: '可双向关联' },
    ],
  }
  const result = normalizeStructured(parsed, 'cycle.md')
  const prerequisites = result.relations.filter((relation) => relation.type === '先修')
  assert.equal(prerequisites.length, 1)
  assert.equal(prerequisites[0].from, '向量')
  assert.equal(prerequisites[0].to, '坐标与直线')
  assert.equal(result.relations.filter((relation) => relation.type === '关联').length, 2)
})

test('canonical calculus units retain their textbook chapter for graph grouping', () => {
  const result = normalizeStructured({
    title: '目录归属',
    points: [
      { unitId: 'math.calculus.series.fourier', definition: '傅里叶级数的定义' },
      { unitId: 'math.geometry.vector', definition: '向量代数' },
      { unitId: 'math.calculus.multivariable.extrema', definition: '多元极值' },
      { unitId: 'math.calculus.integrals.double', definition: '二重积分' },
      { unitId: 'math.calculus.green', definition: '格林公式' },
    ],
  }, 'chapters.md')
  assert.deepEqual(result.points.map((point) => point.chapter), [
    '数学 / 第6章 无穷级数',
    '数学 / 第7章 向量与空间几何',
    '数学 / 第8章 多元微分',
    '数学 / 第9章 重积分',
    '数学 / 第10章 曲线曲面积分',
  ])
})

test('command validation requires both scopes and rejects duplicate ids', () => {
  assert.throws(() => validateCommands([]), /至少保留/)
  assert.throws(() => validateCommands([{ title: 'a', scope: 'import', prompt: 'x' }]), /资料问答/)
  assert.throws(() => validateCommands([
    { id: 'same', title: 'a', scope: 'import', prompt: 'x' },
    { id: 'same', title: 'b', scope: 'ask', prompt: 'y' },
  ]), /不可重复/)
  const valid = validateCommands([
    { id: 'i1', title: 'a', scope: 'import', prompt: 'x' },
    { id: 'a1', title: 'b', scope: 'ask', prompt: 'y', description: '用途' },
  ])
  assert.equal(valid.length, 2)
  assert.equal(valid[1].description, '用途')
})

test('preset instructions are attached to model system prompts', () => {
  assert.match(extractionSystem({ prompt: 'IMPORT_PRESET_MARKER' }), /IMPORT_PRESET_MARKER/)
  assert.match(extractionSystem({ prompt: 'IMPORT_PRESET_MARKER' }), /只返回一个合法 JSON 对象/)
  assert.match(answerSystem({ prompt: 'ASK_PRESET_MARKER' }), /ASK_PRESET_MARKER/)
})

test('digest includes extracted knowledge points, not the raw upload', () => {
  const raw = 'RAW_SENTINEL_SHOULD_NOT_BE_IN_DIGEST'
  const digest = buildDigest([{
    id: 'd1', title: '资料', name: 'file.md', summary: '摘要',
    points: [{ chapter: '章', name: '知识点', definition: '定义', why: '意义' }],
    relations: [{ from: '知识点', to: '知识点', type: '关联' }],
    rawText: raw,
  }], 'all')
  assert.match(digest, /知识点/)
  assert.doesNotMatch(digest, /RAW_SENTINEL/)
})

test('error cleanup redacts common credential shapes', () => {
  const message = cleanError(new Error('failed key sk-abc123 and Authorization: Bearer xyz'))
  assert.doesNotMatch(message, /sk-abc123|Bearer xyz/)
})

test('HTTP flow: presets -> import with DSH model -> ask -> persistence', async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), 'dsh-study-test-'))
  const calls = []
  const replies = [
    JSON.stringify({
      title: '测试资料主题',
      summary: '这是测试摘要。',
      points: [{ name: '变量', chapter: '基础', definition: '变量的定义', why: '理解引用', tags: ['基础'] }],
      relations: [{ from: '变量', to: '变量', type: '关联' }],
      questions: [{ type: '判断', question: '题干', answer: '答案', explanation: '解析', point: '变量' }],
    }),
    '变量是用于存储数据的命名引用。这是测试回答。',
  ]
  const llm = {
    stream(options) {
      calls.push(options)
      const reply = replies.shift()
      return (async function* () {
        for (let i = 0; i < reply.length; i += 9) {
          yield { type: 'text-delta', text: reply.slice(i, i + 9) }
        }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  let registered
  const ctx = {
    get(service) {
      if (service === 'llm') return llm
      if (service === 'agentDefaultModel') return { currentSelection: () => ({ route: { provider: 'fake-provider', model: 'study-test' } }) }
      return undefined
    },
    inject(_names, callback) {
      const sub = {
        effect(fn) { fn() },
        webServer: { register(config) { registered = config } },
      }
      callback(sub)
    },
  }
  apply(ctx, { dataDir })
  assert.equal(registered.path, '/study-archive')
  const server = createServer((req, res) => registered.handler(req, res))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    await rm(dataDir, { recursive: true, force: true })
  })
  const base = `http://127.0.0.1:${server.address().port}/study-archive`
  const post = (path, body, headers = {}) => fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  const savedCommands = [
    { id: 'my-import', title: '我的导入', scope: 'import', prompt: 'IMPORT_PRESET_MARKER 请精读全文' },
    { id: 'my-ask', title: '我的问答', scope: 'ask', prompt: 'ASK_PRESET_MARKER 请依据证据回答' },
  ]

  const initial = await (await fetch(`${base}/state`)).json()
  assert.equal(initial.ok, true)
  assert.equal(initial.model.label, 'fake-provider / study-test')
  assert.equal(initial.documents, undefined)
  assert.equal(initial.state.documents.length, 0)
  assert.equal(initial.assessment.subjects.length, 4)
  assert.equal(initial.assessment.subjects.find((s) => s.id === 'english').levelId, 'cet4')
  assert.equal(initial.assessment.subjects.every((s) => s.score === 0), true)

  const saved = await post('/commands', { commands: savedCommands })
  assert.equal(saved.status, 200)
  assert.equal((await saved.json()).commands[0].title, '我的导入')
  const invalid = await post('/commands', { commands: [savedCommands[0]] })
  assert.equal(invalid.status, 400)

  const imported = await post('/import', { name: 'demo.md', content: '# 变量\n变量是用于存储数据的命名引用。', commandId: 'my-import' })
  const importBody = await imported.json()
  assert.equal(imported.status, 200)
  assert.equal(importBody.ok, true)
  assert.equal(importBody.document.title, '测试资料主题')
  assert.equal(importBody.document.points.length, 1)
  assert.equal(importBody.document.relations.length, 0)
  assert.equal(importBody.document.questions.length, 1)
  assert.equal(importBody.document.rawText, undefined)
  assert.equal(calls[0].provider, 'fake-provider')
  assert.equal(calls[0].model, 'study-test')
  assert.match(calls[0].system, /IMPORT_PRESET_MARKER/)
  assert.match(calls[0].messages[0].content[0].text, /变量是用于存储数据的命名引用/)
  assert.doesNotMatch(calls[0].system, /ASK_PRESET_MARKER/)

  // Ability settings are solved by deterministic scoring and persist in the
  // same state file as documents and presets; no extra LLM call is made.
  const targetChanged = await post('/ability/targets', { subject: 'english', levelId: 'cet6' })
  const targetBody = await targetChanged.json()
  assert.equal(targetChanged.status, 200)
  assert.equal(targetBody.ok, true)
  assert.equal(targetBody.ability.targets.english, 'cet6')
  assert.equal(targetBody.assessment.subjects.find((s) => s.id === 'english').levelId, 'cet6')
  assert.equal(targetBody.assessment.subjects.find((s) => s.id === 'english').passScore, 72)
  const rated = await post('/ability/ratings', { subject: 'english', ratings: { lexis: 4, reading: 3 } })
  const ratedBody = await rated.json()
  assert.equal(rated.status, 200)
  assert.deepEqual(ratedBody.ability.ratings.english, { lexis: 4, reading: 3 })
  assert.equal(ratedBody.assessment.subjects.find((s) => s.id === 'english').ratedDimensions, 2)
  assert.equal(calls.length, 1, 'scoring must not invoke the model')
  assert.equal((await post('/ability/targets', { subject: 'english', levelId: 'ml' })).status, 400)
  assert.equal((await post('/ability/targets', { subject: 'unknown', levelId: 'cet4' })).status, 400)
  assert.equal((await post('/ability/ratings', { subject: 'english', ratings: { nope: 2 } })).status, 400)
  assert.equal((await post('/ability/ratings', { subject: 'english', ratings: { lexis: 9 } })).status, 400)

  const asked = await post('/ask', { question: '什么是变量？', commandId: 'my-ask', docId: 'all' })
  const askBody = await asked.json()
  assert.equal(asked.status, 200)
  assert.equal(askBody.entry.answer, replies[0] || '变量是用于存储数据的命名引用。这是测试回答。')
  assert.match(calls[1].system, /ASK_PRESET_MARKER/)
  assert.match(calls[1].messages[0].content[0].text, /变量的定义/)
  assert.doesNotMatch(calls[1].messages[0].content[0].text, /IMPORT_PRESET_MARKER/)

  const after = await (await fetch(`${base}/state`)).json()
  assert.equal(after.state.documents.length, 1)
  assert.equal(after.state.history.length, 1)
  assert.equal(after.state.commands[0].id, 'my-import')
  assert.equal(after.state.ability.targets.english, 'cet6')
  assert.equal(after.state.ability.ratings.english.lexis, 4)

  const deniedOrigin = await post('/ask', { question: 'x' }, { origin: 'https://evil.example' })
  assert.equal(deniedOrigin.status, 403)
  const deniedType = await fetch(`${base}/ask`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })
  assert.equal(deniedType.status, 415)
  assert.equal((await post('/ask', { question: '' })).status, 400)
  const restored = await post('/commands/restore', {})
  assert.equal((await restored.json()).commands.length, 3)
  const deleted = await post('/documents/delete', { docId: importBody.document.id })
  assert.equal((await deleted.json()).removed, true)
  const cleared = await post('/history/clear', {})
  assert.equal((await cleared.json()).ok, true)
})

test('English wordbook is imported locally, supports A–Z/shuffle layout and daily recitation with review', async (t) => {
  const env = await testServer(t, [])
  const content = [
    '# Day 1',
    'apple /ˈæpl/ n. 苹果',
    'book /bʊk/ n. 书',
    'cat /kæt/ n. 猫',
    'dog /dɒɡ/ n. 狗',
    'egg /eɡ/ n. 鸡蛋',
    'fish /fɪʃ/ n. 鱼',
  ].join('\n')
  const response = await env.post('/import', { name: '英语单词书.md', content, commandId: 'extract-deep-read' })
  const imported = await response.json()
  assert.equal(response.status, 200, JSON.stringify(imported))
  assert.equal(imported.english, true)
  assert.equal(imported.materialType, 'wordbook')
  assert.equal(imported.document.subject, 'english')
  assert.equal(imported.document.materialType, 'wordbook')
  assert.deepEqual(imported.document.words.map((w) => w.word), ['apple', 'book', 'cat', 'dog', 'egg', 'fish'])
  assert.equal(imported.document.points.length, 0)
  assert.equal(env.calls.length, 0, 'wordbook recognition and layout are entirely local')

  const preferred = await env.post('/english/preferences', { wordLayout: 'random' })
  const prefBody = await preferred.json()
  assert.equal(preferred.status, 200)
  assert.equal(prefBody.english.prefs.wordLayout, 'random')
  assert.equal((await env.post('/english/preferences', { wordLayout: 'az' })).status, 200)

  const sequential = await env.post('/english/daily', { docId: imported.document.id, count: 2, mode: 'sequential' })
  const seqBody = await sequential.json()
  assert.equal(sequential.status, 200, JSON.stringify(seqBody))
  assert.equal(seqBody.session.mode, 'sequential')
  assert.deepEqual(seqBody.session.words.map((w) => w.word), ['apple', 'book'])
  const firstKey = seqBody.session.words[0].key
  const checkKnown = await env.post('/english/daily/check', { sessionId: seqBody.session.id, key: firstKey, known: false })
  const checked = await checkKnown.json()
  assert.equal(checkKnown.status, 200)
  assert.equal(checked.session.checks[firstKey].known, false)
  assert.equal(checked.state.english.recitation.reviewKeys.includes(firstKey), true)

  const shuffled = await env.post('/english/daily', { docId: imported.document.id, count: 6, mode: 'random' })
  const randomBody = await shuffled.json()
  assert.equal(shuffled.status, 200)
  assert.equal(randomBody.session.mode, 'random')
  assert.equal(randomBody.session.words.length, 6)
  assert.equal(randomBody.session.words[0].key, firstKey, 'an unmastered review word is prioritised')
  assert.equal((await env.post('/english/daily', { docId: imported.document.id, count: 201, mode: 'random' })).status, 400)
})

test('English question bank is detected separately and records its own practice attempts', async (t) => {
  const env = await testServer(t, [])
  const content = [
    '# 英语专项题库',
    '## 词汇辨析',
    "1. It's raining cats and ___.",
    'A. dog',
    'B. dogs',
    'C. bird',
    'D. fish',
    '答案：B',
    '解析：固定搭配 rain cats and dogs。',
    '2. Which word means “快乐”?',
    'A. happy',
    'B. angry',
    'C. tired',
    'D. hungry',
    '答案：A',
    '解析：happy 表示快乐。',
    '## 语法基础',
    '3. She ___ to school every day.',
    'A. go',
    'B. goes',
    'C. going',
    'D. gone',
    '答案：B',
    '解析：一般现在时第三人称单数用 goes。',
  ].join('\n')
  const response = await env.post('/import', { name: '英语题库.md', content, commandId: 'extract-deep-read' })
  const imported = await response.json()
  assert.equal(response.status, 200, JSON.stringify(imported))
  assert.equal(imported.english, true)
  assert.equal(imported.materialType, 'qbank')
  assert.equal(imported.document.materialType, 'qbank')
  assert.equal(imported.document.words, undefined)
  assert.equal(imported.document.points.length, 0)
  assert.equal(imported.document.questions.length, 3)
  assert.equal(imported.document.questions[0].answerKeys[0], 'B')
  assert.equal(imported.document.questions[1].section, '词汇辨析')
  assert.equal(imported.document.questions[2].section, '语法基础')
  assert.equal(env.calls.length, 0, 'a question bank is a local, question-only workflow')

  const first = imported.document.questions[0]
  const attempt = await env.post('/english/attempt', { docId: imported.document.id, questionId: first.id, correct: true, response: 'B' })
  const attemptBody = await attempt.json()
  assert.equal(attempt.status, 200)
  assert.equal(attemptBody.attempt.correct, true)
  assert.equal(attemptBody.attempt.section, '词汇辨析')
  assert.equal(attemptBody.state.english.attempts.length, 1)
  assert.equal(attemptBody.state.attempts.length, 0, 'English bank attempts stay separate from knowledge-point scoring')
})

test('short English vocabulary lists do not fall through to model extraction', async (t) => {
  const env = await testServer(t, [])
  const content = [
    'abandon /əˈbændən/ v. 放弃；抛弃',
    'benefit /ˈbenɪfɪt/ n. 益处；优势',
    'curious /ˈkjʊəriəs/ adj. 好奇的',
  ].join('\n')
  const response = await env.post('/import', { name: 'e2e-english-words.txt', content, commandId: 'extract-deep-read' })
  const imported = await response.json()
  assert.equal(response.status, 200, JSON.stringify(imported))
  assert.equal(imported.english, true)
  assert.equal(imported.materialType, 'wordbook')
  assert.deepEqual(imported.document.words.map((w) => w.word), ['abandon', 'benefit', 'curious'])
  assert.equal(imported.document.points.length, 0)
  assert.equal(env.calls.length, 0, 'a three-word vocabulary list is still a local wordbook, not an LLM reading task')
})

test('scanned dictionary wordbooks keep full entries and ignore the appendix and index', () => {
  const content = [
    '核心词汇·高频词汇',
    'List 1',
    'according38 [əˈkɔːdiŋ] ad. 依照',
    'witness11 [ˈwitnis] n. 证据；目击者，',
    '证人 vt. 目击；为…作证，证明',
    '［记］词根记忆：wit（知道）＋ness→知道发生的事→目击',
    '核心词汇·常考词汇',
    'List 4',
    'advertisement10 [ədˈvəːtismənt;',
    'ˌædvəˈtaizmənt] n. 广告，公告，启事；',
    '广告活动，宣传',
    'alarm10 [əˈlɑːm] n. 惊恐，忧虑；警',
    '报；警钟，报警器',
    'catalog(ue)1 [ˈkætəlɔɡ] n. 目录，目录',
    '册；一系列 vt. 将…编入目录',
    'process24 [prəˈses] n. 过程；制作法',
    '[ˈprəuses] vt. 加工，办理',
    '［考］in the process of 在…的过程中',
    'focus20 [ˈfəukəs] n. 焦',
    '[第 79 页]',
    '点，中心',
    '注意：focus 强调把注意力集中于一点。',
    'gram6 [ɡræm]',
    '（＝gramme） n. 克',
    'electricity6 [iˌlekˈtrisiti] n. 电',
    '熟词僻义表',
    'exit',
    '[ˈeksit] v. 退出',
    '索引',
    'lifetime',
    'leisure',
    'vitamin',
    'zone',
  ].join('\n')
  const parsed = parseWordbook({ name: '英汉词汇手册.txt', content })
  const words = Object.fromEntries(parsed.words.map((item) => [item.word, item]))
  assert.equal(parsed.title, '英汉词汇手册')
  assert.equal(parseWordbook({ name: '核心词表▪ 发行方 (z-library.sk, 1lib.sk).pdf', content: 'cat /kæt/ n. 猫' }).title, '核心词表')
  assert.deepEqual(parsed.words.map((item) => item.word), [
    'according', 'witness', 'advertisement', 'alarm', 'catalog', 'process', 'focus', 'gram', 'electricity',
  ])
  assert.equal(words.witness.meaning, '证据；目击者，证人 vt. 目击；为…作证，证明')
  assert.equal(words.advertisement.phonetic, 'ədˈvəːtismənt;ˌædvəˈtaizmənt')
  assert.equal(words.advertisement.meaning, '广告，公告，启事；广告活动，宣传')
  assert.equal(words.catalog.meaning, '目录，目录册；一系列 vt. 将…编入目录')
  assert.equal(words.process.meaning, '过程；制作法vt. 加工，办理')
  assert.equal(words.focus.meaning, '焦点，中心')
  assert.equal(words.gram.partOfSpeech, 'n.')
  assert.equal(words.gram.meaning, '（＝gramme） 克')
  assert.equal(parsed.words.some((item) => ['li', 'lifetime', 'leisure', 'vitamin', 'zone', 'exit'].includes(item.word)), false)
})

test('unlabelled vocabulary index lines never become backward-letter cards', () => {
  const parsed = parseWordbook({ name: '索引.txt', content: ['lifetime', 'leisure', 'vitamin', 'zone'].join('\n') })
  assert.equal(parsed.words.length, 0)
  assert.match(parsed.warnings.join(' '), /没有识别到/)
})

async function testServer(t, replies) {
  const dataDir = await mkdtemp(join(tmpdir(), 'dsh-study-test-'))
  const calls = []
  const llm = {
    stream(options) {
      calls.push(options)
      const reply = replies.shift()
      if (reply === undefined) throw new Error('unexpected model call')
      return (async function* () {
        for (let i = 0; i < reply.length; i += 11) {
          yield { type: 'text-delta', text: reply.slice(i, i + 11) }
        }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  let registered
  const ctx = {
    get(service) {
      if (service === 'llm') return llm
      if (service === 'agentDefaultModel') return { currentSelection: () => ({ route: { provider: 'fake-provider', model: 'study-test' } }) }
      return undefined
    },
    inject(_names, callback) {
      callback({
        effect(fn) { fn() },
        webServer: { register(config) { registered = config } },
      })
    },
  }
  apply(ctx, { dataDir })
  const server = createServer((req, res) => registered.handler(req, res))
  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
  t.after(async () => {
    await new Promise((resolveClose) => server.close(resolveClose))
    await rm(dataDir, { recursive: true, force: true })
  })
  const base = `http://127.0.0.1:${server.address().port}/study-archive`
  return {
    base,
    dataDir,
    calls,
    get state() { return fetch(`${base}/state`).then((r) => r.json()) },
    post(path, body) {
      return fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    },
  }
}

test('binary import parses a real PDF locally, then sends its text to the DSH model', async (t) => {
  const here = dirname(fileURLToPath(import.meta.url))
  const homework = resolve(here, 'fixtures', 'gradient_handout.pdf')
  const pdf = await readFile(homework)
  const env = await testServer(t, [JSON.stringify({
    title: '梯度下降',
    summary: '讲义摘要',
    points: [{ name: '梯度下降', chapter: '优化', definition: '沿负梯度方向迭代更新参数的一阶优化方法。', why: '寻找极小值', tags: ['优化'] }],
    relations: [],
    questions: [],
  })])
  const response = await env.post('/import', {
    name: 'gradient_handout.pdf',
    fileBase64: pdf.toString('base64'),
    commandId: 'extract-deep-read',
  })
  const body = await response.json()
  assert.equal(response.status, 200, JSON.stringify(body))
  assert.equal(body.ok, true)
  assert.equal(body.document.extraction.method, 'pypdf-text')
  assert.equal(body.document.extraction.metadata.pages, 1)
  assert.equal(body.document.extraction.originalBytes, pdf.length)
  assert.equal(body.document.rawText, undefined)
  assert.equal(body.document.points[0].name, '梯度下降')
  assert.equal(env.calls.length, 1)
  assert.match(env.calls[0].system, /严谨的大学课程助教|严谨的学习研究助理/)
  assert.match(env.calls[0].messages[0].content[0].text, /Gradient Descent/)
  assert.match(env.calls[0].messages[0].content[0].text, /negative gradient direction/)
  // The host's temporary upload directory is cleaned up after import.
  const state = await env.state
  assert.equal(state.state.documents.length, 1)
  assert.equal(state.state.documents[0].name, 'gradient_handout.pdf')
  assert.equal(state.state.documents[0].extraction.method, 'pypdf-text')
})

test('encyclopedia import binds practice to points, scores only first real attempts, and can reextract in place', async (t) => {
  const firstReply = JSON.stringify({
    title: '微积分入门',
    subject: 'math',
    summary: '极限、导数与公式推导。',
    points: [
      { unitId: 'math.calculus.limits', definition: '极限描述函数趋近过程。', keyFormula: '\\lim_{x\\to a}f(x)=A', derivation: ['第 1 步：建立不等式。', '第 2 步：取极限。'], why: '连续与导数的基础。' },
      { unitId: 'math.calculus.derivative', definition: '导数刻画瞬时变化率与微分运算。', keyFormula: 'f\'(x)=\\lim_{h\\to0}\\frac{f(x+h)-f(x)}{h}', derivation: ['先写增量比。', '再取极限。'], why: '用于变化率问题。' },
    ],
    relations: [{ from: 'math.calculus.limits', to: 'math.calculus.derivative', type: '先修', evidence: '导数由极限定义' }],
    questions: [
      { type: '单选', question: '下列哪个式子表示 $f\'(x)$？', options: ['$f(x)+h$', '$\\lim_{h\\to0}\\frac{f(x+h)-f(x)}{h}$'], correctOption: 1, explanation: '由导数定义可得。', point: 'math.calculus.derivative', sourceKind: 'textbook-exercise', sourcePage: 12, sourceQuote: '导数的定义为增量比的极限。', abilityDimension: 'method' },
    ],
  })
  const secondReply = JSON.stringify({
    title: '微积分入门（新版精读）', subject: 'math', summary: '更新后的结构化摘要。',
    points: [{ unitId: 'math.calculus.limits', definition: '更新后的极限定义。', keyFormula: '\\lim_{x\\to a}f(x)=A', derivation: ['用 $\\varepsilon$-$\\delta$ 语言表达。'], why: '严谨基础。' }],
    relations: [],
    questions: [{ type: '问答', question: '什么是函数极限？', answer: '函数值无限接近的常数。', explanation: '按定义说明。', point: 'math.calculus.limits', sourceKind: 'textbook-exercise', sourcePage: 3 }],
  })
  const env = await testServer(t, [firstReply, secondReply])
  const imported = await env.post('/import', { name: 'calculus.md', content: '极限与导数。', commandId: 'extract-deep-read' })
  const body = await imported.json()
  assert.equal(imported.status, 200, JSON.stringify(body))
  const doc = body.document
  const snapshot = await env.state
  assert.equal(snapshot.state.catalog.version, '2026.12.encyclopedia.3')
  assert.equal(doc.points.length, 2)
  const limits = doc.points.find((p) => p.unitId === 'math.calculus.limits')
  const derivative = doc.points.find((p) => p.unitId === 'math.calculus.derivative')
  assert.ok(limits.id && derivative.id)
  assert.ok(limits.sourceAnchors && Array.isArray(limits.sourceAnchors.pages), 'every point exposes original-book locator excerpts')
  assert.equal(limits.sourceAnchors.matched, true)
  const textbook = doc.questions.find((q) => !q.generated)
  assert.equal(textbook.pointId, derivative.id)
  assert.equal(textbook.sourceKind, 'textbook-exercise')
  assert.equal(textbook.sourcePage, 12)
  assert.equal(textbook.correctOption, 1)
  assert.equal(textbook.answer, textbook.options[1])
  assert.deepEqual(textbook.dimensionIds, ['method'], 'an explicit ability dimension is honoured')
  const generated = doc.questions.find((q) => q.generated)
  assert.equal(generated.pointId, limits.id, 'each point without a textbook exercise receives a dedicated fallback question')
  assert.equal(generated.sourceKind, 'generated-fallback')
  assert.deepEqual(generated.dimensionIds, ['concept'], 'a fallback question gets one deterministic primary dimension')
  assert.equal(doc.points.find((p) => p.unitId === 'math.calculus.derivative').definition.includes('瞬时变化率'), true)

  const initialMath = snapshot.assessment.subjects.find((s) => s.id === 'math')
  assert.equal(initialMath.pointCount, 2)
  assert.equal(initialMath.score, 0, 'uploading material alone must not give points')
  assert.equal(initialMath.attemptCount, 0)
  assert.equal(snapshot.state.attempts.length, 0)

  const wrong = await (await env.post('/attempts', { docId: doc.id, questionId: textbook.id, correct: false, response: 'A' })).json()
  assert.equal(wrong.ok, true)
  assert.equal(wrong.attempt.correct, false)
  assert.equal(wrong.attempt.pointId, derivative.id)
  assert.equal(wrong.attempt.subject, 'math')
  assert.deepEqual(wrong.attempt.dimensionIds, ['method'])
  assert.equal(wrong.assessment.subjects.find((s) => s.id === 'math').attemptCount, 1)
  assert.equal(wrong.assessment.subjects.find((s) => s.id === 'math').score, 0)
  assert.equal(wrong.assessment.subjects.find((s) => s.id === 'physics').score, 0)

  const right = await (await env.post('/attempts', { docId: doc.id, questionId: generated.id, correct: true, response: '函数值无限接近常数。' })).json()
  assert.equal(right.ok, true)
  assert.equal(right.attempt.pointKey, `${doc.id}::${limits.id}`)
  assert.equal(right.attempt.questionId, generated.id)
  assert.equal(right.assessment.overall.attemptCount, 2)
  assert.equal(right.assessment.overall.correctCount, 1)
  const rightMath = right.assessment.subjects.find((s) => s.id === 'math')
  assert.equal(rightMath.rawScore, 25, 'raw accuracy would still only earn the 25% concept weight')
  assert.equal(rightMath.lowerBoundScore, 5, 'a single correct concept answer is shrunk by its 95% confidence lower bound')
  assert.equal(rightMath.breadthTarget, 8)
  assert.equal(rightMath.breadthFactor, 50, 'two visited points are only half of the square-root breadth factor')
  assert.equal(rightMath.score, 3, 'one easy answer over two points must not look like 25% readiness')
  assert.equal(rightMath.evidenceSufficient, false)
  assert.equal(rightMath.grade.key, 'limited')
  assert.equal(rightMath.dimensions.find((d) => d.id === 'concept').score, 21)
  assert.equal(rightMath.dimensions.find((d) => d.id === 'concept').accuracy, 100)
  assert.equal(rightMath.dimensions.find((d) => d.id === 'concept').mastery, 100)
  assert.equal(rightMath.dimensions.find((d) => d.id === 'method').score, 0, 'the wrong method answer is not erased by another dimension')
  assert.equal(rightMath.dimensions.find((d) => d.id === 'reason').score, 0)
  assert.equal(rightMath.dimensions.find((d) => d.id === 'apply').score, 0)
  assert.equal(right.state.attempts.length, 2)

  // Trying the same question again is practice, not a second piece of ability evidence.
  const retry = await (await env.post('/attempts', { docId: doc.id, questionId: textbook.id, correct: true, response: 'B' })).json()
  assert.equal(retry.state.attempts.length, 3)
  assert.equal(retry.assessment.overall.attemptCount, 2)
  assert.equal(retry.assessment.overall.correctCount, 1)

  const re = await env.post('/documents/reextract', { docId: doc.id, jobId: 'import-testreextract01' })
  const reBody = await re.json()
  assert.equal(re.status, 200, JSON.stringify(reBody))
  assert.equal(reBody.document.id, doc.id)
  assert.equal(reBody.document.title, '微积分入门（新版精读）')
  assert.equal(reBody.document.points.length, 1)
  assert.equal(reBody.document.points[0].name, '极限、连续与实数完备性')
  assert.equal(reBody.document.rawText, undefined)
  assert.equal(reBody.state.documents.length, 1)
  assert.equal(env.calls.length, 2)
  const saved = JSON.parse(await readFile(join(env.dataDir, 'state.json'), 'utf8'))
  assert.equal(saved.documents[0].rawText, '极限与导数。', 'the original text stays on disk for future re-reading')
  assert.equal((await env.state).state.documents[0].rawText, undefined, 'HTTP state does not ship the whole original book')

  const cleared = await (await env.post('/attempts/clear', {})).json()
  assert.equal(cleared.state.attempts.length, 0)
  assert.equal(cleared.assessment.subjects.every((s) => s.score === 0), true)
})

test('legacy migration is removed and old migration metadata is never exposed', async (t) => {
  const env = await testServer(t, [])
  const initial = await env.state
  assert.equal(initial.limits.dbBytes, undefined)
  assert.equal('migrations' in initial.state, false)
  const response = await env.post('/migrate', { name: 'legacy-progress.db', contentBase64: 'not used' })
  assert.equal(response.status, 404)
  assert.equal((await response.json()).ok, false)
  assert.equal(env.calls.length, 0)

  // An existing state file may still contain the removed top-level field;
  // reading it must ignore that field without deleting any real library data.
  const seeded = { ...initial.state, documents: [{ id: 'keep-me', title: '现有资料', points: [], relations: [], questions: [] }], migrations: [{ id: 'old' }] }
  await mkdir(env.dataDir, { recursive: true })
  await writeFile(join(env.dataDir, 'state.json'), JSON.stringify(seeded), 'utf8')
  const after = await env.state
  assert.equal(after.state.documents[0].title, '现有资料')
  assert.equal('migrations' in after.state, false)
  assert.equal('dbBytes' in after.limits, false)
})

test('encyclopedia units normalize to canonical broad points with formulas and ordered derivations', () => {
  const parsed = {
    title: ' 四科样例 ',
    summary: ' 公式与推导 ',
    points: [
      {
        unitId: 'math.calculus.derivative',
        definition: '从增量比的极限理解导数，再用链式法则处理复合函数。',
        keyFormula: ' $$\\frac{dy}{dx}=f\'(g(x))g\'(x)$$ ',
        derivation: [
          '第 1 步：写出增量比 $\\frac{\\Delta y}{\\Delta x}$。',
          '第 2 步：令 $\\Delta x\\to0$ 取极限。',
        ],
        why: '适用于求复合函数的瞬时变化率。',
      },
      { unitId: 'english.grammar.tense', definition: '现在完成时强调对现在的影响。', derivation: ['1. 先看时间标志词。', '2) 再判断语义。'] },
      { unitId: 'not.a.real.unit', name: '伪知识点', definition: '必须丢弃。' },
    ],
    relations: [
      { from: 'math.calculus.derivative', to: 'english.grammar.tense', type: '关联', evidence: '样例关系' },
    ],
    questions: [
      { type: '推导', question: '写出链式法则', answer: '$\\frac{dy}{dx}$', explanation: '按定义展开', point: 'math.calculus.derivative' },
    ],
  }
  const doc = normalizeStructured(parsed, 'sample.md')
  assert.equal(doc.title, '四科样例')
  assert.equal(doc.organization, 'encyclopedia')
  assert.equal(doc.catalogVersion, '2026.12.encyclopedia.3')
  assert.equal(doc.points.length, 2)
  const maths = doc.points.find((p) => p.unitId === 'math.calculus.derivative')
  assert.equal(maths.name, '导数、微分与中值定理')
  assert.equal(maths.subject, 'math')
  assert.equal(maths.branch, '微积分')
  assert.equal(maths.chapter, '数学 / 微积分')
  assert.equal(maths.keyFormula, '\\frac{dy}{dx}=f\'(g(x))g\'(x)')
  assert.deepEqual(maths.derivation, ['写出增量比 $\\frac{\\Delta y}{\\Delta x}$。', '令 $\\Delta x\\to0$ 取极限。'])
  assert.ok(maths.catalogKeywords.includes('链式法则'))
  const english = doc.points.find((p) => p.unitId === 'english.grammar.tense')
  assert.equal(english.name, '时态、体貌与被动语态')
  assert.equal(english.subject, 'english')
  assert.deepEqual(english.derivation, ['先看时间标志词。', '再判断语义。'])
  assert.equal(doc.relations[0].from, '导数、微分与中值定理')
  assert.equal(doc.relations[0].to, '时态、体貌与被动语态')
  assert.equal(doc.questions[0].point, '导数、微分与中值定理')
})

test('old built-in presets upgrade to encyclopedia prompts without overwriting custom commands', () => {
  const defaults = defaultCommands()
  const legacyPrompt = `你是严谨的学习研究助理。请对导入资料做深度精读，而不是逐句摘抄：
1. 识别真正需要掌握的核心概念、方法、公式、结论与易错点；合并同义词与重复定义，剔除页眉页脚、出处噪声和支离破碎的残句。
2. 先判断资料主要属于哪个学习领域：数学、物理、英语或人工智能（通识杂项写“通用”），在 subject 字段中只填一个；用「学科 → 章节 → 知识点」组织章节，不要把所有概念堆在同一个分类里。
3. 每个知识点给出准确、自洽、可独立阅读的定义，并说明用途或为什么重要；公式和符号保持原意。
4. 只保留有根据的关系：包含（组成/分类）、先修、关联、易混。evidence 必须指出原文依据或明确的概念依据，不要编造页码或引文。
5. 出题聚焦理解与易错点，答案和解析必须完整；没有把握的内容不要脑补。`
  const old = defaults.map((c) => ({ ...c, prompt: c.id === 'extract-deep-read' ? legacyPrompt : c.prompt }))
  old.push({ id: 'my-custom', title: '我的导入', scope: 'import', prompt: '保留我的自定义指令' })
  old[0] = { ...old[0], prompt: legacyPrompt }
  const upgraded = upgradeBuiltinCommands(old)
  const importCommand = upgraded.find((c) => c.id === 'extract-deep-read')
  assert.match(importCommand.prompt, /百科式学习档案/)
  assert.match(importCommand.prompt, /固定目录/)
  assert.match(importCommand.prompt, /公式推导/)
  assert.match(importCommand.prompt, /LaTeX/)
  assert.notEqual(importCommand.prompt, legacyPrompt)
  assert.equal(upgraded.find((c) => c.id === 'my-custom').prompt, '保留我的自定义指令')
  const system = extractionSystem({ ...importCommand, prompt: '只提取核心知识点' })
  assert.match(system, /math\.calculus\.derivative/)
  assert.match(system, /输出协议/)
  assert.match(system, /keyFormula/)
})

test('local KaTeX assets and the four-subject catalog are served by the DSH plugin', async (t) => {
  const env = await testServer(t, [])
  const state = await env.state
  assert.equal(state.state.catalog.version, '2026.12.encyclopedia.3')
  assert.deepEqual(state.state.catalog.subjects.map((s) => s.id), ['math', 'physics', 'english', 'ai'])
  const math = state.state.catalog.subjects.find((s) => s.id === 'math')
  const calculus = math.branches.find((b) => b.id === 'math.calculus')
  assert.ok(calculus.units.some((u) => u.id === 'math.calculus.derivative' && u.name === '导数、微分与中值定理'))
  assert.match(state.state.commands.find((c) => c.scope === 'import').prompt, /encyclopedia|百科|math\.calculus\.derivative/)

  const js = await fetch(`${env.base}/assets/katex.min.js`)
  assert.equal(js.status, 200)
  assert.match(js.headers.get('content-type'), /javascript/)
  assert.ok((await js.text()).length > 200000)
  const css = await fetch(`${env.base}/assets/katex.min.css`)
  assert.equal(css.status, 200)
  assert.match(css.headers.get('content-type'), /text\/css/)
  assert.ok((await css.text()).length > 10000)
  const font = await fetch(`${env.base}/assets/fonts/KaTeX_Main-Regular.woff2`)
  assert.equal(font.status, 200)
  assert.match(font.headers.get('content-type'), /font\/woff2/)
  assert.ok((await font.arrayBuffer()).byteLength > 10000)
  assert.equal((await fetch(`${env.base}/assets/not-allowed.js`)).status, 404)
  assert.equal((await fetch(`${env.base}/assets/..%2Findex.js`)).status, 404)
  assert.equal(env.calls.length, 0)
})
