// Source-aware study helpers shared by extraction and the practice APIs.
// These functions are deterministic and keep every trace tied to the uploaded
// text. Page numbers come only from markers emitted by the local parser.

import { classifyMaterial } from './ability.js'

const PAGE_MARK = /\[第\s*(\d+)\s*页\]/g
const compact = (value) => String(value ?? '').replace(/\s+/g, '').toLowerCase()
const words = (value) => String(value ?? '').toLowerCase()
const DIMENSION_IDS = {
  math: ['concept', 'method', 'reason', 'apply'],
  physics: ['concept', 'model', 'reason', 'apply'],
  english: ['lexis', 'reading', 'writing', 'communication'],
  ai: ['theory', 'modeling', 'engineering', 'frontier'],
}

export function splitBookPages(rawText) {
  const source = String(rawText ?? '')
  const matches = [...source.matchAll(PAGE_MARK)]
  if (!matches.length) return source.trim() ? [{ page: null, start: 0, end: source.length, text: source }] : []
  const pages = []
  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i]
    const start = (m.index || 0) + m[0].length
    const end = i + 1 < matches.length ? matches[i + 1].index : source.length
    const text = source.slice(start, end).trim()
    if (text.length > 8) pages.push({ page: Number(m[1]), start, end, text })
  }
  return pages
}

function termsForPoint(point) {
  const raw = [
    point?.name,
    point?.branch,
    ...(Array.isArray(point?.tags) ? point.tags : []),
    ...(Array.isArray(point?.catalogKeywords) ? point.catalogKeywords : []),
  ]
  const parts = new Set()
  for (const item of raw) {
    const text = String(item || '').trim()
    if (!text) continue
    if (text.length >= 2) parts.add(text)
    for (const piece of text.split(/[、，,;；/｜|—–\-和与及及：:（）()\s]+/)) {
      const p = piece.trim()
      if (p.length >= 2 && p.length <= 18) parts.add(p)
    }
  }
  return [...parts].sort((a, b) => b.length - a.length).slice(0, 24)
}

export function locatePoint(rawText, point) {
  const pages = splitBookPages(rawText)
  if (!pages.length) return { pages: [], matched: false, note: '这份资料没有页码标记；可回到资料库查看全文。' }
  const terms = termsForPoint(point)
  const scored = pages.map((page) => {
    const hay = compact(page.text)
    const hits = []
    let score = 0
    for (const term of terms) {
      const needle = compact(term)
      if (!needle || needle.length < 2) continue
      let at = 0
      let count = 0
      while ((at = hay.indexOf(needle, at)) >= 0 && count < 12) { count += 1; at += needle.length }
      if (count) { score += Math.min(count, 6) * Math.min(8, needle.length); hits.push(term) }
    }
    return { ...page, score, hits }
  }).filter((page) => page.score > 0).sort((a, b) => b.score - a.score || a.start - b.start)
  const selected = scored.slice(0, 3)
  const anchors = selected.map((item) => {
    const plain = item.text.replace(/\s+/g, ' ').trim()
    const first = item.hits[0] || ''
    let at = first ? plain.toLowerCase().indexOf(first.toLowerCase()) : -1
    if (at < 0) at = 0
    const from = Math.max(0, at - 80)
    const excerpt = `${from > 0 ? '…' : ''}${plain.slice(from, from + 300).trim()}${from + 300 < plain.length ? '…' : ''}`
    const matched = item.hits.slice(0, 8)
    return { page: item.page, excerpt, matchedTerms: matched, score: item.score }
  })
  return {
    pages: anchors,
    matched: anchors.length > 0,
    note: anchors.length ? `在原书中找到 ${anchors.length} 处高相关位置；页码来自本地解析器的页标记，片段保留 OCR 原文。` : '没有在原文中匹配到这些术语；知识点由模型归纳，建议回到资料库阅读全文。',
  }
}

/** Attach stable practice links, page anchors, and a dedicated fallback exercise. */
export function enrichStudyDocument(doc) {
  if (!doc || typeof doc !== 'object') return doc
  const points = Array.isArray(doc.points) ? doc.points : []
  const byName = new Map()
  for (const p of points) {
    if (p?.name) byName.set(String(p.name).toLowerCase(), p)
    if (p?.unitId) byName.set(String(p.unitId).toLowerCase(), p)
  }
  const enrichedPoints = points.map((p) => ({ ...p, sourceAnchors: locatePoint(doc.rawText, p) }))
  // Each practice question contributes to ONE primary ability dimension.  This
  // prevents a single correct answer on a cross-topic point from raising all
  // four dimensions at once.  A model may name the dimension explicitly; older
  // or terse replies are assigned deterministically round-robin for that point.
  const perPoint = new Map()
  const assignDimensions = (q, point, subject) => {
    const allowed = DIMENSION_IDS[subject] || []
    if (!allowed.length) return []
    const raw = q.dimensionIds ?? q.abilityDimension ?? q.dimension
    let selected = (Array.isArray(raw) ? raw : [raw])
      .map((value) => String(value || '').trim().toLowerCase())
      .filter((value) => allowed.includes(value))
    if (!selected.length) {
      const index = perPoint.get(point.id) || 0
      selected = [allowed[index % allowed.length]]
    }
    perPoint.set(point.id, (perPoint.get(point.id) || 0) + 1)
    return [...new Set(selected)]
  }
  const questions = (Array.isArray(doc.questions) ? doc.questions : []).map((q) => {
    const match = byName.get(String(q.pointId || '').toLowerCase())
      || byName.get(String(q.point || '').toLowerCase())
      || (enrichedPoints.length === 1 ? enrichedPoints[0] : undefined)
    return match
      ? { ...q, pointId: match.id, point: match.name, dimensionIds: assignDimensions(q, match, classifyMaterial(doc, match)) }
      : { ...q, pointId: q.pointId || '', point: q.point || '', dimensionIds: [] }
  })
  const covered = new Set(questions.map((q) => q.pointId).filter(Boolean))
  for (const p of enrichedPoints) {
    if (!p?.id || covered.has(p.id)) continue
    const page = p.sourceAnchors?.pages?.[0]?.page
    const subject = classifyMaterial(doc, p)
    questions.push({
      id: `auto-${p.id}`,
      type: '简答',
      question: `请写出「${p.name}」的核心公式，并说明各符号含义与适用条件。`,
      answer: p.keyFormula ? `核心公式：\n$$${p.keyFormula}$$` : (p.definition || '请用自己的话准确陈述该知识点的定义与条件。'),
      explanation: (Array.isArray(p.derivation) ? p.derivation.slice(0, 3).join('\n\n') : '') || p.why || '请对照知识点定义核查关键条件。',
      point: p.name,
      pointId: p.id,
      sourceKind: 'generated-fallback',
      ...(page ? { sourcePage: page } : {}),
      generated: true,
      dimensionIds: assignDimensions({}, p, subject),
    })
  }
  return { ...doc, points: enrichedPoints, questions }
}

export function pointPracticeKey(docId, pointId) { return `${docId}::${pointId}` }
