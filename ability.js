// Four-subject, level-aware ability profile.
//
// The score is a deliberately conservative, transparent target-readiness
// lower bound, not an official examination mark. Each dimension uses the
// Wilson 95% lower confidence bound of first-attempt accuracy, then the subject
// total is discounted for how many distinct knowledge points have evidence.
// Imports, self-ratings and legacy mastery never add points.

export const RUBRIC_VERSION = '2026.12.2'

// Minimum number of distinct knowledge points with first-attempt evidence for
// a whole-subject claim, by target level (L1 → L4). Below this breadth the
// report labels the evidence as limited instead of declaring the level reached.
export const EVIDENCE_BREADTH_TARGETS = [4, 8, 10, 12]

/** One-sided-conservative 95% Wilson lower bound for a binomial proportion. */
export function wilsonLowerBound(correct, total, z = 1.96) {
  if (!Number.isFinite(total) || total <= 0) return 0
  const c = Math.max(0, Math.min(total, Number(correct) || 0))
  const p = c / total
  const z2 = z * z
  const centre = p + z2 / (2 * total)
  const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)
  return Math.max(0, Math.min(1, (centre - margin) / (1 + z2 / total)))
}

export const SUBJECT_META = [
  { id: 'math', name: '数学', latin: 'MATHEMATICA', glyph: '∑', color: '#2d628c', soft: '#e7f0f7', shape: 'circle', note: '以定义—定理—推导为骨架，蓝色圆点表示概念，连线表示推演与依赖。' },
  { id: 'physics', name: '物理', latin: 'PHYSICA', glyph: 'Φ', color: '#a35d2c', soft: '#faeee3', shape: 'diamond', note: '以模型—规律—守恒量串联，赭色菱形标记物理模型，突出过程与条件。' },
  { id: 'english', name: '英语', latin: 'LINGUA', glyph: 'Aa', color: '#775392', soft: '#f0eaf6', shape: 'round', note: '以词法—语篇—表达组织，紫色圆角方块标记语言点，强调层级与辨析。' },
  { id: 'ai', name: '人工智能', latin: 'ARTIFICIAL INTELLIGENCE', glyph: 'AI', color: '#247665', soft: '#e5f2ee', shape: 'hex', note: '以数学基础—模型—工程—前沿分层，青绿六边形标记智能知识点。' },
]

const C = (label, words) => ({ label, words })
const D = (id, name, weight, clusters) => ({ id, name, weight, clusters })

const dimensionNames = {
  math: { concept: '概念理解', method: '方法运算', reason: '推理证明', apply: '建模应用' },
  physics: { concept: '概念规律', model: '数学建模', reason: '分析推理', apply: '实验应用' },
  english: { lexis: '词汇语法', reading: '阅读理解', writing: '写作表达', communication: '听说译用' },
  ai: { theory: '基础理论', modeling: '算法建模', engineering: '工程实践', frontier: '前沿与伦理' },
}

export const RUBRICS = {
  math: {
    levels: [
      {
        id: 'highschool', name: '高中基础', tag: 'MATH · L1', passScore: 60,
        summary: '能理解高中核心概念，完成常规运算，并用代数或几何模型解决基础问题。',
        dimensions: [
          D('concept', '概念理解', 0.30, [C('函数与代数', ['函数', '方程', '不等式', '多项式']), C('几何与三角', ['三角', '几何', '向量', '坐标'])]),
          D('method', '方法运算', 0.25, [C('代数变形', ['因式分解', '配方', '求根', '化简']), C('几何计算', ['面积', '体积', '距离', '角度'])]),
          D('reason', '推理证明', 0.20, [C('逻辑证明', ['证明', '充要条件', '反证', '归纳']), C('函数性质', ['单调性', '周期性', '分类讨论'])]),
          D('apply', '建模应用', 0.25, [C('数列与概率', ['数列', '概率', '统计']), C('应用建模', ['应用题', '建模', '最值', '优化'])]),
        ],
      },
      {
        id: 'college', name: '大学数学基础', tag: 'MATH · L2', passScore: 65,
        summary: '掌握微积分、线性代数与概率统计的基本概念和标准计算方法。',
        dimensions: [
          D('concept', '概念理解', 0.25, [C('极限与连续', ['极限', '连续', '无穷小', '间断']), C('代数结构', ['矩阵', '行列式', '向量空间', '线性方程组']), C('概率基础', ['随机变量', '概率分布', '期望', '方差'])]),
          D('method', '方法运算', 0.30, [C('微分运算', ['导数', '微分', '链式法则', '隐函数']), C('积分运算', ['积分', '不定积分', '定积分', '换元']), C('线性代数计算', ['矩阵运算', '秩', '特征值', '特征向量'])]),
          D('reason', '推理证明', 0.20, [C('分析证明', ['中值定理', '泰勒', '洛必达', '收敛']), C('线性推理', ['线性相关', '线性无关', '基', '维数'])]),
          D('apply', '建模应用', 0.25, [C('微积分应用', ['级数', '微分方程', '重积分', '曲线积分']), C('统计应用', ['参数估计', '假设检验', '贝叶斯', '回归'])]),
        ],
      },
      {
        id: 'postgrad', name: '考研 / 数理进阶', tag: 'MATH · L3', passScore: 72,
        summary: '能综合运用多元微积分、线性代数与概率统计，完成多步推理和建模计算。',
        dimensions: [
          D('concept', '概念理解', 0.20, [C('多元微积分', ['多元函数', '偏导数', '全微分', '方向导数']), C('级数与变换', ['级数', '傅里叶', '拉普拉斯']), C('结构代数', ['二次型', '正交变换', '相似矩阵'])]),
          D('method', '方法运算', 0.30, [C('综合积分', ['重积分', '曲线积分', '曲面积分', '格林公式']), C('概率计算', ['条件概率', '全概率', '大数定律', '中心极限定理']), C('方程求解', ['常微分方程', '差分方程', '级数求和'])]),
          D('reason', '推理证明', 0.25, [C('严格证明', ['一致收敛', '反函数', '隐函数定理', '严格证明']), C('综合论证', ['存在性', '唯一性', '单调有界', '构造'])]),
          D('apply', '建模应用', 0.25, [C('优化建模', ['最优化', '极值', '拉格朗日乘子', '梯度']), C('统计建模', ['极大似然', '区间估计', '假设检验', '方差分析'])]),
        ],
      },
      {
        id: 'specialist', name: '数学专业高阶', tag: 'MATH · L4', passScore: 80,
        summary: '面向数学专业高年级/研究入门：强调严格证明、抽象结构与前沿问题意识。',
        dimensions: [
          D('concept', '概念理解', 0.25, [C('实分析与测度', ['测度', '可测函数', '勒贝格', '实分析']), C('抽象代数', ['群论', '环论', '域论', '伽罗瓦', '模']), C('拓扑与几何', ['拓扑', '流形', '同调', '微分几何'])]),
          D('method', '方法运算', 0.20, [C('分析工具', ['泛函分析', '希尔伯特空间', '巴拿赫空间', '算子']), C('代数方法', ['表示论', '范畴论', '交换代数', '同调代数'])]),
          D('reason', '推理证明', 0.35, [C('形式证明', ['严格证明', '反例', '构造性证明', '公理化', '同构']), C('研究论证', ['定理', '引理', '推论', '猜想'])]),
          D('apply', '建模应用', 0.20, [C('前沿问题', ['偏微分方程', '动力系统', '数论', '复几何', '随机过程']), C('独立研究', ['论文', '研究', '前沿', '开放问题'])]),
        ],
      },
    ],
  },
  physics: {
    levels: [
      {
        id: 'highschool', name: '高中物理', tag: 'PHYS · L1', passScore: 60,
        summary: '掌握力、电、运动等基础规律，能画出受力图并分析典型物理过程。',
        dimensions: [
          D('concept', '概念规律', 0.30, [C('力学基础', ['速度', '加速度', '牛顿', '受力分析']), C('电学基础', ['电流', '电压', '电阻', '电路'])]),
          D('model', '数学建模', 0.25, [C('运动建模', ['匀变速', '位移', '自由落体', '抛体']), C('能量与动量', ['动能', '势能', '能量守恒', '动量', '冲量'])]),
          D('reason', '分析推理', 0.20, [C('过程分析', ['图像', '运动过程', '临界', '整体法', '隔离法']), C('电路推理', ['串联', '并联', '欧姆定律'])]),
          D('apply', '实验应用', 0.25, [C('实验探究', ['实验', '测量', '误差', '控制变量']), C('综合情境', ['机械波', '光学', '电场', '磁场'])]),
        ],
      },
      {
        id: 'college', name: '大学普通物理', tag: 'PHYS · L2', passScore: 65,
        summary: '用微积分和矢量方法理解经典力学、电磁学、热学与波动。',
        dimensions: [
          D('concept', '概念规律', 0.25, [C('经典力学', ['质点', '刚体', '转动', '角动量']), C('电磁学', ['静电场', '高斯定理', '恒定磁场', '电磁感应']), C('热学与波动', ['热力学', '熵', '简谐振动', '波动方程'])]),
          D('model', '数学建模', 0.25, [C('微积分建模', ['积分', '微分方程', '矢量', '张量']), C('守恒规律', ['能量守恒', '动量守恒', '麦克斯韦', '边界条件'])]),
          D('reason', '分析推理', 0.20, [C('定量推理', ['近似', '量纲分析', '对称性', '极限情形']), C('多过程分析', ['耦合', '临界', '稳定性', '比较'])]),
          D('apply', '实验应用', 0.30, [C('实验与误差', ['误差分析', '不确定度', '有效数字', '实验']), C('波动与光学', ['干涉', '衍射', '偏振', '电路'])]),
        ],
      },
      {
        id: 'advanced', name: '四大力学 / 考研进阶', tag: 'PHYS · L3', passScore: 72,
        summary: '进入理论力学、电动力学、量子力学与统计物理，强调理论推导与综合求解。',
        dimensions: [
          D('concept', '概念规律', 0.25, [C('理论力学', ['拉格朗日', '哈密顿', '正则方程', '广义坐标']), C('电动力学', ['麦克斯韦方程组', '规范', '电磁波', '势']), C('量子力学', ['波函数', '薛定谔', '算符', '本征值']), C('统计物理', ['配分函数', '系综', '玻尔兹曼', '费米', '玻色'])]),
          D('model', '数学建模', 0.30, [C('数学物理方法', ['偏微分方程', '复变', '积分变换', '格林函数']), C('场与变分', ['张量', '边界值', '变分', '哈密顿量'])]),
          D('reason', '分析推理', 0.25, [C('理论推导', ['变分原理', '对易关系', '微扰', '对称性破缺']), C('综合求解', ['近似方法', '解析解', '本征方程', '发散'])]),
          D('apply', '实验应用', 0.20, [C('研究型应用', ['多体', '相变', '量子信息', '凝聚态']), C('计算物理', ['数值', '模拟', '蒙特卡洛', '算法'])]),
        ],
      },
      {
        id: 'research', name: '物理研究与建模', tag: 'PHYS · L4', passScore: 80,
        summary: '面向物理研究入门：能提出可检验模型、评估近似边界并设计计算或实验验证。',
        dimensions: [
          D('concept', '概念规律', 0.30, [C('高等物理', ['广义相对论', '量子场论', '凝聚态物理', '粒子物理']), C('交叉前沿', ['量子信息', '软物质', '天体物理', '生物物理'])]),
          D('model', '数学建模', 0.25, [C('理论框架', ['场论', '路径积分', '重整化', '规范场']), C('数学方法', ['微分几何', '群论', '随机过程', '数值分析'])]),
          D('reason', '分析推理', 0.25, [C('第一性原理', ['第一性原理', '模型推导', '适用条件', '反例']), C('批判评估', ['文献', '综述', '可检验', '近似误差'])]),
          D('apply', '实验应用', 0.20, [C('独立研究', ['论文', '研究', '实验设计', '开放问题']), C('计算与测量', ['数值模拟', '数据分析', '精密测量', '可重复'])]),
        ],
      },
    ],
  },
  english: {
    levels: [
      {
        id: 'foundation', name: '基础英语', tag: 'ENG · L1', passScore: 60,
        summary: '具备日常交流所需的基础词汇与句型，能读懂简单短文并完成基本表达。',
        dimensions: [
          D('lexis', '词汇语法', 0.30, [C('基础词法', ['词性', '时态', '冠词', '介词', '基本句型']), C('日常词汇', ['日常', '核心词汇', '词汇', '短语'])]),
          D('reading', '阅读理解', 0.25, [C('主旨细节', ['主旨', '细节', '段落大意', '信息']), C('基础语篇', ['短文', '阅读', '阅读理解', '通知', '邮件'])]),
          D('writing', '写作表达', 0.20, [C('基础表达', ['句子', '仿写', '通知', '书信', '应用文']), C('书写准确', ['标点', '大小写', '单复数', '拼写'])]),
          D('communication', '听说译用', 0.25, [C('听说基础', ['发音', '音标', '听力', '口语', '问候']), C('情景交际', ['情景对话', '问路', '点餐', '介绍', '交流'])]),
        ],
      },
      {
        id: 'cet4', name: '大学英语四级 CET-4', tag: 'ENG · L2', passScore: 65,
        summary: '以四级能力要求为参照：核心词汇与基础语法扎实，能完成仔细阅读、信息匹配、常规写作与句子翻译。',
        dimensions: [
          D('lexis', '词汇语法', 0.25, [C('四级核心词汇', ['四级', 'CET-4', 'CET4', '四级词汇', '核心词汇', '高频词汇']), C('词根词缀与搭配', ['词根', '词缀', '固定搭配', '近义词', '同义替换']), C('基础语法', ['从句', '时态', '非谓语', '被动语态'])]),
          D('reading', '阅读理解', 0.30, [C('仔细阅读', ['仔细阅读', '定位', '细节理解', '推理判断']), C('信息匹配', ['信息匹配', '长篇阅读', '段落匹配', '主旨']), C('词汇理解', ['选词填空', '完形填空', '语境', '词性判断'])]),
          D('writing', '写作表达', 0.25, [C('常规写作', ['作文', '写作', '议论文', '应用文', '书信']), C('句子翻译', ['翻译', '汉译英', '句子翻译', '文化'])]),
          D('communication', '听说译用', 0.20, [C('四级听力', ['听力', '短篇新闻', '长对话', '听力理解']), C('口语表达', ['口语', '朗读', '口头表达', '交际'])]),
        ],
      },
      {
        id: 'cet6', name: '大学英语六级 CET-6', tag: 'ENG · L3', passScore: 72,
        summary: '以六级能力要求为参照：更高阶的词汇语义、复杂句分析、深度阅读与篇章翻译写作；评分门槛明显高于四级。',
        dimensions: [
          D('lexis', '词汇语法', 0.25, [C('六级进阶词汇', ['六级', 'CET-6', 'CET6', '六级词汇', '高级词汇']), C('熟词僻义与搭配', ['熟词僻义', '同义替换', '固定搭配', '惯用', '词语辨析']), C('复杂语法', ['长难句', '虚拟语气', '倒装', '强调句', '复杂句'])]),
          D('reading', '阅读理解', 0.30, [C('深度阅读', ['仔细阅读', '推理判断', '观点态度', '深层含义']), C('长篇信息匹配', ['长篇阅读', '信息匹配', '段落匹配', '快速阅读']), C('语境选词', ['选词填空', '语境', '词性', '篇章'])]),
          D('writing', '写作表达', 0.30, [C('议论文写作', ['议论文', '图表作文', '漫画作文', '高级句型', '论证']), C('篇章翻译', ['翻译', '汉译英', '文化', '经济', '社会发展', '段落'])]),
          D('communication', '听说译用', 0.15, [C('六级听力', ['听力', '讲座', '讲话', '长对话', '听力理解']), C('学术口语', ['口语', '讨论', '陈述', '辩论', '表达'])]),
        ],
      },
      {
        id: 'academic', name: '学术英语 / 雅思 6.5+', tag: 'ENG · L4', passScore: 78,
        summary: '面向学术场景：能读文献、辨论证、写有引用的学术段落，并进行清晰的口头报告与讨论。',
        dimensions: [
          D('lexis', '词汇语法', 0.20, [C('学术词汇', ['学术词汇', '学术英语', '术语', '领域词汇', 'AWL']), C('语篇衔接', ['衔接', '连贯', '指代', '学术表达'])]),
          D('reading', '阅读理解', 0.30, [C('文献阅读', ['文献', '论文', '综述', '研究设计', '研究方法']), C('批判阅读', ['批判性阅读', '论证评价', '证据', '作者观点', '局限性'])]),
          D('writing', '写作表达', 0.35, [C('学术写作', ['学术写作', '论文', '摘要', 'essay', '文献综述']), C('论证与引用', ['引用', '参考文献', '论证', '学术规范', '研究问题'])]),
          D('communication', '听说译用', 0.15, [C('学术交流', ['学术报告', '研讨', 'presentation', '答辩', '学术讨论']), C('学术听力', ['听力', '讲座', '笔记', '学术听力'])]),
        ],
      },
    ],
  },
  ai: {
    levels: [
      {
        id: 'literacy', name: '人工智能通识', tag: 'AI · L1', passScore: 60,
        summary: '理解人工智能基本概念、常见任务与工具，能负责任地使用生成式 AI。',
        dimensions: [
          D('theory', '基础理论', 0.35, [C('AI 基本概念', ['人工智能', '机器学习', '深度学习', '大模型']), C('学习范式', ['监督学习', '无监督学习', '强化学习', '分类', '回归'])]),
          D('modeling', '算法建模', 0.15, [C('简单模型', ['线性回归', '决策树', '聚类', '最近邻']), C('评价指标', ['准确率', '召回率', 'F1', '损失函数'])]),
          D('engineering', '工程实践', 0.20, [C('工具使用', ['Python', '编程', '数据', '可视化', '提示词']), C('应用体验', ['应用', '案例', '智能体', '检索'])]),
          D('frontier', '前沿与伦理', 0.30, [C('生成式 AI', ['大模型', '生成式', '多模态']), C('责任意识', ['伦理', '偏见', '隐私', '安全', '社会影响'])]),
        ],
      },
      {
        id: 'ml', name: '机器学习基础', tag: 'AI · L2', passScore: 68,
        summary: '掌握经典机器学习流程、概率统计基础与模型评估，能完成一次有基线、有验证的实验。',
        dimensions: [
          D('theory', '基础理论', 0.25, [C('监督学习', ['监督学习', '线性回归', '逻辑回归', '分类']), C('模型评估', ['交叉验证', '偏差', '方差', '过拟合', '正则化']), C('概率统计', ['概率', '条件概率', '贝叶斯', '期望', '方差'])]),
          D('modeling', '算法建模', 0.35, [C('特征工程', ['特征工程', '特征选择', '特征提取', '向量化']), C('经典算法', ['决策树', '随机森林', '支持向量机', 'K均值', '聚类']), C('优化基础', ['梯度下降', '损失函数', '凸优化', '目标函数'])]),
          D('engineering', '工程实践', 0.25, [C('数据实践', ['数据清洗', '数据预处理', 'Python', 'pandas', 'scikit-learn']), C('实验流程', ['训练集', '测试集', '验证集', '基线', '实验'])]),
          D('frontier', '前沿与伦理', 0.15, [C('应用认识', ['推荐系统', '自然语言处理', '计算机视觉', '强化学习']), C('责任意识', ['可解释性', '偏差', '隐私', '伦理'])]),
        ],
      },
      {
        id: 'dl', name: '深度学习进阶', tag: 'AI · L3', passScore: 74,
        summary: '理解神经网络训练机理与主流架构，能在框架中训练、调参、评估并讨论部署。',
        dimensions: [
          D('theory', '基础理论', 0.25, [C('神经网络', ['神经网络', '感知机', '反向传播', '激活函数', '多层']), C('训练原理', ['梯度', '学习率', '批归一化', 'dropout', '优化器', '过拟合'])]),
          D('modeling', '算法建模', 0.30, [C('网络结构', ['卷积', 'CNN', '循环', 'RNN', '注意力', 'Transformer']), C('训练目标', ['损失函数', '交叉熵', '正则化', '权重衰减'])]),
          D('engineering', '工程实践', 0.25, [C('框架实践', ['PyTorch', 'TensorFlow', 'GPU', '张量', '训练循环', '数据集']), C('调参与部署', ['超参数', '模型评估', '推理', '部署', '微调'])]),
          D('frontier', '前沿与伦理', 0.20, [C('生成与预训练', ['生成模型', 'Diffusion', '扩散模型', '自监督', '预训练', '大模型']), C('研究素养', ['论文', '可复现', '消融', '安全', '对齐', '幻觉'])]),
        ],
      },
      {
        id: 'research', name: 'AI 研究与工程专家', tag: 'AI · L4', passScore: 82,
        summary: '面向研究与复杂工程：能设计新方法、做可复现实验，理解大模型对齐、评估与规模化系统。',
        dimensions: [
          D('theory', '基础理论', 0.25, [C('深度学习理论', ['表示学习', '泛化理论', '优化理论', '信息瓶颈', '缩放定律']), C('前沿方向', ['强化学习', '多模态', '图神经网络', '世界模型', '智能体'])]),
          D('modeling', '算法建模', 0.25, [C('新方法设计', ['注意力机制', '对比学习', '扩散', '架构', '目标函数']), C('研究实验', ['消融实验', '基线', '对比实验', '实验设计'])]),
          D('engineering', '工程实践', 0.20, [C('大规模系统', ['分布式训练', '推理优化', '部署', 'CUDA', '系统']), C('工程闭环', ['数据飞轮', '可复现', '评测', '工程化', '开源'])]),
          D('frontier', '前沿与伦理', 0.30, [C('研究前沿', ['预训练', '对齐', '可解释性', '安全', '推理模型']), C('学术贡献', ['论文', '创新点', '局限', '未来工作', '开放问题'])]),
        ],
      },
    ],
  },
}

export const DEFAULT_ABILITY = {
  targets: { math: 'college', physics: 'college', english: 'cet4', ai: 'ml' },
  ratings: { math: {}, physics: {}, english: {}, ai: {} },
}

const SUBJECT_HINTS = {
  math: ['数学', '函数', '极限', '连续', '导数', '微分', '积分', '级数', '矩阵', '行列式', '向量', '概率', '统计', '几何', '三角', '方程', '不等式', '多项式', '线性代数', '微积分', '拓扑', '数论', '泛函', '实数', '复数', '中值定理', '特征值', '特征向量', '收敛'],
  physics: ['物理', '力学', '速度', '加速度', '牛顿', '受力', '动量', '能量', '功率', '电场', '磁场', '电流', '电压', '电阻', '电路', '热力学', '熵', '温度', '光学', '折射', '干涉', '衍射', '波动', '波函数', '量子', '原子', '相对论', '引力', '简谐', '质点', '刚体', '压强', '密度', '麦克斯韦', '薛定谔'],
  english: ['英语', 'english', '词汇', '语法', '四级', '六级', 'cet', '阅读', '完形', '翻译', '写作', '作文', '听力', '口语', '时态', '从句', '词根', '词缀', '短语', '日常交际', '语篇', '长难句'],
  ai: ['人工智能', '机器学习', '深度学习', '神经网络', 'python', '编程', '代码', '算法', '数据', '训练', '过拟合', '梯度下降', '反向传播', 'transformer', '自然语言处理', '计算机视觉', '强化学习', '大模型', '提示词', '监督学习', '聚类', '分类器', '损失函数', '特征工程', '模型评估', 'pytorch', 'tensorflow'],
}

const STRONG_TITLE = [
  ['ai', /python|人工智能|机器学习|深度学习|神经网络|大模型|pytorch|tensorflow/i],
  ['english', /英语|english|cet[- ]?[46]|四级|六级|雅思|ielts|托福|toefl|词汇|语法/i],
  ['physics', /物理|力学|电磁学|电动力学|量子力学|统计物理|热学|光学/i],
  ['math', /数学|微积分|线性代数|高等代数|概率论|数理统计|几何|复变|实变|泛函|拓扑|数论|微分方程/i],
]

export function normalizeSubject(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return undefined
  if (/^(math|mathematics|数学|数理)$/.test(raw) || /数学/.test(raw)) return 'math'
  if (/^(physics|物理)$/.test(raw) || /物理/.test(raw)) return 'physics'
  if (/^(english|英语|英文)$/.test(raw) || /英语|英文|english/.test(raw)) return 'english'
  if (/^(ai|artificial intelligence|人工智能|计算机|计算机科学)$/.test(raw) || /人工智能|机器学习|计算机|ai/.test(raw)) return 'ai'
  return undefined
}

function heuristicSubject(doc, kp) {
  const title = String(doc?.title || doc?.name || '')
  for (const [subject, pattern] of STRONG_TITLE) {
    if (pattern.test(title)) return subject
  }
  const fields = [
    [title, 4], [kp?.name || '', 3], [kp?.chapter || '', 2],
    [[...(kp?.tags || []), ...(doc?.tags || [])].join(' '), 2],
    [kp?.definition || '', 1], [kp?.why || '', 1], [doc?.summary || '', 1],
  ]
  let best = 'general'
  let bestScore = 0
  for (const [subject, hints] of Object.entries(SUBJECT_HINTS)) {
    let score = 0
    for (const [text, weight] of fields) {
      const haystack = String(text || '').toLowerCase()
      if (!haystack) continue
      for (const hint of hints) if (haystack.includes(hint.toLowerCase())) score += weight
    }
    if (score > bestScore) { best = subject; bestScore = score }
  }
  return bestScore >= 2 ? best : 'general'
}

/** Classify a document or one of its points into one of the four assessed subjects. */
export function classifyMaterial(doc, point) {
  return normalizeSubject(point?.subject) || normalizeSubject(doc?.subject) || heuristicSubject(doc, point)
}

function clampInt(value) {
  const n = Number(value)
  if (!Number.isInteger(n) || n < 0 || n > 4) return undefined
  return n
}

export function normalizeAbility(input) {
  const source = input && typeof input === 'object' ? input : {}
  const targets = { ...DEFAULT_ABILITY.targets }
  for (const subject of SUBJECT_META) {
    const wanted = source.targets?.[subject.id]
    if (RUBRICS[subject.id].levels.some((level) => level.id === wanted)) targets[subject.id] = wanted
  }
  const ratings = { math: {}, physics: {}, english: {}, ai: {} }
  for (const [subject, values] of Object.entries(source.ratings || {})) {
    if (!ratings[subject] || !values || typeof values !== 'object') continue
    for (const dimId of Object.keys(dimensionNames[subject])) {
      const value = clampInt(values[dimId])
      if (value !== undefined) ratings[subject][dimId] = value
    }
  }
  return { targets, ratings }
}

export function setAbilityTarget(ability, subject, levelId) {
  if (!RUBRICS[subject]) throw new Error('未知的评估学科。')
  if (!RUBRICS[subject].levels.some((level) => level.id === levelId)) throw new Error('所选目标级别不属于该学科。')
  return { ...ability, targets: { ...ability.targets, [subject]: levelId } }
}

export function setAbilityRating(ability, subject, values) {
  if (!RUBRICS[subject]) throw new Error('未知的评估学科。')
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('自评数据格式不正确。')
  const next = { ...(ability.ratings?.[subject] || {}) }
  let changed = 0
  for (const [dimId, raw] of Object.entries(values)) {
    if (!Object.prototype.hasOwnProperty.call(dimensionNames[subject], dimId)) throw new Error('未知的评估维度。')
    const value = clampInt(raw)
    if (value === undefined) throw new Error('自评等级必须是 0–4 的整数。')
    next[dimId] = value
    changed += 1
  }
  if (!changed) throw new Error('没有收到自评数据。')
  return { ...ability, ratings: { ...ability.ratings, [subject]: next } }
}

function pointText(point) {
  return [
    point?.name,
    point?.chapter,
    point?.branch,
    point?.unitId,
    point?.definition,
    point?.why,
    point?.keyFormula,
    ...(Array.isArray(point?.derivation) ? point.derivation : []),
    ...(point?.tags || []),
    ...(point?.catalogKeywords || []),
  ].filter(Boolean).join(' ').toLowerCase()
}

function gradeFor(score, passScore, evidence, evidenceSufficient) {
  if (!evidence) return { key: 'empty', label: '等待学习证据' }
  if (!evidenceSufficient) return { key: 'limited', label: '证据尚少' }
  if (score >= passScore) return { key: 'achieved', label: '已达到目标档位' }
  if (score >= passScore * 0.8) return { key: 'near', label: '接近目标档位' }
  return { key: 'building', label: '基础积累中' }
}

/**
 * Compute target-specific readiness from graded practice evidence only.
 * Imported coverage is reported as a study map, never as a score contribution.
 * Dimension score is 100 × Wilson 95% lower bound of first-attempt accuracy,
 * not raw accuracy. The weighted total is then multiplied by a knowledge-point
 * breadth factor. Few correct basic questions therefore cannot earn a high
 * subject score or an achieved grade. No attempts means zero evidence.
 * @param {{documents?: any[], ability?: any, attempts?: any[]}} state
 */
export function buildAbilityReport(state) {
  const ability = normalizeAbility(state?.ability)
  const documents = Array.isArray(state?.documents) ? state.documents : []
  const attempts = Array.isArray(state?.attempts) ? state.attempts : []
  // Retrying a question is good practice, but only the first genuine response
  // is evidence of ability. Keep the earliest record for each source question.
  const firstByQuestion = new Map()
  for (const item of [...attempts].reverse()) {
    if (!item || item.correct === undefined) continue
    const key = item.docId && item.questionId ? `${item.docId}::${item.questionId}` : String(item.id || '')
    if (!key) continue
    const old = firstByQuestion.get(key)
    if (!old) {
      firstByQuestion.set(key, item)
      continue
    }
    const oldTime = Date.parse(old.at || '')
    const newTime = Date.parse(item.at || '')
    if (Number.isFinite(oldTime) && Number.isFinite(newTime) && newTime < oldTime) firstByQuestion.set(key, item)
  }
  const scoredAttempts = [...firstByQuestion.values()]
  const subjects = []
  for (const meta of SUBJECT_META) {
    const rubric = RUBRICS[meta.id]
    const levelIndex = Math.max(0, rubric.levels.findIndex((item) => item.id === ability.targets[meta.id]))
    const level = rubric.levels[levelIndex] || rubric.levels[0]
    const relevantPoints = []
    const relevantDocs = new Set()
    const keyToPoint = new Map()
    for (const doc of documents) {
      for (const point of doc.points || []) {
        if (classifyMaterial(doc, point) !== meta.id) continue
        const key = `${doc.id}::${point.id}`
        const candidate = { ...point, _practiceKey: key }
        relevantPoints.push(candidate)
        relevantDocs.add(doc)
        keyToPoint.set(key, candidate)
      }
    }
    const subjectAttempts = scoredAttempts.filter((item) =>
      item.subject === meta.id && keyToPoint.has(item.pointKey)
    )
    const subjectRatings = ability.ratings?.[meta.id] || {}
    let conservativeWeightedTotal = 0
    let rawWeightedTotal = 0
    let ratedDimensions = 0
    const dimensions = level.dimensions.map((def) => {
      const missingClusters = []
      const matchedClusters = []
      const matchedPointKeys = new Set()
      for (const cluster of def.clusters) {
        const hits = relevantPoints.filter((candidate) => {
          const text = pointText(candidate)
          return cluster.words.some((word) => text.includes(String(word).toLowerCase()))
        })
        if (hits.length) {
          matchedClusters.push(cluster.label)
          for (const hit of hits) matchedPointKeys.add(hit._practiceKey)
        } else missingClusters.push(cluster.label)
      }
      const coverage = def.clusters.length ? matchedClusters.length / def.clusters.length : 0
      const selfValue = subjectRatings[def.id]
      if (selfValue !== undefined) ratedDimensions += 1
      // Credit the answer only to the question's primary dimension.  Older
      // attempts without an explicit tag are treated as concept/theory evidence
      // so that loading historical data can never fan one answer across all
      // four dimensions.
      const fallbackDimension = RUBRICS[meta.id].levels[0].dimensions[0].id
      const related = subjectAttempts.filter((item) => {
        const dims = Array.isArray(item.dimensionIds) && item.dimensionIds.length
          ? item.dimensionIds
          : [fallbackDimension]
        return dims.includes(def.id)
      })
      const total = related.length
      const correct = related.filter((item) => item.correct === true).length
      const accuracy = total ? correct / total : 0
      const lowerBound = wilsonLowerBound(correct, total)
      const masterySource = total ? 'practice' : 'none'
      const score = total ? Math.round(100 * lowerBound) : 0
      const dimensionPoints = new Set(related.map((item) => item.pointKey).filter(Boolean))
      conservativeWeightedTotal += 100 * lowerBound * def.weight
      rawWeightedTotal += 100 * accuracy * def.weight
      return {
        id: def.id, name: def.name, weight: def.weight,
        clusters: def.clusters.map((cluster) => cluster.label),
        matchedClusters, missingClusters, matchedPoints: matchedPointKeys.size,
        coverage: Math.round(coverage * 100),
        selfRating: selfValue === undefined ? null : selfValue,
        attempts: total, correct,
        accuracy: Math.round(accuracy * 100), mastery: Math.round(accuracy * 100),
        masterySource, score,
        lowerBound: Math.round(lowerBound * 1000) / 10,
        evidencePointCount: dimensionPoints.size,
        evidencePoints: [...new Set(related.map((item) => item.pointName).filter(Boolean))].slice(0, 8),
      }
    })
    const hasEvidence = subjectAttempts.length > 0
    const evidencePointCount = new Set(subjectAttempts.map((item) => item.pointKey).filter(Boolean)).size
    const breadthTarget = EVIDENCE_BREADTH_TARGETS[Math.min(levelIndex, EVIDENCE_BREADTH_TARGETS.length - 1)]
    const breadthFactor = hasEvidence ? Math.min(1, Math.sqrt(evidencePointCount / breadthTarget)) : 0
    const score = hasEvidence
      ? Math.max(0, Math.min(100, Math.round(conservativeWeightedTotal * breadthFactor)))
      : 0
    const evidenceSufficient = hasEvidence && subjectAttempts.length >= breadthTarget && evidencePointCount >= breadthTarget
    const grade = gradeFor(score, level.passScore, hasEvidence, evidenceSufficient)
    const strongest = [...dimensions].sort((a, b) => b.score - a.score)[0]
    const weakest = [...dimensions].sort((a, b) => a.score - b.score)[0]
    const correctCount = subjectAttempts.filter((item) => item.correct === true).length
    subjects.push({
      ...meta, score, passScore: level.passScore, gapToPass: hasEvidence ? Math.max(0, level.passScore - score) : level.passScore,
      rawScore: hasEvidence ? Math.round(rawWeightedTotal) : 0,
      lowerBoundScore: hasEvidence ? Math.round(conservativeWeightedTotal) : 0,
      breadthTarget, breadthFactor: Math.round(breadthFactor * 100), evidenceSufficient,
      grade, levelId: level.id, levelName: level.name, levelTag: level.tag, levelSummary: level.summary,
      levels: rubric.levels.map((item) => ({ id: item.id, name: item.name, tag: item.tag, passScore: item.passScore, summary: item.summary })),
      dimensionNames: dimensions.map((item) => ({ id: item.id, name: item.name })),
      pointCount: relevantPoints.length,
      matchedPointCount: [...new Set(dimensions.flatMap((d) => d.evidencePoints))].length,
      documentCount: relevantDocs.size,
      documentTitles: [...relevantDocs].map((doc) => doc.title || doc.name).filter(Boolean).slice(0, 6),
      ratedDimensions,
      selfRatings: Object.fromEntries(dimensions.map((item) => [item.id, item.selfRating])),
      attemptCount: subjectAttempts.length, correctCount,
      accuracy: subjectAttempts.length ? Math.round(correctCount / subjectAttempts.length * 100) : 0,
      evidencePointCount,
      dimensions, strongest: hasEvidence ? strongest?.id || '' : '', weakest: hasEvidence ? weakest?.id || '' : '',
    })
  }
  const averageScore = Math.round(subjects.reduce((sum, item) => sum + item.score, 0) / subjects.length)
  return {
    rubricVersion: RUBRIC_VERSION, scale: 'conservative-practice-evidence',
    disclaimer: '本报告只采用你在插件内完成的练习题首次作答；资料和知识点数量不计入分数，自评只作学习反思。维度分采用首次正确率的 Wilson 95% 置信下界，总分再按已答知识点覆盖面折减；答对少量基础题只代表局部证据，不等于目标档位达标。它不是任何官方考试成绩或心理测量结论。',
    overall: {
      averageScore,
      achievedCount: subjects.filter((item) => item.attemptCount > 0 && item.score >= item.passScore).length,
      evidencePointCount: subjects.reduce((sum, item) => sum + item.evidencePointCount, 0),
      documentedSubjects: subjects.filter((item) => item.pointCount > 0).length,
      evidenceSubjectCount: subjects.filter((item) => item.attemptCount > 0).length,
      attemptCount: subjects.reduce((sum, item) => sum + item.attemptCount, 0),
      correctCount: subjects.reduce((sum, item) => sum + item.correctCount, 0),
    },
    subjects,
  }
}
