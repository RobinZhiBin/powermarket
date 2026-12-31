#!/usr/bin/env python3
"""
portal/build_catalog.py
=======================
扫描「电力市场与交易」真实工作区磁盘文件，解析政策、文献、课程、114项学习清单与
Python 仿真脚本，生成 100% 离线、file:// 兼容的 `portal/data/catalog.js`。

运行方式：
    python3 portal/build_catalog.py
"""

from __future__ import annotations

import datetime
import json
import os
import re
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
PORTAL_DIR = WORKSPACE_ROOT / "portal"
OUTPUT_JS = PORTAL_DIR / "data" / "catalog.js"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def format_size(size_bytes: int) -> str:
    if size_bytes < 1024:
        return f"{size_bytes} B"
    if size_bytes < 1024 * 1024:
        return f"{size_bytes / 1024:.1f} KB"
    return f"{size_bytes / (1024 * 1024):.2f} MB"


def rel_posix(path: Path) -> str:
    return path.relative_to(WORKSPACE_ROOT).as_posix()


def get_pdf_pages(pdf_path: Path) -> Optional[int]:
    """Detect real PDF page count using pdfinfo or pypdf fallback."""
    try:
        out = subprocess.check_output(
            ["pdfinfo", str(pdf_path)],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=10,
        )
        m = re.search(r"^Pages:\s+(\d+)", out, re.MULTILINE)
        if m:
            return int(m.group(1))
    except Exception:
        pass
    try:
        from pypdf import PdfReader  # type: ignore
        return len(PdfReader(str(pdf_path)).pages)
    except Exception:
        pass
    return None


def strip_md_links(text: str) -> str:
    return re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)


def clean_cell(text: str) -> str:
    t = text.replace("<br>", " ").replace("<br/>", " ").strip()
    t = re.sub(r"\s+", " ", t)
    return t


def parse_md_tables(md_text: str) -> List[List[Dict[str, str]]]:
    """Parse all GFM markdown tables into lists of row dicts."""
    lines = md_text.splitlines()
    tables: List[List[Dict[str, str]]] = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith("|") and line.endswith("|") and i + 1 < len(lines):
            sep = lines[i + 1].strip()
            if re.match(r"^\|[\s:\-|]+\|$", sep):
                headers = [c.strip() for c in line.strip("|").split("|")]
                rows: List[Dict[str, str]] = []
                i += 2
                while i < len(lines):
                    row_line = lines[i].strip()
                    if not (row_line.startswith("|") and row_line.endswith("|")):
                        break
                    cells = [c.strip() for c in row_line.strip("|").split("|")]
                    if len(cells) < len(headers):
                        cells += [""] * (len(headers) - len(cells))
                    rows.append({headers[idx]: cells[idx] for idx in range(len(headers))})
                    i += 1
                tables.append(rows)
                continue
        i += 1
    return tables


def extract_first_md_link(cell: str) -> Tuple[str, str]:
    m = re.search(r"\[([^\]]+)\]\(([^)]+)\)", cell)
    if m:
        return m.group(1).strip(), m.group(2).strip()
    return cell.strip(), ""


def extract_all_md_links(cell: str) -> List[Tuple[str, str]]:
    return [(m.group(1).strip(), m.group(2).strip()) for m in re.finditer(r"\[([^\]]+)\]\(([^)]+)\)", cell)]


def infer_issuer(category: str, doc_number: str, title: str, md_content: str = "") -> str:
    if md_content:
        m = re.search(r"\|\s*\*\*发文机关\*\*\s*\|\s*([^|]+)\|", md_content)
        if m:
            return m.group(1).strip()
    if "鲁监能" in doc_number or "山东" in title:
        return "国家能源局山东监管办公室"
    if "晋能源" in doc_number or "山西" in title:
        return "山西省能源局 / 山西能监办"
    if "南方监能" in doc_number or "南方能监" in doc_number or "广东" in title or "南方区域" in title:
        return "国家能源局南方监管局"
    if "第 20 号" in doc_number or "第20号" in doc_number:
        return "国家发展改革委"
    if "发改" in doc_number:
        return "国家发展改革委、国家能源局"
    return "国家相关主管部门" if category == "国家顶层规则" else "省级能源监管与主管机构"


def infer_policy_stages(doc_number: str, title: str, category: str) -> List[str]:
    stages: List[str] = []
    text = f"{doc_number} {title}"
    if "20 号" in text or "20号" in text:
        stages = ["stage1", "stage3", "stage4"]
    elif "1217" in text:
        stages = ["stage2", "stage4"]
    elif "136" in text:
        stages = ["stage1", "stage3", "stage5"]
    elif "357" in text:
        stages = ["stage3", "stage5"]
    elif "394" in text:
        stages = ["stage1", "stage5"]
    elif "411" in text:
        stages = ["stage3"]
    elif "1501" in text:
        stages = ["stage1", "stage3"]
    elif "山东" in text:
        stages = ["stage1", "stage2", "stage3"]
    elif "山西" in text:
        stages = ["stage2", "stage3", "stage4"]
    elif "广东" in text and "实施细则" in text:
        stages = ["stage2", "stage4"]
    elif "广东" in text:
        stages = ["stage2", "stage3"]
    elif "南方区域" in text:
        stages = ["stage2", "stage5"]
    else:
        stages = ["stage2"] if category == "典型省份细则" else ["stage1"]
    return stages


def extract_year(date_str: str, fallback_text: str = "") -> int:
    m = re.search(r"(202[0-9]|201[0-9])", date_str)
    if m:
        return int(m.group(1))
    m2 = re.search(r"(202[0-9]|201[0-9])", fallback_text)
    return int(m2.group(1)) if m2 else 2025


def extract_stages_from_text(text: str) -> List[str]:
    found = set()
    for m in re.finditer(r"Stage\s*([1-5])(?:\s*[/／、,&和\-–—]\s*([1-5]))*(?:\s*[/／、,&和]\s*([1-5]))*", text, re.I):
        raw = m.group(0)
        # Handle range like Stage 3-5
        rng = re.search(r"([1-5])\s*[–\-—]\s*([1-5])", raw)
        if rng:
            for k in range(int(rng.group(1)), int(rng.group(2)) + 1):
                found.add(f"stage{k}")
        for d in re.findall(r"[1-5]", raw):
            found.add(f"stage{d}")
    if not found:
        return ["stage2"]
    return sorted(found)


# ---------------------------------------------------------------------------
# 1. Policies Parser
# ---------------------------------------------------------------------------

def build_policies() -> List[Dict[str, Any]]:
    policy_root = WORKSPACE_ROOT / "01_精选资料库" / "01_核心政策与规则"
    index_path = policy_root / "INDEX.md"
    index_meta: Dict[str, Dict[str, str]] = {}

    if index_path.exists():
        tables = parse_md_tables(index_path.read_text(encoding="utf-8"))
        if tables:
            for row in tables[0]:
                _, link_target = extract_first_md_link(row.get("本地相对路径", ""))
                if link_target:
                    norm = Path(link_target).as_posix()
                    index_meta[norm] = row

    policies: List[Dict[str, Any]] = []
    subdirs = [
        ("国家顶层规则", "national"),
        ("典型省份细则", "provincial"),
    ]

    idx_counter = 1
    for sub_name, cat_key in subdirs:
        folder = policy_root / sub_name
        if not folder.exists():
            continue
        for fp in sorted(folder.iterdir()):
            if not fp.is_file() or fp.name.startswith("."):
                continue
            ext = fp.suffix.lower().lstrip(".")
            if ext not in ("pdf", "md"):
                continue

            sub_rel = f"{sub_name}/{fp.name}"
            meta = index_meta.get(sub_rel, {})
            size_bytes = fp.stat().st_size

            md_content = ""
            word_count = 0
            pages = None
            if ext == "md":
                md_content = fp.read_text(encoding="utf-8")
                word_count = len(re.sub(r"\s+", "", md_content))
            elif ext == "pdf":
                pages = get_pdf_pages(fp)
                if pages is None:
                    m_p = re.search(r"(\d+)\s*页", meta.get("格式与大小", "") + " " + meta.get("完整性核验状态", ""))
                    if m_p:
                        pages = int(m_p.group(1))

            raw_title = clean_cell(meta.get("文件名", "")) or fp.stem
            doc_number = clean_cell(meta.get("文号", ""))
            publish_date = clean_cell(meta.get("发文日期", ""))
            summary = clean_cell(meta.get("核心要点（1-2句）", ""))
            verify_status = clean_cell(meta.get("完整性核验状态", ""))
            links = extract_all_md_links(meta.get("原始官方链接", ""))
            official_url = links[0][1] if links else ""
            official_label = links[0][0] if links else "官方原文"
            announce_url = links[1][1] if len(links) > 1 else ""

            issuer = infer_issuer(sub_name, doc_number, raw_title, md_content)
            year = extract_year(publish_date, f"{doc_number} {fp.name}")
            stages = infer_policy_stages(doc_number, raw_title, sub_name)

            # Generate stable human-friendly ID
            pid = f"pol-{idx_counter:02d}"
            # Add semantic aliases for milestone linking (exact doc token match)
            code_tag = ""
            doc_compact = doc_number.replace(" ", "")
            if "第20号" in doc_compact or "20号令" in fp.name:
                code_tag = "20"
            elif "1217" in doc_compact or "1217" in fp.name:
                code_tag = "1217"
            elif "136" in doc_compact or "136号" in fp.name:
                code_tag = "136"
            elif "357" in doc_compact or "357号" in fp.name:
                code_tag = "357"
            elif "394" in doc_compact or "394号" in fp.name:
                code_tag = "394"
            elif "411" in doc_compact or "411号" in fp.name:
                code_tag = "411-notice" if ext == "md" else "411"
            elif "1501" in doc_compact or "1501号" in fp.name:
                code_tag = "1501-table" if ext == "pdf" else "1501"
            elif "山东" in fp.name:
                code_tag = "shandong-2026"
            elif "山西" in fp.name:
                code_tag = "shanxi-v15"
            elif "广东" in fp.name and "实施细则" in fp.name:
                code_tag = "guangdong-2022-detail"
            elif "广东" in fp.name:
                code_tag = "guangdong-2025"
            elif "南方区域" in fp.name:
                code_tag = "southern-2025"

            policies.append({
                "id": pid,
                "codeTag": code_tag,
                "category": sub_name,
                "categoryKey": cat_key,
                "title": raw_title,
                "fileName": fp.name,
                "docNumber": doc_number or "官方文件",
                "issuer": issuer,
                "publishDate": publish_date,
                "year": year,
                "format": ext,
                "sizeBytes": size_bytes,
                "sizeText": format_size(size_bytes),
                "pages": pages,
                "wordCount": word_count,
                "summary": summary,
                "verifyStatus": verify_status,
                "officialUrl": official_url,
                "officialLabel": official_label,
                "announceUrl": announce_url,
                "relPath": rel_posix(fp),
                "baseDir": rel_posix(fp.parent),
                "stages": stages,
                "content": md_content if ext == "md" else None,
            })
            idx_counter += 1

    return policies


# ---------------------------------------------------------------------------
# 2. Literature & Guides Parser
# ---------------------------------------------------------------------------

LIT_CN_TITLES = {
    "PJM_Manual_11_Energy_and_Ancillary_Services_Market_Operations.pdf": (
        "PJM Manual 11：电能量与辅助服务市场运行手册（Rev.138）",
        "PJM Interconnection",
        "国际现货运营手册",
        "pjm",
    ),
    "PJM_EPFSTF_LMP_Calculation_and_Uplift.pdf": (
        "PJM LMP 节点电价计算与必开补偿（Uplift）培训讲义",
        "PJM EPFSTF",
        "LMP 算例培训讲义",
        "pjm",
    ),
    "PJM_FactSheet_LMP_Competitive_Wholesale_Markets.pdf": (
        "PJM LMP 竞争性批发电力市场速览卡片（2 页图解）",
        "PJM Interconnection",
        "LMP 速览卡片",
        "pjm",
    ),
    "IEA_Building_a_Unified_National_Power_Market_System_in_China.pdf": (
        "IEA：建设中国全国统一电力市场体系专题报告",
        "国际能源署 (IEA)",
        "中国现货专题报告",
        "iea",
    ),
    "IEA_Integrating_Solar_and_Wind_2024.pdf": (
        "IEA：高比例风光并网与全球市场演进实证（2024）",
        "国际能源署 (IEA)",
        "高比例新能源并网",
        "iea",
    ),
    "IEA_Batteries_and_Secure_Energy_Transitions_2024.pdf": (
        "IEA WEO 特别报告：电池储能与安全能源转型（2024）",
        "国际能源署 (IEA)",
        "储能与市场套利",
        "iea",
    ),
    "IEA_China_Power_System_Transformation.pdf": (
        "IEA：中国电力系统转型与经济调度灵活性研究",
        "国际能源署 (IEA)",
        "中国电力系统灵活性",
        "iea",
    ),
}


def build_literature() -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    lit_root = WORKSPACE_ROOT / "01_精选资料库" / "02_经典教材与公开讲义"
    sim_root = WORKSPACE_ROOT / "01_精选资料库" / "03_开源仿真与公开数据"

    lit_index_meta: Dict[str, Dict[str, str]] = {}
    lit_index = lit_root / "INDEX.md"
    if lit_index.exists():
        tables = parse_md_tables(lit_index.read_text(encoding="utf-8"))
        if tables:
            for row in tables[0]:
                _, target = extract_first_md_link(row.get("文件名（点击打开）", ""))
                if target:
                    lit_index_meta[target] = row

    items: List[Dict[str, Any]] = []
    idx = 1

    # Official PDFs in 02_经典教材与公开讲义
    for fp in sorted(lit_root.glob("*.pdf")):
        meta = lit_index_meta.get(fp.name, {})
        cn_title, org, cat_label, group_key = LIT_CN_TITLES.get(
            fp.name,
            (fp.stem.replace("_", " "), "国际官方机构", clean_cell(strip_md_links(meta.get("分类", "权威公开 PDF"))), "intl"),
        )
        pages = get_pdf_pages(fp)
        if pages is None:
            m_p = re.search(r"(\d+)", meta.get("页数", ""))
            pages = int(m_p.group(1)) if m_p else None

        size_bytes = fp.stat().st_size
        pub_date = clean_cell(meta.get("发布/生效日期", ""))
        version = clean_cell(meta.get("格式 / 版本", "PDF"))
        core_val = clean_cell(re.sub(r"\*\*([^*]+)\*\*", r"\1", meta.get("核心价值与适用阶段", "")))
        links = extract_all_md_links(meta.get("官方原始出处", ""))
        official_url = links[0][1] if links else ""
        report_url = links[1][1] if len(links) > 1 else ""
        stages = extract_stages_from_text(core_val)

        items.append({
            "id": f"lit-{idx:02d}",
            "title": cn_title,
            "fileName": fp.name,
            "organization": org,
            "category": cat_label,
            "groupKey": group_key,
            "format": "pdf",
            "version": version,
            "publishDate": pub_date,
            "year": extract_year(pub_date, fp.name),
            "pages": pages,
            "sizeBytes": size_bytes,
            "sizeText": format_size(size_bytes),
            "summary": core_val,
            "officialUrl": official_url,
            "reportUrl": report_url,
            "relPath": rel_posix(fp),
            "baseDir": rel_posix(fp.parent),
            "stages": stages,
            "content": None,
        })
        idx += 1

    # Curated Markdown Guides
    guides_spec = [
        (
            lit_root / "经典教材导读与学习对照.md",
            "经典教材导读与 5 阶段学习对照",
            "PMS·LAB 研学编委会",
            "教材与工具指南",
            "guide",
            ["stage1", "stage2", "stage3", "stage4", "stage5"],
            "深度拆解 Kirschen & Strbac《电力市场经济学（第2版）》Ch.1–Ch.8、国调中心《电力现货市场实务》《101问》与国际优化名著，建立 5 阶段 × 教材章节 × 本地官方 PDF 精确映射。",
        ),
        (
            sim_root / "公开数据源与交易中心披露导航.md",
            "公开数据源与电力交易中心披露导航",
            "PMS·LAB 研学编委会",
            "教材与工具指南",
            "guide",
            ["stage1", "stage3", "stage5"],
            "梳理山东/山西/广东/广州/北京电力交易中心与 ENTSO-E、PJM Data Miner 2、ERCOT、CAISO OASIS、OPSD 高精度 5min/15min 公开数据源、API 鉴权及电价预测/阻塞/储能研发用法。",
        ),
        (
            sim_root / "开源仿真工具箱与环境配置.md",
            "开源电力市场仿真工具箱与环境配置指南",
            "PMS·LAB 研学编委会",
            "教材与工具指南",
            "guide",
            ["stage2", "stage4", "stage5"],
            "横向对比 PyPSA、pandapower、PuLP、Pyomo、CVXPY、HiGHS 与 PowerSimulations.jl，给出 SCUC/SCED/AC-OPF/LMP 对偶提取映射与 macOS/Linux 虚拟环境一键配置方案。",
        ),
    ]

    for gpath, gtitle, gorg, gcat, ggroup, gstages, gsum in guides_spec:
        if gpath.exists():
            content = gpath.read_text(encoding="utf-8")
            size_bytes = gpath.stat().st_size
            items.append({
                "id": f"lit-{idx:02d}",
                "title": gtitle,
                "fileName": gpath.name,
                "organization": gorg,
                "category": gcat,
                "groupKey": ggroup,
                "format": "md",
                "version": "Markdown 指南",
                "publishDate": "2026-12",
                "year": 2026,
                "pages": None,
                "wordCount": len(re.sub(r"\s+", "", content)),
                "sizeBytes": size_bytes,
                "sizeText": format_size(size_bytes),
                "summary": gsum,
                "officialUrl": "",
                "reportUrl": "",
                "relPath": rel_posix(gpath),
                "baseDir": rel_posix(gpath.parent),
                "stages": gstages,
                "content": content,
            })
            idx += 1

    # Parse Kirschen Ch.1-Ch.8 Textbook Mapping table from 经典教材导读与学习对照.md
    textbook_map: List[Dict[str, Any]] = []
    guide_md_path = lit_root / "经典教材导读与学习对照.md"
    if guide_md_path.exists():
        tables = parse_md_tables(guide_md_path.read_text(encoding="utf-8"))
        if tables:
            for row in tables[0]:
                chapter = clean_cell(re.sub(r"\*\*", "", row.get("章节", "")))
                if not chapter.startswith("Ch."):
                    continue
                pdf_links = extract_all_md_links(row.get("配套本地免费官方 PDF", ""))
                linked_pdfs = [
                    {
                        "label": lbl,
                        "fileName": Path(tgt).name,
                        "relPath": rel_posix((lit_root / tgt).resolve()) if (lit_root / tgt).exists() else "",
                    }
                    for lbl, tgt in pdf_links
                ]
                textbook_map.append({
                    "chapter": chapter,
                    "topic": clean_cell(re.sub(r"\*\*", "", row.get("英文原章名 & 核心小节", ""))),
                    "stageLabel": clean_cell(re.sub(r"\*\*", "", row.get("对应学习阶段", ""))),
                    "stages": extract_stages_from_text(row.get("对应学习阶段", "")),
                    "strategy": clean_cell(re.sub(r"\*\*", "", row.get("对本背景工程师的阅读策略", ""))),
                    "linkedPdfs": linked_pdfs,
                })

    return items, textbook_map


# ---------------------------------------------------------------------------
# 3. Python Simulation Scripts Scanner
# ---------------------------------------------------------------------------

def extract_py_docstring(code: str) -> str:
    m = re.search(r'^\s*(?:#![^\n]*\n)?\s*(?:"""|\'\'\')([\s\S]*?)(?:"""|\'\'\')', code)
    if m:
        return m.group(1).strip()
    return ""


def build_scripts() -> List[Dict[str, Any]]:
    candidates: List[Path] = []
    sim_dir = WORKSPACE_ROOT / "01_精选资料库" / "03_开源仿真与公开数据"
    if sim_dir.exists():
        candidates.extend(sorted(sim_dir.glob("*.py")))

    lessons_dir = WORKSPACE_ROOT / "02_课程学习"
    if lessons_dir.exists():
        for py in sorted(lessons_dir.rglob("*.py")):
            if "visuals" not in py.parts and not py.name.startswith("_"):
                candidates.append(py)

    scripts: List[Dict[str, Any]] = []
    for idx, sp in enumerate(candidates, start=1):
        code = sp.read_text(encoding="utf-8")
        lines = code.splitlines()
        doc = extract_py_docstring(code)
        rp = rel_posix(sp)

        # Structured metadata per known or dynamically discovered lab script
        if sp.name == "00_env_check_and_mini_dcopf.py":
            title = "环境自检与 3 节点环网 DC-OPF / LMP 分解验算"
            subtitle = "零外部依赖（内置纯 Python 两阶段单纯形法 + SciPy/HiGHS 自动切换）"
            stage = "stage2"
            tags = ["DC-OPF", "PTDF", "LMP 分解", "结构性负电价", "零依赖 PASS"]
            benchmarks = [
                {"case": "Case A · 无阻塞基准", "result": "全网统一 LMP = 200.00 元/MWh，阻塞盈余 = 0.00 元/h"},
                {"case": "Case B · Line 1-3 阻塞 (100 MW)", "result": "Bus 3 飙升至 600.00 元/MWh（高于全网最高报价 400），阻塞盈余 60,000 元/h"},
                {"case": "Case C · Line 1-2 阻塞 (40 MW)", "result": "正报价下 Bus 1 出现结构性负电价 −300.00 元/MWh，有限差分验证误差 < 10⁻⁷"},
            ]
        elif sp.name == "lab_scuc_sced_lmp.py":
            title = "第 02 课综合仿真：DC-OPF / 6 时段 SCUC-Uplift / CfD 四重恒等验算"
            subtitle = "零第三方强依赖（内置纯 Python 两阶段单纯形 + SciPy/HiGHS 自动加速），Exit Code 0 全断言 PASS"
            stage = "stage2"
            tags = ["SCUC/SCED", "LMP 对偶", "Make-Whole Uplift", "CfD 四重恒等", "零依赖 PASS"]
            benchmarks = [
                {"case": "Part 1 · 3 节点 DC-OPF & 参考节点不变性", "result": "Case A/B/C 精准复现 [200/400/600] 与 [-300/400/50]，Bus1/2/3 切换 LMP 严格不变，FD 误差 1.16e-8"},
                {"case": "Part 2 · 6 时段 SCUC/SCED & Uplift", "result": "全局最优成本 352,350 元；G2 补偿 3,600 + G3 补偿 8,000 = 11,600 元；煤电负报价临界 -1,115 元/MWh"},
                {"case": "Part 3 · CfD 四重恒等式 & 节点基差", "result": "100 MW 四情景实收 33,200 / 16,400 / 1,000 / 35,200 元，四公式误差 0.0e+00"},
            ]
        elif sp.name == "lab_stage3_market_players.py":
            title = "第 03 课零依赖仿真：136 号文光伏估值 / 独立储能收益栈 / 售电与 VPP"
            subtitle = "Python 3 标准库零依赖，完整复现并断言校验第 03 课四大主体财务闭环（误差 < 1e-6）"
            stage = "stage3"
            tags = ["136 号文", "捕获电价", "独立储能 LCOS", "AGC Kp", "VPP 基线", "零依赖 PASS"]
            benchmarks = [
                {"case": "Part 1 · 100 MW 光伏自噬与五情景 IRR", "result": "0%→35% 渗透率捕获率 104.78%→25.71%；S1–S5 税前 IRR 10.76% / 1.81% / 10.83% / −1.19% / 4.21%"},
                {"case": "Part 2 · 100 MW 独立储能（2h vs 4h）", "result": "套利 + 411 调频 + 114 容量电价三层收益栈与 RTE/LCOS 盈亏平衡价差测算"},
                {"case": "Part 3 · 售电批零压力 / AGC Kp / VPP 基线", "result": "量化固定价套餐现货暴涨倒挂敞口、调频 Kp 排序出清与 VPP 防基线虚抬核验"},
            ]
        elif sp.name == "lab_stage4_etrm_pnl.py":
            title = "第 04 课工程仿真：96 点 TMR 缺数修复 / D-1 关闸 SLA / 7 项 PnL 归因"
            subtitle = "Python 3 标准库零依赖，复现并断言校验运营侧出清 SLA、TMR 对账与 ETRM 归因（残差 0.00 元）"
            stage = "stage4"
            tags = ["安全分区", "D-1 SLA", "TMR 96 点拟合", "7 项 PnL 归因", "零依赖 PASS"]
            benchmarks = [
                {"case": "Part 1 · 96 点 TMR 19 点断采 5 级修复", "result": "真值 1,050 MWh / 247,231.23 元；M2 表底均分 ΔE=0 仍失真 +4,167.05 元，M3 拟合降至 +36.92 元 (−99.1%)"},
                {"case": "Part 2 · 运营侧与三省主体 D-1 关闸 SLA", "result": "运营侧 22.5/30 min & 58/120 s；山东 30m 窗口冷启动 −15m 违约，预热方案留 +8m 裕度"},
                {"case": "Part 3 · 100 MW 风光站 7 项穿透式 PnL", "result": "7 项合计精确闭合 390,237.50 元（371.65 元/MWh，残差 0.00），纯交易 Alpha +76,752.50 元"},
            ]
        elif sp.name == "lab_stage5_ai_trading_backtest.py":
            title = "第 05 课收官回测：报童 P25 / 物理+GBDT 电价 / 储能 4 策略 CVaR"
            subtitle = "100% 零外部依赖纯 Python 3（内置 70 树 GBDT 与稀疏单纯形 LP），全量断言 Exit Code 0"
            stage = "stage5"
            tags = ["报童模型 P25", "70 树 GBDT", "MPC", "CVaR 随机规划", "零依赖 PASS"]
            benchmarks = [
                {"case": "Part 1 · 100 MW 风电多源气象 + 报童 P25", "result": "20,000 路径共源 MC：单 NWP P50 399,492 → 多 NWP P25 416,713 元/天，偏差损失直降 42.7%"},
                {"case": "Part 2 · 720h 竞价空间 S 曲线 + 混合电价", "result": "纯时间 Ridge MAE 200.20 (F1 0.000) → 物理代理+70 树 GBDT MAE 32.42 (−83.8%, R² 0.979, F1 0.884)"},
                {"case": "Part 3 · 100 MW 储能 7 日 4 策略 + CVaR", "result": "TOU 54.1% / MPC 84.6% / 随机规划+CVaR 93.7% / Oracle 100%，Day 5 崩盘最差单日回撤压降 95%+"},
            ]
        else:
            # Auto-detected future lesson lab script (e.g., lab_scuc_sced_lmp.py in Lesson 02)
            first_line = next((ln.strip("= -") for ln in doc.splitlines() if ln.strip() and not ln.strip().startswith("=") and sp.name not in ln), sp.stem)
            title = first_line[:60] if first_line else sp.stem
            subtitle = f"课程配套 Python 仿真实验脚本（位于 {sp.parent.name}）"
            m_st = re.search(r"第0?([1-5])课", rp)
            stage = f"stage{m_st.group(1)}" if m_st else "stage2"
            tags = ["Python 仿真", "SCUC/SCED", "可运行实验"] if "scuc" in sp.name.lower() or "lmp" in sp.name.lower() else ["Python 仿真", "课程实验"]
            benchmarks = [
                {"case": "本机一键复现", "result": f"共 {len(lines)} 行完整源码，支持终端直接执行验算与对偶价格输出"},
            ]

        scripts.append({
            "id": f"script-{idx:02d}",
            "fileName": sp.name,
            "title": title,
            "subtitle": subtitle,
            "stage": stage,
            "tags": tags,
            "relPath": rp,
            "runCmd": f'python3 "{rp}"',
            "lines": len(lines),
            "sizeBytes": sp.stat().st_size,
            "sizeText": format_size(sp.stat().st_size),
            "docstring": doc,
            "benchmarks": benchmarks,
            "code": code,
        })

    return scripts


# ---------------------------------------------------------------------------
# 4. Lessons Scanner (auto-detects Lesson 01, Lesson 02 when built, + planned)
# ---------------------------------------------------------------------------

VISUAL_CAPTION_MAP = {
    "01_capacity_vs_generation_scissors.png": "图 1 · 中国发电装机十年跃迁与 2025 年“47.3% 装机 vs 21.8% 电量”剪刀差",
    "02_provincial_spot_price_spreads.png": "图 2 · 2024–2025 七大正式运行省现货均价与山东负电价常态化演进",
    "03_electricity_bill_waterfall.png": "图 3 · 国网浙江 2025 年 7 月 10kV 工商业终端到户电价四部分拆解瀑布图",
    "04_concept_grid_balance_and_renewables.png": "概念图 1 · 新型电力系统“源—网—荷—储”瞬时平衡与新能源冲击概念图",
    "05_concept_five_markets_framework.png": "概念图 2 · 中国电力市场“五大拼图”时间尺度与功能分工结构图",
    "06_concept_three_flows_system.png": "概念图 3 · “一度绿电”物理流—合同流—资金流三层解耦系统图",
    "01_spot_timeline_scuc_sced.png": "图 1 · 电力现货全周期时序闭环（D-1 → D → D+1 → M+1）与安全分区 SCUC/SCED 协同管线",
    "02_three_bus_lmp_congestion.png": "图 2 · 3 节点直流潮流阻塞与 LMP 裂变几何机理",
    "03_cfd_three_part_settlement.png": "图 3 · 中长期与现货“照付不议 + 偏差结算”四场景收益拆解与 CfD 避险矩阵",
    "04_concept_scuc_sced_system_arch.png": "概念图 1 · 现货出清核心引擎（SCUC → RUC → SCED → AC N-1）闭环系统架构图",
    "05_concept_lmp_anatomy_structure.png": "概念图 2 · 节点边际电价（LMP）三分量解剖与阻塞传导结构图",
    "06_concept_cfd_dual_track_structure.png": "概念图 3 · 中长期差价合约（CfD）与现货偏差结算“物理交付—金融避险”双轨结构图",
    "01_pv_capture_136_valuation.png": "图 1 · 光伏捕获电价自噬曲线、首批五省 136 号文出清价与 100 MW 光伏五情景资产估值",
    "02_bess_lcos_revenue_stack.png": "图 2 · 100 MW 独立储能（2h vs 4h）三层复合收益栈与 RTE/LCOS 敏感性实证图",
    "03_retailer_risk_agc_vpp_bench.png": "图 3 · 售电公司批零倒挂、调频 Kp 竞价排序与 VPP 基线防作弊三联实证图",
    "04_concept_136_cfd_policy_loop.png": "概念图 1 · 136 号文“全面入市 + 机制差价（CfD）”制度闭环框架图",
    "05_concept_bess_three_layer_stack.png": "概念图 2 · 独立储能“三层复合收益栈 + 充放电能量与 SOC 耦合”解剖图",
    "06_concept_vpp_baseline_market_arch.png": "概念图 3 · 虚拟电厂 VPP“资源聚合—基线核定—多市场双通道”系统架构图",
    "01_d1_sla_pipeline_bottlenecks.png": "图 1 · 运营侧大规模出清计算 SLA 分解与三省市场主体 D-1 关闸冲刺瓶颈诊断图",
    "02_tmr_missing_data_reconciliation.png": "图 2 · 96 点 TMR 关口计量缺数修复波形局部放大与 5 种算法电费失真对比图",
    "03_etrm_pnl_attribution_waterfall.png": "图 3 · 100 MW 风光站 7 项穿透式 PnL 归因瀑布图与 24 时段量价结构图",
    "04_concept_security_zones_isolation_arch.png": "概念图 1 · 运营侧安全 I/II/III 区物理隔离与调度—交易跨区协议转换架构图",
    "05_concept_tmr_metering_settlement_flow.png": "概念图 2 · TMR 15 分钟关口计量、5 级缺数拟合与日清月结—跨月退补数据流水线图",
    "06_concept_etrm_ai_platform_arch.png": "概念图 3 · 市场主体侧智能交易中台（ETRM + AI）四层企业级技术架构图",
    "01_newsvendor_probabilistic_bidding.png": "图 1 · 100 MW 风电场多源气象概率扇形带与报童模型 P25 最优分位数申报实证基准",
    "02_hybrid_price_forecast_scurve.png": "图 2 · 竞价空间非线性 S 型曲线、四模型样本外误差对比与 Day 27 尖峰追踪",
    "03_storage_4policy_cvar_backtest.png": "图 3 · 100 MW/200 MWh 独立储能 7 日四策略套利业绩、最差单日回撤与 Day 5 陷阱解剖",
    "04_concept_hybrid_trading_ai_arch.png": "概念图 1 · “气象大模型 + 物理机理代理 + AI 残差 + 运筹决策”端到端混合交易 AI 架构图",
    "05_concept_storage_mpc_cvar_loop.png": "概念图 2 · 独立储能 MPC 滚动优化与 Rockafellar–Uryasev CVaR 尾部风险控制闭环系统图",
    "06_concept_15th_fyp_power_market_roadmap.png": "概念图 3 · “十五五”（2026–2030）全国统一电力市场五大演进维度与算电协同全景路线图",
}


def get_png_dimensions(png_path: Path) -> Tuple[int, int]:
    """Read PNG width & height directly from IHDR header (zero third-party deps)."""
    try:
        with png_path.open("rb") as f:
            head = f.read(24)
            if len(head) >= 24 and head[:8] == b"\x89PNG\r\n\x1a\n":
                w = int.from_bytes(head[16:20], "big")
                h = int.from_bytes(head[20:24], "big")
                return w, h
    except Exception:
        pass
    return 1920, 1200


DIAGRAM_REGISTRY: List[Dict[str, Any]] = [
    # --- A. Global Portal Conceptual Frameworks (2) ---
    {
        "id": "diag-01",
        "relPath": "portal/diagrams/01_power_market_panorama_framework.png",
        "title": "中国新型电力市场总体框架图",
        "shortTitle": "电力市场总体框架图",
        "category": "框架与体系图",
        "categoryKey": "framework",
        "scope": "全局架构",
        "scopeKey": "global",
        "lessonId": None,
        "stage": "stage1",
        "isConceptual": True,
        "featuredOnDashboard": True,
        "summary": "四层全景透视“1+6”顶层规则、五大协同交易市场、源网荷储多元主体生态与 50Hz 物理调度底座。",
        "highlights": [
            "顶层制度：20 号令母法领衔，1217/136/411/1501/114/357 号文重构新能源入市与调节价值体系",
            "核心市场：中长期压舱石（占 95.7%）+ 现货时空价格中枢 + 辅助服务 + 容量补偿 + 绿电绿证",
            "物理底座：国网/南网 50Hz 瞬时平衡网架 + 交易中心（III 区）与调度中心（I/II 区）协同支撑",
        ],
        "source": "国家发改委 20 号令、1217/136/357/394/411/1501/114 号文；国家能源局《2025年度中国电力市场发展报告》",
        "relatedTerms": ["order-20", "doc-1217", "doc-136", "capacity-pricing", "ancillary-agc-kp", "vpp-baseline"],
    },
    {
        "id": "diag-02",
        "relPath": "portal/diagrams/02_market_it_ot_system_architecture.png",
        "title": "电力现货市场技术支持系统总体架构图（IT / OT 分区全景）",
        "shortTitle": "技术支持系统架构图 (IT/OT)",
        "category": "系统与架构图",
        "categoryKey": "architecture",
        "scope": "全局架构",
        "scopeKey": "global",
        "lessonId": None,
        "stage": "stage4",
        "isConceptual": True,
        "featuredOnDashboard": True,
        "summary": "完整呈现电网侧安全 I/II/III 区物理隔离协同链路，以及市场主体侧 ETRM + AI 智能交易中台四层架构。",
        "highlights": [
            "调度 I/II 区（D5000）：承载 SCUC/RUC/SCED 出清引擎、AC N-1 安全校核与秒级 AGC 下发",
            "跨区边界：通过正反向物理隔离装置衔接 III 区电力交易平台与 TMR 15 分钟关口计量清分中心",
            "主体侧 ETRM+AI：串联气象概率预测、物理特征节点电价预测、随机优化/MPC 储能套利与 PnL 归因",
        ],
        "source": "《电力监控系统安全防护规定》、发改能源规〔2023〕1217 号、发改办体改〔2025〕394 号及行业 D5000/ETRM 实践",
        "relatedTerms": ["security-zones", "d5000-tmr", "etrm-newsvendor", "scuc", "sced", "n-1-security"],
    },
    # --- B. Lesson 01 Conceptual Diagrams (3) ---
    {
        "id": "diag-03",
        "relPath": "02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/04_concept_grid_balance_and_renewables.png",
        "title": "新型电力系统“源—网—荷—储”瞬时平衡与新能源冲击概念图",
        "shortTitle": "源网荷储 50Hz 平衡概念图",
        "category": "机理结构图",
        "categoryKey": "structure",
        "scope": "第 01 课",
        "scopeKey": "lesson-01",
        "lessonId": "lesson-01",
        "stage": "stage1",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "以 50.00 Hz 天平支点直观揭示光伏午间大发、煤电深调刚性与储能削峰填谷如何倒逼分时现货价格发现。",
        "highlights": [
            "物理铁律：电能难以大规模低成本直储，任一瞬间发用有功失衡即触发频率偏移",
            "结构矛盾：47.3% 风光装机仅发 21.8% 电量，午间过剩与晚峰陡坡并存",
            "调节闭环：煤电深调红线 + 1.36 亿 kW 独立储能 + VPP 协同承接净负荷鸭子曲线",
        ],
        "source": "国家能源局《2025年全国电力统计数据》《2025年度中国电力市场发展报告》",
        "relatedTerms": ["frequency-balance", "net-load", "duck-curve", "anti-peaking", "pmin-deep-peaking", "independent-storage"],
    },
    {
        "id": "diag-04",
        "relPath": "02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/05_concept_five_markets_framework.png",
        "title": "中国电力市场“五大拼图”时间尺度与功能分工结构图",
        "shortTitle": "五大市场时间尺度结构图",
        "category": "框架与体系图",
        "categoryKey": "framework",
        "scope": "第 01 课",
        "scopeKey": "lesson-01",
        "lessonId": "lesson-01",
        "stage": "stage1",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "横跨“多年→年季月→日前/实时→秒级”四级时间尺度，厘清容量、中长期、现货、辅助服务与绿电绿证分工。",
        "highlights": [
            "容量机制（多年/年）：1501/114 号文弥补缺钱问题，保障煤电与独立储能可靠容量回收",
            "中长期 + 绿电（年/季/月）：带曲线金融套保锁价，叠加 GEC 绿证兑现环境属性价值",
            "现货 + 辅助服务（D-1→秒级）：现货发现 15/5 分钟时空电价，411 号文将调频/备用/爬坡向用户疏导",
        ],
        "source": "国家发改委 20 号令、1217 号文、136 号文、411 号文、1501/114 号文",
        "relatedTerms": ["order-20", "mid-long-term-curve", "lmp", "ancillary-agc-kp", "capacity-pricing", "green-power-gec"],
    },
    {
        "id": "diag-05",
        "relPath": "02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/06_concept_three_flows_system.png",
        "title": "“一度绿电”物理流—合同流—资金流三层解耦系统图",
        "shortTitle": "一度绿电三流解耦系统图",
        "category": "系统与架构图",
        "categoryKey": "architecture",
        "scope": "第 01 课",
        "scopeKey": "lesson-01",
        "lessonId": "lesson-01",
        "stage": "stage1",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "三层纵深拆解一度绿电从光伏电站到工商业用户的物理电流（KCL/KVL）、合同信息流与 136 号文资金清分。",
        "highlights": [
            "物理流不可指定：电流按基尔霍夫定律与阻抗并行分流，不听从商业双边合同路径",
            "合同与信息流解耦：中长期签约 + D-1 申报经调度 SCUC/SCED 出清，由 TMR 15 分钟计量定账",
            "资金流闭环清分：叠加中长期差价、现货偏差、136 号文机制差价与输配/系统运行费四部分",
        ],
        "source": "发改价格〔2023〕526 号、发改价格〔2025〕136 号、发改能源规〔2023〕1217 号",
        "relatedTerms": ["frequency-balance", "d5000-tmr", "doc-136", "system-operating-fee", "three-part-settlement"],
    },
    # --- C. Lesson 02 Conceptual Diagrams (3) ---
    {
        "id": "diag-06",
        "relPath": "02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/04_concept_scuc_sced_system_arch.png",
        "title": "现货出清核心引擎（SCUC → RUC → SCED → AC N-1）闭环系统架构图",
        "shortTitle": "SCUC/SCED 闭环引擎架构图",
        "category": "系统与架构图",
        "categoryKey": "architecture",
        "scope": "第 02 课",
        "scopeKey": "lesson-02",
        "lessonId": "lesson-02",
        "stage": "stage2",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "工程级拆解四大边界输入流如何驱动 SCUC（MILP）→ RUC → SCED（LP）→ AC N-1 越限回写与定价运行。",
        "highlights": [
            "两步求解逻辑：SCUC（MILP）锁定离散启停组合 u*，再冻结整数变量运行 SCED（LP）出清出力 P*",
            "物理安全兜底：直流潮流出清后叠加交流潮流基态 + N-1 静态安全校核，越限约束回写重算",
            "非凸定价与补偿：Pricing Run 提取连续对偶 LMP，并对未覆盖启动/空载成本的机组发放 Uplift 补偿",
        ],
        "source": "发改能源规〔2023〕1217 号、鲁监能市场规〔2026〕27 号、广东 2022 细则、PJM Manual 11 Rev.138",
        "relatedTerms": ["scuc", "ruc", "sced", "milp", "n-1-security", "pricing-run", "uplift"],
    },
    {
        "id": "diag-07",
        "relPath": "02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/05_concept_lmp_anatomy_structure.png",
        "title": "节点边际电价（LMP）三分量解剖与阻塞传导结构图",
        "shortTitle": "LMP 三分量解剖结构图",
        "category": "机理结构图",
        "categoryKey": "structure",
        "scope": "第 02 课",
        "scopeKey": "lesson-02",
        "lessonId": "lesson-02",
        "stage": "stage2",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "可视化解剖 LMP = 能量分量 + 阻塞分量（-Σ μ·PTDF）+ 网损分量，完整展示阻塞盈余及中美疏导分叉。",
        "highlights": [
            "数学本质：能量分量对应系统平衡乘子 λ，阻塞分量对应满载线路热稳影子价 μ_l 乘 PTDF 矩阵",
            "阻塞盈余产生：受端负荷按高 LMP 购电、送端发电按低 LMP 售电，自然结余 Σ μ_l · f_l",
            "中美制度分叉：中国由交易中心独立记账并纳入不平衡资金疏导，PJM 通过 FTR 金融输电权对冲",
        ],
        "source": "PJM EPFSTF LMP & Uplift、PJM Manual 11 Sec.2、发改能源规〔2023〕1217 号第 87/93 条",
        "relatedTerms": ["lmp", "shadow-price", "ptdf", "congestion-rent", "ftr", "imbalance-fund"],
    },
    {
        "id": "diag-08",
        "relPath": "02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/06_concept_cfd_dual_track_structure.png",
        "title": "中长期差价合约（CfD）与现货偏差结算“物理交付—金融避险”双轨结构图",
        "shortTitle": "CfD 物理与金融双轨结构图",
        "category": "机理结构图",
        "categoryKey": "structure",
        "scope": "第 02 课",
        "scopeKey": "lesson-02",
        "lessonId": "lesson-02",
        "stage": "stage2",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "一图破解“签了中长期为何还要现货全电量出清”的核心困惑：物理按现货出清、金融按差价套保，四重公式严格等价。",
        "highlights": [
            "上轨物理出清：全电量 Q_RT 服从经济调度并按实时/日前现货价结算，真实发现时空边际价值",
            "下轨金融避险：中长期合同 Q_C 独立按 Q_C(P_C − P_DA) 结转差价，实现现货暴跌补差、暴涨封顶",
            "两大盈利杠杆：分时带曲线锁仓比例 + 日前/实时价差预测（同时警惕节点基差风险 Basis Risk）",
        ],
        "source": "发改能源规〔2023〕1217 号第 84/91/92 条、山西 V15.0 第 9 册、南方区域 2025 规则第 97 条",
        "relatedTerms": ["cfd", "three-part-settlement", "mid-long-term-curve", "basis-risk", "daily-clear-monthly-settle"],
    },
    # --- D. Lesson 01 Empirical Quantitative Charts (3) ---
    {
        "id": "diag-09",
        "relPath": "02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/01_capacity_vs_generation_scissors.png",
        "title": "中国发电装机十年跃迁与 2025 年“装机—电量剪刀差”实证图",
        "shortTitle": "装机—电量剪刀差实证图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 01 课",
        "scopeKey": "lesson-01",
        "lessonId": "lesson-01",
        "stage": "stage1",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "2016–2025 官方十年数据：风光装机 18.42 亿 kW（占 47.3%）实现“三连超”，但发电量仅占 21.8%。",
        "highlights": [
            "装机三连超：2025 年底风光装机超煤电、超火电总装机（39.6%）且超全国最大用电负荷",
            "−25.5 pp 剪刀差：火电以 39.6% 装机扛起 59.8% 电量与顶峰重任，但发电量十年首降 −0.7%",
            "利用小时下行：全国电厂平均利用小时数大降 312 小时至 3,119 小时",
        ],
        "source": "国家能源局《2025年全国电力统计数据》（2026-01-29）、《2025年度中国电力市场发展报告》（2026-06）",
        "relatedTerms": ["anti-peaking", "duck-curve", "capture-price", "capacity-pricing"],
    },
    {
        "id": "diag-10",
        "relPath": "02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/02_provincial_spot_price_spreads.png",
        "title": "2024–2025 七大正式运行省现货均价与山东负电价常态化演进图",
        "shortTitle": "七省现货均价与山东负电价图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 01 课",
        "scopeKey": "lesson-01",
        "lessonId": "lesson-01",
        "stage": "stage1",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "实证对比 7 个正式运行省日前/实时均价下移至 229–346 元/MWh，及山东年负电价超 1,500 小时的常态化趋势。",
        "highlights": [
            "均价中枢下探：2025 年 7 省日前 229–331 / 实时 234–346 元/MWh，整体低于省内中长期均价带",
            "山东负电价常态化：2025 年超 1,500 小时（触底 13%），2026 年拟下调出清下限至 −140 元/MWh",
            "高频化演进：山西、蒙西、浙江等 5 省市实时出清步长缩短至 5 分钟（288 次/日）",
        ],
        "source": "国家能源局《2024/2025年度中国电力市场发展报告》、证券时报/第一财经（2023–2026）",
        "relatedTerms": ["negative-price", "capture-price", "duck-curve", "doc-136"],
    },
    {
        "id": "diag-11",
        "relPath": "02_课程学习/第01课_电力现货市场底层逻辑与全景图/visuals/03_electricity_bill_waterfall.png",
        "title": "国网浙江 2025 年 7 月 10kV 工商业终端到户电价四部分拆解瀑布图",
        "shortTitle": "浙江工商业电价拆解瀑布图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 01 课",
        "scopeKey": "lesson-01",
        "lessonId": "lesson-01",
        "stage": "stage1",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "基于国网浙江 2025 年 7 月真实代理购电公告，逐分拆解电能量、线损、输配电价、系统运行费与政府性基金。",
        "highlights": [
            "法定四部分结构：市场化上网电能量 + 输配电价（线损单列）+ 系统运行费用 + 政府性基金附加",
            "系统运行费扩容：承接抽蓄容量、煤电/储能容量电费、辅助服务与 136 号文机制差价疏导",
            "峰谷价差显著：浙江夏季 10kV 大工业尖谷价差达 1.0015 元/kWh，放大用户侧与储能套利空间",
        ],
        "source": "国网浙江省电力有限公司《2025年7月代理购电工商业用户电价表》、发改价格〔2023〕526 号",
        "relatedTerms": ["grid-agency-purchase", "system-operating-fee", "doc-136", "capacity-pricing"],
    },
    # --- E. Lesson 02 Empirical & Geometric Quantitative Charts (3) ---
    {
        "id": "diag-12",
        "relPath": "02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/01_spot_timeline_scuc_sced.png",
        "title": "电力现货全周期时序闭环（D-1 → D → D+1 → M+1）与安全分区管线图",
        "shortTitle": "现货全周期时序闭环管线图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 02 课",
        "scopeKey": "lesson-02",
        "lessonId": "lesson-02",
        "stage": "stage2",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "四泳道精确对齐山东 2026、山西 V15.0、广东 22/25 及 PJM Manual 11 关闸/出清/日清月结关键时间节点。",
        "highlights": [
            "D-1 日前关闸：山东 15:00、山西 09:30、广东 13:00、PJM 11:00 EPT，关闸后启动 SCUC/RUC/SCED",
            "D 日实时滚动：15 分钟（96 点）或 5 分钟（288 点）滚动出清并经安全 I 区 AGC 秒级追踪",
            "D+1→M+1 清算：TMR 关口计量推送至交易中心，完成 D+1 日清分公示与 M+1 月度正式结算",
        ],
        "source": "1217 号文、鲁监能市场规〔2026〕27 号、晋能源规〔2024〕7 号、南方监能市场〔2025〕13 号、PJM Manual 11 Rev.138",
        "relatedTerms": ["doc-1217", "security-zones", "daily-clear-monthly-settle", "scuc", "sced", "d5000-tmr"],
    },
    {
        "id": "diag-13",
        "relPath": "02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/02_three_bus_lmp_congestion.png",
        "title": "3 节点直流潮流阻塞与 LMP 裂变几何机理（Case A / B / C 精确对偶）",
        "shortTitle": "3 节点阻塞与负 LMP 几何图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 02 课",
        "scopeKey": "lesson-02",
        "lessonId": "lesson-02",
        "stage": "stage2",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "三联小倍图精确呈现无阻塞 200、Line 1-3 阻塞裂变 [200/400/600]、Line 1-2 阻塞反调出 −300 结构性负电价。",
        "highlights": [
            "Case B 突破最高报价：全网最高报价仅 400 元/MWh，但 Bus 3 节点 LMP 飙升至 600 元/MWh（盈余 60,000）",
            "Case C 全正报价出负价：仅报 50/400 正价，因环形网反调卸载效应 Bus 1 现 −300 元/MWh（盈余 42,000）",
            "数学严格自洽：阻塞盈余恒等式误差 0.00，双边有限差分 LMP 独立校验最大误差 < 1.2e-8",
        ],
        "source": "3 节点等电抗 DC-OPF 基准模型（00_env_check_and_mini_dcopf.py & lab_scuc_sced_lmp.py）精确对偶验算",
        "relatedTerms": ["dc-opf", "ptdf", "lmp", "shadow-price", "congestion-rent", "negative-price"],
    },
    {
        "id": "diag-14",
        "relPath": "02_课程学习/第02课_现货出清核心机理_SCUC_SCED_LMP与中长期差价结算/visuals/03_cfd_three_part_settlement.png",
        "title": "中长期与现货“照付不议 + 偏差结算”四场景收益拆解瀑布矩阵",
        "shortTitle": "CfD 四场景偏差结算瀑布图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 02 课",
        "scopeKey": "lesson-02",
        "lessonId": "lesson-02",
        "stage": "stage2",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "同一 100 MW 机组在 4 种签约与申报策略下收益跨度高达 35 倍（1,000 元至 35,200 元），揭示风控与套利真相。",
        "highlights": [
            "80% 锁仓 vs 20% 裸奔：遇现货暴跌时，高比例锁仓保住 33,200 元（368.89 元/MWh），裸奔腰斩至 16,400 元",
            "日前虚高踩雷：多报日前遇实时暴涨被迫高价买回，最终实收暴跌至 1,000 元（20.00 元/MWh）",
            "精准价差套利：预判日前高于实时主动多报，在四重等价公式下净收入跃升至 35,200 元（469.33 元/MWh）",
        ],
        "source": "发改能源规〔2023〕1217 号第 91 条、山西 V15.0 第 9 册、南方区域 2025 规则第 97 条四重等价验算",
        "relatedTerms": ["cfd", "three-part-settlement", "mid-long-term-curve", "basis-risk", "etrm-newsvendor"],
    },
    # --- F. Lesson 03 Conceptual & Empirical Diagrams (6) ---
    {
        "id": "diag-15",
        "relPath": "02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/04_concept_136_cfd_policy_loop.png",
        "title": "136 号文“全面入市 + 机制差价（CfD）”制度闭环框架图",
        "shortTitle": "136 号文制度闭环框架图",
        "category": "框架与体系图",
        "categoryKey": "framework",
        "scope": "第 03 课",
        "scopeKey": "lesson-03",
        "lessonId": "lesson-03",
        "stage": "stage3",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "清晰解构 2025.6.1 新老划断、机制电量竞价、同类实时均价场外多退少补与系统运行费传导全链路。",
        "highlights": [
            "全面市场化：风光上网电量原则上全量入市，正式取消新建项目强制配储前置条件",
            "新老划断：存量衔接保障机制，增量通过分类边际竞价形成机制电价，机制电量不重复领绿证",
            "超额 Alpha 逻辑：差价锚定区域同类均价，单站实际捕获价高于同类均价的部分 100% 归场站所有",
        ],
        "source": "发改价格〔2025〕136 号、国能发新能及首批五省 136 号文实施方案",
        "relatedTerms": ["doc-136", "capture-price", "cfd", "system-operating-fee", "green-power-gec", "green-power-direct"],
    },
    {
        "id": "diag-16",
        "relPath": "02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/05_concept_bess_three_layer_stack.png",
        "title": "独立储能“三层复合收益栈 + 充放电能量与 SOC 耦合”解剖图",
        "shortTitle": "独立储能三层收益栈解剖图",
        "category": "机理结构图",
        "categoryKey": "structure",
        "scope": "第 03 课",
        "scopeKey": "lesson-03",
        "lessonId": "lesson-03",
        "stage": "stage3",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "系统剖析取消强配后独立储能如何叠加现货峰谷套利、411 号文调频/爬坡与 114 号文容量电价并受 RTE/SOC 约束。",
        "highlights": [
            "三层收益栈：现货价差能量套利 + 411 号文 AGC 二次调频/爬坡 + 114 号文电网侧独立储能容量电价",
            "物理损耗红线：单次循环套利须满足 P_dis − P_chg / η_RTE ≥ LCOS_var，受往返效率与循环寿命衰减制约",
            "2h vs 4h 分化：短时 2h 偏重调频与日内两充两放，长时 4h 在高容量折算系数下顶峰保供优势更突出",
        ],
        "source": "发改价格〔2026〕114 号、发改能源规〔2025〕411 号、IEA Batteries and Secure Energy Transitions (2024)",
        "relatedTerms": ["independent-storage", "rte", "lcos", "capacity-pricing", "ancillary-agc-kp", "ramping-service"],
    },
    {
        "id": "diag-17",
        "relPath": "02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/06_concept_vpp_baseline_market_arch.png",
        "title": "虚拟电厂 VPP“资源聚合—基线核定—多市场双通道”系统架构图",
        "shortTitle": "虚拟电厂 VPP 系统架构图",
        "category": "系统与架构图",
        "categoryKey": "architecture",
        "scope": "第 03 课",
        "scopeKey": "lesson-03",
        "lessonId": "lesson-03",
        "stage": "stage3",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "全景展示分布式光储/空调/充电桩/算力负荷聚合、客户基线负荷（CBL）反作弊核定与现货/辅助双通道接入。",
        "highlights": [
            "357 号文定位：独立市场主体，2027 年全国调节能力达 2,000 万 kW、2030 年达 5,000 万 kW",
            "核心工程痛点：客户基线负荷（CBL）精准估算与防“提前虚抬基线再压降”的套利作弊核验",
            "双通道商业化：无售电资质可参与需求响应与辅助服务，具备售电资质可全功能参与电能量现货交易",
        ],
        "source": "发改能源〔2025〕357 号《关于加快推进虚拟电厂发展的指导意见》、发改能源规〔2025〕411 号",
        "relatedTerms": ["vpp-baseline", "ancillary-agc-kp", "ramping-service", "wholesale-retail-inversion", "order-20"],
    },
    {
        "id": "diag-18",
        "relPath": "02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/01_pv_capture_136_valuation.png",
        "title": "光伏捕获电价自噬曲线、首批五省 136 号文出清价与 100 MW 光伏五情景资产估值",
        "shortTitle": "光伏自噬与 136 估值实证图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 03 课",
        "scopeKey": "lesson-03",
        "lessonId": "lesson-03",
        "stage": "stage3",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "实证量化光伏渗透率 0%→35% 引发的捕获率断崖（104.78%→25.71%），以及 100 MW 光伏五情景税前 IRR 分化。",
        "highlights": [
            "自噬效应实证：当光伏渗透率升至 35% 时，午间出现连续负电价，捕获率由 104.78% 骤降至 25.71%",
            "资产估值重塑：同一 100 MW 光伏站在 S1–S5 不同机制电量比例与交易 Alpha 下，税前 IRR 跨度 −1.19% 至 10.83%",
            "交易能力决定生死：脱离固定标杆电价时代，捕获电价预测与机制电量竞价策略成为核心护城河",
        ],
        "source": "第 03 课研究简报 Dataset #3A（lab_stage3_market_players.py 实证基准）、IEA Integrating Solar & Wind (2024)",
        "relatedTerms": ["capture-price", "doc-136", "negative-price", "duck-curve", "anti-peaking"],
    },
    {
        "id": "diag-19",
        "relPath": "02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/02_bess_lcos_revenue_stack.png",
        "title": "100 MW 独立储能（2h vs 4h）三层复合收益栈与 RTE/LCOS 敏感性实证图",
        "shortTitle": "独立储能收益栈与 LCOS 实证图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 03 课",
        "scopeKey": "lesson-03",
        "lessonId": "lesson-03",
        "stage": "stage3",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "定量拆解 100 MW 2h 与 4h 独立储能三层复合收入构成，呈现往返效率 RTE 与度电成本 LCOS 对投资回收的敏感度。",
        "highlights": [
            "单靠套利难覆盖成本：仅凭现行峰谷价差套利回收期偏长，叠加 411 调频与 114 容量电价后 IRR 显著跃升",
            "RTE 与 LCOS 敏感性：往返效率每降 5 pp 或循环折旧成本上升，直接抬高触发充放电的盈亏平衡价差门槛",
            "2h vs 4h 定位差异：结合省内峰谷时段宽度与容量折算规则选择最优配比时长",
        ],
        "source": "第 03 课研究简报 Dataset #3B（lab_stage3_market_players.py）、IEA Batteries (2024)、发改价格〔2026〕114 号",
        "relatedTerms": ["independent-storage", "rte", "lcos", "capacity-pricing", "ancillary-agc-kp"],
    },
    {
        "id": "diag-20",
        "relPath": "02_课程学习/第03课_新能源全面入市与多元主体商业逻辑/visuals/03_retailer_risk_agc_vpp_bench.png",
        "title": "售电公司批零倒挂、调频 Kp 竞价排序与 VPP 基线防作弊三联实证图",
        "shortTitle": "售电风险·调频 Kp·VPP 实证图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 03 课",
        "scopeKey": "lesson-03",
        "lessonId": "lesson-03",
        "stage": "stage3",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "三联实证直击多元主体三大高危博弈：售电批零剪刀差倒挂、调频按“报价/Kp”排序出清与 VPP 基线拉高套利识别。",
        "highlights": [
            "售电公司三大死穴：固定价零售遇批发现货暴涨导致批零倒挂、用户负荷预测偏差考核与客户违约风险",
            "AGC 调频竞争规律：排序价 = 里程报价 / 综合性能指标 Kp，储能高 Kp 带来数倍于传统煤电的折算竞价优势",
            "VPP 反作弊核验：引入多日相似负荷过滤与气温校正基线，有效识别并阻断刻意抬升响应前基线的套利行为",
        ],
        "source": "第 03 课研究简报 Dataset #3C（lab_stage3_market_players.py）、发改能源规〔2025〕411 号、发改能源〔2025〕357 号",
        "relatedTerms": ["wholesale-retail-inversion", "ancillary-agc-kp", "vpp-baseline", "grid-agency-purchase"],
    },
    # --- G. Lesson 04 Conceptual & Empirical Diagrams (6) ---
    {
        "id": "diag-21",
        "relPath": "02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/04_concept_security_zones_isolation_arch.png",
        "title": "运营侧安全 I/II/III 区物理隔离与调度—交易跨区协议转换架构图",
        "shortTitle": "安全 I/II/III 区隔离架构图",
        "category": "系统与架构图",
        "categoryKey": "architecture",
        "scope": "第 04 课",
        "scopeKey": "lesson-04",
        "lessonId": "lesson-04",
        "stage": "stage4",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "依据 27 号令深度描绘 D5000 调度一二区与交易平台三区之间的正向/反向物理隔离、纵向加密及 CIM/E 数据交换边界。",
        "highlights": [
            "硬安全红线：生产控制大区（I/II 区）与管理信息大区（III 区）之间严禁直接 TCP/IP 互联，必须经正反向物理隔离",
            "报文与模型对齐：调度侧通过 CIM/E 模型与状态估计（SE）输出实时拓扑边界，交易侧按标准化接口回传申报报文",
            "故障降级保障：隔离通道异常或出清超时时触发备用方案与历史安全策略兜底，确保物理电网 50Hz 零失控",
        ],
        "source": "国家发改委 27 号令《电力监控系统安全防护规定》、发改能源规〔2023〕1217 号、发改办体改〔2025〕394 号",
        "relatedTerms": ["security-zones", "horizontal-isolation-vertical-auth", "d5000-tmr", "cim-e-state-estimation", "n-1-security"],
    },
    {
        "id": "diag-22",
        "relPath": "02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/05_concept_tmr_metering_settlement_flow.png",
        "title": "TMR 15 分钟关口计量、5 级缺数拟合与日清月结—跨月退补数据流水线图",
        "shortTitle": "TMR 计量与结算数据流水线",
        "category": "机理结构图",
        "categoryKey": "structure",
        "scope": "第 04 课",
        "scopeKey": "lesson-04",
        "lessonId": "lesson-04",
        "stage": "stage4",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "端到端展示关口表 96 点冻结采集、主副表校验、5 级缺数拟合策略、D+1 日清分与 M+1 幂等退补结算工程闭环。",
        "highlights": [
            "数据唯一法定依据：TMR 15 分钟冻结电量经主副表比对与完整率校验后推送至交易清分中心",
            "缺数治理分层：按断采时长分级启用副表切换、同类型曲线拟合、表底反推与人工确认，避免“总量对、电费错”",
            "幂等可追溯结算：支持规则版本热插拔与跨月退补重算，保障数十万户 96 点资金账本分厘级清零",
        ],
        "source": "山东 2026 规则附录 3 计量异常处理规范、山西 V15.0 计量结算细则、发改能源规〔2023〕1217 号",
        "relatedTerms": ["d5000-tmr", "daily-clear-monthly-settle", "three-part-settlement", "imbalance-fund"],
    },
    {
        "id": "diag-23",
        "relPath": "02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/06_concept_etrm_ai_platform_arch.png",
        "title": "市场主体侧智能交易中台（ETRM + AI）四层企业级技术架构图",
        "shortTitle": "ETRM + AI 智能交易中台架构",
        "category": "系统与架构图",
        "categoryKey": "architecture",
        "scope": "第 04 课",
        "scopeKey": "lesson-04",
        "lessonId": "lesson-04",
        "stage": "stage4",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "面向发电集团/储能/售电公司 CTO 视角，构建数据底座、ETRM 运营风控、AI 预测决策与穿透式 PnL 归因四层企业中台。",
        "highlights": [
            "多源数据底座：融合 NWP 气象网格、场站 SCADA 遥测、交易中心披露边界与燃料行情，沉淀算法 Feature Store",
            "ETRM 核心中枢：统一管理资产台账、中长期分时合同、136 号文机制电量、头寸敞口 VaR 与多省规则适配器",
            "决策与归因闭环：打通预测—申报优化—受控执行—7 项穿透式 PnL 归因看板，驱动策略参数持续迭代",
        ],
        "source": "第 04 课架构设计蓝图（面向发电/储能/售电市场主体 ETRM + AI 工程实践）",
        "relatedTerms": ["etrm-newsvendor", "pnl-attribution", "probabilistic-forecast-pinball", "mpc", "doc-136"],
    },
    {
        "id": "diag-24",
        "relPath": "02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/01_d1_sla_pipeline_bottlenecks.png",
        "title": "运营侧大规模出清计算 SLA 分解与三省市场主体 D-1 关闸冲刺瓶颈诊断图",
        "shortTitle": "D-1 关闸 SLA 瓶颈诊断图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 04 课",
        "scopeKey": "lesson-04",
        "lessonId": "lesson-04",
        "stage": "stage4",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "实证分解调度侧 30 分钟日前出清与 120 秒实时滚动 SLA，并诊断山西/广东/山东三省主体 D-1 关闸冲刺违约风险。",
        "highlights": [
            "运营侧硬 SLA：日前单轮 22.5/30.0 min（SCUC MILP 占 46.7%），实时滚动 58/120 s（SCED+LPC 占 31.0%）",
            "三省主体冲刺对比：山西/广东 60m 窗口标准流水线 45m 留 +15m 裕度；山东 30m 紧窗口冷启动 45m 将违约 −15m",
            "工程解药：通过预热模型特征与增量更新（22m 预热流水线）在山东紧窗口下夺回 +8m 安全裕度",
        ],
        "source": "第 04 课研究简报 Dataset #4A（lab_stage4_etrm_pnl.py）、鲁监能市场规〔2026〕27 号、晋能源规〔2024〕7 号",
        "relatedTerms": ["scuc", "sced", "d5000-tmr", "etrm-newsvendor", "security-zones"],
    },
    {
        "id": "diag-25",
        "relPath": "02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/02_tmr_missing_data_reconciliation.png",
        "title": "96 点 TMR 关口计量缺数修复波形局部放大与 5 种算法电费失真对比图",
        "shortTitle": "TMR 缺数修复电费失真对比图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 04 课",
        "scopeKey": "lesson-04",
        "lessonId": "lesson-04",
        "stage": "stage4",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "在 100 MW 场站注入 19 点断采，直观揭露“表底等值均分虽总量零误差却造成 +4,167 元电费失真”的隐蔽陷阱。",
        "highlights": [
            "总量对 ≠ 电费对：M2 表底均分日总电量 ΔE=0.000 MWh，但因错配午间低价与晚峰高价导致电费虚增 +4,167.05 元",
            "粗暴置零代价惨重：M0 直接置零造成 −45,609.96 元巨额结算漏损；M1 简单端点线性仍偏离 +6,331.48 元",
            "工程最优解：M3 山东附录 3 同类拟合将误差压缩 99.1% 至 +36.92 元，M4 0.2S 级副表切换仅偏差 +0.23 元",
        ],
        "source": "第 04 课研究简报 Dataset #4B（lab_stage4_etrm_pnl.py 96 点实测基准）、山东 2026 规则附录 3",
        "relatedTerms": ["d5000-tmr", "daily-clear-monthly-settle", "pnl-attribution", "negative-price"],
    },
    {
        "id": "diag-26",
        "relPath": "02_课程学习/第04课_电力市场技术支持系统与智能交易中台架构/visuals/03_etrm_pnl_attribution_waterfall.png",
        "title": "100 MW 风光站 7 项穿透式 PnL 归因瀑布图与 24 时段量价结构图",
        "shortTitle": "7 项穿透式 PnL 归因瀑布图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 04 课",
        "scopeKey": "lesson-04",
        "lessonId": "lesson-04",
        "stage": "stage4",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "将 100 MW 风光站 390,237.50 元总收入 100% 穿透拆解为 7 项归因因子（残差 0.00 元），精准分离自然禀赋与交易 Alpha。",
        "highlights": [
            "0.00 元残差严密闭合：基准市场价值 + 中长期锁价 + 曲线结构 + 预测偏差 + 日前实时价差 + 136 机制差价 + 考核 = 390,237.50 元",
            "量化纯交易 Alpha：剔除天气与基准市场波动后，精准核算交易团队贡献 +76,752.50 元纯超额收益",
            "防会计黑洞反例：证明若遗漏分时曲线结构项 ③a，将产生 +11,350.00 元无法解释的归因断层",
        ],
        "source": "第 04 课研究简报 Dataset #4C（lab_stage4_etrm_pnl.py 7 项穿透归因模型）",
        "relatedTerms": ["pnl-attribution", "etrm-newsvendor", "cfd", "three-part-settlement", "doc-136"],
    },
    # --- H. Lesson 05 Conceptual & Empirical Diagrams (6) ---
    {
        "id": "diag-27",
        "relPath": "02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/04_concept_hybrid_trading_ai_arch.png",
        "title": "“气象大模型 + 物理机理代理 + AI 残差 + 运筹决策”端到端混合交易 AI 架构图",
        "shortTitle": "端到端混合交易 AI 架构图",
        "category": "系统与架构图",
        "categoryKey": "architecture",
        "scope": "第 05 课",
        "scopeKey": "lesson-05",
        "lessonId": "lesson-05",
        "stage": "stage5",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "构建电力 AI 交易四层黄金范式：多源气象大模型集合 → 竞价空间/DC-OPF 机理代理 → 概率/残差模型 → 运筹决策与四重合规护栏。",
        "highlights": [
            "超越 MAE 点预测：用气象大模型集合输出分位数/场景树，经 Pinball Loss 与 CRPS 校准不确定性分布",
            "物理+AI 混合范式：先由快速 DC-OPF 与竞价空间 S 曲线锁定物理价格骨架，再由 GBDT/ST-GNN 拟合博弈行为残差",
            "四重安全合规护栏：在自动决策输出前嵌入限价、物理安全、反串谋算法合谋审计与人工熔断复核",
        ],
        "source": "Bi et al. (2023, Nature)、Lam et al. (2023, Science)、ECMWF AIFS (2025)、国能发科技〔2025〕73 号",
        "relatedTerms": ["probabilistic-forecast-pinball", "etrm-newsvendor", "dc-opf", "pnl-attribution", "compute-power-synergy-abm"],
    },
    {
        "id": "diag-28",
        "relPath": "02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/05_concept_storage_mpc_cvar_loop.png",
        "title": "独立储能 MPC 滚动优化与 Rockafellar–Uryasev CVaR 尾部风险控制闭环系统图",
        "shortTitle": "储能 MPC + CVaR 风控闭环图",
        "category": "机理结构图",
        "categoryKey": "structure",
        "scope": "第 05 课",
        "scopeKey": "lesson-05",
        "lessonId": "lesson-05",
        "stage": "stage5",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "清晰呈现 5 步顺时针滚动 MPC 控制闭环、Rockafellar–Uryasev CVaR 线性化风险核以及多市场价值叠加边界。",
        "highlights": [
            "滚动 MPC 工程优势：每 15 分钟吸收最新实时电价与 SOC 遥测重解线性规划，天然具备抗预测漂移能力",
            "CVaR 尾险线性化：引入 Rockafellar–Uryasev 辅助变量直接嵌入 LP，不破坏凸性即可严控极端低价暴跌回撤",
            "硬安全兜底：SOC 上下限、充放电互斥、循环衰减成本与安全 III 区指令熔断全部由数学规划显式保障",
        ],
        "source": "Rockafellar & Uryasev (2000, Journal of Risk)、IEA Batteries (2024)、发改价格〔2026〕114 号、第 05 课 Dataset #5C",
        "relatedTerms": ["mpc", "cvar", "independent-storage", "rte", "lcos", "security-zones"],
    },
    {
        "id": "diag-29",
        "relPath": "02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/06_concept_15th_fyp_power_market_roadmap.png",
        "title": "“十五五”（2026–2030）全国统一电力市场五大演进维度与算电协同全景路线图",
        "shortTitle": "“十五五”统一市场与算电协同图",
        "category": "框架与体系图",
        "categoryKey": "framework",
        "scope": "第 05 课",
        "scopeKey": "lesson-05",
        "lessonId": "lesson-05",
        "stage": "stage5",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "勾勒 2025 → 2030 基本建成 → 2035 全面建成路线图，全景涵盖跨经营区交易、金融衍生品、VPP 50 GW 与算电协同（AIDC）。",
        "highlights": [
            "2030 核心里程碑：市场化交易电量占比迈向 70%、省级现货全面转正式运行、VPP 调节能力突破 5,000 万 kW",
            "五大演进支柱：现货转正提速、国网南网跨区常态化融合、多层次金融衍生品、泛化主体与捕获电价估值体系",
            "算电协同（AIDC）新蓝海：依托绿电直连与智算负荷时空可调度特性，与高比例风光午间低谷深度耦合变现",
        ],
        "source": "国办发〔2026〕4 号、发改价格〔2025〕136 号、发改能源〔2025〕357/650 号、发改办体改〔2025〕394 号、发改价格〔2026〕114 号",
        "relatedTerms": ["compute-power-synergy-abm", "green-power-direct", "vpp-baseline", "ftr", "capture-price", "order-20"],
    },
    {
        "id": "diag-30",
        "relPath": "02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/01_newsvendor_probabilistic_bidding.png",
        "title": "100 MW 风电场多源气象概率扇形带与报童模型 P25 最优分位数申报实证基准",
        "shortTitle": "报童模型 P25 概率申报实证图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 05 课",
        "scopeKey": "lesson-05",
        "lessonId": "lesson-05",
        "stage": "stage5",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "20,000 路径共源 MC 实证证明：在非对称惩罚（c_u=80 / c_o=240）下，P25 最优分位数申报比传统 P50 年增收 630.8 万元。",
        "highlights": [
            "颠覆直觉定理：当超报惩罚是欠报代价的 3 倍时，最优日前申报量绝非均值 P50，而是精确落在 τ* = 25%（P25）",
            "双重叠加红利：单 NWP P50 日收 399,451 元 → 多源 NWP + 报童 P25 跃升至 416,733 元（偏差损失大降 42.7%）",
            "凸损失全局最优：P05–P95 全扫描曲线严格在 P25 处取得全局最小期望偏差损失 23,150 元/天",
        ],
        "source": "第 05 课研究简报 Dataset #5A（lab_stage5_ai_trading_backtest.py）、Pinson et al. (2007, IEEE TPS)",
        "relatedTerms": ["probabilistic-forecast-pinball", "etrm-newsvendor", "three-part-settlement", "doc-136"],
    },
    {
        "id": "diag-31",
        "relPath": "02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/02_hybrid_price_forecast_scurve.png",
        "title": "竞价空间非线性 S 型曲线、四模型样本外误差对比与 Day 27 尖峰追踪",
        "shortTitle": "竞价空间 S 曲线与混合电价图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 05 课",
        "scopeKey": "lesson-05",
        "lessonId": "lesson-05",
        "stage": "stage5",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "30 天 720h 样本外验证揭示纯时序回归在电价尖峰/断崖前彻底失灵，而物理 S 曲线代理 + GBDT 残差误差暴降 83.8%。",
        "highlights": [
            "曲棍球杆非线性机制：竞价空间跌破煤电深调红线触发 −80 元断崖，突破气电/断面裕度瞬间拉升至 1,300 元尖峰",
            "纯时序均值塌缩：M2 纯时间 Ridge 模型 MAE 高达 200.2 元且尖峰捕获 F1 = 0.000，在 Day 27 晚峰严重漏报",
            "混合模型降维打击：M3b（物理 S 曲线 + 70 树 GBDT 残差）将 MAE 压至 32.42 元（R² 0.979，Spike F1 0.884）",
        ],
        "source": "第 05 课研究简报 Dataset #5B（lab_stage5_ai_trading_backtest.py 240h 样本外验证）、Lago et al. (2021)",
        "relatedTerms": ["net-load", "pmin-deep-peaking", "negative-price", "probabilistic-forecast-pinball", "corridor-constraint"],
    },
    {
        "id": "diag-32",
        "relPath": "02_课程学习/第05课_AI与仿真赋能电力交易实战及十五五趋势/visuals/03_storage_4policy_cvar_backtest.png",
        "title": "100 MW/200 MWh 独立储能 7 日四策略套利业绩、最差单日回撤与 Day 5 陷阱解剖",
        "shortTitle": "储能 4 策略与 CVaR 回测图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "第 05 课",
        "scopeKey": "lesson-05",
        "lessonId": "lesson-05",
        "stage": "stage5",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "168h 实证对比 TOU、MPC、随机规划+CVaR 与完美预知 Oracle，解剖 Day 5 大风崩盘中 CVaR 如何削减 95% 尾部回撤。",
        "highlights": [
            "收益捕获跃迁：固定峰谷 TOU 仅捕获 Oracle 上限 46.5%–54.1%，MPC 升至 84.6%，随机规划+CVaR 逼近 93.7%",
            "Day 5 大风陷阱防御：点预测 MPC 盲目满充至 180 MWh 导致单日亏损 −16,193 元；CVaR 主动控仓 100 MWh 将回撤压至 −759 元",
            "经济性硬门限：计入 RTE 86.49% 与 80 元/MWh 衰减成本后，触发套利价差门限约为 403.7 元/MWh",
        ],
        "source": "第 05 课研究简报 Dataset #5C（lab_stage5_ai_trading_backtest.py 168h 稀疏 LP 回测）、Rockafellar & Uryasev (2000)",
        "relatedTerms": ["mpc", "cvar", "independent-storage", "rte", "lcos"],
    },
    # --- I. Deep Research Report Diagrams (4) ---
    {
        "id": "diag-33",
        "relPath": "03_深度研究报告/电力市场推行痛点与瓶颈深度研究/visuals/01_market_scale_and_rollout.png",
        "title": "中国电力市场化规模扩张、跨省占比瓶颈与现货转正全景",
        "shortTitle": "全国市场化规模与现货转正全景",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "深度研究报告",
        "scopeKey": "report-01",
        "lessonId": None,
        "reportId": "report-01",
        "stage": "all",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "全景呈现 2016–2025 市场化电量从 1.00 万亿跃升至 6.64 万亿千瓦时（64.0%）、省间占比滞留 24% 瓶颈及 2026 年底 13 省/区域转正格局。",
        "highlights": [
            "十年跃迁：市场化交易电量由 2016 年 1.00 万亿 kWh（17.0%）扩至 2025 年 6.64 万亿 kWh（64.0%），国办发〔2026〕4 号锚定 2030 年约 70%",
            "跨省占比瓶塞：2025 年跨省跨区市场化交易电量 1.59 万亿 kWh，占总市场化比重长期徘徊 24.0% 左右，省为实体软联通亟待破局",
            "现货全面转正：29 个省级电网实现连续结算全覆盖，截至 2026-12-24 已有 13 个省级/区域现货市场（含南网五省区）转入正式运行",
        ],
        "source": "国家能源局《2025 年度中国电力市场发展报告》（2026-06）、国办发〔2026〕4 号、发改办体改〔2025〕394 号（SSOT 核验）",
        "relatedTerms": ["centralized-vs-decentralized", "corridor-constraint", "doc-1217", "order-20", "grid-agency-purchase"],
    },
    {
        "id": "diag-34",
        "relPath": "03_深度研究报告/电力市场推行痛点与瓶颈深度研究/visuals/02_cyber_physical_market_architecture.png",
        "title": "电力市场赛博-物理闭环架构与四维价值解耦机制",
        "shortTitle": "赛博-物理闭环与四维价值解耦图",
        "category": "系统与架构图",
        "categoryKey": "architecture",
        "scope": "深度研究报告",
        "scopeKey": "report-01",
        "lessonId": None,
        "reportId": "report-01",
        "stage": "all",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "系统解构 SCUC/SCED 数学引擎、LMP 对偶定价、AC N−1 校核、安全 I/II/III 区物理隔离及电能量/辅助服务/容量/绿色四维价值解耦闭环。",
        "highlights": [
            "硬核优化底座：三段式出清（SCUC MILP + SCED DC-OPF + AC N−1 校核），南网“天权”自主求解器支撑 6,000+ 节点 / 120 万变量",
            "安全与清算闭环：严守 I/II/III 区物理单向隔离与海量关口 96 点“日清月结”金融级结算，把物理潮流定律翻译为实时经济信号",
            "四维价值解耦：将电能量时空价值、411 灵活性辅助服务、114 可靠容量价值与绿电环境价值解耦定价，打破不可能三角死锁",
        ],
        "source": "发改能源规〔2023〕1217 号、发改价格〔2025〕136 号、411 号、发改价格〔2026〕114 号、国资委/南网（2025-06-30）",
        "relatedTerms": ["scuc", "sced", "lmp", "n-1-security", "security-zones", "capacity-pricing"],
    },
    {
        "id": "diag-35",
        "relPath": "03_深度研究报告/电力市场推行痛点与瓶颈深度研究/visuals/03_provincial_136_and_negative_prices.png",
        "title": "136 号文增量机制电价省际三极分化与现货负电价折价冲击",
        "shortTitle": "136 机制电价分化与负电价冲击图",
        "category": "实证数据图",
        "categoryKey": "empirical",
        "scope": "深度研究报告",
        "scopeKey": "report-01",
        "lessonId": None,
        "reportId": "report-01",
        "stage": "all",
        "isConceptual": False,
        "featuredOnDashboard": False,
        "summary": "横向对比多省 136 号文首批增量竞价机制电价的三极分化格局，并量化山东负电价突破 1,500 小时与光伏现货曲线折价 −49.5% 冲击。",
        "highlights": [
            "136 增量三极分化：2025.6.1 新老划断后，各省增量机制电价竞价在资源富集低谷区与东中部高负荷区呈现显著三极分化",
            "山东负电价常态化：由 2023 五一破冰 22h 飙升至 2024 近 1,000h、2025 突破 1,500h（地板价占 13%），2026 年 1–8 月近 1,200h",
            "光伏自噬剪刀差：2026 年 1–9 月山东光伏现货年化曲线折价高达 −49.5%，同期风电因夜间反调峰录得 +2.6% 曲线溢价",
        ],
        "source": "联合资信（2026-12-02）、证券时报/第一财经（2026-09-14）、中国能源新闻网（2025-11-10）及各省 136 号文实施方案",
        "relatedTerms": ["doc-136", "negative-price", "capture-price", "duck-curve", "cfd", "pmin-deep-peaking"],
    },
    {
        "id": "diag-36",
        "relPath": "03_深度研究报告/电力市场推行痛点与瓶颈深度研究/visuals/04_bottleneck_causal_system.png",
        "title": "中国电力市场推行四层瓶颈因果链与负向投资反馈闭环",
        "shortTitle": "四层瓶颈因果链与负反馈闭环图",
        "category": "机理结构图",
        "categoryKey": "structure",
        "scope": "深度研究报告",
        "scopeKey": "report-01",
        "lessonId": None,
        "reportId": "report-01",
        "stage": "all",
        "isConceptual": True,
        "featuredOnDashboard": False,
        "summary": "厘清体制空间壁垒、136 过渡期踩踏、物理网源“四可”短板与金融衍生品缺位（售电批零倒挂）四重瓶颈如何咬合放大并传导至投资收缩。",
        "highlights": [
            "体制与过渡期共振：省际壁垒、双轨交叉补贴与系统运行费疏导压力，叠加 136 号文过渡期竞价踩踏导致新能源收益率重构",
            "物理工程硬短板：5.3 亿 kW 分布式光伏“四可”滞后、特高压外送受阻与长时调节缺口反复触发午间负电价与晚峰爬坡紧平衡",
            "治理与衍生品缺位：规则高频迭代（山西至 V15.0）叠加场内电价期货/FTR 缺位，直接引爆 2026 售电批零倒挂行业洗牌",
        ],
        "source": "国家能源局（2025–2026 报告与统计）、全国新能源消纳监测预警中心、清华大学电机系、发改能源规〔2026〕1741 号",
        "relatedTerms": ["wholesale-retail-inversion", "system-operating-fee", "ftr", "market-power-rsi-tps", "vpp-baseline", "imbalance-fund"],
    },
]


def build_diagrams() -> List[Dict[str, Any]]:
    diagrams: List[Dict[str, Any]] = []
    for spec in DIAGRAM_REGISTRY:
        fp = WORKSPACE_ROOT / spec["relPath"]
        if not fp.exists():
            continue
        w, h = get_png_dimensions(fp)
        item = dict(spec)
        item["fileName"] = fp.name
        item["sizeBytes"] = fp.stat().st_size
        item["sizeText"] = format_size(fp.stat().st_size)
        item["width"] = w
        item["height"] = h
        diagrams.append(item)
    return diagrams

LESSON_BLUEPRINTS = [
    {
        "num": 1,
        "code": "第 01 课",
        "stage": "stage1",
        "defaultTitle": "电力现货市场底层逻辑与全景图",
        "subtitle": "物理铁律、风光剪刀差、鸭子曲线与负电价、浙江官方终端账单拆解与五大市场三流图谱",
        "simulators": [
            {"name": "鸭子曲线与负电价推演器", "desc": "动态调节光伏渗透率、煤电最小出力与储能规模，实时观察净负荷爬坡与出清价跃迁"},
            {"name": "工商业终端账单与 136 号文算账器", "desc": "基于国网浙江官方电价表，拆解四部分到户电价并测算 136 号文机制差价结算"},
            {"name": "一度光伏电的“三流”交互图谱", "desc": "对照物理流（KCL/KVL）、合同流与资金流，透视五大市场分工与一二三区协同"},
        ],
    },
    {
        "num": 2,
        "code": "第 02 课",
        "stage": "stage2",
        "defaultTitle": "现货出清核心机理：SCUC / SCED / LMP 与中长期差价结算",
        "subtitle": "集中式 vs 分散式、D-1→M+1 全周期、MILP/LP 数学穿透、3 节点 PTDF 阻塞与负 LMP 裂变、CfD 双结算恒等式",
        "simulators": [
            {"name": "3 节点环网 DC-OPF 与 LMP 实时求解器", "desc": "纯前端两阶段单纯形求解：一键切换 Case A/B/C 与参考节点，观测阻塞影子价与局部结构性负电价"},
            {"name": "6 时段 SCUC 启停、Uplift 与煤电负报价推演", "desc": "动态展示 3 机组启停甘特图与 Make-Whole Uplift（11,600 元），并核算 300 MW 煤电 −1,115 元/MWh 临界价"},
            {"name": "中长期 CfD 四场景三部偏差结算沙盘", "desc": "实时对照三部偏差与全电量双 CfD 瀑布图，验证四情景总收入恒等误差 0.00 元与节点基差风险"},
        ],
    },
    {
        "num": 3,
        "code": "第 03 课",
        "stage": "stage3",
        "defaultTitle": "新能源全面入市（136 号文）与多元市场主体盈利闭环",
        "subtitle": "存量/增量机制电价、捕获电价自噬、煤电与独立储能容量电价、售电批零倒挂、VPP 基线与 411 号文调频 Kp",
        "simulators": [
            {"name": "光伏 136 号文五情景估值与自噬推演", "desc": "调节光伏渗透率与机制电量比例，实测捕获率 104.78%→25.71% 与 S1–S5 税前 IRR 分化"},
            {"name": "独立储能三层复合收益栈（2h vs 4h）", "desc": "叠加现货套利 + 411 调频 + 114 容量电价，动态求解 RTE 与 LCOS 盈亏平衡价差"},
            {"name": "售电公司批零倒挂压力测试沙盘", "desc": "模拟固定价/联动/分成套餐在现货尖峰暴涨与负荷偏差考核下的盈亏剪刀差"},
            {"name": "AGC 调频 Kp 排序与 VPP 基线防作弊", "desc": "体验折算报价 = 里程价 / Kp 竞价优势与 VPP 客户基线负荷（CBL）反虚抬核验"},
        ],
    },
    {
        "num": 4,
        "code": "第 04 课",
        "stage": "stage4",
        "defaultTitle": "技术支持系统边界与智能电力交易中台（ETRM + AI）架构",
        "subtitle": "27 号令一二三区物理隔离、D-1 关闸 SLA 瓶颈、96 点 TMR 缺数修复与 7 项穿透式 PnL 归因闭环",
        "simulators": [
            {"name": "三省主体 D-1 关闸 SLA 冲刺诊断器", "desc": "对比山西/广东 60m 与山东 30m 紧窗口，模拟披露延迟与模型预热策略对违约红线的影响"},
            {"name": "96 点 TMR 缺数 5 级修复对账台", "desc": "注入 19 点断采，对比 M0 置零 / M2 表底均分 (+4,167 元失真) / M3 山东附录 3 (+36.92 元)"},
            {"name": "100 MW 场站 7 项穿透式 PnL 归因瀑布", "desc": "严格闭合 390,237.50 元总收入（残差 0.00 元），分离自然市场价值与 +76,752.50 元纯交易 Alpha"},
        ],
    },
    {
        "num": 5,
        "code": "第 05 课",
        "stage": "stage5",
        "defaultTitle": "AI + 仿真赋能电力交易实战与“十五五”趋势前瞻",
        "subtitle": "多源气象概率预测 + 报童 P25、竞价空间 S 曲线 + 70 树 GBDT、储能 4 策略 CVaR 回测与算电协同（AIDC）",
        "simulators": [
            {"name": "多源气象概率扇形带 + 报童 P25 申报", "desc": "调参非对称惩罚 c_u/c_o 求解最优分位数 τ*，验证 P50→P25 偏差损失直降 42.7%"},
            {"name": "竞价空间 S 曲线与混合电价预测沙盘", "desc": "对比纯时间 Ridge (MAE 200.2) 与物理 S 曲线 + GBDT 残差 (MAE 32.42) 及 Day 27 尖峰追踪"},
            {"name": "100 MW 储能 4 策略与 CVaR 尾险回测", "desc": "对比 TOU / MPC / 随机规划+CVaR (93.7%) / Oracle 及 Day 5 大风崩盘 SoC 控仓防御"},
        ],
    },
]


def detect_lesson_folder(lesson_num: int) -> Optional[Path]:
    lessons_root = WORKSPACE_ROOT / "02_课程学习"
    if not lessons_root.exists():
        return None
    pat = re.compile(rf"^第0?{lesson_num}课")
    for child in sorted(lessons_root.iterdir()):
        if child.is_dir() and pat.match(child.name):
            return child
    return None


def extract_html_title(html_path: Path) -> str:
    try:
        head = html_path.read_text(encoding="utf-8", errors="ignore")[:4000]
        m = re.search(r"<title>(.*?)</title>", head, re.S | re.I)
        if m:
            return re.sub(r"\s+", " ", m.group(1)).strip()
    except Exception:
        pass
    return ""


def build_lessons() -> List[Dict[str, Any]]:
    lessons: List[Dict[str, Any]] = []
    for bp in LESSON_BLUEPRINTS:
        num = bp["num"]
        folder = detect_lesson_folder(num)
        index_html = (folder / "index.html") if folder else None
        is_ready = bool(index_html and index_html.exists() and index_html.stat().st_size > 1000)

        if is_ready and folder and index_html:
            status = "ready"
            status_label = "已上线"
            html_title = extract_html_title(index_html)
            # Clean title if it has suffix
            clean_title = html_title.split("｜")[0].split("|")[0].strip() if html_title else bp["defaultTitle"]
            clean_title = re.sub(rf"^第\s*0?{num}\s*课[：:\s]*", "", clean_title).strip() or bp["defaultTitle"]

            # Discover notes MD, research_brief MD, visuals, lab scripts
            notes_file = None
            for cand in sorted(folder.glob("*.md")):
                if "notes" in cand.name.lower() or "讲义" in cand.name or "笔记" in cand.name:
                    notes_file = cand
                    break
            brief_file = folder / "research_brief.md"
            if not brief_file.exists():
                brief_file = None

            notes_text = notes_file.read_text(encoding="utf-8") if notes_file else None
            # Auto-extract markdown image captions from notes_text for any visuals
            auto_captions: Dict[str, str] = {}
            if notes_text:
                for m_img in re.finditer(r"!\[([^\]]+)\]\((?:[^)]*/)?([^/)\\]+\.png)\)", notes_text):
                    auto_captions[m_img.group(2).strip()] = m_img.group(1).strip()

            visuals: List[Dict[str, str]] = []
            vis_dir = folder / "visuals"
            if vis_dir.exists():
                for img in sorted(vis_dir.glob("*.png")):
                    caption = (
                        VISUAL_CAPTION_MAP.get(img.name)
                        or auto_captions.get(img.name)
                        or img.stem.replace("_", " ").strip()
                    )
                    visuals.append({
                        "fileName": img.name,
                        "caption": caption,
                        "relPath": rel_posix(img),
                    })

            lab_scripts = [rel_posix(p) for p in sorted(folder.glob("*.py")) if not p.name.startswith("_")]

            lessons.append({
                "id": f"lesson-{num:02d}",
                "num": num,
                "code": bp["code"],
                "stage": bp["stage"],
                "title": clean_title,
                "fullHtmlTitle": html_title or f"{bp['code']}：{clean_title}",
                "subtitle": bp["subtitle"],
                "status": status,
                "statusLabel": status_label,
                "folderName": folder.name,
                "indexPath": rel_posix(index_html),
                "indexSizeText": format_size(index_html.stat().st_size),
                "notesPath": rel_posix(notes_file) if notes_file else None,
                "notesBaseDir": rel_posix(notes_file.parent) if notes_file else None,
                "notesContent": notes_text,
                "briefPath": rel_posix(brief_file) if brief_file else None,
                "briefBaseDir": rel_posix(brief_file.parent) if brief_file else None,
                "briefContent": brief_file.read_text(encoding="utf-8") if brief_file else None,
                "visuals": visuals,
                "labScripts": lab_scripts,
                "simulators": bp["simulators"],
            })
        elif sp.name == "lab_stage3_market_players.py":
            title = "第 03 课零依赖仿真：136 号文光伏估值 / 独立储能收益栈 / 售电与 VPP"
            subtitle = "Python 3 标准库零依赖，完整复现并断言校验第 03 课四大主体财务闭环（误差 < 1e-6）"
            stage = "stage3"
            tags = ["136 号文", "捕获电价", "独立储能 LCOS", "AGC Kp", "VPP 基线", "零依赖 PASS"]
            benchmarks = [
                {"case": "Part 1 · 100 MW 光伏自噬与五情景 IRR", "result": "0%→35% 渗透率捕获率 104.78%→25.71%；S1–S5 税前 IRR 10.76% / 1.81% / 10.83% / −1.19% / 4.21%"},
                {"case": "Part 2 · 100 MW 独立储能（2h vs 4h）", "result": "套利 + 411 调频 + 114 容量电价三层收益栈与 RTE/LCOS 盈亏平衡价差测算"},
                {"case": "Part 3 · 售电批零压力 / AGC Kp / VPP 基线", "result": "量化固定价套餐现货暴涨倒挂敞口、调频 Kp 排序出清与 VPP 防基线虚抬核验"},
            ]
        elif sp.name == "lab_stage4_etrm_pnl.py":
            title = "第 04 课工程仿真：96 点 TMR 缺数修复 / D-1 关闸 SLA / 7 项 PnL 归因"
            subtitle = "Python 3 标准库零依赖，复现并断言校验运营侧出清 SLA、TMR 对账与 ETRM 归因（残差 0.00 元）"
            stage = "stage4"
            tags = ["安全分区", "D-1 SLA", "TMR 96 点拟合", "7 项 PnL 归因", "零依赖 PASS"]
            benchmarks = [
                {"case": "Part 1 · 96 点 TMR 19 点断采 5 级修复", "result": "真值 1,050 MWh / 247,231.23 元；M2 表底均分 ΔE=0 仍失真 +4,167.05 元，M3 拟合降至 +36.92 元 (−99.1%)"},
                {"case": "Part 2 · 运营侧与三省主体 D-1 关闸 SLA", "result": "运营侧 22.5/30 min & 58/120 s；山东 30m 窗口冷启动 −15m 违约，预热方案留 +8m 裕度"},
                {"case": "Part 3 · 100 MW 风光站 7 项穿透式 PnL", "result": "7 项合计精确闭合 390,237.50 元（371.65 元/MWh，残差 0.00），纯交易 Alpha +76,752.50 元"},
            ]
        elif sp.name == "lab_stage5_ai_trading_backtest.py":
            title = "第 05 课收官回测：报童 P25 / 物理+GBDT 电价 / 储能 4 策略 CVaR"
            subtitle = "100% 零外部依赖纯 Python 3（内置 70 树 GBDT 与稀疏单纯形 LP），全量断言 Exit Code 0"
            stage = "stage5"
            tags = ["报童模型 P25", "70 树 GBDT", "MPC", "CVaR 随机规划", "零依赖 PASS"]
            benchmarks = [
                {"case": "Part 1 · 100 MW 风电多源气象 + 报童 P25", "result": "20,000 路径共源 MC：单 NWP P50 399,492 → 多 NWP P25 416,713 元/天，偏差损失直降 42.7%"},
                {"case": "Part 2 · 720h 竞价空间 S 曲线 + 混合电价", "result": "纯时间 Ridge MAE 200.20 (F1 0.000) → 物理代理+70 树 GBDT MAE 32.42 (−83.8%, R² 0.979, F1 0.884)"},
                {"case": "Part 3 · 100 MW 储能 7 日 4 策略 + CVaR", "result": "TOU 54.1% / MPC 84.6% / 随机规划+CVaR 93.7% / Oracle 100%，Day 5 崩盘最差单日回撤压降 95%+"},
            ]
        else:
            status = "building" if num == 2 else "planned"
            status_label = "制作中 · 即将上线" if num == 2 else "规划中"
            lessons.append({
                "id": f"lesson-{num:02d}",
                "num": num,
                "code": bp["code"],
                "stage": bp["stage"],
                "title": bp["defaultTitle"],
                "fullHtmlTitle": f"{bp['code']}：{bp['defaultTitle']}",
                "subtitle": bp["subtitle"],
                "status": status,
                "statusLabel": status_label,
                "folderName": folder.name if folder else None,
                "indexPath": None,
                "indexSizeText": None,
                "notesPath": None,
                "notesBaseDir": None,
                "notesContent": None,
                "briefPath": None,
                "briefBaseDir": None,
                "briefContent": None,
                "visuals": [],
                "labScripts": [],
                "simulators": bp["simulators"],
            })

    return lessons


# ---------------------------------------------------------------------------
# 5. Curriculum & 114-Item Checklist Parser (`00_学习计划与清单.md`)
# ---------------------------------------------------------------------------

def build_curriculum() -> Dict[str, Any]:
    plan_path = WORKSPACE_ROOT / "00_学习计划与清单.md"
    text = plan_path.read_text(encoding="utf-8")
    tables = parse_md_tables(text)

    # Overview table -> stage metadata
    stage_meta: Dict[int, Dict[str, str]] = {}
    if len(tables) >= 1:
        for row in tables[0]:
            st_raw = clean_cell(re.sub(r"\*\*", "", row.get("阶段", "")))
            m = re.search(r"Stage\s*([1-5])[：:\s]*(.*)", st_raw)
            if m:
                snum = int(m.group(1))
                stage_meta[snum] = {
                    "shortTitle": m.group(2).strip(),
                    "period": clean_cell(row.get("建议周期", "")),
                    "hours": clean_cell(row.get("预计投入", "")),
                    "goal": clean_cell(row.get("核心目标", "")),
                    "deliverable": clean_cell(row.get("核心交付 / 验收产物", "")),
                }

    # Anchors table -> 3 Role Identities mapping
    anchors: List[Dict[str, str]] = []
    role_keys = ["grid-sim", "power-it", "ai-quant"]
    role_names = ["电网仿真工程师", "电力信息化架构师", "AI 交易算法工程师"]
    role_short = ["SCUC/SCED · PTDF 阻塞 · LMP 对偶", "一二三区隔离 · TMR 结算 · ETRM 中台", "概率预测 · 电价预测 · 随机优化/MPC"]
    if len(tables) >= 2:
        for idx, row in enumerate(tables[1][:3]):
            anchors.append({
                "roleKey": role_keys[idx],
                "roleName": role_names[idx],
                "shortTag": role_short[idx],
                "base": clean_cell(re.sub(r"\*\*", "", row.get("既有技术底座", ""))),
                "mapping": clean_cell(re.sub(r"\*\*", "", row.get("电力市场核心映射", ""))),
                "isomorphism": clean_cell(re.sub(r"\*\*", "", row.get("本质同构与迁移捷径", ""))),
                "application": clean_cell(re.sub(r"\*\*", "", row.get("潜在落地方向", ""))),
            })

    # Parse Stages & all checkbox items
    stages: List[Dict[str, Any]] = []
    stage_sections = re.split(r"(?=^### Stage [1-5])", text, flags=re.MULTILINE)
    chk_counter = 0

    for sec in stage_sections:
        header_m = re.match(r"^### Stage ([1-5])（([^）]+)）[：:]\s*(.+)$", sec.strip().splitlines()[0])
        if not header_m:
            continue
        snum = int(header_m.group(1))
        period_hdr = header_m.group(2).strip()
        full_title = header_m.group(3).strip()

        # Stop before section 四 if last stage
        sec_clean = re.split(r"^## 四、", sec, flags=re.MULTILINE)[0]

        goal_m = re.search(r">\s*\*\*阶段目标\*\*[：:]\s*(.+)", sec_clean)
        stage_goal = goal_m.group(1).strip() if goal_m else stage_meta.get(snum, {}).get("goal", "")

        current_subsection = "核心学习清单"
        items: List[Dict[str, Any]] = []
        current_group_title = ""

        for raw_line in sec_clean.splitlines():
            h4 = re.match(r"^####\s+(.+)$", raw_line.strip())
            if h4:
                current_subsection = h4.group(1).strip()
                current_group_title = ""
                continue

            cb = re.match(r"^(\s*)-\s+\[([ xX])\]\s+(.+)$", raw_line)
            if cb:
                chk_counter += 1
                indent = len(cb.group(1))
                checked_in_md = cb.group(2).lower() == "x"
                label = cb.group(3).strip()
                is_parent = indent == 0
                if is_parent:
                    current_group_title = re.sub(r"\*\*", "", label)
                items.append({
                    "id": f"chk-{chk_counter:03d}",
                    "stage": f"stage{snum}",
                    "subsection": current_subsection,
                    "level": 0 if is_parent else 1,
                    "group": current_group_title,
                    "text": label,
                    "defaultChecked": checked_in_md,
                })

        meta_row = stage_meta.get(snum, {})
        stages.append({
            "id": f"stage{snum}",
            "num": snum,
            "code": f"Stage {snum}",
            "title": full_title,
            "shortTitle": meta_row.get("shortTitle", full_title),
            "period": meta_row.get("period", period_hdr),
            "hours": meta_row.get("hours", ""),
            "goal": stage_goal,
            "deliverable": meta_row.get("deliverable", ""),
            "itemCount": len(items),
            "items": items,
        })

    return {
        "sourcePath": "00_学习计划与清单.md",
        "totalItems": chk_counter,
        "anchors": anchors,
        "stages": stages,
        "rawContent": text,
    }


# ---------------------------------------------------------------------------
# 6. Policy Milestones (2023–2026 verified)
# ---------------------------------------------------------------------------

def build_milestones(policies: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    by_tag = {p["codeTag"]: p["id"] for p in policies if p.get("codeTag")}
    return [
        {
            "date": "2023-09",
            "docNumber": "发改能源规〔2023〕1217 号",
            "title": "《电力现货市场基本规则（试行）》",
            "impact": "确立集中式现货出清、安全校核、节点/分区定价与结算基本框架。",
            "policyId": by_tag.get("1217"),
            "stage": "stage2",
        },
        {
            "date": "2023-11",
            "docNumber": "发改价格〔2023〕1501 号",
            "title": "煤电容量电价机制建立",
            "impact": "公用煤电转向两部制，2024–2025 回收 30%–50% 固定成本，2026 起 ≥50%。",
            "policyId": by_tag.get("1501"),
            "stage": "stage3",
        },
        {
            "date": "2024-04",
            "docNumber": "国家发改委令 2024 年第 20 号",
            "title": "《电力市场运行基本规则》升级",
            "impact": "电力市场“母法”焕新，正式纳入独立储能、虚拟电厂与负荷聚合商。",
            "policyId": by_tag.get("20"),
            "stage": "stage1",
        },
        {
            "date": "2025-01",
            "docNumber": "发改价格〔2025〕136 号",
            "title": "新能源上网电价全面市场化改革",
            "impact": "风光原则上全面入市、取消强制配储，以 2025.6.1 划断建机制差价结算。",
            "policyId": by_tag.get("136"),
            "stage": "stage3",
        },
        {
            "date": "2025-03",
            "docNumber": "发改能源〔2025〕357 号",
            "title": "加快推进虚拟电厂发展指导意见",
            "impact": "首份国家 VPP 专项政策，明确 2027 年 2000 万 kW / 2030 年 5000 万 kW 调节目标。",
            "policyId": by_tag.get("357"),
            "stage": "stage3",
        },
        {
            "date": "2025-04",
            "docNumber": "发改办体改〔2025〕394 号",
            "title": "全面加快电力现货市场建设通知",
            "impact": "敲定 2025 年底全国现货基本全覆盖及第三方技术支持系统校验硬指标。",
            "policyId": by_tag.get("394"),
            "stage": "stage5",
        },
        {
            "date": "2025-04",
            "docNumber": "发改能源规〔2025〕411 号",
            "title": "《电力辅助服务市场基本规则》",
            "impact": "调峰融入现货不再重复设市，推动调频/备用/爬坡费用向用户侧公平疏导。",
            "policyId": by_tag.get("411"),
            "stage": "stage3",
        },
        {
            "date": "2026-01",
            "docNumber": "发改价格〔2026〕114 号",
            "title": "完善发电侧容量电价机制（含独立储能）",
            "impact": "落实煤电容量电价 ≥50%（≥165 元/kW·年），首次在国家层面建立电网侧独立储能容量电价。",
            "policyId": None,
            "externalUrl": "https://www.ndrc.gov.cn/xxgk/zcfb/tz/202601/t20260130_1403524.html",
            "stage": "stage3",
        },
    ]


# ---------------------------------------------------------------------------
# 6B. Deep Research Reports Scanner (`03_深度研究报告/`)
# ---------------------------------------------------------------------------

REPORT_NOTE_META = {
    "01_drivers_and_painpoints.md": {
        "trackCode": "赛道 01",
        "shortTitle": "底层动因、七大痛点与工程本质",
        "badge": "动因与工程",
        "badgeClass": "badge-blue",
        "summary": "系统剖析国家与电网推行电力市场的双重必然性、风光剪刀差与七大结构性痛点，以及 SCUC/SCED/LMP/I-II-III 区赛博-物理工程底座。",
    },
    "02_rollout_and_stakeholders.md": {
        "trackCode": "赛道 02",
        "shortTitle": "全国推进全景与五类主体核心关注点",
        "badge": "进展与博弈",
        "badgeClass": "badge-indigo",
        "summary": "梳理 29 省现货连续结算与 13 省/区域转正全景、136 号文省际三极分化，深度拆解发电/用户与售电/新型主体/电网/监管五方真实诉求。",
    },
    "03_bottlenecks_and_risks.md": {
        "trackCode": "赛道 03",
        "shortTitle": "四重深层瓶颈、现实卡点与风险解剖",
        "badge": "瓶颈与风险",
        "badgeClass": "badge-amber",
        "summary": "深挖省间壁垒与双轨交叉补贴、136 过渡期竞价踩踏、分布式“四可”与长时调节短板，以及衍生品缺位引爆的 2026 售电批零倒挂大洗牌。",
    },
    "04_verified_fact_sheet.md": {
        "trackCode": "SSOT 真源",
        "shortTitle": "独立事实核查与口径审计手册（C1–C13）",
        "badge": "事实真源 SSOT",
        "badgeClass": "badge-emerald",
        "summary": "全篇唯一口径准绳（Single Source of Truth）：逐项裁定 13 项跨赛道口径冲突与精度差异，实行 Tier 1/2/3 三级证据显性分层审计。",
    },
}


def build_reports(diagrams: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    reports_root = WORKSPACE_ROOT / "03_深度研究报告"
    if not reports_root.exists():
        return []

    diag_by_rel = {d["relPath"]: d for d in diagrams}
    reports: List[Dict[str, Any]] = []

    for idx, folder in enumerate(sorted(reports_root.iterdir()), start=1):
        if not folder.is_dir() or folder.name.startswith("."):
            continue
        html_file = folder / "report.html"
        md_file = folder / "report.md"
        if not html_file.exists() and not md_file.exists():
            continue

        report_id = f"report-{idx:02d}"
        md_text = md_file.read_text(encoding="utf-8") if md_file.exists() else ""
        h1_match = re.search(r"^#\s+(.+)$", md_text, re.MULTILINE)
        title = h1_match.group(1).strip() if h1_match else folder.name

        # Extract executive summary paragraph from report.md
        summary = ""
        sum_m = re.search(r"##\s*执行摘要[^\n]*\n+(.+?)(?=\n\n|\n---|\n##)", md_text, re.S)
        if sum_m:
            summary = re.sub(r"\*\*|\*|\[([^\]]+)\]\([^)]+\)", lambda m: m.group(1) or "", sum_m.group(1))
            summary = re.sub(r"\s+", " ", summary).strip()

        # Count chapters (第X章) and citation links
        chapter_count = len(re.findall(r"^##\s+第[一二三四五六七八九十\d]+章", md_text, re.MULTILINE)) or 7
        citation_count = len(re.findall(r"\[[^\]]+\]\(https?://[^)]+\)", md_text))

        # Discover notes/*.md
        notes: List[Dict[str, Any]] = []
        notes_dir = folder / "notes"
        if notes_dir.exists():
            for n_idx, n_file in enumerate(sorted(notes_dir.glob("*.md")), start=1):
                n_text = n_file.read_text(encoding="utf-8")
                n_h1 = re.search(r"^#\s+(.+)$", n_text, re.MULTILINE)
                meta = REPORT_NOTE_META.get(n_file.name, {})
                n_links = len(re.findall(r"\[[^\]]+\]\([^)]+\)", n_text))
                notes.append({
                    "id": f"{report_id}-note-{n_idx:02d}",
                    "fileName": n_file.name,
                    "trackCode": meta.get("trackCode", f"底稿 {n_idx:02d}"),
                    "title": n_h1.group(1).strip() if n_h1 else n_file.stem,
                    "shortTitle": meta.get("shortTitle", n_file.stem),
                    "badge": meta.get("badge", "研究底稿"),
                    "badgeClass": meta.get("badgeClass", "badge-slate"),
                    "summary": meta.get("summary", ""),
                    "relPath": rel_posix(n_file),
                    "baseDir": rel_posix(n_file.parent),
                    "wordCount": len(re.sub(r"\s+", "", n_text)),
                    "sizeText": format_size(n_file.stat().st_size),
                    "linkCount": n_links,
                    "content": n_text,
                })

        # Discover visuals/*.png linked to diagrams catalog
        visuals: List[Dict[str, Any]] = []
        vis_dir = folder / "visuals"
        if vis_dir.exists():
            for img in sorted(vis_dir.glob("*.png")):
                rel_p = rel_posix(img)
                d_ref = diag_by_rel.get(rel_p)
                w, h = get_png_dimensions(img)
                visuals.append({
                    "fileName": img.name,
                    "diagramId": d_ref["id"] if d_ref else None,
                    "title": d_ref["title"] if d_ref else img.stem,
                    "shortTitle": d_ref["shortTitle"] if d_ref else img.stem,
                    "category": d_ref["category"] if d_ref else "研究图谱",
                    "categoryKey": d_ref["categoryKey"] if d_ref else "empirical",
                    "summary": d_ref["summary"] if d_ref else "",
                    "source": d_ref["source"] if d_ref else "",
                    "relPath": rel_p,
                    "width": w,
                    "height": h,
                    "sizeText": format_size(img.stat().st_size),
                })

        # Count SSOT items (C1..C13) in 04_verified_fact_sheet.md if present
        ssot_count = 13
        for nt in notes:
            if "verified_fact_sheet" in nt["fileName"]:
                found_cs = set(re.findall(r"\*\*C(\d+)\*\*", nt["content"]))
                if found_cs:
                    ssot_count = len(found_cs)

        reports.append({
            "id": report_id,
            "code": f"专题研报 {idx:02d}",
            "folderName": folder.name,
            "title": title,
            "subtitle": "为什么全国全力推进电力市场？硬核赛博-物理工程本质、五类主体真实关注点与四重深层瓶颈全景解剖",
            "benchmarkDate": "2026-12-26",
            "chapterCount": chapter_count,
            "visualCount": len(visuals),
            "citationCount": citation_count,
            "ssotCount": ssot_count,
            "statsLine": f"{chapter_count} 章 · {len(visuals)} 图 · {citation_count} 条一手引用 · {ssot_count} 项 SSOT 裁定",
            "summary": summary,
            "htmlPath": rel_posix(html_file) if html_file.exists() else None,
            "htmlSizeText": format_size(html_file.stat().st_size) if html_file.exists() else None,
            "mdPath": rel_posix(md_file) if md_file.exists() else None,
            "mdBaseDir": rel_posix(md_file.parent) if md_file.exists() else None,
            "mdWordCount": len(re.sub(r"\s+", "", md_text)),
            "mdContent": md_text,
            "notes": notes,
            "visuals": visuals,
        })

    return reports


# ---------------------------------------------------------------------------
# Main Build
# ---------------------------------------------------------------------------

def main() -> None:
    policies = build_policies()
    literature, textbook_map = build_literature()
    scripts = build_scripts()
    lessons = build_lessons()
    curriculum = build_curriculum()
    milestones = build_milestones(policies)
    diagrams = build_diagrams()
    reports = build_reports(diagrams)

    policy_pdfs = [p for p in policies if p["format"] == "pdf"]
    policy_mds = [p for p in policies if p["format"] == "md"]
    lit_pdfs = [l for l in literature if l["format"] == "pdf"]
    lit_guides = [l for l in literature if l["format"] == "md"]

    policy_pdf_pages = sum(p["pages"] or 0 for p in policy_pdfs)
    lit_pdf_pages = sum(l["pages"] or 0 for l in lit_pdfs)
    total_pdf_count = len(policy_pdfs) + len(lit_pdfs)
    total_pdf_pages = policy_pdf_pages + lit_pdf_pages
    total_pdf_bytes = sum(p["sizeBytes"] for p in policy_pdfs) + sum(l["sizeBytes"] for l in lit_pdfs)

    lessons_ready = [ls for ls in lessons if ls["status"] == "ready"]
    diag_conceptual = sum(1 for d in diagrams if d.get("isConceptual"))
    diag_empirical = len(diagrams) - diag_conceptual

    catalog: Dict[str, Any] = {
        "meta": {
            "systemCode": "PMS·LAB",
            "systemName": "新能源电力现货市场与交易研学系统",
            "version": "3.1.0",
            "generatedAt": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "workspaceName": WORKSPACE_ROOT.name,
            "offlineReady": True,
        },
        "stats": {
            "policyTotal": len(policies),
            "policyNationalCount": sum(1 for p in policies if p["categoryKey"] == "national"),
            "policyProvincialCount": sum(1 for p in policies if p["categoryKey"] == "provincial"),
            "policyPdfCount": len(policy_pdfs),
            "policyMdCount": len(policy_mds),
            "policyPdfPages": policy_pdf_pages,
            "literatureTotal": len(literature),
            "literaturePdfCount": len(lit_pdfs),
            "literatureGuideCount": len(lit_guides),
            "literaturePdfPages": lit_pdf_pages,
            "totalPdfCount": total_pdf_count,
            "totalPdfPages": total_pdf_pages,
            "totalPdfSizeText": format_size(total_pdf_bytes),
            "scriptCount": len(scripts),
            "lessonTotal": len(lessons),
            "lessonReadyCount": len(lessons_ready),
            "reportTotal": len(reports),
            "reportNotesCount": sum(len(r["notes"]) for r in reports),
            "reportVisualCount": sum(len(r["visuals"]) for r in reports),
            "stageCount": len(curriculum["stages"]),
            "checklistTotal": curriculum["totalItems"],
            "diagramTotal": len(diagrams),
            "diagramConceptualCount": diag_conceptual,
            "diagramEmpiricalCount": diag_empirical,
        },
        "policies": policies,
        "literature": literature,
        "textbookMap": textbook_map,
        "scripts": scripts,
        "lessons": lessons,
        "reports": reports,
        "curriculum": curriculum,
        "milestones": milestones,
        "diagrams": diagrams,
    }

    OUTPUT_JS.parent.mkdir(parents=True, exist_ok=True)
    json_payload = json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
    js_output = (
        "/* Auto-generated by portal/build_catalog.py — DO NOT EDIT MANUALLY */\n"
        f"/* Generated: {catalog['meta']['generatedAt']} */\n"
        f"window.PMS_CATALOG = {json_payload};\n"
    )
    OUTPUT_JS.write_text(js_output, encoding="utf-8")

    s = catalog["stats"]
    print("=" * 72)
    print("PMS·LAB Catalog Build Complete")
    print("=" * 72)
    print(f"Output        : {OUTPUT_JS} ({format_size(OUTPUT_JS.stat().st_size)})")
    print(f"Policies      : {s['policyTotal']} files ({s['policyNationalCount']} national + {s['policyProvincialCount']} provincial | {s['policyPdfCount']} PDF / {s['policyPdfPages']} pages + {s['policyMdCount']} MD)")
    print(f"Literature    : {s['literatureTotal']} files ({s['literaturePdfCount']} PDF / {s['literaturePdfPages']} pages + {s['literatureGuideCount']} MD guides)")
    print(f"All PDFs      : {s['totalPdfCount']} PDFs | {s['totalPdfPages']} pages | {s['totalPdfSizeText']}")
    print(f"Curriculum    : {s['stageCount']} stages | {s['checklistTotal']} checkable items | {len(curriculum['anchors'])} role anchors")
    print(f"Lessons       : {s['lessonReadyCount']} ready / {s['lessonTotal']} total -> " + ", ".join(f"{l['code']}({l['status']})" for l in lessons))
    print(f"Reports       : {s['reportTotal']} deep report(s) | {s['reportNotesCount']} research notes | {s['reportVisualCount']} report visuals")
    print(f"Diagrams      : {s['diagramTotal']} high-res PNGs ({s['diagramConceptualCount']} conceptual + {s['diagramEmpiricalCount']} empirical)")
    print(f"Lab Scripts   : {s['scriptCount']} scripts -> " + ", ".join(sc["fileName"] for sc in scripts))
    print("=" * 72)


if __name__ == "__main__":
    main()
