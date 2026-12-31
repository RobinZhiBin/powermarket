#!/usr/bin/env python3
"""
lab_scuc_sced_lmp.py
====================
《电力现货市场与交易》第 02 课配套综合仿真与数学验算实验脚本
主题：现货出清核心机理——SCUC/SCED 优化引擎、LMP 节点电价数学本质与中长期差价结算（CfD）

本脚本零第三方强依赖（内置纯 Python 两阶段单纯形 LP 求解器；若环境已安装 SciPy/HiGHS 则自动加速），
单命令 `python3 lab_scuc_sced_lmp.py` 即可完整复现并自动化断言校验第 02 课三大核心模块：

  Part 1 | 3 节点环网 DC-OPF、LMP 分量拆解、阻塞盈余恒等式与参考节点不变性验证
           - Case A（无阻塞基准：LMP = [200, 200, 200] 元/MWh，阻塞盈余 = 0 元/h）
           - Case B（Line 1-3 阻塞：LMP = [200, 400, 600] 元/MWh，阻塞盈余 = 60,000 元/h）
           - Case C（Line 1-2 阻塞：全正报价出结构性负电价 [-300, 400, 50] 元/MWh，盈余 = 42,000 元/h）
           - 双边有限差分 LMP 独立校验 (< 1e-7) + 参考节点切换不变性验证 (Bus1 / Bus2 / Bus3)

  Part 2 | 6 时段 Mini SCUC (MILP) vs SCED (LP)、Make-Whole Uplift 与煤电理性负报价推演
           - 精确枚举合法最小开/停机组合求解 6 时段全局最优 SCUC (总成本 = 352,350 元)
           - 冻结最优开机组合 u* 运行多时段 SCED (LP)，提取双边有限差分验算通过的逐时段 LMP
           - 精确对账 Make-Whole Uplift（G1 = 0, G2 = 3,600, G3 = 8,000, 合计 = 11,600 元）
           - 300 MW 煤电午间理性负报价盈亏平衡点验算（纯经济临界价 = -1,115.00 元/MWh）

  Part 3 | 中长期差价合约（CfD）+ 日前/实时三部制结算四重恒等式与节点基差风险验证
           - 覆盖 100 MW 机组 4 大经典交易情景（33,200 / 16,400 / 1,000 / 35,200 元）
           - 严格证明 1217 号文方式一、方式二、全实时双 CfD、偏差归因四公式分毫不差 (< 1e-10)
           - 演示中长期参考点与机组所在物理节点存在阻塞基差 (P_ref != P_DA) 时的财务敞口

数据与规则基准：严格对齐本课 research_brief.md 与 00_env_check_and_mini_dcopf.py。
"""

from __future__ import annotations

import itertools
import math
import platform
import sys
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple


# =============================================================================
# Core Engine: 零依赖线性代数 + 纯 Python 两阶段单纯形 LP 求解器（自动优先 HiGHS）
# =============================================================================

def _solve_linear_system(a_in: List[List[float]], b_in: List[float]) -> List[float]:
    """带列主元的高斯消元法求解线性方程组 A x = b（用于精确计算 PTDF 矩阵）。"""
    n = len(b_in)
    a = [row[:] for row in a_in]
    b = b_in[:]
    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(a[r][col]))
        if abs(a[pivot][col]) < 1e-12:
            raise ValueError("矩阵奇异，无法求逆（请检查网络连通性与参考节点设定）。")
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
    eqlin_marginals: List[float]    # d(obj) / d(b_eq)
    ineqlin_marginals: List[float]  # d(obj) / d(b_ub) <= 0
    backend: str


def _simplex_pivot(tab: List[List[float]], basis: List[int], row: int, col: int) -> None:
    """单纯形表标准高斯-约当转轴操作。"""
    piv = tab[row][col]
    ncols = len(tab[0])
    inv_piv = 1.0 / piv
    row_ref = tab[row]
    for j in range(ncols):
        row_ref[j] *= inv_piv
    for i in range(len(tab)):
        if i == row:
            continue
        factor = tab[i][col]
        if abs(factor) > 1e-15:
            row_i = tab[i]
            for j in range(ncols):
                row_i[j] -= factor * row_ref[j]
    basis[row] = col


def _run_simplex_phase(
    tab: List[List[float]], basis: List[int], allowed_cols: int, eps: float = 1e-10
) -> None:
    """运行单纯形迭代（带最小比值与 Bland 破平局防退化循环），最小化最后一行目标。"""
    m = len(basis)
    obj_row = len(tab) - 1
    rhs_col = len(tab[0]) - 1
    for _ in range(8000):
        entering = -1
        best_rc = -eps
        obj_line = tab[obj_row]
        for j in range(allowed_cols):
            if obj_line[j] < best_rc:
                best_rc = obj_line[j]
                entering = j
        if entering == -1:
            return
        leaving = -1
        best_ratio = float("inf")
        for i in range(m):
            aij = tab[i][entering]
            if aij > eps:
                ratio = tab[i][rhs_col] / aij
                if ratio < best_ratio - 1e-12 or (
                    abs(ratio - best_ratio) <= 1e-12
                    and (leaving == -1 or basis[i] < basis[leaving])
                ):
                    best_ratio = ratio
                    leaving = i
        if leaving == -1:
            raise RuntimeError("LP 问题无界。")
        _simplex_pivot(tab, basis, leaving, entering)
    raise RuntimeError("单纯形迭代超出最大次数上限。")


def solve_lp_pure_python(
    c: Sequence[float],
    a_ub: Sequence[Sequence[float]],
    b_ub: Sequence[float],
    a_eq: Sequence[Sequence[float]],
    b_eq: Sequence[float],
) -> Optional[LPSolution]:
    """
    纯 Python 两阶段单纯形法求解标准非负 LP：
      min  c^T x
      s.t. A_ub x <= b_ub
           A_eq x  = b_eq
           x >= 0
    返回精确原始解与等式/不等式影子价格（无可行解返回 None）。
    """
    n = len(c)
    m_ub = len(b_ub)
    m_eq = len(b_eq)
    m = m_ub + m_eq

    row_signs: List[float] = []
    slack_cols: List[Optional[int]] = []
    art_cols: List[Optional[int]] = []
    rows_a: List[List[float]] = []
    rows_b: List[float] = []

    next_col = n
    for i in range(m_ub):
        sign = 1.0 if b_ub[i] >= -1e-12 else -1.0
        row_signs.append(sign)
        rows_a.append([sign * val for val in a_ub[i]])
        rows_b.append(max(0.0, sign * b_ub[i]))
        slack_cols.append(next_col)
        next_col += 1
        art_cols.append(None)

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
            continue
        art_cols[i] = next_col
        next_col += 1

    total_vars = next_col
    tab: List[List[float]] = [[0.0] * (total_vars + 1) for _ in range(m + 1)]
    basis: List[int] = [-1] * m

    for i in range(m):
        for j in range(n):
            tab[i][j] = rows_a[i][j]
        if slack_cols[i] is not None:
            tab[i][slack_cols[i]] = row_signs[i]
        if art_cols[i] is not None:
            tab[i][art_cols[i]] = 1.0
            basis[i] = art_cols[i]
        else:
            assert slack_cols[i] is not None
            basis[i] = slack_cols[i]
        tab[i][total_vars] = rows_b[i]

    # Phase 1: 最小化人工变量之和以寻找可行基
    if any(a is not None for a in art_cols):
        for a_col in art_cols:
            if a_col is not None:
                tab[m][a_col] = 1.0
        for i in range(m):
            if art_cols[i] is not None:
                for j in range(total_vars + 1):
                    tab[m][j] -= tab[i][j]
        _run_simplex_phase(tab, basis, total_vars)
        if abs(tab[m][total_vars]) > 1e-7:
            return None  # 无可行解
        for i in range(m):
            if basis[i] >= n_real_and_slack:
                piv_col = next(
                    (j for j in range(n_real_and_slack) if abs(tab[i][j]) > 1e-10),
                    None,
                )
                if piv_col is not None:
                    _simplex_pivot(tab, basis, i, piv_col)

    # Phase 2: 求解原目标函数并保留人工列以提取精确等式影子价格
    c_full = list(c) + [0.0] * (total_vars - n)
    tab[m] = [0.0] * (total_vars + 1)
    for j in range(total_vars):
        tab[m][j] = c_full[j]
    for i in range(m):
        cb = c_full[basis[i]]
        if abs(cb) > 1e-15:
            for j in range(total_vars + 1):
                tab[m][j] -= cb * tab[i][j]

    _run_simplex_phase(tab, basis, n_real_and_slack)

    x = [0.0] * n
    for i in range(m):
        if basis[i] < n:
            x[basis[i]] = tab[i][total_vars]
    obj = sum(c[j] * x[j] for j in range(n))

    ineqlin_marginals: List[float] = []
    for i in range(m_ub):
        col_idx = slack_cols[i] if row_signs[i] > 0 else art_cols[i]
        assert col_idx is not None
        ineqlin_marginals.append(row_signs[i] * (-tab[m][col_idx]))

    eqlin_marginals: List[float] = []
    for k in range(m_eq):
        i = m_ub + k
        ac = art_cols[i]
        assert ac is not None
        eqlin_marginals.append(row_signs[i] * (-tab[m][ac]))

    return LPSolution(
        x=x,
        obj=obj,
        eqlin_marginals=eqlin_marginals,
        ineqlin_marginals=ineqlin_marginals,
        backend="pure-python-simplex (zero-dependency)",
    )


def solve_lp(
    c: Sequence[float],
    a_ub: Sequence[Sequence[float]],
    b_ub: Sequence[float],
    a_eq: Sequence[Sequence[float]],
    b_eq: Sequence[float],
) -> Optional[LPSolution]:
    """优先调用 SciPy/HiGHS；若环境未装 SciPy，无缝回退纯 Python 两阶段单纯形。"""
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
            return None
        return LPSolution(
            x=[float(v) for v in res.x],
            obj=float(res.fun),
            eqlin_marginals=[float(v) for v in res.eqlin.marginals] if a_eq else [],
            ineqlin_marginals=[float(v) for v in res.ineqlin.marginals] if a_ub else [],
            backend="scipy.optimize.linprog (HiGHS)",
        )
    except ImportError:
        return solve_lp_pure_python(c, a_ub, b_ub, a_eq, b_eq)


def _clean_zero(v: float, tol: float = 1e-10) -> float:
    return 0.0 if abs(v) < tol else v


# =============================================================================
# PART 1: 3 节点环网 DC-OPF、LMP 分解、阻塞盈余恒等式与参考节点不变性验证
# =============================================================================

@dataclass
class DCOPFGenerator:
    name: str
    bus: int      # 0-based
    cost: float   # 元/MWh
    p_min: float  # MW
    p_max: float  # MW


@dataclass
class Line:
    name: str
    from_bus: int
    to_bus: int
    x_pu: float   # 电抗 (p.u.)
    f_max: float  # 双向热稳限额 (MW)


@dataclass
class DCOPFResult:
    case_name: str
    backend: str
    ref_bus: int
    ptdf: List[List[float]]
    gen_dispatch: List[float]
    line_flows: List[float]
    total_cost: float
    energy_price: float
    congestion_components: List[float]
    lmp: List[float]
    line_shadow_prices: List[float]
    load_payment: float
    gen_revenue: float
    congestion_rent: float
    shadow_rent_check: float
    congestion_identity_err: float
    fd_lmp_max_err: float


def compute_ptdf(n_buses: int, lines: Sequence[Line], ref_bus: int) -> List[List[float]]:
    """严格由电抗矩阵推导直流潮流功率转移分布因子（PTDF）。"""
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
    gens: Sequence[DCOPFGenerator],
    lines: Sequence[Line],
    ref_bus: int = 0,
    verify_fd: bool = True,
) -> DCOPFResult:
    """
    求解 PTDF 形式的单时段无损 DC-OPF（SCED 核心模型），提取 LMP 能量/阻塞分量，
    并通过双边有限差分 (C(D+eps) - C(D-eps)) / (2*eps) 独立验证每个节点的 LMP。
    """
    n_buses = len(bus_names)
    n_gens = len(gens)
    n_lines = len(lines)
    ptdf = compute_ptdf(n_buses, lines, ref_bus)

    c = [g.cost for g in gens]
    p_min_sum = sum(g.p_min for g in gens)
    total_load = sum(loads)

    a_eq = [[1.0] * n_gens]
    b_eq = [total_load - p_min_sum]

    a_ub: List[List[float]] = []
    b_ub: List[float] = []

    # 线路正向与反向热稳限额
    for l_idx, ln in enumerate(lines):
        base_inj = sum(ptdf[l_idx][g.bus] * g.p_min for g in gens) - sum(
            ptdf[l_idx][i] * loads[i] for i in range(n_buses)
        )
        a_ub.append([ptdf[l_idx][g.bus] for g in gens])
        b_ub.append(ln.f_max - base_inj)
    for l_idx, ln in enumerate(lines):
        base_inj = sum(ptdf[l_idx][g.bus] * g.p_min for g in gens) - sum(
            ptdf[l_idx][i] * loads[i] for i in range(n_buses)
        )
        a_ub.append([-ptdf[l_idx][g.bus] for g in gens])
        b_ub.append(ln.f_max + base_inj)

    # 机组出力上限
    for g_idx, g in enumerate(gens):
        a_ub.append([1.0 if j == g_idx else 0.0 for j in range(n_gens)])
        b_ub.append(g.p_max - g.p_min)

    sol = solve_lp(c=c, a_ub=a_ub, b_ub=b_ub, a_eq=a_eq, b_eq=b_eq)
    if sol is None:
        raise RuntimeError(f"DC-OPF 无可行解: {case_name}")

    gen_dispatch = [sol.x[g_idx] + gens[g_idx].p_min for g_idx in range(n_gens)]
    total_cost = sum(gens[g_idx].cost * gen_dispatch[g_idx] for g_idx in range(n_gens))

    net_inj = [-loads[i] for i in range(n_buses)]
    for g_idx, g in enumerate(gens):
        net_inj[g.bus] += gen_dispatch[g_idx]
    line_flows = [
        sum(ptdf[l_idx][i] * net_inj[i] for i in range(n_buses))
        for l_idx in range(n_lines)
    ]

    energy_price = _clean_zero(sol.eqlin_marginals[0])
    mu_pos = [-sol.ineqlin_marginals[l_idx] for l_idx in range(n_lines)]
    mu_neg = [-sol.ineqlin_marginals[n_lines + l_idx] for l_idx in range(n_lines)]
    line_shadow_prices = [_clean_zero(mu_pos[l] - mu_neg[l]) for l in range(n_lines)]

    congestion_components = [
        _clean_zero(-sum(ptdf[l][i] * line_shadow_prices[l] for l in range(n_lines)))
        for i in range(n_buses)
    ]
    lmp = [_clean_zero(energy_price + congestion_components[i]) for i in range(n_buses)]

    load_payment = sum(loads[i] * lmp[i] for i in range(n_buses))
    gen_revenue = sum(gen_dispatch[g_idx] * lmp[gens[g_idx].bus] for g_idx in range(n_gens))
    congestion_rent = load_payment - gen_revenue
    shadow_rent_check = sum(line_shadow_prices[l] * line_flows[l] for l in range(n_lines))
    congestion_identity_err = _clean_zero(abs(congestion_rent - shadow_rent_check), tol=1e-9)

    # 双边有限差分 LMP 独立校验：(C(D_i + eps) - C(D_i - eps)) / (2 * eps)
    fd_max_err = 0.0
    if verify_fd:
        eps = 1e-3
        for i in range(n_buses):
            loads_plus = list(loads)
            loads_minus = list(loads)
            loads_plus[i] += eps
            loads_minus[i] -= eps
            res_p = solve_dcopf(case_name, bus_names, loads_plus, gens, lines, ref_bus, verify_fd=False)
            res_m = solve_dcopf(case_name, bus_names, loads_minus, gens, lines, ref_bus, verify_fd=False)
            fd_lmp = (res_p.total_cost - res_m.total_cost) / (2.0 * eps)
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
        congestion_identity_err=congestion_identity_err,
        fd_lmp_max_err=fd_max_err,
    )


def run_part1_dcopf_lab() -> None:
    print("=" * 88)
    print("PART 1 | 3 节点环网 DC-OPF 现货出清、LMP 分解与阻塞盈余恒等式验算")
    print("=" * 88)
    bus_names = ["Bus 1", "Bus 2", "Bus 3"]

    gens_ab = [
        DCOPFGenerator("G1(低价煤/风)", bus=0, cost=200.0, p_min=0.0, p_max=200.0),
        DCOPFGenerator("G2(中价气/煤)", bus=1, cost=400.0, p_min=0.0, p_max=200.0),
    ]
    loads_ab = [0.0, 0.0, 180.0]

    lines_a = [
        Line("Line 1-2", 0, 1, 0.1, 200.0),
        Line("Line 1-3", 0, 2, 0.1, 200.0),
        Line("Line 2-3", 1, 2, 0.1, 200.0),
    ]
    lines_b = [
        Line("Line 1-2", 0, 1, 0.1, 200.0),
        Line("Line 1-3", 0, 2, 0.1, 100.0),
        Line("Line 2-3", 1, 2, 0.1, 200.0),
    ]
    gens_c = [
        DCOPFGenerator("G3(低价新能源)", bus=2, cost=50.0, p_min=0.0, p_max=250.0),
        DCOPFGenerator("G2(高价调峰机)", bus=1, cost=400.0, p_min=0.0, p_max=200.0),
    ]
    loads_c = [15.0, 165.0, 0.0]
    lines_c = [
        Line("Line 1-2", 0, 1, 0.1, 40.0),
        Line("Line 1-3", 0, 2, 0.1, 200.0),
        Line("Line 2-3", 1, 2, 0.1, 200.0),
    ]

    cases = [
        ("Case A | 无阻塞基准 (全网统一 200 元/MWh)", loads_ab, gens_ab, lines_a, 0),
        ("Case B | Line 1-3 阻塞 100 MW (Bus 3 = 600 > 最高报价 400!)", loads_ab, gens_ab, lines_b, 0),
        ("Case C | Line 1-2 阻塞 40 MW (全正报价生出 Bus 1 = -300 负电价!)", loads_c, gens_c, lines_c, 2),
    ]

    results: List[DCOPFResult] = []
    for title, loads, gens, lines, ref in cases:
        res = solve_dcopf(title, bus_names, loads, gens, lines, ref_bus=ref, verify_fd=True)
        results.append(res)
        print(f"\n[{res.case_name}]  参考节点={bus_names[ref]} | 后端={res.backend}")
        print(
            "  机组出力 : "
            + ", ".join(f"{g.name}={res.gen_dispatch[i]:.1f} MW" for i, g in enumerate(gens))
        )
        print(
            "  线路潮流 : "
            + ", ".join(
                f"{ln.name}={res.line_flows[i]:+.1f}/{ln.f_max:.0f} MW (mu={res.line_shadow_prices[i]:.1f})"
                for i, ln in enumerate(lines)
            )
        )
        print("  节点 LMP 分解 [能量 + 阻塞 = LMP (元/MWh)]:")
        for i, b in enumerate(bus_names):
            print(
                f"    {b}: {res.energy_price:>7.2f} + ({res.congestion_components[i]:>+7.2f}) = "
                f"{res.lmp[i]:>7.2f}   [D={loads[i]:.0f} MW]"
            )
        print(
            f"  财务闭环 : 总成本={res.total_cost:,.2f} | 用户支付={res.load_payment:,.2f} | "
            f"发电收入={res.gen_revenue:,.2f} | 阻塞盈余={res.congestion_rent:,.2f} 元/h"
        )
        print(
            f"  数学校验 : 盈余恒等式误差={res.congestion_identity_err:.2e} | "
            f"双边有限差分 LMP 最大误差={res.fd_lmp_max_err:.2e} 元/MWh"
        )

    # 验证参考节点切换不变性（Case B 分别取 Bus 1 / Bus 2 / Bus 3 作参考节点）
    print("\n[参考节点切换不变性验证 | Case B 分别取 Bus 1 / Bus 2 / Bus 3 为参考节点]")
    print(f"  {'参考节点':<8} {'能量分量λ':>10} {'阻塞分量 [B1, B2, B3]':>28} {'最终 LMP [B1, B2, B3]':>28}")
    for ref in range(3):
        r_ref = solve_dcopf("RefCheck", bus_names, loads_ab, gens_ab, lines_b, ref_bus=ref, verify_fd=False)
        cong_str = "[" + ", ".join(f"{v:+.0f}" for v in r_ref.congestion_components) + "]"
        lmp_str = "[" + ", ".join(f"{v:.0f}" for v in r_ref.lmp) + "]"
        print(f"  {bus_names[ref]:<8} {r_ref.energy_price:>10.2f} {cong_str:>28} {lmp_str:>28}")
        for b in range(3):
            assert math.isclose(r_ref.lmp[b], results[1].lmp[b], abs_tol=1e-9)

    # 严格自动化断言
    res_a, res_b, res_c = results
    assert [round(v, 4) for v in res_a.lmp] == [200.0, 200.0, 200.0]
    assert math.isclose(res_a.congestion_rent, 0.0, abs_tol=1e-6)
    assert [round(v, 4) for v in res_b.lmp] == [200.0, 400.0, 600.0]
    assert math.isclose(res_b.congestion_rent, 60000.0, abs_tol=1e-5)
    assert [round(v, 4) for v in res_c.lmp] == [-300.0, 400.0, 50.0]
    assert math.isclose(res_c.congestion_rent, 42000.0, abs_tol=1e-5)
    assert max(r.congestion_identity_err for r in results) == 0.0
    assert max(r.fd_lmp_max_err for r in results) < 1e-7
    print("\n>> PART 1 全部断言通过（阻塞盈余恒等误差=0.00e+00，双边有限差分<1e-7，参考节点无关）[PASS]\n")


# =============================================================================
# PART 2: 6 时段 Mini SCUC (MILP) vs SCED (LP)、Make-Whole Uplift 与煤电负报价
# =============================================================================

@dataclass
class ThermalUnit:
    name: str
    p_min: float
    p_max: float
    marginal_cost: float  # 元/MWh
    no_load_cost: float   # 元/h
    startup_cost: float   # 元/次
    ramp_limit: float     # MW/h (同时作启停爬坡限额)
    min_up: int           # 最小连续开机小时数
    min_down: int         # 最小连续停机小时数
    u_init: int           # t=0 初始状态 (1=在线且已满足最小开机, 0=停机且已满足最小停机)
    p_init: float         # t=0 初始出力 (MW)


def _generate_valid_schedules(unit: ThermalUnit, n_periods: int) -> List[Tuple[int, ...]]:
    """枚举满足最小连续开机/停机约束的所有合法 0-1 启停轨迹。"""
    valid: List[Tuple[int, ...]] = []
    for sched in itertools.product((0, 1), repeat=n_periods):
        ok = True
        # 追踪当前已连续保持状态的时长（假设初始态在 t=0 前已充分满足约束）
        prev = unit.u_init
        run_len = max(unit.min_up, unit.min_down)
        for u in sched:
            if u == prev:
                run_len += 1
            else:
                if prev == 1 and run_len < unit.min_up:
                    ok = False
                    break
                if prev == 0 and run_len < unit.min_down:
                    ok = False
                    break
                prev = u
                run_len = 1
        if ok:
            valid.append(sched)
    return valid


def _fixed_commitment_costs(unit: ThermalUnit, sched: Sequence[int]) -> Tuple[float, float]:
    """计算给定启停轨迹的（空载总费用, 启动总费用）。"""
    no_load = sum(unit.no_load_cost * u for u in sched)
    startups = 0
    prev = unit.u_init
    for u in sched:
        if u == 1 and prev == 0:
            startups += 1
        prev = u
    return no_load, startups * unit.startup_cost


def solve_multi_period_sced(
    units: Sequence[ThermalUnit],
    loads: Sequence[float],
    commitments: Sequence[Sequence[int]],
) -> Optional[Tuple[List[List[float]], float, List[float]]]:
    """
    冻结机组启停状态 u_{g,t} 后求解多时段 SCED（含出力上下限与跨时段爬坡约束 LP）：
      变量：y_{g,t} = P_{g,t} - P_min_g >= 0（仅对在线时段 u_{g,t} = 1 建变量）
      返回：(P[g][t], 能量总成本, 每时段 SCED LMP[t])
    """
    n_units = len(units)
    n_t = len(loads)

    # 快速可行性预筛：每时段装机上下限是否能覆盖负荷
    for t in range(n_t):
        cap_min = sum(units[g].p_min for g in range(n_units) if commitments[g][t] == 1)
        cap_max = sum(units[g].p_max for g in range(n_units) if commitments[g][t] == 1)
        if loads[t] < cap_min - 1e-9 or loads[t] > cap_max + 1e-9:
            return None

    # 为在线 (g, t) 分配连续变量索引
    var_idx: Dict[Tuple[int, int], int] = {}
    c: List[float] = []
    for g in range(n_units):
        for t in range(n_t):
            if commitments[g][t] == 1:
                var_idx[(g, t)] = len(c)
                c.append(units[g].marginal_cost)

    n_vars = len(c)
    a_eq: List[List[float]] = []
    b_eq: List[float] = []
    for t in range(n_t):
        row = [0.0] * n_vars
        p_min_t = 0.0
        for g in range(n_units):
            if commitments[g][t] == 1:
                row[var_idx[(g, t)]] = 1.0
                p_min_t += units[g].p_min
        a_eq.append(row)
        b_eq.append(loads[t] - p_min_t)

    a_ub: List[List[float]] = []
    b_ub: List[float] = []

    # 1) 出力上限：y_{g,t} <= P_max - P_min
    for (g, t), idx in var_idx.items():
        row = [0.0] * n_vars
        row[idx] = 1.0
        a_ub.append(row)
        b_ub.append(units[g].p_max - units[g].p_min)

    # 2) 跨时段爬坡约束：|P_{g,t} - P_{g,t-1}| <= R_g（含 t=0 初始出力与启停滑坡）
    for g, u_obj in enumerate(units):
        for t in range(n_t):
            u_curr = commitments[g][t]
            u_prev = u_obj.u_init if t == 0 else commitments[g][t - 1]
            # 上爬坡：P_curr - P_prev <= R
            if u_curr == 1:
                row_up = [0.0] * n_vars
                row_up[var_idx[(g, t)]] = 1.0
                rhs_up = u_obj.ramp_limit - u_obj.p_min
                if t == 0:
                    rhs_up += u_obj.p_init if u_prev == 1 else 0.0
                elif u_prev == 1:
                    row_up[var_idx[(g, t - 1)]] = -1.0
                    rhs_up += u_obj.p_min
                a_ub.append(row_up)
                b_ub.append(rhs_up)
            # 下爬坡：P_prev - P_curr <= R
            if u_prev == 1:
                row_dn = [0.0] * n_vars
                rhs_dn = u_obj.ramp_limit
                if t == 0:
                    rhs_dn -= u_obj.p_init
                else:
                    row_dn[var_idx[(g, t - 1)]] = 1.0
                    rhs_dn -= u_obj.p_min
                if u_curr == 1:
                    row_dn[var_idx[(g, t)]] = -1.0
                    rhs_dn += u_obj.p_min
                a_ub.append(row_dn)
                b_ub.append(rhs_dn)

    sol = solve_lp(c=c, a_ub=a_ub, b_ub=b_ub, a_eq=a_eq, b_eq=b_eq)
    if sol is None:
        return None

    dispatch = [[0.0] * n_t for _ in range(n_units)]
    energy_cost = 0.0
    for (g, t), idx in var_idx.items():
        p_val = units[g].p_min + sol.x[idx]
        dispatch[g][t] = p_val
        energy_cost += units[g].marginal_cost * p_val

    lmps = [_clean_zero(v) for v in sol.eqlin_marginals]
    return dispatch, energy_cost, lmps


def run_part2_scuc_sced_uplift_lab() -> None:
    print("=" * 88)
    print("PART 2 | 6 时段 Mini SCUC (MILP) vs SCED (LP)、Make-Whole Uplift 与煤电负报价")
    print("=" * 88)

    loads = [90.0, 80.0, 120.0, 180.0, 235.0, 290.0]
    time_labels = ["T1(12:00)", "T2(13:00)", "T3(14:00)", "T4(15:00)", "T5(16:00)", "T6(17:00)"]
    units = [
        ThermalUnit("G1(基荷煤电)", 60.0, 150.0, 260.0, 4000.0, 30000.0, 60.0, 3, 3, 1, 90.0),
        ThermalUnit("G2(腰荷煤电)", 40.0, 100.0, 350.0, 3000.0, 18000.0, 50.0, 2, 2, 0, 0.0),
        ThermalUnit("G3(调峰气电)", 20.0,  80.0, 620.0, 2000.0,  6000.0, 80.0, 1, 1, 0, 0.0),
    ]

    # Step 1: 精确全局求解 MILP (SCUC)
    valid_per_unit = [_generate_valid_schedules(u, len(loads)) for u in units]
    best_total_cost = float("inf")
    best_commit: Optional[Tuple[Tuple[int, ...], ...]] = None
    best_sced: Optional[Tuple[List[List[float]], float, List[float]]] = None
    best_fixed: Optional[Tuple[List[float], List[float]]] = None
    evaluated_lps = 0

    for combo in itertools.product(*valid_per_unit):
        # 粗筛：固定成本已超当前最优则直接剪枝
        nl_list: List[float] = []
        su_list: List[float] = []
        for g, sched in enumerate(combo):
            nl, su = _fixed_commitment_costs(units[g], sched)
            nl_list.append(nl)
            su_list.append(su)
        fixed_sum = sum(nl_list) + sum(su_list)
        if fixed_sum >= best_total_cost:
            continue

        sced_res = solve_multi_period_sced(units, loads, combo)
        if sced_res is None:
            continue
        evaluated_lps += 1
        dispatch, energy_cost, lmps = sced_res
        total_cost = fixed_sum + energy_cost
        if total_cost < best_total_cost - 1e-9:
            best_total_cost = total_cost
            best_commit = combo
            best_sced = sced_res
            best_fixed = (nl_list, su_list)

    assert best_commit is not None and best_sced is not None and best_fixed is not None
    dispatch, energy_cost, lmps = best_sced
    nl_list, su_list = best_fixed

    # Step 2: 冻结最优开机组合 u* 后用双边有限差分验证逐时段 SCED LMP
    eps = 1e-3
    fd_max_err = 0.0
    for t in range(len(loads)):
        lp_plus = list(loads)
        lp_minus = list(loads)
        lp_plus[t] += eps
        lp_minus[t] -= eps
        res_p = solve_multi_period_sced(units, lp_plus, best_commit)
        res_m = solve_multi_period_sced(units, lp_minus, best_commit)
        assert res_p is not None and res_m is not None
        fd_lmp = (res_p[1] - res_m[1]) / (2.0 * eps)
        fd_max_err = max(fd_max_err, abs(fd_lmp - lmps[t]))

    print(f"\n[1) SCUC 全局最优启停与 SCED 逐时段出清 (共评估可行组合 {evaluated_lps} 组)]")
    print(f"  {'时段':<10} {'负荷(MW)':>9} {'G1(MW)':>9} {'G2(MW)':>9} {'G3(MW)':>9} {'SCED LMP':>12}  关键事件")
    print("  " + "-" * 82)
    notes = [
        "G1 边际（午间低负荷）",
        "G1 边际（午间光伏深谷）",
        "G1 边际（开始爬坡）",
        "G2 启动顶在 Pmin=40 MW 亏损运行，G1 仍定价 260!",
        "G1 满发 150 MW，G2 爬坡成为边际机组",
        "G1/G2 满发，G3 顶峰定价 620，固定启停费零覆盖!",
    ]
    for t, label in enumerate(time_labels):
        print(
            f"  {label:<10} {loads[t]:>9.1f} {dispatch[0][t]:>9.1f} {dispatch[1][t]:>9.1f} "
            f"{dispatch[2][t]:>9.1f} {lmps[t]:>12.2f}  {notes[t]}"
        )

    # Step 3: Make-Whole Uplift 精确对账
    print("\n[2) 机组成本回收与 Make-Whole Uplift 补偿对账]")
    print(
        f"  {'机组':<12} {'能量成本':>10} {'空载成本':>9} {'启动成本':>9} "
        f"{'总成本':>10} {'LMP收入':>10} {'净盈亏':>10} {'Uplift补偿':>11}"
    )
    print("  " + "-" * 85)
    uplifts: List[float] = []
    total_lmp_rev = 0.0
    for g, u_obj in enumerate(units):
        e_cost = sum(u_obj.marginal_cost * dispatch[g][t] for t in range(len(loads)))
        tot_c = e_cost + nl_list[g] + su_list[g]
        rev = sum(dispatch[g][t] * lmps[t] for t in range(len(loads)))
        net = rev - tot_c
        uplift = max(0.0, -net)
        uplifts.append(uplift)
        total_lmp_rev += rev
        print(
            f"  {u_obj.name:<12} {e_cost:>10,.0f} {nl_list[g]:>9,.0f} {su_list[g]:>9,.0f} "
            f"{tot_c:>10,.0f} {rev:>10,.0f} {net:>+10,.0f} {uplift:>11,.0f}"
        )

    total_uplift = sum(uplifts)
    print("  " + "-" * 85)
    print(
        f"  {'全系统合计':<12} {energy_cost:>10,.0f} {sum(nl_list):>9,.0f} {sum(su_list):>9,.0f} "
        f"{best_total_cost:>10,.0f} {total_lmp_rev:>10,.0f} {total_lmp_rev - best_total_cost:>+10,.0f} "
        f"{total_uplift:>11,.0f}"
    )
    print(f"  双边有限差分 SCED LMP 最大验证误差 = {fd_max_err:.2e} 元/MWh")

    # Step 4: 300 MW 煤电午间理性负报价盈亏平衡推演
    p_max_coal, p_min_coal = 300.0, 120.0
    c_coal, nl_coal, su_coal = 260.0, 10000.0, 350000.0
    h_valley, p_valley = 2.0, -80.0
    h_peak, p_peak = 4.0, 650.0
    t_off_coal = 6.0

    valley_stay_pnl = h_valley * (p_min_coal * (p_valley - c_coal) - nl_coal)
    peak_pnl = h_peak * (p_max_coal * (p_peak - c_coal) - nl_coal)
    strat_a_stay = valley_stay_pnl + peak_pnl
    strat_b1_no_toff = peak_pnl - su_coal
    strat_b2_with_toff = -su_coal
    # 纯经济盈亏平衡负报价：h_valley * (p_min * (P_be - c) - nl) = -su_coal
    p_breakeven = c_coal + (nl_coal - su_coal / h_valley) / p_min_coal

    print("\n[3) 300 MW 煤电机组午间 2h 负电价 (-80 元/MWh) 理性扛谷决策推演]")
    print(f"  策略 A（报地板价硬扛开机） : 午谷 {valley_stay_pnl:+,.0f} + 晚峰 {peak_pnl:+,.0f} = {strat_a_stay:+,.0f} 元")
    print(f"  策略 B1（停机且忽略最小停机）: 晚峰 {peak_pnl:+,.0f} - 重启 {su_coal:,.0f} = {strat_b1_no_toff:+,.0f} 元 (少赚 {strat_a_stay - strat_b1_no_toff:,.0f} 元)")
    print(f"  策略 B2（停机且受 T_off={t_off_coal:.0f}h 约束）: 错过全部晚峰 + 次日重启 = {strat_b2_with_toff:+,.0f} 元 (差额 {strat_a_stay - strat_b2_with_toff:,.0f} 元)")
    print(f"  纯经济无停机时长约束下的理性负报价临界点 P_breakeven = {p_breakeven:,.2f} 元/MWh")

    # 严格自动化断言
    assert math.isclose(best_total_cost, 352350.0, abs_tol=1e-4)
    assert math.isclose(energy_cost, 293350.0, abs_tol=1e-4)
    assert math.isclose(sum(nl_list), 35000.0, abs_tol=1e-4)
    assert math.isclose(sum(su_list), 24000.0, abs_tol=1e-4)
    assert [round(v, 4) for v in lmps] == [260.0, 260.0, 260.0, 260.0, 350.0, 620.0]
    assert math.isclose(uplifts[0], 0.0, abs_tol=1e-4)
    assert math.isclose(uplifts[1], 3600.0, abs_tol=1e-4)
    assert math.isclose(uplifts[2], 8000.0, abs_tol=1e-4)
    assert math.isclose(total_uplift, 11600.0, abs_tol=1e-4)
    assert fd_max_err < 1e-7
    assert math.isclose(strat_a_stay, 326400.0, abs_tol=1e-4)
    assert math.isclose(p_breakeven, -1115.0, abs_tol=1e-6)
    print("\n>> PART 2 全部断言通过（SCUC=352,350 | Uplift=11,600 | 负报价临界点=-1,115）[PASS]\n")


# =============================================================================
# PART 3: 中长期 CfD + 日前/实时三部制结算四重恒等式与节点基差风险验证
# =============================================================================

@dataclass
class SettlementScenario:
    name: str
    q_c: float
    p_c: float
    q_da: float
    p_da: float
    q_rt: float
    p_rt: float
    expected_rev: float


def compute_quadruple_settlement(
    q_c: float,
    p_c: float,
    q_da: float,
    p_da: float,
    q_rt: float,
    p_rt: float,
    p_ref: Optional[float] = None,
) -> Dict[str, float]:
    """
    同时计算 4 种规则公式表述下的电能量总结算收入：
      1. way2_three_part  : 山西 / 1217 方式二（三部制偏差，含节点基差项）
      2. way1_full_da_cfd : 广东 / 1217 方式一（全日前 + 实时偏差 + 中长期 CfD）
      3. way3_full_rt_cfd : 南方区域第 97 条（全实时 + 日前 CfD + 中长期 CfD）
      4. way4_attribution : 归因视角（物理电量按日前基准 + 偏差量价套利 + 中长期 CfD + 基差）
    """
    ref = p_da if p_ref is None else p_ref
    basis = q_c * (p_da - ref)

    r1 = q_c * (p_c + p_da - ref) + (q_da - q_c) * p_da + (q_rt - q_da) * p_rt
    r2 = q_da * p_da + (q_rt - q_da) * p_rt + q_c * (p_c - ref)
    r3 = q_rt * p_rt + q_da * (p_da - p_rt) + q_c * (p_c - ref)
    r4 = q_rt * p_da + (q_rt - q_da) * (p_rt - p_da) + q_c * (p_c - p_da) + basis

    return {
        "way2_three_part": _clean_zero(r1),
        "way1_full_da_cfd": _clean_zero(r2),
        "way3_full_rt_cfd": _clean_zero(r3),
        "way4_attribution": _clean_zero(r4),
        "cfd_hedge_pnl": _clean_zero(q_c * (p_c - p_da)),
        "da_rt_dev_pnl": _clean_zero((q_rt - q_da) * (p_rt - p_da)),
        "basis_pnl": _clean_zero(basis),
        "avg_price": r1 / q_rt if q_rt > 0 else 0.0,
        "max_formula_diff": max(abs(r1 - r2), abs(r1 - r3), abs(r1 - r4)),
    }


def run_part3_cfd_settlement_lab() -> None:
    print("=" * 88)
    print("PART 3 | 中长期 CfD + 日前/实时三部制结算四重恒等式与节点基差验证")
    print("=" * 88)

    scenarios = [
        SettlementScenario("场景① 80%锁仓遇暴跌", 80.0, 400.0, 90.0, 120.0, 90.0, 100.0, 33200.0),
        SettlementScenario("场景② 20%裸奔遇暴跌", 20.0, 400.0, 90.0, 120.0, 90.0, 100.0, 16400.0),
        SettlementScenario("场景③ 日前高报踩雷",  60.0, 380.0, 80.0, 260.0, 50.0, 900.0,  1000.0),
        SettlementScenario("场景④ 精准价差套利",  60.0, 380.0, 95.0, 480.0, 75.0, 220.0, 35200.0),
    ]

    print(
        f"\n  {'情景':<18} {'三部制(元)':>10} {'全实时+双CfD':>12} {'归因恒等':>10} "
        f"{'度电均价':>10} {'CfD避险':>10} {'偏差套利':>10} {'误差':>9}"
    )
    print("  " + "-" * 96)
    for sc in scenarios:
        out = compute_quadruple_settlement(sc.q_c, sc.p_c, sc.q_da, sc.p_da, sc.q_rt, sc.p_rt)
        print(
            f"  {sc.name:<18} {out['way2_three_part']:>10,.0f} {out['way3_full_rt_cfd']:>12,.0f} "
            f"{out['way4_attribution']:>10,.0f} {out['avg_price']:>10.2f} "
            f"{out['cfd_hedge_pnl']:>+10,.0f} {out['da_rt_dev_pnl']:>+10,.0f} "
            f"{out['max_formula_diff']:>9.1e}"
        )
        assert math.isclose(out["way2_three_part"], sc.expected_rev, abs_tol=1e-6)
        assert out["max_formula_diff"] < 1e-10

    # 演示节点阻塞基差风险：以场景③ 参数为例，若中长期结算参考点为统一结算点 320 元（高于机组节点 260 元）
    basis_demo = compute_quadruple_settlement(60.0, 380.0, 80.0, 260.0, 50.0, 900.0, p_ref=320.0)
    print("\n[节点阻塞基差演示 | 场景③ 中若中长期参考点 P_ref = 320 元/MWh (统一结算点) > 节点 P_DA = 260]")
    print(
        f"  无基差总收入 = 1,000 元 -> 含基差总收入 = {basis_demo['way2_three_part']:+,.0f} 元 "
        f"（节点阻塞基差损益 = Q_C*(P_DA - P_ref) = {basis_demo['basis_pnl']:+,.0f} 元，"
        f"四式最大误差 = {basis_demo['max_formula_diff']:.1e}）"
    )
    assert math.isclose(basis_demo["way2_three_part"], -2600.0, abs_tol=1e-6)
    assert basis_demo["max_formula_diff"] < 1e-10
    print("\n>> PART 3 全部断言通过（4 场景四重恒等式误差 < 1e-10，含基差推广恒等）[PASS]\n")


if __name__ == "__main__":
    print(f"Python {sys.version.split()[0]} ({platform.system()} {platform.machine()})")
    run_part1_dcopf_lab()
    run_part2_scuc_sced_uplift_lab()
    run_part3_cfd_settlement_lab()
    print("=" * 88)
    print("第 02 课全套仿真实验室（DC-OPF/LMP + SCUC/SCED/Uplift + CfD）全部验算通过！[ALL PASS]")
    print("=" * 88)
