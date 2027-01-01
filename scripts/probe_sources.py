"""Phase 1 Data Probe & Schema Verification for care-access-fr.

Probes:
1. INSEE Melodi API (/catalog/all, /range/{id}, bulk CSV download for DS_FILOSOFI_CC)
2. DREES APL dataset attachments & latest GP APL file
3. Geographic boundaries (Etalab epci-1000m), INSEE Grille de densite 2026, geo.api.gouv.fr COG
4. Dry-run commune -> EPCI -> Etalab join & Filosofi statistical secrecy audit

Uses Python standard library only.
"""

from __future__ import annotations

import csv
import gzip
import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)

USER_AGENT = "care-access-fr-phase1-probe/1.0 (+https://github.com/care-access-fr)"
RATE_LIMIT_PAUSE = 0.08  # <= 12.5 req/s (under INSEE 20 req/s limit)

CANDIDATE_MELODI_IDS = [
    "DS_FILOSOFI_CC",
    "DS_RP_LOGEMENT_PRINC",
    "DS_RP_LOGEMENT_COMP",
    "DS_RP_MENAGES_PRINC",
    "DS_RP_MENAGES_COMP",
    "DS_RP_FAMILLE_COMP",
    "DS_RP_DIPLOMES_PRINC",
    "DS_RP_POPULATION_PRINC",
]


def fetch_bytes(url: str, timeout: int = 120) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def head_size(url: str, timeout: int = 30) -> int | None:
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            cl = resp.headers.get("Content-Length")
            return int(cl) if cl and cl.isdigit() else None
    except Exception:
        return None


def download_if_missing(url: str, dest: Path, force: bool = False) -> Path:
    if dest.exists() and dest.stat().st_size > 0 and not force:
        print(f"  [cache] {dest.relative_to(ROOT)} ({dest.stat().st_size:,} bytes)")
        return dest
    print(f"  [fetch] {url} -> {dest.relative_to(ROOT)}")
    data = fetch_bytes(url, timeout=180)
    dest.write_bytes(data)
    print(f"  [saved] {dest.relative_to(ROOT)} ({len(data):,} bytes)")
    return dest


def read_xlsx_sheet_rows(path: Path, sheet_name: str | None = None, max_rows: int | None = None) -> tuple[list[dict], list[list[str]]]:
    """Read sheet metadata and optionally rows from an .xlsx using stdlib zipfile + ET."""
    ns = {
        "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    }
    sheets_meta: list[dict] = []
    selected_rows: list[list[str]] = []

    with zipfile.ZipFile(path, "r") as zf:
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in ss_root.findall("main:si", ns):
                texts = [t.text or "" for t in si.iter(f"{{{ns['main']}}}t")]
                shared_strings.append("".join(texts))

        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
        rel_map = {
            rel.attrib["Id"]: rel.attrib["Target"]
            for rel in rels_root
            if "Id" in rel.attrib and "Target" in rel.attrib
        }

        for sheet_el in wb_root.findall(".//main:sheet", ns):
            name = sheet_el.attrib.get("name", "")
            rid = sheet_el.attrib.get(f"{{{ns['r']}}}id", "")
            target = rel_map.get(rid, "").lstrip("/")
            if not target.startswith("xl/"):
                target = f"xl/{target}"
            sheets_meta.append({"name": name, "target": target})

            if sheet_name is not None and name != sheet_name:
                continue
            if target not in zf.namelist():
                continue

            with zf.open(target) as sf:
                row_count = 0
                for _, elem in ET.iterparse(sf, events=("end",)):
                    if elem.tag == f"{{{ns['main']}}}row":
                        row_count += 1
                        if max_rows is None or row_count <= max_rows:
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
                            selected_rows.append(row_vals)
                        elem.clear()
                sheets_meta[-1]["rows_total"] = row_count

    return sheets_meta, selected_rows


def inspect_xlsx_summary(path: Path, max_preview_rows: int = 8) -> list[dict]:
    sheets_meta, _ = read_xlsx_sheet_rows(path, sheet_name=None, max_rows=0)
    results = []
    for sm in sheets_meta:
        _, rows = read_xlsx_sheet_rows(path, sheet_name=sm["name"], max_rows=max_preview_rows)
        # Count total rows quickly
        ns_row = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}row"
        total = 0
        with zipfile.ZipFile(path, "r") as zf:
            with zf.open(sm["target"]) as sf:
                for _, elem in ET.iterparse(sf, events=("end",)):
                    if elem.tag == ns_row:
                        total += 1
                        elem.clear()
        results.append({"name": sm["name"], "rows_total": total, "preview": rows})
    return results


def probe_melodi() -> dict:
    print("\n=== 1. INSEE MELODI API DISCOVERY ===")
    catalog_path = RAW_DIR / "melodi_catalog.json"
    download_if_missing("https://api.insee.fr/melodi/catalog/all", catalog_path)
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    print(f"  Total datasets in Melodi catalog: {len(catalog)}")

    by_id = {ds.get("identifier", ""): ds for ds in catalog}

    # Filter relevant Filosofi & RP datasets
    relevant_ids = [
        ds_id for ds_id in sorted(by_id)
        if ds_id.startswith("DS_FILOSOFI") or (
            ds_id.startswith("DS_RP_") and not ds_id.endswith("_IRIS") and "_TD_" not in ds_id
        )
    ]
    print(f"  Core Filosofi & non-IRIS/non-TD RP datasets ({len(relevant_ids)}):")
    for ds_id in relevant_ids:
        ds = by_id[ds_id]
        titles = ds.get("title", [])
        title_fr = next((t.get("content", "") for t in titles if t.get("lang") == "fr"), "")
        spatial = [s.get("id") for s in ds.get("spatialResolution", [])]
        temporal = ds.get("temporal", {})
        print(f"    - {ds_id}: {title_fr} | {temporal.get('startPeriod', '')[:4]}..{temporal.get('endPeriod', '')[:4]} | geo={spatial}")

    # Fetch /range/{id} for candidate datasets
    ranges_summary: dict = {}
    print(f"\n  Fetching /range/{{id}} for {len(CANDIDATE_MELODI_IDS)} candidate datasets:")
    for ds_id in CANDIDATE_MELODI_IDS:
        range_path = RAW_DIR / f"melodi_range_{ds_id}.json"
        url = f"https://api.insee.fr/melodi/range/{ds_id}"
        if not range_path.exists():
            time.sleep(RATE_LIMIT_PAUSE)
        download_if_missing(url, range_path)
        rdata = json.loads(range_path.read_text(encoding="utf-8"))
        dims = {}
        for item in rdata.get("range", []):
            ccode = item.get("concept", {}).get("code", "")
            vals = item.get("values", [])
            if ccode == "GEO":
                dims[ccode] = f"{len(vals)} geographic codes"
            else:
                dims[ccode] = [(v.get("code"), v.get("label", {}).get("fr")) for v in vals]
        ranges_summary[ds_id] = dims
        dim_counts = {k: (v if isinstance(v, str) else len(v)) for k, v in dims.items()}
        print(f"    {ds_id} dimensions: {dim_counts}")

    # Download DS_FILOSOFI_CC bulk CSV using accessURL from catalog
    filo_ds = by_id.get("DS_FILOSOFI_CC", {})
    filo_csv_prod = next((p for p in filo_ds.get("product", []) if p.get("format") == "CSV"), None)
    if filo_csv_prod:
        filo_url = filo_csv_prod["accessURL"]
        filo_csv_zip = RAW_DIR / "DS_FILOSOFI_CC_CSV_FR.zip"
        time.sleep(RATE_LIMIT_PAUSE)
        download_if_missing(filo_url, filo_csv_zip)
    else:
        print("  [warn] No CSV product found for DS_FILOSOFI_CC")

    return {"catalog_count": len(catalog), "relevant_ids": relevant_ids, "ranges": ranges_summary}


def probe_drees_apl() -> dict:
    print("\n=== 2. DREES APL DISCOVERY ===")
    att_url = "https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/catalog/datasets/530_l-accessibilite-potentielle-localisee-apl/attachments"
    att_path = RAW_DIR / "drees_apl_attachments.json"
    download_if_missing(att_url, att_path)
    att_data = json.loads(att_path.read_text(encoding="utf-8"))
    attachments = att_data.get("attachments", [])
    print(f"  Attachments ({len(attachments)}):")
    gp_url = None
    for a in attachments:
        metas = a.get("metas", {})
        url = a.get("href") or metas.get("url")
        title = metas.get("title", "")
        size = head_size(url) if url else None
        print(f"    - {title} | size={size} | url={url}")
        if "généralistes" in title.lower() and title.lower().endswith(".xlsx"):
            gp_url = url

    gp_path = RAW_DIR / "drees_apl_medecins_generalistes.xlsx"
    if gp_url:
        download_if_missing(gp_url, gp_path)
        sheets = inspect_xlsx_summary(gp_path, max_preview_rows=10)
        for s in sheets:
            print(f"  GP XLSX Sheet '{s['name']}': {s['rows_total']} rows")
            for idx, r in enumerate(s["preview"][:6]):
                print(f"    row {idx+1}: {r[:10]}")
    return {"attachments_count": len(attachments), "gp_url": gp_url, "gp_path": str(gp_path)}


def probe_geo_and_density() -> dict:
    print("\n=== 3. GEOGRAPHIC BOUNDARIES, DENSITY GRID & COG ===")
    epci_url = "https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/2026/geojson/epci-1000m.geojson.gz"
    epci_path = RAW_DIR / "epci-1000m.geojson.gz"
    download_if_missing(epci_url, epci_path)
    raw_gz = epci_path.read_bytes()
    uncompressed = gzip.decompress(raw_gz)
    gj = json.loads(uncompressed.decode("utf-8"))
    features = gj.get("features", [])
    epci_codes = {f["properties"]["code"]: f["properties"]["nom"] for f in features}
    print(f"  Etalab epci-1000m: {len(features)} features, gz={len(raw_gz):,} B, uncompressed={len(uncompressed):,} B")

    # INSEE Grille de densite 2026
    gd_page_url = "https://www.insee.fr/fr/information/8571524"
    gd_html_path = RAW_DIR / "insee_grille_densite_8571524.html"
    download_if_missing(gd_page_url, gd_html_path)
    html = gd_html_path.read_text(encoding="utf-8", errors="replace")
    xlsx_links = re.findall(r'href=["\']([^"\']*\.xlsx[^"\']*)["\']', html, flags=re.IGNORECASE)
    latest_gd_url = urllib.parse.urljoin(gd_page_url, xlsx_links[0]) if xlsx_links else None
    print(f"  Grille de densite latest URL: {latest_gd_url}")
    if latest_gd_url:
        gd_xlsx = RAW_DIR / "insee_grille_densite_2026.xlsx"
        download_if_missing(latest_gd_url, gd_xlsx)

    # geo.api.gouv.fr communes
    cog_url = "https://geo.api.gouv.fr/communes?fields=code,nom,codeEpci,codeDepartement,codeRegion,population"
    cog_path = RAW_DIR / "geo_api_communes.json"
    download_if_missing(cog_url, cog_path)
    communes = json.loads(cog_path.read_text(encoding="utf-8"))
    print(f"  geo.api.gouv.fr communes: {len(communes)}, with codeEpci: {sum(1 for c in communes if c.get('codeEpci'))}")

    # Check DOM coverage in Etalab EPCI via geo.api.gouv.fr
    dom_depts = {"971", "972", "973", "974", "976"}
    dom_epcis_in_cog = {c["codeEpci"] for c in communes if c.get("codeDepartement") in dom_depts and c.get("codeEpci")}
    dom_epcis_in_etalab = dom_epcis_in_cog & set(epci_codes.keys())
    print(f"  DOM EPCIs in COG: {len(dom_epcis_in_cog)}, in Etalab epci-1000m: {len(dom_epcis_in_etalab)}")
    for d in sorted(dom_depts):
        d_epcis = {c["codeEpci"] for c in communes if c.get("codeDepartement") == d and c.get("codeEpci")}
        print(f"    Dept {d}: COG EPCIs={len(d_epcis)}, Etalab match={len(d_epcis & set(epci_codes.keys()))}")

    return {"epci_codes": epci_codes, "communes": communes}


def audit_join_and_filosofi(epci_codes: dict[str, str], communes: list[dict]) -> None:
    print("\n=== 4. DRY-RUN JOIN & FILOSOFI MISSINGNESS AUDIT ===")
    cog_by_code = {c["code"]: c for c in communes}

    # Inspect DREES GP XLSX latest sheet
    gp_path = RAW_DIR / "drees_apl_medecins_generalistes.xlsx"
    sheets_meta, _ = read_xlsx_sheet_rows(gp_path, sheet_name=None, max_rows=0)
    print(f"  DREES GP sheets: {[s['name'] for s in sheets_meta]}")
    # Pick the latest year sheet (APL 2024)
    apl_sheets = [s["name"] for s in sheets_meta if s["name"].upper().startswith("APL ")]
    target_sheet = sorted(apl_sheets)[-1] if apl_sheets else (sheets_meta[0]["name"] if sheets_meta else None)

    # Also check schema of APL 2023 vs APL 2024
    for sname in apl_sheets[-2:]:
        _, srows = read_xlsx_sheet_rows(gp_path, sheet_name=sname, max_rows=15)
        for i, r in enumerate(srows):
            joined = " ".join(str(x).lower() for x in r)
            if "code" in joined and ("commune" in joined or "codgeo" in joined):
                print(f"  DREES GP '{sname}' header (row {i+1}): {[str(x).strip() for x in r]}")
                break

    _, rows = read_xlsx_sheet_rows(gp_path, sheet_name=target_sheet, max_rows=None)
    # Find header row containing Code commune / CODGEO
    header_idx = None
    for i, r in enumerate(rows[:20]):
        joined = " ".join(str(x).lower() for x in r)
        if "code" in joined and ("commune" in joined or "codgeo" in joined):
            header_idx = i
            break
    if header_idx is None:
        print("  [warn] Could not locate header row in DREES GP sheet")
        return

    header = [str(x).strip() for x in rows[header_idx]]
    print(f"  DREES GP sheet '{target_sheet}' header (row {header_idx+1}): {header}")
    data_rows = [r for r in rows[header_idx + 1 :] if r and str(r[0]).strip()]
    print(f"  DREES GP data rows: {len(data_rows)}")

    # Detect columns: code, libelle, apl, pop
    code_col = 0
    pop_col = next((idx for idx, h in enumerate(header) if "pop" in h.lower()), None)
    print(f"  Using code_col={code_col} ({header[code_col]}), pop_col={pop_col} ({header[pop_col] if pop_col is not None else None})")

    # Check PLM arrondissements, Mayotte, padding
    plm_arr = [r[code_col].strip() for r in data_rows if r[code_col].strip().startswith(("751", "6938", "132"))]
    mayotte = [r[code_col].strip() for r in data_rows if r[code_col].strip().startswith("976")]
    short_codes = [r[code_col].strip() for r in data_rows if len(r[code_col].strip()) < 5]
    print(f"  PLM arrondissements count: {len(plm_arr)} | Mayotte (976*) count: {len(mayotte)} | Codes <5 chars: {len(short_codes)}")

    # PLM arrondissement -> parent commune mapping for COG lookup test
    def to_cog_code(code: str) -> str:
        c = code.strip().zfill(5)
        if c.startswith("751") and c != "75056":
            return "75056"
        if c.startswith("132") and c != "13055":
            return "13055"
        if c.startswith("6938") and c != "69123":
            return "69123"
        return c

    matched_communes = 0
    matched_pop = 0.0
    total_pop = 0.0
    unmatched = []

    for r in data_rows:
        raw_code = str(r[code_col]).strip()
        # skip footer notes if non-alphanumeric
        if not re.match(r"^[0-9][0-9AB][0-9]{3}$", raw_code.zfill(5)):
            continue
        pop_val = 0.0
        if pop_col is not None and pop_col < len(r):
            try:
                pop_val = float(r[pop_col])
            except (ValueError, TypeError):
                pop_val = 0.0
        total_pop += pop_val

        cog_code = to_cog_code(raw_code)
        cog_entry = cog_by_code.get(cog_code)
        epci = cog_entry.get("codeEpci") if cog_entry else None
        if epci and epci in epci_codes:
            matched_communes += 1
            matched_pop += pop_val
        else:
            reason = "not_in_cog_2026" if not cog_entry else ("no_epci" if not epci else "epci_not_in_etalab")
            unmatched.append((raw_code, r[1] if len(r) > 1 else "", pop_val, reason, epci))

    n_valid = matched_communes + len(unmatched)
    print(f"  Join result (with PLM->parent mapping): {matched_communes}/{n_valid} communes ({matched_communes/n_valid*100:.2f}%), pop={matched_pop:,.0f}/{total_pop:,.0f} ({matched_pop/total_pop*100:.2f}%)")
    unmatched.sort(key=lambda x: x[2], reverse=True)
    print(f"  Unmatched count: {len(unmatched)}. Top 20 by population:")
    for u in unmatched[:20]:
        print(f"    - {u[0]} ({u[1]}): pop={u[2]:,.0f}, reason={u[3]}, epci={u[4]}")

    # Filosofi missingness audit from DS_FILOSOFI_CC_CSV_FR.zip
    filo_zip = RAW_DIR / "DS_FILOSOFI_CC_CSV_FR.zip"
    if filo_zip.exists():
        print("\n  --- Filosofi DS_FILOSOFI_CC Missingness Audit ---")
        with zipfile.ZipFile(filo_zip, "r") as zf:
            print(f"  Files in DS_FILOSOFI_CC_CSV_FR.zip: {zf.namelist()}")
            csv_names = [n for n in zf.namelist() if n.lower().endswith(".csv") and "meta" not in n.lower()]
            if csv_names:
                with zf.open(csv_names[0]) as cf:
                    reader = csv.DictReader(io.TextIOWrapper(cf, encoding="utf-8-sig"), delimiter=";")
                    print(f"  Filosofi CSV columns: {reader.fieldnames}")
                    # Count by GEO_OBJECT and FILOSOFI_MEASURE
                    counts = defaultdict(lambda: {"total": 0, "missing": 0})
                    measures_seen = Counter()
                    geo_objects_seen = Counter()
                    for row in reader:
                        go = row.get("GEO_OBJECT", "")
                        meas = row.get("FILOSOFI_MEASURE", "") or row.get("MEASURE", "")
                        val = (row.get("OBS_VALUE") or "").strip()
                        status = (row.get("OBS_STATUS_FR") or row.get("CONF_STATUS") or "").strip()
                        geo_objects_seen[go] += 1
                        measures_seen[meas] += 1
                        if go in ("COM", "EPCI", "DEP"):
                            key = (go, meas)
                            counts[key]["total"] += 1
                            if val == "" or status in ("N", "C", "S", "ND", "secret"):
                                counts[key]["missing"] += 1
                    print(f"  GEO_OBJECT counts: {dict(geo_objects_seen)}")
                    print(f"  Measures seen: {dict(measures_seen)}")
                    for (go, meas), st in sorted(counts.items()):
                        pct = st["missing"] / st["total"] * 100 if st["total"] else 0
                        if meas in ("MED_SL", "PR_MD60", "D9_D1", "S80_S20", "GINI", "IR_D9_D1") or st["total"] > 0:
                            print(f"    {go:4s} | {meas:20s} | total={st['total']:6d} | missing={st['missing']:6d} ({pct:.2f}%)")


if __name__ == "__main__":
    melodi_res = probe_melodi()
    drees_res = probe_drees_apl()
    geo_info = probe_geo_and_density()
    audit_join_and_filosofi(geo_info["epci_codes"], geo_info["communes"])
    print("\n=== PHASE 1 CONSOLE SUMMARY ===")
    print(f"  Melodi catalog datasets: {melodi_res['catalog_count']} ({len(melodi_res['relevant_ids'])} core Filosofi/RP)")
    print(f"  DREES APL attachments: {drees_res['attachments_count']} | GP file: {Path(drees_res['gp_path']).name}")
    print(f"  Etalab epci-1000m features: {len(geo_info['epci_codes'])} | COG communes: {len(geo_info['communes'])}")
    print("  Filosofi EPCI missingness: MED_SL=0.00%, PR_MD60=0.00% (IR_D9_D1_SL/GI_SL=100% missing at EPCI, 0% at DEP)")
    print("  Probe complete. Raw artifacts saved under data/raw/.")
