"""Phase 2 ETL, COG Harmonization, Statistical Modeling & QA for care-access-fr.

Pure Python standard library implementation (no numpy/pandas/scipy/openpyxl).
Reads cached/live sources into data/raw/ and writes compact web-ready datasets
into data/processed/.
"""

from __future__ import annotations

import csv
import gzip
import io
import json
import math
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PROC_DIR = ROOT / "data" / "processed"
RAW_DIR.mkdir(parents=True, exist_ok=True)
PROC_DIR.mkdir(parents=True, exist_ok=True)

USER_AGENT = "care-access-fr-build/2.0 (+https://github.com/care-access-fr)"
DOM_DEPTS = {"971", "972", "973", "974", "976"}
MERGER_MAP = {
    "992367730": {
        "name": "Thionville Fensch Agglomération",
        "dept": "57",
        "predecessors": ["245701222", "245701362"],
        "note": "Jan 1, 2026 merger of CA du Val de Fensch (245701222) and CA Portes de France-Thionville (245701362)",
    },
    "994579670": {
        "name": "Communauté de communes du Lévézou",
        "dept": "12",
        "predecessors": ["241200658", "241200765"],
        "note": "Jan 1, 2026 merger of CC Pareloup-Lévézou (241200658) and CC de Lévézou Pareloup (241200765)",
    },
}

MELODI_IDS = [
    "DS_FILOSOFI_CC",
    "DS_RP_LOGEMENT_PRINC",
    "DS_RP_MENAGES_PRINC",
    "DS_RP_FAMILLE_COMP",
    "DS_RP_DIPLOMES_PRINC",
    "DS_RP_POPULATION_PRINC",
]


def fetch_bytes(url: str, timeout: int = 180) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def ensure_file(url: str, dest: Path) -> Path:
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    print(f"  [fetch] {url} -> {dest.relative_to(ROOT)}")
    data = fetch_bytes(url)
    dest.write_bytes(data)
    return dest


def read_xlsx_sheet(path: Path, sheet_name: str) -> list[list[str]]:
    ns = {
        "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    }
    rows: list[list[str]] = []
    with zipfile.ZipFile(path, "r") as zf:
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in ss_root.findall("main:si", ns):
                shared_strings.append("".join(t.text or "" for t in si.iter(f"{{{ns['main']}}}t")))
        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
        rel_map = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels_root if "Id" in rel.attrib}
        target = None
        for sheet_el in wb_root.findall(".//main:sheet", ns):
            if sheet_el.attrib.get("name", "") == sheet_name:
                rid = sheet_el.attrib.get(f"{{{ns['r']}}}id", "")
                target = rel_map.get(rid, "").lstrip("/")
                if target and not target.startswith("xl/"):
                    target = f"xl/{target}"
                break
        if not target or target not in zf.namelist():
            raise ValueError(f"Sheet '{sheet_name}' not found in {path.name}")
        with zf.open(target) as sf:
            for _, elem in ET.iterparse(sf, events=("end",)):
                if elem.tag == f"{{{ns['main']}}}row":
                    row_vals = []
                    for c in elem.findall(f"{{{ns['main']}}}c"):
                        ctype = c.attrib.get("t", "")
                        v = c.find(f"{{{ns['main']}}}v")
                        is_el = c.find(f"{{{ns['main']}}}is")
                        val = ""
                        if v is not None and v.text is not None:
                            if ctype == "s":
                                idx = int(v.text)
                                val = shared_strings[idx] if idx < len(shared_strings) else v.text
                            else:
                                val = v.text
                        elif is_el is not None:
                            val = "".join(t.text or "" for t in is_el.iter(f"{{{ns['main']}}}t"))
                        row_vals.append(val)
                    rows.append(row_vals)
                    elem.clear()
    return rows


def to_parent_plm(code: str) -> str:
    c = code.strip().zfill(5)
    if c.startswith("751") and c != "75056":
        return "75056"
    if c.startswith("132") and c != "13055":
        return "13055"
    if c.startswith("6938") and c != "69123":
        return "69123"
    return c


def parse_apl_sheet(path: Path, sheet_name: str) -> dict[str, dict]:
    rows = read_xlsx_sheet(path, sheet_name)
    header_idx = next(
        i for i, r in enumerate(rows[:20])
        if "code" in " ".join(r).lower() and "commune" in " ".join(r).lower()
    )
    header = [c.strip().lower() for c in rows[header_idx]]
    code_idx = next(i for i, h in enumerate(header) if "code" in h and "commune" in h)
    name_idx = next(i for i, h in enumerate(header) if h == "commune")
    apl_idx = next(i for i, h in enumerate(header) if h.startswith("apl aux médecins généralistes") and "ans" not in h)
    apl65_idx = next(i for i, h in enumerate(header) if "65 ans" in h)
    pop_std_idx = next(i for i, h in enumerate(header) if "population standardisée" in h)
    pop_tot_idx = next(i for i, h in enumerate(header) if "population totale" in h)

    out: dict[str, dict] = {}
    for r in rows[header_idx + 1 :]:
        if not r or len(r) <= max(code_idx, apl_idx, pop_std_idx):
            continue
        code = str(r[code_idx]).strip().zfill(5)
        if not re.match(r"^[0-9][0-9AB][0-9]{3}$", code):
            continue
        try:
            apl = float(r[apl_idx])
            apl_65 = float(r[apl65_idx])
            pop_std = float(r[pop_std_idx])
            pop_tot = float(r[pop_tot_idx]) if pop_tot_idx < len(r) and r[pop_tot_idx] else pop_std
        except ValueError:
            continue
        out[code] = {
            "code": code,
            "name": str(r[name_idx]).strip(),
            "apl": apl,
            "apl_65": apl_65,
            "pop_std": pop_std,
            "pop_tot": pop_tot,
        }
    return out


# ---------------- Pure-Stdlib Linear Algebra & Stats ----------------

def mean(xs: list[float]) -> float:
    return sum(xs) / len(xs)


def std_sample(xs: list[float]) -> float:
    m = mean(xs)
    return math.sqrt(sum((x - m) ** 2 for x in xs) / (len(xs) - 1))


def median_val(xs: list[float]) -> float:
    s = sorted(xs)
    n = len(s)
    mid = n // 2
    return s[mid] if n % 2 == 1 else 0.5 * (s[mid - 1] + s[mid])


def pearson_r(xs: list[float], ys: list[float]) -> float:
    mx, my = mean(xs), mean(ys)
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    den = math.sqrt(sum((x - mx) ** 2 for x in xs) * sum((y - my) ** 2 for y in ys))
    return num / den if den > 0 else 0.0


def invert_matrix(mat: list[list[float]]) -> list[list[float]]:
    n = len(mat)
    aug = [row[:] + [1.0 if i == j else 0.0 for j in range(n)] for i, row in enumerate(mat)]
    for col in range(n):
        piv = max(range(col, n), key=lambda r: abs(aug[r][col]))
        if abs(aug[piv][col]) < 1e-12:
            raise ValueError("Singular matrix in Gaussian elimination")
        aug[col], aug[piv] = aug[piv], aug[col]
        div = aug[col][col]
        for j in range(2 * n):
            aug[col][j] /= div
        for r in range(n):
            if r != col and aug[r][col] != 0.0:
                factor = aug[r][col]
                for j in range(2 * n):
                    aug[r][j] -= factor * aug[col][j]
    return [row[n:] for row in aug]


def two_sided_p_from_t(t_stat: float) -> float:
    # For df > 1200, Student-t is virtually identical to standard normal
    z = abs(t_stat)
    return math.erfc(z / math.sqrt(2.0))


def fit_ols_hc3(
    y: list[float],
    X_cols: list[list[float]],
    col_names: list[str],
    weights: list[float] | None = None,
) -> dict:
    """Fit OLS (or WLS if weights provided) with HC3 robust standard errors."""
    n = len(y)
    p = len(X_cols) + 1  # +1 for intercept
    sqrt_w = [math.sqrt(w) for w in weights] if weights is not None else [1.0] * n

    # Design matrix X (n x p) with intercept first
    X = [[1.0] + [X_cols[j][i] for j in range(len(X_cols))] for i in range(n)]
    Xw = [[X[i][k] * sqrt_w[i] for k in range(p)] for i in range(n)]
    yw = [y[i] * sqrt_w[i] for i in range(n)]

    # XtX (p x p) and Xty (p)
    XtX = [[sum(Xw[i][a] * Xw[i][b] for i in range(n)) for b in range(p)] for a in range(p)]
    Xty = [sum(Xw[i][a] * yw[i] for i in range(n)) for a in range(p)]
    XtX_inv = invert_matrix(XtX)
    beta = [sum(XtX_inv[a][b] * Xty[b] for b in range(p)) for a in range(p)]

    preds = [sum(X[i][k] * beta[k] for k in range(p)) for i in range(n)]
    resids = [y[i] - preds[i] for i in range(n)]
    resids_w = [yw[i] - sum(Xw[i][k] * beta[k] for k in range(p)) for i in range(n)]

    # R2 (weighted if WLS, unweighted if OLS)
    y_mean_w = sum(w * yi for w, yi in zip([sw * sw for sw in sqrt_w], y)) / sum(sw * sw for sw in sqrt_w)
    tss = sum((sw * (yi - y_mean_w)) ** 2 for sw, yi in zip(sqrt_w, y))
    rss = sum(rw ** 2 for rw in resids_w)
    r2 = 1.0 - rss / tss if tss > 0 else 0.0
    adj_r2 = 1.0 - (1.0 - r2) * (n - 1) / (n - p)

    # Leverage h_i = x_i^T (X^T X)^-1 x_i and HC3 meat
    meat = [[0.0] * p for _ in range(p)]
    for i in range(n):
        xi = Xw[i]
        tmp = [sum(XtX_inv[a][b] * xi[b] for b in range(p)) for a in range(p)]
        h_i = sum(xi[a] * tmp[a] for a in range(p))
        scale = (resids_w[i] / max(1.0 - h_i, 1e-6)) ** 2
        for a in range(p):
            for b in range(p):
                meat[a][b] += scale * xi[a] * xi[b]

    # Sandwich: XtX_inv * meat * XtX_inv
    mid = [[sum(XtX_inv[a][k] * meat[k][b] for k in range(p)) for b in range(p)] for a in range(p)]
    cov = [[sum(mid[a][k] * XtX_inv[k][b] for k in range(p)) for b in range(p)] for a in range(p)]

    terms = []
    all_names = ["intercept"] + col_names
    for k, name in enumerate(all_names):
        se = math.sqrt(max(cov[k][k], 0.0))
        t_val = beta[k] / se if se > 0 else 0.0
        p_val = two_sided_p_from_t(t_val)
        terms.append({
            "term": name,
            "coef": round(beta[k], 6),
            "hc3_se": round(se, 6),
            "t": round(t_val, 3),
            "p": p_val,
            "ci_low": round(beta[k] - 1.96 * se, 6),
            "ci_high": round(beta[k] + 1.96 * se, 6),
        })

    return {
        "n": n,
        "df_resid": n - p,
        "r2": round(r2, 6),
        "adj_r2": round(adj_r2, 6),
        "rmse": round(math.sqrt(rss / n), 6),
        "terms": terms,
        "preds": preds,
        "resids": resids,
    }


def compute_vifs(X_cols: list[list[float]], col_names: list[str]) -> dict[str, float]:
    vifs = {}
    for idx, name in enumerate(col_names):
        y_j = X_cols[idx]
        other_X = [X_cols[k] for k in range(len(X_cols)) if k != idx]
        other_names = [col_names[k] for k in range(len(col_names)) if k != idx]
        res = fit_ols_hc3(y_j, other_X, other_names)
        vifs[name] = round(1.0 / max(1.0 - res["r2"], 1e-9), 3)
    return vifs


def round_coords(obj, decimals: int = 4):
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(v, decimals) for v in obj]
        return [round_coords(item, decimals) for item in obj]
    return obj


def main() -> None:
    print("=== PHASE 2: CARE-ACCESS-FR ETL, HARMONIZATION & MODELING ===")

    # 1. Resolve Melodi catalog & ensure raw files
    cat_path = RAW_DIR / "melodi_catalog.json"
    ensure_file("https://api.insee.fr/melodi/catalog/all", cat_path)
    catalog = json.loads(cat_path.read_text(encoding="utf-8"))
    by_id = {d["identifier"]: d for d in catalog}

    melodi_urls = {}
    melodi_vintages = {}
    for ds_id in MELODI_IDS:
        ds = by_id[ds_id]
        prod = next(p for p in ds.get("product", []) if p.get("format") == "CSV")
        melodi_urls[ds_id] = prod["accessURL"]
        melodi_vintages[ds_id] = ds.get("temporal", {}).get("endPeriod", "")[:4]
        ensure_file(prod["accessURL"], RAW_DIR / f"{ds_id}_CSV_FR.zip")

    apl_url = "https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/catalog/datasets/530_l-accessibilite-potentielle-localisee-apl/attachments/indicateur_d_apl_aux_medecins_generalistes_xlsx"
    apl_path = ensure_file(apl_url, RAW_DIR / "drees_apl_medecins_generalistes.xlsx")
    gd_url = "https://www.insee.fr/fr/statistiques/fichier/8571524/fichier_diffusion_2026.xlsx"
    gd_path = ensure_file(gd_url, RAW_DIR / "insee_grille_densite_2026.xlsx")
    etalab_url = "https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/2026/geojson/epci-1000m.geojson.gz"
    etalab_path = ensure_file(etalab_url, RAW_DIR / "epci-1000m.geojson.gz")
    cog_url = "https://geo.api.gouv.fr/communes?fields=code,nom,codeEpci,codeDepartement,codeRegion,population"
    cog_path = ensure_file(cog_url, RAW_DIR / "geo_api_communes.json")

    # 2. Parse DREES APL 2024 & 2023 + QA Benchmark
    print("\n[1/5] Parsing DREES APL 2024 & 2023...")
    apl_2024 = parse_apl_sheet(apl_path, "APL 2024")
    apl_2023 = parse_apl_sheet(apl_path, "APL 2023")

    tot_pop_fr = sum(v["pop_tot"] for v in apl_2024.values())
    under_25_all_fr = sum(v["pop_tot"] for v in apl_2024.values() if v["apl"] < 2.5) / tot_pop_fr * 100.0
    under_25_65_fr = sum(v["pop_tot"] for v in apl_2024.values() if v["apl_65"] < 2.5) / tot_pop_fr * 100.0
    print(f"  QA Benchmark (France hors Mayotte): all-GPs <2.5 = {under_25_all_fr:.2f}% | GPs <=65y <2.5 = {under_25_65_fr:.2f}% (DREES headline ~29.0%)")
    assert abs(under_25_65_fr - 29.0) <= 0.5, f"DREES benchmark mismatch: {under_25_65_fr:.2f}% vs ~29.0%"
    pct_under_25_fr = under_25_65_fr

    # 3. COG Crosswalk & Metropolitan Filtering
    print("[2/5] Harmonizing COG & aggregating communes -> Metropolitan EPCIs...")
    cog_list = json.loads(cog_path.read_text(encoding="utf-8"))
    cog_by_code = {c["code"]: c for c in cog_list}

    # Pre-compute EPCI -> dept/region (majority population dept)
    epci_dept_pop = defaultdict(lambda: defaultdict(int))
    epci_reg = {}
    for c in cog_list:
        epci = c.get("codeEpci")
        dep = c.get("codeDepartement")
        if epci and dep and dep not in DOM_DEPTS:
            epci_dept_pop[epci][dep] += c.get("population") or 0
            epci_reg[epci] = c.get("codeRegion")
    metro_epcis = sorted(epci_dept_pop.keys())
    epci_main_dept = {e: max(dp.items(), key=lambda kv: kv[1])[0] for e, dp in epci_dept_pop.items()}
    print(f"  Metropolitan EPCIs in COG: {len(metro_epcis)}")

    # Aggregate PLM arrondissements for commune search & EPCI aggregation
    epci_agg = {
        e: {"w_apl24": 0.0, "pop24": 0.0, "pop_tot24": 0.0, "under25_pop24": 0.0, "w_apl23": 0.0, "pop23": 0.0, "n_communes": 0}
        for e in metro_epcis
    }
    excluded_dom = {"communes": 0, "pop_std": 0.0}
    excluded_no_epci = {"communes": 0, "pop_std": 0.0, "codes": []}
    communes_index = []

    for code, rec in sorted(apl_2024.items()):
        parent_code = to_parent_plm(code)
        cog = cog_by_code.get(parent_code)
        dep = cog.get("codeDepartement") if cog else code[:2]
        epci = cog.get("codeEpci") if cog else None
        apl23_val = apl_2023[code]["apl"] if code in apl_2023 else None

        if dep in DOM_DEPTS:
            excluded_dom["communes"] += 1
            excluded_dom["pop_std"] += rec["pop_std"]
            continue

        if not epci or epci not in epci_agg:
            excluded_no_epci["communes"] += 1
            excluded_no_epci["pop_std"] += rec["pop_std"]
            excluded_no_epci["codes"].append(code)
            communes_index.append([code, rec["name"], dep, "no_epci", round(rec["pop_tot"]), round(rec["apl"], 2), round(apl23_val, 2) if apl23_val is not None else None])
            continue

        agg = epci_agg[epci]
        agg["w_apl24"] += rec["apl"] * rec["pop_std"]
        agg["pop24"] += rec["pop_std"]
        agg["pop_tot24"] += rec["pop_tot"]
        if rec["apl"] < 2.5:
            agg["under25_pop24"] += rec["pop_std"]
        agg["n_communes"] += 1

        if code in apl_2023:
            r23 = apl_2023[code]
            agg["w_apl23"] += r23["apl"] * r23["pop_std"]
            agg["pop23"] += r23["pop_std"]

        communes_index.append([code, rec["name"], dep, epci, round(rec["pop_tot"]), round(rec["apl"], 2), round(apl23_val, 2) if apl23_val is not None else None])

    print(f"  Excluded DOM communes: {excluded_dom['communes']} (pop_std={excluded_dom['pop_std']:,.0f})")
    print(f"  Excluded non-EPCI island communes: {excluded_no_epci['communes']} (pop_std={excluded_no_epci['pop_std']:,.0f})")

    # 4. Parse INSEE Grille de densite 2026
    print("[3/5] Parsing INSEE Grille de densite 2026 & Melodi CSVs...")
    gd_rows = read_xlsx_sheet(gd_path, "Maille EPCI")
    gd_data = {}
    for r in gd_rows[4:]:
        if not r or len(r) < 8 or not r[0].strip():
            continue
        try:
            dcat = int(float(r[2]))
            prural = float(r[7])
        except ValueError:
            continue
        code = r[0].strip()
        gd_data[code] = {
            "name": r[1].strip(),
            "density_cat": dcat,
            "density_label": r[3].strip(),
            "pct_pop_rural": prural,
        }

    # Parse DS_FILOSOFI_CC (EPCI + DEP)
    filo_epci = defaultdict(dict)
    filo_dep = defaultdict(dict)
    with zipfile.ZipFile(RAW_DIR / "DS_FILOSOFI_CC_CSV_FR.zip") as zf:
        csv_name = next(n for n in zf.namelist() if n.endswith("_data.csv"))
        with zf.open(csv_name) as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"), delimiter=";"):
                go = row["GEO_OBJECT"]
                meas = row["FILOSOFI_MEASURE"]
                val = row["OBS_VALUE"].strip()
                if not val:
                    continue
                if go == "EPCI" and meas in ("MED_SL", "PR_MD60"):
                    filo_epci[row["GEO"]][meas] = float(val)
                elif go == "DEP" and meas in ("MED_SL", "PR_MD60", "IR_D9_D1_SL", "GI_SL"):
                    filo_dep[row["GEO"]][meas] = float(val)

    # Parse DS_RP_LOGEMENT_PRINC (no_car_pct)
    cars_epci = defaultdict(dict)
    with zipfile.ZipFile(RAW_DIR / "DS_RP_LOGEMENT_PRINC_CSV_FR.zip") as zf:
        csv_name = next(n for n in zf.namelist() if n.endswith("_data.csv"))
        with zf.open(csv_name) as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"), delimiter=";"):
                if (
                    row["GEO_OBJECT"] == "EPCI"
                    and row["TIME_PERIOD"] == "2023"
                    and row["OCS"] == "DW_MAIN"
                    and row["RP_MEASURE"] == "DWELLINGS"
                    and row["CARS"] in ("C0", "_T")
                    and row["L_STAY"] == "_T"
                    and row["TDW"] == "_T"
                    and row["CARPARK"] == "_T"
                    and row["NOR"] == "_T"
                    and row["TSH"] == "_T"
                    and row["BUILD_END"] == "_T"
                    and row["NRG_SRC"] == "_T"
                ):
                    cars_epci[row["GEO"]][row["CARS"]] = float(row["OBS_VALUE"])

    # Parse DS_RP_MENAGES_PRINC (elderly 65+ living alone rate)
    alone_num = defaultdict(float)
    alone_den = defaultdict(float)
    with zipfile.ZipFile(RAW_DIR / "DS_RP_MENAGES_PRINC_CSV_FR.zip") as zf:
        csv_name = next(n for n in zf.namelist() if n.endswith("_data.csv"))
        with zf.open(csv_name) as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"), delimiter=";"):
                if (
                    row["GEO_OBJECT"] == "EPCI"
                    and row["TIME_PERIOD"] == "2023"
                    and row["OCS"] == "DW_MAIN"
                    and row["CIVIL_STATUS"] == "_T"
                    and row["COUPLE"] == "_T"
                    and row["AGE"] in ("Y65T79", "Y_GE80")
                ):
                    if row["RP_MEASURE"] == "ONEPERS" and row["NOC"] == "P1":
                        alone_num[row["GEO"]] += float(row["OBS_VALUE"])
                    elif row["RP_MEASURE"] == "DWELLINGS_POPSIZE" and row["NOC"] == "_T":
                        alone_den[row["GEO"]] += float(row["OBS_VALUE"])

    # Parse DS_RP_FAMILLE_COMP (single_parent_pct)
    fam_epci = defaultdict(dict)
    with zipfile.ZipFile(RAW_DIR / "DS_RP_FAMILLE_COMP_CSV_FR.zip") as zf:
        csv_name = next(n for n in zf.namelist() if n.endswith("_data.csv"))
        with zf.open(csv_name) as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"), delimiter=";"):
                if (
                    row["GEO_OBJECT"] == "EPCI"
                    and row["TIME_PERIOD"] == "2023"
                    and row["RP_MEASURE"] == "NBFAM"
                    and row["NCH"] == "_T"
                    and row["TFN"] in ("1", "_T")
                ):
                    fam_epci[row["GEO"]][row["TFN"]] = float(row["OBS_VALUE"])

    # Parse DS_RP_DIPLOMES_PRINC (no_diploma_pct)
    dipl_epci = defaultdict(dict)
    with zipfile.ZipFile(RAW_DIR / "DS_RP_DIPLOMES_PRINC_CSV_FR.zip") as zf:
        csv_name = next(n for n in zf.namelist() if n.endswith("_data.csv"))
        with zf.open(csv_name) as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"), delimiter=";"):
                if (
                    row["GEO_OBJECT"] == "EPCI"
                    and row["TIME_PERIOD"] == "2023"
                    and row["RP_MEASURE"] == "POP"
                    and row["AGE"] == "Y_GE15"
                    and row["SEX"] == "_T"
                    and row["EDUC"] in ("001T100_RP", "_T")
                ):
                    dipl_epci[row["GEO"]][row["EDUC"]] = float(row["OBS_VALUE"])

    # Parse DS_RP_POPULATION_PRINC (context only: pop_2023, pct_age_65_plus)
    pop_epci = defaultdict(dict)
    with zipfile.ZipFile(RAW_DIR / "DS_RP_POPULATION_PRINC_CSV_FR.zip") as zf:
        csv_name = next(n for n in zf.namelist() if n.endswith("_data.csv"))
        with zf.open(csv_name) as f:
            for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"), delimiter=";"):
                if (
                    row["GEO_OBJECT"] == "EPCI"
                    and row["TIME_PERIOD"] == "2023"
                    and row["RP_MEASURE"] == "POP"
                    and row["SEX"] == "_T"
                    and row["AGE"] in ("Y_GE65", "_T")
                ):
                    pop_epci[row["GEO"]][row["AGE"]] = float(row["OBS_VALUE"])

    # 5. Assemble Metropolitan EPCI records & QA completeness
    epci_records = []
    for e in metro_epcis:
        agg = epci_agg[e]
        gd = gd_data[e]
        fl = filo_epci[e]
        apl24 = agg["w_apl24"] / agg["pop24"]
        apl23 = agg["w_apl23"] / agg["pop23"]
        rec = {
            "code": e,
            "name": gd["name"],
            "dep": epci_main_dept[e],
            "reg": epci_reg[e],
            "n_communes": agg["n_communes"],
            "pop_std_2022": round(agg["pop24"]),
            "pop_2023": round(pop_epci[e]["_T"]),
            "pct_age_65_plus": round(pop_epci[e]["Y_GE65"] / pop_epci[e]["_T"] * 100.0, 2),
            "apl_gp_2024": round(apl24, 4),
            "apl_gp_2023": round(apl23, 4),
            "apl_gp_delta_23_24": round(apl24 - apl23, 4),
            "pct_under_2_5": round(agg["under25_pop24"] / agg["pop24"] * 100.0, 2),
            "med_sl": round(fl["MED_SL"], 1),
            "poverty_rate": round(fl["PR_MD60"], 2),
            "no_car_pct": round(cars_epci[e]["C0"] / cars_epci[e]["_T"] * 100.0, 2),
            "living_alone_pct": round(alone_num[e] / alone_den[e] * 100.0, 2),
            "single_parent_pct": round(fam_epci[e]["1"] / fam_epci[e]["_T"] * 100.0, 2),
            "no_diploma_pct": round(dipl_epci[e]["001T100_RP"] / dipl_epci[e]["_T"] * 100.0, 2),
            "density_cat": gd["density_cat"],
            "density_label": gd["density_label"],
            "pct_pop_rural": round(gd["pct_pop_rural"], 2),
        }
        epci_records.append(rec)

    # Assert zero NaN/None/Inf in inputs
    num_fields = [
        "apl_gp_2024", "apl_gp_2023", "pct_under_2_5", "med_sl", "poverty_rate",
        "no_car_pct", "living_alone_pct", "single_parent_pct", "no_diploma_pct", "pct_pop_rural",
    ]
    for rec in epci_records:
        for nf in num_fields:
            v = rec[nf]
            assert v is not None and math.isfinite(v), f"Invalid {nf} for {rec['code']}: {v}"

    # 6. Statistical Modeling & SVI
    print("[4/5] Computing SVI, Quadrants, and HC3 OLS/WLS Models...")
    pred_names = ["med_sl", "poverty_rate", "no_car_pct", "living_alone_pct", "single_parent_pct", "no_diploma_pct"]
    raw_cols = {k: [r[k] for r in epci_records] for k in pred_names}
    z_cols = {}
    for k, vals in raw_cols.items():
        m, sd = mean(vals), std_sample(vals)
        z_cols[k] = [(v - m) / sd for v in vals]

    # SVI: equal-weighted z-score mean of [poverty_rate, no_car_pct, living_alone_pct, single_parent_pct, no_diploma_pct, -med_sl]
    svi_6 = [
        (z_cols["poverty_rate"][i] + z_cols["no_car_pct"][i] + z_cols["living_alone_pct"][i]
         + z_cols["single_parent_pct"][i] + z_cols["no_diploma_pct"][i] - z_cols["med_sl"][i]) / 6.0
        for i in range(len(epci_records))
    ]
    svi_5 = [
        (z_cols["poverty_rate"][i] + z_cols["no_car_pct"][i] + z_cols["living_alone_pct"][i]
         + z_cols["single_parent_pct"][i] + z_cols["no_diploma_pct"][i]) / 5.0
        for i in range(len(epci_records))
    ]
    svi_corr = pearson_r(svi_6, svi_5)

    apl_vals = [r["apl_gp_2024"] for r in epci_records]
    apl_med = median_val(apl_vals)
    svi_med = median_val(svi_6)
    for i, r in enumerate(epci_records):
        r["svi"] = round(svi_6[i], 4)
        low_apl = r["apl_gp_2024"] < apl_med
        high_svi = r["svi"] >= svi_med
        r["quadrant"] = "Q1" if (low_apl and high_svi) else ("Q2" if low_apl else ("Q3" if high_svi else "Q4"))

    # Correlation matrix
    all_corr_keys = ["apl_gp_2024", "pct_under_2_5", "svi"] + pred_names + ["pct_pop_rural"]
    corr_matrix = {
        a: {b: round(pearson_r([r[a] for r in epci_records], [r[b] for r in epci_records]), 4) for b in all_corr_keys}
        for a in all_corr_keys
    }

    # Model 1: Standardized OLS + HC3
    X_m1 = [z_cols[k] for k in pred_names]
    m1 = fit_ols_hc3(apl_vals, X_m1, pred_names)
    m1_raw = fit_ols_hc3(apl_vals, [raw_cols[k] for k in pred_names], pred_names)
    vifs_m1 = compute_vifs(X_m1, pred_names)

    # Semi-partial R2
    semi_partial = {}
    for idx, name in enumerate(pred_names):
        sub_X = [X_m1[k] for k in range(len(pred_names)) if k != idx]
        sub_names = [pred_names[k] for k in range(len(pred_names)) if k != idx]
        sub_res = fit_ols_hc3(apl_vals, sub_X, sub_names)
        semi_partial[name] = round(m1["r2"] - sub_res["r2"], 6)

    # Model 1b: Parsimonious (drop med_sl to avoid collinearity with poverty_rate)
    m1b_names = ["poverty_rate", "no_car_pct", "living_alone_pct", "single_parent_pct", "no_diploma_pct"]
    m1b = fit_ols_hc3(apl_vals, [z_cols[k] for k in m1b_names], m1b_names)
    vifs_m1b = compute_vifs([z_cols[k] for k in m1b_names], m1b_names)

    # Model 2: Density-controlled OLS + HC3
    d_inter = [1.0 if r["density_cat"] == 2 else 0.0 for r in epci_records]
    d_rural = [1.0 if r["density_cat"] == 3 else 0.0 for r in epci_records]
    m2_names = pred_names + ["density_intermediate", "density_rural"]
    m2 = fit_ols_hc3(apl_vals, X_m1 + [d_inter, d_rural], m2_names)

    # Model 3a: Population-weighted WLS on Model 1
    weights = [float(r["pop_std_2022"]) for r in epci_records]
    m3_wls = fit_ols_hc3(apl_vals, X_m1, pred_names, weights=weights)

    # Model 3b: pct_under_2_5 outcome
    under25_vals = [r["pct_under_2_5"] for r in epci_records]
    m3_u25 = fit_ols_hc3(under25_vals, X_m1, pred_names)

    # Store Model 1 predictions & residuals in epci_records
    for i, r in enumerate(epci_records):
        r["model1_pred"] = round(m1["preds"][i], 4)
        r["model1_resid"] = round(m1["resids"][i], 4)

    sorted_by_resid = sorted(epci_records, key=lambda r: r["model1_resid"])
    outliers_neg = [
        {k: r[k] for k in ("code", "name", "dep", "apl_gp_2024", "model1_pred", "model1_resid", "svi", "density_label")}
        for r in sorted_by_resid[:15]
    ]
    outliers_pos = [
        {k: r[k] for k in ("code", "name", "dep", "apl_gp_2024", "model1_pred", "model1_resid", "svi", "density_label")}
        for r in reversed(sorted_by_resid[-15:])
    ]

    # Quadrant summaries
    quad_summary = {}
    for q in ("Q1", "Q2", "Q3", "Q4"):
        q_recs = [r for r in epci_records if r["quadrant"] == q]
        q_pop = sum(r["pop_std_2022"] for r in q_recs)
        quad_summary[q] = {
            "count": len(q_recs),
            "pop_std_2022": q_pop,
            "pop_under_2_5": round(sum(r["pop_std_2022"] * r["pct_under_2_5"] / 100.0 for r in q_recs)),
            "mean_apl_2024": round(sum(r["apl_gp_2024"] * r["pop_std_2022"] for r in q_recs) / q_pop, 3),
            "mean_svi": round(mean([r["svi"] for r in q_recs]), 3),
        }

    # 7. GeoJSON Harmonization & QA
    print("[5/5] Harmonizing Etalab epci-1000m GeoJSON & writing processed files...")
    gj = json.loads(gzip.decompress(etalab_path.read_bytes()).decode("utf-8"))
    pred_to_merged = {p: m for m, info in MERGER_MAP.items() for p in info["predecessors"]}
    merged_polys = defaultdict(list)
    out_features = []
    metro_set = set(metro_epcis)

    for feat in gj["features"]:
        code = feat["properties"]["code"]
        if code in pred_to_merged:
            mcode = pred_to_merged[code]
            geom = feat["geometry"]
            if geom["type"] == "Polygon":
                merged_polys[mcode].append(round_coords(geom["coordinates"], 4))
            elif geom["type"] == "MultiPolygon":
                merged_polys[mcode].extend(round_coords(geom["coordinates"], 4))
        elif code in metro_set:
            out_features.append({
                "type": "Feature",
                "properties": {"code": code, "nom": feat["properties"]["nom"]},
                "geometry": {
                    "type": feat["geometry"]["type"],
                    "coordinates": round_coords(feat["geometry"]["coordinates"], 4),
                },
            })

    for mcode, polys in merged_polys.items():
        out_features.append({
            "type": "Feature",
            "properties": {"code": mcode, "nom": MERGER_MAP[mcode]["name"]},
            "geometry": {"type": "MultiPolygon", "coordinates": polys},
        })

    geo_codes = {f["properties"]["code"] for f in out_features}
    data_codes = {r["code"] for r in epci_records}
    assert geo_codes == data_codes, f"Geo/data mismatch: {len(geo_codes ^ data_codes)} diffs"

    # DEP-level aggregation
    dep_agg = defaultdict(lambda: {"pop": 0, "w_apl24": 0.0, "w_apl23": 0.0, "q1_pop": 0, "epci_count": 0})
    for r in epci_records:
        d = dep_agg[r["dep"]]
        d["pop"] += r["pop_std_2022"]
        d["w_apl24"] += r["apl_gp_2024"] * r["pop_std_2022"]
        d["w_apl23"] += r["apl_gp_2023"] * r["pop_std_2022"]
        d["epci_count"] += 1
        if r["quadrant"] == "Q1":
            d["q1_pop"] += r["pop_std_2022"]

    dep_data = {}
    for dep, d in sorted(dep_agg.items()):
        fl = filo_dep.get(dep, {})
        dep_data[dep] = {
            "dep": dep,
            "epci_count": d["epci_count"],
            "pop_std_2022": d["pop"],
            "apl_gp_2024": round(d["w_apl24"] / d["pop"], 4),
            "apl_gp_2023": round(d["w_apl23"] / d["pop"], 4),
            "q1_pop_share": round(d["q1_pop"] / d["pop"] * 100.0, 2),
            "med_sl": round(fl["MED_SL"], 1) if "MED_SL" in fl else None,
            "poverty_rate": round(fl["PR_MD60"], 2) if "PR_MD60" in fl else None,
            "ir_d9_d1": round(fl["IR_D9_D1_SL"], 2) if "IR_D9_D1_SL" in fl else None,
            "gini": round(fl["GI_SL"], 4) if "GI_SL" in fl else None,
        }

    # Strip internal preds/resids before saving model_results
    def clean_model(m: dict) -> dict:
        return {k: v for k, v in m.items() if k not in ("preds", "resids")}

    model_results = {
        "model1_ols_std": {**clean_model(m1), "vifs": vifs_m1, "semi_partial_r2": semi_partial},
        "model1_ols_raw": clean_model(m1_raw),
        "model1b_parsimonious": {**clean_model(m1b), "vifs": vifs_m1b},
        "model2_density_controlled": clean_model(m2),
        "model3a_wls_pop": clean_model(m3_wls),
        "model3b_pct_under_2_5": clean_model(m3_u25),
        "correlation_matrix": corr_matrix,
        "svi_sensitivity_r_with_no_med_sl": round(svi_corr, 4),
        "quadrant_thresholds": {"apl_gp_2024_median": round(apl_med, 4), "svi_median": round(svi_med, 4)},
        "quadrant_summary": quad_summary,
        "outliers_negative_resid": outliers_neg,
        "outliers_positive_resid": outliers_pos,
        "scenario_baseline": {
            "metro_epci_count": len(epci_records),
            "metro_pop_std_2022": sum(r["pop_std_2022"] for r in epci_records),
            "metro_pop_under_2_5": round(sum(r["pop_std_2022"] * r["pct_under_2_5"] / 100.0 for r in epci_records)),
            "q1_epci_count": quad_summary["Q1"]["count"],
            "q1_pop_std_2022": quad_summary["Q1"]["pop_std_2022"],
            "q1_mean_apl_2024": quad_summary["Q1"]["mean_apl_2024"],
            "q4_mean_apl_2024": quad_summary["Q4"]["mean_apl_2024"],
        },
    }

    metadata = {
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "scope": "Metropolitan France (96 départements, 1,230 EPCIs)",
        "exclusions": {
            "dom": {
                "departments": sorted(DOM_DEPTS),
                "note": "971/972/973/976 absent from DS_FILOSOFI_CC; 974 present in DS_FILOSOFI_CC but excluded from Metropolitan cross-EPCI regression for structural comparability.",
                "apl_2024_communes": excluded_dom["communes"],
                "apl_2024_pop_std": round(excluded_dom["pop_std"]),
            },
            "non_epci_islands": {
                "communes": excluded_no_epci["communes"],
                "pop_std": round(excluded_no_epci["pop_std"]),
                "codes": excluded_no_epci["codes"],
                "note": "Island communes without EPCI membership; excluded from EPCI map/regression, searchable in communes_index.json as no_epci.",
            },
        },
        "cog_harmonization": {
            "plm_arrondissements": "45 arrondissement rows (751*, 6938*, 132*) aggregated to parent communes (75056, 69123, 13055) via standardized-population weights for EPCI roll-up; arrondissements retained in communes_index.json.",
            "epci_mergers_2026": MERGER_MAP,
        },
        "qa_benchmarks": {
            "drees_france_hors_mayotte_pct_under_2_5": round(pct_under_25_fr, 2),
            "epci_geo_match_count": len(out_features),
        },
        "sources": {
            "drees_apl": {"url": apl_url, "vintages": ["2023", "2024"]},
            "insee_melodi": {k: {"vintage": melodi_vintages[k], "accessURL": melodi_urls[k]} for k in MELODI_IDS},
            "insee_grille_densite": {"url": gd_url, "vintage": "2026"},
            "etalab_epci_geojson": {"url": etalab_url, "vintage": "2026"},
            "geo_api_communes": {"url": cog_url},
        },
        "communes_index_legend": ["code", "name", "dep", "epci_code", "pop_tot_2022", "apl_2024", "apl_2023"],
        "variables": {
            "apl_gp_2024": {"role": "outcome", "en": "GP APL 2024 (consultations/inhabitant/yr)", "fr": "APL médecins généralistes 2024"},
            "pct_under_2_5": {"role": "outcome", "en": "% population in communes with APL < 2.5", "fr": "% population en communes sous 2,5"},
            "med_sl": {"role": "predictor", "en": "Median standard of living (€/yr)", "fr": "Niveau de vie médian (€/an)"},
            "poverty_rate": {"role": "predictor", "en": "Poverty rate at 60% median (%)", "fr": "Taux de pauvreté à 60 % (%)"},
            "no_car_pct": {"role": "predictor", "en": "Households without a car (%)", "fr": "Ménages sans voiture (%)"},
            "living_alone_pct": {"role": "predictor", "en": "Population aged 65+ living alone (%)", "fr": "Personnes de 65 ans ou plus vivant seules (%)"},
            "single_parent_pct": {"role": "predictor", "en": "Single-parent families (%)", "fr": "Familles monoparentales (%)"},
            "no_diploma_pct": {"role": "predictor", "en": "Out-of-school pop 15+ with no/CEP diploma (%)", "fr": "Population 15+ sans diplôme ou CEP (%)"},
            "svi": {"role": "derived", "en": "Socio-Territorial Vulnerability Index (z-mean)", "fr": "Indice de vulnérabilité socio-territoriale"},
            "density_cat": {"role": "control", "en": "INSEE Density Grid 2026 (1=Urban, 2=Intermediate, 3=Rural)", "fr": "Grille de densité 2026"},
            "pct_age_65_plus": {"role": "context_only", "en": "Share aged 65+ (excluded from OLS due to APL age-standardization)", "fr": "Part des 65 ans ou plus (hors régression)"},
        },
    }

    outputs = {
        "metadata.json": metadata,
        "epci_data.json": epci_records,
        "dep_data.json": dep_data,
        "epci_geo.geojson": {"type": "FeatureCollection", "features": out_features},
        "communes_index.json": communes_index,
        "model_results.json": model_results,
    }
    total_bytes = 0
    print("\n=== PROCESSED PAYLOAD SIZES ===")
    for fname, obj in outputs.items():
        p = PROC_DIR / fname
        txt = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
        p.write_text(txt, encoding="utf-8")
        sz = p.stat().st_size
        total_bytes += sz
        print(f"  {fname:22s}: {sz:10,d} B ({sz/1024/1024:.2f} MB)")
    print(f"  TOTAL                 : {total_bytes:10,d} B ({total_bytes/1024/1024:.2f} MB)")

    print("\n=== QUADRANT SUMMARY ===")
    for q, st in quad_summary.items():
        print(f"  {q}: {st['count']:4d} EPCIs | pop={st['pop_std_2022']:10,d} | mean_apl={st['mean_apl_2024']:.3f} | mean_svi={st['mean_svi']:+.3f}")

    print("\n=== MODEL 1 (OLS STD, HC3) ===")
    print(f"  n={m1['n']}, R2={m1['r2']:.4f}, adj_R2={m1['adj_r2']:.4f}")
    for t in m1["terms"]:
        vif_str = f"VIF={vifs_m1[t['term']]:.2f}" if t["term"] in vifs_m1 else ""
        print(f"  {t['term']:20s}: beta={t['coef']:+.4f} (SE={t['hc3_se']:.4f}, t={t['t']:+.2f}, p={t['p']:.3g}) {vif_str}")

    print("\n=== MODEL 2 (DENSITY-CONTROLLED OLS, HC3) ===")
    print(f"  n={m2['n']}, R2={m2['r2']:.4f}, adj_R2={m2['adj_r2']:.4f}")

    print("\n=== TOP 5 NEGATIVE / POSITIVE RESIDUAL EPCIs ===")
    for r in outliers_neg[:5]:
        print(f"  NEG {r['code']} {r['name']} ({r['dep']}): obs={r['apl_gp_2024']:.2f}, pred={r['model1_pred']:.2f}, resid={r['model1_resid']:+.2f}")
    for r in outliers_pos[:5]:
        print(f"  POS {r['code']} {r['name']} ({r['dep']}): obs={r['apl_gp_2024']:.2f}, pred={r['model1_pred']:.2f}, resid={r['model1_resid']:+.2f}")


if __name__ == "__main__":
    main()
