#!/usr/bin/env python3
"""
00_env_check_and_mini_dcopf.py
==============================
电力现货市场仿真入门自检脚本：
  1. 环境检测：检查常用数值计算、电网仿真与数学优化 Python 包安装状态；
  2. 3 节点 DC-OPF 现货出清与 LMP（节点边际电价）分解验证：
     - 场景 A：无阻塞（全网统一边际电价，阻塞分量为 0）
     - 场景 B：线路 1-3 阻塞（节点 3 出现高于全网最高报价的 LMP = 600 元/MWh！）
     - 场景 C：线路 1-2 阻塞（尽管所有机组报价均为正，节点 1 出现 -300 元/MWh 结构性负电价！）

求解后端策略：
  - 若已安装 `scipy`，优先调用 `scipy.optimize.linprog(..., method="highs")`；
  - 若未安装 `scipy`，自动回退至内置纯 Python 两阶段单纯形法（Two-Phase Simplex）求解器，
    零第三方依赖即可在任意 Python 3.8+ 环境下开箱运行，并通过有限差分扰动与阻塞盈余恒等式双重验算。
"""

from __future__ import annotations

import importlib
import math
import platform
import sys
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple


# =============================================================================
# Part 1: Python 仿真与优化环境自检
# =============================================================================

TARGET_PACKAGES: List[Tuple[str, str, str]] = [
    ("numpy", "基础数值计算与线性代数（PTDF/B矩阵构建）", "必装"),
    ("scipy", "科学计算与内置 HiGHS LP/MILP 求解接口", "强烈推荐"),
    ("pandas", "时间序列处理（96点曲线、交易结算账单分析）", "必装"),
    ("pypsa", "电力系统与多能耦合优化框架（DC-OPF/SCUC/储能）", "推荐"),
    ("pandapower", "配电网/输电网交流潮流与 AC-OPF 仿真", "推荐"),
    ("pulp", "轻量级线性/整数规划建模语言（适合快速写 SCUC/储能模型）", "可选"),
    ("cvxpy", "凸优化建模语言（适合随机/鲁棒优化与风险度量 CVaR）", "推荐"),
    ("highspy", "开源高性能 LP/MILP/QP 求解器 HiGHS 原生 Python 接口", "强烈推荐"),
]


def run_env_check() -> Dict[str, Optional[str]]:
    """检查目标 Python 包安装状态并打印结构化表格。"""
    print("=" * 84)
    print("PART 1 | 电力市场仿真与优化 Python 环境自检")
    print("=" * 84)
    print(f"Python 版本 : {sys.version.split()[0]} ({platform.system()} {platform.machine()})")
    print(f"解释器路径  : {sys.executable}\n")

    status: Dict[str, Optional[str]] = {}
    header = f"{'包名':<13} {'级别':<8} {'状态':<14} {'用途说明'}"
    print(header)
    print("-" * 84)
    missing: List[str] = []

    for pkg, desc, level in TARGET_PACKAGES:
        try:
            mod = importlib.import_module(pkg)
            ver = getattr(mod, "__version__", "installed")
            status[pkg] = str(ver)
            state_str = f"OK ({ver})"
        except Exception:
            status[pkg] = None
            state_str = "MISSING"
            missing.append(pkg)
        print(f"{pkg:<13} {level:<8} {state_str:<14} {desc}")

    print("-" * 84)
    if missing:
        print(f"未安装包 ({len(missing)} 个): {', '.join(missing)}")
        print("建议安装命令 (推荐在 Python 3.11/3.12 venv 中执行):")
        print("  pip install numpy scipy pandas highspy pulp cvxpy pypsa pandapower")
    else:
        print("全部核心仿真与优化包均已就绪！")
    print()
    return status


# =============================================================================
# Part 2: 零依赖线性代数与纯 Python 两阶段单纯形 LP 求解器（Fallback）
# =============================================================================

def _solve_linear_system(a_in: List[List[float]], b_in: List[float]) -> List[float]:
    """带列主元的高斯消元法求解 A x = b（零依赖，用于计算 PTDF）。"""
    n = len(b_in)
    a = [row[:] for row in a_in]
    b = b_in[:]
    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(a[r][col]))
        if abs(a[pivot][col]) < 1e-12:
            raise ValueError("矩阵奇异，无法求逆（请检查网络连通性）。")
        if pivot != col:
            a[col], a[pivot] = a[pivot], a[col]
            b[col], b[pivot] = b[pivot], b[col]
        piv_val = a[col][col]
        for r in range(col + 1, n):
            factor = a[r][col] / piv_val
            if abs(factor) > 1e-15:
                for c in range(col, n):
                    a[r][c] -= factor * a[col][c]
                b[r] -= factor * b[col]
    x = [0.0] * n
    for r in range(n - 1, -1, -1):
        s = b[r] - sum(a[r][c] * x[c] for c in range(r + 1, n))
        x[r] = s / a[r][r]
    return x


@dataclass
class LPSolution:
    x: List[float]
    obj: float
    eqlin_marginals: List[float]   # d(obj)/d(b_eq)
    ineqlin_marginals: List[float] # d(obj)/d(b_ub) <= 0
    backend: str


def _simplex_pivot(tab: List[List[float]], basis: List[int], row: int, col: int) -> None:
    """单纯形表标准高斯-约当转轴。"""
    piv = tab[row][col]
    ncols = len(tab[0])
    for j in range(ncols):
        tab[row][j] /= piv
    for i in range(len(tab)):
        if i == row:
            continue
        factor = tab[i][col]
        if abs(factor) > 1e-15:
            for j in range(ncols):
                tab[i][j] -= factor * tab[row][j]
    basis[row] = col


def _run_simplex_phase(
    tab: List[List[float]], basis: List[int], allowed_cols: int, eps: float = 1e-10
) -> None:
    """运行单纯形迭代（Bland 规则防止退化循环），最小化最后一行目标。"""
    m = len(basis)
    obj_row = len(tab) - 1
    rhs_col = len(tab[0]) - 1
    for _ in range(5000):
        # 在允许列中选择最负的检验数（或 Bland 最小索引）
        entering = -1
        best_rc = -eps
        for j in range(allowed_cols):
            if tab[obj_row][j] < best_rc:
                best_rc = tab[obj_row][j]
                entering = j
        if entering == -1:
            return
        # 最小比值检验（Bland 破平局）
        leaving = -1
        best_ratio = float("inf")
        for i in range(m):
            aij = tab[i][entering]
            if aij > eps:
                ratio = tab[i][rhs_col] / aij
                if ratio < best_ratio - 1e-12 or (
                    abs(ratio - best_ratio) <= 1e-12 and (leaving == -1 or basis[i] < basis[leaving])
                ):
                    best_ratio = ratio
                    leaving = i
        if leaving == -1:
            raise RuntimeError("LP 问题无界。")
        _simplex_pivot(tab, basis, leaving, entering)
    raise RuntimeError("单纯形法超出最大迭代次数。")


def solve_lp_pure_python(
    c: Sequence[float],
    a_ub: Sequence[Sequence[float]],
    b_ub: Sequence[float],
    a_eq: Sequence[Sequence[float]],
    b_eq: Sequence[float],
) -> LPSolution:
    """
    纯 Python 两阶段单纯形法求解标准非负 LP：
      min  c^T x
      s.t. A_ub x <= b_ub
           A_eq x  = b_eq
           x >= 0
    并从最终单纯形表精确提取等式与不等式约束的影子价格（对偶乘子）。
    """
    n = len(c)
    m_ub = len(b_ub)
    m_eq = len(b_eq)
    m = m_ub + m_eq

    # 统一将每行整理为 RHS >= 0 的标准等式形式：
    #   原始 row i 乘以 sign_i (+1 或 -1) 得到 (sign_i * A_i) x + s_i (若有) + art_i = |b_i|
    row_signs: List[float] = []
    slack_cols: List[Optional[int]] = []
    art_cols: List[Optional[int]] = []

    next_col = n
    rows_a: List[List[float]] = []
    rows_b: List[float] = []

    for i in range(m_ub):
        sign = 1.0 if b_ub[i] >= -1e-12 else -1.0
        row_signs.append(sign)
        rows_a.append([sign * val for val in a_ub[i]])
        rows_b.append(max(0.0, sign * b_ub[i]))
        slack_cols.append(next_col)
        next_col += 1
        art_cols.append(None)  # 若 sign < 0 则需人工变量

    for i in range(m_eq):
        sign = 1.0 if b_eq[i] >= -1e-12 else -1.0
        row_signs.append(sign)
        rows_a.append([sign * val for val in a_eq[i]])
        rows_b.append(max(0.0, sign * b_eq[i]))
        slack_cols.append(None)
        art_cols.append(None)

    n_real_and_slack = next_col
    for i in range(m):
        if i < m_ub and row_signs[i] > 0:
            continue  # 松弛变量 +1 直接作初始基变量
        art_cols[i] = next_col
        next_col += 1

    total_vars = next_col
    # 构建 Phase 1 单纯形表：m 行约束 + 1 行 Phase 1 目标（最小化人工变量之和）
    tab: List[List[float]] = [[0.0] * (total_vars + 1) for _ in range(m + 1)]
    basis: List[int] = [-1] * m

    for i in range(m):
        for j in range(n):
            tab[i][j] = rows_a[i][j]
        if slack_cols[i] is not None:
            # 原始不等式为 A_ub x + s = b_ub，乘以 sign 后为 (sign A_ub) x + sign * s = |b_ub|
            tab[i][slack_cols[i]] = row_signs[i]
        if art_cols[i] is not None:
            tab[i][art_cols[i]] = 1.0
            basis[i] = art_cols[i]
        else:
            assert slack_cols[i] is not None
            basis[i] = slack_cols[i]
        tab[i][total_vars] = rows_b[i]

    # Phase 1 目标：min sum(art_i) => 检验数行初始为 +1 在人工变量列，再减去含人工基变量的行
    has_art = any(a is not None for a in art_cols)
    if has_art:
        for a_col in art_cols:
            if a_col is not None:
                tab[m][a_col] = 1.0
        for i in range(m):
            if art_cols[i] is not None:
                for j in range(total_vars + 1):
                    tab[m][j] -= tab[i][j]
        _run_simplex_phase(tab, basis, total_vars)
        if abs(tab[m][total_vars]) > 1e-7:
            raise RuntimeError(f"LP 问题无可行解（Phase 1 残差={-tab[m][total_vars]:.3e}）。")
        # 若有人工变量仍留在基中（退化情形），将其转轴出基
        for i in range(m):
            if basis[i] >= n_real_and_slack:
                piv_col = next((j for j in range(n_real_and_slack) if abs(tab[i][j]) > 1e-10), None)
                if piv_col is not None:
                    _simplex_pivot(tab, basis, i, piv_col)

    # Phase 2 目标：保留全部列以便读取人工变量列对应的等式对偶乘子，但仅允许在非人工列进基
    c_full = list(c) + [0.0] * (total_vars - n)
    tab[m] = [0.0] * (total_vars + 1)
    for j in range(total_vars):
        tab[m][j] = c_full[j]
    # 消去基变量对应的目标系数
    for i in range(m):
        cb = c_full[basis[i]]
        if abs(cb) > 1e-15:
            for j in range(total_vars + 1):
                tab[m][j] -= cb * tab[i][j]

    _run_simplex_phase(tab, basis, n_real_and_slack)

    # 提取原始最优解 x 与目标值（注意：tab[m][rhs] = -c_B^T x_B = -obj）
    x = [0.0] * n
    for i in range(m):
        if basis[i] < n:
            x[basis[i]] = tab[i][total_vars]
    obj = sum(c[j] * x[j] for j in range(n))

    # 提取精确对偶乘子（灵敏度 d(obj)/d(b_i)）：
    # 对标准形式 A' x = b'，初始单位矩阵列 e_i 最终在目标行中的检验数为 rc_i = 0 - y'_i，
    # 故 d(obj)/d(b'_i) = y'_i = -rc_i；还原符号后 d(obj)/d(b_i) = sign_i * (-rc_i)。
    ineqlin_marginals: List[float] = []
    for i in range(m_ub):
        if row_signs[i] > 0:
            sc = slack_cols[i]
            assert sc is not None
            rc = tab[m][sc]  # 对应 +e_i 列
            y_prime = -rc
        else:
            ac = art_cols[i]
            assert ac is not None
            rc = tab[m][ac]  # 对应 +e_i 列（人工变量初始成本在 Phase 2 为 0）
            y_prime = -rc
        ineqlin_marginals.append(row_signs[i] * y_prime)

    eqlin_marginals: List[float] = []
    for k in range(m_eq):
        i = m_ub + k
        ac = art_cols[i]
        assert ac is not None
        rc = tab[m][ac]
        y_prime = -rc
        eqlin_marginals.append(row_signs[i] * y_prime)

    return LPSolution(
        x=x,
        obj=obj,
        eqlin_marginals=eqlin_marginals,
        ineqlin_marginals=ineqlin_marginals,
        backend="pure-python-simplex (zero-dependency fallback)",
    )


def solve_lp(
    c: Sequence[float],
    a_ub: Sequence[Sequence[float]],
    b_ub: Sequence[float],
    a_eq: Sequence[Sequence[float]],
    b_eq: Sequence[float],
) -> LPSolution:
    """优先调用 SciPy/HiGHS，未安装 SciPy 时无缝切换纯 Python 单纯形求解器。"""
    try:
        from scipy.optimize import linprog  # type: ignore

        res = linprog(
            c=c,
            A_ub=a_ub if a_ub else None,
            b_ub=b_ub if b_ub else None,
            A_eq=a_eq if a_eq else None,
            b_eq=b_eq if b_eq else None,
            bounds=(0, None),
            method="highs",
        )
        if not res.success:
            raise RuntimeError(f"SciPy/HiGHS 求解失败: {res.message}")
        return LPSolution(
            x=[float(v) for v in res.x],
            obj=float(res.fun),
            eqlin_marginals=[float(v) for v in res.eqlin.marginals] if a_eq else [],
            ineqlin_marginals=[float(v) for v in res.ineqlin.marginals] if a_ub else [],
            backend="scipy.optimize.linprog (HiGHS)",
        )
    except ImportError:
        return solve_lp_pure_python(c, a_ub, b_ub, a_eq, b_eq)


# =============================================================================
# Part 3: 3 节点 DC-OPF 现货出清与 LMP 分解核心引擎
# =============================================================================

@dataclass
class Generator:
    name: str
    bus: int            # 0-based bus index
    cost: float         # 元/MWh
    p_min: float        # MW
    p_max: float        # MW


@dataclass
class Line:
    name: str
    from_bus: int       # 0-based
    to_bus: int         # 0-based
    x_pu: float         # 电抗 (p.u.)
    f_max: float        # 双向热稳限额 (MW)


@dataclass
class DCOPFResult:
    case_name: str
    backend: str
    ref_bus: int
    ptdf: List[List[float]]           # shape: [n_lines][n_buses]
    gen_dispatch: List[float]         # MW
    line_flows: List[float]           # MW
    total_cost: float                 # 元/h
    energy_price: float               # lambda_ref (元/MWh)
    congestion_components: List[float]# 每个节点的阻塞分量 (元/MWh)
    lmp: List[float]                  # 每个节点的 LMP = energy + congestion (元/MWh)
    line_shadow_prices: List[float]   # 每条线路的方向性阻塞影子价格 mu_pos - mu_neg (元/MW)
    load_payment: float               # 用户总购电费 (元/h)
    gen_revenue: float                # 发电侧总收入 (元/h)
    congestion_rent: float            # 阻塞盈余 = 用户支付 - 发电收入 (元/h)
    shadow_rent_check: float          # 理论阻塞盈余 = sum(mu_l * f_l) (元/h)
    fd_lmp_max_err: float             # 有限差分扰动验证最大误差 (元/MWh)


def compute_ptdf(n_buses: int, lines: Sequence[Line], ref_bus: int) -> List[List[float]]:
    """
    由支路电抗严格推导直流潮流功率转移分布因子（PTDF）：
      对每一节点 k != ref_bus，注入 +1 MW 于节点 k、在参考节点 ref_bus 抽出 1 MW，
      求解 B_red * theta_red = e_k，得到各线路潮流增量 f_l = (theta_from - theta_to) / x_l。
    """
    # 构建完整电纳矩阵 B
    b_full = [[0.0] * n_buses for _ in range(n_buses)]
    for ln in lines:
        b = 1.0 / ln.x_pu
        i, j = ln.from_bus, ln.to_bus
        b_full[i][i] += b
        b_full[j][j] += b
        b_full[i][j] -= b
        b_full[j][i] -= b

    non_ref = [i for i in range(n_buses) if i != ref_bus]
    b_red = [[b_full[r][c] for c in non_ref] for r in non_ref]

    ptdf = [[0.0] * n_buses for _ in lines]
    for idx_k, k in enumerate(non_ref):
        rhs = [1.0 if r == idx_k else 0.0 for r in range(len(non_ref))]
        theta_red = _solve_linear_system(b_red, rhs)
        theta = [0.0] * n_buses
        for pos, bus_idx in enumerate(non_ref):
            theta[bus_idx] = theta_red[pos]
        for l_idx, ln in enumerate(lines):
            ptdf[l_idx][k] = (theta[ln.from_bus] - theta[ln.to_bus]) / ln.x_pu
    return ptdf


def solve_dcopf(
    case_name: str,
    bus_names: Sequence[str],
    loads: Sequence[float],
    gens: Sequence[Generator],
    lines: Sequence[Line],
    ref_bus: int = 0,
    verify_fd: bool = True,
) -> DCOPFResult:
    """
    使用 PTDF 形式求解单时段无损 DC-OPF（SCED 核心数学模型）：
      min   sum_g c_g * P_g
      s.t.  sum_g P_g = sum_i D_i                              (对偶: lambda_ref)
            sum_g PTDF[l, bus(g)] * P_g <=  F_max[l] + f0[l]   (对偶: -mu_l^+)
           -sum_g PTDF[l, bus(g)] * P_g <=  F_max[l] - f0[l]   (对偶: -mu_l^-)
            P_min[g] <= P_g <= P_max[g]
      其中 f0[l] = sum_i PTDF[l, i] * D_i 表示负荷分布造成的基线潮流抵消项。
    """
    n_buses = len(bus_names)
    n_gens = len(gens)
    n_lines = len(lines)
    ptdf = compute_ptdf(n_buses, lines, ref_bus)

    # 通过平移变量 y_g = P_g - P_min[g] >= 0 处理非零下限
    c = [g.cost for g in gens]
    p_min_sum = sum(g.p_min for g in gens)
    total_load = sum(loads)

    a_eq = [[1.0] * n_gens]
    b_eq = [total_load - p_min_sum]

    a_ub: List[List[float]] = []
    b_ub: List[float] = []

    # 1) 线路正向热稳约束：f_l <= F_max
    for l_idx, ln in enumerate(lines):
        row = [ptdf[l_idx][g.bus] for g in gens]
        base_inj = sum(ptdf[l_idx][g.bus] * g.p_min for g in gens) - sum(
            ptdf[l_idx][i] * loads[i] for i in range(n_buses)
        )
        a_ub.append(row)
        b_ub.append(ln.f_max - base_inj)

    # 2) 线路反向热稳约束：-f_l <= F_max
    for l_idx, ln in enumerate(lines):
        row = [-ptdf[l_idx][g.bus] for g in gens]
        base_inj = sum(ptdf[l_idx][g.bus] * g.p_min for g in gens) - sum(
            ptdf[l_idx][i] * loads[i] for i in range(n_buses)
        )
        a_ub.append(row)
        b_ub.append(ln.f_max + base_inj)

    # 3) 机组出力上限：y_g <= P_max - P_min
    for g_idx, g in enumerate(gens):
        row = [1.0 if j == g_idx else 0.0 for j in range(n_gens)]
        a_ub.append(row)
        b_ub.append(g.p_max - g.p_min)

    sol = solve_lp(c=c, a_ub=a_ub, b_ub=b_ub, a_eq=a_eq, b_eq=b_eq)

    gen_dispatch = [sol.x[g_idx] + gens[g_idx].p_min for g_idx in range(n_gens)]
    total_cost = sum(gens[g_idx].cost * gen_dispatch[g_idx] for g_idx in range(n_gens))

    # 计算实际潮流
    net_inj = [-loads[i] for i in range(n_buses)]
    for g_idx, g in enumerate(gens):
        net_inj[g.bus] += gen_dispatch[g_idx]
    line_flows = [
        sum(ptdf[l_idx][i] * net_inj[i] for i in range(n_buses)) for l_idx in range(n_lines)
    ]

    # 提取 LMP 三要素中的能量分量与阻塞分量（无损模型下网损分量为 0）
    # 注意：ineqlin_marginals 为 d(obj)/d(b_ub) <= 0，故影子价格 mu = -marginal >= 0
    energy_price = sol.eqlin_marginals[0]
    mu_pos = [-sol.ineqlin_marginals[l_idx] for l_idx in range(n_lines)]
    mu_neg = [-sol.ineqlin_marginals[n_lines + l_idx] for l_idx in range(n_lines)]
    line_shadow_prices = [mu_pos[l_idx] - mu_neg[l_idx] for l_idx in range(n_lines)]

    # 关键公式：LMP_i = lambda_ref - sum_l PTDF[l, i] * (mu_l^+ - mu_l^-)
    def _clean_zero(v: float) -> float:
        return 0.0 if abs(v) < 1e-10 else v

    energy_price = _clean_zero(energy_price)
    line_shadow_prices = [_clean_zero(v) for v in line_shadow_prices]
    congestion_components = [
        _clean_zero(-sum(ptdf[l_idx][i] * line_shadow_prices[l_idx] for l_idx in range(n_lines)))
        for i in range(n_buses)
    ]
    lmp = [_clean_zero(energy_price + congestion_components[i]) for i in range(n_buses)]

    # 市场结算与阻塞盈余核算
    load_payment = sum(loads[i] * lmp[i] for i in range(n_buses))
    gen_revenue = sum(gen_dispatch[g_idx] * lmp[gens[g_idx].bus] for g_idx in range(n_gens))
    congestion_rent = load_payment - gen_revenue
    shadow_rent_check = sum(line_shadow_prices[l_idx] * line_flows[l_idx] for l_idx in range(n_lines))

    # 有限差分独立验算：在每个节点分别增加 eps = 1e-3 MW 负荷，重解 LP 验证 dC/dD_i == LMP_i
    fd_max_err = 0.0
    if verify_fd:
        eps = 1e-3
        for i in range(n_buses):
            perturbed = list(loads)
            perturbed[i] += eps
            res_p = solve_dcopf(
                case_name=case_name,
                bus_names=bus_names,
                loads=perturbed,
                gens=gens,
                lines=lines,
                ref_bus=ref_bus,
                verify_fd=False,
            )
            fd_lmp = (res_p.total_cost - total_cost) / eps
            fd_max_err = max(fd_max_err, abs(fd_lmp - lmp[i]))

    return DCOPFResult(
        case_name=case_name,
        backend=sol.backend,
        ref_bus=ref_bus,
        ptdf=ptdf,
        gen_dispatch=gen_dispatch,
        line_flows=line_flows,
        total_cost=total_cost,
        energy_price=energy_price,
        congestion_components=congestion_components,
        lmp=lmp,
        line_shadow_prices=line_shadow_prices,
        load_payment=load_payment,
        gen_revenue=gen_revenue,
        congestion_rent=congestion_rent,
        shadow_rent_check=shadow_rent_check,
        fd_lmp_max_err=fd_max_err,
    )


def print_result(
    res: DCOPFResult,
    bus_names: Sequence[str],
    loads: Sequence[float],
    gens: Sequence[Generator],
    lines: Sequence[Line],
) -> None:
    """清晰打印 PTDF、机组出清、线路潮流、LMP 分解与阻塞盈余对账。"""
    print("=" * 84)
    print(f"场景: {res.case_name}")
    print(f"参考节点: {bus_names[res.ref_bus]} | 求解后端: {res.backend}")
    print("-" * 84)

    print("1) PTDF 功率转移分布因子矩阵 (相对参考节点):")
    hdr = f"  {'线路':<10}" + "".join(f"{b:>14}" for b in bus_names)
    print(hdr)
    for l_idx, ln in enumerate(lines):
        vals = "".join(f"{res.ptdf[l_idx][i]:>14.4f}" for i in range(len(bus_names)))
        print(f"  {ln.name:<10}{vals}")

    print("\n2) 机组出清结果:")
    print(f"  {'机组':<10} {'所在节点':<10} {'报价(元/MWh)':>14} {'出清出力(MW)':>14} {'节点LMP':>12} {'收入(元/h)':>14}")
    for g_idx, g in enumerate(gens):
        p = res.gen_dispatch[g_idx]
        price = res.lmp[g.bus]
        print(
            f"  {g.name:<10} {bus_names[g.bus]:<10} {g.cost:>14.2f} {p:>14.2f} "
            f"{price:>12.2f} {p * price:>14.2f}"
        )

    print("\n3) 线路潮流与阻塞影子价格:")
    print(f"  {'线路':<10} {'有功潮流(MW)':>14} {'热稳限额(MW)':>14} {'负载率':>10} {'阻塞影子价(元/MW)':>18}")
    for l_idx, ln in enumerate(lines):
        fl = res.line_flows[l_idx]
        ratio = abs(fl) / ln.f_max * 100.0
        tag = " [阻塞!]" if abs(abs(fl) - ln.f_max) < 1e-4 else ""
        print(
            f"  {ln.name:<10} {fl:>14.2f} {ln.f_max:>14.2f} {ratio:>9.1f}% "
            f"{res.line_shadow_prices[l_idx]:>16.2f}{tag}"
        )

    print("\n4) 节点边际电价 (LMP) 精确分解 [LMP = 能量分量 + 阻塞分量]:")
    print(f"  {'节点':<10} {'负荷(MW)':>10} {'能量分量':>12} {'阻塞分量':>12} {'最终 LMP(元/MWh)':>18}")
    for i, b in enumerate(bus_names):
        print(
            f"  {b:<10} {loads[i]:>10.2f} {res.energy_price:>12.2f} "
            f"{res.congestion_components[i]:>+12.2f} {res.lmp[i]:>18.2f}"
        )

    print("\n5) 财务结算与数学验算:")
    print(f"  系统总发电成本               : {res.total_cost:>12.2f} 元/h")
    print(f"  用户侧总购电支出 (sum D*LMP) : {res.load_payment:>12.2f} 元/h")
    print(f"  发电侧总售电收入 (sum P*LMP) : {res.gen_revenue:>12.2f} 元/h")
    print(f"  市场阻塞盈余 (Merch. Surplus): {res.congestion_rent:>12.2f} 元/h")
    print(f"  恒等式验算 (sum mu_l * f_l)  : {res.shadow_rent_check:>12.2f} 元/h "
          f"(差值={abs(res.congestion_rent - res.shadow_rent_check):.2e})")
    print(f"  有限差分 LMP 独立验算最大误差: {res.fd_lmp_max_err:.2e} 元/MWh")
    print()


def run_mini_dcopf_demos() -> None:
    """运行 3 个递进的 3 节点环网 DC-OPF 现货出清案例。"""
    print("=" * 84)
    print("PART 2 | 3 节点环网 DC-OPF 现货出清与 LMP 分解验证 Demo")
    print("=" * 84)
    print("拓扑：Bus1 - Bus2 - Bus3 等电抗三角环网 (X12 = X13 = X23 = 0.1 p.u.)\n")

    bus_names = ["Bus 1", "Bus 2", "Bus 3"]

    # -------------------------------------------------------------------------
    # Case A: 无阻塞 —— 全网统一边际电价
    # -------------------------------------------------------------------------
    gens_ab = [
        Generator("G1(低价煤/风)", bus=0, cost=200.0, p_min=0.0, p_max=200.0),
        Generator("G2(中价气/煤)", bus=1, cost=400.0, p_min=0.0, p_max=200.0),
    ]
    loads_ab = [0.0, 0.0, 180.0]
    lines_a = [
        Line("Line 1-2", 0, 1, x_pu=0.1, f_max=200.0),
        Line("Line 1-3", 0, 2, x_pu=0.1, f_max=200.0),
        Line("Line 2-3", 1, 2, x_pu=0.1, f_max=200.0),
    ]
    res_a = solve_dcopf(
        "Case A | 无阻塞基准工况（全网统一边际电价 = 200 元/MWh）",
        bus_names, loads_ab, gens_ab, lines_a, ref_bus=0,
    )
    print_result(res_a, bus_names, loads_ab, gens_ab, lines_a)

    # -------------------------------------------------------------------------
    # Case B: Line 1-3 阻塞（F_max = 100 MW）—— 反直觉高价 LMP_3 = 600 > max(bid)
    # -------------------------------------------------------------------------
    lines_b = [
        Line("Line 1-2", 0, 1, x_pu=0.1, f_max=200.0),
        Line("Line 1-3", 0, 2, x_pu=0.1, f_max=100.0),
        Line("Line 2-3", 1, 2, x_pu=0.1, f_max=200.0),
    ]
    res_b = solve_dcopf(
        "Case B | Line 1-3 阻塞（100 MW）-> Bus 3 出现 600 元/MWh（高于最贵报价 400!）",
        bus_names, loads_ab, gens_ab, lines_b, ref_bus=0,
    )
    print_result(res_b, bus_names, loads_ab, gens_ab, lines_b)

    # -------------------------------------------------------------------------
    # Case C: Line 1-2 阻塞（F_max = 40 MW）—— 纯物理阻塞引发结构性负电价 -300 元/MWh
    # -------------------------------------------------------------------------
    gens_c = [
        Generator("G3(低价新能源)", bus=2, cost=50.0, p_min=0.0, p_max=250.0),
        Generator("G2(高价调峰机)", bus=1, cost=400.0, p_min=0.0, p_max=200.0),
    ]
    loads_c = [15.0, 165.0, 0.0]
    lines_c = [
        Line("Line 1-2", 0, 1, x_pu=0.1, f_max=40.0),
        Line("Line 1-3", 0, 2, x_pu=0.1, f_max=200.0),
        Line("Line 2-3", 1, 2, x_pu=0.1, f_max=200.0),
    ]
    res_c = solve_dcopf(
        "Case C | Line 1-2 阻塞（40 MW）-> 所有报价为正却产生 Bus 1 结构性负电价 (-300 元/MWh!)",
        bus_names, loads_c, gens_c, lines_c, ref_bus=2,
    )
    print_result(res_c, bus_names, loads_c, gens_c, lines_c)

    # 断言核心数学结论，确保脚本可作为自动化回归验证使用
    assert math.isclose(res_a.lmp[2], 200.0, abs_tol=1e-5)
    assert math.isclose(res_b.lmp[2], 600.0, abs_tol=1e-5)
    assert math.isclose(res_b.congestion_rent, 60000.0, abs_tol=1e-4)
    assert math.isclose(res_c.lmp[0], -300.0, abs_tol=1e-5)
    assert math.isclose(res_c.congestion_rent, 42000.0, abs_tol=1e-4)
    assert max(res_a.fd_lmp_max_err, res_b.fd_lmp_max_err, res_c.fd_lmp_max_err) < 1e-4

    print("=" * 84)
    print("全部 3 个 DC-OPF / LMP 场景数学断言与有限差分对偶验算全部通过！[PASS]")
    print("核心启示：")
    print("  1. Case B：由于环网基尔霍夫电压定律，Bus 3 每增 1 MW 负荷须减发 G1(-1 MW)并增发 G2(+2 MW)，")
    print("     导致 LMP_3 = -1*200 + 2*400 = 600 元/MWh，远高于全网最高报价 400 元/MWh。")
    print("  2. Case C：Bus 1 每增 1 MW 负荷（或独立储能充电！）可反向卸载 Line 1-2 阻塞，")
    print("     释放低价新能源 G3(+2 MW) 替代高价机组 G2(-1 MW)，LMP_1 = +2*50 - 1*400 = -300 元/MWh。")
    print("  3. 无论何种参考节点，各节点 LMP 绝对值唯一不变，且阻塞盈余严格等于 sum(mu_l * f_l)。")
    print("=" * 84)


if __name__ == "__main__":
    run_env_check()
    run_mini_dcopf_demos()
