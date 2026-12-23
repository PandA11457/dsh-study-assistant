import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, __test } from '../index.js'

const { splitSourceIntoChunks, coalesceMappedPoints } = __test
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

test('HTTP large import survives a failed chunk and reports a partial result honestly', async (t) => {
  let failedChunkCalls = 0
  const llm = {
    stream(options) {
      const system = String(options.system || '')
      if (system.includes('大型资料分片阅读协议')) {
        const index = Number(/第 (\d+)\/(\d+) 个片段/.exec(system)?.[1] || 1)
        if (index === 2) {
          failedChunkCalls += 1
          return streamReply('这不是 JSON，只有解释文字。')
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
  assert.equal(failedChunkCalls, 2, 'a malformed model response is retried once')
  assert.ok(body.document.points.length >= 1)
  assert.ok(body.extraction.warnings.some((line) => /第 2 段未能读取/.test(line)))
})
