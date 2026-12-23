/*
 * Parser for scanned CET-4 past-paper booklets ("历年真题及详解").
 *
 * These files have a very different layout from a plain numbered question
 * bank: each paper contains Writing, Listening and Reading, with answers and
 * translations immediately after each section.  Treating every numbered line
 * as a standalone question leaks answer explanations into stems and produces
 * hundreds of unusable entries.  This parser keeps whole reading passages,
 * separates answer keys/explanations until reveal time, and deliberately
 * ignores the Listening part (a PDF alone cannot supply its audio).
 */

const OPTION_KEYS = 'ABCDEFGHIJKLMNO'
const PART_RE = /^Part\s+(I|II|III|IV)\b[^\n]*$/i
const TITLE_RE = /^(20\d{2})年\s*(\d{1,2})月\s*大学英语四级考试真题及详解\s*[（(]\s*第\s*([一二三四五六七八九十\d]+)\s*套\s*[）)]/
const ANSWER_MARK_RE = /\n?【\s*答案(?:与|及)?解析\s*】\n?/
const SECTION_NAMES = { A: '选词填空', B: '长篇阅读', C: '仔细阅读' }

// OCR at the normal page scale drops the compact two-column word bank on
// three pages of this scanned edition.  The banks below were verified against
// the rendered original pages (pp. 87, 101 and 110) and are only used when
// the parser is looking at the matching paper, after the rest of that paper
// has already matched the booklet structure.
const OCR_RECOVERED_BANKS = {
  '2018.06-1': ['alternative', 'approach', 'cast', 'challenging', 'decorative', 'efficient', 'electrified', 'identify', 'photographed', 'professionals', 'quality', 'replaced', 'stimulate', 'symbolizes', 'volunteers'],
  '2018.06-2': ['assisted', 'collaborating', 'consequence', 'consumers', 'creating', 'detail', 'domestic', 'frequently', 'inhabitants', 'innovation', 'intended', 'outdoor', 'pollutants', 'restricted', 'sum'],
  '2018.06-3': ['cheaper', 'cleaner', 'collection', 'competed', 'constructed', 'consulted', 'dimension', 'discovered', 'eventually', 'height', 'necessarily', 'production', 'range', 'scale', 'undertaken'],
}

function str(value) { return typeof value === 'string' ? value : value == null ? '' : String(value) }
function clean(value) {
  return str(value)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    // OCR sometimes leaves the page footer in the middle of a question line.
    .replace(/\[第\s*\d+\s*页\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
function collapse(value) { return clean(value).replace(/\s+([,.;:!?])/g, '$1') }

function normalisedLines(content) {
  return str(content)
    .replace(/\r\n?/g, '\n')
    .normalize('NFKC')
    .replace(/\u00A0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[ \t]+/g, ' ').trim())
}

function setNumber(label) {
  const numeric = Number(label)
  if (Number.isFinite(numeric) && numeric > 0) return numeric
  const digits = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 }
  return digits[label] || 1
}

function isNoise(line) {
  return !line || /^\[第\s*\d+\s*页\]$/.test(line)
}

function findParts(lines) {
  const found = {}
  lines.forEach((line, i) => {
    const m = line.match(PART_RE)
    if (m && found[m[1].toUpperCase()] == null) found[m[1].toUpperCase()] = i
  })
  return found
}

function cutAtFooter(lines) {
  const at = lines.findIndex((line) => /z[- ]?library|1lib|z-lib|your gateway to knowledge|official telegram channel/i.test(line))
  return at >= 0 ? lines.slice(0, at) : lines
}

function extractWriting(lines) {
  const raw = lines.filter((line) => !isNoise(line)).join('\n')
  const firstMarker = raw.search(/【\s*(?:审题构思|参考范文)\s*】/)
  const question = collapse(firstMarker >= 0 ? raw.slice(0, firstMarker) : raw)
  const reference = raw.match(/【\s*参考范文\s*】([\s\S]*?)(?=\n?【\s*(?:行文点评|参考范文|审题构思)\s*】|$)/)
  const outline = raw.match(/【\s*审题构思\s*】([\s\S]*?)(?=\n?【\s*(?:参考范文|行文点评)\s*】|$)/)
  const comments = raw.match(/【\s*行文点评\s*】([\s\S]*?)(?=\n?【\s*(?:参考范文|审题构思)\s*】|$)/)
  return {
    question,
    answer: reference ? clean(reference[1]) : '',
    explanation: [outline && clean(outline[1]), comments && clean(comments[1])].filter(Boolean).join('\n\n'),
  }
}

function extractTranslation(lines) {
  const raw = cutAtFooter(lines).filter((line) => !isNoise(line)).join('\n')
  const at = raw.search(/【\s*参考译文\s*】/)
  const question = collapse(at >= 0 ? raw.slice(0, at) : raw)
  const reference = raw.match(/【\s*参考译文\s*】([\s\S]*?)(?=\n?【\s*译文注释\s*】|$)/)
  const notes = raw.match(/【\s*译文注释\s*】([\s\S]*?)$/)
  return { question, answer: reference ? clean(reference[1]) : '', explanation: notes ? clean(notes[1]) : '' }
}

function parseAnswers(text, numbers) {
  const wanted = new Set(numbers)
  const entries = new Map()
  let current = null
  for (const line of text.split('\n').map(clean).filter(Boolean)) {
    if (/^【\s*(?:全文翻译|参考译文|译文注释|答案)/.test(line)) { current = null; continue }
    const start = line.match(/^(\d{1,3})\s*[.．、,，]\s*([A-Za-z])(?=\s|[^A-Za-z]|$)\s*(.*)$/)
    if (start) {
      const number = Number(start[1])
      if (wanted.has(number)) {
        current = { number, key: start[2].toUpperCase(), explanation: clean(start[3]) }
        entries.set(number, current)
        continue
      }
      current = null
      continue
    }
    if (current) current.explanation = `${current.explanation} ${line}`.trim()
  }
  return entries
}

function answerParts(beforeAnswer) {
  const lines = beforeAnswer.split('\n')
  const directions = lines.findIndex((line) => /^Directions\s*:/i.test(line))
  if (directions < 0) return { given: false, lines }
  // All three Reading directions end by telling the candidate to mark
  // Answer Sheet 2; that final sentence may wrap over three OCR lines.
  let end = lines.findIndex((line, i) => i >= directions && /Answer\s*Sheet\s*2/i.test(line))
  if (end < 0) end = lines.findIndex((line, i) => i >= directions && /more than once\.[^\n]*$/i.test(line))
  if (end < 0) {
    while (end + 1 < lines.length && /^(?:Directions|Read|Carefully|Each|You|Please|through|with|corresponding|questions|passage|there|following|marked|Choose|identify|choose)/i.test(lines[end + 1])) end += 1
  }
  return { given: true, lines: lines.slice(end + 1) }
}

function optionLine(line) {
  return /^([A-O])\s*[)）]\s*(.+)$/.test(line)
}

function bankOptions(lines) {
  const found = new Map()
  for (const line of lines) {
    const re = /(?:^|\s)([A-O])\)\s*([A-Za-z][A-Za-z'’\-]*)(?=\s|$)/g
    let m
    while ((m = re.exec(line))) if (!found.has(m[1])) found.set(m[1], clean(m[2]))
  }
  return [...found.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, text]) => ({ key, text }))
}

function blankMarkers(passage) {
  const found = new Set()
  // formatClozePassage emits full-width （26）________ markers.  Accept ASCII
  // brackets too so both original and normalised text stay parseable.
  for (const m of passage.matchAll(/[（(]\s*(\d{2})\s*[）)]\s*_{2,}/g)) found.add(Number(m[1]))
  return found
}

function proseParagraphs(lines) {
  const blocks = []
  let current = []
  const flush = () => {
    if (!current.length) return
    blocks.push(collapse(current.join(' ')))
    current = []
  }
  for (const line of lines) {
    if (isNoise(line)) { flush(); continue }
    current.push(line)
  }
  flush()
  return blocks.join('\n\n')
}

function formatClozePassage(lines) {
  let passage = proseParagraphs(lines)
  // The Directions of this exam often share a paragraph with the article in
  // OCR. Strip only the instruction prefix and keep the article that follows.
  const openings = [/more than once\./ig, /single line through the (?:centre|center)\./ig, /corresponding letter on answer sheet 2\.?/ig]
  let cut = 0
  for (const re of openings) {
    re.lastIndex = 0
    for (const match of passage.matchAll(re)) {
      if (match.index < 2500) cut = Math.max(cut, match.index + match[0].length)
      break
    }
  }
  if (cut > 0) passage = passage.slice(cut).replace(/^\s+/, '')
  passage = passage.replace(/\(\s*(\d{2})\s*\)\s*_{2,}/g, '（$1）________')
  passage = passage.replace(/(?<![\d])(\d{2})\s*_{2,}/g, '（$1）________')
  return passage
}

function sectionA(rawLines, examKey, questions, warnings) {
  const full = rawLines.join('\n')
  const split = full.split(ANSWER_MARK_RE)
  // Keep explanations in the answer block only. They must never become part
  // of the cloze article shown before the learner has answered.
  const { lines } = answerParts(split[0] || '')
  let bankAt = lines.findIndex(optionLine)
  if (bankAt < 0) bankAt = lines.length
  const givenOptions = bankOptions(lines.slice(bankAt))
  let passage
  let options = givenOptions
  if (givenOptions.length < 15 && OCR_RECOVERED_BANKS[examKey]) {
    options = OCR_RECOVERED_BANKS[examKey].map((text, i) => ({ key: OPTION_KEYS[i], text }))
    warnings.push(`${examKey} 选词填空词库由原书页面核对补全（OCR 漏识双栏词库）`)
  }
  passage = formatClozePassage(lines.slice(0, bankAt))
  const answers = parseAnswers(split[1] || '', Array.from({ length: 10 }, (_, i) => 26 + i))
  const blanks = blankMarkers(passage)
  // Repair the single shared passage BEFORE attaching it to any question.
  // Mutating it after earlier questions were pushed left 26–32 showing the
  // uncorrected OCR gap even though later questions looked right.
  for (let number = 26; number <= 35; number += 1) {
    if (blanks.has(number)) continue
    // A few OCR pages drop only the underscore rule of a blank while keeping
    // its printed number ("10 different 33 in the U.S."). Restore that marker
    // only when the number is a standalone token in this cloze passage.
    const missingRule = new RegExp(`(^|\\s)${number}(?=\\s)`)
    if (!missingRule.test(passage)) continue
    passage = passage.replace(missingRule, `$1（${number}）________`)
    blanks.add(number)
    warnings.push(`${examKey} 选词填空第 ${number} 空缺少下划线，已按题号补回`)
  }
  for (let number = 26; number <= 35; number += 1) {
    const given = answers.get(number)
    if (!blanks.has(number)) warnings.push(`${examKey} 选词填空未找到第 ${number} 空标记`)
    if (!given) warnings.push(`${examKey} 选词填空缺少第 ${number} 题答案`)
    questions.push({
      examKey, examTitle: examKey, questionNo: number, section: '选词填空', sectionCode: 'reading-a',
      type: options.length ? 'single' : 'short', renderMode: 'dropdown',
      question: options.length ? `请为原文中的第（${number}）空选择最恰当的单词。` : `请为原文中的第（${number}）空填入合适的单词，并对照原书答案。`,
      options, answer: given ? given.key + (options.some((o) => o.key === given.key) ? '' : ` ${given.key}`) : '',
      answerRaw: given ? given.key : '', explanation: given ? given.explanation : '',
      passage, passageTitle: '选词填空 · 原文与词库', passageId: `${examKey}-cloze`,
    })
  }
}

function readStatements(lines, first, last) {
  const wanted = []
  for (let n = first; n <= last; n += 1) wanted.push(n)
  const entries = new Map()
  let current = null
  for (const line of lines.map(clean).filter(Boolean)) {
    const start = line.match(/^(\d{2})\s*[.．、]\s*(.*)$/)
    const number = start ? Number(start[1]) : -1
    if (wanted.includes(number)) {
      current = { number, text: start[2] }
      entries.set(number, current)
    } else if (current && !/^【/.test(line)) current.text = `${current.text} ${line}`.trim()
  }
  return entries
}

function sectionB(rawLines, examKey, questions, warnings) {
  const full = rawLines.join('\n')
  const split = full.split(ANSWER_MARK_RE)
  const { lines } = answerParts(split[0] || '')
  let firstParagraph = lines.findIndex((line) => /^(?:\[?[A-P]\]|[A-P]\))\s*/.test(line))
  if (firstParagraph < 0) { warnings.push(`${examKey} 长篇阅读未识别到段落，已跳过`); return }
  const firstQuestion = lines.findIndex((line, i) => i > firstParagraph && /^(36)\s*[.．、]/.test(line))
  if (firstQuestion < 0) { warnings.push(`${examKey} 长篇阅读未识别到 36–45 题，已跳过`); return }
  const title = collapse(lines.slice(0, firstParagraph).join(' '))
  const paragraphs = []
  for (const line of lines.slice(firstParagraph, firstQuestion)) {
    if (isNoise(line)) {
      if (paragraphs.length && (line === '' || /^\[第\s*\d+\s*页\]$/.test(line))) paragraphs[paragraphs.length - 1].text += '\n'
      continue
    }
    const start = line.match(/^(?:\[?([A-P])\]|([A-P])\))\s*(.*)$/)
    if (start) paragraphs.push({ letter: start[1] || start[2], text: start[3] })
    else if (paragraphs.length) paragraphs[paragraphs.length - 1].text = `${paragraphs[paragraphs.length - 1].text} ${line}`.trim()
  }
  const statements = readStatements(lines.slice(firstQuestion), 36, 45)
  const answers = parseAnswers(split[1] || '', Array.from({ length: 10 }, (_, i) => 36 + i))
  const passage = `${title ? `${title}\n\n` : ''}${paragraphs.map((p) => `${p.letter}) ${collapse(p.text)}`).join('\n\n')}`
  const letters = paragraphs.map((p) => p.letter)
  const options = letters.map((letter) => ({ key: letter, text: `段落 ${letter}` }))
  for (let number = 36; number <= 45; number += 1) {
    const statement = statements.get(number)
    const given = answers.get(number)
    if (!statement) warnings.push(`${examKey} 长篇阅读缺少第 ${number} 题`)
    if (!given) warnings.push(`${examKey} 长篇阅读缺少第 ${number} 题答案`)
    if (!statement) continue
    questions.push({
      examKey, examTitle: examKey, questionNo: number, section: '长篇阅读', sectionCode: 'reading-b', type: 'single', renderMode: 'dropdown',
      question: collapse(statement.text), options, answer: given ? given.key : '', answerRaw: given ? given.key : '',
      explanation: given ? given.explanation : '', passage, passageTitle: '长篇阅读 · 段落匹配', passageId: `${examKey}-matching`,
    })
  }
}

function parseCarefulQuestions(lines, first, last, examKey, warnings) {
  const entries = new Map()
  let current = null
  let mode = ''
  const wanted = []
  for (let n = first; n <= last; n += 1) wanted.push(n)
  const push = () => { if (current && current.question) entries.set(current.number, current); current = null; mode = '' }
  for (const line of lines.map(clean).filter(Boolean)) {
    const start = line.match(/^(\d{2})\s*[.．、]\s*(.*)$/)
    const number = start ? Number(start[1]) : -1
    if (wanted.includes(number)) {
      push()
      current = { number, question: start[2], options: [] }
      mode = 'question'
      continue
    }
    if (!current) continue
    const optionMatches = [...line.matchAll(/(?:^|\s)([A-D])\)\s*(.*?)(?=\s+[A-D]\)\s|$)/g)]
    if (/^[A-D]\)\s*/.test(line) && optionMatches.length) {
      for (const m of optionMatches) current.options.push({ key: m[1], text: clean(m[2]) })
      mode = 'option'
      continue
    }
    const nextQuestion = line.match(/^(\d{2})\s*[.．、]/)
    if (nextQuestion) { push(); continue }
    if (mode === 'option' && current.options.length) current.options[current.options.length - 1].text = `${current.options[current.options.length - 1].text} ${line}`.trim()
    else if (mode === 'question') current.question = `${current.question} ${line}`.trim()
  }
  push()
  return entries
}

function sectionC(rawLines, examKey, questions, warnings) {
  const lines = rawLines
  const headers = []
  lines.forEach((line, i) => {
    const m = line.match(/^Passage\s+(One|Two|1|2)\s*$/i)
    if (m) headers.push({ index: i, label: /two|2/i.test(m[1]) ? 'Passage Two' : 'Passage One' })
  })
  if (!headers.length) { warnings.push(`${examKey} 仔细阅读未识别到 Passage One/Two，已跳过`); return }
  headers.slice(0, 2).forEach((header, hi) => {
    const first = hi === 0 ? 46 : 51
    const last = hi === 0 ? 50 : 55
    const end = headers[hi + 1]?.index ?? lines.length
    const whole = lines.slice(header.index + 1, end)
    // This booklet prints 【答案与解析】 after EACH careful-reading passage,
    // not once after both. Splitting the whole Section C at the first marker
    // silently dropped Passage Two (and its 51–55 questions).
    const marker = whole.findIndex((line) => /^【\s*答案(?:与|及)?解析\s*】$/.test(line))
    const own = marker >= 0 ? whole.slice(0, marker) : whole
    const answerLines = marker >= 0 ? whole.slice(marker + 1).filter((line) => !/^【\s*(?:全文翻译|参考译文|译文注释)/.test(line)) : []
    const answers = parseAnswers(answerLines.join('\n'), Array.from({ length: last - first + 1 }, (_, i) => first + i))
    const qAt = own.findIndex((line) => {
      const m = line.match(/^(\d{2})\s*[.．、]/)
      return m && Number(m[1]) === first
    })
    if (qAt < 0) { warnings.push(`${examKey} 仔细阅读 ${header.label} 未找到第 ${first} 题`); return }
    const passage = proseParagraphs(own.slice(0, qAt).filter((line) => !/^Questions?\s+\d+\s+to\s+\d+/i.test(line)))
    const entries = parseCarefulQuestions(own.slice(qAt), first, last, examKey, warnings)
    for (let number = first; number <= last; number += 1) {
      const entry = entries.get(number)
      const given = answers.get(number)
      if (!entry) warnings.push(`${examKey} 仔细阅读缺少第 ${number} 题`)
      if (!given) warnings.push(`${examKey} 仔细阅读缺少第 ${number} 题答案`)
      if (!entry) continue
      questions.push({
        examKey, examTitle: examKey, questionNo: number, section: '仔细阅读', sectionCode: 'reading-c', type: 'single',
        question: collapse(entry.question), options: entry.options, answer: given ? given.key : '', answerRaw: given ? given.key : '',
        explanation: given ? given.explanation : '', passage, passageTitle: `仔细阅读 · ${header.label}`, passageId: `${examKey}-${hi === 0 ? 'c1' : 'c2'}`,
      })
    }
  })
}

function examMeta(title) {
  const m = title.match(TITLE_RE)
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  const set = setNumber(m[3])
  return {
    year, month, set,
    key: `${year}.${String(month).padStart(2, '0')}-${set}`,
    title: `${year}年${month}月大学英语四级考试真题 · 第${['', '一', '二', '三', '四', '五'][set] || set}套`,
  }
}

function sliceSections(lines, start, end) {
  const found = []
  for (let i = start; i < end; i += 1) {
    const m = lines[i].match(/^Section\s+([ABC])\b/)
    if (m) found.push({ key: m[1], index: i })
  }
  return found.map((item, i) => ({ ...item, lines: lines.slice(item.index + 1, found[i + 1]?.index ?? end) }))
}

function buildExam(lines, meta, warnings) {
  const out = []
  const parts = findParts(lines)
  if (parts.III != null && parts.IV != null) {
    const reading = lines.slice(parts.III + 1, parts.IV)
    const sections = sliceSections(reading, 0, reading.length)
    for (const sec of sections) {
      if (sec.key === 'A') sectionA(sec.lines, meta.key, out, warnings)
      if (sec.key === 'B') sectionB(sec.lines, meta.key, out, warnings)
      if (sec.key === 'C') sectionC(sec.lines, meta.key, out, warnings)
    }
  } else warnings.push(`${meta.key} 未找到完整的 Part III Reading，阅读题未解析`)

  const writingEnd = parts.II ?? parts.III
  if (parts.I != null && writingEnd != null) {
    const w = extractWriting(lines.slice(parts.I + 1, writingEnd))
    if (w.question) out.unshift({
      examKey: meta.key, examTitle: meta.title, questionNo: 1, section: '写作', sectionCode: 'writing', type: 'short',
      question: w.question, options: [], answer: w.answer || '请对照课堂写作标准自评。', answerRaw: w.answer, explanation: w.explanation,
    })
    else warnings.push(`${meta.key} 写作题面为空`)
  } else warnings.push(`${meta.key} 未找到 Part I Writing`)

  if (parts.IV != null) {
    const t = extractTranslation(lines.slice(parts.IV + 1))
    if (t.question) out.push({
      examKey: meta.key, examTitle: meta.title, questionNo: 1, section: '翻译', sectionCode: 'translation', type: 'short',
      question: t.question, options: [], answer: t.answer || '请对照参考译文自评。', answerRaw: t.answer, explanation: t.explanation,
    })
    else warnings.push(`${meta.key} 翻译题面为空`)
  } else warnings.push(`${meta.key} 未找到 Part IV Translation`)
  for (const q of out) {
    q.examTitle = meta.title
    q.examYear = meta.year
    q.examMonth = meta.month
    q.examSet = meta.set
  }
  return out
}

export function isCetExamBooklet(content, name = '') {
  const lines = normalisedLines(content)
  const hits = []
  for (let i = 0; i < lines.length; i += 1) {
    const meta = examMeta(lines[i])
    if (!meta) continue
    let j = i + 1
    while (j < lines.length && !lines[j]) j += 1
    if (/^Part\s+I\b.*Writing/i.test(lines[j] || '')) hits.push(meta.key)
  }
  return hits.length >= 2 || (hits.length === 1 && /真题|历年|四级|cet\s*4/i.test(`${name} ${lines.slice(0, 22).join(' ')}`))
}

export function parseCetExamBank({ content = '', name = '', title = '' } = {}) {
  const lines = normalisedLines(content)
  // Keep physical line boundaries for directions/options, but remember title rows.
  const starts = []
  for (let i = 0; i < lines.length; i += 1) {
    const meta = examMeta(lines[i])
    if (!meta) continue
    let j = i + 1
    while (j < lines.length && !lines[j]) j += 1
    if (/^Part\s+I\b.*Writing/i.test(lines[j] || '')) starts.push({ index: i, meta })
  }
  if (!starts.length) return null
  const questions = []
  const warnings = []
  for (let i = 0; i < starts.length; i += 1) {
    const start = starts[i]
    const next = starts[i + 1]?.index ?? lines.length
    const examLines = lines.slice(start.index + 1, next)
    const built = buildExam(examLines, start.meta, warnings)
    const expected = ['写作', '选词填空', '长篇阅读', '仔细阅读', '翻译']
    for (const section of expected) {
      if (!built.some((q) => q.section === section)) warnings.push(`${start.meta.key} 缺少${section}题`)
    }
    questions.push(...built)
  }
  const baseTitle = clean(title || name).replace(/\.[A-Za-z0-9]{1,6}$/, '') || '大学英语四级历年真题'
  // A short stable title avoids repeating source-site noise in every card.
  // Derive the range from the parsed papers instead of hard-coding one booklet.
  const rangeOf = (meta) => `${meta.year}.${meta.month}`
  const first = starts[0].meta
  const last = starts[starts.length - 1].meta
  const range = rangeOf(first) === rangeOf(last) ? rangeOf(first) : `${rangeOf(first)}–${rangeOf(last)}`
  const cleanTitle = /历年真题/.test(baseTitle) ? `大学英语四级历年真题及详解（${range}）` : baseTitle
  return { kind: 'qbank', title: cleanTitle, questions, warnings, examCount: starts.length, booklet: true }
}

export { OPTION_KEYS as EXAM_OPTION_KEYS }
