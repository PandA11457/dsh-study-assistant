// Content-first subject routing for the four assessed subjects.
//
// A filename or the mere use of Latin letters is not evidence of a discipline:
// an English calculus textbook is still mathematics, while an English novel is
// not an English-language-learning material.  The scores below look for
// subject-specific conceptual vocabulary in the actual text.  The highest
// score is accepted only when there is enough evidence and a clear lead;
// otherwise the result is deliberately "general".

const TERMS = {
  math: [
    ['数学', 3], ['微积分', 3], ['高等数学', 3], ['数学分析', 3], ['线性代数', 3], ['高等代数', 2.5],
    ['概率论', 3], ['数理统计', 3], ['概率统计', 3], ['复变函数', 2.5], ['实变函数', 2.5], ['泛函分析', 2.5],
    ['数论', 2], ['拓扑学', 2], ['微分几何', 2.5], ['常微分方程', 2.5], ['偏微分方程', 2.5],
    ['导数', 1.7], ['微分', 1.3], ['积分', 1.3], ['定积分', 2], ['不定积分', 2], ['重积分', 2], ['级数', 1.8],
    ['幂级数', 2], ['傅里叶级数', 2], ['泰勒展开', 2], ['极限', 1.4], ['连续函数', 2], ['中值定理', 2.2],
    ['矩阵', 1.8], ['行列式', 2], ['线性方程组', 2], ['向量空间', 2], ['特征值', 2], ['特征向量', 2], ['二次型', 2],
    ['随机变量', 2], ['概率分布', 2], ['分布函数', 2], ['数学期望', 2], ['方差', 1.2], ['协方差', 2], ['大数定律', 2.2],
    ['中心极限定理', 2.5], ['参数估计', 2.2], ['假设检验', 2.2], ['回归分析', 2.4], ['方差分析', 2.4], ['贝叶斯', 1.8],
    ['mathematics', 3], ['calculus', 3], ['linear algebra', 3], ['algebra', 2], ['probability theory', 3],
    ['statistics', 2.4], ['mathematical', 2], ['derivative', 1.8], ['derivatives', 1.8], ['differentiation', 2],
    ['differential equation', 2.5], ['partial derivative', 2.2], ['integral', 1.6], ['integrals', 1.6], ['integration', 1.4],
    ['theorem', 1.4], ['lemma', 1.8], ['matrix', 1.8], ['matrices', 1.8], ['determinant', 2], ['eigenvalue', 2], ['eigenvector', 2],
    ['vector space', 2], ['polynomial', 1.8], ['geometric series', 2], ['taylor series', 2.2], ['fourier series', 2.2],
    ['random variable', 2], ['probability distribution', 2], ['normal distribution', 2], ['expectation', 1.3], ['variance', 1.5],
    ['covariance', 2], ['hypothesis testing', 2.2], ['central limit theorem', 2.5], ['regression analysis', 2.4],
  ],
  physics: [
    ['物理', 3], ['力学', 2.2], ['运动学', 2.4], ['动力学', 2], ['牛顿运动定律', 2.6], ['牛顿第二定律', 2.6], ['万有引力', 2.5],
    ['质点', 2], ['刚体', 2.2], ['动量守恒', 2.5], ['角动量', 2.4], ['能量守恒', 2.4], ['动能', 2], ['势能', 2], ['冲量', 2],
    ['简谐振动', 2.5], ['机械波', 2.3], ['波动方程', 2.2], ['干涉', 1.8], ['衍射', 2.2], ['折射率', 2.3], ['偏振', 2],
    ['电磁学', 2.8], ['静电场', 2.4], ['电场', 1.8], ['磁场', 1.8], ['电磁感应', 2.4], ['麦克斯韦', 2.5], ['高斯定理', 2], ['安培定律', 2.2],
    ['法拉第', 2], ['电荷', 1.8], ['电势', 2], ['电容', 2], ['电感', 2], ['雷诺数', 2.4],
    ['热力学', 2.5], ['热力学第一定律', 2.8], ['热力学第二定律', 2.8], ['熵增', 2.4], ['理想气体', 2.3], ['压强', 1.8],
    ['光电效应', 2.5], ['量子力学', 2.8], ['波函数', 2.5], ['薛定谔方程', 2.8], ['不确定性原理', 2.6], ['光子', 2], ['原子核', 2],
    ['狭义相对论', 2.8], ['广义相对论', 2.8], ['质能方程', 2.5], ['粒子物理', 2.4], ['热传导', 2], ['电磁波', 2.2],
    ['physics', 3], ['mechanics', 1.8], ['kinematics', 2.4], ['newton', 2.2], ['momentum', 2], ['kinetic energy', 2.4],
    ['potential energy', 2.4], ['conservation of energy', 2.5], ['thermodynamics', 2.6], ['entropy', 2.2], ['ideal gas', 2.3],
    ['electric field', 2.2], ['magnetic field', 2.2], ['electromagnetic', 2.2], ['electromagnetic wave', 2.5], ['maxwell', 2.4],
    ['voltage', 2], ['electric current', 2.2], ['capacitance', 2], ['resistance', 1.2], ['quantum', 2.2], ['wave function', 2.5],
    ['schrodinger', 2.6], ['photon', 2], ['photoelectric', 2.4], ['relativity', 2.4], ['gravitational', 2], ['refraction', 2.2],
    ['diffraction', 2.2], ['interference', 1.6], ['oscillation', 2], ['harmonic oscillator', 2.6],
  ],
  ai: [
    ['人工智能', 3], ['机器学习', 3], ['深度学习', 3], ['神经网络', 3], ['卷积神经网络', 3], ['循环神经网络', 3],
    ['大语言模型', 3], ['自然语言处理', 3], ['计算机视觉', 3], ['强化学习', 3], ['监督学习', 2.5], ['无监督学习', 2.5],
    ['迁移学习', 2.5], ['梯度下降', 2.4], ['随机梯度下降', 2.6], ['反向传播', 2.8], ['损失函数', 2.4], ['激活函数', 2.4],
    ['过拟合', 2.4], ['欠拟合', 2.4], ['正则化', 2.2], ['支持向量机', 2.6], ['决策树', 2.2], ['随机森林', 2.2], ['聚类算法', 2.2],
    ['特征工程', 2.4], ['词嵌入', 2.4], ['注意力机制', 2.5], ['预训练', 2.4], ['微调', 1.8], ['提示工程', 2.4], ['模型训练', 2.2],
    ['训练集', 2], ['测试集', 2], ['验证集', 2], ['损失值', 2], ['人工神经网络', 3],
    ['artificial intelligence', 3], ['machine learning', 3], ['deep learning', 3], ['neural network', 3], ['neural networks', 3],
    ['convolutional neural', 3], ['recurrent neural', 3], ['transformer', 2.2], ['large language model', 3], ['natural language processing', 3],
    ['computer vision', 3], ['reinforcement learning', 3], ['supervised learning', 2.5], ['unsupervised learning', 2.5],
    ['gradient descent', 2.4], ['backpropagation', 2.8], ['loss function', 2.4], ['activation function', 2.4], ['overfitting', 2.4],
    ['regularization', 2.2], ['support vector machine', 2.6], ['decision tree', 2.2], ['random forest', 2.2], ['feature engineering', 2.4],
    ['embedding', 1.6], ['pretraining', 2.4], ['fine-tuning', 2], ['attention mechanism', 2.5], ['prompt engineering', 2.4],
    ['pytorch', 2.8], ['tensorflow', 2.8], ['tokenization', 1.8], ['language model', 2.2],
  ],
  english: [
    ['英语学习', 3], ['英语词汇', 3], ['英语语法', 3], ['单词书', 3], ['词汇书', 3], ['四级真题', 2.8], ['六级真题', 2.8],
    ['大学英语', 2.2], ['英语四级', 2.5], ['英语六级', 2.5], ['考研英语', 2.8], ['雅思', 2.5], ['托福', 2.5],
    ['单词', 2], ['词根', 2.4], ['词缀', 2.4], ['词性', 2], ['音标', 2.4], ['音节', 2], ['重音', 1.4], ['固定搭配', 2.2],
    ['同义词', 2.2], ['反义词', 2.2], ['词汇量', 2.5], ['背单词', 3], ['语法', 1.8], ['时态', 2], ['语态', 1.6], ['从句', 2], ['非谓语', 2.4],
    ['虚拟语气', 2.4], ['完形填空', 2.6], ['选词填空', 2.4], ['长篇阅读', 2.4], ['仔细阅读', 2.2], ['阅读理解', 1.8], ['英语作文', 2.4],
    ['汉译英', 2.5], ['英译汉', 2.5], ['英语听力', 2.4], ['英语口语', 2.4], ['英语考试', 2.4], ['英语阅读', 2], ['英语写作', 2],
    ['vocabulary', 2], ['wordbook', 3], ['word book', 2.5], ['glossary', 2], ['phonetic', 2.2], ['pronunciation', 1.8],
    ['part of speech', 2.4], ['synonym', 2.2], ['antonym', 2.2], ['english grammar', 3], ['english vocabulary', 3],
    ['english learning', 2.5], ['reading comprehension', 2.2], ['cloze test', 2.6], ['english exam', 2.2], ['ielts', 2.4], ['toefl', 2.4],
    ['cet-4', 2.6], ['cet-6', 2.6], ['cet4', 2.6], ['cet6', 2.6], ['english translation', 2], ['english writing', 2],
    ['irregular verb', 2.2], ['phrasal verb', 2.2], ['idiom', 1.5], ['syllable', 1.8], ['collocation', 2], ['word formation', 2.2],
  ],
}

const TERM_PATTERNS = Object.fromEntries(Object.entries(TERMS).map(([subject, list]) => [
  subject,
  list.map(([term, weight]) => {
    const lower = term.toLowerCase()
    return { term: lower, weight, ascii: /^[a-z0-9 -]+$/.test(lower) }
  }),
]))

function occurrences(haystack, term, ascii) {
  if (!term) return 0
  if (!ascii) {
    let count = 0
    let at = 0
    while ((at = haystack.indexOf(term, at)) >= 0) {
      count += 1
      at += term.length
      if (count >= 8) break
    }
    return count
  }
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(?<![a-z])${escaped}(?![a-z])`, 'g')
  return Math.min(8, (haystack.match(re) || []).length)
}

/** Return a transparent score profile from the actual text (no filename / language shortcuts). */
export function classifySubjectContent(input) {
  const text = Array.isArray(input) ? input.join('\n') : String(input || '')
  const haystack = text.toLowerCase().replace(/[\u2010-\u2015]/g, '-')
  const scores = { math: 0, physics: 0, ai: 0, english: 0 }
  const evidence = { math: [], physics: [], ai: [], english: [] }
  if (haystack.trim()) {
    for (const [subject, terms] of Object.entries(TERM_PATTERNS)) {
      for (const item of terms) {
        const count = occurrences(haystack, item.term, item.ascii)
        if (!count) continue
        // Repeated copies of one word should not drown out several distinct concepts.
        scores[subject] += item.weight * (1 - Math.exp(-count / 1.8))
        evidence[subject].push({ term: item.term, count, weight: item.weight })
      }
      scores[subject] = Math.round(scores[subject] * 100) / 100
      evidence[subject].sort((a, b) => b.count * b.weight - a.count * a.weight)
      evidence[subject] = evidence[subject].slice(0, 8)
    }
  }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1])
  const [bestSubject, bestScore] = ranked[0]
  const secondScore = ranked[1]?.[1] || 0
  const total = ranked.reduce((sum, [, value]) => sum + value, 0)
  const share = total > 0 ? bestScore / total : 0
  const ratio = bestScore / Math.max(secondScore, 0.001)
  // One isolated keyword is not enough. Require several distinct terms or a
  // dominant anchor, plus a clear lead over the runner-up.
  const distinct = evidence[bestSubject]?.length || 0
  const confident = bestScore >= 4.2 && distinct >= 2 && share >= 0.42 && ratio >= 1.22
  return {
    subject: confident ? bestSubject : 'general',
    best: bestScore > 0 ? bestSubject : 'general',
    confident,
    scores,
    share: Math.round(share * 1000) / 1000,
    ratio: Math.round(ratio * 100) / 100,
    evidence: Object.fromEntries(Object.entries(evidence).map(([key, rows]) => [key, rows.map((row) => row.term)])),
  }
}

/**
 * Pick the reviewed content classification when it is confident.  The model's
 * content-based label is the fallback for sparse or cross-disciplinary text.
 */
export function resolveContentSubject(text, declared) {
  const result = classifySubjectContent(text)
  const fallback = ['math', 'physics', 'english', 'ai'].includes(declared) ? declared : 'general'
  return { subject: result.confident ? result.subject : fallback, source: result.confident ? 'content' : (fallback !== 'general' ? 'model-fallback' : 'general'), ...result, declared: fallback }
}

/** Flatten a normalized document/point into the text the classifier is allowed to inspect. */
export function materialEvidenceText(doc, point) {
  if (point) {
    return [
      point.name, point.chapter, point.branch, point.definition, point.why, point.keyFormula,
      ...(Array.isArray(point.derivation) ? point.derivation : []),
      ...(Array.isArray(point.tags) ? point.tags : []),
    ].filter(Boolean).join('\n')
  }
  const points = Array.isArray(doc?.points) ? doc.points : []
  const questions = Array.isArray(doc?.questions) ? doc.questions : []
  return [
    doc?.summary,
    points.slice(0, 80).map((p) => [p.name, p.definition, p.why, ...(p.tags || [])].filter(Boolean).join(' ')).join('\n'),
    questions.slice(0, 20).map((q) => [q.stem || q.question, q.explanation].filter(Boolean).join(' ')).join('\n'),
  ].filter(Boolean).join('\n')
}

/** Structured-object wrapper used when the raw source is not available. */
export function classifyStructuredContent(structured) {
  const result = classifySubjectContent(materialEvidenceText(structured))
  return result
}
