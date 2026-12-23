import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, __test } from '../index.js'

const { splitSourceIntoChunks, coalesceMappedPoints, makeWellFormedText, normalizeStructured } = __test
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function fakeCtx(llm) {
  let registered
  const ctx = {
    get(service) {
      if (service === 'llm') return llm
      if (service === 'agentDefaultModel') return { currentSelection: () => ({ route: { provider: 'fake-provider', model: 'long-reader' } }) }
      return undefined
    },
    inject(_names, callback) {
      callback({
        effect(fn) { fn() },
        webServer: { register(config) { registered = config } },
      })
    },
  }
  return { ctx, registered: () => registered }
}

async function withServer(t, llm) {
  const dataDir = await mkdtemp(join(tmpdir(), 'dsh-study-large-test-'))
  const { ctx, registered } = fakeCtx(llm)
  apply(ctx, { dataDir })
  const server = createServer((req, res) => registered().handler(req, res))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    await rm(dataDir, { recursive: true, force: true })
  })
  const base = `http://127.0.0.1:${server.address().port}/study-archive`
  return {
    base,
    post(path, body) {
      return fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    },
    get(path) { return fetch(`${base}${path}`).then((response) => response.json()) },
  }
}

function longSource() {
  const paragraphs = []
  for (let index = 0; index < 116; index += 1) {
    paragraphs.push(`## 第 ${index + 1} 节 微积分讲义\n` + `这一节讨论极限、导数与积分的关系，给出条件、推导和例子。`.repeat(13 + (index % 5)))
  }
  return paragraphs.join('\n\n')
}

function streamReply(reply, delayMs = 0) {
  return (async function* () {
    if (delayMs) await sleep(delayMs)
    for (let i = 0; i < reply.length; i += 80) yield { type: 'text-delta', text: reply.slice(i, i + 80) }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })()
}

function truncatedReply(partial) {
  return (async function* () {
    yield { type: 'text-delta', text: partial }
    yield { type: 'finish', reason: { kind: 'max-tokens' } }
  })()
}

test('chunk planner preserves all source text, overlaps windows and prefers paragraph boundaries', () => {
  const source = longSource()
  const chunks = splitSourceIntoChunks(source, { target: 5000, overlap: 300, directLimit: 8000 })
  assert.ok(chunks.length > 4)
  assert.equal(chunks[0].start, 0)
  assert.equal(chunks[0].index, 1)
  assert.equal(chunks[0].total, chunks.length)
  let coveredUntil = 0
  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i]
    assert.equal(chunk.index, i + 1)
    assert.equal(chunk.total, chunks.length)
    assert.ok(chunk.text.length <= 5000, 'no window exceeds the target')
    assert.equal(chunk.text, source.slice(chunk.start, chunk.end).trim())
    assert.ok(chunk.start <= coveredUntil, 'no gap between consecutive windows')
    if (i > 0) assert.ok(chunk.start < chunks[i - 1].end, 'adjacent windows overlap')
    assert.ok(chunk.end > coveredUntil)
    coveredUntil = chunk.end
  }
  assert.equal(coveredUntil, source.length, 'the tail of the source is included')
  assert.equal(splitSourceIntoChunks('很短的资料', { target: 5000, overlap: 300, directLimit: 8000 }).length, 1)
})

test('chunk boundaries never split UTF-16 surrogate pairs and prompts can sanitize malformed units', async () => {
  const target = 2000
  const overlap = 101
  const source = 'a'.repeat(target - 1) + '😀' + 'b'.repeat(target - 1 + overlap - 1) + '𠀋' + 'c'.repeat(4500)
  const chunks = splitSourceIntoChunks(source, { target, overlap, directLimit: target })
  assert.ok(chunks.length >= 2)
  const wellFormed = (text) => text.isWellFormed ? text.isWellFormed() : !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(text)
  let coveredUntil = 0
  for (const chunk of chunks) {
    assert.ok(wellFormed(chunk.text), 'no chunk starts or ends with half of a surrogate pair')
    assert.equal(chunk.text, source.slice(chunk.start, chunk.end).trim())
    assert.ok(chunk.start <= coveredUntil)
    assert.ok(chunk.end > coveredUntil)
    coveredUntil = chunk.end
  }
  assert.equal(coveredUntil, source.length)
  assert.equal(makeWellFormedText('A😀\uD800B\uDC00C'), 'A😀\uFFFDB\uFFFDC')

  // The central model adapter must sanitize as a final defense even when a
  // caller supplies raw user/OCR text rather than a chunk.
  let seen
  const result = await __test.generate({
    get(service) {
      if (service === 'llm') return { stream(options) { seen = options; return streamReply('{"title":"ok"}') } }
      if (service === 'agentDefaultModel') return { currentSelection: () => ({ route: { provider: 'fake', model: 'well-formed' } }) }
      return undefined
    },
  }, { system: '前缀\uD800', prompt: '正文😀\uDC00尾部', kind: 'other' })
  assert.equal(JSON.parse(result.text).title, 'ok')
  assert.equal(seen.system, '前缀\uFFFD')
  assert.equal(seen.messages[0].content[0].text, '正文😀\uFFFD尾部')
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(seen.messages)))
})

test('catalog coalescing keeps one entry per unit and selects rich coherent fields independently', () => {
  const first = {
    unitId: 'math.calculus.derivative', name: '导数', subject: 'math', chapter: '数学 / 微积分',
    definition: '导数定义为增量比的极限，完整保留可导条件与几何意义。', keyFormula: '', derivation: ['短步骤'],
    why: '帮助理解变化率。', tags: ['变化率', '极限'],
  }
  const second = {
    unitId: 'math.calculus.derivative', name: '导数', subject: 'math', chapter: '数学 / 微积分',
    definition: '较短的导数定义。', keyFormula: "f'(x_0)=\\lim_{h\\to 0}\\frac{f(x_0+h)-f(x_0)}{h}",
    derivation: ['先写出增量比并说明条件。', '再令增量趋于零得到导数定义。', '最后说明几何意义与边界。'],
    why: '', tags: ['可导性'],
  }
  const third = {
    unitId: 'math.calculus.integral', name: '定积分', subject: 'math', chapter: '数学 / 微积分',
    definition: '定积分是黎曼和的极限。', keyFormula: '\\int_a^b f(x)\\,dx', derivation: ['分割。', '求和取极限。'],
    why: '面积与累积量。', tags: ['积分'],
  }
  const merged = coalesceMappedPoints([
    { normalized: { points: [first] } },
    { normalized: { points: [second] } },
    { normalized: { points: [third] } },
  ])
  assert.equal(merged.length, 2)
  const derivative = merged.find((point) => point.unitId === 'math.calculus.derivative')
  assert.match(derivative.definition, /增量比的极限/)
  assert.match(derivative.keyFormula, /\\lim/)
  assert.equal(derivative.derivation.length, 3)
  assert.match(derivative.why, /变化率/)
  assert.deepEqual(new Set(derivative.tags), new Set(['变化率', '极限', '可导性']))
  assert.equal(merged.find((point) => point.unitId === 'math.calculus.integral').name, '定积分')
})

test('HTTP large import: parallel chunk reading, cross-chunk relations, digest, progress and persistence', async (t) => {
  const calls = []
  const units = ['math.calculus.derivative', 'math.calculus.integral', 'math.calculus.limits']
  const llm = {
    stream(options) {
      calls.push(options)
      const system = String(options.system || '')
      const text = String(options.messages?.[0]?.content?.[0]?.text || '')
      if (system.includes('大型资料分片阅读协议')) {
        const index = Number(/第 (\d+)\/(\d+) 个片段/.exec(system)?.[1] || 1)
        const total = Number(/第 (\d+)\/(\d+) 个片段/.exec(system)?.[2] || 1)
        assert.ok(text.includes(`第 ${index}/${total} 段`))
        assert.ok(!text.includes('【文件正文开始】'), 'long input must never be sent as a single full-document prompt')
        const unitId = units[(index - 1) % units.length]
        const parsed = {
          title: `分片主题 ${index}`,
          subject: '数学',
          summary: `第 ${index} 段讲解微积分核心定理，并给出条件与推导。`,
          catalogVersion: __test.CATALOG_VERSION,
          points: [{
            unitId, name: unitId, definition: `第 ${index} 段对 ${unitId} 的完整定义与适用条件。`,
            keyFormula: index % 2 ? "f'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}" : '\\int_a^b f(x)\\,dx',
            derivation: [`从第 ${index} 段的定义出发写出增量。`, '应用极限/可加性定理完成推导。', '说明结论成立的条件与边界。'],
            why: `第 ${index} 段的重要意义。`, tags: ['微积分', `段${index}`],
          }],
          relations: [{ from: 'math.calculus.derivative', to: 'math.calculus.integral', type: '先修', evidence: '导数与积分由微积分基本定理联系。' }],
          questions: [{ type: '简答', question: `第 ${index} 段的核心定理是什么？`, answer: '微积分基本定理。', explanation: '由导数与积分的关系可证。', point: unitId }],
        }
        return streamReply(JSON.stringify(parsed), 220)
      }
      if (system.includes('总览编辑')) {
        return streamReply(JSON.stringify({ title: '微积分长讲义总览', subject: '数学', summary: '这是一份分块阅读后汇总的微积分长讲义总览。' }))
      }
      throw new Error(`unexpected model prompt: ${system.slice(0, 80)}`)
    },
  }
  const api = await withServer(t, llm)
  const content = longSource()
  assert.ok(content.length > 50_000)
  const jobId = 'import-large-test-1'
  const request = api.post('/import', { name: 'calculus-long.md', content, jobId })
  let live = null
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await sleep(40)
    live = await api.get(`/import-progress?jobId=${jobId}`)
    if (live.progress?.stage === 'map' && live.progress.done < live.progress.total) break
  }
  assert.equal(live.progress.stage, 'map')
  assert.ok(live.progress.total >= 3)
  assert.match(live.progress.detail, /分块精读|准备/)

  const response = await request
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.ok, true)
  const doc = body.document
  const stats = body.extraction.large
  assert.equal(stats.mode, 'chunked-map-reduce')
  assert.ok(stats.chunks >= 3)
  assert.equal(stats.completedChunks, stats.chunks)
  assert.equal(stats.failedChunks.length, 0)
  assert.equal(doc.title, '微积分长讲义总览')
  assert.equal(doc.summary, '这是一份分块阅读后汇总的微积分长讲义总览。')
  assert.equal(doc.rawLength, content.length, 'full source is retained in the host document')
  assert.equal(doc.rawText, undefined, 'full raw text is not sent to the browser')
  assert.equal(doc.points.length, 3)
  assert.equal(new Set(doc.points.map((point) => point.unitId)).size, 3)
  assert.equal(doc.relations.length, 1, 'cross-chunk relation is resolved after all points are merged')
  assert.equal(doc.relations[0].type, '先修')
  assert.match(doc.relations[0].evidence, /基本定理/)
  assert.ok(doc.questions.length >= 3)
  assert.ok(doc.questions.every((question) => question.answer && question.explanation))

  const mapCalls = calls.filter((call) => String(call.system).includes('大型资料分片阅读协议'))
  const digestCalls = calls.filter((call) => String(call.system).includes('总览编辑'))
  assert.equal(mapCalls.length, stats.chunks)
  assert.equal(digestCalls.length, 1)
  assert.ok(mapCalls.every((call) => call.messages[0].content[0].text.length < content.length / 2))
  assert.equal(calls[0].provider, 'fake-provider')
  assert.equal(body.model.model, 'long-reader')

  const progressAfter = await api.get(`/import-progress?jobId=${jobId}`)
  assert.equal(progressAfter.progress.stage, 'done')
  const state = await api.get('/state')
  assert.equal(state.state.documents.length, 1)
  assert.ok(state.model.labels || state.model.label === 'fake-provider / long-reader')
  assert.equal(state.limits.uploadChars, 3_000_000)
})

test('HTTP large import survives an unrecoverable chunk error and reports a partial result honestly', async (t) => {
  let failedChunkCalls = 0
  const llm = {
    stream(options) {
      const system = String(options.system || '')
      if (system.includes('大型资料分片阅读协议')) {
        const index = Number(/第 (\d+)\/(\d+) 个片段/.exec(system)?.[1] || 1)
        if (index === 2) {
          failedChunkCalls += 1
          throw new Error('模拟模型服务暂时不可用')
        }
        const unitId = index % 2 ? 'math.calculus.derivative' : 'math.calculus.limits'
        return streamReply(JSON.stringify({
          title: '分片', subject: '数学', summary: `第 ${index} 段摘要。`, catalogVersion: __test.CATALOG_VERSION,
          points: [{ unitId, definition: `第 ${index} 段定义。`, keyFormula: 'f\'(x)', derivation: ['第一步。', '第二步。'], why: '要点。' }],
          relations: [], questions: [],
        }))
      }
      if (system.includes('总览编辑')) return streamReply(JSON.stringify({ title: '部分成功的长资料', subject: '数学', summary: '其余片段已成功提取。' }))
      throw new Error('unexpected prompt')
    },
  }
  const api = await withServer(t, llm)
  const content = longSource()
  const response = await api.post('/import', { name: 'partial.md', content, jobId: 'import-partial-test' })
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.ok, true)
  const stats = body.extraction.large
  assert.ok(stats.chunks >= 3)
  assert.equal(stats.failedChunks.length, 1)
  assert.equal(stats.failedChunks[0].chunk, 2)
  assert.equal(stats.completedChunks, stats.chunks - 1)
  assert.equal(failedChunkCalls, 2, 'a non-recoverable error is retried once')
  assert.ok(body.document.points.length >= 1)
  assert.ok(body.extraction.warnings.some((line) => /第 2 段未能读取/.test(line)))
})

test('adaptive large import splits only invalid-JSON or max-token windows and recovers their text', async (t) => {
  const calls = []
  const units = ['math.calculus.derivative', 'math.calculus.integral', 'math.calculus.limits']
  const llm = {
    stream(options) {
      const system = String(options.system || '')
      if (system.includes('大型资料分片阅读协议')) {
        calls.push(options)
        const root = /你本次只阅读第 (\d+)\/(\d+) 个片段/.exec(system)
        const child = /补读窗口 (\d+)\/(\d+)/.exec(system)
        if (root && Number(root[1]) === 2) return truncatedReply('{"summary":"输出被截断')
        if (root && Number(root[1]) === 3) return streamReply('这不是合法 JSON')
        const segment = root ? Number(root[1]) : 0
        const part = child ? Number(child[1]) : 0
        const unitId = root ? units[(segment - 1) % units.length] : (segment === 0 ? 'math.calculus.integral' : 'math.calculus.derivative')
        return streamReply(JSON.stringify({
          title: '自适应分片', subject: '数学', summary: `第 ${root ? segment : '恢复'} 片摘要。`, catalogVersion: __test.CATALOG_VERSION,
          points: [{ unitId, definition: `片段 ${segment || part} 的定义。`, keyFormula: 'f\'(x)', derivation: ['写出条件。', '应用定理。', '得到结论。'], why: '要点。' }],
          relations: [], questions: [{ type: '简答', question: `片段 ${segment || part} 的核心条件？`, answer: '条件成立。', explanation: '依据定义。', point: unitId }],
        }))
      }
      if (system.includes('总览编辑')) return streamReply(JSON.stringify({ title: '自适应恢复的长讲义', subject: '数学', summary: '两个问题窗口被自动拆分恢复。' }))
      throw new Error('unexpected prompt')
    },
  }
  const api = await withServer(t, llm)
  const response = await api.post('/import', { name: 'adaptive.md', content: longSource(), jobId: 'import-adaptive-test-1' })
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.ok, true)
  const stats = body.extraction.large
  assert.equal(stats.completedChunks, stats.chunks)
  assert.equal(stats.failedChunks.length, 0)
  assert.ok(stats.adaptiveSplits >= 2, 'both an invalid-JSON window and a max-token window were split')
  assert.ok(calls.length > stats.chunks, 'smaller child windows replaced the failed calls')
  assert.ok(calls.some((call) => /补读窗口/.test(String(call.system))))
  assert.ok(body.document.points.some((point) => point.unitId === 'math.calculus.integral'))
  assert.ok(body.document.questions.length >= stats.chunks)
  assert.ok(!body.extraction.warnings.some((line) => /未能读取/.test(line)))
})

test('retry-failed background job repairs only failed chunks while preserving IDs and existing content', async (t) => {
  let mode = 'fail'
  let failedCalls = 0
  const units = ['math.calculus.derivative', 'math.calculus.integral', 'math.calculus.limits']
  const llm = {
    stream(options) {
      const system = String(options.system || '')
      if (system.includes('大型资料分片阅读协议')) {
        const index = Number(/你本次只阅读第 (\d+)\/(\d+) 个片段/.exec(system)?.[1] || 1)
        if (mode === 'fail' && index === 2) {
          failedCalls += 1
          throw new Error('服务暂时不可用')
        }
        const unitId = units[(index - 1) % units.length]
        return streamReply(JSON.stringify({
          title: '分片标题', subject: '数学', summary: `第 ${index} 段摘要。`, catalogVersion: __test.CATALOG_VERSION,
          points: [{ unitId, definition: `第 ${index} 段对 ${unitId} 的定义。`, keyFormula: 'x', derivation: ['先写条件。', '再作推导。', '最后得结论。'], why: '要点。' }],
          relations: [], questions: [{ type: '简答', question: `第 ${index} 段的核心条件？`, answer: '条件成立。', explanation: '由定义可得。', point: unitId }],
        }))
      }
      if (system.includes('总览编辑')) return streamReply(JSON.stringify({ title: '可补读的长讲义', subject: '数学', summary: '其余片段已经成功，只有第二段等待补读。' }))
      throw new Error('unexpected prompt')
    },
  }
  const api = await withServer(t, llm)
  const content = longSource()
  const first = await (await api.post('/import', { name: 'repair-me.md', content, jobId: 'import-repair-seed' })).json()
  assert.equal(first.extraction.large.failedChunks.length, 1)
  assert.equal(failedCalls, 2)
  const original = first.document
  const oldPointIds = new Map(original.points.map((point) => [point.unitId, point.id]))
  const oldQuestionIds = original.questions.map((question) => question.id)
  const oldRelations = original.relations.length

  mode = 'repair'
  const jobId = 'import-repair-test-1'
  const ack = await api.post('/documents/retry-failed', { docId: original.id, background: true, jobId })
  assert.equal(ack.status, 202)
  let progress
  for (let attempt = 0; attempt < 120; attempt += 1) {
    await sleep(30)
    progress = (await api.get(`/import-progress?jobId=${jobId}`)).progress
    if (progress?.result || progress?.state === 'error') break
  }
  assert.ok(progress?.result, progress?.error || 'repair job should return a result')
  const repaired = progress.result
  const stats = repaired.extraction.large
  assert.equal(repaired.ok, true)
  assert.equal(repaired.repairedChunks, 1)
  assert.equal(repaired.remainingChunks, 0)
  assert.equal(stats.failedChunks.length, 0)
  assert.equal(stats.completedChunks, stats.chunks)
  assert.equal(stats.lastRepair.recovered, 1)
  assert.equal(repaired.document.id, original.id)
  assert.ok(!repaired.extraction.warnings.some((line) => /第 2 段未能读取/.test(line)))
  assert.ok(repaired.document.points.length >= original.points.length)
  assert.ok(repaired.document.points.some((point) => point.unitId === 'math.calculus.integral'))
  for (const [unitId, id] of oldPointIds) assert.equal(repaired.document.points.find((point) => point.unitId === unitId).id, id)
  for (const id of oldQuestionIds) assert.ok(repaired.document.questions.some((question) => question.id === id))
  assert.ok(repaired.document.questions.length > oldQuestionIds.length)
  assert.ok(repaired.document.relations.length >= oldRelations)
  assert.ok(repaired.document.questions.every((question) => question.pointId), 'old and new questions remain linked to points')
  const state = await api.get('/state')
  assert.equal(state.state.documents.length, 1)
  assert.equal(state.state.documents[0].extraction.large.failedChunks.length, 0)
  const again = await api.post('/documents/retry-failed', { docId: original.id })
  assert.equal(again.status, 400)
})

test('background import acknowledges immediately and classifies an English-written calculus text as math', async (t) => {
  let calls = 0
  const llm = {
    stream() {
      calls += 1
      const reply = {
        title: 'English Calculus Notes', subject: '英语', catalogVersion: __test.CATALOG_VERSION,
        summary: 'Derivatives, differentiation, integrals and the fundamental theorem of calculus, with matrices and probability distributions.',
        points: [{
          unitId: 'math.calculus.derivative', name: 'Derivative',
          definition: 'A derivative is the limit of a difference quotient and measures instantaneous change.', keyFormula: "f'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}",
          derivation: ['Write the difference quotient and its conditions.', 'Take the limit and interpret its geometric meaning.', 'State the differentiability conditions.'],
          why: 'Connects differentiation and integration through the fundamental theorem of calculus.', tags: ['derivative', 'limit'],
        }],
        relations: [], questions: [],
      }
      return streamReply(JSON.stringify(reply), 600)
    },
  }
  const api = await withServer(t, llm)
  const content = [
    'Calculus notes. A derivative is defined by a limit; differentiation is its process.',
    'Integrals, differentiation and integration are linked by the fundamental theorem of calculus.',
    'Matrices, determinants, eigenvalues, vector spaces and linear algebra are also reviewed.',
    'Probability distributions, random variables, expectation, hypothesis testing and regression analysis appear in the statistics appendix.',
  ].join('\n')
  const jobId = 'import-background-test-1'
  const started = Date.now()
  const ack = await api.post('/import', { name: 'english-math-notes.txt', content, commandId: 'import-deep', jobId, background: true })
  const ackBody = await ack.json()
  const elapsed = Date.now() - started
  assert.equal(ack.status, 202)
  assert.equal(ackBody.accepted, true)
  assert.ok(elapsed < 550, `background acknowledgement should not wait for the model (took ${elapsed}ms)`)
  let progress
  for (let attempt = 0; attempt < 100; attempt += 1) {
    await sleep(35)
    progress = (await api.get(`/import-progress?jobId=${jobId}`)).progress
    if (progress?.result || progress?.state === 'error') break
  }
  assert.ok(progress?.result, 'final result travels through the polling endpoint')
  assert.equal(calls, 1)
  assert.equal(progress.result.document.subject, 'math')
  assert.equal(progress.result.document.subjectSource, 'content')
  assert.equal(progress.result.document.points[0].subject, 'math')
  const state = await api.get('/state')
  assert.equal(state.state.documents.length, 1)
  assert.equal(state.state.documents[0].subject, 'math')
})

test('structured points keep ordered subpoints and coalescing merges complementary details without duplicates', () => {
  const first = normalizeStructured({
    subject: 'math', summary: '级数复习。', catalogVersion: __test.CATALOG_VERSION,
    points: [{
      unitId: 'math.calculus.series.positive', definition: '正项级数的定义与基本性质。',
      subpoints: ['细讲 1：先验证各项非负，这是使用比较判别法的前提。', '比值审敛法的条件与失效情形。'],
      derivation: ['写出部分和。', '说明单调有界。'], keyFormula: '\\sum u_n', why: '判断敛散性。',
    }], relations: [], questions: [],
  }, 'series.md')
  assert.equal(first.points.length, 1)
  assert.equal(first.points[0].subpoints.length, 2)
  assert.match(first.points[0].subpoints[0], /^先验证各项非负/)

  const second = {
    ...first.points[0],
    definition: '更短。',
    subpoints: ['比值审敛法的条件与失效情形。', '根值审敛法：适用于含 n 次幂的项。', '积分判别法：要求函数连续、非负、单调递减。'],
    derivation: ['较短。'],
  }
  const merged = coalesceMappedPoints([{ normalized: { points: [first.points[0]] } }, { normalized: { points: [second] } }])
  assert.equal(merged.length, 1)
  assert.equal(merged[0].definition, '正项级数的定义与基本性质。')
  assert.deepEqual(merged[0].subpoints, [
    '先验证各项非负，这是使用比较判别法的前提。',
    '比值审敛法的条件与失效情形。',
    '根值审敛法：适用于含 n 次幂的项。',
    '积分判别法：要求函数连续、非负、单调递减。',
  ])
})

test('all deferred imports save only the raw file first; English wordbooks are split by explicit step two', async (t) => {
  const api = await withServer(t, {})
  const content = 'apple /ˈæpl/ n. 苹果\nbook /bʊk/ n. 书\ncat /kæt/ n. 猫'
  const jobId = 'import-test-english-deferred-1'
  const accepted = await api.post('/import', { name: 'reading-book.txt', content, defer: true, background: true, jobId })
  assert.equal(accepted.status, 202)
  let progress
  for (let attempt = 0; attempt < 80; attempt += 1) {
    await sleep(25)
    progress = (await api.get(`/import-progress?jobId=${jobId}`)).progress
    if (progress?.state === 'done' || progress?.state === 'error') break
  }
  assert.equal(progress?.state, 'done')
  const pending = progress.result.document
  assert.equal(progress.result.pending, true)
  assert.equal(pending.processingStatus, 'pending')
  assert.equal(pending.materialType, undefined)
  assert.equal(pending.words, undefined)
  const state1 = await api.get('/state')
  assert.equal(state1.state.documents.length, 1)
  assert.equal(state1.state.documents[0].rawLength, content.length)
  assert.equal(state1.state.documents[0].processingStatus, 'pending')

  const secondJob = 'import-test-english-structured-2'
  const second = await api.post('/documents/reextract', { docId: pending.id, background: true, jobId: secondJob })
  assert.equal(second.status, 202)
  let secondProgress
  for (let attempt = 0; attempt < 80; attempt += 1) {
    await sleep(25)
    secondProgress = (await api.get(`/import-progress?jobId=${secondJob}`)).progress
    if (secondProgress?.state === 'done' || secondProgress?.state === 'error') break
  }
  assert.equal(secondProgress?.state, 'done')
  assert.equal(secondProgress.result.english, true)
  assert.equal(secondProgress.result.materialType, 'wordbook')
  assert.equal(secondProgress.result.document.id, pending.id)
  assert.deepEqual(secondProgress.result.document.words.map((word) => word.word), ['apple', 'book', 'cat'])
  assert.equal(secondProgress.result.document.processingStatus, 'extracted')
})
