# Phase 1 Data Probe & Schema Verification Report (`care-access-fr`)

**Date:** 2027-01-01  
**Probe script:** [scripts/probe_sources.py](file:///e:/Projects/care-access-fr/scripts/probe_sources.py) (Python 3.15.3 standard library only; zero external dependencies)  
**Raw artifacts directory:** `data/raw/` (gitignored)

---

## 1. Recommended Exact Dataset IDs & URLs for Phase 2

### 1.1 Target Variable — DREES APL (Accessibilité Potentielle Localisée)
- **Catalog Attachments Endpoint:**  
  `https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/catalog/datasets/530_l-accessibilite-potentielle-localisee-apl/attachments`
- **Primary GP File (7,340,452 bytes):**  
  `https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/catalog/datasets/530_l-accessibilite-potentielle-localisee-apl/attachments/indicateur_d_apl_aux_medecins_generalistes_xlsx`  
  (`Indicateur d'APL aux médecins généralistes.xlsx`)
- **Workbook Sheets:** `Paramètres` (45 rows), `APL 2022` (34,973 rows), `APL 2023` (34,973 rows), `APL 2024` (34,899 rows total; 34,890 valid commune data rows starting after row 8 header).
- **Other Professions (separate `.xlsx` attachments, NOT sheets inside the GP workbook):**
  - Infirmiers: `.../attachments/indicateur_d_apl_aux_infirmiers_xlsx` (4,993,560 bytes)
  - Kinésithérapeutes: `.../attachments/indicateur_d_apl_aux_kinesitherapeutes_xlsx` (5,178,955 bytes)
  - Chirurgiens-dentistes: `.../attachments/indicateur_d_apl_aux_chirurgiens_dentistes_xlsx` (4,908,165 bytes)
  - Sages-femmes: `.../attachments/indicateur_d_apl_aux_sages_femmes_xlsx` (5,980,103 bytes)
- **Commune Code Format & Coverage:**
  - `Code commune INSEE` is 5-character zero-padded (`0` codes `< 5` chars).
  - **PLM Arrondissements:** 45 arrondissement rows (`75101`–`75120`, `69381`–`69389`, `13201`–`13216`) are reported instead of parent commune codes (`75056`, `69123`, `13055`).
  - **Mayotte (`976*`):** Excluded (`0` rows; *"Champ : ... France hors Mayotte"*).
  - **Schema change 2023 → 2024:** Column 4 changed from `APL aux médecins généralistes de 65 ans et moins` (2023) to `APL aux médecins généralistes de 65 ans ou moins` (2024), and population columns shifted from 2021 to 2022 reference populations. Phase 2 should match columns by normalized prefix/regex rather than exact string.

### 1.2 Socio-Economic & Demographic Predictors — INSEE Melodi API
Discovered live from `https://api.insee.fr/melodi/catalog/all` (167 total datasets; 20 core Filosofi & non-IRIS/non-TD RP datasets).

> **Important API URL finding:** Bulk CSV URLs include the vintage year in the filename (e.g. `DS_FILOSOFI_CC_2023_CSV_FR`), **not** `{id}_CSV_FR`. Calling `/file/{id}/{id}_CSV_FR` returns HTTP 400. Phase 2 must read `product[format=="CSV"].accessURL` dynamically from `/catalog/all`.

| Domain | Melodi Dataset ID | Title (FR) | Latest Vintage | Geo Levels | Verified Bulk CSV `accessURL` |
|---|---|---|---|---|---|
| **Income & Poverty** | `DS_FILOSOFI_CC` | Niveau de vie, taux de pauvreté, décomposition du revenu disponible en 2023 | `2023` | `COM`, `EPCI`, `DEP`, `REG`, `FRANCE`, `ARM`, `BV2022`, `ZE2020`, etc. | `https://api.insee.fr/melodi/file/DS_FILOSOFI_CC/DS_FILOSOFI_CC_2023_CSV_FR` (5,352,911 B) |
| **Car Ownership** | `DS_RP_LOGEMENT_PRINC` | Logements - Principaux indicateurs (dossier complet) | `2023` (`2012..2023`) | `COM`, `EPCI`, `DEP`, `REG`, `FRANCE`, `ARM`, etc. | `https://api.insee.fr/melodi/file/DS_RP_LOGEMENT_PRINC/DS_RP_LOGEMENT_PRINC_2023_CSV_FR` (97,954,253 B) |
| **Living Alone / Elderly Alone** | `DS_RP_MENAGES_PRINC` | Ménages et couple – Principaux indicateurs (dossier complet) | `2023` (`2012..2023`) | `COM`, `EPCI`, `DEP`, `REG`, `FRANCE`, `ARM`, etc. | `https://api.insee.fr/melodi/file/DS_RP_MENAGES_PRINC/DS_RP_MENAGES_PRINC_2023_CSV_FR` (35,782,638 B) |
| **Household Type (Alt.)** | `DS_RP_MENAGES_COMP` | Ménages – Principaux indicateurs (dossier complet) | `2023` (`2012..2023`) | `COM`, `EPCI`, `DEP`, `REG`, `FRANCE`, `ARM`, etc. | `https://api.insee.fr/melodi/file/DS_RP_MENAGES_COMP/DS_RP_MENAGES_COMP_2023_CSV_FR` (31,807,348 B) |
| **Single-Parent Families** | `DS_RP_FAMILLE_COMP` | Famille – Principaux indicateurs (dossier complet) | `2023` (`2012..2023`) | `COM`, `EPCI`, `DEP`, `REG`, `FRANCE`, `ARM`, etc. | `https://api.insee.fr/melodi/file/DS_RP_FAMILLE_COMP/DS_RP_FAMILLE_COMP_2023_CSV_FR` (11,043,483 B) |
| **Education / No Diploma** | `DS_RP_DIPLOMES_PRINC` | Diplômes et Formation – Principaux indicateurs (dossier complet) | `2023` (`2012..2023`) | `COM`, `EPCI`, `DEP`, `REG`, `FRANCE`, `ARM`, etc. | `https://api.insee.fr/melodi/file/DS_RP_DIPLOMES_PRINC/DS_RP_DIPLOMES_PRINC_2023_CSV_FR` (25,725,242 B) |
| **Population & Age (Context)** | `DS_RP_POPULATION_PRINC` | Évolution et structure de la population - Principaux indicateurs (dossier complet) | `2023` (`2012..2023`) | `COM`, `EPCI`, `DEP`, `REG`, `FRANCE`, `ARM`, etc. | `https://api.insee.fr/melodi/file/DS_RP_POPULATION_PRINC/DS_RP_POPULATION_PRINC_2023_CSV_FR` (32,699,741 B) |

### 1.3 Geographic Boundaries, Density Grid & COG Crosswalk
- **Etalab EPCI Polygons (2026):**  
  `https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/2026/geojson/epci-1000m.geojson.gz`  
  - 1,255 features; 321,924 B compressed / 1,151,866 B uncompressed.
  - Properties: `{"code": "<9-digit SIREN>", "nom": "<EPCI name>"}`.
  - DOM coverage: All 23 DOM EPCIs (`971`: 6, `972`: 3, `973`: 4, `974`: 5, `976`: 5) are present.
- **INSEE Grille de densité (2026 geography, published 15/05/2026):**  
  Page: `https://www.insee.fr/fr/information/8571524`  
  Latest `.xlsx`: `https://www.insee.fr/fr/statistiques/fichier/8571524/fichier_diffusion_2026.xlsx` (2,409,302 B)  
  - Sheets: `Maille communale` (34,880 rows), `Maille EPCI` (1,258 rows), `Maille Bassin de Vie` (1,823 rows), `Maille départementale` (106 rows), `Documentation` (13 rows).
  - `Maille EPCI` header (row 4): `Code EPCI`, `Libellé des ECPI`, `Degré de densité (3 postes)`, `Libellé degré de densité (3 postes)`, `Population municipale 2023`, `Part population dans niveau 1`, `Part population dans niveau 2`, `Part population dans niveau 3`.
- **Commune-to-EPCI Crosswalk (`geo.api.gouv.fr`):**  
  `https://geo.api.gouv.fr/communes?fields=code,nom,codeEpci,codeDepartement,codeRegion,population`  
  - 34,969 communes returned; 34,871 have `codeEpci`. Cleanest live JSON crosswalk.

---

## 2. Verified Geographic Scope Recommendation

**Recommendation: Metropolitan France (`96` départements, `~1,230` EPCIs) as the primary modeling & map scope.**
- **Why:** `DS_FILOSOFI_CC` (2023) covers **97 départements = 96 Metropolitan départements + La Réunion (`974`)**. It **excludes** Guadeloupe (`971`), Martinique (`972`), Guyane (`973`), and Mayotte (`976`).
- Meanwhile, DREES APL covers France hors Mayotte (`971`, `972`, `973`, `974` included; `976` excluded).
- Restricting the primary regression & choropleth to **Metropolitan France** ensures 100% Filosofi coverage (`0.00%` missingness at EPCI level) and avoids mixing structurally distinct overseas healthcare systems into the same regression coefficients. (La Réunion `974` can optionally be shown in a separate DOM callout if desired.)

---

## 3. EPCI Join Rate & Filosofi Missingness Audit

### 3.1 Dry-Run Join (`APL 2024` communes → `geo.api.gouv.fr` EPCI → Etalab `epci-1000m`)
With PLM arrondissements (`45` codes) mapped to their parent commune (`75056`, `69123`, `13055`):
- **Communes matched:** `34,844 / 34,890` (**99.87%**)
- **Population matched (standardized 2022):** `67,584,751 / 67,760,573` (**99.74%**)
- **Unmatched communes (`46` total):**
  - **2026 EPCI mergers not yet reflected in Etalab `epci-1000m` (`epci_not_in_etalab`):** e.g., `992367730` (Thionville, Yutz, Hayange, Fameck, Florange, etc. — Etalab still has pre-merger `245701222` CA du Val de Fensch and `245701362` CA Portes de France-Thionville) and `994579670` (Flavin, Pont-de-Salars in Aveyron).
  - **Island communes without EPCI (`no_epci`):** e.g., `85113` (L'Île-d'Yeu, pop 5,279), plus small islands (Bréhat, Sein, Ouessant, etc.).

### 3.2 Filosofi `DS_FILOSOFI_CC` Statistical Secrecy & Missingness
| Level | Total Units | `MED_SL` (Median Std. of Living) Missing | `PR_MD60` (Poverty Rate 60%) Missing | `IR_D9_D1_SL` (D9/D1 Ratio) & `GI_SL` (Gini) Missing |
|---|---|---|---|---|
| **Commune (`COM`)** | 34,768 | 3,974 (**11.43%**) | 29,526 (**84.92%**) | 34,768 (**100.00%**) |
| **EPCI (`EPCI`)** | 1,235 | 0 (**0.00%**) | 0 (**0.00%**) | 1,235 (**100.00%**) |
| **Département (`DEP`)** | 97 | 0 (**0.00%**) | 0 (**0.00%**) | 0 (**0.00%**) |

**Takeaway:** EPCI is the ideal analytical unit — `MED_SL` and `PR_MD60` have **0.00% missingness** across all 1,235 EPCIs, whereas commune-level `PR_MD60` is 84.92% suppressed. Inequality ratios (`IR_D9_D1_SL`, `GI_SL`) are unavailable at EPCI level in `DS_FILOSOFI_CC` (available at `DEP` level only).

---

## 4. Verified Non-Circular Predictor Variables (5–8 Predictors)

All predictors below are verified directly in `/range/{id}` or `.xlsx` schemas at `EPCI` level and are **distinct from APL's embedded inputs** (age-standardized GP demand weights & GP supply):

| # | Predictor Concept | Dataset / Source | Exact Dimension & Modality Codes (Denominator) |
|---|---|---|---|
| 1 | **Median Standard of Living (€/yr)** | `DS_FILOSOFI_CC` | `FILOSOFI_MEASURE=MED_SL`, `GEO_OBJECT=EPCI` |
| 2 | **Poverty Rate (60% median, %)** | `DS_FILOSOFI_CC` | `FILOSOFI_MEASURE=PR_MD60`, `GEO_OBJECT=EPCI` |
| 3 | **Households Without a Car (%)** | `DS_RP_LOGEMENT_PRINC` | `CARS=C0` / `CARS=_T` (`OCS=DW_MAIN`, `RP_MEASURE=DWELLINGS`, `_T` on other dims) |
| 4 | **One-Person Households (%)** | `DS_RP_MENAGES_COMP` | `TPH=11` / `TPH=_T` (`OCS=DW_MAIN`, `RP_MEASURE=DWELLINGS`, `PCS=_T`) |
| 5 | **Elderly (80+) Living Alone (per 80+ or 15+ pop)** | `DS_RP_MENAGES_PRINC` | `NOC=P1`, `AGE=Y_GE80`, `RP_MEASURE=ONEPERS` / `POP` (`OCS=DW_MAIN`, `_T` on other dims) |
| 6 | **Single-Parent Families (%)** | `DS_RP_FAMILLE_COMP` | `TFN=1` / `TFN=_T` (`RP_MEASURE=NBFAM`, `NCH=_T`) |
| 7 | **Population 15+ With No/CEP Diploma (%)** | `DS_RP_DIPLOMES_PRINC` | `EDUC=001T100_RP` / `EDUC=_T` (`AGE=Y_GE15`, `SEX=_T`, `RP_MEASURE=POP`) |
| 8 | **Rural Population Share (%)** | `fichier_diffusion_2026.xlsx` (`Maille EPCI`) | `Part population dans niveau 3` (continuous 0–100% rural/sparse share) |

**Flagged Separately (Descriptive Context ONLY — Do NOT include in APL regression to avoid circularity):**
- `DS_RP_POPULATION_PRINC`: `AGE=_T` (total population), `AGE=Y_GE65` (65+ share), `AGE=Y_GE80` (80+ share), `AGE=Y_LT15` (<15 share) — because DREES APL already embeds age-specific GP consumption weights in its denominator (`Population standardisée`).

---

## 5. Automation & Blockers / Surprises

### 5.1 Live GitHub Actions Update Cadence
- **Fully API-automated (no key required):**
  - INSEE Melodi (`/catalog/all` → `product[format=="CSV"].accessURL`): Filosofi & all RP datasets.
  - `geo.api.gouv.fr/communes`: Live COG commune-to-EPCI crosswalk.
  - Etalab `contours-administratifs`: Predictable annual URL pattern (`/2026/geojson/epci-1000m.geojson.gz`).
- **Attachment/page-scraping required for annual drops:**
  - **DREES APL:** Query `/api/explore/v2.1/catalog/datasets/530_l-accessibilite-potentielle-localisee-apl/attachments` to detect updated `.xlsx` attachments.
  - **INSEE Grille de densité:** Scrape `https://www.insee.fr/fr/information/8571524` for the latest `fichier_diffusion_YYYY.xlsx` link.

### 5.2 Key Blockers / Surprises Discovered
1. **`.xlsx` parsing without `openpyxl`:** Both DREES APL and INSEE Grille de densité are `.xlsx`-only. Python stdlib (`zipfile` + `xml.etree.ElementTree`) works cleanly for Phase 1, though adding `openpyxl` to `requirements.txt` in Phase 2 will simplify sheet/header handling.
2. **Melodi bulk CSV URL pattern:** Must be read from `/catalog/all` (`DS_FILOSOFI_CC_2023_CSV_FR`), not guessed as `{id}_CSV_FR`.
3. **2026 EPCI mergers (`992367730` Thionville, `994579670` Aveyron):** `geo.api.gouv.fr` already uses 2026 merged EPCI SIRENs that are not yet in Etalab's `epci-1000m.geojson.gz`. Phase 2 should dissolve those pre-merger polygons in Etalab GeoJSON (or map those SIRENs) so Thionville (~130k residents) is not dropped from the map.
4. **Filosofi EPCI inequality suppression:** `IR_D9_D1_SL` and `GI_SL` are 100% suppressed at `EPCI` level in `DS_FILOSOFI_CC` (available at `DEP` level only).
5. **PLM arrondissements in DREES APL:** 45 arrondissement rows must be population-weighted-averaged up to `75056`, `69123`, `13055` before EPCI aggregation.
