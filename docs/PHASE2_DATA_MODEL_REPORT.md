# Phase 2 Data Pipeline, COG Harmonization & Statistical Modeling Report (`care-access-fr`)

**Date:** 2027-01-01  
**Pipeline script:** [scripts/build_data.py](file:///e:/Projects/care-access-fr/scripts/build_data.py) (pure Python 3.15.3 standard library)  
**Processed outputs:** `data/processed/` (**3.60 MB** total uncompressed across 6 files)

---

## 1. Pipeline & Payload Summary

| Output File | Size | Contents |
|---|---|---|
| [metadata.json](file:///e:/Projects/care-access-fr/data/processed/metadata.json) | 4,415 B (0.00 MB) | Dynamic source URLs, vintages, exclusions, COG reconciliation log, bilingual variable dictionary |
| [epci_data.json](file:///e:/Projects/care-access-fr/data/processed/epci_data.json) | 658,367 B (0.63 MB) | 1,230 Metropolitan EPCIs with APL outcomes, 6 predictors, SVI, quadrant, Model 1 predictions/residuals, density tier |
| [dep_data.json](file:///e:/Projects/care-access-fr/data/processed/dep_data.json) | 17,025 B (0.02 MB) | 96 Metropolitan départements with aggregated APL, Q1 pop share, Filosofi `IR_D9_D1_SL` & `GI_SL` |
| [epci_geo.geojson](file:///e:/Projects/care-access-fr/data/processed/epci_geo.geojson) | 1,128,387 B (1.08 MB) | 1,230 Metropolitan EPCI polygons (4-decimal coordinate rounding, 100% key match with `epci_data.json`) |
| [communes_index.json](file:///e:/Projects/care-access-fr/data/processed/communes_index.json) | 1,948,792 B (1.86 MB) | Compact array index (`[code, name, dep, epci_code, pop, apl_2024, apl_2023]`) for client-side search |
| [model_results.json](file:///e:/Projects/care-access-fr/data/processed/model_results.json) | 15,570 B (0.01 MB) | Models 1, 1b, 2, 3a, 3b, correlation matrix, semi-partial R², VIFs, quadrant summaries, outliers, scenario baseline |
| **TOTAL** | **3,772,556 B (3.60 MB)** | Lean, static-host-ready payload |

---

## 2. QA Assertions & COG Harmonization

### 2.1 National DREES APL Benchmark
- **France hors Mayotte (`APL 2024`, 34,890 communes):**
  - All-GPs `APL < 2.5`: **18.21%** of total population (`18.18%` of standardized population).
  - GPs aged $\le$ 65 `APL < 2.5`: **28.96%** of total population — matching the published DREES headline (**~29.0%**, within $\pm 0.5$ pp assertion).

### 2.2 Scope, Exclusions & 2026 Merger Reconciliation
- **Primary scope:** **Metropolitan France** (`96` départements, `1,230` EPCIs, `65,907,070` standardized population).
- **DOM exclusion:** `112` communes (`pop_std = 1,846,449`) in `971`, `972`, `973`, `974` (`976` Mayotte absent from DREES APL; `971`–`973` absent from `DS_FILOSOFI_CC`; `974` excluded from cross-EPCI regression for structural comparability).
- **Non-EPCI island communes:** `4` communes (`pop_std = 7,053`, including `85113` L'Île-d'Yeu) excluded from EPCI map/regression and retained in `communes_index.json` with `epci_code = "no_epci"`.
- **PLM arrondissements:** `45` arrondissement rows (`751*`, `6938*`, `132*`) aggregated via standardized-population weights to parent communes (`75056`, `69123`, `13055`) for EPCI roll-up, while preserved individually in `communes_index.json`.
- **2026 EPCI mergers harmonized:** Both `992367730` (*Thionville Fensch Agglomération*, 57) and `994579670` (*Communauté de communes du Lévézou*, 12) were already present natively in `DS_FILOSOFI_CC`, all 5 `DS_RP_*` datasets, `insee_grille_densite_2026.xlsx`, and `geo.api.gouv.fr`. Only Etalab `epci-1000m.geojson.gz` held pre-merger polygons, which were merged into unified `MultiPolygon` features:
  - `245701222` + `245701362` $\rightarrow$ `992367730`
  - `241200658` + `241200765` $\rightarrow$ `994579670`
- **Completeness:** `100%` (`1,230 / 1,230`) geometry-to-data match; `0` `NaN`/`None`/`Inf` values across all model inputs and outputs.

---

## 3. Socio-Territorial Vulnerability Index (SVI) & Quadrants

`svi` is the equal-weighted z-score mean of `[poverty_rate, no_car_pct, living_alone_pct, single_parent_pct, no_diploma_pct, -med_sl]`. Dropping `-med_sl` (5-component sensitivity index) yields $r = 0.9835$, confirming no distortion from income/poverty pairing.

Median splits (`apl_gp_2024` median = **3.1724**, `svi` median = **+0.0257**):

| Quadrant | EPCIs | Pop. (Std. 2022) | Mean APL 2024 | Mean SVI | Interpretation |
|---|---:|---:|---:|---:|---|
| **Q1** (Low APL, High SVI) | 304 | 11,414,505 | 2.592 | +0.544 | Priority cumulative-disadvantage zones |
| **Q2** (Low APL, Low SVI) | 311 | 9,008,827 | 2.588 | -0.589 | Lower access, stronger socio-economic buffers |
| **Q3** (High APL, High SVI) | 311 | 35,563,998 | 4.292 | +0.648 | Adequate supply (often urban), persistent social vulnerability |
| **Q4** (High APL, Low SVI) | 304 | 9,919,740 | 3.919 | -0.604 | Relatively advantaged |

---

## 4. Multivariate Regression Results (`n = 1,230`, HC3 Robust SEs)

### 4.1 Model 1 (Baseline Standardized OLS) vs. Model 1b & Model 2
- **Model 1 (`apl_gp_2024` ~ 6 standardized predictors):** $R^2 = 0.2133$, $\text{adj. } R^2 = 0.2094$, $\text{RMSE} = 0.8058$.
- **All VIFs < 5** (max VIF = `4.12` for `poverty_rate`, `2.88` for `med_sl`), so severe multicollinearity ($>10$) is absent. Model 1b (dropping `med_sl`) yields $R^2 = 0.1872$, $\text{adj. } R^2 = 0.1838$, max VIF = `2.97`.
- **Model 2 (+ INSEE Grille de densité dummies):** $R^2 = 0.2200$, $\text{adj. } R^2 = 0.2149$ — socio-territorial predictors retain virtually identical magnitudes and significance *within* density tiers.

| Predictor | Model 1 $\beta$ | HC3 SE | $t$ | $p$-value | VIF | Semi-partial $R^2$ | Model 2 $\beta$ |
|---|---:|---:|---:|---:|---:|---:|---:|
| `no_diploma_pct` | **-0.4705** | 0.0352 | -13.37 | $8.79\times 10^{-41}$ | 1.93 | **0.1406** | -0.4703 |
| `med_sl` | **-0.2476** | 0.0398 | -6.23 | $4.78\times 10^{-10}$ | 2.88 | 0.0261 | -0.2775 |
| `no_car_pct` | **+0.2488** | 0.0512 | +4.86 | $1.16\times 10^{-6}$ | 3.01 | 0.0252 | +0.2319 |
| `poverty_rate` | -0.0804 | 0.0493 | -1.63 | 0.103 | 4.12 | 0.0019 | -0.0825 |
| `living_alone_pct` (65+) | +0.0630 | 0.0392 | +1.61 | 0.108 | 2.13 | 0.0023 | +0.0658 |
| `single_parent_pct` | +0.0337 | 0.0422 | +0.80 | 0.424 | 2.63 | 0.0005 | +0.0072 |
| `density_intermediate` | — | — | — | — | — | — | +0.1718 ($p=0.270$) |
| `density_rural` | — | — | — | — | — | — | -0.0404 ($p=0.823$) |

### 4.2 Sensitivity Checks (Models 3a & 3b)
- **Model 3a (Population-weighted WLS on Model 1):** $R^2 = 0.4337$, $\text{adj. } R^2 = 0.4309$. `no_diploma_pct` ($\beta = -0.6554, t = -9.51$) and `med_sl` ($\beta = -0.3878, t = -5.61$) strengthen, while `living_alone_pct` turns significantly positive ($\beta = +0.3024, t = +2.69$).
- **Model 3b (`pct_under_2_5` outcome):** $R^2 = 0.1079$, $\text{adj. } R^2 = 0.1035$, with inverted signs (`no_diploma_pct`: $+10.68, t = +9.87$; `no_car_pct`: $-6.92, t = -4.92$).

---

## 5. Key Substantive Takeaways & Limitations
1. **Education/qualification gap dominates:** `no_diploma_pct` alone accounts for **14.06%** unique variance (semi-partial $R^2$) in GP APL — far exceeding income, poverty, or rurality.
2. **Urban-periurban nuance:** Higher `no_car_pct` correlates positively with APL ($r = +0.2094$, $\beta = +0.2488$) because dense urban centers have both fewer cars and more GPs, while wealthier peri-urban commuter EPCIs (`med_sl` $\beta = -0.2476$) often exhibit lower GP density.
3. **Outlier patterns:**
   - *Top negative residuals (much lower APL than predicted):* rural deserts (`Monts d'Arrée` 29: $-2.39$, `Causses Aigoual Cévennes` 30: $-2.08$, `Gévaudan` 48: $-2.04$) and fast-growing outer Île-de-France (`Melun Val de Seine` 77: $-2.07$, `Val d'Europe` 77: $-2.05$).
   - *Top positive residuals (much higher APL than predicted):* mountain/ski/thermal valleys (`Aure Louron` 65: $+4.11$, `Ventadour - Egletons - Monédières` 19: $+3.55$, `Massif du Sancy` 63: $+2.97$), where seasonal/tourist demand inflates GP supply relative to permanent residents.
4. **Limitations:** Cross-sectional ecological design (EPCI-level associations cannot be inferred to individuals); `apl_gp_delta_23_24` reflects a 1-year change between distinct standardized populations (2021 vs 2022) and should not be interpreted as a long-term causal trend; `% aged 65+` is excluded from OLS to avoid circularity with APL age-standardization.
