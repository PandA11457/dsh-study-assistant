// Encyclopedia-style knowledge atlas.
//
// The catalog is deliberately fixed in code, not generated from each upload.
// It defines large academic branches (for example: calculus / number theory /
// graph theory) and section-sized canonical units. Extraction maps a source to
// these stable units instead of splitting every sentence into a tiny "concept".

export const CATALOG_VERSION = '2026.12.encyclopedia.3'

const U = (id, name, keywords = [], aliases = [], chapter = '') => ({ id, name, keywords, aliases, ...(chapter ? { chapter } : {}) })
const B = (id, name, description, units) => ({ id, name, description, units })

const math = {
  id: 'math',
  name: '数学',
  latin: 'MATHEMATICA',
  branches: [
    B('math.foundations', '数学基础', '集合、逻辑、证明与实数基础', [
      U('math.foundations.logic', '集合、逻辑与证明方法', ['集合', '逻辑', '证明', '反证', '归纳']),
      U('math.foundations.reals', '实数、序与完备性', ['实数', '完备性', '上确界', '区间套']),
      U('math.foundations.relations', '映射、关系与基数', ['映射', '关系', '基数', '可数']),
    ]),
    B('math.calculus', '微积分', '极限、微分、积分、级数与多元分析', [
      U('math.calculus.limits', '极限、连续与实数完备性', ['极限', '连续', '无穷小', '间断', '一致连续']),
      U('math.calculus.derivative', '导数、微分与中值定理', ['导数', '微分', '链式法则', '隐函数', '中值定理', '泰勒', '洛必达']),
      U('math.calculus.integral', '不定积分、定积分及应用', ['积分', '不定积分', '定积分', '换元', '分部积分']),
      U('math.calculus.series.numeric', '常数项级数的概念与基本性质', ['常数项级数', '部分和', '级数收敛', '收敛的必要条件', '柯西审敛原理', '级数的性质'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.series.positive', '正项级数的审敛法', ['正项级数', '比较审敛法', '比值审敛法', '根值审敛法', 'p级数', '达朗贝尔', '柯西'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.series.alternating', '交错级数与任意项级数', ['交错级数', '莱布尼茨', '绝对收敛', '条件收敛', '任意项级数'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.series.function', '函数项级数及其收敛域', ['函数项级数', '函数列', '收敛点', '收敛域', '一致收敛', '和函数'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.series.power', '幂级数及其收敛性', ['幂级数', '收敛半径', '收敛区间', '收敛域', '阿贝尔定理', '和函数', '幂级数运算'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.series.taylor', '函数展开为幂级数', ['泰勒级数', '麦克劳林级数', '函数展开', '逐项求导', '逐项积分', '展开式'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.series.applications', '幂级数的近似计算与欧拉公式', ['幂级数应用', '近似计算', '欧拉公式', '级数求和', '误差估计'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.improper', '反常积分审敛法与Γ函数', ['反常积分', '无穷积分', '瑕积分', 'Γ函数', '伽马函数', '审敛法'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.series.fourier', '傅里叶级数：系数、正弦余弦与复数形式', ['傅里叶级数', '傅里叶系数', '狄利克雷定理', '正弦级数', '余弦级数', '复数形式', '周期延拓', '和函数'], [], '数学 / 第6章 无穷级数'),
      U('math.calculus.multivariable', '多元函数的概念、极限与连续', ['多元函数', '重极限', '多元连续', '多元函数的定义域', '有界闭区域', '最大最小值定理'], [], '数学 / 第8章 多元微分'),
      U('math.calculus.multivariable.differential', '偏导数、高阶偏导数与全微分', ['偏导数', '全微分', '高阶偏导数', '偏导数的几何意义', '方向导数', '可微', '隐函数存在定理', '多元函数微分'], [], '数学 / 第8章 多元微分'),
      U('math.calculus.multivariable.chain', '复合函数与隐函数的微分法', ['复合函数求导', '链式法则', '隐函数求导', '隐函数组', '雅可比行列式', '全微分形式不变性'], [], '数学 / 第8章 多元微分'),
      U('math.calculus.multivariable.geometry', '多元微分学的几何应用', ['空间曲线的切线与法平面', '曲面的切平面与法线', '梯度', '方向导数', '曲面的法向量'], [], '数学 / 第8章 多元微分'),
      U('math.calculus.multivariable.extrema', '多元函数极值、条件极值与最值', ['无条件极值', '条件极值', '拉格朗日乘数法', '最大值最小值', '多元函数极值'], [], '数学 / 第8章 多元微分'),
      U('math.calculus.integrals.double', '二重积分的概念、性质与计算', ['二重积分', '二重积分计算', '极坐标', '直角坐标', '累次积分', '重积分的性质'], [], '数学 / 第9章 重积分'),
      U('math.calculus.integrals.triple', '三重积分的概念与计算', ['三重积分', '柱面坐标', '球面坐标', '三重积分计算', '变量代换'], [], '数学 / 第9章 重积分'),
      U('math.calculus.integrals.applications', '重积分的几何与物理应用', ['曲面面积', '平面图形面积', '空间曲面面积', '质心', '重心', '转动惯量', '引力', '重积分应用'], [], '数学 / 第9章 重积分'),
      U('math.calculus.line.first', '第一类曲线积分（对弧长）', ['第一类曲线积分', '对弧长的曲线积分', '弧长曲线积分'], [], '数学 / 第10章 曲线曲面积分'),
      U('math.calculus.line.second', '第二类曲线积分（对坐标）', ['第二类曲线积分', '对坐标的曲线积分', '有向曲线积分'], [], '数学 / 第10章 曲线曲面积分'),
      U('math.calculus.green', '格林公式、平面曲线积分与路径无关', ['格林公式', '平面曲线积分', '路径无关', '原函数', '闭曲线积分'], [], '数学 / 第10章 曲线曲面积分'),
      U('math.calculus.surface.first', '第一类曲面积分（对面积）', ['第一类曲面积分', '对面积的曲面积分', '面积曲面积分'], [], '数学 / 第10章 曲线曲面积分'),
      U('math.calculus.surface.second', '第二类曲面积分（对坐标）', ['第二类曲面积分', '对坐标的曲面积分', '有向曲面', '曲面积分'], [], '数学 / 第10章 曲线曲面积分'),
      U('math.calculus.vector', '高斯公式与斯托克斯公式', ['高斯公式', '斯托克斯公式', '通量', '环流量', '散度定理', '旋度定理'], [], '数学 / 第10章 曲线曲面积分'),
      U('math.calculus.field', '向量场与场论：梯度、散度、旋度', ['向量场', '数量场', '场论', '散度', '旋度', '梯度', '有势场', '无源场', '调和场', '保守场'], [], '数学 / 第10章 曲线曲面积分'),
      U('math.calculus.ode', '常微分方程与动力系统', ['常微分方程', '微分方程', '差分方程', '稳定性']),
    ]),
    B('math.algebra', '线性代数', '矩阵、线性空间、特征值、内积与二次型', [
      U('math.algebra.systems', '线性方程组与矩阵', ['线性方程组', '矩阵', '矩阵运算', '初等变换']),
      U('math.algebra.determinant', '行列式、秩与矩阵分解', ['行列式', '秩', '逆矩阵', '矩阵分解']),
      U('math.algebra.spaces', '向量空间与线性变换', ['向量空间', '线性变换', '线性相关', '线性无关', '基', '维数']),
      U('math.algebra.eigen', '特征值、对角化与二次型', ['特征值', '特征向量', '对角化', '二次型', '相似矩阵', '正交变换']),
      U('math.algebra.inner', '内积空间与正交变换', ['内积', '正交', '最小二乘', '二次型']),
    ]),
    B('math.number', '数论', '整数的结构、同余、素数与数论进阶', [
      U('math.number.divisibility', '整除、最大公因数与算术基本定理', ['整除', '素因数', '最大公因数', '算术基本定理', '欧几里得算法']),
      U('math.number.congruence', '同余、剩余系与一次同余方程', ['同余', '模运算', '剩余系', '同余方程', '裴蜀定理']),
      U('math.number.crt', '中国剩余定理与高次同余方程', ['中国剩余定理', '同余方程', '原根', '阶']),
      U('math.number.residues', '二次剩余与二次互反律', ['二次剩余', '勒让德符号', '二次互反律']),
      U('math.number.analytic', '算术函数、狄利克雷卷积与解析数论基础', ['数论函数', '狄利克雷', '素数定理', '解析数论', '黎曼ζ']),
      U('math.number.algebraic', '代数数域、代数整数与数论应用', ['代数数论', '代数数', '数域', '数论的应用']),
    ]),
    B('math.graph', '图论', '图的结构、遍历、连通性、着色与网络算法', [
      U('math.graph.basics', '图的基本概念、路径与连通性', ['图论', '顶点', '边', '连通', '路径', '二部图', '邻接矩阵']),
      U('math.graph.trees', '树、生成树与最小生成树', ['树', '生成树', '最小生成树', '并查集']),
      U('math.graph.euler', '欧拉图、哈密顿图与旅行商问题', ['欧拉图', '欧拉回路', '哈密顿图', '旅行商']),
      U('math.graph.planar', '平面图、图着色与四色问题', ['平面图', '图着色', '色数', '四色定理']),
      U('math.graph.matching', '匹配、覆盖与网络流', ['匹配', '最大流', '最小割', '网络流', '覆盖']),
      U('math.graph.spectral', '谱图论、随机图与网络模型', ['谱图论', '随机图', '拉普拉斯矩阵']),
    ]),
    B('math.probability', '概率论', '概率空间、随机变量、极限定理与随机过程', [
      U('math.prob.basics', '概率空间、条件概率与独立性', ['概率', '条件概率', '全概率', '贝叶斯', '独立']),
      U('math.prob.variables', '随机变量、分布函数与常见分布', ['随机变量', '概率分布', '期望', '方差', '正态分布']),
      U('math.prob.moments', '数字特征、母函数与特征函数', ['期望', '方差', '协方差', '特征函数', '母函数']),
      U('math.prob.limits', '大数定律与中心极限定理', ['大数定律', '中心极限定理', '依概率收敛']),
      U('math.prob.processes', '随机过程、马尔可夫链与布朗运动', ['随机过程', '马尔可夫链', '泊松过程', '布朗运动']),
    ]),
    B('math.statistics', '数理统计', '估计、检验、回归与多元统计', [
      U('math.stat.sampling', '统计量、抽样分布与充分统计量', ['统计量', '抽样分布', '卡方分布', 't分布']),
      U('math.stat.estimation', '参数估计：点估计与区间估计', ['参数估计', '极大似然', '矩估计', '区间估计', '置信区间']),
      U('math.stat.testing', '假设检验、功效与拟合优度', ['假设检验', '显著性', 'p值', '功效', '拟合优度']),
      U('math.stat.regression', '回归分析与方差分析', ['回归', '最小二乘', '方差分析', '线性模型']),
      U('math.stat.bayes', '贝叶斯统计与多元统计初步', ['贝叶斯', '后验', '多元统计', '主成分']),
    ]),
    B('math.geometry', '几何与拓扑', '解析几何、微分几何、拓扑与流形', [
      U('math.geometry.analytic', '解析几何与射影几何基础', ['解析几何', '射影几何', '坐标变换']),
      U('math.geometry.vector', '向量代数：向量运算、数量积与向量积', ['向量代数', '向量的运算', '向量的线性运算', '数量积', '向量积', '混合积', '方向余弦'], [], '数学 / 第7章 向量与空间几何'),
      U('math.geometry.spaces', '空间直角坐标、平面与直线', ['空间直角坐标', '空间平面', '空间直线', '平面方程', '直线方程', '距离与夹角'], [], '数学 / 第7章 向量与空间几何'),
      U('math.geometry.surfaces', '空间曲面、曲线及其方程', ['空间曲面', '旋转曲面', '柱面', '二次曲面', '空间曲线', '参数方程', '投影曲线'], [], '数学 / 第7章 向量与空间几何'),
      U('math.geometry.differential', '微分几何：曲线、曲面与流形', ['微分几何', '曲率', '测地线', '流形']),
      U('math.geometry.topology', '点集拓扑：连续、连通与紧致', ['拓扑', '开集', '紧致', '连通', '同胚']),
      U('math.geometry.algebraic', '代数拓扑：基本群、覆盖空间与同调', ['基本群', '同调', '同伦', '覆盖空间']),
      U('math.geometry.discrete', '凸几何、离散几何与几何变换', ['凸集', '多面体', '几何变换', '对称']),
    ]),
    B('math.algebraic', '抽象代数', '群、环、域、模、表示与范畴', [
      U('math.abstract.groups', '群、子群、商群与群作用', ['群论', '群', '子群', '正规子群', '同态']),
      U('math.abstract.rings', '环、理想、多项式环与唯一分解', ['环论', '环', '理想', '多项式', '整环']),
      U('math.abstract.fields', '域扩张、有限域与伽罗瓦理论', ['域论', '域扩张', '伽罗瓦', '有限域']),
      U('math.abstract.modules', '模论、线性表示与范畴论基础', ['模', '表示论', '范畴论', '同调代数']),
    ]),
    B('math.discrete', '离散数学与组合', '计数、递推、数理逻辑与计算理论', [
      U('math.discrete.counting', '组合计数、容斥原理与生成函数', ['计数', '排列组合', '容斥', '生成函数', '组合恒等式']),
      U('math.discrete.recurrence', '递推关系、母函数与组合结构', ['递推', '斐波那契', '生成函数', '组合结构']),
      U('math.discrete.logic', '命题逻辑、谓词逻辑与证明演算', ['命题逻辑', '谓词逻辑', '真值', '推理规则', '可满足性']),
      U('math.discrete.order', '关系、偏序、格与布尔代数', ['关系', '偏序', '格', '布尔代数', '等价关系']),
      U('math.discrete.automata', '自动机、形式语言与可计算性', ['自动机', '形式语言', '图灵机', '可判定']),
    ]),
    B('math.optimization', '运筹与优化', '线性规划、凸优化、组合优化与最优控制', [
      U('math.optimization.lp', '线性规划、单纯形法与对偶理论', ['线性规划', '单纯形', '对偶', '灵敏度']),
      U('math.optimization.nonlinear', '非线性规划与凸优化', ['凸优化', '最优性条件', '拉格朗日乘子', 'KKT', '梯度下降']),
      U('math.optimization.dp', '动态规划、整数规划与组合优化', ['动态规划', '整数规划', '分支定界', '背包']),
      U('math.optimization.network', '图与网络优化、排队论初步', ['网络流', '最短路', '最小费用流', '排队论']),
      U('math.optimization.control', '变分法与最优控制', ['变分法', '欧拉-拉格朗日方程', '最优控制', '庞特里亚金']),
    ]),
    B('math.advanced', '实分析、复分析与泛函分析', '测度、复变函数与无穷维分析', [
      U('math.advanced.measure', '测度论、勒贝格积分与收敛定理', ['测度', '可测函数', '勒贝格', '实分析', '控制收敛']),
      U('math.advanced.complex', '复变函数、解析延拓与留数', ['复变', '解析函数', '柯西积分', '留数', '共形映射']),
      U('math.advanced.functional', '赋范空间、希尔伯特空间与算子', ['泛函分析', '希尔伯特空间', '巴拿赫空间', '算子', '谱']),
    ]),
  ],
}

const physics = {
  id: 'physics',
  name: '物理',
  latin: 'PHYSICA',
  branches: [
    B('physics.mechanics', '力学', '运动学、牛顿力学、守恒律、刚体、振动与流体', [
      U('physics.mechanics.kinematics', '质点运动学、抛体与圆周运动', ['质点', '运动学', '速度', '加速度', '抛体', '圆周运动']),
      U('physics.mechanics.newton', '牛顿运动定律与受力分析', ['牛顿', '受力分析', '隔离法', '摩擦力']),
      U('physics.mechanics.conservation', '动量、冲量、功与能量守恒', ['动量', '冲量', '动能', '势能', '能量守恒', '动量守恒']),
      U('physics.mechanics.rigid', '刚体定轴转动与角动量', ['刚体', '转动', '角动量', '转动惯量', '力矩']),
      U('physics.mechanics.oscillation', '简谐振动、阻尼振动与受迫振动', ['简谐振动', '振动', '共振', '阻尼']),
      U('physics.mechanics.analytic', '分析力学：拉格朗日与哈密顿体系', ['拉格朗日', '哈密顿', '正则方程', '广义坐标', '变分原理']),
      U('physics.mechanics.fluid', '连续介质与流体力学基础', ['流体', '连续介质', '伯努利', '黏性']),
    ]),
    B('physics.thermal', '热学与统计物理', '热力学定律、统计分布、系综与相变', [
      U('physics.thermal.firstlaw', '热力学第一定律、热容与热力学过程', ['热力学第一定律', '热容', '功', '热量', '内能']),
      U('physics.thermal.secondlaw', '热力学第二定律、熵与热力学势', ['热力学第二定律', '熵', '自由能', '可逆过程']),
      U('physics.thermal.kinetic', '气体动理论、麦克斯韦分布与输运', ['气体动理论', '理想气体', '麦克斯韦速率分布', '平均自由程']),
      U('physics.thermal.ensemble', '统计系综、配分函数与量子统计', ['配分函数', '系综', '玻尔兹曼分布', '费米分布', '玻色分布']),
      U('physics.thermal.phase', '相变、临界现象与统计场论初步', ['相变', '临界', '伊辛模型', '重整化群']),
    ]),
    B('physics.electromagnetism', '电磁学', '静电场、稳恒磁场、电磁感应与电磁波', [
      U('physics.em.electrostatics', '静电场、库仑定律、高斯定理与电势', ['静电场', '库仑定律', '电场强度', '高斯定理', '电势']),
      U('physics.em.dielectrics', '导体、电介质与电容', ['导体', '电介质', '电容', '极化']),
      U('physics.em.magnetostatics', '恒定电流、磁场与安培环路定理', ['恒定磁场', '电流', '安培力', '洛伦兹力', '安培环路定理']),
      U('physics.em.induction', '电磁感应、电感与麦克斯韦方程组', ['电磁感应', '法拉第定律', '电感', '麦克斯韦方程组', '位移电流']),
      U('physics.em.waves', '电磁波、介质响应与电磁能流', ['电磁波', '坡印廷矢量', '介质', '色散']),
      U('physics.em.circuits', '直流与交流电路、谐振与暂态过程', ['电路', '欧姆定律', '串联', '并联', '谐振', '暂态']),
    ]),
    B('physics.optics', '光学', '几何光学、干涉、衍射、偏振与激光', [
      U('physics.optics.geometric', '几何光学、折射、反射与成像', ['几何光学', '折射', '反射', '透镜', '成像']),
      U('physics.optics.interference', '光的干涉、光程差与薄膜干涉', ['干涉', '光程差', '杨氏双缝', '薄膜']),
      U('physics.optics.diffraction', '光的衍射、光栅与分辨本领', ['衍射', '单缝', '光栅', '分辨本领']),
      U('physics.optics.polarization', '偏振、双折射与晶体光学', ['偏振', '马吕斯定律', '双折射', '波片']),
      U('physics.optics.quantum', '光子、激光与量子光学基础', ['光子', '激光', '量子光学', '光电效应']),
    ]),
    B('physics.waves', '波动与声学', '机械波、驻波、声波与波动方程', [
      U('physics.waves.mechanical', '机械波、波动方程与波的能量', ['机械波', '波动方程', '波速', '波长', '简谐波']),
      U('physics.waves.superposition', '波的叠加、干涉、驻波与多普勒效应', ['波的叠加', '驻波', '多普勒效应', '波的干涉']),
      U('physics.waves.acoustics', '声波、声压、共鸣与声学测量', ['声波', '声压', '共鸣', '声强']),
    ]),
    B('physics.relativity', '相对论与宇宙学', '狭义相对论、广义相对论与宇宙模型', [
      U('physics.relativity.special', '狭义相对论、洛伦兹变换与质能关系', ['狭义相对论', '洛伦兹变换', '时间膨胀', '质能方程']),
      U('physics.relativity.general', '广义相对论、等效原理与弯曲时空', ['广义相对论', '等效原理', '时空弯曲', '引力波']),
      U('physics.relativity.cosmology', '宇宙学、膨胀宇宙与暗物质暗能量', ['宇宙学', '哈勃定律', '暗物质', '暗能量']),
    ]),
    B('physics.quantum', '量子力学', '波函数、薛定谔方程、算符、微扰与散射', [
      U('physics.quantum.wavefunction', '波函数、薛定谔方程与概率诠释', ['波函数', '薛定谔', '概率密度的', '不确定关系']),
      U('physics.quantum.states', '一维势场、谐振子与势垒隧穿', ['一维定态', '无限深势阱', '谐振子', '势垒', '隧穿']),
      U('physics.quantum.operators', '量子算符、本征值、对易关系与表象', ['算符', '本征值', '对易关系', '表象']),
      U('physics.quantum.angular', '角动量、自旋与全同粒子', ['角动量', '自旋', '全同粒子', '泡利原理']),
      U('physics.quantum.approximation', '定态微扰、变分法与近似方法', ['微扰', '变分法', '近似方法', 'WKB']),
      U('physics.quantum.scattering', '散射理论、截面与分波法', ['散射', '散射截面', '分波']),
    ]),
    B('physics.atomic', '原子与分子物理', '原子结构、能级光谱与分子键', [
      U('physics.atomic.structure', '原子结构、玻尔模型与氢原子能级', ['原子结构', '玻尔模型', '氢原子', '能级']),
      U('physics.atomic.spectra', '光谱、精细结构与原子跃迁', ['光谱', '精细结构', '跃迁', '选择定则']),
      U('physics.atomic.molecules', '分子结构、化学键与分子光谱', ['分子结构', '化学键', '分子光谱', '转动振动']),
    ]),
    B('physics.condensed', '凝聚态物理', '晶体、能带、输运、磁性与超导', [
      U('physics.condensed.crystal', '晶体结构、倒格与晶格振动', ['晶体', '晶格', '声子', '倒格']),
      U('physics.condensed.band', '能带理论、费米面与电子输运', ['能带', '费米面', '电子输运', '布洛赫']),
      U('physics.condensed.magnetism', '磁性、超导与拓扑物态', ['磁性', '超导', '拓扑物态', '迈斯纳']),
      U('physics.condensed.semiconductor', '半导体物理与 p-n 结', ['半导体', 'p-n结', '载流子', '掺杂']),
    ]),
    B('physics.nuclear', '核物理与粒子物理', '原子核、衰变、基本粒子与标准模型', [
      U('physics.nuclear.structure', '原子核结构、结合能与放射性衰变', ['原子核', '结合能', '放射性衰变', '半衰期']),
      U('physics.nuclear.reactions', '核反应、裂变、聚变与核能', ['核反应', '裂变', '聚变', '核能']),
      U('physics.nuclear.particles', '基本粒子、对称性与标准模型', ['基本粒子', '标准模型', '夸克', '规范场']),
    ]),
    B('physics.methods', '物理实验与计算方法', '量纲、误差、实验设计与计算物理', [
      U('physics.methods.dimensions', '量纲分析、有效数字与误差传播', ['量纲分析', '有效数字', '误差', '不确定度']),
      U('physics.methods.experiment', '物理实验设计、测量与数据处理', ['实验', '测量', '数据处理', '控制变量']),
      U('physics.methods.computational', '计算物理、数值模拟与蒙特卡洛', ['计算物理', '数值', '模拟', '蒙特卡洛']),
    ]),
  ],
}

const english = {
  id: 'english',
  name: '英语',
  latin: 'LINGUA',
  branches: [
    B('english.phonetics', '语音与拼写', '音标、音系、重音、语调与拼读', [
      U('english.phonetics.ipa', '英语音标、元音辅音与发音部位', ['音标', '元音', '辅音', '发音', '连读']),
      U('english.phonetics.prosody', '重音、节奏与语调', ['重音', '语调', '节奏', '弱读']),
      U('english.phonetics.spelling', '拼读规则与常见拼写模式', ['拼写', '拼读', '字母组合', '大小写']),
    ]),
    B('english.lexis', '词汇与构词', '词义、词根词缀、搭配与词汇辨析', [
      U('english.lexis.core', '核心词汇、高频词汇与主题词群', ['核心词汇', '高频词汇', '四级词汇', '六级词汇', '主题词汇']),
      U('english.lexis.morphology', '词根词缀、派生与复合构词', ['词根', '词缀', '派生词', '复合词', '构词法']),
      U('english.lexis.collocation', '固定搭配、短语动词与语块', ['固定搭配', '短语动词', '语块', '习惯用法']),
      U('english.lexis.synonymy', '近义词辨析、熟词僻义与语义关系', ['近义词', '同义替换', '熟词僻义', '词语辨析', '反义']),
    ]),
    B('english.grammar', '语法与句法', '时态、从句、非谓语、特殊句式与语篇语法', [
      U('english.grammar.tense', '时态、体貌与被动语态', ['时态', '完成时', '进行时', '被动语态', '一般现在时']),
      U('english.grammar.nonfinite', '非谓语动词与动词句型', ['非谓语', '不定式', '动名词', '分词', '虚拟语气']),
      U('english.grammar.clauses', '从句、连接词与复杂句', ['从句', '定语从句', '名词性从句', '状语从句', '复杂句']),
      U('english.grammar.special', '虚拟语气、倒装、强调与省略', ['虚拟语气', '倒装', '强调句', '省略', '主谓一致']),
      U('english.grammar.syntax', '句子成分、长难句分析与篇章语法', ['句子成分', '长难句', '语篇语法', '衔接']),
    ]),
    B('english.reading', '语篇与阅读', '主旨、细节、推理、态度、信息匹配与学术阅读', [
      U('english.reading.mainidea', '主旨大意、段落结构与阅读篇章', ['主旨', '段落大意', '篇章结构', '略读', '阅读']),
      U('english.reading.detail', '细节理解、事实定位与信息匹配', ['细节理解', '信息匹配', '段落匹配', '定位', '长篇阅读']),
      U('english.reading.inference', '推理判断、词义猜测与指代', ['推理判断', '词义猜测', '指代', '语境']),
      U('english.reading.attitude', '观点态度、作者意图与论证评价', ['观点态度', '作者意图', '论证评价', '批判性阅读']),
      U('english.reading.academic', '学术文献阅读、综述与研究设计', ['文献', '论文', '综述', '研究设计', '研究方法']),
    ]),
    B('english.writing', '写作与修辞', '句子写作、议论文、应用文、学术写作与修辞', [
      U('english.writing.sentences', '句子写作、改写与语篇衔接', ['句子', '句型', '仿写', '衔接', '连贯', '高级句型']),
      U('english.writing.argument', '议论文、图表作文与论证结构', ['议论文', '作文', '图表作文', '漫画作文', '论证']),
      U('english.writing.practical', '应用文、书信与通知写作', ['应用文', '书信', '通知', '邮件', '标点']),
      U('english.writing.academic', '学术写作、摘要、引用与文献综述', ['学术写作', '摘要', '引用', '参考文献', '学术规范', '文献综述']),
      U('english.writing.rhetoric', '修辞手法、文体与文学分析写作', ['修辞', '比喻', '排比', '文体', '文学分析']),
    ]),
    B('english.translation', '翻译与跨文化', '英汉对比、句子翻译、篇章翻译与文化负载', [
      U('english.translation.contrast', '英汉对比、词序与句法转换', ['英汉对比', '直译', '意译', '句法转换']),
      U('english.translation.sentence', '句子翻译、长句拆分与重组', ['句子翻译', '汉译英', '长句翻译', '翻译技巧']),
      U('english.translation.text', '篇章翻译、文化负载词与翻译规范', ['篇章翻译', '文化负载词', '翻译规范', '经济', '社会发展']),
    ]),
    B('english.listening', '听说与交际', '听力理解、口语表达、学术报告与交际策略', [
      U('english.listening.comprehension', '听力理解、短篇新闻与长对话', ['听力', '听力理解', '短篇新闻', '长对话', '讲座']),
      U('english.listening.notes', '听讲座、记笔记与信息整合', ['笔记', '学术听力', '讲座', '关键信息']),
      U('english.listening.speaking', '口语表达、朗读、讨论与陈述', ['口语', '朗读', '口头表达', '陈述', '讨论']),
      U('english.listening.communication', '情景交际、会话策略与学术报告', ['交际', '情景对话', '学术报告', 'presentation', '辩论']),
    ]),
    B('english.literature', '文学与文化', '英美文学、文体分析与跨文化交际', [
      U('english.literature.british', '英国文学主要时期、作家与作品', ['英国文学', '莎士比亚', '浪漫主义', '维多利亚']),
      U('english.literature.american', '美国文学主要时期、作家与作品', ['美国文学', '海明威', '惠特曼', '现代主义']),
      U('english.literature.genres', '小说、诗歌、戏剧与文学批评', ['小说', '诗歌', '戏剧', '文学批评', '象征']),
      U('english.literature.culture', '英语国家概况、跨文化交际与文化比较', ['英语国家概况', '跨文化', '文化比较', '文化差异']),
    ]),
    B('english.language', '语言学与二语习得', '语音学、形态句法、语义语用与语言学习', [
      U('english.language.linguistics', '语音学、形态学与句法学', ['语音学', '形态学', '句法学', '语言系统']),
      U('english.language.meaning', '语义学、语用学与社会语言学', ['语义学', '语用学', '社会语言学', '言语行为']),
      U('english.language.acquisition', '二语习得、语言迁移与学习策略', ['二语习得', '语言迁移', '学习策略', '中介语']),
    ]),
  ],
}

const ai = {
  id: 'ai',
  name: '人工智能',
  latin: 'ARTIFICIAL INTELLIGENCE',
  branches: [
    B('ai.foundations', '人工智能数学基础', '线性代数、概率统计、优化与信息论', [
      U('ai.foundations.linear', '机器学习中的线性代数与矩阵分解', ['线性代数', '矩阵', '特征值', '奇异值分解']),
      U('ai.foundations.probability', '概率统计、贝叶斯推断与随机过程', ['概率统计', '贝叶斯', '条件概率', '期望', '方差', '随机过程']),
      U('ai.foundations.optimization', '凸优化、梯度下降与数值计算', ['优化', '梯度下降', '凸优化', '拉格朗日', '牛顿法']),
      U('ai.foundations.information', '信息论、熵与编码基础', ['信息论', '熵', '交叉熵', 'KL散度', '互信息']),
    ]),
    B('ai.ml', '机器学习', '监督学习、无监督学习、模型评估与经典算法', [
      U('ai.ml.supervised', '监督学习、线性模型与逻辑回归', ['监督学习', '线性回归', '逻辑回归', '分类', '回归']),
      U('ai.ml.unsupervised', '无监督学习、聚类与降维', ['无监督学习', '聚类', 'K均值', '主成分', '降维']),
      U('ai.ml.evaluation', '模型评估、偏差方差、过拟合与正则化', ['模型评估', '交叉验证', '偏差', '方差', '过拟合', '正则化']),
      U('ai.ml.trees', '决策树、集成学习与支持向量机', ['决策树', '随机森林', '梯度提升', '支持向量机', '集成学习']),
      U('ai.ml.features', '特征工程、数据预处理与实验设计', ['特征工程', '特征选择', '数据清洗', '数据预处理', '训练集', '基线']),
      U('ai.ml.probabilistic', '概率图模型、贝叶斯网络与隐马尔可夫模型', ['概率图模型', '贝叶斯网络', '隐马尔可夫', 'EM算法']),
    ]),
    B('ai.dl', '深度学习', '神经网络、优化、CNN、序列模型、Transformer 与生成模型', [
      U('ai.dl.neural', '神经网络基础、激活函数与反向传播', ['神经网络', '激活函数', '反向传播', '多层感知机']),
      U('ai.dl.optimization', '深度学习优化、初始化与正则化', ['深度学习优化', '随机梯度下降', '动量', '归一化', 'Dropout']),
      U('ai.dl.cnn', '卷积神经网络、感受野与视觉骨干', ['卷积神经网络', '卷积', '池化', '残差网络']),
      U('ai.dl.sequence', '循环神经网络、LSTM 与序列建模', ['循环神经网络', 'RNN', 'LSTM', 'GRU', '序列建模']),
      U('ai.dl.transformer', 'Transformer、注意力机制与预训练', ['Transformer', '注意力机制', '自注意力', '预训练', '位置编码']),
      U('ai.dl.generative', '生成模型、自编码器、GAN 与扩散模型', ['生成模型', '自编码器', 'GAN', '扩散模型', '变分自编码器']),
    ]),
    B('ai.nlp', '自然语言处理', '词表示、语言模型、信息抽取、机器翻译与检索问答', [
      U('ai.nlp.representation', '词表示、分词与语言模型基础', ['词向量', '分词', '语言模型', '词表示']),
      U('ai.nlp.understanding', '文本分类、信息抽取与序列标注', ['文本分类', '信息抽取', '序列标注', '命名实体识别']),
      U('ai.nlp.generation', '机器翻译、文本生成与摘要', ['机器翻译', '文本生成', '摘要', '解码策略']),
      U('ai.nlp.rag', '信息检索、检索增强生成与问答系统', ['检索增强', 'RAG', '信息检索', '问答系统', '向量检索']),
      U('ai.nlp.dialogue', '对话系统、智能体与工具调用', ['对话系统', '智能体', '工具调用', '提示词']),
    ]),
    B('ai.cv', '计算机视觉', '图像特征、目标检测、分割、视觉 Transformer 与三维视觉', [
      U('ai.cv.features', '图像表示、图像分类与视觉特征', ['计算机视觉', '图像分类', '特征提取', '数据增强']),
      U('ai.cv.detection', '目标检测、边界框与开放词汇检测', ['目标检测', '边界框', '非极大值抑制', '锚框']),
      U('ai.cv.segmentation', '语义分割、实例分割与全景分割', ['语义分割', '实例分割', '全卷积网络', '分割']),
      U('ai.cv.visiontransformer', '视觉 Transformer、多模态对齐与对比学习', ['视觉Transformer', 'ViT', '多模态', '对比学习', 'CLIP']),
      U('ai.cv.threeD', '三维视觉、点云与神经辐射场', ['三维视觉', '点云', '神经辐射场', '立体重建']),
    ]),
    B('ai.rl', '强化学习', '马尔可夫决策过程、值函数、策略梯度与多智能体', [
      U('ai.rl.mdp', '马尔可夫决策过程、回报与贝尔曼方程', ['马尔可夫决策过程', '强化学习', '回报', '贝尔曼方程', '策略']),
      U('ai.rl.value', '动态规划、蒙特卡洛与时序差分学习', ['时序差分', '蒙特卡洛', 'Q学习', '值函数', 'SARSA']),
      U('ai.rl.policy', '策略梯度、Actor-Critic 与 TRPO/PPO', ['策略梯度', 'Actor-Critic', 'PPO', 'TRPO', '重要性采样']),
      U('ai.rl.deep', '深度强化学习、探索与多智能体强化学习', ['深度强化学习', 'DQN', '探索与利用', '多智能体']),
    ]),
    B('ai.knowledge', '知识表示、推理与搜索', '知识图谱、逻辑推理、规划与搜索算法', [
      U('ai.knowledge.graph', '知识图谱、本体、嵌入与链接预测', ['知识图谱', '本体', '知识表示', '链接预测', '图神经网络']),
      U('ai.knowledge.reasoning', '逻辑推理、概率推理与因果推断', ['逻辑推理', '概率推理', '因果推断', '可满足性']),
      U('ai.knowledge.search', '搜索算法、约束满足与自动规划', ['搜索算法', '启发式搜索', 'A*', '约束满足', '自动规划']),
    ]),
    B('ai.engineering', '人工智能工程与系统', '数据工程、训练部署、大模型应用、评测与可解释性', [
      U('ai.engineering.data', '数据采集、数据管道、标注与版本管理', ['数据工程', '数据管道', '数据标注', '版本管理']),
      U('ai.engineering.training', '分布式训练、模型压缩与部署推理', ['分布式训练', '模型压缩', '量化', '模型部署', '推理优化']),
      U('ai.engineering.applications', '推荐系统、大模型应用与检索智能体', ['推荐系统', '大模型应用', '检索增强', '智能体', '应用部署']),
      U('ai.engineering.evaluation', '基准评测、可解释性、安全对齐与 AI 伦理', ['基准评测', '可解释性', '安全对齐', '公平性', '隐私', '伦理', '可解释']),
    ]),
  ],
}

export const KNOWLEDGE_CATALOG = { math, physics, english, ai }

const unitsById = new Map()
const unitsByName = new Map()
for (const subject of Object.values(KNOWLEDGE_CATALOG)) {
  for (const branch of subject.branches) {
    for (const unit of branch.units) {
      unitsById.set(unit.id.toLowerCase(), { subject: subject.id, subjectName: subject.name, branch, unit })
      if (!unitsByName.has(unit.name)) unitsByName.set(unit.name, { subject: subject.id, subjectName: subject.name, branch, unit })
    }
  }
}

const normalizeText = (value) => String(value || '')
  .replace(/[’‘]/g, "'")
  .replace(/\s+/g, ' ')
  .replace(/[：:]\s*/g, ' ')
  .trim()
  .toLowerCase()

/** Resolve an extractor-provided catalog reference to one canonical unit. */
export function resolveCatalogUnit(input) {
  const ref = input && typeof input === 'object' ? input : {}
  for (const key of ['unitId', 'catalogId', 'catalogUnitId', 'knowledgeUnitId', 'id']) {
    const raw = ref[key]
    if (typeof raw !== 'string' || !raw.trim()) continue
    const exact = unitsById.get(raw.trim().toLowerCase())
    if (exact) return exact
  }
  const wantedName = normalizeText(ref.name ?? ref.unit ?? ref.title ?? ref.knowledgeUnit)
  if (wantedName) {
    const exactName = unitsByName.get(wantedName)
    if (exactName) return exactName
    for (const entry of unitsById.values()) {
      if (entry.unit.aliases.some((alias) => normalizeText(alias) === wantedName)) return entry
    }
  }
  return undefined
}

export function catalogUnitIds() {
  return [...unitsById.keys()]
}

/** Compact directory injected into the extraction prompt and returned to the UI. */
export function catalogForPrompt() {
  return Object.values(KNOWLEDGE_CATALOG).map((subject) => {
    const branches = subject.branches.map((branch) => `- ${branch.name}（${branch.description}）\n${branch.units.map((unit) => `  · [${unit.id}] ${unit.name}`).join('\n')}`).join('\n')
    return `【${subject.name} / ${subject.id}】\n${branches}`
  }).join('\n')
}

/** JSON-safe outline for /state. */
export function publicCatalog() {
  return {
    version: CATALOG_VERSION,
    subjects: Object.values(KNOWLEDGE_CATALOG).map((subject) => ({
      id: subject.id,
      name: subject.name,
      latin: subject.latin,
      branches: subject.branches.map((branch) => ({
        id: branch.id,
        name: branch.name,
        description: branch.description,
        units: branch.units.map((unit) => ({ id: unit.id, name: unit.name })),
      })),
    })),
  }
}

export function catalogSummary() {
  return Object.fromEntries(Object.values(KNOWLEDGE_CATALOG).map((subject) => [subject.id, {
    branches: subject.branches.length,
    units: subject.branches.reduce((sum, branch) => sum + branch.units.length, 0),
  }]))
}
