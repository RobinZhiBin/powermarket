#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
================================================================================
第 04 课配套工程实验脚本：电力市场技术支持系统与智能交易中台（ETRM + AI）
File: lab_stage4_etrm_pnl.py
================================================================================
零外部第三方依赖（仅使用 Python 3.8+ 标准库 math），单命令即可复现并严格断言校验
第 04 课 research_brief.md 中的全部三组核心实证基准：

  * Part 1 (Dataset #4B): 96 点 TMR 关口计量缺数自动检测与 5 级修复对账引擎
      - 同一 100 MW 风光混合场站，真实日总电量 1,050.000 MWh，真实实时电费 247,231.23 元
      - 注入 F1 (03:30, 1点) / F2 (11:30–13:15, 8点) / F3 (16:00–18:15, 10点) 共 19 点断采
      - 对比 M0 置零 (-45,609.96) / M1 端点线性 (+6,331.48) / M2 表底等值均分 (0.000 MWh 却 +4,167.05 元)
        / M3 山东附件 3 历史占比 (+36.92 元, 降幅 -99.1%) / M4 0.2S 主副表切换 (+0.23 元)

  * Part 2 (Dataset #4A): 运营侧大规模出清 SLA（GB/T 45905）与三省 ETRM 关闸倒排故障模拟器
      - 运营侧 D-1 单轮出清 22.5 / 30.0 min（SCUC MILP 占 46.7%）与 D 日实时滚动 58 / 120 s
      - 山西 (08:30→09:30, 60m) / 广东 (12:00→13:00, 60m) / 山东 (14:30→15:00, 30m 增量预热 22m)
        在正常工况、披露延迟 15m、重算+审批延迟 20m 与山东错误冷跑 45m 下的超时违约诊断

  * Part 3 (Dataset #4C): 24 时段 100 MW 场站 7 项穿透式 PnL 归因精确分解与残差对账引擎
      - 严格校验：三部制偏差账单 == 全实时双 CfD 账单 == 324,877.50 元（电能量）
      - 7 项穿透式归因：248,125.00 + 63,850.00 + 11,350.00 - 1,880.00 + 3,432.50
        + 83,260.00 - 17,900.00 = 390,237.50 元，闭环残差 0.00e+00 元
      - 纯交易能力 Alpha = +76,752.50 元（+73.10 元/MWh）；演示遗漏 ③a 项将导致 +11,350.00 元账单缺口

运行方式：
  python3 lab_stage4_etrm_pnl.py
================================================================================
"""

from __future__ import annotations

import math
from typing import Dict, List, Optional, Tuple


# ==============================================================================
# 公共基础数据（24 时段 100 MW 风光混合场站，与 Dataset #4B / #4C 完全同源）
# ==============================================================================
# 每行格式：(hour, Q_RT, Q_F, Q_DA, Q_C, P_C, P_DA, P_RT)
# 单位：电量 MWh，电价 元/MWh
HOURLY_BENCHMARK_4C: List[Tuple[int, float, float, float, float, float, float, float]] = [
    (0,  30.0, 31.0, 31.0, 22.0, 315.0, 310.0, 305.0),
    (1,  29.0, 28.5, 28.5, 22.0, 315.0, 295.0, 290.0),
    (2,  28.0, 27.0, 27.0, 20.0, 315.0, 280.0, 275.0),
    (3,  27.0, 26.5, 26.5, 20.0, 315.0, 270.0, 265.0),
    (4,  26.0, 27.0, 26.5, 20.0, 315.0, 275.0, 285.0),
    (5,  28.0, 29.0, 28.5, 20.0, 315.0, 300.0, 315.0),
    (6,  34.0, 35.0, 34.0, 22.0, 365.0, 360.0, 375.0),
    (7,  44.0, 46.0, 44.0, 28.0, 380.0, 420.0, 445.0),
    (8,  56.0, 55.0, 56.0, 34.0, 380.0, 410.0, 400.0),
    (9,  68.0, 66.0, 70.0, 42.0, 350.0, 310.0, 280.0),
    (10, 76.0, 73.0, 81.0, 52.0, 290.0, 140.0,  90.0),
    (11, 82.0, 77.0, 86.0, 56.0, 260.0,  20.0, -35.0),
    (12, 84.0, 79.0, 88.0, 58.0, 260.0, -40.0, -70.0),
    (13, 82.0, 77.0, 86.0, 56.0, 260.0, -50.0, -75.0),
    (14, 76.0, 72.0, 80.0, 50.0, 260.0,  10.0, -25.0),
    (15, 64.0, 62.0, 64.0, 40.0, 340.0, 180.0, 160.0),
    (16, 48.0, 51.0, 45.0, 28.0, 420.0, 420.0, 460.0),
    (17, 32.0, 36.0, 29.0, 18.0, 480.0, 680.0, 750.0),
    (18, 22.0, 26.0, 19.0, 12.0, 480.0, 760.0, 820.0),
    (19, 22.0, 25.0, 19.0, 12.0, 480.0, 740.0, 790.0),
    (20, 23.0, 24.5, 22.0, 12.0, 480.0, 650.0, 670.0),
    (21, 23.0, 23.0, 23.5, 12.0, 420.0, 520.0, 510.0),
    (22, 23.0, 22.5, 23.0, 14.0, 365.0, 410.0, 400.0),
    (23, 23.0, 22.0, 22.5, 14.0, 340.0, 340.0, 330.0),
]


def fmt_hhmm(minutes_from_midnight: int) -> str:
    """将距 00:00 的分钟数格式化为 HH:MM。"""
    h = (minutes_from_midnight // 60) % 24
    m = minutes_from_midnight % 60
    return f"{h:02d}:{m:02d}"


def sep_line(title: str) -> None:
    print("\n" + "=" * 92)
    print(f" {title}")
    print("=" * 92)


# ==============================================================================
# PART 1: 96 点 TMR 关口计量缺数自动检测与 5 级修复对账引擎 (Dataset #4B)
# ==============================================================================
def build_tmr_96pt_dataset() -> Tuple[List[float], List[float], List[float], List[float]]:
    """
    由 24 小时逐时曲线按保时总量斜率分解为 96 点（15 分钟）关口电量与实时电价，
    同时构造山东附件 3 历史同期参考曲线与 0.2S 级副表曲线（精度 ±0.05%，远优于 ±0.2% 限值）。
    """
    q_h = [row[1] for row in HOURLY_BENCHMARK_4C]
    p_h = [row[7] for row in HOURLY_BENCHMARK_4C]

    q_true: List[float] = []
    p_rt96: List[float] = []
    w_q = (-0.36, -0.12, 0.12, 0.36)
    w_p = (-0.30, -0.10, 0.10, 0.30)

    for h in range(24):
        slope_q = (q_h[min(23, h + 1)] - q_h[max(0, h - 1)]) / 2.0
        slope_p = (p_h[min(23, h + 1)] - p_h[max(0, h - 1)]) / 2.0
        for wq, wp in zip(w_q, w_p):
            # 关口电能表按 1 kWh (0.001 MWh) 冻结分辨率记录
            q_true.append(round((q_h[h] + slope_q * wq) / 4.0, 3))
            p_rt96.append(p_h[h] + slope_p * wp)

    # 山东附件 3 历史同期典型日参考曲线（96% 日总出力基线叠加平滑云量/风速微幅波动）
    hist_freqs = (0.20, 0.45, 0.80, 1.15, 1.50)
    hist_coeffs = (
        -0.002076, 0.011574,
         0.006289, 0.003935,
         0.001576, 0.006445,
         0.006058, 0.000736,
        -0.000150, -0.000291,
    )
    q_hist_ref: List[float] = []
    for i in range(96):
        factor = 0.96
        for k, w in enumerate(hist_freqs):
            factor += hist_coeffs[2 * k] * math.sin(w * i) + hist_coeffs[2 * k + 1] * math.cos(w * i)
        q_hist_ref.append(q_true[i] * factor)

    # 0.2S 级副表读数（同关口点并行计量，误差幅值 0.05%，满足 DL/T 448 0.2S 级 ±0.2% 精度）
    q_backup: List[float] = [
        round(q_true[i] * (1.0 + 0.0005 * math.cos(0.9 * i)), 3) for i in range(96)
    ]

    return q_true, p_rt96, q_hist_ref, q_backup


def detect_missing_segments(q_raw: List[Optional[float]]) -> List[List[int]]:
    """自动扫描 96 点主表采集序列，识别所有连续缺数（None）分段索引。"""
    segments: List[List[int]] = []
    cur: List[int] = []
    for idx, val in enumerate(q_raw):
        if val is None:
            cur.append(idx)
        else:
            if cur:
                segments.append(cur)
                cur = []
    if cur:
        segments.append(cur)
    return segments


def run_part1_tmr_reconciliation() -> None:
    sep_line("PART 1 (Dataset #4B) — 96 点 TMR 关口计量缺数检测与 5 级修复对账引擎")

    q_true, p_rt96, q_hist_ref, q_backup = build_tmr_96pt_dataset()

    true_energy = sum(q_true)
    true_rev = sum(q * p for q, p in zip(q_true, p_rt96))
    assert abs(true_energy - 1050.000) < 1e-9, f"总电量异常: {true_energy}"
    assert abs(round(true_rev, 2) - 247231.23) < 1e-9, f"真实 96 点电费异常: {true_rev:.2f}"

    # 注入三段典型通信/表计故障：F1(03:30,1点), F2(11:30-13:15,8点), F3(16:00-18:15,10点)
    f1_idx = [14]
    f2_idx = list(range(46, 54))
    f3_idx = list(range(64, 74))
    fault_set = set(f1_idx + f2_idx + f3_idx)

    q_raw: List[Optional[float]] = [None if i in fault_set else q_true[i] for i in range(96)]
    detected = detect_missing_segments(q_raw)
    assert detected == [f1_idx, f2_idx, f3_idx], f"缺数段自动检测失败: {detected}"

    # 模拟关口表累计表底示值（通信恢复后首点累计示值锁定每段缺失区间的真实总电量）
    seg_meter_totals = [sum(q_true[i] for i in seg) for seg in detected]

    print(f"场站基准：100 MW 风光混合场站 | 96 点真实日总电量 = {true_energy:,.3f} MWh | 真实实时电费 = {true_rev:,.2f} 元")
    print("自动检测缺数故障段：")
    fault_names = ("F1 单点丢包", "F2 午间负电价断采", "F3 日落陡降+晚峰飙价断采")
    for name, seg, seg_e in zip(fault_names, detected, seg_meter_totals):
        t_start = fmt_hhmm(seg[0] * 15)
        t_end = fmt_hhmm(seg[-1] * 15)
        print(f"  - {name:<22s} | 时段 {t_start}–{t_end} ({len(seg):>2d} 点) | 累计表底锁定缺口电量 = {seg_e:7.3f} MWh")

    # 5 种处理/修复方法
    repaired: Dict[str, List[float]] = {}

    # M0: 未修复（缺数置零）
    repaired["M0 未修复（缺数置零）"] = [0.0 if v is None else v for v in q_raw]

    # M1: 端点线性插值（不利用累计表底，按 1 kWh=0.001 MWh 精度落地）
    m1 = [0.0 if v is None else v for v in q_raw]
    for seg in detected:
        ql = q_true[seg[0] - 1]
        qr = q_true[seg[-1] + 1]
        k = len(seg)
        for j, idx in enumerate(seg):
            m1[idx] = round(ql + (qr - ql) * (j + 1) / (k + 1), 3)
    repaired["M1 端点线性插值（不守恒表底）"] = m1

    # M2: 表底守恒等值均分
    m2 = [0.0 if v is None else v for v in q_raw]
    for seg, seg_e in zip(detected, seg_meter_totals):
        avg_val = seg_e / len(seg)
        for idx in seg:
            m2[idx] = avg_val
    repaired["M2 表底守恒等值均分"] = m2

    # M3: 山东附件 3 历史同期电量占比拟合（表底守恒）
    m3 = [0.0 if v is None else v for v in q_raw]
    for seg, seg_e in zip(detected, seg_meter_totals):
        ref_sum = sum(q_hist_ref[i] for i in seg)
        for idx in seg:
            m3[idx] = seg_e * (q_hist_ref[idx] / ref_sum)
    repaired["M3 山东附件3历史同期占比拟合"] = m3

    # M4: 主副表自动切换（0.2S 级）
    m4 = [q_backup[i] if v is None else v for i, v in enumerate(q_raw)]
    repaired["M4 主副表自动切换（0.2S级）"] = m4

    # 逐项指标核算与断言校验
    miss_all = f1_idx + f2_idx + f3_idx
    expected_table = {
        "M0 未修复（缺数置零）":         (784.720, -265.280, 13.9621, 15.2812, -1784.16,  11295.60, -55121.40, -45609.96),
        "M1 端点线性插值（不守恒表底）": (1054.930,   4.930,  0.6721,  0.7566,     0.00,    270.02,   6061.46,   6331.48),
        "M2 表底守恒等值均分":           (1050.000,   0.000,  1.2516,  1.8934,     0.00,      4.93,   4162.12,   4167.05),
        "M3 山东附件3历史同期占比拟合":  (1050.000,   0.000,  0.0493,  0.0732,     0.00,      9.68,     27.24,     36.92),
        "M4 主副表自动切换（0.2S级）":   (1049.989,  -0.011,  0.0046,  0.0055,     0.80,      0.70,     -1.27,      0.23),
    }

    print("\n{:<28s} | {:>9s} | {:>8s} | {:>7s} | {:>7s} | {:>9s} | {:>9s} | {:>10s} | {:>10s}".format(
        "修复策略", "总电量MWh", "电量误ΔE", "MAE", "RMSE", "F1电费误", "F2电费误", "F3电费误", "总电费误差(元)"
    ))
    print("-" * 120)

    rev_errors: Dict[str, float] = {}
    for label, q_est in repaired.items():
        tot_e = sum(q_est)
        de = tot_e - true_energy
        errs = [q_est[i] - q_true[i] for i in miss_all]
        mae = sum(abs(e) for e in errs) / len(errs)
        rmse = math.sqrt(sum(e * e for e in errs) / len(errs))
        f1_err = sum((q_est[i] - q_true[i]) * p_rt96[i] for i in f1_idx)
        f2_err = sum((q_est[i] - q_true[i]) * p_rt96[i] for i in f2_idx)
        f3_err = sum((q_est[i] - q_true[i]) * p_rt96[i] for i in f3_idx)
        tot_rev_err = sum(q * p for q, p in zip(q_est, p_rt96)) - true_rev
        rev_errors[label] = tot_rev_err

        print("{:<28s} | {:9.3f} | {:+8.3f} | {:7.4f} | {:7.4f} | {:+9.2f} | {:+9.2f} | {:+10.2f} | {:+10.2f}".format(
            label, tot_e, de, mae, rmse, f1_err, f2_err, f3_err, tot_rev_err
        ))

        exp = expected_table[label]
        assert abs(round(tot_e, 3) - exp[0]) < 1e-9, f"{label} tot_e mismatch: {tot_e:.3f} vs {exp[0]}"
        assert abs(round(de, 3) - exp[1]) < 1e-9, f"{label} dE mismatch: {de:.3f} vs {exp[1]}"
        assert abs(round(mae, 4) - exp[2]) < 1e-9, f"{label} MAE mismatch: {mae:.4f} vs {exp[2]}"
        assert abs(round(rmse, 4) - exp[3]) < 1e-9, f"{label} RMSE mismatch: {rmse:.4f} vs {exp[3]}"
        assert abs(round(f1_err, 2) - exp[4]) < 1e-9, f"{label} F1 mismatch: {f1_err:.2f} vs {exp[4]}"
        assert abs(round(f2_err, 2) - exp[5]) < 1e-9, f"{label} F2 mismatch: {f2_err:.2f} vs {exp[5]}"
        assert abs(round(f3_err, 2) - exp[6]) < 1e-9, f"{label} F3 mismatch: {f3_err:.2f} vs {exp[6]}"
        assert abs(round(tot_rev_err, 2) - exp[7]) < 1e-9, f"{label} tot_rev_err mismatch: {tot_rev_err:.2f} vs {exp[7]}"

    m2_err = rev_errors["M2 表底守恒等值均分"]
    m3_err = rev_errors["M3 山东附件3历史同期占比拟合"]
    reduction_pct = (1.0 - abs(m3_err) / abs(m2_err)) * 100.0
    assert abs(round(reduction_pct, 1) - 99.1) < 1e-9, f"M3 降幅异常: {reduction_pct:.2f}%"

    print("-" * 120)
    print(f"[PASS] Part 1 核心实证断言全部通过：M2 总电量零误差却因日落飙价虚增 +{m2_err:,.2f} 元；"
          f"M3 山东附件 3 占比拟合将电费误差压降至 +{m3_err:.2f} 元（降幅 -{reduction_pct:.1f}%）；"
          f"M4 0.2S 主副表切换收敛至 +{rev_errors['M4 主副表自动切换（0.2S级）']:.2f} 元！")


# ==============================================================================
# PART 2: 运营侧出清 SLA（GB/T 45905）与三省 ETRM 关闸倒排故障模拟器 (Dataset #4A)
# ==============================================================================
def run_part2_sla_scheduler() -> None:
    sep_line("PART 2 (Dataset #4A) — 运营侧求解 SLA 与三省 ETRM D-1 关闸倒排故障模拟器")

    # 2.1 运营侧 D-1 单轮完整出清（红线 30.0 min）与 D 日实时滚动出清（红线 120 s）
    d1_ops_stages = [
        ("1. 反向隔离导入与三区申报包验签校验",       "III区→II区",    2.0),
        ("2. CIM/E 全网模型拼接 + 状态估计 SE 组装",   "II区(D5000)",   3.0),
        ("3. SCUC MILP 求解 (MIP Gap ≤ 0.1%, 96时段)", "II区(求解器)", 10.5),
        ("4. RUC 可靠性校正 + SCED LP + Pricing Run",  "II区(求解器)",  2.5),
        ("5. 基态 AC 潮流 + N-1 割平面迭代 (2轮)",     "II区(安校)",    3.5),
        ("6. 正向隔离回传 III 区发布 + 下达次日计划",  "II区→III/I区",  1.0),
    ]
    d1_budget = 30.0
    d1_total = sum(s[2] for s in d1_ops_stages)
    d1_margin = d1_budget - d1_total
    scuc_share = (d1_ops_stages[2][2] / d1_total) * 100.0
    assert abs(d1_total - 22.5) < 1e-9 and abs(d1_margin - 7.5) < 1e-9
    assert abs(round(scuc_share, 1) - 46.7) < 1e-9

    print("【2.1 运营侧 D-1 日前单轮出清 SLA（对标 GB/T 45905.2-2025，红线 ≤ 30.0 min）】")
    for name, zone, dur in d1_ops_stages:
        pct = dur / d1_total * 100.0
        tag = "  <-- 核心瓶颈" if dur == 10.5 else ""
        print(f"  {name:<42s} | {zone:<12s} | {dur:4.1f} min ({pct:4.1f}%){tag}")
    print(f"  => 合计耗时 = {d1_total:.1f} min / {d1_budget:.1f} min 红线 | 安全余量 = +{d1_margin:.1f} min"
          " | 跨省标杆：南网天权 (>7,000节点, 120–450万变量, <30 min)")

    rt_ops_stages = [
        ("1. SCADA/PMU 采集 + SE 状态估计实时快照", "I区→II区",    12),
        ("2. 超短期负荷/风光预测与联络线边界刷新",  "II区",         8),
        ("3. 实时 RT SCED (LP) + Pricing Run / LPC","II区(求解器)", 18),
        ("4. 实时基态 AC + 关键断面 N-1 快速校正",  "II区(安校)",   14),
        ("5. 下发 I 区 AGC 基准点 + 正向推送 III 区","II区→I/III区", 6),
    ]
    rt_budget = 120
    rt_total = sum(s[2] for s in rt_ops_stages)
    rt_margin = rt_budget - rt_total
    rt_sced_share = (rt_ops_stages[2][2] / rt_total) * 100.0
    assert rt_total == 58 and rt_margin == 62
    assert abs(round(rt_sced_share, 1) - 31.0) < 1e-9

    print("\n【2.2 运营侧 D 日实时滚动出清 SLA（5/15 min 滚动，红线 ≤ 120 s）】")
    for name, zone, dur in rt_ops_stages:
        pct = dur / rt_total * 100.0
        print(f"  {name:<42s} | {zone:<12s} | {dur:4d} s   ({pct:4.1f}%)")
    print(f"  => 合计耗时 = {rt_total} s / {rt_budget} s 红线 | 安全余量 = +{rt_margin} s")

    # 2.3 三省市场主体侧 ETRM D-1 关闸冲刺倒排与延迟故障注入
    std_tasks = [
        ("边界抓数解析", 5),
        ("概率预测刷新", 10),
        ("策略优化求解", 10),
        ("风控人工审批", 12),
        ("UKey签名上传", 8),
    ]  # 合计 45 min
    warm_tasks = [
        ("差分增量抓数", 3),
        ("增量预测修正", 5),
        ("报价走廊微调", 5),
        ("快速双人复核", 6),
        ("UKey签名上传", 3),
    ]  # 合计 22 min
    assert sum(t[1] for t in std_tasks) == 45
    assert sum(t[1] for t in warm_tasks) == 22

    provinces = [
        {
            "name": "山西 (V15.0)",
            "open_min": 8 * 60 + 30,   # 08:30
            "close_min": 9 * 60 + 30,  # 09:30
            "mode": "标准全量冲刺 (45m)",
            "tasks": std_tasks,
            "exp_margins": (15, 0, -5),
        },
        {
            "name": "广东 (2022/2025)",
            "open_min": 12 * 60 + 0,   # 12:00
            "close_min": 13 * 60 + 0,  # 13:00
            "mode": "标准全量冲刺 (45m)",
            "tasks": std_tasks,
            "exp_margins": (15, 0, -5),
        },
        {
            "name": "山东 (2026修订)",
            "open_min": 14 * 60 + 30,  # 14:30
            "close_min": 15 * 60 + 0,  # 15:00
            "mode": "预热增量冲刺 (22m)",
            "tasks": warm_tasks,
            "exp_margins": (8, -7, -12),
        },
    ]

    fault_scenarios = [
        ("正常工况",           0,  0),
        ("故障① 披露延迟 15m", 15,  0),
        ("故障② 重算审批迟20m", 0, 20),
    ]

    print("\n【2.3 市场主体侧 ETRM 三省 D-1 关闸冲刺倒排与故障注入诊断】")
    print("{:<16s} | {:^13s} | {:^6s} | {:<18s} | {:>10s} | {:>12s} | {:>13s}".format(
        "对标省份", "冲刺窗口", "可用窗", "ETRM 作业模式", "正常余量", "披露迟15m", "审批/重算迟20m"
    ))
    print("-" * 106)

    for prov in provinces:
        window = prov["close_min"] - prov["open_min"]
        base_dur = sum(t[1] for t in prov["tasks"])
        margins = []
        for _, d_disc, d_int in fault_scenarios:
            margin = window - (base_dur + d_disc + d_int)
            margins.append(margin)
        assert tuple(margins) == prov["exp_margins"], f"{prov['name']} 余量不匹配: {margins} vs {prov['exp_margins']}"

        def status_tag(m: int) -> str:
            if m > 0:
                return f"+{m}m 安全"
            if m == 0:
                return "0m 贴线!"
            return f"{m}m 违约!"

        print("{:<16s} | {:5s}→{:5s} | {:3d} m  | {:<18s} | {:>10s} | {:>12s} | {:>13s}".format(
            prov["name"],
            fmt_hhmm(prov["open_min"]),
            fmt_hhmm(prov["close_min"]),
            window,
            prov["mode"],
            status_tag(margins[0]),
            status_tag(margins[1]),
            status_tag(margins[2]),
        ))

    # 额外反面校验：山东 30 min 窗口若错误采用 45 min 冷启动标准流 → 直接违约 -15 min
    sd_cold_margin = 30 - 45
    assert sd_cold_margin == -15
    print("-" * 106)
    print(f"  * 山东倒排关键路径（预热增量正常工况）：")
    cursor = 14 * 60 + 30
    for step_name, step_dur in warm_tasks:
        print(f"      {fmt_hhmm(cursor)} → {fmt_hhmm(cursor + step_dur)} ({step_dur:2d} min) : {step_name}")
        cursor += step_dur
    print(f"      交卷时间 {fmt_hhmm(cursor)}（早于 15:00 关闸 +8 min）；若误用 45 min 冷跑将直接超时 {sd_cold_margin} min 触发缺省地板价！")
    print("[PASS] Part 2 运营侧与三省 ETRM 关闸 SLA 倒排与违约诊断断言全部通过！")


# ==============================================================================
# PART 3: 24 时段 100 MW 场站 7 项穿透式 PnL 归因与残差对账引擎 (Dataset #4C)
# ==============================================================================
def run_part3_pnl_attribution() -> None:
    sep_line("PART 3 (Dataset #4C) — 100 MW 风光站 7 项穿透式 PnL 归因与 0.00 元残差对账")

    # 136 号文机制参数与辅助服务/考核参数（严格对齐 research_brief.md Track 4）
    mech_ratio = 0.50
    p_mech = 394.90         # 元/MWh（锚定山东燃煤基准价）
    anc_rate = 14.00        # 元/MWh 辅助服务分摊
    penalty_fixed = 3200.0  # 元/日 功率预测与偏差考核

    sum_q_rt = sum(r[1] for r in HOURLY_BENCHMARK_4C)
    sum_q_f  = sum(r[2] for r in HOURLY_BENCHMARK_4C)
    sum_q_da = sum(r[3] for r in HOURLY_BENCHMARK_4C)
    sum_q_c  = sum(r[4] for r in HOURLY_BENCHMARK_4C)

    assert abs(sum_q_rt - 1050.0) < 1e-9
    assert abs(sum_q_f  - 1041.0) < 1e-9
    assert abs(sum_q_da - 1060.0) < 1e-9
    assert abs(sum_q_c  -  684.0) < 1e-9

    # 官方账单方式二（三部制） vs 官方账单方式一（全实时双 CfD）
    bill_energy_three_part = 0.0
    bill_energy_dual_cfd = 0.0

    # 穿透式归因 5 项电能量正交分解
    comp_1_phys_rt = 0.0       # ① ∑ Q_RT · P_RT
    comp_2_cfd = 0.0           # ② ∑ Q_C · (P_C - P_DA)
    comp_3a_da_base = 0.0      # ③a ∑ Q_RT · (P_DA - P_RT)
    comp_3b_fcst_err = 0.0     # ③b ∑ (Q_F - Q_RT) · (P_DA - P_RT)
    comp_3c_strat_alpha = 0.0  # ③c ∑ (Q_DA - Q_F) · (P_DA - P_RT)

    midday_rt_loss = 0.0
    midday_cfd_shield = 0.0

    for hour, q_rt, q_f, q_da, q_c, p_c, p_da, p_rt in HOURLY_BENCHMARK_4C:
        e_three = q_c * p_c + (q_da - q_c) * p_da + (q_rt - q_da) * p_rt
        e_dual  = q_rt * p_rt + q_da * (p_da - p_rt) + q_c * (p_c - p_da)
        assert abs(e_three - e_dual) < 1e-10

        bill_energy_three_part += e_three
        bill_energy_dual_cfd += e_dual

        c1  = q_rt * p_rt
        c2  = q_c * (p_c - p_da)
        c3a = q_rt * (p_da - p_rt)
        c3b = (q_f - q_rt) * (p_da - p_rt)
        c3c = (q_da - q_f) * (p_da - p_rt)
        assert abs((c1 + c2 + c3a + c3b + c3c) - e_three) < 1e-10

        comp_1_phys_rt += c1
        comp_2_cfd += c2
        comp_3a_da_base += c3a
        comp_3b_fcst_err += c3b
        comp_3c_strat_alpha += c3c

        if 11 <= hour <= 14:
            midday_rt_loss += c1
            midday_cfd_shield += c2

    # 政策机制与辅助/考核项
    q_mech = sum_q_rt * mech_ratio  # 525.00 MWh
    p_mkt_avg = comp_1_phys_rt / sum_q_rt  # 248125 / 1050 = 236.3095238... 元/MWh
    comp_4a_mech = q_mech * (p_mech - p_mkt_avg)  # 精确 +83,260.00 元
    comp_4b_aux_pen = -(anc_rate * sum_q_rt + penalty_fixed)  # -17,900.00 元

    pnl_components = [
        ("① 物理电量实时现货基准",     "∑ Q_RT · P_RT",                  comp_1_phys_rt,      248125.00),
        ("② 中长期锁仓 CfD 损益",      "∑ Q_C · (P_C − P_DA)",           comp_2_cfd,           63850.00),
        ("③a 日前全量参与基线价差",    "∑ Q_RT · (P_DA − P_RT)",         comp_3a_da_base,      11350.00),
        ("③b 功率预测误差损益",        "∑ (Q_F − Q_RT)(P_DA − P_RT)",    comp_3b_fcst_err,     -1880.00),
        ("③c 主动报价偏置套利 Alpha",  "∑ (Q_DA − Q_F)(P_DA − P_RT)",    comp_3c_strat_alpha,   3432.50),
        ("④a 136号文机制差价净额",     "Q_mech · (P_mech − P̄_mkt)",      comp_4a_mech,         83260.00),
        ("④b 辅助服务分摊与考核支出",  "−(C_anc + C_pen)",               comp_4b_aux_pen,     -17900.00),
    ]

    pnl_total = sum(item[2] for item in pnl_components)
    bill_total = bill_energy_three_part + comp_4a_mech + comp_4b_aux_pen
    residual = abs(pnl_total - bill_total)

    pure_trading_alpha = comp_2_cfd + comp_3a_da_base + comp_3b_fcst_err + comp_3c_strat_alpha
    uplift_vs_rt = bill_total - comp_1_phys_rt
    wrong_formula_sum = comp_1_phys_rt + comp_2_cfd + comp_3b_fcst_err + comp_3c_strat_alpha + comp_4a_mech + comp_4b_aux_pen
    wrong_formula_gap = bill_total - wrong_formula_sum

    print(f"总量核对：Q_RT = {sum_q_rt:,.1f} MWh | Q_F = {sum_q_f:,.1f} MWh | Q_DA = {sum_q_da:,.1f} MWh | "
          f"Q_C = {sum_q_c:,.1f} MWh (锁仓率 {sum_q_c / sum_q_rt * 100:.2f}%)")
    print(f"电能量账单双口径校验：三部制 = {bill_energy_three_part:,.2f} 元 | 全实时双 CfD = {bill_energy_dual_cfd:,.2f} 元 "
          f"| 差值 = {abs(bill_energy_three_part - bill_energy_dual_cfd):.2e} 元")
    print("\n{:<26s} | {:<28s} | {:>13s} | {:>11s} | {:>8s}".format(
        "归因组件", "数学表达式", "金额贡献(元)", "度电(元/MWh)", "占实收比"
    ))
    print("-" * 98)

    for name, expr, val, exp_val in pnl_components:
        assert abs(val - exp_val) < 1e-8, f"{name} mismatch: {val} vs {exp_val}"
        print("{:<26s} | {:<28s} | {:+13,.2f} | {:+11.2f} | {:7.2f}%".format(
            name, expr, val, val / sum_q_rt, val / bill_total * 100.0
        ))

    print("-" * 98)
    print("{:<26s} | {:<28s} | {:13,.2f} | {:11.2f} | {:7.2f}%".format(
        "归因 7 项精确加总", "①+②+③a+③b+③c+④a+④b", pnl_total, pnl_total / sum_q_rt, 100.0
    ))
    print("{:<26s} | {:<28s} | {:13,.2f} | {:11.2f} | {:7.2f}%".format(
        "官方三部制/双CfD账单实收", "R_energy + R_mech − C_aux", bill_total, bill_total / sum_q_rt, 100.0
    ))
    print("-" * 98)

    # 严格数学断言
    assert abs(bill_energy_three_part - 324877.50) < 1e-9
    assert abs(bill_total - 390237.50) < 1e-9
    assert residual < 1e-9, f"PnL 归因残差非零: {residual}"
    assert abs(pure_trading_alpha - 76752.50) < 1e-9
    assert abs(uplift_vs_rt - 142112.50) < 1e-9
    assert abs(midday_rt_loss - (-16800.00)) < 1e-9
    assert abs(midday_cfd_shield - 60700.00) < 1e-9
    assert abs(wrong_formula_gap - 11350.00) < 1e-9

    print(f"闭环对账残差            : {residual:.2e} 元（分厘零误差！）")
    print(f"纯交易能力 Alpha (②+③) : +{pure_trading_alpha:,.2f} 元（+{pure_trading_alpha / sum_q_rt:.2f} 元/MWh，100% 归企业独享）")
    print(f"相对无策略实时裸奔增收  : +{uplift_vs_rt:,.2f} 元（其中午间 11–14h 负电价直亏 {midday_rt_loss:,.2f} 元，CfD 护盘 +{midday_cfd_shield:,.2f} 元）")
    print(f"反面架构避坑验证        : 若遗漏 ③a 项，归因总额仅为 {wrong_formula_sum:,.2f} 元，与官方账单产生 +{wrong_formula_gap:,.2f} 元对账缺口！")
    print("[PASS] Part 3 7 项穿透式 PnL 归因恒等式与财务级 0.00 元残差闭环断言全部通过！")


def main() -> None:
    print("============================================================================================")
    print(" 第 04 课配套工程实验：电力市场技术支持系统边界与智能交易中台（ETRM + AI）全链路验算")
    print("============================================================================================")
    run_part1_tmr_reconciliation()
    run_part2_sla_scheduler()
    run_part3_pnl_attribution()
    print("\n" + "=" * 92)
    print(" [ALL PASS] 第 04 课三大工程模块（TMR 96点对账 / 三省 SLA 倒排 / 7项 PnL 0.00 元闭环）全部通过！")
    print("=" * 92)


if __name__ == "__main__":
    main()
