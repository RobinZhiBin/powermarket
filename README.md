# 电力现货市场与交易｜PMS·LAB V3.1.0 个人研学系统与实战知识库

> 面向 **电力/能源信息化 + 电网仿真 + AI 能力建设** 背景的五阶段全线研学与专题研究工作区：由浅入深贯通新能源高渗透时代（2025–2026 最新改革）中国电力现货市场的底层物理机理、出清数学（SCUC / SCED / LMP）、136 号文与多元主体盈利闭环、技术支持系统边界与智能交易中台（ETRM + AI）架构、AI + 仿真赋能实战与“十五五”前瞻，并配套跨阶段《中国电力市场推行痛点、工程本质与深层瓶颈深度研究报告》。
>
> **GitHub 仓库**：[https://github.com/RobinZhiBin/powermarket](https://github.com/RobinZhiBin/powermarket)

---

## 首选启动方式：统一账号登录 PMS·LAB V3.1.0 研学工作台

本工作区内置 **100% 离线、零外部 CDN 依赖** 的统一研学平台 **PMS·LAB V3.1.0**——**5/5 门分章聚焦互动课全线贯通** · **1 篇 7 章深度研究专题报告（一级模块 `#reports`）** · **36 张 2× Retina 高清图谱（含全屏缩放灯箱）** · **60 词条离线专业术语百科与悬停浮窗** · **5 份零外部依赖 Python 真求解器/回测脚本** · **25 份一手官方政策与国际文献（16 份原版 PDF 共 2,033 页）** · **114 项 5 阶段聚焦进度清单**，支持 `⌘K` 全局检索与三类工程角色视角切换。

### 登录方式与视角切换

- **统一账号登录**：登录页采用极简统一入口（不再区分角色、无访客直进），鉴权通过后按需加载离线数据目录；进入工作台后可在**右上角**随时自由切换 **电网仿真工程师 / 电力信息化架构师 / AI 交易算法工程师** 专业视角（视角偏好与 114 项学习进度保存在本地浏览器）。
- **本地离线模式（双击直开 / 静态预览）**：
  - **方式 A（双击直开）**：直接用浏览器打开根目录 [index.html](./index.html)（兼容 `file://` 协议，零后端依赖）。
  - **方式 B（本地 HTTP 预览）**：运行一键脚本 [start_portal.sh](./start_portal.sh)：
    ```bash
    ./start_portal.sh              # 自动分配空闲端口并在浏览器打开工作台
    ./start_portal.sh --rebuild    # 增补新课程/新资料后重建离线索引并启动
    ./start_portal.sh --no-open    # 仅启动本地服务，不自动弹浏览器
    ```
  - 本地离线 `file://`（或无鉴权后端的静态 HTTP）默认演示账号：`powermarket` / 密码：`PMS@2026`。
- **线上 HTTPS 服务端模式（ECS `:9321`）**：由服务器私有 `deploy/.env`（不入库）配置统一账号与 PBKDF2-HMAC-SHA256 密码哈希，经 [deploy/auth_server.py](./deploy/auth_server.py) 服务端校验并签发 `HttpOnly; Secure; SameSite=Lax` 会话 Cookie，未认证状态下所有受保护课程、研报、资料与 `catalog.js` 均返回 `401`。

---

## 快速导航

| 模块 | 入口文件 | 核心用途 |
| :--- | :--- | :--- |
| **PMS·LAB V3.1.0 研学工作台** | [index.html](./index.html) · [start_portal.sh](./start_portal.sh) | **首选入口**：统一账号登录页与 8 视图工作台（全景看板 / 深度研究报告 / 36 图概念图谱中心 / 5 阶段 114 项清单 / 5 门互动课堂 / 政策与 PDF 预览 / 国际文献矩阵 / 5 脚本仿真实验台） |
| **ECS HTTPS 部署与鉴权栈** | [docker-compose.yml](./deploy/docker-compose.yml) · [nginx-https.conf](./deploy/nginx-https.conf) · [auth_server.py](./deploy/auth_server.py) · [.env.example](./deploy/.env.example) | **生产部署入口**：Nginx `:9321` HTTPS 网关 + `auth_request` 全量鉴权 + 纯 Python 3.12 零依赖认证后端 + Let's Encrypt IP 证书自动同步 |
| **深度研究报告（专题 · 已上线）** | [出版级交互版 report.html](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/report.html) · [全文 Markdown](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/report.md) · [事实真源 C1–C13](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/notes/04_verified_fact_sheet.md) | **《中国电力市场推行痛点、工程本质与深层瓶颈深度研究报告》**：7 章 · 4 组 2× 研究图表 · 155 条一手引用 · 13 项 SSOT 事实裁定 + 4 份分赛道调研底稿（内嵌 60 词条浮窗与全屏灯箱） |
| **全局架构图与 60 词条术语库** | [总体框架图](./portal/diagrams/01_power_market_panorama_framework.png) · [IT/OT 系统架构图](./portal/diagrams/02_market_it_ot_system_architecture.png) · [术语库 glossary.js](./portal/data/glossary.js) | 2 组全局 `1920×1200` 高清架构图 + 60 词条 6 分类（272 别名、纯 Unicode 数学排版）全站离线悬停/点选知识浮窗与百科抽屉 |
| **系统化学习总图** | [00_学习计划与清单.md](./00_学习计划与清单.md) | 5 阶段 8 周进阶路线图、3 大能力迁移锚点、114 项可勾选清单、实战验收标准与学习日志 |
| **第 01 课（Stage 1 · 已上线）** | [互动网页](./02_课程学习/第01课_电力现货市场底层逻辑与全景图/index.html) · [精读讲义](./02_课程学习/第01课_电力现货市场底层逻辑与全景图/lesson01_notes.md) · [研究依据](./02_课程学习/第01课_电力现货市场底层逻辑与全景图/research_brief.md) | **底层逻辑与全景图**：默认分章聚焦模式 + 6 组 2× 图表 + 鸭子曲线与负电价推演器、浙江 2025.07 真实账单与 136 号文算账器、三流架构与随堂自测 |
| **第 02 课（Stage 2 · 已上线）** | [互动网页](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/index.html) · [精读讲义](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/lesson02_notes.md) · [仿真脚本](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/lab_scuc_sced_lmp.py) · [研究依据](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/research_brief.md) | **核心机理与出清数学**：6 组 2× 图表 + 纯 JS/Python 真求解器（3 节点 DC-OPF 与结构性负电价、6 时段 SCUC/SCED 与 Uplift 必开补偿、煤电负报价保本点、CfD 四重等价瀑布沙盘） |
| **第 03 课（Stage 3 · 已上线）** | [互动网页](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/index.html) · [精读讲义](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/lesson03_notes.md) · [仿真脚本](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/lab_stage3_market_players.py) · [研究依据](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/research_brief.md) | **新能源全面入市与多元主体商业逻辑**：6 组 2× 图表 + 4 大交互沙盘（光伏捕获率吞噬与 136 号文 S1–S5 估值、售电批零倒挂压力测试、100 MW 储能 LCOS/RTE/三层收益栈、411 号文 AGC Kp 与 VPP 基线反作弊审计） |
| **第 04 课（Stage 4 · 已上线）** | [互动网页](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/index.html) · [精读讲义](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/lesson04_notes.md) · [仿真脚本](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/lab_stage4_etrm_pnl.py) · [研究依据](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/research_brief.md) | **技术支持系统与智能交易中台（ETRM + AI）架构**：6 组 2× 图表 + 27 号令安全分区巡检器 + 3 省 D-1 关闸 SLA 瓶颈仿真、96 点 TMR 缺数对账实验室、100 MW 场站 7 项穿透式 PnL 归因瀑布 |
| **第 05 课（Stage 5 · 已上线）** | [互动网页](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/index.html) · [精读讲义](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/lesson05_notes.md) · [仿真脚本](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/lab_stage5_ai_trading_backtest.py) · [研究依据](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/research_brief.md) | **AI + 仿真赋能交易实战及“十五五”趋势**：6 组 2× 图表 + 100 MW 风电报童最优分位数 P25、30 天竞价空间 S 曲线混合电价预测、100 MW/200 MWh 储能 7 天 4 策略 MPC/Stochastic LP+CVaR 回测与 4 重安全护栏巡检 |
| **精选资料库总览** | [01_精选资料库/README.md](./01_精选资料库/README.md) | **已核验入库 25 份精选资料**（16 份官方 PDF 共 2,033 页 / 40.45 MB + 8 份 MD + 1 份实测 `.py`）总表与分阶段阅读顺序 |
| ├─ 核心政策与规则库 | [01_精选资料库/01_核心政策与规则/INDEX.md](./01_精选资料库/01_核心政策与规则/INDEX.md) | **14 份一手 `.gov.cn` 官方文件**（9 份 PDF 共 1,181 页 + 5 份原文逐字 MD）：7 项国家顶层规则齐全 + 山东/山西/广东/南方区域细则 |
| ├─ 经典教材与公开讲义 | [01_精选资料库/02_经典教材与公开讲义/INDEX.md](./01_精选资料库/02_经典教材与公开讲义/INDEX.md) | **7 份国际官方 PDF（852 页 / 30.57 MB）+ 1 份正版教材导读**：PJM Manual 11 & LMP/Uplift 讲义 + IEA 中国市场/风光/储能报告 |
| └─ 开源仿真与公开数据 | [01_精选资料库/03_开源仿真与公开数据/INDEX.md](./01_精选资料库/03_开源仿真与公开数据/INDEX.md) | **2 份数据/仿真工具指南 + 1 份实测 PASS 起步脚本**：国内外高频公开数据集、PyPSA/HiGHS 配置与零依赖 [3 节点 DC-OPF 脚本](./01_精选资料库/03_开源仿真与公开数据/00_env_check_and_mini_dcopf.py) |

---

## ECS HTTPS（`:9321`）生产鉴权部署架构（`deploy/`）

本项目公开托管于 [GitHub（RobinZhiBin/powermarket）](https://github.com/RobinZhiBin/powermarket)，线上部署通过 `deploy/` 目录实现全站 HTTPS + 服务端统一认证，[.gitignore](./.gitignore) 严格屏蔽 `deploy/.env`、TLS 证书私钥及本地缓存，杜绝敏感凭证入库：

- **双容器架构（[deploy/docker-compose.yml](./deploy/docker-compose.yml)）**：
  - `powermarket-gateway`（`nginx:1.29-alpine`）：映射宿主机 `0.0.0.0:9321` / `[::]:9321` 至容器 `443 ssl`，只读挂载工作区与 `/opt/powermarket/tls`。
  - `powermarket-auth`（`python:3.12-slim`）：非 root 只读运行在内部桥接网络，不直接暴露宿主机端口。
- **全站网关鉴权（[deploy/nginx-https.conf](./deploy/nginx-https.conf)）**：
  - 启用 TLS 1.2/1.3、HTTP/2、安全响应头与同端口 HTTP→HTTPS 自动 `308` 跳转；硬拦截 `/.git`、`/.env`、`/deploy/` 返回 `404`。
  - 仅公开登录页壳资源（`/`、`index.html`、`portal/styles/`、`portal/js/`、`portal/data/glossary.js`）与 `/api/auth/`；其余全部资产（`portal/data/catalog.js`、`portal/diagrams/`、`01_精选资料库/`、`02_课程学习/`、`03_深度研究报告/`）均挂载 `auth_request /_auth_check`，未认证一律拦截返回 `401`。
- **零依赖认证后端（[deploy/auth_server.py](./deploy/auth_server.py)）**：
  - 纯 Python 3.12 标准库实现（零 `pip` 依赖），采用 PBKDF2-HMAC-SHA256 + `hmac.compare_digest` 恒定时间密码校验、HMAC-SHA256 签名无状态 `pms_session` Cookie（`HttpOnly; Secure; SameSite=Lax`）及按客户端 IP 滑动窗口防暴力破解（5 分钟内超 10 次失败返回 `429`）。
  - 提供 `python3 deploy/auth_server.py --hash-password` 与 `--generate-secret` 命令行工具，配合 [deploy/.env.example](./deploy/.env.example) 在 ECS 本机生成私有 `deploy/.env`。
- **证书自动同步定时任务**：[deploy/sync-tls.sh](./deploy/sync-tls.sh) 搭配 systemd 单元 [deploy/powermarket-tls-sync.service](./deploy/powermarket-tls-sync.service) 与 [deploy/powermarket-tls-sync.timer](./deploy/powermarket-tls-sync.timer)，自动同步 Let's Encrypt IP 证书至 `/opt/powermarket/tls` 并平滑重载 Nginx。

---

## 系统核心特性与全量实测概况

- **统一研学平台（PMS·LAB V3.1.0）与 8 大核心模块**：
  - **深度研究报告中心（`#reports` 一级模块）**：深度整合《中国电力市场推行痛点、工程本质与深层瓶颈深度研究报告》，支持 `出版级交互版（report.html 嵌入）`、`全文大纲阅读（Markdown + 术语浮窗）`、`4 份分赛道底稿与事实真源（01–04）`、`研报 4 图画廊` 四模式切换与独立新窗打印，全面打通 `⌘K` 全局检索。
  - **概念图谱中心（36 张 2× Retina 高清图）**：汇总 2 张全局架构图（`portal/diagrams/`）+ 第 01–05 课 30 张课程图 + 深度研报 4 张专题图 = **36 张 2× 高清图谱**，支持 8 维归属筛选（`全部 36` / `全局架构 2` / `第 01–05 课各 6` / `深度研究报告 4`）、全屏缩放灯箱（`适应屏幕` ↔ `100% 原寸`）及关联术语一键弹出。
  - **全站离线专业术语百科（60 词条 / 6 大分类 / 272 别名）**：由 [portal/data/glossary.js](./portal/data/glossary.js)、[portal/js/glossary_popover.js](./portal/js/glossary_popover.js) 与 [portal/styles/glossary.css](./portal/styles/glossary.css) 驱动，采用纯 Unicode 数学排版，自动为工作台全景图、政策/讲义阅读器、全部 5 门互动课及深度研究报告标注术语浮窗与侧滑百科抽屉。
  - **零依赖自动构建与端到端验证**：[portal/build_catalog.py](./portal/build_catalog.py) 自动扫描全库资产生成离线 [portal/data/catalog.js](./portal/data/catalog.js)（鉴权通过后按需动态加载），114 项清单采用 Stage 1–5 聚焦选项卡，桌面（`1440×900`）与移动（`390×844`）无头 Chrome 在服务端模式与纯 `file://` 模式下均实现零报错、零横向溢出验证。
- **专题深度研究报告（`03_深度研究报告/电力市场推行痛点与瓶颈深度研究/`）**：
  - **出版级正文与离线阅读**：[report.html](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/report.html) 与 [report.md](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/report.md)（7 章 · 4 张汇总表 · 155 条一手引用 · 13 项 SSOT 事实裁定，兼顾独立离线打开与 Portal `<iframe>` 自动嵌入，内嵌 60 词条术语浮窗与 4 图灯箱）。
  - **4 组 2× 专题研究图表**：[01_市场规模与推行进程](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/visuals/01_market_scale_and_rollout.png) · [02_信息物理融合市场架构](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/visuals/02_cyber_physical_market_architecture.png) · [03_各省136号文与负电价实证](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/visuals/03_provincial_136_and_negative_prices.png) · [04_深层瓶颈因果系统图](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/visuals/04_bottleneck_causal_system.png)。
  - **4 份分赛道调研底稿与事实真源**：[01_改革动因与核心痛点](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/notes/01_drivers_and_painpoints.md) · [02_推行进展与主体博弈](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/notes/02_rollout_and_stakeholders.md) · [03_深层瓶颈与结构风险](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/notes/03_bottlenecks_and_risks.md) · [04_事实真源核查表 C1–C13](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/notes/04_verified_fact_sheet.md)。
- **五阶段全线互动课程（5/5 已上线 · 默认「分章聚焦步进模式」）**：
  - 全部 5 门单文件离线 `index.html` 均默认采用 **「分章聚焦步进模式」**（每章以「30 秒核心结论 TL;DR」+ 核心概念/实证大图开篇，配引导式「动手试一试」实验条、一键切换「全览模式」、打印自动展开、全屏缩放灯箱、离线术语浮窗与 5 道情景化诊断自测题，且自动适配独立打开与 Portal `<iframe>` 嵌套模式）。
  - **第 01 课（Stage 1）**：3 组实证图 + 3 组概念框架图（[源网荷储平衡](./02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/04_concept_grid_balance_and_renewables.png) / [五大市场框架](./02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/05_concept_five_markets_framework.png) / [三流解耦系统](./02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/06_concept_three_flows_system.png)），覆盖鸭子曲线、浙江 2025.07 真实电价账单与 136/114 号文机制。
  - **第 02 课（Stage 2）**：3 组机理实证图 + 3 组概念架构图（[SCUC/SCED 闭环架构](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/04_concept_scuc_sced_system_arch.png) / [LMP 三分量解剖](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/05_concept_lmp_anatomy_structure.png) / [CfD 双轨结构](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/06_concept_cfd_dual_track_structure.png)），配套 [lab_scuc_sced_lmp.py](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/lab_scuc_sced_lmp.py) 精确复现结构性负电价（`-300 元/MWh`）、`11,600 元` Uplift 与 CfD 四重等价。
  - **第 03 课（Stage 3）**：3 组商业估值实证图 + 3 组机理结构图（[136 号文差价闭环](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/04_concept_136_cfd_policy_loop.png) / [储能三层收益栈](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/05_concept_bess_three_layer_stack.png) / [VPP 基线与市场架构](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/06_concept_vpp_baseline_market_arch.png)），配套 [lab_stage3_market_players.py](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/lab_stage3_market_players.py) 完成光伏 136 号文 S1–S5 IRR、100 MW 储能 LCOS/RTE、售电批零压力与 AGC `Kp`/VPP 基线反作弊全项闭环验证。
  - **第 04 课（Stage 4）**：3 组工程实证图 + 3 组系统架构图（[27 号令安全分区隔离](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/04_concept_security_zones_isolation_arch.png) / [TMR 计量清分结算流](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/05_concept_tmr_metering_settlement_flow.png) / [ETRM+AI 智能交易中台](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/06_concept_etrm_ai_platform_arch.png)），配套 [lab_stage4_etrm_pnl.py](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/lab_stage4_etrm_pnl.py) 实现 96 点 TMR 缺数修复对账、3 省 D-1 关闸 SLA 瓶颈与 7 项穿透式 PnL 零残差归因。
  - **第 05 课（Stage 5）**：3 组量化回测图 + 3 组前瞻架构图（[物理+AI 混合交易架构](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/04_concept_hybrid_trading_ai_arch.png) / [储能 MPC+CVaR 闭环](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/05_concept_storage_mpc_cvar_loop.png) / [“十五五”统一市场演进路线](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/06_concept_15th_fyp_power_market_roadmap.png)），配套 [lab_stage5_ai_trading_backtest.py](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/lab_stage5_ai_trading_backtest.py) 跑通 100 MW 风电报童 P25 申报、30 天竞价空间 S 曲线混合电价预测（MAE 降 83.8%）及 100 MW/200 MWh 储能 4 策略 MPC/Stochastic LP+CVaR 回测（收益捕获率 93.7%）。
- **5 份零依赖 Python 仿真脚本（全量本机实测 Exit Code 0 `[ALL PASS]`）**：涵盖起步自检脚本 [00_env_check_and_mini_dcopf.py](./01_精选资料库/03_开源仿真与公开数据/00_env_check_and_mini_dcopf.py)（误差 $< 10^{-7}$）及第 02–05 课 4 套综合工程求解与回测脚本，无需安装第三方求解器即可开箱运行。
- **一手精选资料库（25 份核验入库）**：**14 份 `.gov.cn` 官方政策**（20 号令、1217、136、357、394、411、1501 号文全齐 + 山东 2026 / 山西 V15.0 / 广东 / 南方区域 5 份 PDF，共 **1,181 页 PDF + 37.5 KB 逐字原文 MD**）+ **8 份国际手册与报告**（PJM Manual 11 Rev.138 & LMP/Uplift + IEA 4 份权威报告共 **852 页 / 30.57 MB** + 教材导读）+ **3 份仿真与数据起步套件**，合计 **16 份原版 PDF（2,033 页 / 40.45 MB）**。

---

## 工作区目录结构

```text
电力市场与交易/
├── .gitignore                                         # 严格忽略 deploy/.env、TLS 证书私钥、__pycache__ 与本地日志
├── index.html                                         # ★ 首选入口：PMS·LAB V3.1.0 统一账号登录页与 8 视图工作台
├── start_portal.sh                                    # ★ 本地 HTTP 一键预览与索引重建脚本（chmod +x）
├── README.md                                          # 当前文件：工作区总导航、部署说明与全量实测概况
├── 00_学习计划与清单.md                                # 5 阶段交互式学习计划、迁移锚点与学习日志（114 项清单）
├── deploy/                                            # ★ ECS HTTPS (:9321) 生产鉴权部署栈（零生产密钥入库）
│   ├── .env.example                                   # 环境变量占位模板（服务器上复制为 deploy/.env 并填入哈希）
│   ├── auth_server.py                                 # 纯 Python 3.12 零依赖认证服务（PBKDF2 / HMAC Cookie / 限流）
│   ├── docker-compose.yml                             # powermarket-auth + powermarket-gateway 双容器编排
│   ├── nginx-https.conf                               # TLS 1.2/1.3、497→308 跳转与 auth_request 全量目录鉴权
│   ├── sync-tls.sh                                    # Let's Encrypt IP 证书同步与 Nginx 平滑重载脚本
│   ├── powermarket-tls-sync.service                   # 证书同步 systemd 服务单元
│   └── powermarket-tls-sync.timer                     # 证书定期同步 systemd 定时器
├── portal/                                            # PMS·LAB V3.1.0 源码、全局图谱、60 词条术语库与离线索引
│   ├── build_catalog.py                               # 扫描真实磁盘资产（5 课 / 1 研报 / 36 图 / 5 脚本 / 25 资料）
│   ├── diagrams/                                      # 2 组全局 1920×1200 高清架构图（.html + .png）
│   │   ├── 01_power_market_panorama_framework.{html,png}   # 《中国新型电力市场总体框架图》
│   │   └── 02_market_it_ot_system_architecture.{html,png}  # 《电力现货市场技术支持系统总体架构图（IT/OT）》
│   ├── data/
│   │   ├── catalog.js                                 # 自动构建的离线全库数据目录（鉴权通过后按需动态加载）
│   │   └── glossary.js                                # 60 词条 6 分类（272 别名、Unicode 排版）离线专业术语库
│   ├── js/
│   │   ├── app.js                                     # 8 视图前端逻辑、双模统一认证、36 图灯箱、⌘K 检索与角色切换
│   │   └── glossary_popover.js                        # 全站术语自动标注、悬停/点选浮窗与可检索百科抽屉引擎
│   └── styles/
│       ├── system.css                                 # 研学系统视觉样式、图谱灯箱与响应式布局
│       └── glossary.css                               # 专业术语点划线、Unicode 公式、浮窗与侧滑百科抽屉样式
├── 01_精选资料库/
│   ├── README.md                                      # 资料库总览、入库统计、阅读顺序与全量直达清单
│   ├── 01_核心政策与规则/                              # 14 份一手官方文件（9 PDF / 1,181 页 + 5 全文 MD）
│   │   ├── INDEX.md                                   # 国家顶层规则与典型省细则目录与完整性核验表
│   │   ├── 国家顶层规则/                               # 20 号令、1217、136、357、394、411、1501 号文（9 文件）
│   │   └── 典型省份细则/                               # 山东 2026 / 山西 V15.0 / 广东 2025&2022 / 南方区域（5 PDF）
│   ├── 02_经典教材与公开讲义/                          # 7 份官方 PDF（852 页 / 30.57 MB）+ 1 份教材导读
│   │   ├── INDEX.md                                   # 官方手册、公开研究报告与教材导读索引
│   │   └── 经典教材导读与学习对照.md                   # 教材章节与 5 阶段计划映射
│   └── 03_开源仿真与公开数据/                          # 2 份指南 + 1 份本机实测 PASS 的 Python 脚本
│       ├── INDEX.md                                   # 数据源、仿真工具箱与入门代码索引
│       ├── 公开数据源与交易中心披露导航.md             # 国内外 5min/15min/1h 公开数据获取指南
│       ├── 开源仿真工具箱与环境配置.md                 # PyPSA / pandapower / Pyomo / CVXPY / HiGHS 配置
│       └── 00_env_check_and_mini_dcopf.py             # 开箱即用的环境自检 + 3 节点 DC-OPF LMP 验证脚本
├── 02_课程学习/                                        # ★ 五阶段深度互动课程全线贯通（5/5 已上线）
│   ├── 第01课_电力现货市场底层逻辑与全景图/             # Stage 1：物理约束、鸭子曲线、浙江账单与五大市场
│   │   ├── index.html                                 # 离线单文件交互网页（分章聚焦 + 6 组 2× 图 + 术语浮窗）
│   │   ├── lesson01_notes.md                          # 配套结构化精读讲义
│   │   ├── research_brief.md                          # 一手统计与政策核验依据
│   │   └── visuals/                                   # 6 组 2× 图表（01..03 实证数据图 + 04..06 概念框架图）
│   ├── 第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/  # Stage 2：SCUC/SCED/LMP、负电价与 CfD 四重等价
│   │   ├── index.html                                 # 离线单文件交互网页（分章聚焦 + 真求解器 + 术语浮窗）
│   │   ├── lesson02_notes.md                          # 配套结构化精读讲义（1217/山东/山西/广东/PJM 对标）
│   │   ├── research_brief.md                          # 出清规则、数学算例与结算等价性研究依据
│   │   ├── lab_scuc_sced_lmp.py                       # 零依赖 Python 仿真脚本（DC-OPF / SCUC+Uplift / CfD）
│   │   └── visuals/                                   # 6 组 2× 图表（01..03 机理实证图 + 04..06 概念架构图）
│   ├── 第03课_新能源全面入市与多元主体商业逻辑/         # Stage 3：136/1501/411/357 号文与风光储售 VPP 盈利闭环
│   │   ├── index.html                                 # 离线单文件交互网页（分章聚焦 + 4 大估值/博弈沙盘 + 60 词条）
│   │   ├── lesson03_notes.md                          # 配套结构化精读讲义
│   │   ├── research_brief.md                          # 新能源捕获率、储能 LCOS 与多主体一手数据依据
│   │   ├── lab_stage3_market_players.py               # 零依赖 Python 仿真脚本（光伏136 / 储能 / 售电 / AGC&VPP）
│   │   └── visuals/                                   # 6 组 2× 图表（01..03 商业实证图 + 04..06 机理结构图）
│   ├── 第04课_电力市场技术支持系统与智能交易中台架构/    # Stage 4：27 号令安全分区、D-1 SLA、TMR 计量与 ETRM+AI 中台
│   │   ├── index.html                                 # 离线单文件交互网页（分章聚焦 + SLA/TMR/PnL 三大沙盘 + 60 词条）
│   │   ├── lesson04_notes.md                          # 配套结构化系统架构讲义
│   │   ├── research_brief.md                          # 调度/交易边界、TMR 估补与 PnL 归因工程依据
│   │   ├── lab_stage4_etrm_pnl.py                     # 零依赖 Python 仿真脚本（96点TMR / D-1 SLA / 7项PnL归因）
│   │   └── visuals/                                   # 6 组 2× 图表（01..03 工程实证图 + 04..06 系统架构图）
│   └── 第05课_AI与仿真赋能电力交易实战及十五五趋势/      # Stage 5：报童 P25、物理混合电价预测、MPC+CVaR 与十五五趋势
│       ├── index.html                                 # 离线单文件交互网页（分章聚焦 + 3 大 AI 回测沙盘 + 60 词条）
│       ├── lesson05_notes.md                          # 配套结构化算法与趋势讲义（含五阶段收官自检）
│       ├── research_brief.md                          # 概率预测、混合定价、随机优化与十五五趋势研究依据
│       ├── lab_stage5_ai_trading_backtest.py          # 零依赖 Python 回测脚本（报童P25 / 混合电价 / 储能4策略CVaR）
│       └── visuals/                                   # 6 组 2× 图表（01..03 量化回测图 + 04..06 算法与趋势架构图）
└── 03_深度研究报告/                                    # ★ 跨阶段专题深度研究报告（已接入 PMS·LAB `#reports`）
    └── 电力市场推行痛点与瓶颈深度研究/
        ├── report.html                                # 出版级离线交互报告（7 章 · 4 图灯箱 · 60 词条浮窗 · 双模式嵌入）
        ├── report.md                                  # 深度研究报告全文 Markdown 版（155 条一手引用）
        ├── notes/                                     # 4 份分赛道调研底稿与 SSOT 事实真源
        │   ├── 01_drivers_and_painpoints.md           # 赛道 01：改革动因与底层痛点
        │   ├── 02_rollout_and_stakeholders.md         # 赛道 02：推行进展与多元主体博弈
        │   ├── 03_bottlenecks_and_risks.md            # 赛道 03：深层瓶颈与结构性风险
        │   └── 04_verified_fact_sheet.md              # 赛道 04：C1–C13 事实真源裁定表（SSOT）
        └── visuals/                                   # 4 组 2× 专题研究图表（.html + .png）
            ├── 01_market_scale_and_rollout.{html,png}             # 市场规模与现货推行进程
            ├── 02_cyber_physical_market_architecture.{html,png}   # 信息物理融合市场架构
            ├── 03_provincial_136_and_negative_prices.{html,png}   # 各省 136 号文与负电价实证
            └── 04_bottleneck_causal_system.{html,png}             # 电力市场深层瓶颈因果系统图
```

---

## 推荐启动路径（3 步上手）

1. **统一账号登录 PMS·LAB V3.1.0 工作台**：双击 [index.html](./index.html) 或运行 `./start_portal.sh` 进入登录页（本地离线默认账号 `powermarket` / `PMS@2026`；线上 HTTPS 环境使用服务端统一凭证）。进入工作台后，可在右上角随时切换「电网仿真工程师 / 电力信息化架构师 / AI 交易算法工程师」专业视角，浏览全景架构图、「概念图谱中心（36 张 2× 高清图）」与一级模块「深度研究报告」，遇到陌生概念随时点按点划线术语或打开顶栏「术语百科（60）」。
2. **循序通关 5 门互动课 + 跨阶段精读深度研报**：在工作台依次学习 [第 01 课](./02_课程学习/第01课_电力现货市场底层逻辑与全景图/index.html) → [第 02 课](./02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/index.html) → [第 03 课](./02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/index.html) → [第 04 课](./02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/index.html) → [第 05 课](./02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/index.html)，并配合跨阶段通读 [深度研究报告（report.html）](./03_深度研究报告/电力市场推行痛点与瓶颈深度研究/report.html) 把握中国电力市场推行的真实工程痛点与深层瓶颈，在 [00_学习计划与清单.md](./00_学习计划与清单.md) 或工作台同步打卡 114 项进度。
3. **亲手运行全部 5 套零依赖仿真与回测脚本**：在终端依次执行以下命令，复现从 3 节点 DC-OPF 到 100 MW 储能 Stochastic LP+CVaR 回测的完整数学闭环，并结合 [01_精选资料库/README.md](./01_精选资料库/README.md) 精读一手政策原件：
   ```bash
   python3 01_精选资料库/03_开源仿真与公开数据/00_env_check_and_mini_dcopf.py
   python3 02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/lab_scuc_sced_lmp.py
   python3 02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/lab_stage3_market_players.py
   python3 02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/lab_stage4_etrm_pnl.py
   python3 02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/lab_stage5_ai_trading_backtest.py
   ```
