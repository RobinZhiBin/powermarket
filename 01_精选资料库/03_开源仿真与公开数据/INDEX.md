# 03_开源仿真与公开数据 — 资料与代码索引

> 本目录面向「电网仿真 + 电力信息化 + AI 算法」背景工程师，提供**国内外电力市场公开数据源导航**、**主流开源电网/优化仿真工具链选型与配置方案**，以及**已在本机运行验算通过的零依赖 3 节点 DC-OPF & LMP 分解 Python 起步脚本**。

---

## 一、目录文件清单

| 文件名（点击打开） | 类型 | 核心内容与用途 | 验证状态 |
| :--- | :---: | :--- | :---: |
| [公开数据源与交易中心披露导航.md](公开数据源与交易中心披露导航.md) | 导航指南 | 整理**国内**（山东/山西/广东电力交易中心、广州/北京交易中心、国家能源局、中电联）与**海外高精度开源数据集**（ENTSO-E、PJM Data Miner 2、ERCOT、CAISO OASIS、Open Power System Data）的官方网址、时间颗粒度（5min/15min/1h）、鉴权方式、Python 拉取库（`entsoe-py`、`gridstatus`）及电价预测/阻塞分析/储能套利三大研发落地指南。 | 全部官方 URL 已核验 |
| [开源仿真工具箱与环境配置.md](开源仿真工具箱与环境配置.md) | 技术选型 | 横向对比 `PyPSA`、`pandapower`、`PuLP`、`Pyomo`、`CVXPY`、`HiGHS`、`PowerSimulations.jl`，明确各工具与 **SCUC (MILP) / SCED (LP) / AC-OPF / LMP 对偶提取 / 随机优化**的精确映射，提供 macOS/Linux 独立 `venv` / `uv` 与 Julia 环境安装命令及各框架提取 LMP 速查表。 | 配置命令与接口已核验 |
| [00_env_check_and_mini_dcopf.py](00_env_check_and_mini_dcopf.py) | **可执行 Python 脚本** | **1）环境自检**：自动扫描 `numpy`/`scipy`/`pandas`/`pypsa`/`pandapower`/`pulp`/`cvxpy`/`highspy` 安装版本；<br>**2）3 节点环网 DC-OPF 与 LMP 分解 Demo**：优先使用 SciPy/HiGHS，无 SciPy 时自动回退至内置纯 Python 两阶段单纯形求解器，零外部依赖即可运行并输出 3 个经典工况（无阻塞 200 元/MWh、Line 1-3 阻塞引发 Bus 3 高价 600 元/MWh、Line 1-2 阻塞引发 Bus 1 结构性负电价 -300 元/MWh），附阻塞盈余恒等式与有限差分扰动双重数学验算。 | **本机实测 PASS**（Exit Code 0，断言与对偶误差 $< 10^{-7}$） |

---

## 二、30 秒快速上手

直接在终端执行起步自检与 DC-OPF 验算脚本（**无需提前安装 `scipy` 或 `pypsa`，开箱即跑**）：

```bash
cd "/Users/robinzhimbp16/文档/SynologyDrive/Google Ai/电力市场与交易/01_精选资料库/03_开源仿真与公开数据"
python3 00_env_check_and_mini_dcopf.py
```

如需构建完整多时段 SCUC / 储能 / 公开数据拉取仿真环境，请按 [开源仿真工具箱与环境配置.md](开源仿真工具箱与环境配置.md) 创建 Python 3.11/3.12 虚拟环境并安装 `pypsa` + `highspy` + `cvxpy` + `gridstatus`。
