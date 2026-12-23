import { randomUUID } from 'node:crypto'
import { parseCetExamBank } from './exam_bank.js'
import { classifySubjectContent } from './domain.js'

/*
 * English materials are deliberately local and deterministic:
 * word books become alphabetic vocabulary lists, while exercise banks become
 * a question-only practice collection.  No model is needed to decide their
 * shape or to create a daily recitation plan.
 */

export const ENGLISH_VERSION = 1
export const MAX_DAILY_WORDS = 200
// A–P: reading Section B can use up to sixteen paragraph letters.
const LETTERS = 'ABCDEFGHIJKLMNOP'

function text(value) { return typeof value === 'string' ? value : value == null ? '' : String(value) }
function trim(value) { return text(value).replace(/\uFEFF/g, '').trim() }
function normKey(value) { return trim(value).toLowerCase().replace(/[\s_\-]+/g, '') }
function normWord(value) { return trim(value).toLowerCase().replace(/[’]/g, "'") }
function stringList(value) { return [...new Set((Array.isArray(value) ? value : []).map(trim).filter(Boolean))] }
function asCount(value, fallback = 0) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(0, Math.min(10000, Math.trunc(n)))
}

export function normalizeEnglish(value) {
  const raw = value && typeof value === 'object' ? value : {}
  const prefs = raw.prefs && typeof raw.prefs === 'object' ? raw.prefs : {}
  const rec = raw.recitation && typeof raw.recitation === 'object' ? raw.recitation : {}
  const sessions = (Array.isArray(raw.sessions) ? raw.sessions : []).map((s) => {
    const words = (Array.isArray(s?.words) ? s.words : []).map((w) => ({
      key: trim(w?.key), docId: trim(w?.docId), docTitle: trim(w?.docTitle),
      word: trim(w?.word), phonetic: trim(w?.phonetic), partOfSpeech: trim(w?.partOfSpeech),
      meaning: trim(w?.meaning), example: trim(w?.example),
    })).filter((w) => w.key && w.word)
    const checks = {}
    for (const [key, c] of Object.entries(s?.checks && typeof s.checks === 'object' ? s.checks : {})) {
      if (typeof c?.known === 'boolean') checks[key] = { known: c.known, at: trim(c.at) }
    }
    return {
      id: trim(s?.id) || randomUUID(), date: trim(s?.date), createdAt: trim(s?.createdAt),
      docIds: stringList(s?.docIds), words, count: words.length,
      mode: s?.mode === 'sequential' ? 'sequential' : 'random', checks,
      completedAt: trim(s?.completedAt) || null,
    }
  }).filter((s) => s.date && s.words.length)
  const attempts = (Array.isArray(raw.attempts) ? raw.attempts : []).map((a) => ({
    id: trim(a?.id) || randomUUID(), at: trim(a?.at), docId: trim(a?.docId), docTitle: trim(a?.docTitle),
    questionId: trim(a?.questionId), section: trim(a?.section), questionType: trim(a?.questionType),
    correct: !!a?.correct, response: text(a?.response).slice(0, 2000),
  })).filter((a) => a.docId && a.questionId).slice(-5000)
  return {
    version: ENGLISH_VERSION,
    prefs: {
      wordLayout: prefs.wordLayout === 'random' ? 'random' : 'az',
      shuffleSeed: Number.isFinite(Number(prefs.shuffleSeed)) ? Math.trunc(Number(prefs.shuffleSeed)) : 20261222,
    },
    recitation: {
      seenKeys: stringList(rec.seenKeys).slice(-20000),
      reviewKeys: stringList(rec.reviewKeys).slice(-5000),
      cursor: asCount(rec.cursor),
    },
    sessions: sessions.slice(0, 60),
    attempts,
  }
}

export function setEnglishPreferences(english, patch = {}) {
  const next = normalizeEnglish(english)
  if (patch.wordLayout === 'az' || patch.wordLayout === 'random') {
    next.prefs.wordLayout = patch.wordLayout
    if (patch.wordLayout === 'random' && !Number.isFinite(Number(patch.shuffleSeed))) {
      next.prefs.shuffleSeed = Math.floor(Math.random() * 0x7fffffff)
    }
  }
  if (Number.isFinite(Number(patch.shuffleSeed))) next.prefs.shuffleSeed = Math.trunc(Number(patch.shuffleSeed))
  return next
}

function splitDelimited(line, delim) {
  const cells = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cur += '"'; i += 1 }
      else quoted = !quoted
    } else if (ch === delim && !quoted) { cells.push(cur.trim()); cur = '' }
    else cur += ch
  }
  cells.push(cur.trim())
  return cells
}
function splitPipe(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((x) => x.trim().replace(/\*\*/g, ''))
}
function tableCandidates(content) {
  const lines = text(content).replace(/\r\n?/g, '\n').split('\n')
  const out = []
  for (let i = 0; i < lines.length - 2; i += 1) {
    if (!lines[i].includes('|') || !/^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) continue
    const headers = splitPipe(lines[i])
    const rows = []
    let j = i + 2
    while (j < lines.length && lines[j].includes('|') && lines[j].trim()) { rows.push(splitPipe(lines[j])); j += 1 }
    if (rows.length) out.push({ headers, rows })
  }
  const first = lines.findIndex((l) => l.trim())
  if (first >= 0) {
    const headerLine = lines[first]
    const delim = headerLine.includes('\t') ? '\t' : (headerLine.split(',').length >= 2 ? ',' : '')
    if (delim) {
      const headers = splitDelimited(headerLine, delim)
      const rows = []
      for (let j = first + 1; j < lines.length; j += 1) {
        if (!lines[j].trim()) continue
        if (!lines[j].includes(delim)) continue
        const cells = splitDelimited(lines[j], delim)
        if (cells.length >= 2) rows.push(cells)
      }
      if (rows.length) out.push({ headers, rows })
    }
  }
  return out
}
function columnIndex(headers, aliases) {
  const wanted = aliases.map(normKey)
  for (let i = 0; i < headers.length; i += 1) if (wanted.includes(normKey(headers[i]).replace(/\*\*/g, ''))) return i
  for (let i = 0; i < headers.length; i += 1) {
    const n = normKey(headers[i]).replace(/\*\*/g, '')
    if (wanted.some((w) => w.length >= 2 && n.includes(w))) return i
  }
  return -1
}

const WORD_HEADERS = ['word', 'words', '单词', '词汇', '英文', '英语单词', 'term', 'vocabulary', 'expression']
const MEANING_HEADERS = ['meaning', '释义', '中文释义', '词义', '中文', '翻译', 'translation', 'definition', '解释', '含义']
const PHONETIC_HEADERS = ['phonetic', '音标', 'ipa', 'pronunciation', '发音']
const POS_HEADERS = ['pos', 'partofspeech', 'part of speech', '词性', '词类']
const EXAMPLE_HEADERS = ['example', '例句', 'sentence', '示例', '例句/搭配']
const WORD_LINE_RE = /^([A-Za-z][A-Za-z'’\-]*(?:\s+[A-Za-z][A-Za-z'’\-]*){0,3})\s*(?:\/([^/\n]{1,80})\/|\[([^\]\n]{1,80})\]|（([^）\n]{1,80})）)?\s*(.+)$/
const POS_PREFIX_RE = /^((?:adj|adv|abbr|aux|interj|prep|pron|conj|num|art|int|pl|phr|vt|vi|n|v|a|ad)\.(?:\s*[&/,]\s*[a-z]+\.)*)\s*/i
const HEADING_RE = /^(?:#{1,6}\s+|第\s*[一二三四五六七八九十百\d]+\s*(?:部分|章|节|单元)|[一二三四五六七八九十]+\s*[、.．]|(?:Part|Section|Chapter|Unit|Lesson)\b|专项(?:练习)?\s*[一二三四五六七八九十\d]*[：:、.．\s])/i
// 扫描词典的正文每行通常以「词头 + 可选词频 + [音标] + 释义」开头。
// 这些原书还带有熟词僻义、中学词汇和索引；它们没有同行音标，不能交给通用
// 行解析器（回溯会把 lifetime 拆成 lifetim + e，索引会变成数千张错误卡片）。
const PHONETIC_START_RE = /^([A-Za-z][A-Za-z'’\-]*(?:\([A-Za-z'’\-]{1,12}\))?(?:\s+[A-Za-z][A-Za-z'’\-]*){0,3})\s*(\d{0,3})\s*[\[［](.*)$/
const DICTIONARY_APPENDIX_RE = /^(?:熟词僻义表|中学已学单词|索引|附录|附\s*录|Index|Appendices?)$/i
const DICTIONARY_SECTION_RE = /^(?:核心词汇(?:[·・].*)?|常考词汇|高频词汇|中频词汇|低频词汇|超纲词汇|大学英语.{0,12}词汇|List\s*\d+)$/i
const DICTIONARY_NOTE_RE = /^(?:[\[［【]{1,2}\s*(?:记|考|辨|析|例|派|同|反|参|用|搭|联)|(?:注意|参考|辨析|词义辨析|考点|常见搭配|典型例句|真题例句|例句)\s*[:：]?)/

function appendDefinition(left, right) {
  if (!left) return right
  if (!right) return left
  // 跨行、跨页的同一个中文词/短语直接拼回；英文续行之间保留一个空格。
  return /[A-Za-z0-9]$/.test(left) && /^[A-Za-z0-9(（]/.test(right) ? `${left} ${right}` : left + right
}

function parsePhoneticDictionary(content) {
  const lines = text(content).replace(/\r\n?/g, '\n').split('\n')
  const headers = []
  let mainEnd = lines.length
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i].trim()
    if (raw && headers.length && DICTIONARY_APPENDIX_RE.test(raw)) { mainEnd = i; break }
    const m = raw.match(PHONETIC_START_RE)
    if (!m) continue
    // catalog(ue) → catalog；完整拼写差异不影响背诵卡片显示。
    const word = m[1].replace(/\([A-Za-z'’\-]{1,12}\)/g, '').trim()
    if (!word || word.length > 44) continue
    let phonetic = ''
    let rest = m[3]
    let contentStart = i + 1
    let close = rest.search(/[\]］]/)
    if (close >= 0) {
      phonetic = rest.slice(0, close).trim()
      rest = rest.slice(close + 1).trim()
    } else {
      // OCR 有时把音标断成两行（或在同一行未闭合）；继续读到 ] 为止，
      // 否则下一个真正的词条会被误并入上一条的释义。
      phonetic = rest.trim()
      let k = i + 1
      let found = -1
      for (; k < lines.length && k < i + 6; k += 1) {
        const nextLine = lines[k].trim()
        const at = nextLine.search(/[\]］]/)
        if (at >= 0) {
          phonetic = appendDefinition(phonetic, nextLine.slice(0, at))
          rest = nextLine.slice(at + 1).trim()
          found = k
          break
        }
        phonetic = appendDefinition(phonetic, nextLine)
      }
      if (found < 0 || !phonetic) continue
      contentStart = found + 1
    }
    if (!phonetic) continue
    headers.push({ index: i, contentStart, word, phonetic: phonetic.trim(), rest: rest.trim() })
    // 多行音标已经检查过，不能又被当成新的词头。
    i = contentStart - 1
  }
  if (!headers.length) return []
  const entries = []
  for (let h = 0; h < headers.length; h += 1) {
    const head = headers[h]
    const limit = h + 1 < headers.length ? Math.min(headers[h + 1].index, mainEnd) : mainEnd
    let body = head.rest
    let notesStarted = false
    for (let j = head.contentStart; j < limit; j += 1) {
      let line = lines[j].trim()
      if (!line || /^\[第 \d+ 页\]$/.test(line)) continue
      if (DICTIONARY_SECTION_RE.test(line)) continue
      if (DICTIONARY_NOTE_RE.test(line)) { notesStarted = true; continue }
      if (notesStarted) continue
      // 同一词条的第二种读音写在下一行：去掉音标但保留余下的词性和释义。
      // [pl.] 一类用法标签不是读音，不能剥掉。
      const bracket = line.match(/^[\[［]([^\]］]+)[\]］]\s*(.*)$/)
      if (bracket && !/[.。]/.test(bracket[1]) && bracket[2]) line = bracket[2].trim()
      if (!line) continue
      body = appendDefinition(body, line)
    }
    if (!body) continue
    let variant = ''
    const alternate = body.match(/^[（(]\s*[=＝]\s*[^）)]{1,60}[）)]\s*/)
    if (alternate) { variant = alternate[0].trim(); body = body.slice(alternate[0].length).trim() }
    let partOfSpeech = ''
    const pos = body.match(POS_PREFIX_RE)
    if (pos) { partOfSpeech = pos[1].trim(); body = body.slice(pos[0].length).trim() }
    if (!body) continue
    entries.push({
      word: head.word, phonetic: head.phonetic, partOfSpeech,
      meaning: variant ? `${variant} ${body}` : body, example: '',
    })
  }
  return entries
}

// Scanned vocabulary books are often OCR'd into a handful of very long lines,
// e.g. "act [ ækt] vi. 行动 active [ 'æktlv] a. 活跃的 ..." with no line
// breaks between entries. Anchor on a word immediately followed by [phonetic]
// and split at the next anchor. The old line-based parser cannot do this.
function parseOcrGlossary(content) {
  const raw = text(content).replace(/\r\n?/g, '\n')
  const anchor = /([A-Za-z][A-Za-z'’\-]{1,36})\s*(\d{0,3})\s*[\[［]/g
  const candidates = []
  let match
  while ((match = anchor.exec(raw))) {
    if (/[A-Za-z0-9]/.test(raw[match.index - 1] || '')) continue
    const innerStart = anchor.lastIndex
    const tail = raw.slice(innerStart, innerStart + 55)
    const close = tail.search(/[\]］]/)
    if (close < 1) continue
    const phonetic = tail.slice(0, close).trim()
    if (!phonetic || /[\[［\n]/.test(phonetic) || /[\u4e00-\u9fff]/.test(phonetic)) continue
    const latin = (phonetic.match(/[A-Za-zæɑɒɔəɜɪʊʌθðʃʒŋçɡɹɾɚɝː']/g) || []).length
    if (latin < 2 || /^[\d\s.,;:'’·-]+$/.test(phonetic)) continue
    candidates.push({ word: match[1].replace(/[’]/g, "'"), phonetic: phonetic.replace(/\s+/g, ' '), start: match.index, contentStart: innerStart + close + 1 })
    anchor.lastIndex = innerStart + close + 1
  }
  const clean = (value) => value
    .replace(/\[第\s*\d+\s*页\]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*([，。；：、）】])\s*/g, '$1')
    .replace(/([（【])\s+/g, '$1')
    .trim()
  const entries = []
  for (let index = 0; index < candidates.length; index += 1) {
    const item = candidates[index]
    const next = candidates[index + 1]
    let meaning = clean(raw.slice(item.contentStart, next ? next.start : Math.min(raw.length, item.contentStart + 520)))
    // Drop page furniture / the next section's instructions.
    meaning = meaning.replace(/^[\s:：,，.。;；\-–—·•]+/, '')
    if (!meaning) continue
    const stop = meaning.search(/[\[［【]\s*(?:例|记|考|辨|析|派|同|反|参|用|搭|联|真)\s*[\]］】]|(?:^|\s)(?:真题例句|典型例句|例句|助记|联想|词根记忆|词根|搭配|派生|辨析|考点)\s*[:：]/)
    if (stop > 0) meaning = meaning.slice(0, stop).trim()
    // Keep cards readable; very long OCR segments include example paragraphs.
    if (meaning.length > 320) {
      const cut = meaning.slice(0, 320)
      const last = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('；'), cut.lastIndexOf(' '))
      meaning = (last > 120 ? cut.slice(0, last) : cut).trim()
    }
    let partOfSpeech = ''
    const pos = meaning.match(POS_PREFIX_RE)
    if (pos) { partOfSpeech = pos[1].trim(); meaning = meaning.slice(pos[0].length).trim() }
    meaning = meaning.replace(/\s*[·•]\s*/g, '·').trim()
    if (!meaning || meaning.length < 2) continue
    entries.push({ word: item.word, phonetic: item.phonetic, partOfSpeech, meaning, example: '' })
  }
  return entries
}

function cleanWordLine(line) {
  let s = trim(line)
  s = s.replace(/^\s*(?:[-*•·●▪▫]|\d{1,4}\s*[.、．)])\s*/, '')
  s = s.replace(/^\*\*([^*]{1,60})\*\*\s*/, '$1 ')
  return s.trim()
}
function parseWordLine(line) {
  const raw = cleanWordLine(line)
  if (!raw || raw.startsWith('#') || raw.startsWith('|') || raw.startsWith('//')) return null
  // 只有英文单词、没有任何分隔符/音标/中文/词性，是标题或索引词而非词条。
  if (/^[A-Za-z][A-Za-z'’\-]*(?:\s+[A-Za-z][A-Za-z'’\-]*){0,3}$/.test(raw)) return null
  const hasLexicalMark = /[\/\[（]/.test(raw) || /[\u4e00-\u9fff]/.test(raw) || /\b(?:n|v|vt|vi|adj|adv|prep|pron|conj|num|art|aux|int|interj|abbr|pl|phr)\./i.test(raw)
  if (/^(chapter|unit|lesson|section|part|module|book|list|day|page)\b/i.test(raw) && !/[\u4e00-\u9fff]/.test(raw) && !hasLexicalMark) return null
  const tab = raw.includes('\t') ? raw.split('\t').map((x) => x.trim()).filter(Boolean) : null
  if (tab && tab.length >= 2) {
    const word = tab[0].replace(/^\d+[.、)]\s*/, '')
    if (!/^[A-Za-z][A-Za-z'’\-]*(?:\s+[A-Za-z'’\-]+){0,3}$/.test(word)) return null
    const phoneticCell = tab.slice(1).find((x) => /^\/[^/]+\/$|^\[[^\]]+\]$/.test(x))
    const rest = tab.slice(1).filter((x) => x !== phoneticCell)
    let pos = ''
    let meaning = ''
    for (const cell of rest) {
      const m = cell.match(POS_PREFIX_RE)
      if (!pos && m) { pos = m[1].trim(); if (cell.slice(m[0].length).trim()) meaning = cell.slice(m[0].length).trim() }
      else if (!meaning) meaning = cell
    }
    if (!meaning) return null
    return { word, phonetic: phoneticCell ? phoneticCell.replace(/^[\/\[]|[\/\]]$/g, '') : '', partOfSpeech: pos, meaning, example: rest.slice(2).join(' ') }
  }
  const m = raw.match(WORD_LINE_RE)
  if (!m) return null
  const word = m[1].trim()
  if (word.length > 44) return null
  let rest = m[5].trim().replace(/^[:：\-–—]\s*/, '')
  if (!rest) return null
  let partOfSpeech = ''
  const pm = rest.match(POS_PREFIX_RE)
  if (pm) { partOfSpeech = pm[1].trim(); rest = rest.slice(pm[0].length).trim() }
  if (!rest) return null
  // A bare English definition line is still valid, but headings/sentences without a translation are not useful as cards.
  if (!partOfSpeech && !/[\u4e00-\u9fff]/.test(rest) && rest.split(/\s+/).length > 18) return null
  const phonetic = m[2] || m[3] || m[4] || ''
  return { word, phonetic: phonetic.trim(), partOfSpeech, meaning: rest, example: '' }
}

export function parseWordbook({ name = '', content = '' } = {}) {
  const warnings = []
  const rawTitle = trim(name).replace(/\.[A-Za-z0-9]{1,6}$/, '')
  const title = rawTitle
    .split(/\s*[▪•]\s*/)[0]
    .replace(/\s*\((?:z-library|1lib|z-lib)[^)]*\)[\s\S]*$/i, '')
    .trim() || rawTitle || '英语单词书'
  const words = []
  const seen = new Map()
  const add = (item) => {
    const key = normWord(item.word)
    if (!key || !item.meaning) return false
    if (seen.has(key)) {
      const old = seen.get(key)
      if (!old.phonetic && item.phonetic) old.phonetic = item.phonetic
      if (!old.partOfSpeech && item.partOfSpeech) old.partOfSpeech = item.partOfSpeech
      if (!old.example && item.example) old.example = item.example
      if (item.meaning && !old.meaning.includes(item.meaning) && !item.meaning.includes(old.meaning)) {
        // 同一词条在不同词频表重出时，优先保留信息更完整的版本；
        // 真正的不同义项仍然合并。
        if (item.meaning.slice(0, 10) === old.meaning.slice(0, 10)) {
          if (item.meaning.length > old.meaning.length) old.meaning = item.meaning
        } else if (!old.meaning.includes(item.meaning.slice(0, 24))) old.meaning += `；${item.meaning}`
      }
      return false
    }
    const row = {
      id: `w${words.length + 1}`, word: item.word, phonetic: item.phonetic || '',
      partOfSpeech: item.partOfSpeech || '', meaning: item.meaning || '', example: item.example || '',
      order: words.length,
    }
    seen.set(key, row)
    words.push(row)
    return true
  }
  for (const table of tableCandidates(content)) {
    const wi = columnIndex(table.headers, WORD_HEADERS)
    const mi = columnIndex(table.headers, MEANING_HEADERS)
    if (wi < 0 || mi < 0) continue
    const pi = columnIndex(table.headers, PHONETIC_HEADERS)
    const posi = columnIndex(table.headers, POS_HEADERS)
    const ei = columnIndex(table.headers, EXAMPLE_HEADERS)
    for (const row of table.rows) {
      add({ word: trim(row[wi]), phonetic: pi >= 0 ? trim(row[pi]) : '', partOfSpeech: posi >= 0 ? trim(row[posi]) : '', meaning: trim(row[mi]), example: ei >= 0 ? trim(row[ei]) : '' })
    }
    if (words.length) break
  }
  if (!words.length) {
    const dictionaryEntries = parsePhoneticDictionary(content)
    const ocrEntries = parseOcrGlossary(content)
    // Scanned OCR can be misread as ONE huge dictionary entry by the line
    // parser. Prefer the anchor splitter whenever it recovers materially more
    // entries (normal text/CSV wordbooks still use the original parser).
    const useOcr = ocrEntries.length > dictionaryEntries.length && ocrEntries.length >= Math.max(8, Math.ceil(dictionaryEntries.length * 1.5))
    const chosen = useOcr ? ocrEntries : dictionaryEntries
    if (chosen.length) {
      for (const item of chosen) add(item)
      if (useOcr) warnings.push(`检测到扫描词书版式：已按音标锚点拆分为 ${words.length} 个独立词条；OCR 可能存在形近字，请以原书核对。`)
    }
  }
  if (!words.length) {
    for (const line of text(content).replace(/\r\n?/g, '\n').split('\n')) {
      const item = parseWordLine(line)
      if (item) add(item)
    }
  }
  if (!words.length) warnings.push('没有识别到「单词 + 音标/词性/中文释义」格式的词条。')
  if (words.length > 10000) warnings.push('词条超过 10000 条，已保留前 10000 条。')
  return { kind: 'wordbook', title, words: words.slice(0, 10000), warnings }
}

const QUESTION_HEADERS = ['question', 'questiontext', 'stem', '题目', '问题', '题干', '试题']
const ANSWER_HEADERS = ['answer', 'key', 'correct', '答案', '正确答案', '参考答案']
const EXPLANATION_HEADERS = ['explanation', 'analysis', '解析', '答案解析', '解答']
const SECTION_HEADERS = ['section', 'topic', 'chapter', 'type', '专项', '分类', '题型', '章节', '章节/题型']
const OPTION_RE = /^[（(]?\s*([A-Pa-pＡ-Ｐａ-ｐ])\s*[)）\]．.、:：]\s*(.+)$/
function normOptionKey(ch) {
  const c = ch.toUpperCase()
  if (LETTERS.includes(c)) return c
  const full = 'ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰ'
  const j = full.indexOf(c)
  return j >= 0 ? LETTERS[j] : c
}
function parseKeysFrom(raw) {
  const s = text(raw).trim()
  if (!s) return []
  const out = []
  // An answer is normally just a key or "A、C"; only inspect a short prefix when it continues with prose.
  const prefix = s.slice(0, 48).toUpperCase()
  const leading = prefix.match(/^\s*([A-P](?:[\s,，、/／&+]*[A-P])*)(?![A-Z])/)
  if (leading) {
    for (const ch of leading[1]) if (/[A-P]/.test(ch) && !out.includes(ch)) out.push(ch)
    if (out.length) return out
  }
  const re = /(?:^|[^A-Z])([A-P])(?=$|[^A-Z])/g
  let m
  while ((m = re.exec(prefix))) if (!out.includes(m[1])) out.push(m[1])
  return out
}
function normalizeQuestion(raw, index, fallbackSection = '') {
  let options = (Array.isArray(raw.options) ? raw.options : []).map((o) => ({
    key: normOptionKey(text(o?.key).slice(0, 1)), text: trim(o?.text),
  })).filter((o) => /^[A-P]$/.test(o.key) && o.text)
  // Some TSV cells carry "A. text"; drop an accidentally duplicated option prefix.
  options = options.map((o) => ({ key: o.key, text: o.text.replace(new RegExp(`^${o.key}\\s*[.、．)）：:]\\s*`, 'i'), '') })).filter((o) => o.text)
  options.sort((a, b) => a.key.localeCompare(b.key))
  const answerRaw = trim(raw.answer).replace(/^答案\s*[:：]\s*/, '')
  // Never mine multiple-choice letters out of an open-response model essay.
  let keys = options.length >= 2
    ? parseKeysFrom(answerRaw).filter((k) => options.some((o) => o.key === k))
    : []
  let type
  if (options.length >= 2) type = keys.length > 1 || /多选|多项选择|multiple/i.test(text(raw.type)) ? 'multiple' : 'single'
  else if (/^(对|错|正确|错误|true|false|√|×)$/i.test(answerRaw)) type = 'judge'
  else type = 'short'
  if (type === 'judge' && /^(对|正确|true|√)$/i.test(answerRaw)) keys = ['对']
  if (type === 'judge' && /^(错|错误|false|×)$/i.test(answerRaw)) keys = ['错']
  const resolved = keys.length && options.length
    ? keys.map((k) => { const o = options.find((x) => x.key === k); return o ? `${k}. ${o.text}` : k }).join('\n')
    : answerRaw
  return {
    id: `q${index + 1}`, type, question: trim(raw.question), options,
    answerKeys: keys, answer: resolved || answerRaw, answerRaw, explanation: trim(raw.explanation),
    section: trim(raw.section) || trim(fallbackSection) || '综合练习', sourceKind: 'imported-bank',
    ...(trim(raw.passage) ? { passage: trim(raw.passage), passageTitle: trim(raw.passageTitle), passageId: trim(raw.passageId) } : {}),
    ...(trim(raw.examKey) ? { examKey: trim(raw.examKey), examTitle: trim(raw.examTitle), examYear: Number(raw.examYear) || undefined, examMonth: Number(raw.examMonth) || undefined, examSet: Number(raw.examSet) || undefined, questionNo: Number(raw.questionNo) || undefined } : {}),
    ...(trim(raw.sectionCode) ? { sectionCode: trim(raw.sectionCode) } : {}),
    ...(trim(raw.renderMode) ? { renderMode: trim(raw.renderMode) } : {}),
  }
}
function parseQuestionLines(lines, section) {
  const questions = []
  let current = null
  let mode = ''
  let activeSection = section
  const push = () => { if (current && current.question) questions.push(current); current = null }
  const append = (field, line) => {
    if (!current) return
    if (field === 'option' && current.options.length) current.options[current.options.length - 1].text += ` ${line}`
    else if (field === 'explanation') current.explanation = `${current.explanation || ''}${current.explanation ? '\n' : ''}${line}`.trim()
    else if (field === 'answer') current.answer = `${current.answer || ''} ${line}`.trim()
    else current.question = `${current.question} ${line}`.trim()
  }
  for (const rawLine of lines) {
    const line = trim(rawLine)
    if (!line) continue
    const heading = line.match(/^#{1,6}\s+(.+)$/) || (!/^\d/.test(line) && HEADING_RE.test(line) && !OPTION_RE.test(line) ? [null, line.replace(/^#{1,6}\s+/, '')] : null)
    if (heading && !/^(?:答案|解析|answer|explanation)/i.test(heading[1])) { push(); activeSection = trim(heading[1]); mode = ''; continue }
    const start = line.match(/^(?:Q|Question)\s*(\d{1,4})\s*[.、:：)]?\s*(.+)$/i) || line.match(/^(\d{1,3})\s*[.、．)]\s*(.+)$/)
    if (start) {
      push(); current = { question: start[2].trim(), options: [], answer: '', explanation: '', section: activeSection }; mode = 'question'; continue
    }
    if (!current) { current = { question: line, options: [], answer: '', explanation: '', section: activeSection }; mode = 'question'; continue }
    const option = line.match(OPTION_RE)
    if (option && option[2].trim()) { current.options.push({ key: normOptionKey(option[1]), text: option[2].trim() }); mode = 'option'; continue }
    const answer = line.match(/^(?:答案|参考答案|正确答案|Answer|Ans)\s*[:：]?\s*(.*)$/i)
    if (answer) { current.answer = answer[1].trim(); mode = 'answer'; continue }
    const explanation = line.match(/^(?:解析|答案解析|分析|解释|Explanation)\s*[:：]?\s*(.*)$/i)
    if (explanation) { current.explanation = explanation[1].trim(); mode = 'explanation'; continue }
    const sec = line.match(/^(?:专项|分类|题型|章节|Section|Topic)\s*[:：]\s*(.+)$/i)
    if (sec) { current.section = sec[1].trim(); continue }
    append(mode === 'option' ? 'option' : mode === 'answer' && !current.answer ? 'answer' : mode === 'explanation' || current.answer ? 'explanation' : 'question', line)
  }
  push()
  return questions
}
export function parseQuestionBank({ name = '', content = '', title = '' } = {}) {
  const warnings = []
  title = trim(title) || trim(name).replace(/\.[A-Za-z0-9]{1,6}$/, '') || '英语题库'
  // Scanned CET past-paper booklets need structural parsing before the
  // generic numbered-question parser (which cannot know where a shared
  // reading passage or a model answer starts).
  const booklet = parseCetExamBank({ content, name, title })
  if (booklet && booklet.questions.length) {
    const seen = new Set()
    const questions = booklet.questions.map((q, i) => normalizeQuestion(q, i)).filter((q) => {
      if (!q.question || q.question.length <= 1 || seen.has(q.id)) return false
      seen.add(q.id)
      return true
    })
    return { kind: 'qbank', title: booklet.title, questions, warnings: booklet.warnings, examCount: booklet.examCount, booklet: true }
  }
  let rawQuestions = []
  for (const table of tableCandidates(content)) {
    const qi = columnIndex(table.headers, QUESTION_HEADERS)
    if (qi < 0) continue
    const ai = columnIndex(table.headers, ANSWER_HEADERS)
    const ei = columnIndex(table.headers, EXPLANATION_HEADERS)
    const si = columnIndex(table.headers, SECTION_HEADERS)
    const optionCols = []
    table.headers.forEach((h, i) => {
      const n = normKey(h).replace(/\*\*/g, '')
      const m = n.match(/^(?:option|opt|选项)?([a-p])(?:选项)?$/) || h.trim().match(/^([A-P])$/)
      if (m && !optionCols.some((x) => x.key === normOptionKey(m[1]))) optionCols.push({ key: normOptionKey(m[1]), i })
    })
    const rows = table.rows.map((row) => ({
      question: trim(row[qi]),
      options: optionCols.map(({ key, i }) => ({ key, text: trim(row[i]) })).filter((o) => o.text),
      answer: ai >= 0 ? trim(row[ai]) : '', explanation: ei >= 0 ? trim(row[ei]) : '', section: si >= 0 ? trim(row[si]) : '',
    })).filter((r) => r.question)
    if (rows.length) { rawQuestions = rows; break }
  }
  if (!rawQuestions.length) {
    const normalized = text(content).replace(/\r\n?/g, '\n')
    const lines = normalized.split('\n')
    const hasNumbered = lines.some((l) => /^(?:Q|Question)\s*\d+|^\d{1,3}\s*[.、．)]/.test(trim(l)))
    if (hasNumbered) rawQuestions = parseQuestionLines(lines, '')
    else {
      for (const paragraph of normalized.split(/\n\s*\n+/)) {
        const blockLines = paragraph.split('\n').map(trim).filter(Boolean)
        if (blockLines.length) rawQuestions.push(...parseQuestionLines(blockLines, ''))
      }
    }
  }
  const questions = rawQuestions.map((q, i) => normalizeQuestion(q, i)).filter((q) => q.question && q.question.length > 1)
  if (!questions.length) warnings.push('没有识别到题目。支持 CSV/TSV、Markdown 表格，或带 A–D 选项与答案的编号题。')
  return { kind: 'qbank', title, questions: questions.slice(0, 5000), warnings }
}

function splitWords(value) {
  return text(value).split(/[\s,，、;；/|]+/).map((x) => x.trim().toLowerCase()).filter((x) => x.length >= 2)
}
export function detectEnglishMaterial({ content = '' } = {}) {
  const body = text(content)
  const sample = body.slice(0, 80000)
  const scores = { wordbook: 0, qbank: 0 }
  const reasons = []
  const lines = sample.replace(/\r\n?/g, '\n').split('\n').map(trim).filter(Boolean)
  const first = lines.slice(0, 12)
  const firstJoined = first.join(' ').toLowerCase()
  if (/(question|题目|题干|问题).*(answer|答案|选项)|(?:option|选项).*[a-d]\b/.test(firstJoined)) { scores.qbank += 6; reasons.push('表头同时包含题目与答案/选项列') }
  if (/(word|单词|词汇|term).*(meaning|释义|中文|翻译|音标|phonetic|词性)/.test(firstJoined) || /(?:^|\|)(?:\s*)(word|单词|词汇)(?:\s*\|)/i.test(lines.slice(0, 20).join('\n'))) { scores.wordbook += 6; reasons.push('表头包含单词与释义列') }
  let optionLines = 0
  let numbered = 0
  let answerLines = 0
  for (const l of lines) {
    if (OPTION_RE.test(l)) optionLines += 1
    if (/^(?:Q|Question)\s*\d+|^\d{1,3}\s*[.、．)]/.test(l)) numbered += 1
    if (/^(?:答案|参考答案|正确答案|Answer|Ans)\s*[:：]/i.test(l)) answerLines += 1
  }
  if (optionLines >= 4 || (numbered >= 3 && optionLines >= 2)) { scores.qbank += 6; reasons.push('包含成组的选择题选项') }
  if (answerLines >= 1 && numbered >= 2) { scores.qbank += 4; reasons.push('包含题号与答案行') }
  let wordLike = 0
  for (const l of lines.slice(0, 800)) {
    const item = parseWordLine(l)
    // Plain English prose can accidentally look like "word: definition".
    // Count only explicit vocabulary-row evidence so a technical PDF or an
    // English article is never diverted into the wordbook workflow.
    if (item && (/[\u4e00-\u9fff]/.test(item.meaning) || item.partOfSpeech || item.phonetic)) wordLike += 1
  }
  const shortLexicon = lines.length <= 12 && wordLike >= 2 && wordLike / Math.max(1, lines.length) >= 0.5
  if (wordLike >= 4 || shortLexicon) { scores.wordbook += 5; reasons.push('存在多行「单词 + 释义」词条') }
  const kind = scores.wordbook >= scores.qbank ? 'wordbook' : 'qbank'
  const best = scores[kind]
  const other = scores[kind === 'wordbook' ? 'qbank' : 'wordbook']
  if (best < 4) return { kind: null, confidence: 0, reason: '未检测到单词书或题库的稳定结构' }
  // Multiple-choice structure alone is not an English-learning signal: an
  // English-written calculus quiz is still mathematics, and a Chinese physics
  // paper is still physics. Explicit dictionary rows (word + meaning/POS/phone
  // tic) are already unambiguous English vocabulary, even for a glossary of
  // mathematical terms.
  const domain = classifySubjectContent(sample)
  if (kind === 'qbank' && domain.confident && domain.subject !== 'english') {
    return { kind: null, confidence: 0, reason: `题目内容属于${domain.subject}，仅选项格式不足以归入英语题库` }
  }
  return {
    kind,
    confidence: Math.min(0.99, Math.max(0.55, best / Math.max(10, best + other))),
    reason: [...new Set(reasons)].join('；') || '根据内容结构识别',
  }
}

export function wordbookWords(documents, docId = 'all') {
  const books = (Array.isArray(documents) ? documents : []).filter((d) => d?.subject === 'english' && d?.materialType === 'wordbook')
  const chosen = docId && docId !== 'all' ? books.filter((d) => d.id === docId) : books
  const out = []
  for (const doc of chosen) for (const w of Array.isArray(doc.words) ? doc.words : []) {
    out.push({
      key: `${doc.id}::${w.id}`, docId: doc.id, docTitle: doc.title || doc.name || '英语单词书',
      word: trim(w.word), phonetic: trim(w.phonetic), partOfSpeech: trim(w.partOfSpeech),
      meaning: trim(w.meaning), example: trim(w.example),
    })
  }
  return out.filter((w) => w.word)
}
export function localDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
function shuffled(list, rng) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function createDailySession({ documents = [], english, docId = 'all', count = 10, mode = 'random', now = new Date(), rng = Math.random } = {}) {
  const next = normalizeEnglish(english)
  const pool = wordbookWords(documents, docId)
  if (!pool.length) throw new Error('请先导入英语单词书，再生成每日单词。')
  const wanted = Math.max(1, Math.min(MAX_DAILY_WORDS, Math.trunc(Number(count) || 10), pool.length))
  const useMode = mode === 'sequential' ? 'sequential' : 'random'
  const seen = new Set(next.recitation.seenKeys)
  const review = new Set(next.recitation.reviewKeys)
  let picked
  if (useMode === 'sequential') {
    const start = next.recitation.cursor % pool.length
    picked = Array.from({ length: wanted }, (_, i) => pool[(start + i) % pool.length])
    next.recitation.cursor = (start + wanted) % pool.length
  } else {
    const reviewPool = shuffled(pool.filter((w) => review.has(w.key)), rng)
    const unseenPool = shuffled(pool.filter((w) => !review.has(w.key) && !seen.has(w.key)), rng)
    const restPool = shuffled(pool.filter((w) => !review.has(w.key) && seen.has(w.key)), rng)
    picked = [...reviewPool, ...unseenPool, ...restPool].slice(0, wanted)
  }
  for (const w of picked) seen.add(w.key)
  next.recitation.seenKeys = [...seen].slice(-20000)
  const date = localDateKey(now)
  const session = {
    id: randomUUID(), date, createdAt: (now instanceof Date ? now : new Date(now)).toISOString(),
    docIds: [...new Set(picked.map((w) => w.docId))], words: picked, count: picked.length, mode: useMode, checks: {}, completedAt: null,
  }
  next.sessions = [session, ...next.sessions.filter((s) => s.date !== date)].slice(0, 60)
  return { session, english: next }
}
export function checkDailyWord(english, { sessionId, key, known, now = new Date() } = {}) {
  const next = normalizeEnglish(english)
  const session = next.sessions.find((s) => s.id === sessionId)
  if (!session) throw new Error('没有找到这次每日检测，请重新生成。')
  if (!session.words.some((w) => w.key === key)) throw new Error('这个单词不在本次检测中。')
  const at = (now instanceof Date ? now : new Date(now)).toISOString()
  session.checks[key] = { known: !!known, at }
  const review = new Set(next.recitation.reviewKeys)
  if (known) review.delete(key); else review.add(key)
  next.recitation.reviewKeys = [...review].slice(-5000)
  if (session.words.every((w) => session.checks[w.key])) session.completedAt = at
  else session.completedAt = null
  return { session, english: next }
}
export function recordEnglishAttempt(english, { docId, questionId, correct, response = '', docTitle = '', section = '', questionType = '' } = {}) {
  const next = normalizeEnglish(english)
  const attempt = {
    id: randomUUID(), at: new Date().toISOString(), docId: trim(docId), docTitle: trim(docTitle),
    questionId: trim(questionId), section: trim(section), questionType: trim(questionType),
    correct: !!correct, response: text(response).slice(0, 2000),
  }
  if (!attempt.docId || !attempt.questionId) throw new Error('缺少题库或题目。')
  next.attempts = [...next.attempts, attempt].slice(-5000)
  return { attempt, english: next }
}
