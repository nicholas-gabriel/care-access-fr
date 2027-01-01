# Analytical Research Brief / Note d'analyse : CareGap FR / AccèsSoins FR

**Primary Care Accessibility & Socio-Territorial Vulnerability Across Metropolitan French EPCIs**  
**Accessibilité aux médecins généralistes et vulnérabilité socio-territoriale dans les EPCI métropolitains**

---

## 1. Research Question / Problématique

**[EN]** Standard "medical desert" maps rank territories solely by GP supply (`APL < 2.5`). Yet two territories with identical GP availability face very different barriers depending on whether residents have cars, higher education, financial buffers, or live alone at age 65+. **CareGap FR** combines DREES's *Accessibilité Potentielle Localisée* (APL) with INSEE's socio-economic and mobility indicators across all **1,230 Metropolitan EPCIs** to identify where low medical access compounds socio-territorial vulnerability.

**[FR]** Les cartes classiques des « déserts médicaux » se limitent au seuil d'offre (`APL < 2,5`). Or, à dotation médicale égale, l'accès réel diffère fortement selon la motorisation, le niveau de diplôme, le niveau de vie ou l'isolement des seniors. **AccèsSoins FR** croise l'APL aux médecins généralistes (DREES) avec les indicateurs socio-territoriaux de l'INSEE sur les **1 230 EPCI métropolitains** afin de repérer les zones de cumul de fragilités.

---

## 2. Data, Harmonization & Non-Circularity / Données, harmonisation et non-circularité

- **Scope & Exclusions:** Primary analysis covers **Metropolitan France** (`96` départements, `1,230` EPCIs, `65,907,070` standardized residents). Overseas *départements* (`971`–`974`, `976`; `112` communes) are excluded because `DS_FILOSOFI_CC` omits `971`, `972`, `973`, and `976` (while `974` is excluded from cross-EPCI regression for structural comparability). Four non-EPCI island communes (`22016`, `29083`, `29155`, `85113` L'Île-d'Yeu; `7,053` standardized residents) are excluded from the EPCI regression/map but remain searchable in `communes_index.json`.
- **COG 2026 & PLM Harmonization:** The `45` municipal arrondissements of Paris, Lyon, and Marseille (`751*`, `6938*`, `132*`) are aggregated to parent communes (`75056`, `69123`, `13055`) using standardized-population weights. Two Jan 1, 2026 EPCI mergers already present in INSEE Melodi and `geo.api.gouv.fr` (`992367730` *Thionville Fensch Agglomération* [57] and `994579670` *CC du Lévézou* [12]) were harmonized in Etalab's `epci-1000m.geojson.gz` by merging their predecessor polygons (`245701222`+`245701362` and `241200658`+`241200765`).
- **Avoiding APL Circularity:** Because DREES APL already embeds age-specific GP consumption weights in its denominator (*population standardisée*), `% aged 65+` is strictly excluded from all OLS/WLS regressions and presented as descriptive context only.

---

## 3. Main Findings / Principaux résultats

1. **Quadrant Typology (Median Splits: `APL = 3.1724`, `SVI = +0.0257`):**
   - **`Q1` (Low APL, High SVI — Priority Zones):** `304` EPCIs, `11.41M` residents, mean APL `2.592`, mean SVI `+0.544`.
   - **`Q2` (Low APL, Low SVI):** `311` EPCIs, `9.01M` residents, mean APL `2.588`, mean SVI `-0.589`.
   - **`Q3` (High APL, High SVI):** `311` EPCIs, **`35.56M`** residents (predominantly dense urban centers combining high GP supply with persistent social vulnerability), mean APL `4.292`, mean SVI `+0.648`.
   - **`Q4` (High APL, Low SVI):** `304` EPCIs, `9.92M` residents, mean APL `3.919`, mean SVI `-0.604`.
2. **Multivariate Drivers (`n = 1,230`, HC3 Robust SEs):**
   - **Model 1 (Standardized OLS, $R^2 = 0.2133$, adj. $R^2 = 0.2094$, max VIF $= 4.12$):** `no_diploma_pct` ($\beta = -0.4705, t = -13.37, p = 8.79\times 10^{-41}$) explains **`14.06%`** unique variance (semi-partial $R^2$). `med_sl` ($\beta = -0.2476, t = -6.23$) and `no_car_pct` ($\beta = +0.2488, t = +4.86$) reflect the urban–periurban gradient (dense cities have fewer cars and more GPs; wealthier peri-urban belts often have lower GP density).
   - **Model 1b (No `med_sl`, $R^2 = 0.1872$) & Model 2 (+ INSEE Density Controls, $R^2 = 0.2200$):** Effects hold within urban, intermediate, and rural tiers.
   - **Model 3a (Population-weighted WLS, $R^2 = 0.4337$):** `no_diploma_pct` strengthens ($\beta = -0.6554, t = -9.51$) and `living_alone_pct` (65+) turns positive ($\beta = +0.3024, t = +2.69$).
3. **Notable Residual Outliers:**
   - *Negative residuals (underserved vs. prediction):* Rural deserts such as *Monts d'Arrée* (29, `-2.39`), *Causses Aigoual Cévennes* (30, `-2.08`), and *Gévaudan* (48, `-2.04`), alongside fast-growing outer Île-de-France agglomerations (*Melun Val de Seine* 77, `-2.07`; *Val d'Europe* 77, `-2.05`).
   - *Positive residuals (oversupplied vs. prediction):* Mountain/ski/thermal valleys such as *Aure Louron* (65, `+4.11`), *Ventadour - Egletons - Monédières* (19, `+3.55`), and *Massif du Sancy* (63, `+2.97`), where seasonal visitor demand inflates GP supply relative to permanent residents.

---

## 4. Limitations / Limites

- **Ecological Design:** Associations are measured across EPCIs and must not be inferred to individual patients.
- **1-Year APL Delta (`2023→2024`):** Calculated across distinct DREES standardized reference populations (`2021` vs. `2022`); do not interpret as a multi-year causal trend.
- **Conditional Scenarios (Tab 4):** Uniform `+Δ APL` boosts illustrate arithmetic sensitivity against the `2.5` threshold, not causal forecasts of GP relocation or induced demand.
