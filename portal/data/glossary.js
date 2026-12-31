/* ============================================================================
 * PMS·LAB | 新能源电力现货市场与交易专业术语与背景知识库 (V1.1 · 60 词条全阶段覆盖)
 * 100% Offline · Zero External Dependencies · Pure Unicode Math (No Raw LaTeX)
 * Exposes: window.PMS_GLOSSARY = { version, updatedAt, categories, terms }
 * ============================================================================ */

(function (global) {
  "use strict";

  var CATEGORIES = [
    {
      id: "grid-physics",
      name: "电网物理与潮流",
      shortName: "物理与潮流",
      color: "#0F52BA",
      bg: "#EEF4FC",
      border: "#C4D9F7",
      description: "交流电网瞬时平衡、净负荷曲线形态、热稳断面与安全校核物理底座"
    },
    {
      id: "market-clearing",
      name: "现货出清与优化",
      shortName: "出清与优化",
      color: "#1D4ED8",
      bg: "#EFF6FF",
      border: "#BFDBFE",
      description: "集中式优化架构、SCUC/SCED 数学规划引擎、定价运行与非凸补偿"
    },
    {
      id: "pricing-congestion",
      name: "电价与阻塞机理",
      shortName: "电价与阻塞",
      color: "#B45309",
      bg: "#FFFBEB",
      border: "#FDE68A",
      description: "节点边际电价分解、影子价格、结构性负电价、阻塞盈余与风险限价"
    },
    {
      id: "contracts-settlement",
      name: "合约与结算机制",
      shortName: "合约与结算",
      color: "#0F7B55",
      bg: "#ECFDF5",
      border: "#A7F3D0",
      description: "中长期差价合约、三部偏差结算、日清月结、基差风险、批零倒挂与市场力监管"
    },
    {
      id: "policy-new-entities",
      name: "政策与新型主体",
      shortName: "政策与主体",
      color: "#4338CA",
      bg: "#EEF2FF",
      border: "#C7D2FE",
      description: "2023–2026 顶层改革规则、容量机制、辅助服务/爬坡、储能 RTE/LCOS、VPP 与绿电直连"
    },
    {
      id: "it-ai-trading",
      name: "信息化与AI交易",
      shortName: "信息化与AI",
      color: "#0E7490",
      bg: "#ECFEFF",
      border: "#A5F3FC",
      description: "电力安全一二三区隔离、CIM/E 状态估计、TMR 结算、ETRM 中台、PnL 归因、概率预测、MPC、CVaR 与算电协同"
    }
  ];

  var TERMS = [
    /* ========================================================================
     * 1. 电网物理与潮流 (9 terms)
     * ======================================================================== */
    {
      id: "frequency-balance",
      term: "瞬时功率平衡（50Hz）",
      aliases: ["50Hz 瞬时平衡", "50Hz瞬时平衡", "发用瞬时平衡", "瞬时功率平衡", "有功实时平衡"],
      en: "Instantaneous Power Balance (50 Hz)",
      category: "电网物理与潮流",
      oneliner: "电能无法大规模直接储存，全网发电总功率与用电负荷加网损必须在每一毫秒严格相等，否则电网频率偏离 50 Hz 危及安全。",
      background: "与普通商品可建仓库缓冲不同，交流同步电网中供大于求时发电机转子加速、频率上升，供小于求时频率跌落，越限将触发低频减载甚至大停电。2025 年底中国风光装机达 18.42 亿 kW（占 47.3%），天气驱动的随机出力使“按年平衡电量”与“按分钟平衡电力”彻底割裂，倒逼电力现货以 5–15 分钟高频价格信号指挥发用储协同保平衡。",
      engineerBridge: "对电网仿真工程师而言，这直接对应潮流方程中的全网有功平衡等式与调频摇摆方程；在现货 SCED 优化中，该物理等式的拉格朗日对偶乘子 λ 就是全网系统能量基准电价。",
      formulaOrPolicy: "∑ P发电(t) − ∑ P负荷(t) − P网损(t) = 0；我国交流电网额定频率 50 Hz（常规限值 ±0.2 Hz，大网运行常控在 ±0.05 Hz 内）",
      related: ["system-inertia", "net-load", "ancillary-agc-kp", "sced"]
    },
    {
      id: "net-load",
      term: "净负荷（Net Load）",
      aliases: ["Net Load", "净负荷曲线", "净负荷"],
      en: "Net Load",
      category: "电网物理与潮流",
      oneliner: "总用电负荷扣除不可控风电、光伏出力后，剩余必须由火电、水电、气电及储能等可调节资源兜底满足的等效负荷。",
      background: "新能源变动成本近乎为零，在现货市场中通常优先出清；真正决定常规机组开停机组合、爬坡压力与边际电价走势的，早已不是“全社会总负荷”，而是剧烈起伏的净负荷。高比例新能源省份的净负荷峰谷差往往远超总负荷峰谷差，使电价在几小时内从负值暴涨至上千元。",
      engineerBridge: "在 AI 电价预测与交易建模中，用“预测总负荷 − 预测风光出力”构造的净负荷及其一阶差分（净负荷爬坡）是解释现货电价波动的最强物理特征，远胜单纯使用历史电价自回归。",
      formulaOrPolicy: "L净(t) = L总(t) − P风(t) − P光(t)（计及独立储能时 + P充电(t) − P放电(t)）",
      related: ["duck-curve", "anti-peaking", "ramp-rate", "pmin-deep-peaking"]
    },
    {
      id: "duck-curve",
      term: "鸭子曲线（Duck Curve）",
      aliases: ["Duck Curve", "午间深谷", "鸭子曲线"],
      en: "Duck Curve",
      category: "电网物理与潮流",
      oneliner: "高光伏渗透电网特有的日内净负荷曲线形态：午间光伏大发砸出深谷（鸭腹），傍晚日落叠加晚峰拉出陡峭攀升（鸭颈）。",
      background: "该概念最早由美国加州 CAISO 提出，如今在山东、青海、甘肃等中国高光伏省份已高度常态化（2025 年全国光伏装机达 12.0 亿 kW，占总装机 30.9%）。午间净负荷逼近甚至跌破火电深调底线导致负电价与弃光，而 16:00–19:00 仅 3 小时内常规电源需顶起巨量爬坡，催生剧烈的日内峰谷价差。",
      engineerBridge: "对仿真与算法工程师而言，“鸭腹”对应 SCUC 最小技术出力与负备用约束紧绷区，“鸭颈”对应机组爬坡率与晚峰稀缺定价区——独立储能午充晚放套利的物理利润源正是把鸭腹削平、把鸭颈拉缓。",
      formulaOrPolicy: "典型高光伏省（如山东）：午间 11:00–14:00 现货常探底至 −80 元/MWh，晚峰 18:00–20:00 攀升至 800–1,300 元/MWh",
      related: ["net-load", "ramp-rate", "negative-price", "independent-storage"]
    },
    {
      id: "anti-peaking",
      term: "反调峰特性",
      aliases: ["反调峰特性", "反调峰特征", "反调峰"],
      en: "Anti-Peaking Characteristic",
      category: "电网物理与潮流",
      oneliner: "风电等新能源出力规律与电网用电负荷峰谷走势相反（夜间低谷大发、白昼高峰偏小），反而扩大系统净负荷峰谷差的现象。",
      background: "由于大气边界层热力演变，中国三北及沿海地区风电往往在凌晨与节假日工业低负荷时段出力旺盛，而在白天用电高峰时段转弱。反调峰不仅让火电机组夜间被迫深度压出力甚至启停调峰，当大风叠加春秋季采暖/节假日低谷时，还会造成跨夜连续负电价与严重弃风。",
      engineerBridge: "在新能源功率预测与现货交易中，风电反调峰意味着“出力越高的时段市场供过于求越严重”，导致量价显著负相关，直接拉低风电全年的出力加权捕获电价。",
      formulaOrPolicy: "统计特征：Corr(P风(t), L总(t)) < 0，直接放大净负荷日内峰谷差 ΔL净 > ΔL总",
      related: ["net-load", "duck-curve", "pmin-deep-peaking", "capture-price"]
    },
    {
      id: "pmin-deep-peaking",
      term: "最小技术出力（深调红线）",
      aliases: ["最小稳定技术出力", "最小技术出力", "深调红线", "深度调峰", "Pmin"],
      en: "Minimum Technical Output & Deep Peaking",
      category: "电网物理与潮流",
      oneliner: "火电机组在保持锅炉稳燃和环保达标前提下允许连续运行的最低功率底线，跌破该红线只能停机或被迫弃风光。",
      background: "传统煤电机组不投油稳燃下限通常在额定容量的 45%–50%，经灵活性改造后可下探至 20%–30%，但低负荷运行会带来煤耗陡升、设备热疲劳与脱硝失活风险。当午间净负荷低于全网在运火电 Pₘᵢₙ 总和时，煤电宁愿在现货报负价“倒贴买发电权”也不愿停机（因重启成本高达数十万元且受最小停机时间限制）。",
      engineerBridge: "在 SCUC 的 MILP 模型中，最小技术出力体现为半连续整数耦合约束 u·Pₘᵢₙ ≤ P ≤ u·Pₘₐₓ；正是这一非凸断层导致被顶在 Pₘᵢₙ 运行的机组无法参与定价并产生 Make-Whole 补偿需求。",
      formulaOrPolicy: "u(g,t) · Pₘᵢₙ ≤ P(g,t) ≤ u(g,t) · Pₘₐₓ；现货连续运行后深调激励融入现货宽幅价差（发改能源规〔2025〕411号）",
      related: ["scuc", "negative-price", "uplift", "duck-curve"]
    },
    {
      id: "ramp-rate",
      term: "爬坡率（Ramp Rate）",
      aliases: ["Ramp Rate", "爬坡速率", "爬坡率"],
      en: "Ramp Rate (Upward / Downward)",
      category: "电网物理与潮流",
      oneliner: "发电机组或储能资源在单位时间内能够安全增加或减少有功出力的最大变化速率（MW/min）。",
      background: "不同电源的爬坡能力差异悬殊：大型煤电受锅炉蓄热与汽轮机热应力制约，典型爬坡率仅 1%–2% 额定功率/分钟；燃气轮机可达 5%–10%/分钟；电化学储能则是毫秒至秒级跃变。在光伏日落“鸭颈”时段，即使全网总装机充裕，若在线机组总爬坡速率跟不上净负荷飙升，仍会引发局部爬坡稀缺高价甚至触发专门的爬坡辅助服务交易。",
      engineerBridge: "在多时段 SCUC/SCED 优化中，爬坡约束是跨时间步 t−1 到 t 的耦合约束；当某机组触及最大爬坡极限时，它丧失自由调节能力、退出当期定价，并可能引起相邻时段的跨期影子价格传导。",
      formulaOrPolicy: "−Rᵈⁿ · Δt ≤ P(g,t) − P(g,t−1) ≤ Rᵘᵖ · Δt（常规煤电约 1%–2% Pₙ/min，气电约 5%–10% Pₙ/min，电化学储能达毫秒级）",
      related: ["ramping-service", "duck-curve", "scuc", "sced"]
    },
    {
      id: "system-inertia",
      term: "系统转动惯量",
      aliases: ["系统转动惯量", "同步惯量", "惯量支撑", "转动惯量"],
      en: "System Rotational Inertia",
      category: "电网物理与潮流",
      oneliner: "同步发电机转子高速旋转所储存的机械动能总和，是电网在大扰动发生瞬间天然延缓频率跌落的“物理减震器”。",
      background: "传统火电、水电、核电均通过同步机直接并网，提供天然转动惯量；而风电、光伏经电力电子逆变器并网，默认与电网频率解耦（低惯量/零惯量）。随着新能源在午间瞬时渗透率突破 50%–70%，系统等效惯量大幅缩水，一旦特高压直流闭锁或大机组跳闸，频率变化率（RoCoF）陡增，倒逼调度保留必开同步机或引入构网型储能与惯量辅助服务。",
      engineerBridge: "对电网仿真工程师来说，惯量直接决定机电暂态摇摆方程中 df/dt 的斜率；在现货市场中，最低惯量要求会转化为 SCUC 里的“安全必开机组约束”，进而抬高午间保开机成本并压低 LMP。",
      formulaOrPolicy: "摇摆方程：2H · (df/dt) / f₀ = (Pₘ − Pₑ) / S基准；发改能源规〔2025〕411号已将转动惯量纳入新兴辅助服务探索品种",
      related: ["frequency-balance", "ancillary-agc-kp", "independent-storage", "n-1-security"]
    },
    {
      id: "n-1-security",
      term: "N-1 安全校核",
      aliases: ["N-1 安全校核", "N−1 安全校核", "N-1安全校核", "N−1安全校核", "交流潮流校核", "静态安全校核", "安全校核"],
      en: "N-1 Security Check (Contingency Analysis)",
      category: "电网物理与潮流",
      oneliner: "校验电网中任意单一元件（一条线路、一台主变或一台大机组）突发故障退出后，全网其余设备仍不越限、系统不失稳的刚性安防门槛。",
      background: "市场经济出清不能只追求发电成本最低，必须绝对服从大电网物理安全底线。由于现货主优化引擎为了快速收敛和获取唯一对偶价，采用简化直流潮流（DC-OPF），因此每次 SCUC/SCED 出清后，调度系统必须立即执行基态交流潮流与预想故障集 N−1 静态安全校核，确保中标计划在真实交流网架上可执行。",
      engineerBridge: "这正是电力仿真与运筹优化的经典 Benders/割平面闭环：若交流 N−1 校核发现某预想故障下支路过载或母线电压越限，调度引擎自动将其转化为新的线性 PTDF 越限割约束或必开机组边界，回写 SCUC/SCED 重新迭代直至收敛。",
      formulaOrPolicy: "发改能源规〔2023〕1217号 第 52–57 条：电力调度机构负责对日前、日内和实时出清结果开展全网基态及 N−1 安全校核",
      related: ["corridor-constraint", "dc-opf", "cim-e-state-estimation", "d5000-tmr"]
    },
    {
      id: "corridor-constraint",
      term: "潮流断面约束",
      aliases: ["断面热稳约束", "潮流断面约束", "输电断面约束", "关键断面", "潮流断面", "热稳限额"],
      en: "Transmission Corridor / Interface Constraint",
      category: "电网物理与潮流",
      oneliner: "由多条关联输电通道共同构成的网架咽喉（断面）所能承载的最大安全送电功率上限，是引发区域电价分裂的直接物理瓶颈。",
      background: "中国电网呈“西电东送、北电南送”格局，新能源大基地外送与负荷中心受电通道普遍存在热稳定、暂态功角稳定或电压稳定极限。当廉价风光大发冲破某关键断面的安全限额时，送端低价电送不出去被迫压价甚至弃电，受端只能改由本地高价机组顶上，断面的物理约束瞬间转化为巨大的跨区价差。",
      engineerBridge: "在 DC-OPF 模型中，一条支路或由多条并联线路之和组成的断面均通过 PTDF 线性不等式写成 −Fₛᵐᵃˣ ≤ ∑ᵢ PTDFₛ,ᵢ·(Pᵢ − Dᵢ) ≤ Fₛᵐᵃˣ；断面一旦顶满，其影子价格 μₛ > 0 就直接进入所有节点的 LMP 阻塞分量。",
      formulaOrPolicy: "−Fₛᵐᵃˣ ≤ ∑ᵢ PTDFₛ,ᵢ · (Pᵢ − Dᵢ) ≤ Fₛᵐᵃˣ（国内规则中支路与关键断面均作为标准安全约束写入 SCUC/SCED）",
      related: ["ptdf", "n-1-security", "lmp", "congestion-rent"]
    },

    /* ========================================================================
     * 2. 现货出清与优化 (10 terms)
     * ======================================================================== */
    {
      id: "centralized-vs-decentralized",
      term: "集中式 vs 分散式电力市场",
      aliases: ["分散式自调度模式", "集中式全电量模式", "分散式电力市场", "集中式电力市场", "分散式模式", "集中式模式"],
      en: "Centralized Pool vs. Decentralized Self-Dispatch Market",
      category: "现货出清与优化",
      oneliner: "全球电力市场两大顶层范式：集中式由调度把物理网架约束写入统一出清一步最优，分散式则先做纯商业双边撮合再由电网事后物理再调度。",
      background: "以美国 PJM 为代表的集中式模式将全电量纳入 SCUC/SCED 优化并形成 LMP，中长期合同金融化为差价合约（CfD）；以欧洲 EPEX/Nord Pool 为代表的分散式模式由发电企业自定开机曲线并承担平衡责任，电网（TSO）仅在价区边界约束并对区内阻塞做再调度。中国因网架耦合强、省间优先电量多、调度集中化基础深厚，1217 号文明确选择集中式全电量优化路线。",
      engineerBridge: "从系统架构看，集中式模式意味着交易中心（商业申报与结算）与调度中心（D5000 物理求解）必须深度耦合，每一笔 15 分钟出清都直接求解大规模带网架约束的运筹优化问题。",
      formulaOrPolicy: "发改能源规〔2023〕1217号 第 29、52、91 条确立中国“集中式全电量集中优化 + 中长期差价合约”基本范式",
      related: ["scuc", "sced", "lmp", "cfd"]
    },
    {
      id: "scuc",
      term: "SCUC（安全约束机组组合）",
      aliases: ["安全约束机组组合", "SCUC"],
      en: "Security-Constrained Unit Commitment",
      category: "现货出清与优化",
      oneliner: "在满足全网电网安全与机组启停物理约束前提下，决定次日各时段“哪些机组开机、何时启停”的多时段混合整数优化引擎。",
      background: "大型火电机组启动耗时数小时、单次启停耗费数十万元且有最小连续开停机时间要求，不能在实时才临时决定开关。因此日前市场必须统筹未来 24 小时（96 个 15 分钟时段，部分省份外延至 98 点消除边界效应）的负荷与风光预测，一次性求得系统总成本（电能量报价 + 空载费 + 启动费）最低的离散开机组合 u*。",
      engineerBridge: "本质是大规模混合整数线性规划（MILP），包含 0-1 启停状态变量 u/v/w 与百万级 PTDF 安全约束；在安全 II 区由 CPLEX、Gurobi 或国产求解器 COPT 在 10–20 分钟内收敛求解。",
      formulaOrPolicy: "min ∑ₜ ∑ [∑ₘ cₘ·P(g,t,m) + C空载·u(g,t) + C启动·v(g,t)]，u(g,t) ∈ {0, 1}；发改能源规〔2023〕1217号",
      related: ["milp", "sced", "ruc", "uplift"]
    },
    {
      id: "sced",
      term: "SCED（安全约束经济调度）",
      aliases: ["安全约束经济调度", "SCED"],
      en: "Security-Constrained Economic Dispatch",
      category: "现货出清与优化",
      oneliner: "在机组开停机组合已经锁定的前提下，精确分配各在线机组连续发电出力并产出节点边际电价（LMP）的线性优化引擎。",
      background: "SCUC 敲定“谁开机”后，SCED 冻结全部 0-1 整数变量，仅针对连续出力变量求最小化发电变动成本的最优调度曲线。它既在日前紧随 SCUC 运行生成日前中标出力与日前 LMP，也在运行日每 15 分钟（山西、浙江、蒙西等省已升级至 5 分钟，288 次/日）滚动执行，作为实时调度指令与实时电价的直接来源。",
      engineerBridge: "对仿真与算法工程师而言，SCED 就是多时段、带爬坡与备用约束的直流最优潮流线性规划（LP / DC-OPF）；因为是凸优化，其强对偶乘子可直接且唯一地给出每个母线的 LMP。",
      formulaOrPolicy: "冻结最优开机组合 u*(g,t) 后求解连续 LP：min ∑ cₘ·P(g,t,m)；实时出清步长 5–15 min（1217号文 第 29 条，山西/浙江/蒙西已跑 5 min）",
      related: ["scuc", "dc-opf", "pricing-run", "lmp"]
    },
    {
      id: "ruc",
      term: "RUC（可靠性机组组合）",
      aliases: ["日前可靠性机组组合", "可靠性机组组合", "RAC", "RUC"],
      en: "Reliability Unit Commitment",
      category: "现货出清与优化",
      oneliner: "在日前市场经济出清之后，由电力调度基于官方负荷与新能源预测再次校验并增补开机计划的“物理保供安全网”。",
      background: "当市场允许发用双方自主申报需求曲线时（如山东日前经济出清或美国 PJM 日前市场），市场主体出于套利或预测偏差，日前中标总量可能低于或高于系统真实物理负荷，导致实际运行存在供电缺口或阻塞风险。调度随后运行 RUC（PJM 称 RAC），仅以最小化启停与空载成本增开必要保供机组，不改变日前财务结算价格。",
      engineerBridge: "理解 RUC 就能彻底区分“财务出清计划”与“物理开机计划”：例如山东 2026 规则将 D−1 15:00 的经济出清（形成日前结算价）与 D−1 19:30 的 RUC（下达真实 96 点开机计划）两段解耦。",
      formulaOrPolicy: "发改能源规〔2023〕1217号 第 52 条；鲁监能市场规〔2026〕27号 第 5.4.5、8.6.1 条（D−1 19:30 前发布 RUC 结果）",
      related: ["scuc", "n-1-security", "uplift", "d5000-tmr"]
    },
    {
      id: "milp",
      term: "MILP（混合整数线性规划）",
      aliases: ["混合整数线性规划", "MIP Gap", "MILP"],
      en: "Mixed-Integer Linear Programming",
      category: "现货出清与优化",
      oneliner: "目标函数和约束均为线性、但部分决策变量必须取整数（如 0-1 启停状态）的运筹优化模型，是 SCUC 求解的数学核心。",
      background: "由于 0-1 整数变量使可行域变成离散非凸集合，MILP 属于 NP-Hard 问题，无法像连续线性规划那样直接套用单纯形法一步求解，必须借助分支定界（Branch-and-Bound）与割平面算法在有限时间内逼近全局最优。省级现货 96 点 SCUC 往往含数万整数变量与百万级约束，对求解器性能与建模紧致度提出极高要求。",
      engineerBridge: "在工程实践中，衡量 MILP 收敛精度的关键指标是 MIP Gap（通常要求 ≤0.1%）；除传统的 CPLEX 与 Gurobi 外，国产求解器 COPT、MindOpt 及开源 HiGHS 已广泛进入电网出清平台与发电侧 AI 仿真沙盘。",
      formulaOrPolicy: "标准型：min cᵀx + dᵀy，s.t. Ax + By ≤ b，y ∈ {0, 1}ⁿ；正是整数非凸性导致纯 LMP 无法完全覆盖所有开机成本",
      related: ["scuc", "dc-opf", "uplift", "mpc"]
    },
    {
      id: "dc-opf",
      term: "DC-OPF（直流最优潮流）",
      aliases: ["直流最优潮流", "DC-OPF", "直流潮流"],
      en: "DC Optimal Power Flow",
      category: "现货出清与优化",
      oneliner: "基于高压电网电抗远大于电阻、电压幅值近标幺 1.0 且相角差微小等物理假设，将非线性交流潮流线性化为凸规划的最优潮流模型。",
      background: "完整的交流最优潮流（AC-OPF）是非凸非线性规划，不仅在大网多时段下求解耗时且可能陷入局部最优，更无法稳定提取透明无歧义的节点电价。DC-OPF 舍弃无功与电压方程，只保留有功与节点相角线性关系，既能以毫秒至秒级求得全局最优解，又能直接给出全网精确的 LMP 与线路阻塞影子价格。",
      engineerBridge: "电网仿真工程师最熟悉的 B 矩阵线性潮流（P = B'θ）加上发电报价目标函数与热稳不等式约束就是 DC-OPF；它与事后 AC 交流潮流 N−1 校核迭代配合，共同构成工业级现货出清引擎。",
      formulaOrPolicy: "线性近似：Vᵢ ≈ 1.0 p.u.、R ≪ X、sin(θᵢ − θⱼ) ≈ θᵢ − θⱼ ⇒ Pᵢⱼ = (θᵢ − θⱼ) / Xᵢⱼ（连续线性规划 LP）",
      related: ["sced", "ptdf", "n-1-security", "cim-e-state-estimation"]
    },
    {
      id: "ptdf",
      term: "PTDF（功率传输分布因子）",
      aliases: ["功率传输分布因子", "转移分布因子", "PTDF"],
      en: "Power Transfer Distribution Factor",
      category: "现货出清与优化",
      oneliner: "刻画网络拓扑灵敏度的核心系数：在某节点注入 1 MW 功率并由参考节点平衡时，在指定输电线路上产生的有功潮流变化量。",
      background: "交流电网中电能不会按合同路径流动，而是严格遵循基尔霍夫电压定律按支路电抗反比自动分流（例如等电抗 3 节点三角环网中，相邻节点送电有 2/3 走直达线、1/3 绕道另外两条线）。PTDF 矩阵把复杂的网架拓扑一次预计算成线性系数，使 SCUC/SCED 无需在迭代中反复求逆导纳矩阵即可快速施加全部线路热稳约束。",
      engineerBridge: "PTDF 就是直流潮流灵敏度矩阵（国内省份细则中常记作 Gₗ₋ᵢ）；它不仅是写热稳约束的系数，更是计算节点阻塞电价 −∑ₗ μₗ·PTDFₗ,ᵢ 的直接权重——选不同参考节点会平移 PTDF，但最终 LMP 严格不变。",
      formulaOrPolicy: "PTDFₗ,ᵢ = ∂Fₗ / ∂Pᵢ；线路潮流 Fₗ = ∑ᵢ PTDFₗ,ᵢ · (Pᵢ − Dᵢ)（国内细则常记作转移分布因子 Gₗ₋ᵢ）",
      related: ["dc-opf", "corridor-constraint", "lmp", "shadow-price"]
    },
    {
      id: "pricing-run",
      term: "定价运行（Pricing Run）",
      aliases: ["Pricing Run", "调度运行与定价运行", "定价运行"],
      en: "Pricing Run vs. Dispatch Run",
      category: "现货出清与优化",
      oneliner: "出清引擎在求得物理调度出力（Dispatch Run）后，锁死不可定价机组的出力再重跑一遍线性规划以提取纯净节点电价的工程环节。",
      background: "在真实调度中，处于启停滑坡过程、顶在最小必开出力、因供热“以热定电”固定出力或触及最大爬坡速率的机组，无法响应多增 1 MW 负荷的边际需求；若让它们参与边际定价，会产生畸形尖峰或违背经济激励的失真价格。因此国内外现货市场普遍将“定出力”与“定价格”两步分离。",
      engineerBridge: "代码实现上，Pricing Run 会将上述不可定价机组的出力上下限强制收紧为 Pₘᵢₙ = Pₘₐₓ = P*(SCED)（变为固定注入边界），重新求解 SCED 线性规划并提取对偶乘子作为最终发布的 LMP。",
      formulaOrPolicy: "发改能源规〔2023〕1217号 第 32 条；广东 2022 细则 5.8.2.3、山东 2026 规则第 8.4.6 条及 PJM EPFSTF 标准流程",
      related: ["sced", "lmp", "uplift", "pmin-deep-peaking"]
    },
    {
      id: "uplift",
      term: "Uplift / Make-Whole（运行成本补偿）",
      aliases: ["Make-Whole", "启动与空载成本补偿", "Uplift", "运行成本补偿", "成本补偿"],
      en: "Uplift / Make-Whole Payment",
      category: "现货出清与优化",
      oneliner: "当服从调度开机的机组按节点电价结算仍无法收回其申报的变动、空载与启动总成本时，市场给予的兜底差额补偿。",
      background: "由于 MILP 启停离散性与最小技术出力带来的非凸性，两类机组天然赚不回全成本：一是刚被拉上顶峰的边际机组（LMP 仅刚好覆盖其变动报价，一分钱也收不回启动和空载费）；二是被顶在 Pₘᵢₙ 运行却不能定价的高价机组（LMP < 自身报价，每度电都在倒贴）。没有 Uplift 兜底，电厂就没有意愿诚实报价并服从调度。",
      engineerBridge: "在系统清分账务中，Uplift 是典型的“市场外/非边际结算项”（美国 PJM 分为保本补偿 BOR 与机会成本补偿 LOC；山东、山西、广东则计入运行成本补偿并按规则分摊），是验证结算闭环守恒的关键科目。",
      formulaOrPolicy: "R补偿 = max(0, C启动 + C空载 + C电能成本 − R市场收入)；鲁监能市场规〔2026〕27号 第 14.10.2 条",
      related: ["scuc", "milp", "pricing-run", "pmin-deep-peaking"]
    },
    {
      id: "bid-qty-price",
      term: "报量报价 vs 报量不报价",
      aliases: ["报量不报价", "价格接受者", "多段报价", "报量报价"],
      en: "Price-Quantity Bidding vs. Self-Scheduling (Price-Taker)",
      category: "现货出清与优化",
      oneliner: "市场主体参与现货的两种申报深度：“报量报价”自主提交分段量价曲线参与定价，“报量不报价”仅报预测出力作为价格接受者优先出清。",
      background: "现货试运行初期，多省允许新能源或用户采用“报量不报价”平滑过渡，系统将其默认按申报价格下限排在出清队列最前端。但随着新能源占比逼近半壁江山，大量“不报价”电量导致价格信号失灵；136 号文后全国加速转向全员报量报价，截至 2025 年底已有 21 个省/区实现新能源报量报价，甘肃、山东已实现用户侧报量报价。",
      engineerBridge: "对 AI 交易策略而言，从“报量不报价”跨入“报量报价”意味着决策空间从 1 维功率申报升级为多段单调非递减量价曲线优化（通常 3–10 段），需要联合预测自身出力分布与市场边际价格分布。",
      formulaOrPolicy: "规则要求分段报价单调非递减；136 号文明确“因自身报价偏高未中标电量不纳入新能源利用率考核”（发改价格〔2025〕136号）",
      related: ["doc-136", "negative-price", "probabilistic-forecast-pinball", "etrm-newsvendor"]
    },

    /* ========================================================================
     * 3. 电价与阻塞机理 (9 terms)
     * ======================================================================== */
    {
      id: "lmp",
      term: "LMP（节点边际电价）",
      aliases: ["Locational Marginal Price", "节点边际电价", "节点电价", "LMP"],
      en: "Locational Marginal Price",
      category: "电价与阻塞机理",
      oneliner: "在满足全部网架安全约束前提下，在电网特定母线节点每多供应 1 MWh 负荷所引起的全系统最小总发电成本增量。",
      background: "LMP 首次用精确的数学价格同时刻画了电能的“时间价值”与“空间位置价值”。无阻塞时全网各节点电价一致；一旦线路或断面过载，受端高价节点可能飙升至高于全场最高机组报价，而送端阻塞节点甚至在全员正报价下诞生结构性负电价，精准引导电源、储能与高载能负荷在正确位置选址与充放。",
      engineerBridge: "数学上，LMPᵢ 就是 DC-OPF 拉格朗日函数对节点负荷 Dᵢ 的偏导数（包络定理）；美国 PJM 完整结算能量+阻塞+网损三分量，而中国现行省内现货暂只结算能量与阻塞两分量，线损另行单列折价。",
      formulaOrPolicy: "LMPᵢ = λ（能量分量） − ∑ₗ (μₗ⁺ − μₗ⁻)·PTDFₗ,ᵢ（阻塞分量） + LMPᵢˡᵒˢˢ（网损分量，中国现阶段暂不计入）；1217号文 第 31 条",
      related: ["smp", "shadow-price", "ptdf", "congestion-rent"]
    },
    {
      id: "smp",
      term: "SMP（系统边际电价）",
      aliases: ["系统边际电价", "统一出清电价", "边际出清电价", "SMP"],
      en: "System Marginal Price",
      category: "电价与阻塞机理",
      oneliner: "不考虑输电网架阻塞（单铜板假设）时，满足全网总负荷需求的最后一台边际机组报价所确定的全网统一电价。",
      background: "当全网所有输电线路与关键断面均未越限时，各个物理节点的 LMP 自动坍缩为同一个标量 SMP。欧洲分区价区内和部分早期现货试点采用统一边际出清价，逻辑直观、便于理解 Merit Order（经济排序），但无法用价格信号自发化解省内局部阻塞。",
      engineerBridge: "在 LMP 三分量分解中，SMP 在无阻塞工况下就是参考节点能量分量 λ；当你在 1 维 Merit Order 阶梯曲线上求供需交点时，得到的就是 SMP。",
      formulaOrPolicy: "无网络阻塞时（∀l, μₗ = 0）：LMP₁ = LMP₂ = … = LMPₙ = SMP = λ",
      related: ["lmp", "shadow-price", "centralized-vs-decentralized", "sced"]
    },
    {
      id: "shadow-price",
      term: "影子价格（拉格朗日对偶乘子）",
      aliases: ["Shadow Price", "拉格朗日对偶乘子", "拉格朗日乘子", "对偶乘子", "影子价格"],
      en: "Shadow Price (Lagrange Dual Multiplier)",
      category: "电价与阻塞机理",
      oneliner: "线性规划中将某项物理约束右端限额放宽 1 个单位时，系统最优总成本能够减少的精确金额，是现货定价的数学灵魂。",
      background: "在 SCED 优化中，每一条起作用（紧致）的物理约束都有自己的影子价格：全网有功平衡约束的影子价格 λ 是系统能量价；输电线路热稳上限的影子价格 μₗ 衡量“若把这条阻塞线路扩容 1 MW，全系统每小时能省多少钱”。未满载线路的影子价格必为零（互补松弛定理）。",
      engineerBridge: "用求解器（如 HiGHS/COPT/CPLEX）跑完 DC-OPF 后，直接读取约束的 dual value 就是影子价格；工程验证中可用中心有限差分 (C*(b+ε) − C*(b−ε)) / (2ε) 将其精度校验至 10⁻⁸ 量级。",
      formulaOrPolicy: "λ = ∂C* / ∂D，μₗ = −∂C* / ∂Fₗᵐᵃˣ ≥ 0；互补松弛条件：μₗ · (Fₗ − Fₗᵐᵃˣ) = 0",
      related: ["lmp", "dc-opf", "ptdf", "congestion-rent"]
    },
    {
      id: "congestion-rent",
      term: "阻塞分量与阻塞盈余（Congestion Rent）",
      aliases: ["Congestion Rent", "网络阻塞", "阻塞分量", "阻塞盈余"],
      en: "Congestion Component & Congestion Rent",
      category: "电价与阻塞机理",
      oneliner: "输电通道满载造成送受端节点价差后，用户总购电支出必然大于发电总售电收入，这一恒非负的资金差额即阻塞盈余。",
      background: "阻塞发生时，受端负荷区节点电价高于送端发电区节点电价，导致“收上来的电费多于付给电厂的电费”。由于电网企业与交易机构不从现货价差中盈利，这笔客观产生的阻塞盈余必须严格透明地返还或疏导——美国 PJM 用它兑付金融输电权（FTR），中国各省现阶段将其独立记账后纳入市场结构类费用向主体返还。",
      engineerBridge: "在无损 DC-OPF 下存在严密的商品盈余恒等式：用户总支付 − 发电总收入 ≡ ∑ₗ μₗ · Fₗ ≥ 0；这是校验任何自研 DC-OPF 仿真程序与交易结算系统资金闭合性的黄金断言。",
      formulaOrPolicy: "Congestion Rent = ∑ᵢ Dᵢ·LMPᵢ − ∑ P(g)·LMP(g) ≡ ∑ₗ (μₗ⁺ − μₗ⁻)·Fₗ ≥ 0",
      related: ["lmp", "shadow-price", "ftr", "imbalance-fund"]
    },
    {
      id: "negative-price",
      term: "负电价与地板价",
      aliases: ["结构性负电价", "出清下限", "申报下限", "地板价", "负电价"],
      en: "Negative Pricing & Price Floor",
      category: "电价与阻塞机理",
      oneliner: "现货电价跌破零元、发电方需向市场“倒贴钱”上网的现象，地板价则是监管设定的申报与出清价格最低保护线。",
      background: "负电价绝非系统故障，而是发用严重过剩时的真实稀缺信号，源于两大独立机理：① 经济/物理保开机：煤电为避免巨额重启费和 6–24h 最小停机约束，或绿证/补贴新能源为抢上网空间，理性报负价；② 纯物理反调阻塞：全正报价下，环网阻塞节点多用电（或储能充电）反而能卸载卡口释放更便宜电源。2025 年山东全年负电价已超 1,500 小时。",
      engineerBridge: "对储能与负荷聚合算法而言，负电价意味着“充电不仅不要电费，电网还倒给你发补贴”；而对煤电与新能源交易员，精确识别会触发地板价的窗口是优化停机决策与避险锁仓的关键。",
      formulaOrPolicy: "山东现行基准：申报下限 −80 元/MWh、出清下限 −100 元/MWh（2026.9 公开征求意见拟下调至 −120 / −140 元/MWh）",
      related: ["duck-curve", "pmin-deep-peaking", "lmp", "capture-price"]
    },
    {
      id: "capture-price",
      term: "捕获电价（Capture Price）",
      aliases: ["Capture Price", "出力加权均价", "吞噬效应", "捕获电价", "自噬效应"],
      en: "Capture Price (Generation-Weighted Average Price)",
      category: "电价与阻塞机理",
      oneliner: "某电站按自身每时段实际发电量加权计算出的真实度电售价，揭示新能源“发电越多、电价越低”的同质化吞噬效应。",
      background: "光伏电站的出力高度同步于晴朗午间，而恰恰在晴朗午间现货电价最低甚至为负；到了晚峰千元高价时，光伏出力又归零。因此，用 24 小时简单算术平均电价去测算光伏电站 IRR 会产生灾难性高估——高光伏省份光伏捕获电价常仅为系统算术均价的 50%–75%，这正是 136 号文设立机制电价平稳过渡的核心背景。",
      engineerBridge: "在 AI 交易回测与投资测算中，评价新能源资产与预测模型绝不能只看算术均价或 MAE，必须以 Capture Price 和 Capture Rate（捕获电价 / 市场均价）作为核心财务北极星指标。",
      formulaOrPolicy: "P捕获 = (∑ₜ Qₜ · Pₜ) / (∑ₜ Qₜ)；捕获率 Capture Rate = P捕获 / P算术均价",
      related: ["negative-price", "duck-curve", "doc-136", "independent-storage"]
    },
    {
      id: "secondary-price-cap",
      term: "二级限价",
      aliases: ["二级价格上限", "二级限价"],
      en: "Secondary Price Cap",
      category: "电价与阻塞机理",
      oneliner: "当市场持续多日或多小时触发一级高价上限时，自动启动的更低一档风控价格天花板，防止系统性恐慌或持续暴利冲击终端用户。",
      background: "现货一级价格上限（如 1,300–1,500 元/MWh）用于释放短期稀缺信号、激励电源顶峰；但如果因极端气候、燃料飙涨或供应长期紧缺导致高价连续多日不退，工商业用户将面临失控的电费冲击。二级限价通过设置累计触发窗口与更低折算上限，在“允许短期尖峰激励”与“守住宏观电价稳定底线”之间取得平衡。",
      engineerBridge: "在做现货价格预测与极端情景 VaR 压力测试时，必须将本省规则中的二级限价触发状态机（滚动 7 日均价/连续小时节点占比）编入仿真规则引擎，避免截断逻辑失真。",
      formulaOrPolicy: "山东 2026 第 3.2.13 条：连续 7 日超上限则二级上限下调 20%；山西 V15.0 11.1 节：锚定标煤价设 566 元/MWh 折算基准",
      related: ["market-power-rsi-tps", "conduct-impact-test", "negative-price", "doc-1217"]
    },
    {
      id: "ftr",
      term: "FTR（金融输电权）",
      aliases: ["Financial Transmission Rights", "金融输电权", "FTR", "输电权"],
      en: "Financial Transmission Rights",
      category: "电价与阻塞机理",
      oneliner: "以阻塞盈余为资金来源、用于精准对冲源节点与宿节点之间阻塞价差波动的纯金融衍生合约。",
      background: "在采用节点边际电价（LMP）的市场中，即便电厂与用户签了中长期差价合约（CfD），只要双方处于不同物理节点，一旦通道阻塞就会冒出难以预测的跨节点价差损失。美国 PJM 等成熟市场通过定期拍卖 FTR，让市场主体花固定拍卖费锁死跨节点阻塞风险，同时把阻塞盈余以市场化方式公平返还。",
      engineerBridge: "从金融工程视角看，FTR 的小时收益等于合约容量乘以宿/源节点阻塞分量之差，它与中长期 CfD 组合起来才能实现真正的“全链路时空锁定”；中国 1217 号文已明确预留条件成熟后拍卖输电权的制度接口。",
      formulaOrPolicy: "小时现金流 = Q(FTR) × (LMP宿阻塞 − LMP源阻塞)；发改能源规〔2023〕1217号 第 87 条预留市场化输电权路径",
      related: ["congestion-rent", "basis-risk", "imbalance-fund", "lmp"]
    },
    {
      id: "imbalance-fund",
      term: "不平衡资金",
      aliases: ["市场结构平衡费用", "不平衡资金池", "不平衡资金"],
      en: "Market Imbalance Fund",
      category: "电价与阻塞机理",
      oneliner: "双轨制电量不匹配、节点与统一结算点阻塞价差、Uplift 补偿及偏差考核等原因造成的市场总收支差额。",
      background: "早期部分现货试点曾将各类成因混杂的资金余缺笼统归入“不平衡资金池”一刀切分摊，引发发用两侧对“黑箱分摊”的强烈争议。为此国家 1217 号文与 2025 年南方区域等新规严令禁止设置不平衡资金池，要求每一项结构性盈余、运行成本补偿与偏差回收费用均独立建账、溯源公示并按“谁产生、谁承担”精准疏导。",
      engineerBridge: "对电力信息化结算系统架构师而言，这意味着清分引擎必须从单一汇总科目重构为多维分账台账（阻塞结构账、Uplift 补偿账、双轨偏差账、偏差回收账），每一分钱都要做到 96 点可审计溯源。",
      formulaOrPolicy: "监管铁律：“不得设置不平衡资金池，每项结算项目均需独立记录，分类明确疏导”；发改能源规〔2023〕1217号 第 93 条",
      related: ["congestion-rent", "uplift", "ftr", "daily-clear-monthly-settle"]
    },

    /* ========================================================================
     * 4. 合约与结算机制 (8 terms)
     * ======================================================================== */
    {
      id: "mid-long-term-curve",
      term: "中长期带曲线合约",
      aliases: ["中长期带曲线合约", "中长期合约", "分时带曲线", "带曲线签约"],
      en: "Mid-to-Long-Term Time-Stamped Curve Contract",
      category: "合约与结算机制",
      oneliner: "不仅约定总电量与合约价，还按 24 小时或 96 点明确各时段分解电量曲线的中长期交易合同，是现货时代的核心避险“压舱石”。",
      background: "2025 年全国中长期交易电量达 6.35 万亿 kWh，占市场化交易总量的 95.7%。在现货分时电价剧烈波动的环境下，一份不带分时曲线的“总量合同”根本无法与 15 分钟现货精准对账；必须分解到具体时段，才能有效锁住午间低谷风险、防止高价晚峰裸奔，目前除西藏外全国均已实现 D−2 按日连续开市调仓。",
      engineerBridge: "对 ETRM 交易中台而言，中长期头寸管理不是管一个总电量数字，而是管理一张 365 天 × 96 点的分时仓位矩阵——每天 D−2 滚动交易的核心任务就是不断修剪自身预测出力曲线与持仓曲线的缺口。",
      formulaOrPolicy: "2025 年全国中长期占比 95.7%，跨省跨区 1.59 万亿 kWh；除西藏外全面实现 D−2 按日连续开市与分时段结算",
      related: ["cfd", "three-part-settlement", "basis-risk", "daily-clear-monthly-settle"]
    },
    {
      id: "cfd",
      term: "CfD（差价合约）",
      aliases: ["Contract for Difference", "中长期差价合约", "差价合约", "CfD"],
      en: "Contract for Difference",
      category: "合约与结算机制",
      oneliner: "只按约定合约价与现货参考价之差结转现金流、不干涉电网实际物理调度的金融避险工具。",
      background: "初学者最常困惑“中长期签了合同，为什么现货还要全电量竞价？”答案就在 CfD：物理上网完全交给调度按实时边际成本最优分配，中长期合约单独按 Q合约 × (P合约 − P参考) 做差价财务补偿。现货跌破合约价时，合约差价给电厂补足收益；现货涨破合约价时，电厂把超额部分退还买方，实现“物理最优”与“财务稳定”两全。",
      engineerBridge: "记住核心推论：一旦签约完成，Q合约·(P合约 − P参考) 就是与实际发电量 Q实时 无关的沉没金融损益——在现货低于自身边际成本时，电厂少发停机、从现货低价买电履约反而赚得更多！",
      formulaOrPolicy: "单时段 CfD 现金流 = Q合约 × (P合约 − P参考)；中国中长期合约与 136 号文新能源机制电价均遵循场外 CfD 金融逻辑",
      related: ["three-part-settlement", "mid-long-term-curve", "doc-136", "basis-risk"]
    },
    {
      id: "three-part-settlement",
      term: "照付不议与三部偏差结算",
      aliases: ["三部制偏差结算", "三部偏差结算", "全电量结算", "偏差结算", "照付不议"],
      en: "Take-or-Pay & Three-Part Deviation Settlement",
      category: "合约与结算机制",
      oneliner: "中国现货市场最核心的结算等式：中长期合约照付不议，日前相对合约的偏差按日前价结算，实时相对日前的偏差按实时价结算。",
      background: "国家 1217 号文同时规定了“方式一（全电量现货 + 中长期差价合约）”和“方式二（中长期照付不议 + 日前偏差 + 实时偏差）”，例如广东/山东偏方式一、山西偏方式二。当参考点电价与日前电价一致时，两种看似迥异的账单写法在代数上严格恒等，都把盈利拆解为“中长期锁仓损益”和“日前/实时价差偏差损益”两大杠杆。",
      engineerBridge: "展开恒等式立见交易真相：R ≡ Q实时·P日前 + (Q实时 − Q日前)·(P实时 − P日前) + Q合约·(P合约 − P日前)。新能源日前超报 30 MWh 恰逢实时飙至 900 元高价买回，一小时就能赔光全天利润。",
      formulaOrPolicy: "R = Q合约·P合约 + (Q日前 − Q合约)·P日前 + (Q实时 − Q日前)·P实时 ≡ Q实时·P实时 + Q日前·(P日前 − P实时) + Q合约·(P合约 − P日前)（1217号文 第 91 条）",
      related: ["cfd", "pnl-attribution", "basis-risk", "daily-clear-monthly-settle"]
    },
    {
      id: "daily-clear-monthly-settle",
      term: "日清月结",
      aliases: ["日清月结", "日清分", "月结算"],
      en: "Daily Clearing & Monthly Settlement",
      category: "合约与结算机制",
      oneliner: "交易结果按日逐 15 分钟时段完成电量电费清分公示（日清），再以自然月为周期汇总出具正式账单并划转资金（月结）的结算制度。",
      background: "电力现货每天有 96 甚至 288 个价格时点，叠加中长期曲线、辅助服务、机制电价与考核分摊，若拖到月底一次性算总账，一旦计量有误或规则异议极易积重难返。“日清月结”要求 D+1 推送关口计量、D+1 至 D+3 公布日清临时结果供市场主体核对纠偏，M+1 汇总出具正式结算依据并完成资金收付。",
      engineerBridge: "对电力信息化架构师而言，“日清月结”是一套高并发、强一致、可重算的批流融合财务流水线，需妥善处理 TMR 缺数估补、异议回溯重算与跨月退补结算的版本快照。",
      formulaOrPolicy: "发改能源规〔2023〕1217号 第 85、96–99 条及计量结算基本规则（发改能源规〔2025〕976号）；山东为 D+3 19:30 发日清、M+1 第 8 工作日出月结依据",
      related: ["three-part-settlement", "d5000-tmr", "pnl-attribution", "imbalance-fund"]
    },
    {
      id: "basis-risk",
      term: "基差风险（Basis Risk）",
      aliases: ["Basis Risk", "统一结算点", "基差风险", "节点基差", "阻塞基差"],
      en: "Locational / Temporal Basis Risk",
      category: "合约与结算机制",
      oneliner: "中长期合约结算参考电价（如全省统一结算点均价）与电站自身物理节点实际 LMP 之间出现价差背离所引发的不可对冲盈亏风险。",
      background: "中国多数现货省对发电侧执行节点 LMP 结算、对用户侧执行全省加权“统一结算点电价”，而中长期合约往往以统一结算点为参考价。如果某新能源场站位于频繁外送阻塞的窝电节点（自身 LMP 长期低于全省均价），即便它签了 100% 中长期合约，依然要承受 Q合约 × (P节点 − P统一) 的持续基差失血。",
      engineerBridge: "在场站选址评估与 AI 电价预测中，必须将“全网系统能量价预测”与“本场站相对统一结算点的节点基差预测”解耦建模——前者看供需与天气，后者看周边断面拓扑与检修计划。",
      formulaOrPolicy: "节点阻塞基差敞口 = Q合约 × (P日前节点 − P日前统一)；远期需借 FTR（金融输电权）彻底对冲",
      related: ["cfd", "ftr", "lmp", "three-part-settlement"]
    },
    {
      id: "wholesale-retail-inversion",
      term: "批零倒挂",
      aliases: ["批零价格倒挂", "批零剪刀差", "履约保函", "批零倒挂"],
      en: "Wholesale-Retail Price Inversion",
      category: "合约与结算机制",
      oneliner: "售电公司在批发市场采购电量的综合成本高于其向终端工商业用户签约收取的零售电价，导致“卖一度亏一度”的致命经营风险。",
      background: "售电公司本质是介于批发现货与工商业用户之间的“能量做市商与风险承销商”。若年初为了抢客户签了过低的固定零售套餐，而迎峰度夏期间批发中长期或现货电价暴涨、且售电公司锁仓不足或用户负荷超预期飙升，瞬间就会爆发剧烈批零倒挂甚至穿仓违约；监管因此强制要求足额缴纳履约保函，并推广“固定价 + 现货联动 + 比例分成”风险共担套餐。",
      engineerBridge: "在售电侧 ETRM 风控引擎中，防范批零倒挂的核心是按 96 点实时监控“零售签约曲线 − 批发已锁仓曲线”的净敞口，并结合极端高温负荷情景运行 CVaR 压力测试动态预警保函缺口。",
      formulaOrPolicy: "售电单时段毛利 = ∑ₜ Q用户,ₜ·(P零售,ₜ − P批发均价,ₜ) − 偏差考核；当 P批发 > P零售 形成批零倒挂，触发履约保函追保与信用预警",
      related: ["cfd", "three-part-settlement", "cvar", "grid-agency-purchase"]
    },
    {
      id: "market-power-rsi-tps",
      term: "市场力与三寡头测试（RSI / TPS）",
      aliases: ["剩余供应指数", "三寡头测试", "RSI", "TPS", "市场力"],
      en: "Market Power & Three-Pivotal Supplier / RSI Screening",
      category: "合约与结算机制",
      oneliner: "衡量发电商抬高电价操纵能力的监管标尺：若剔除头号（RSI）或前三家关键供应商（TPS）后无法满足负荷或解阻塞，即判定拥有结构性市场力。",
      background: "在局部输电受限或晚峰紧缺时段，哪怕某发电集团全省装机占比不高，也可能是阻塞区内“离了它就解不开过载”的必选电源，从而借机报天价牟利。美国 PJM 在出清引擎内实时自动执行 TPS 测试，一旦判定未通过（RSI₃ ≤ 1），自动将其报价替换为经核验的成本报价（Offer Capping）；山西、山东、广东均已建立常态化 RSI/HHI/MRR 市场力监测体系。",
      engineerBridge: "从算法角度看，TPS 是在给定阻塞约束下对有效减载资源求解最大可替代供给能力比值；企业侧合规交易系统也需内置市场力自检模块，避免触发监管限价或事后约谈。",
      formulaOrPolicy: "RSIᵢ = (全网可用容量 − 集团 i 容量) / 总负荷（< 1 即必不可少）；PJM Manual 11 Sec 2.3.6.1 执行阻塞区 TPS（RSI₃ ≤ 1）自动成本限价",
      related: ["conduct-impact-test", "secondary-price-cap", "lmp", "doc-1217"]
    },
    {
      id: "conduct-impact-test",
      term: "行为与影响测试",
      aliases: ["行为与影响测试", "影响测试", "物理持留", "经济持留", "行为测试"],
      en: "Conduct and Impact Test",
      category: "合约与结算机制",
      oneliner: "防范经济持留与物理持留的两步法监管机制：先查“报价是否显著偏离合理成本（行为）”，再算“它是否真实抬高了出清价（影响）”。",
      background: "仅靠结构指标有时会误伤正常竞争的头部电厂，因此广东、山东等省在结构筛查之外引入“行为—影响”双测试。行为测试将机组报价与核定含税变动成本及历史参考价对比；若超阈值，再将涉事主体报价替换为参考成本重跑反事实 SCED 出清，测算其对 LMP 或全网均价的拉升贡献，双双超限则触发报价替换或事后超额收益回收。",
      engineerBridge: "反事实重跑（Counterfactual Re-run）对调度/交易平台算力提出了批量并行 SCED 仿真要求；同时也是 AI 报价策略合规回测中必须内置的“防红线越界”校验器。",
      formulaOrPolicy: "广东 2022 细则第 8 章 / 2025 第 38–40 条；山东 2026 第 15.3–15.5 节（含日均价超 1.25 倍触发型事后监管与贡献率测算）",
      related: ["market-power-rsi-tps", "secondary-price-cap", "pricing-run", "doc-1217"]
    },

    /* ========================================================================
     * 5. 政策与新型主体 (14 terms)
     * ======================================================================== */
    {
      id: "doc-136",
      term: "136 号文机制电价 / 机制电量",
      aliases: ["可持续发展价格结算机制", "136 号文", "取消强制配储", "136号文", "机制电价", "机制电量"],
      en: "NDRC Doc No. 136 — Renewable Sustainability Settlement Mechanism",
      category: "政策与新型主体",
      oneliner: "2025 年中国新能源入市分水岭新政：风光全面入市、取消强制配储，并以市场外“机制电价多退少补”差价机制稳定合理收益预期。",
      background: "发改价格〔2025〕136 号文以 2025 年 6 月 1 日为界区分存量与增量新能源项目：存量衔接既有保障电价、增量通过分类边际竞价确定机制电价。纳入机制的电量仍在电力市场照常参与交易，市场外由电网按月对标“同类项目月度实时均价”开展多退少补差价结算，差额并入系统运行费用；同时明确机制电量不重复享受绿证收益。",
      engineerBridge: "机制电价本质是政府背书的“对标同类实时均价的场外 CfD”——对发电侧 AI 交易而言，既然机制差价锚定的是行业同类均价而非单站均价，只要你通过预测和报价让自家电站卖出高于全省同类均价的电价，多出来的 Alpha 100% 归自己！",
      formulaOrPolicy: "发改价格〔2025〕136号（2025-01-27 印发）：机制差价 = Q机制 × (P机制 − P̄实时同类)，按月纳入系统运行费；明文取消新建项目强制配储前置条件",
      related: ["cfd", "system-operating-fee", "green-power-gec", "capture-price"]
    },
    {
      id: "order-20",
      term: "20 号令“1+6”规则体系",
      aliases: ["“1+6”基础规则体系", "电力市场运行基本规则", "“1+6”规则体系", "1+6规则体系", "20 号令", "20号令"],
      en: "NDRC Order No. 20 & '1+6' Unified Power Market Rule Framework",
      category: "政策与新型主体",
      oneliner: "全国统一电力市场的顶层制度总骨架：以国家发改委 20 号令为“1”部母法，统筹中长期、现货、辅助服务等“6”部基础规则。",
      background: "国家发改委 2024 年第 20 号令《电力市场运行基本规则》（2024 年 7 月施行）废止了沿用近 20 年的原电监会 10 号令，首次在规章层面将独立储能、虚拟电厂、负荷聚合商明确为平等经营主体。至 2025 年，中长期、现货（1217）、辅助服务（411）三部交易主干规则，与市场注册、信息披露、计量结算（976）三部支撑规则全部齐备，2026 年国办发〔2026〕4 号进一步加速跨网融合。",
      engineerBridge: "对信息化与产品规划人员，读懂“1+6”等于拿到全国所有省级电力交易平台标准化域模型（注册、申报、出清、披露、计量、结算六大子域）的官方顶层蓝图。",
      formulaOrPolicy: "发改委 2024 年第 20 号令（11 章 45 条）+ 6 部基本规则（含 1217 现货、411 辅助服务、976 计量结算）；2026 年国办发〔2026〕4 号深化落实",
      related: ["doc-1217", "ancillary-agc-kp", "doc-136", "daily-clear-monthly-settle"]
    },
    {
      id: "doc-1217",
      term: "1217 号文现货基本规则",
      aliases: ["电力现货市场基本规则", "1217 号文", "1217号文"],
      en: "NDRC/NEA Doc No. 1217 — Basic Rules for Electricity Spot Market",
      category: "政策与新型主体",
      oneliner: "中国首部国家层面电力现货市场顶层纲领文件，系统规范了日前/日内/实时出清、LMP 定价、结算双公式与技术系统校核标准。",
      background: "2023 年 9 月印发的 1217 号文结束了此前各省现货试点“各自摸索、口径不一”的格局，统一了术语、集中式优化边界、安全校核职责及禁设不平衡资金池等底线原则。2025 年配套 394 号文压实进度后，截至 2025 年底全国除西藏、京津唐外 29 个省级电网地区已基本实现连续现货结算全覆盖，山西、广东、山东、甘肃、蒙西、湖北、浙江等迈入正式运行。",
      engineerBridge: "1217 号文第 124–127 条及 394 号文硬性规定：现货技术支持系统转连续试运行前必须通过独立第三方标准算例校验——这是调度/交易软件研发交付最关键的合规验收门槛。",
      formulaOrPolicy: "发改能源规〔2023〕1217号（14 章及术语附表）+ 发改办体改〔2025〕394号（2025 年底 29 省区基本全覆盖）",
      related: ["order-20", "centralized-vs-decentralized", "three-part-settlement", "imbalance-fund"]
    },
    {
      id: "capacity-pricing",
      term: "煤电容量电价（1501 / 114 号文）",
      aliases: ["1501号文", "煤电容量电价", "容量补偿机制", "114号文", "可靠容量", "容量电价"],
      en: "Capacity Pricing Mechanism (Docs 1501 & 114)",
      category: "政策与新型主体",
      oneliner: "按可靠装机容量（元/kW·年）发放的“保供底薪”，弥补高新能源时代煤电与独立储能利用小时骤降后的固定成本缺口。",
      background: "新能源挤压下，2025 年全国火电发电量十年首降，但迎峰度夏/度冬极端天气仍离不开煤电顶峰兜底。2023 年 1501 号文按 330 元/(kW·年) 固定成本基数启动煤电两部制电价（多数省 30% 即 100 元）；2026 年 1 月 114 号文将全国煤电统一提至 ≥50%（≥165 元），并首次在国家层面建立电网侧独立新型储能容量电价，加速向全品类发电侧可靠容量补偿过渡。",
      engineerBridge: "容量电费并非白拿：煤电月度申报最大出力若 2/3/≥4 次考核不达标，分别扣减当月容量电费 10%/50%/100%；电网侧独立储能则按“满功率连续放电时长 / 全年最长净负荷高峰时长”折算，直接影响储能 2h vs 4h 选型经济性。",
      formulaOrPolicy: "发改价格〔2023〕1501号 → 发改价格〔2026〕114号：煤电 ≥165 元/(kW·年)；独立储能折算系数 = min(1, 满发时长 / 最长净负荷高峰持续时长)",
      related: ["system-operating-fee", "independent-storage", "pmin-deep-peaking", "doc-136"]
    },
    {
      id: "system-operating-fee",
      term: "系统运行费用",
      aliases: ["抽水蓄能容量电费", "系统运行费用", "系统运行费"],
      en: "System Operating Fee",
      category: "政策与新型主体",
      oneliner: "中国工商业终端电价中单列的“能源转型系统成本疏导池”，汇总向全体工商业用户分摊容量电费、辅助服务及新能源机制差价。",
      background: "2023 年第三监管周期输配电价改革（526 号文）将原本藏在电网过网费里的抽蓄电费、线损与转型支撑成本剥离单列，形成“上网电能量 + 线损 + 输配电价 + 系统运行费用 + 政府基金”五段透明账单。随着 1501/114 号文容量电费扩围与 136 号文机制差价并入，系统运行费用已成为洞察终端电价涨跌与能源转型真实代价的核心风向标。",
      engineerBridge: "研发工商业电费测算或光伏/储能 ROI 工具时，切记直接入市用户与电网代理购电用户的系统运行费标准完全一致（例如国网浙江 2025 年 7 月表列为 0.0322 元/kWh，含煤电/气电/抽蓄容量费及交叉补贴损益）。",
      formulaOrPolicy: "P到户 = P上网电能量 + P线损 + P输配 + P系统运行费 + P政府基金（发改价格〔2023〕526号确立，136/114 号文扩容）",
      related: ["capacity-pricing", "doc-136", "ancillary-agc-kp", "grid-agency-purchase"]
    },
    {
      id: "ancillary-agc-kp",
      term: "411 号文辅助服务与 AGC 性能指标 Kp",
      aliases: ["综合调频性能指标", "411 号文", "辅助服务市场", "411号文", "辅助服务", "AGC", "Kp"],
      en: "Ancillary Services (Doc 411) & AGC Performance Metric Kp",
      category: "政策与新型主体",
      oneliner: "保障电网频率、电压、备用与陡峭爬坡安全的支撑服务市场，其中 Kₚ 指标量化资源响应 AGC 自动调频指令的快、准、稳综合水平。",
      background: "发改能源规〔2025〕411 号文明确“谁提供、谁获利；谁受益、谁承担”，规定现货连续运行地区不再单独运行调峰市场（调峰融入现货宽幅价差），将辅助服务聚焦于调频、备用、爬坡、黑启动与惯量等高价值品种，并向用户侧有序疏导。在二次调频市场中，结算补偿通常与“调频里程 × 综合调频性能指标 Kₚ × 里程出清价”挂钩。",
      engineerBridge: "综合性能指标 Kₚ 由调节速率 K₁、响应时间 K₂ 与调节精度 K₃ 复合而成——电化学储能响应在毫秒级，Kₚ 常达常规煤电的 2–4 倍，因此在“现货套利 + AGC 调频”联合优化中具备天然降维优势。",
      formulaOrPolicy: "发改能源规〔2025〕411号（12 章 67 条）；二次调频结算 ∝ 调频里程 D × 综合性能指标 Kₚ(K₁, K₂, K₃) × 里程出清价",
      related: ["ramping-service", "frequency-balance", "independent-storage", "system-operating-fee"]
    },
    {
      id: "ramping-service",
      term: "爬坡服务（Ramping Service）",
      aliases: ["Ramping Service", "爬坡辅助服务", "双向爬坡交易", "双向爬坡", "爬坡服务"],
      en: "Flexible Ramping Ancillary Service",
      category: "政策与新型主体",
      oneliner: "专为应对风光短时骤变与傍晚“鸭颈”陡峭净负荷爬坡而设的辅助服务品种，按留存的快速增减出力调节容量与中标时长付费。",
      background: "高光伏渗透率下，传统以 15 分钟为单位的经济调度若不提前预留快速调节裕度，很容易在日落或寒潮过境的 30–60 分钟内陷入“总装机够但爬不上来”的短时失衡。国家 411 号文正式将爬坡服务列为四大核心有功辅助服务品种之一，山东已率先开展双向爬坡交易（累计中标 654 台次、最大 6,030 MW），为灵活煤电、气电与独立储能开辟新变现通道。",
      engineerBridge: "在现货与辅助服务联合出清模型中，爬坡服务体现为预留连续多时段可调爬坡裕度的线性耦合约束；其出清价不仅包含申报价，还隐含灵活电源为预留爬坡空间放弃现货高价发电的机会成本（LOC）。",
      formulaOrPolicy: "发改能源规〔2025〕411号 第 27、31、44 条：爬坡费用 = 中标容量 × 中标时间 × 出清价格，具备条件时与现货市场联合出清",
      related: ["ramp-rate", "ancillary-agc-kp", "duck-curve", "independent-storage"]
    },
    {
      id: "independent-storage",
      term: "独立储能（复合收益栈）",
      aliases: ["电网侧独立储能", "三层复合收益栈", "独立储能", "新型储能"],
      en: "Standalone Energy Storage (Value Stack)",
      category: "政策与新型主体",
      oneliner: "独立计量、独立报量报价入市的新型调节主体，靠“现货峰谷套利 + 辅助服务 + 114 号文容量电价”三层复合收益栈实现商业闭环。",
      background: "136 号文取消新能源强制配储后，低效“晒太阳”配储时代终结，真正按市场价差赚钱的电网侧独立储能迎来爆发（截至 2025 年底全国投运 1.36 亿 kW / 3.51 亿 kWh，平均时长 2.58 h）。2026 年 114 号文更首次将其纳入国家层面容量电价覆盖范围，大幅压低单纯依赖现货峰谷价差的投资回收风险。",
      engineerBridge: "独立储能盈利核心在于跨越 RTE 效率折损与 LCOS 循环折旧门槛，并用滚动 MPC 算法在现货能量套利、AGC 调频里程与顶峰容量考核之间动态分配每一度 SoC 电量。",
      formulaOrPolicy: "三层复合收益栈 = 现货峰谷套利（受 RTE 与 LCOS 制约）+ 调频/爬坡辅助服务 + 114 号文容量电价；2025 年底全国投运 1.36 亿 kW / 3.51 亿 kWh",
      related: ["rte", "lcos", "capacity-pricing", "mpc"]
    },
    {
      id: "rte",
      term: "RTE（充放电往返效率）",
      aliases: ["充放电往返效率", "综合充放电效率", "往返效率", "RTE"],
      en: "Round-Trip Efficiency",
      category: "政策与新型主体",
      oneliner: "储能电站交流侧总放电量与总充电量的比值，直接量化每次“低充高放”套利中的物理能量折损。",
      background: "电化学储能从电网取电到回馈电网需先后经历变压器、PCS 双向变流器、电芯化学反应及空调温控辅机损耗，典型磷酸铁锂系统交流侧综合 RTE 约 85%–88%（抽水蓄能约 75%–80%）。这意味着充入 1 MWh 电能仅能卖回约 0.86 MWh，即使在 0.30 元充电、0.34 元放电看似有 4 分价差，扣除往返损耗后实际仍在亏本。",
      engineerBridge: "在电池电量状态（SoC）递推方程中，充电效率 ηᶜ 与放电效率 ηᵈ（满足 ηᴿᵀᴱ = ηᶜ·ηᵈ）决定了能量守恒斜率；当充放电价差不足以覆盖 (1/ηᴿᵀᴱ − 1)·P充电 时，LP 优化自动杜绝同一时段“又充又放”的无效套利。",
      formulaOrPolicy: "ηᴿᵀᴱ = E放电 / E充电 = ηᶜ · ηᵈ（锂电交流侧典型 85%–88%）；SoC 方程：Eₜ = Eₜ₋₁ + ηᶜ·Pₜᶜ·Δt − (Pₜᵈ / ηᵈ)·Δt",
      related: ["lcos", "independent-storage", "mpc", "duck-curve"]
    },
    {
      id: "lcos",
      term: "LCOS（度电储能成本）",
      aliases: ["平准化度电储能成本", "平准化储能成本", "度电储能成本", "LCOS"],
      en: "Levelized Cost of Storage",
      category: "政策与新型主体",
      oneliner: "衡量储能系统全生命周期每放出 1 kWh 电能需摊销的综合成本，其中的可变循环衰减成本直接划定现货套利的最低价差红线。",
      background: "136 号文取消强制配储后，储能投资从“并网合规成本”全面转向“独立市场盈利资产”。全生命周期 LCOS 涵盖初始投资 CAPEX（2025–2026 国内磷酸铁锂系统约 0.5–0.8 元/Wh）、运维、充电损耗与循环寿命折旧；而在日内现货交易调度中，沉没 CAPEX 已固定，决定“今天值不值得多跑一轮充放”的边际红线是度电循环退化成本 LCOS边际。",
      engineerBridge: "在储能 MPC 优化目标函数中，必须将度电循环退化成本作为显式惩罚项写入线性目标（典型 0.08–0.15 元/kWh），否则算法会在微弱价差下频繁充放导致“赚了账面电费、赔光电池循环寿命”。",
      formulaOrPolicy: "LCOS = [CAPEX + ∑ₜ (OPEXₜ + 充电净成本ₜ)/(1+r)ᵗ] / [∑ₜ E放电,ₜ/(1+r)ᵗ]；单次套利门槛：P放电 − P充电 / ηᴿᵀᴱ ≥ LCOS边际",
      related: ["rte", "independent-storage", "mpc", "capacity-pricing"]
    },
    {
      id: "vpp-baseline",
      term: "虚拟电厂（VPP）与基线负荷（Baseline）",
      aliases: ["客户基线负荷", "基线负荷", "虚拟电厂", "CBL", "VPP"],
      en: "Virtual Power Plant & Customer Baseline Load",
      category: "政策与新型主体",
      oneliner: "通过物联网与聚合算法将分散的可调负荷、分布式光伏、充电桩与储能打包成“虚拟发电机”入市，并依赖基线负荷（CBL）核定真实响应贡献。",
      background: "2025 年国家首份专项文件 357 号文设定 2027 年全国虚拟电厂调节能力超 2,000 万 kW、2030 年超 5,000 万 kW 的发展目标（2025 年底理论能力已超 1,600 万 kW）。VPP 参与削峰填谷和辅助服务的最大痛点在于“反事实计量”：无法直接用表计测出“用户本来想用多少电”，必须借助历史相似日（如 High-X-of-Y 及当日修正）构造客户基线负荷（CBL），防范故意提前拉高基线再压降的套利作弊。",
      engineerBridge: "对信息化与 AI 工程师，VPP 的核心壁垒在于：边缘侧秒级通信协议接入（符合 27 号令安全接入区规范）、抗操纵的机器学习 CBL 核定模型，以及海量异构分布式资源的多目标聚合竞价引擎。",
      formulaOrPolicy: "响应电量 = CBL(t) − L实测(t)；发改能源〔2025〕357号（2027 年 ≥2,000 万 kW、2030 年 ≥5,000 万 kW）",
      related: ["independent-storage", "ancillary-agc-kp", "compute-power-synergy-abm", "etrm-newsvendor"]
    },
    {
      id: "green-power-gec",
      term: "绿电与绿证（GEC / 证电合一）",
      aliases: ["绿电交易", "证电分离", "证电合一", "GEC", "绿证"],
      en: "Green Power Trading & Green Electricity Certificate (GEC)",
      category: "政策与新型主体",
      oneliner: "绿证（GEC）是中国可再生能源绿色消费的唯一法定凭证（1 证 = 1,000 kWh），绿电交易则通过“证电合一”同步交割电能与低碳环境价值。",
      background: "应对欧盟 CBAM 碳边境调节机制与跨国供应链 RE100 绿电要求，2025 年全国绿电交易量飙升至 3,285 亿 kWh（同比 +40.6%）。在 136 号文新规下，绿电与机制电价边界高度清晰：享受机制电价托底的新能源电量不再重复获得绿证收益，防止“既吃保底差价又卖环境溢价”。",
      engineerBridge: "在新能源交易报价模型中，非机制电量的可售绿证价格相当于一种负的机会成本——哪怕现货电能量价跌至 −20 元/MWh，只要绿证能卖出 30 元/MWh，电站全口径边际收益依然为正，这解释了新能源负报价的合理下边界。",
      formulaOrPolicy: "1 绿证（GEC）= 1,000 kWh 绿电；2025 年绿电成交 3,285 亿 kWh（+40.6%）；发改价格〔2025〕136号明确机制电量不重复领证",
      related: ["green-power-direct", "doc-136", "mid-long-term-curve", "capture-price"]
    },
    {
      id: "green-power-direct",
      term: "绿电直连",
      aliases: ["绿电直连项目", "物理直供溯源", "650 号文", "650号文", "绿电直连"],
      en: "Direct Green Power Connection (Dedicated Line)",
      category: "政策与新型主体",
      oneliner: "新能源发电不直接接入公共电网、而是通过专用电力线路点对点直供终端用户的新模式，实现供应电量清晰的物理溯源。",
      background: "为破解新能源就近消纳难题并帮助出口外向型制造企业与高载能智算中心应对欧盟 CBAM 等绿色贸易碳足迹认证，国家发改委与能源局于 2025 年 5 月联合印发 650 号文首次出台顶层规范（2025 年全国已审批 84 个试点项目）。项目分并网型与离网型，强调“以荷定源”设定自发自用比例底线（如 ≥60%），同时要求并网型项目公平承担输配电费、系统运行费与政府基金。",
      engineerBridge: "对电网仿真与微网工程师而言，并网型绿电直连的核心在于清晰界定公共电网产权与物理界面、配置防逆流及继电保护策略，并通过本地储能与柔性负荷协同满足年自发自用率红线。",
      formulaOrPolicy: "发改能源〔2025〕650号（2025-05-30 印发）：专用线路物理溯源、以荷定源（年自发自用比例 ≥60%）、并网型公平承担输配与系统运行费",
      related: ["green-power-gec", "compute-power-synergy-abm", "system-operating-fee", "doc-136"]
    },
    {
      id: "grid-agency-purchase",
      term: "代理购电",
      aliases: ["工商业代理购电", "电网代理购电", "代理购电"],
      en: "Grid Company Agency Power Purchase",
      category: "政策与新型主体",
      oneliner: "面向暂未直接参与市场交易的工商业用户，由电网企业按月在市场代为采购电量并提前公示到户价格的兜底购电机制。",
      background: "2021 年取消工商业目录销售电价后，全部工商业用户原则上需进入市场；对于中小微暂未直接入市用户，由电网企业以“无利润、按实传导”方式每月公开代理购电，并提前 3 日公示次月电价表。市场普遍将省级电网每月挂网的代理购电公告作为拆解本地电能量均价、线损、输配电价、系统运行费与分时尖峰倍数的最权威一手公开样本。",
      engineerBridge: "在零售售电报价与负荷预测系统中，代理购电价格表是核心竞品基准线——售电公司只有通过更精准的 96 点负荷预测与中长期/现货组合，给出低于代理购电的零售套餐才能赢得工商业客户并避开批零倒挂。",
      formulaOrPolicy: "直接入市用户与代购用户在输配电价、线损、系统运行费及政府基金四项完全同标，差异仅在电能量价格与分时套餐机制",
      related: ["system-operating-fee", "wholesale-retail-inversion", "mid-long-term-curve", "daily-clear-monthly-settle"]
    },

    /* ========================================================================
     * 6. 信息化与AI交易 (10 terms)
     * ======================================================================== */
    {
      id: "security-zones",
      term: "安全 I / II / III 区物理隔离",
      aliases: ["安全 I/II/III 区", "安全I/II/III区", "一二三区物理隔离", "27 号令", "27号令", "安全分区", "安全大区", "物理隔离"],
      en: "Power Control System Security Zones I / II / III",
      category: "信息化与AI交易",
      oneliner: "我国电力监控系统“安全分区、网络专用、横向隔离、纵向认证”刚性防护骨架，严格区分实时控制（I 区）、出清仿真（II 区）与交易平台（III 区）。",
      background: "电力现货市场同时面向数以万计外部市场主体（高开放性）与大电网核心实时控制（极高安全性）。国家发改委 2024 年第 27 号令（2025 年 1 月起施行，替代原 2014 年 14 号令）明确将电力交易平台部署在安全 III 区（管理信息大区），SCUC/SCED 出清引擎置于安全 II 区（非控制生产区），实时 AGC 控制位于安全 I 区（实时控制区），并强化面向分布式/VPP 边缘终端的“安全接入区”防护。",
      engineerBridge: "做电力信息化与交易系统架构设计时，一切数据链路必须先画安全大区红线：跨区接口只能通过硬件级单向物理隔离装置异步摆渡，严禁跨区直连数据库或开放公网直控通道。",
      formulaOrPolicy: "国家发改委 2024 年第 27 号令《电力监控系统安全防护规定》（2025-01-01 施行）：安全分区、网络专用、横向隔离、纵向认证",
      related: ["horizontal-isolation-vertical-auth", "d5000-tmr", "cim-e-state-estimation", "scuc"]
    },
    {
      id: "horizontal-isolation-vertical-auth",
      term: "横向正反向物理隔离与纵向加密",
      aliases: ["横向正反向物理隔离", "正反向物理隔离", "横向隔离装置", "物理隔离装置", "纵向加密认证", "反向隔离", "横向隔离", "正向隔离", "纵向认证"],
      en: "Horizontal Unidirectional Physical Isolation & Vertical Encryption",
      category: "信息化与AI交易",
      oneliner: "电力调度与交易跨区互联的硬件安全铁闸：横向用单向物理隔离装置剥离 TCP/IP 摆渡纯数据，纵向用国密认证网关守护广域网链路。",
      background: "依据 27 号令规定，安全 I/II 区与 III 区之间严禁以传统防火墙替代物理隔离，必须部署电力专用横向隔离装置：正向装置（I/II → III）将调度侧出清计划、节点电价与边界披露单向传回交易平台；反向装置（III → II）剥离 TCP/IP 协议，仅允许经数字签名验签的纯文本/E 语言/XML 申报包单向穿透进入出清引擎。广域网上下级调度间则部署纵向加密认证装置保障机密性与完整性。",
      engineerBridge: "开发现货申报网关与出清回执监听服务时，必须针对“无长连接、单向文件摆渡、签名验签延迟”特点设计幂等重传、文件完整性摘要校验、关闸前 SLA 倒排与通道中断降级预案。",
      formulaOrPolicy: "发改委 2024 年第 27 号令：正向隔离（II→III 传出清结果）、反向隔离（III→II 传签名纯数据申报包）+ 广域网纵向国密加密认证",
      related: ["security-zones", "d5000-tmr", "cim-e-state-estimation", "doc-1217"]
    },
    {
      id: "d5000-tmr",
      term: "D5000 / 新一代调度与 TMR 计量",
      aliases: ["电能量采集系统", "D5000", "新一代调度", "关口计量", "TMR", "天权"],
      en: "D5000 / Next-Gen EMS & TMR 15-Minute Revenue Metering",
      category: "信息化与AI交易",
      oneliner: "构成现货“计划—执行—计量—结算”闭环的两大电网核心基座：D5000/新一代调度管物理出清执行，TMR 管 15 分钟关口精准抄表。",
      background: "国网 D5000 / 新一代智能调度系统与南网“天权”区域统一出清引擎承载了状态估计、母线负荷预测、SCUC/SCED 优化、交流 N−1 校核与 AGC 下发；在资金清算端，电能量计量系统（TMR）采集每座电站与关口表计 15 分钟（每日 96 点）冻结电能量，经主副表比对与缺数修复后推送 III 区交易平台，是全市场千亿级资金结算的唯一法定依据。",
      engineerBridge: "电力 IT 工程师一眼就能看出端到端数据血缘：D5000 产出“目标曲线与 LMP 价格表”，TMR 产出“96 点实际交付量”，二者在 III 区结算引擎中按时段主键精确 Join，生成 D+1 日清分账单。",
      formulaOrPolicy: "核心数据闭环：II 区 D5000/天权出清 → I 区 AGC 秒级执行 → TMR 15 min（96 点）关口冻结 → III 区交易平台 D+1 日清 / M+1 月结",
      related: ["security-zones", "cim-e-state-estimation", "daily-clear-monthly-settle", "n-1-security"]
    },
    {
      id: "cim-e-state-estimation",
      term: "CIM/E 语言与状态估计（SE）",
      aliases: ["CIM/E 语言", "CIM/E语言", "CIM/E", "状态估计", "E 语言", "E语言"],
      en: "CIM/E Grid Modeling Language & State Estimation (SE)",
      category: "信息化与AI交易",
      oneliner: "国网/南网全网物理模型拼接的轻量级标准格式（CIM/E）与滤除量测坏数据、还原全网实时收敛断面的状态估计（SE）底座。",
      background: "省级现货每天需对数千母线、数千线路执行拓扑拼接与 PTDF 求解。相比冗长的 IEC 61970 CIM/XML，中国电力行业首创的 CIM/E 采用精简类表格纯文本格式，读写速度提升一个数量级，广泛用于跨区隔离摆渡与省地一体建模；状态估计（SE）则通过加权最小二乘法融合 SCADA/PMU 冗余量测，剔除跳变坏数据，为 SCUC/SCED 提供干净收敛的基态潮流断面。",
      engineerBridge: "对电网仿真与电力信息化工程师，掌握 CIM/E 与 SE 就打通了“实时遥测 → SE 状态估计 → CIM/E 全网断面导出 → SCUC/SCED 生成 PTDF 与交流 N−1 校核”的完整工程血缘。",
      formulaOrPolicy: "标准规范：IEC 61970 / DL/T 890（CIM）与国家电网 CIM/E 格式；状态估计最小化加权残差 min [z − h(x)]ᵀ W [z − h(x)]",
      related: ["d5000-tmr", "horizontal-isolation-vertical-auth", "dc-opf", "n-1-security"]
    },
    {
      id: "etrm-newsvendor",
      term: "ETRM 智能交易中台与报童模型（Newsvendor）",
      aliases: ["Predict-then-Optimize", "Newsvendor", "智能交易中台", "ETRM", "报童模型"],
      en: "ETRM Trading Platform & Newsvendor Probabilistic Bidding",
      category: "信息化与AI交易",
      oneliner: "发电/售电/储能企业侧的智能交易决策大脑：用 ETRM 管仓位与风控，用概率预测 + 报童模型把预测转化为财务最优申报。",
      background: "新能源全面入市后，仅靠人工盯盘或确定性点预测（追求 MAE 最小）已无法稳定盈利——因为双结算体系下“少报踏空”与“多报高价买回”的财务惩罚高度不对称。现代企业级智能交易中台将 ETRM（资产台账、96 点头寸敞口、VaR/CVaR 风控、PnL 归因、多省申报适配）与 AI 引擎（气象概率预测 + 物理特征电价预测 + 报童分位数优化 / 储能 MPC）融合成“预测—决策—复盘”闭环。",
      engineerBridge: "报童模型给出了非对称双结算下的黄金闭式解：最优日前申报量应落在预测出力分布的 τ* = cᵤ / (cᵤ + cₒ) 分位数上，而非简单申报均值 P50；这就是 Predict-then-Optimize 创造真实交易 Alpha 的数学根源。",
      formulaOrPolicy: "报童最优申报分位数：F(Q*) = τ* = cᵤ / (cᵤ + cₒ)（cᵤ 为欠报机会成本，cₒ 为超报偏差买回惩罚）",
      related: ["probabilistic-forecast-pinball", "pnl-attribution", "mpc", "cvar"]
    },
    {
      id: "pnl-attribution",
      term: "PnL 盈亏归因分析",
      aliases: ["穿透式 PnL 归因", "PnL 盈亏归因", "PnL 归因", "盈亏归因", "PnL"],
      en: "Profit & Loss (PnL) Attribution Analysis",
      category: "信息化与AI交易",
      oneliner: "将电站或售电公司最终实收电费按精确数学恒等式逐分拆解为现货基准、中长期锁仓、预测误差、报价套利与考核分摊的复盘引擎。",
      background: "现货电价剧烈波动下，只看月底一张总结算单根本分不清“赚钱是靠市场涨价还是靠策略优秀”，也无法定位“亏钱是功率预测失准还是中长期锁仓失误”。穿透式 PnL 归因把账单实收拆解为严格可加、闭合误差为 0.00 元的清晰分项，让交易员绩效评估、AI 算法上线收益审计与风控纠偏拥有精确财务抓手。",
      engineerBridge: "在 ETRM 复盘引擎中，关键一步是将日前偏差损益继续正交拆解为“实测出力 − 预测出力（气象预测误差损益）”与“日前申报 − 预测出力（主动偏置策略 Alpha）”，实现算法团队与交易台账的量化对账。",
      formulaOrPolicy: "R实收 ≡ ∑ₜ Q实时,ₜ·P实时,ₜ（基准）+ ∑ₜ Q合约,ₜ·(P合约,ₜ − P日前,ₜ)（锁仓 CfD）+ ∑ₜ (Q日前,ₜ − Q实时,ₜ)·(P日前,ₜ − P实时,ₜ)（预测误差 + 报价 Alpha）+ 机制/考核净额",
      related: ["three-part-settlement", "etrm-newsvendor", "daily-clear-monthly-settle", "cfd"]
    },
    {
      id: "probabilistic-forecast-pinball",
      term: "概率预测与 Pinball / CRPS 损失",
      aliases: ["Pinball Loss", "Pinball", "分位数回归", "分位数预测", "概率预测", "CRPS"],
      en: "Probabilistic Forecasting & Pinball / CRPS Loss",
      category: "信息化与AI交易",
      oneliner: "输出未来风光出力或现货电价完整概率分布（而非单一均值点）的 AI 预测范式，用 Pinball 分位数损失与 CRPS 精准度量分布校准度。",
      background: "在现货双结算与非对称偏差考核下，多报与少报的财务代价往往相差 3–5 倍，传统以 RMSE/MAE 为目标的确定性单点预测（仅预测条件均值 P50）天然次优。现代交易 AI 通过融合多源 NWP 气象集合预报（如 ECMWF、盘古/风乌等气象大模型）与物理地形降尺度，直接输出 P10–P90 多分位数或连续概率分布，无缝驱动报童模型与随机规划决策。",
      engineerBridge: "训练分位数回归模型时，将损失函数从 MSE 换成非对称 Pinball Loss 即可直接学习目标分位 τ（如报童最优分位 25%）；综合评估整条预测分布的锐度与校准度则首选连续分级概率评分 CRPS。",
      formulaOrPolicy: "Pinball 损失：Lτ(y, ŷ) = max(τ·(y − ŷ), (τ − 1)·(y − ŷ))；CRPS(F, y) = ∫ [F(x) − I(x ≥ y)]² dx（越小分布越精准）",
      related: ["etrm-newsvendor", "cvar", "bid-qty-price", "capture-price"]
    },
    {
      id: "mpc",
      term: "MPC（模型预测控制）",
      aliases: ["Model Predictive Control", "滚动时域优化", "模型预测控制", "滚动优化", "MPC"],
      en: "Model Predictive Control (Receding-Horizon Optimization)",
      category: "信息化与AI交易",
      oneliner: "每个控制步基于最新电价预测与电池电量状态重解未来时域优化、但只执行当前第一步动作的闭环滚动调度算法。",
      background: "独立储能与虚拟电厂面对的是高频波动的实时现货电价：若沿用昨天一次性算好的开环充放电计划（静态规则或开环 LP），一旦实时电价突发反转或预测偏差导致电池提前放空，收益将大幅滑坡。MPC 每 15 分钟吸收最新实时电价、实测 SoC 与滚动预测重解未来 24 小时优化，天然具备抗预测误差与严守物理安全红线的工程优势。",
      engineerBridge: "在储能交易实战中，MPC 往往比端到端黑盒强化学习更受电站资方信赖：它把 RTE 效率、循环折旧 LCOS、功率上限与末期 SoC 约束写成硬 LP/MILP，100% 保证零越限且可审计，常能捕获完美先知上界 80%–90% 的套利收益。",
      formulaOrPolicy: "滚动闭环：在时刻 t 观测当前 SoC(t) 与最新预测 P̂(t…t+H) → 求解未来 H 步充放电 LP/MILP → 仅下发当前步 P*(t) → t+1 滚动重算",
      related: ["independent-storage", "rte", "lcos", "cvar"]
    },
    {
      id: "cvar",
      term: "CVaR（条件风险价值）",
      aliases: ["Conditional Value at Risk", "条件风险价值", "风险价值", "CVaR", "VaR"],
      en: "Conditional Value at Risk (Expected Shortfall)",
      category: "信息化与AI交易",
      oneliner: "衡量极端尾部最坏情景（如最差 5% 概率区间）平均预期亏损的金融风控标尺，可直接作为线性约束嵌入电力交易优化模型。",
      background: "电力现货电价呈现典型的“厚尾尖峰”分布——平时平稳在 300 元，一旦遭遇极端高温、线路跳闸或风光骤降瞬间飙升至 1,300 元以上。传统风险价值（VaR）只说明“95% 情况下最多亏多少”，却对最坏 5% 穿仓黑天鹅视而不见且非凸难求解；CVaR 精确刻画尾部条件期望损失，既锁住极端穿仓风险，又具备优良的凸性与线性规划可解性。",
      engineerBridge: "依据 Rockafellar-Uryasev 定理，CVaR 在多情景随机规划中只需引入辅助变量 ζ 与非负松弛变量即可完全线性化，从而在“最大化期望收益”与“守住最坏 5% 回撤底线”之间灵活调节风险厌恶权重 β。",
      formulaOrPolicy: "CVaRα = E[Loss | Loss ≥ VaRα]；随机规划线性化目标：max (1 − β)·E[R] − β·CVaRα(−R)（典型置信度 α = 95%）",
      related: ["probabilistic-forecast-pinball", "mpc", "wholesale-retail-inversion", "etrm-newsvendor"]
    },
    {
      id: "compute-power-synergy-abm",
      term: "算电协同（AIDC）与多智能体博弈（ABM）",
      aliases: ["多智能体博弈仿真", "多智能体博弈", "AIDC", "智算中心", "算电协同", "ABM"],
      en: "Compute-Power Synergy (AIDC) & Agent-Based Market Modeling (ABM)",
      category: "信息化与AI交易",
      oneliner: "“十五五”电力市场两大前沿图景：物理侧让 AI 智算中心（AIDC）灵活负荷与绿电时空耦合，算法侧用多智能体博弈（ABM）推演市场均衡。",
      background: "大模型训练与推理带动超大规模智算中心（AIDC）用电激增，而离线批训练与跨区算力任务天然具备时间可平移、空间可调度的独特负荷弹性，与高比例新能源通过“绿电直连 + 储能 + 现货响应”深度耦合形成“算电协同”。同时，面对 136 号文全面入市与新规则迭代，传统静态优化无法刻画多发电集团与储能之间的动态报价博弈，多智能体仿真（ABM）成为预判市场出清均衡与评估规则改动的战略沙盘。",
      engineerBridge: "这是电网仿真、电力信息化与 AI 能力的终极交汇点：将 SCUC/SCED 物理出清内核作为仿真环境，让代表风光、煤电、储能、AIDC 与售电公司的多 Agent 在合规约束下迭代博弈，即可构建企业级“电力市场数字孪生沙盘”。",
      formulaOrPolicy: "“十五五”（2026–2030）核心趋势：国办发〔2026〕4号深化全国统一市场 + 650 号文绿电直连 + 357 号文 VPP（2030 年 ≥5,000 万 kW）赋能算电协同",
      related: ["green-power-direct", "vpp-baseline", "etrm-newsvendor", "order-20"]
    }
  ];

  global.PMS_GLOSSARY = {
    version: "1.1.0",
    updatedAt: "2026-12-26",
    categories: CATEGORIES,
    terms: TERMS
  };
})(typeof window !== "undefined" ? window : globalThis);
