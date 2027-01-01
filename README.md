# CareGap FR / AccèsSoins FR

**Primary Care Accessibility (APL) & Socio-Territorial Vulnerability across French EPCIs**  
**Accessibilité potentielle localisée (APL) aux médecins généralistes et vulnérabilité socio-territoriale des EPCI**

Live Demo / Démo en ligne : **[https://nicholas-gabriel.github.io/care-access-fr/](https://nicholas-gabriel.github.io/care-access-fr/)**

---

## English Overview

**CareGap FR** is a static, bilingual (EN/FR) analytical dashboard and reproducible open-data pipeline examining where low General Practitioner (GP) accessibility overlaps with socio-territorial vulnerability across all **1,230 Metropolitan French EPCIs** (96 *départements*, 65.9M standardized residents).

### Key Verified Findings
- **DREES National Benchmark (`APL 2024`, France hors Mayotte):** `18.21%` of total population lives in communes with all-GP `APL < 2.5`, and **`28.96%`** lives in communes where GPs aged $\le$ 65 have `APL < 2.5` (matching DREES's ~`29.0%` headline).
- **Cumulative Disadvantage (`Q1` Priority Zones):** `304` EPCIs (`11.41M` residents, mean APL `2.592`, mean SVI `+0.544`) fall below the Metropolitan median on GP access (`3.172`) *and* above the median on the Socio-Territorial Vulnerability Index (`+0.026`).
- **Education Gap Dominates (`Model 1` HC3 OLS, $R^2 = 0.2133$; Pop-weighted WLS, $R^2 = 0.4337$):** Out-of-school population 15+ without a diploma (`no_diploma_pct`, $\beta = -0.4705, t = -13.37$) accounts for **`14.06%`** unique variance (semi-partial $R^2$), far outweighing income, poverty, or rurality.
- **Urban–Periurban Nuance:** `no_car_pct` ($\beta = +0.2488$) correlates positively with APL while `med_sl` ($\beta = -0.2476$) is negative—not because poverty improves care access, but because dense urban cores combine lower car ownership with higher GP supply, whereas wealthier peri-urban commuter belts often have lower GP density. Adding INSEE density controls (`Model 2`, $R^2 = 0.2200$) confirms these gradients hold within density tiers.

---

## Présentation en français

**AccèsSoins FR** est un tableau de bord analytique statique et bilingue (FR/EN) couplé à un pipeline open-data reproductible (Python pur, bibliothèque standard uniquement), croisant l'accessibilité potentielle localisée (APL) aux médecins généralistes et la vulnérabilité socio-territoriale sur les **1 230 EPCI de France métropolitaine** (96 départements).

### Principaux résultats vérifiés
- **Référence nationale DREES (`APL 2024`, France hors Mayotte) :** `18,21 %` de la population réside dans une commune sous le seuil de `2,5` (tous MG) et **`28,96 %`** sous `2,5` pour les MG de 65 ans ou moins (conforme aux ~`29,0 %` publiés par la DREES).
- **Cumul de vulnérabilités (Zones prioritaires `Q1`) :** `304` EPCI (`11,41 M` d'habitants, APL moyenne `2,592`) cumulent une accessibilité inférieure à la médiane (`3,172`) et une vulnérabilité supérieure à la médiane (`+0,026`).
- **Prédominance du niveau de diplôme (`Modèle 1` MCO HC3, $R^2 = 0,2133$ ; MCP pondéré population, $R^2 = 0,4337$) :** La part des 15 ans+ sans diplôme (`no_diploma_pct`, $\beta = -0,4705, t = -13,37$) explique **`14,06 %`** de variance unique ($R^2$ semi-partiel).
- **Nuance urbain–périurbain :** Le signe positif de `no_car_pct` ($\beta = +0,2488$) et négatif de `med_sl` ($\beta = -0,2476$) reflète la concentration des médecins dans les pôles urbains denses (moins motorisés) par rapport aux couronnes périurbaines aisées.

---

## Local Development / Exécution locale

```bash
# Serve static frontend locally (required for fetch() of data/processed/*.json)
python -m http.server 8000
# Open http://localhost:8000
```

To rebuild `data/processed/` from live/cached open-data sources (pure Python 3.12+ stdlib, zero `pip install`):

```bash
python scripts/probe_sources.py
python scripts/build_data.py
```

---

## Repository Structure

```text
├── index.html                  # Bilingual static UI (Leaflet 1.9.4 + Chart.js 4.4.3)
├── styles.css                  # Institutional OECD/Eurostat stylesheet + print rules
├── app.js                      # Client-side state, map, scatter, regressions, CSV/PDF export, glossary
├── scripts/
│   ├── probe_sources.py        # Phase 1 API discovery & schema verification (stdlib only)
│   └── build_data.py           # Phase 2 ETL, COG harmonization, HC3 OLS/WLS modeling & QA (stdlib only)
├── data/
│   ├── raw/                    # Gitignored raw downloads (Melodi, DREES, Etalab, COG)
│   └── processed/              # Compact web-ready JSON & GeoJSON (3.60 MB total)
├── docs/
│   ├── PHASE1_PROBE_REPORT.md
│   ├── PHASE2_DATA_MODEL_REPORT.md
│   └── RESEARCH_BRIEF.md       # Bilingual analytical policy brief
└── .github/workflows/
    ├── deploy.yml              # GitHub Pages deployment with SHA cache-busting
    └── refresh-data.yml        # Monthly open-data refresh cron (15th at 05:00 UTC)
```

---

## Data Sources & Vintages

| Source | Dataset / Endpoint | Vintage |
|---|---|---|
| **DREES** | `530_l-accessibilite-potentielle-localisee-apl` (`Indicateur d'APL aux médecins généralistes.xlsx`) | `2023`, `2024` |
| **INSEE Melodi** | `DS_FILOSOFI_CC`, `DS_RP_LOGEMENT_PRINC`, `DS_RP_MENAGES_PRINC`, `DS_RP_FAMILLE_COMP`, `DS_RP_DIPLOMES_PRINC`, `DS_RP_POPULATION_PRINC` | `2023` |
| **INSEE** | *Grille de densité* (`fichier_diffusion_2026.xlsx`, `Maille EPCI`) | `2026` |
| **Etalab / GeoAPI** | `contours-administratifs/2026/geojson/epci-1000m.geojson.gz`, `geo.api.gouv.fr/communes` | `2026` |

> **Automation note:** `refresh-data.yml` commits updated `data/processed/` files using `GITHUB_TOKEN`, which does not automatically trigger `on: push` workflows (`deploy.yml`). Trigger `deploy.yml` manually via `workflow_dispatch` (or configure a fine-grained PAT) after an automated data refresh.

---

## License

MIT License — Built by [Nicholas Gabriel](https://github.com/nicholas-gabriel).
