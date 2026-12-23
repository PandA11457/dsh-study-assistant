import test from 'node:test'
import assert from 'node:assert/strict'
import { isCetExamBooklet, parseCetExamBank } from '../exam_bank.js'
import { parseQuestionBank } from '../english.js'

// A compact booklet that keeps every structural marker of the scanned CET-4
// source: section directions, cloze blanks/word bank, matching paragraphs,
// two careful-reading passages, and the answer key immediately after each part.
export function makeExam({ year = 2017, month = 6, set = '一', omitBank = false, dropBlank33 = false } = {}) {
  const lines = [
    `${year}年${month}月大学英语四级考试真题及详解（第${set}套）`,
    'Part I Writing (30 minutes)',
    'Directions: For this part, write a short notice about a campus activity.',
    '【参考范文】',
    'Welcome to the campus reading festival.',
    '【行文点评】',
    'The notice is clear and complete.',
    'Part II Listening Comprehension (25 minutes)',
    'LISTENING_SECRET_SHOULD_NOT_APPEAR',
    '1. A) listening choice',
    'Part III Reading Comprehension (40 minutes)',
    'Section A',
    'Directions: In this section, there is a passage with ten blanks. Read the passage carefully before making your choices. Each choice in the bank is identified by a letter. Please mark the corresponding letter for each item on Answer Sheet 2 with a single line through the centre. You may not use any of the words in the bank more than once.',
    Array.from({ length: 10 }, (_, i) => dropBlank33 && i === 7 ? 'Sentence 8 has a printed 33 without a rule.' : `Sentence ${i + 1} has a blank (${26 + i})________ in the article.`).join(' '),
  ]
  if (!omitBank) {
    lines.push('A) alpha B) bravo C) charlie D) delta E) echo F) foxtrot G) golf H) hotel')
    lines.push('I) india J) juliet K) kilo L) lima M) mike N) november O) oscar')
  }
  lines.push('【答案与解析】')
  for (let n = 26; n <= 35; n += 1) lines.push(`${n}. ${String.fromCharCode(65 + n - 26)} 解析${n}：这是只应在核对答案后出现的解释。`)
  lines.push('Section B')
  lines.push('Directions: Read the passage and mark the corresponding letter on Answer Sheet 2.')
  lines.push('How to Learn Deliberately')
  for (const letter of ['A', 'B', 'C', 'D']) lines.push(`${letter}) Paragraph ${letter} has its own evidence for deliberate learning.`)
  for (let n = 36; n <= 45; n += 1) lines.push(`${n}. Statement ${n} is supported by one paragraph.${n === 38 ? ' [第 16 页]' : ''}`)
  lines.push('【答案与解析】')
  for (let n = 36; n <= 45; n += 1) lines.push(`${n}. ${'ABCD'[(n - 36) % 4]} 解析${n}：匹配说明仅用于提交后呈现。`)
  lines.push('Section C')
  lines.push('Directions: Read each passage and choose the best answer for each question. Please mark the corresponding letter on Answer Sheet 2.', 'Passage One')
  lines.push('Passage one sentence explains deliberate practice.', '46. What is deliberate practice?', 'A) option alpha', 'B) option bravo', 'C) option charlie', 'D) option delta')
  for (let n = 47; n <= 50; n += 1) lines.push(`${n}. Question ${n} about the first passage?`, 'A) opt A', 'B) opt B', 'C) opt C', 'D) opt D')
  lines.push('【答案与解析】')
  lines.push('【全文翻译】', '全文翻译不应出现在题目中。')
  for (let n = 46; n <= 50; n += 1) lines.push(`${n}. ${'ABCD'[(n - 46) % 4]} 解析${n}：阅读题解析仅用于提交后呈现。`)
  lines.push('Passage Two', 'Passage two sentence explains feedback.', '51. What is the role of feedback?', 'A) one', 'B) two', 'C) three', 'D) four')
  for (let n = 52; n <= 55; n += 1) lines.push(`${n}. Question ${n} about the second passage?`, 'A) five', 'B) six', 'C) seven', 'D) eight')
  lines.push('【答案与解析】')
  for (let n = 51; n <= 55; n += 1) lines.push(`${n}. ${'ABCD'[(n - 51) % 4]} 解析${n}：第二篇阅读解析仅用于提交后呈现。`)
  lines.push('Part IV Translation (30 minutes)', 'Directions: Translate the following passage into English.', '【参考译文】', 'This is the reference translation.', '【译文注释】', '1. 翻译注释仅供核对时使用。', '[第 12 页]', 'z-library footer must be removed')
  return { title: lines[0], text: lines.join('\n') }
}

test('CET-4 booklet parsing keeps 32 usable questions per paper, omits listening and separates answers', () => {
  const one = makeExam()
  const two = makeExam({ year: 2017, month: 12, set: '二' })
  const content = [one, two].map((x) => x.text).join('\n')
  const raw = parseCetExamBank({ content, name: '历年真题.pdf', title: '圣才学习网·大学英语四级历年真题及详解.pdf' })
  assert.equal(raw.kind, 'qbank')
  assert.equal(raw.examCount, 2)
  assert.equal(raw.questions.length, 64)
  assert.equal(raw.title, '大学英语四级历年真题及详解（2017.6–2017.12）')
  assert.equal(raw.warnings.length, 0)
  assert.equal(isCetExamBooklet(content, '历年真题.pdf'), true)

  const bank = parseQuestionBank({ content, name: '历年真题.pdf' })
  assert.equal(bank.examCount, 2)
  assert.equal(bank.questions.length, 64)
  assert.deepEqual([...new Set(bank.questions.map((q) => q.section))], ['写作', '选词填空', '长篇阅读', '仔细阅读', '翻译'])
  assert.equal(bank.questions.some((q) => /听力|listen/i.test(`${q.section} ${q.passageTitle || ''}`)), false)
  assert.equal(JSON.stringify(bank.questions).includes('LISTENING_SECRET_SHOULD_NOT_APPEAR'), false)
  assert.equal(JSON.stringify(bank.questions).includes('[第 '), false)

  const cloze = bank.questions.filter((q) => q.section === '选词填空')
  assert.equal(cloze.length, 20)
  assert.equal(cloze[0].options.length, 15)
  assert.equal(cloze[0].passageId, cloze[9].passageId)
  assert.equal(cloze[0].passage, cloze[9].passage)
  assert.match(cloze[0].passage, /（26）________/)
  assert.match(cloze[9].passage, /（35）________/)
  assert.equal(cloze.some((q) => /解析26|这是只应/.test(q.passage + q.question + q.options.map((o) => o.text).join(' '))), false)
  assert.deepEqual(cloze.slice(0, 10).map((q) => q.answerKeys[0]), 'ABCDEFGHIJ'.split(''))
  assert.ok(cloze.every((q) => q.answer && q.explanation && q.options.length === 15))

  const matching = bank.questions.filter((q) => q.section === '长篇阅读')
  assert.equal(matching.length, 20)
  assert.deepEqual(matching[0].options.map((o) => o.key), ['A', 'B', 'C', 'D'])
  assert.equal(matching[0].passage, matching[9].passage)
  assert.match(matching[0].passage, /A\) Paragraph A/)
  assert.ok(matching.every((q) => q.answerKeys[0] === q.answerRaw && q.passage.includes('deliberate learning')))

  const careful = bank.questions.filter((q) => q.section === '仔细阅读')
  assert.equal(careful.length, 20)
  assert.equal(careful[0].passageId, careful[4].passageId)
  assert.notEqual(careful[0].passageId, careful[5].passageId)
  assert.ok(careful.every((q) => q.options.length === 4 && q.answer && q.explanation && q.passage))
  assert.equal(careful.some((q) => /仅用于提交后呈现/.test(q.passage + q.question + q.options.map((o) => o.text).join(' '))), false)

  const open = bank.questions.filter((q) => q.type === 'short')
  assert.equal(open.length, 4)
  assert.ok(open.every((q) => q.options.length === 0 && q.answerKeys.length === 0 && q.answer))
  assert.equal(open.filter((q) => q.section === '翻译').every((q) => q.explanation.includes('翻译注释') && !q.question.includes('参考译文')), true)
})

test('known OCR gaps are recovered only for the three verified papers', () => {
  const broken = makeExam({ year: 2018, month: 6, set: '一', omitBank: true })
  const parsed = parseQuestionBank({ content: broken.text, name: '2018年6月真题.pdf' })
  assert.equal(parsed.questions.length, 32)
  assert.equal(parsed.warnings.some((w) => w.includes('2018.06-1') && w.includes('词库')), true)
  const cloze = parsed.questions.filter((q) => q.section === '选词填空')
  assert.equal(cloze[0].options.length, 15)
  assert.equal(cloze[0].options[0].text, 'alternative')
  assert.equal(cloze[0].options[14].text, 'volunteers')
  assert.equal(cloze[0].answer, 'A. alternative')
  assert.equal(cloze.every((q) => q.renderMode === 'dropdown' && q.passage.includes('（26）________')), true)

  const ordinary = makeExam({ year: 2019, month: 12, set: '一', omitBank: true })
  const missing = parseQuestionBank({ content: ordinary.text, name: '2019年12月真题.pdf' })
  assert.equal(missing.warnings.some((w) => w.includes('词库')), false)
  assert.equal(missing.questions.filter((q) => q.section === '选词填空')[0].options.length, 0)
})

test('a repaired missing blank marker is present in all ten shared-passage questions', () => {
  const damaged = makeExam({ year: 2019, month: 12, set: '三', dropBlank33: true })
  const bank = parseQuestionBank({ content: damaged.text, name: '2019年12月真题.pdf' })
  const cloze = bank.questions.filter((q) => q.section === '选词填空')
  assert.equal(cloze.length, 10)
  assert.equal(bank.warnings.some((w) => w.includes('2019.12-3') && w.includes('第 33 空缺少下划线')), true)
  assert.equal(cloze.every((q) => q.passage.includes('（33）________')), true)
  assert.equal(new Set(cloze.map((q) => q.passage)).size, 1)
})
