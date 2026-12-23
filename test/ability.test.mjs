import test from 'node:test'
import assert from 'node:assert/strict'
import {
  RUBRIC_VERSION,
  SUBJECT_META,
  RUBRICS,
  DEFAULT_ABILITY,
  normalizeSubject,
  classifyMaterial,
  normalizeAbility,
  setAbilityTarget,
  setAbilityRating,
  buildAbilityReport,
  wilsonLowerBound,
  EVIDENCE_BREADTH_TARGETS,
} from '../ability.js'
import { classifySubjectContent, resolveContentSubject } from '../domain.js'
import { detectEnglishMaterial } from '../english.js'

test('four subjects expose distinct visual identities and four ordered target levels', () => {
  assert.equal(RUBRIC_VERSION, '2026.12.2')
  assert.deepEqual(EVIDENCE_BREADTH_TARGETS, [4, 8, 10, 12])
  assert.deepEqual(SUBJECT_META.map((s) => s.id), ['math', 'physics', 'english', 'ai'])
  assert.equal(new Set(SUBJECT_META.map((s) => s.shape)).size, 4)
  assert.equal(new Set(SUBJECT_META.map((s) => s.color)).size, 4)
  for (const subject of SUBJECT_META) {
    const levels = RUBRICS[subject.id].levels
    assert.equal(levels.length, 4)
    assert.equal(new Set(levels.map((l) => l.id)).size, 4)
    for (const level of levels) {
      const totalWeight = level.dimensions.reduce((sum, d) => sum + d.weight, 0)
      assert.ok(Math.abs(totalWeight - 1) < 1e-9, `${subject.id}/${level.id} weights should sum to 1`)
      assert.ok(level.dimensions.every((d) => d.clusters.length > 0))
    }
  }
  const english = RUBRICS.english.levels
  assert.equal(english.find((l) => l.id === 'cet4').passScore, 65)
  assert.equal(english.find((l) => l.id === 'cet6').passScore, 72)
  assert.ok(english.find((l) => l.id === 'cet6').passScore > english.find((l) => l.id === 'cet4').passScore)
})

test('material classification uses subject content, not filename language or a title shortcut', () => {
  assert.equal(normalizeSubject('Mathematics'), 'math')
  assert.equal(normalizeSubject('人工智能'), 'ai')
  assert.equal(normalizeSubject('通用'), undefined)
  assert.equal(classifyMaterial({ title: '普通讲义', subject: '物理' }), 'physics')
  // A title alone is not evidence. Programming syntax is not automatically AI.
  assert.equal(classifyMaterial({ title: 'Python 基础', points: [] }), 'general')
  assert.equal(classifyMaterial({ title: '大学英语六级写作' }), 'general')
  assert.equal(classifyMaterial({ title: '微积分入门' }), 'general')
  const calculusInEnglish = 'Calculus studies derivatives, integrals, limits and series. The fundamental theorem links differentiation and integration. Matrices, eigenvalues, probability distributions and hypothesis testing are also covered.'
  assert.equal(classifySubjectContent(calculusInEnglish).subject, 'math')
  assert.equal(resolveContentSubject(calculusInEnglish, 'english').subject, 'math')
  assert.equal(resolveContentSubject('She walked through the quiet garden and remembered the summer afternoon. The novel explores memory, love and loss.', 'english').subject, 'general')
  assert.equal(classifySubjectContent('Newton laws, momentum, kinetic energy, electric field, thermodynamics, quantum wave function and the Schrodinger equation.').subject, 'physics')
  assert.equal(classifySubjectContent('Machine learning trains neural networks by gradient descent and backpropagation; overfitting is reduced with regularization.').subject, 'ai')
  assert.equal(classifySubjectContent('English vocabulary with phonetic symbols, part of speech, grammar, reading comprehension and CET-6 exercises.').subject, 'english')
  assert.equal(classifyMaterial({ title: '跨学科讲义' }, { subject: '数学', name: '极限' }), 'math')
  assert.equal(classifyMaterial({ title: '读书笔记', summary: '没有学科线索' }), 'general')
})

test('English material routing follows content structure; an English-written calculus quiz is not a vocabulary question bank', () => {
  const vocabulary = [
    'apple /ˈæpl/ n. 苹果',
    'book /bʊk/ n. 书',
    'curious /ˈkjʊəriəs/ adj. 好奇的',
  ].join('\n')
  const routedWordbook = detectEnglishMaterial({ name: '研究生数学真题与题库.txt', content: vocabulary })
  assert.equal(routedWordbook.kind, 'wordbook')

  const calculusQuiz = [
    '# Calculus practice', '1. Find the derivative of x squared.', 'A. 2x', 'B. x', 'C. x squared', 'D. 0', 'Answer: A',
    '2. Evaluate the integral of 2x from zero to one.', 'A. 0', 'B. 1', 'C. 2', 'D. 4', 'Answer: B',
    '3. Which matrix has eigenvalues zero and three, and verify the claim with the mean value theorem?', 'A. identity', 'B. zero matrix', 'C. projection', 'D. rotation', 'Answer: C',
  ].join('\n')
  const routedMath = detectEnglishMaterial({ name: 'English_Vocabulary_Question_Bank.txt', content: calculusQuiz })
  assert.equal(routedMath.kind, null)
  assert.match(routedMath.reason, /math|数学/)
})

test('ability state normalization rejects unknown targets and out-of-range self-ratings', () => {
  const normalized = normalizeAbility({
    targets: { english: 'cet6', math: 'not-a-level', physics: 'research' },
    ratings: { english: { lexis: 4, writing: 99, bogus: 1 }, unknown: { x: 3 } },
  })
  assert.equal(normalized.targets.english, 'cet6')
  assert.equal(normalized.targets.math, 'college')
  assert.equal(normalized.targets.physics, 'research')
  assert.deepEqual(normalized.ratings.english, { lexis: 4 })
  assert.deepEqual(normalized.ratings.ai, {})
  assert.equal(normalizeAbility(null).targets.english, DEFAULT_ABILITY.targets.english)
  assert.throws(() => setAbilityTarget(normalizeAbility(), 'english', 'ml'), /不属于该学科/)
  assert.throws(() => setAbilityTarget(normalizeAbility(), 'chemistry', 'college'), /未知的评估学科/)
  assert.throws(() => setAbilityRating(normalizeAbility(), 'english', { nope: 2 }), /未知的评估维度/)
  assert.throws(() => setAbilityRating(normalizeAbility(), 'english', {}), /没有收到自评数据/)
})

test('the same real practice evidence produces different CET-4 and CET-6 reports', () => {
  const doc = {
    id: 'd-en', title: '英语备考讲义', subject: 'english',
    points: [
      { id: 'p4', name: '四级核心词汇', chapter: '词汇', definition: '四级核心词汇、词根词缀与搭配、基础语法。', subject: 'english' },
      { id: 'p6', name: '六级进阶词汇', chapter: '词汇', definition: '六级进阶词汇与熟词僻义。', subject: 'english' },
      { id: 'pr', name: '仔细阅读', chapter: '阅读', definition: '仔细阅读定位、信息匹配与词汇理解。', subject: 'english' },
      { id: 'pw', name: '议论文写作', chapter: '写作', definition: '议论文写作与篇章翻译。', subject: 'english' },
      { id: 'pc', name: '四级听力', chapter: '听力', definition: '四级听力与口语表达。', subject: 'english' },
    ],
    questions: [],
  }
  const points = Object.fromEntries(doc.points.map((p) => [`d-en::${p.id}`, p]))
  const dimensionForPoint = { p4: 'lexis', p6: 'lexis', pr: 'reading', pw: 'writing' }
  const at = (id, q, pointKey, correct, minute) => ({
    id, docId: 'd-en', questionId: q, pointKey, pointName: points[pointKey].name, subject: 'english',
    dimensionIds: [dimensionForPoint[pointKey.split('::').pop()]],
    correct, at: `2026-12-22T10:${String(minute).padStart(2, '0')}:00.000Z`,
  })
  const state = {
    ability: { targets: { english: 'cet4' }, ratings: { english: { lexis: 0, reading: 0, writing: 0, communication: 0 } } },
    documents: [doc],
    attempts: [
      at('a1', 'q1', 'd-en::p4', true, 1), at('a2', 'q2', 'd-en::pr', true, 2),
      at('a3', 'q3', 'd-en::pw', true, 3), at('a5', 'q5', 'd-en::p6', true, 5),
    ],
  }
  const beforeEach = JSON.stringify(state)
  const cet4 = buildAbilityReport(state).subjects.find((s) => s.id === 'english')
  const report6 = buildAbilityReport({ ...state, ability: setAbilityTarget(state.ability, 'english', 'cet6') })
  const cet6 = report6.subjects.find((s) => s.id === 'english')
  assert.equal(cet4.levelId, 'cet4')
  assert.equal(cet6.levelId, 'cet6')
  assert.equal(cet4.passScore, 65)
  assert.equal(cet6.passScore, 72)
  assert.ok(cet4.score > 0 && cet6.score > 0)
  assert.notEqual(cet4.score, cet6.score, 'CET-4 and CET-6 must apply different weights and diagnostic clusters')
  assert.equal(cet4.rawScore, 80)
  assert.equal(cet6.rawScore, 85)
  assert.equal(cet4.score, 14)
  assert.equal(cet6.score, 13)
  assert.equal(cet4.grade.key, 'limited')
  assert.equal(cet6.grade.key, 'limited')
  assert.notDeepEqual(cet4.dimensions.map((d) => d.matchedPoints), cet6.dimensions.map((d) => d.matchedPoints))
  assert.equal(cet4.dimensions.every((d) => Array.isArray(d.missingClusters)), true)
  assert.ok(cet6.dimensions[0].matchedClusters.includes('六级进阶词汇'))
  assert.equal(report6.overall.evidencePointCount, 4)
  assert.equal(report6.overall.documentedSubjects, 1)
  assert.match(report6.disclaimer, /资料和知识点数量不计入分数/)
  assert.equal(JSON.stringify(state), beforeEach, 'pure scoring must not mutate the caller state')
})

test('uploads, self-ratings and migrated mastery never raise a score without real practice', () => {
  const base = { documents: [{ id: 'd-m', title: '数学分析', subject: 'math', points: [{ id: 'p1', name: '极限与连续', definition: '极限与连续。', progress: { mastery: 1, learned: true } }] }], ability: normalizeAbility() }
  const imported = buildAbilityReport(base).subjects.find((s) => s.id === 'math')
  assert.equal(imported.score, 0)
  assert.equal(imported.grade.key, 'empty')
  assert.equal(imported.attemptCount, 0)
  assert.ok(imported.pointCount > 0, 'the material still contributes a learnable map')
  const improved = setAbilityRating(setAbilityTarget(base.ability, 'math', 'college'), 'math', { concept: 4, method: 4, reason: 4, apply: 4 })
  const rated = buildAbilityReport({ ...base, ability: improved }).subjects.find((s) => s.id === 'math')
  assert.equal(rated.score, 0)
  assert.equal(rated.grade.key, 'empty')
  assert.equal(rated.dimensions.every((d) => d.masterySource === 'none'), true)
  assert.equal(rated.dimensions.every((d) => d.attempts === 0), true)

  const practiced = buildAbilityReport({
    ...base, ability: improved,
    attempts: [{ id: 'a1', docId: 'd-m', questionId: 'q1', pointKey: 'd-m::p1', pointName: '极限与连续', subject: 'math', dimensionIds: ['concept'], correct: true, at: '2026-12-22T10:00:00Z' }],
  }).subjects.find((s) => s.id === 'math')
  assert.ok(practiced.score > 0)
  assert.equal(practiced.attemptCount, 1)
  assert.equal(practiced.correctCount, 1)
  assert.equal(practiced.dimensions.find((d) => d.id === 'concept').masterySource, 'practice')
  assert.equal(practiced.dimensions.find((d) => d.id === 'concept').accuracy, 100)
  assert.equal(practiced.dimensions.find((d) => d.id === 'concept').mastery, 100)
  assert.equal(practiced.dimensions.find((d) => d.id === 'concept').score, 21)
  assert.equal(practiced.dimensions.find((d) => d.id === 'method').score, 0)
  assert.equal(practiced.dimensions.find((d) => d.id === 'reason').score, 0)
  assert.equal(practiced.dimensions.find((d) => d.id === 'apply').score, 0)
  assert.equal(practiced.rawScore, 25, 'raw accuracy would credit only the concept weight')
  assert.equal(practiced.score, 2, 'one answer is strongly shrunk and breadth-discounted')
  assert.equal(practiced.grade.key, 'limited')
  assert.equal(practiced.evidenceSufficient, false)
})

test('only the earliest answer per question counts as ability evidence', () => {
  const doc = { id: 'd-m', title: '高等数学', subject: 'math', points: [{ id: 'p1', name: '极限与连续', definition: '极限。', subject: 'math' }] }
  const base = { documents: [doc], ability: normalizeAbility() }
  const report = buildAbilityReport({
    ...base,
    attempts: [
      { id: 'new', docId: 'd-m', questionId: 'q1', pointKey: 'd-m::p1', pointName: '极限与连续', subject: 'math', dimensionIds: ['concept'], correct: false, at: '2026-12-22T10:05:00Z' },
      { id: 'old', docId: 'd-m', questionId: 'q1', pointKey: 'd-m::p1', pointName: '极限与连续', subject: 'math', dimensionIds: ['concept'], correct: true, at: '2026-12-22T10:01:00Z' },
      { id: 'ghost', docId: 'd-m', questionId: 'q9', pointKey: 'd-m::deleted', pointName: '已删除知识点', subject: 'math', correct: true, at: '2026-12-22T10:02:00Z' },
    ],
  })
  const math = report.subjects.find((s) => s.id === 'math')
  assert.equal(math.attemptCount, 1)
  assert.equal(math.correctCount, 1)
  assert.equal(math.dimensions[0].mastery, 100)
  assert.equal(math.dimensions[0].score, 21)
  assert.equal(math.score, 2)
  assert.equal(report.overall.attemptCount, 1)
  assert.equal(report.overall.correctCount, 1)
  assert.equal(JSON.parse(JSON.stringify(report)).subjects.length, 4)
})

test('conservative scoring refuses a high ability verdict from four easy questions on one point', () => {
  const doc = {
    id: 'd-m', title: '大学数学基础', subject: 'math',
    points: Array.from({ length: 8 }, (_, index) => ({
      id: `p${index}`, name: `知识点${index}`, definition: `数学基础知识点${index}。`, subject: 'math',
    })),
  }
  const dimensions = ['concept', 'method', 'reason', 'concept']
  const attempts = dimensions.map((dimension, index) => ({
    id: `a${index}`, docId: 'd-m', questionId: `q${index}`, pointKey: 'd-m::p0', pointName: '知识点0',
    subject: 'math', dimensionIds: [dimension], correct: true, at: `2026-12-22T10:0${index}:00.000Z`,
  }))
  const report = buildAbilityReport({ documents: [doc], ability: normalizeAbility(), attempts })
  const math = report.subjects.find((item) => item.id === 'math')
  assert.equal(math.attemptCount, 4)
  assert.equal(math.correctCount, 4)
  assert.equal(math.rawScore, 75, 'the old accuracy-weighted result was 75 and wrongly looked achieved')
  assert.equal(math.lowerBoundScore, 19)
  assert.equal(math.breadthTarget, 8)
  assert.equal(math.breadthFactor, 35)
  assert.equal(math.evidencePointCount, 1)
  assert.equal(math.score, 7, 'four correct basic answers should yield only a small conservative readiness score')
  assert.equal(math.evidenceSufficient, false)
  assert.equal(math.grade.key, 'limited')
  assert.equal(math.grade.label, '证据尚少')
  assert.deepEqual(math.dimensions.map((item) => item.score), [34, 21, 21, 0])
  assert.equal(math.dimensions.every((item) => item.attempts === 0 || item.accuracy === 100), true)
  assert.equal(report.overall.achievedCount, 0)
  assert.equal(report.rubricVersion, '2026.12.2')
  assert.match(report.disclaimer, /Wilson 95% 置信下界/)
  assert.equal(wilsonLowerBound(0, 10), 0)
  assert.ok(wilsonLowerBound(1, 1) < 0.25, 'a single answer gets a wide confidence penalty')
  assert.ok(wilsonLowerBound(8, 8) > wilsonLowerBound(1, 1), 'more consistent evidence raises the lower bound')
})

test('strict readiness rises with broad sustained evidence, not with repetition on one point', () => {
  const doc = {
    id: 'd-m', title: '大学数学基础', subject: 'math',
    points: Array.from({ length: 8 }, (_, index) => ({
      id: `p${index}`, name: `知识点${index}`, definition: `数学基础知识点${index}。`, subject: 'math',
    })),
  }
  const dims = ['concept', 'method', 'reason', 'apply']
  const makeAttempts = (perDimension, pointsUsed) => {
    const attempts = []
    for (let d = 0; d < dims.length; d += 1) {
      for (let i = 0; i < perDimension; i += 1) {
        const point = (i + d * 2) % pointsUsed
        attempts.push({
          id: `a-${d}-${i}`, docId: 'd-m', questionId: `q-${d}-${i}`, pointKey: `d-m::p${point}`,
          pointName: `知识点${point}`, subject: 'math', dimensionIds: [dims[d]], correct: true,
          at: `2026-12-22T10:${String(d * 20 + i).padStart(2, '0')}:00.000Z`,
        })
      }
    }
    return attempts
  }
  const score = (perDimension, pointsUsed) => buildAbilityReport({
    documents: [doc], ability: normalizeAbility(), attempts: makeAttempts(perDimension, pointsUsed),
  }).subjects.find((item) => item.id === 'math')

  const moderate = score(6, 8)
  assert.equal(moderate.rawScore, 100)
  assert.equal(moderate.score, 61)
  assert.equal(moderate.evidenceSufficient, true)
  assert.equal(moderate.grade.key, 'near')
  assert.equal(moderate.grade.key === 'achieved', false, '24 correct answers still need stronger evidence before passing')

  const strong = score(8, 8)
  assert.equal(strong.rawScore, 100)
  assert.equal(strong.score, 68)
  assert.equal(strong.grade.key, 'achieved')
  assert.equal(strong.dimensions.every((item) => item.score === 68), true)

  const narrow = score(8, 1)
  assert.equal(narrow.rawScore, 100)
  assert.equal(narrow.evidencePointCount, 1)
  assert.equal(narrow.breadthFactor, 35)
  assert.equal(narrow.score, 24)
  assert.equal(narrow.evidenceSufficient, false)
  assert.equal(narrow.grade.key, 'limited')
  assert.ok(narrow.score < moderate.score && strong.score > moderate.score)
})
