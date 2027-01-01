/* CareGap FR / AccèsSoins FR — Interactive Static Frontend */
(() => {
  "use strict";

  const QUAD_COLORS = {
    Q1: "#b4534a",
    Q2: "#c2883a",
    Q3: "#3f6e9c",
    Q4: "#3b8272",
  };

  const I18N = {
    en: {
      title: "CareGap FR",
      subtitle: "Primary Care Accessibility (APL) & Socio-Territorial Vulnerability across French EPCIs",
      loading: "Loading Metropolitan EPCI datasets…",
      loadError: "Failed to load processed data files. Serve via HTTP (e.g. python -m http.server).",
      tabMap: "Map & Quadrants",
      tabMatrix: "Quadrants & Outliers",
      tabDrivers: "Driver Analysis",
      tabScenarios: "Policy Scenarios",
      btnExportCsv: "Export CSV",
      btnPrint: "Print / PDF",
      btnGlossary: "Guide & Glossary",
      cueMatrix: "Read this matrix by quadrant: points in the bottom-right (Q1) combine below-median GP access with above-median socio-territorial vulnerability.",
      cueDrivers: "How to read: negative β bars mean lower GP access as that factor rises; positive no-car β reflects dense cities having both fewer cars and more GPs.",
      cueScenarios: "How to read: adjust the target group and hypothetical +Δ APL slider to compare baseline Q1 access against a conditional redistribution scenario.",
      kpi1Label: "Metropolitan EPCIs",
      kpi1Sub: "96 départements · {pop}M std. pop.",
      kpi2Label: "Metro Pop. Under APL 2.5",
      kpi2Sub: "{pop}M residents · DREES GP ≤65y benchmark: {bench}%",
      kpi3Label: "Q1 Priority Zones",
      kpi3Sub: "{pop}M residents (low APL + high SVI)",
      kpi4Label: "Model 1 Variance (R²)",
      kpi4Sub: "Pop-weighted WLS R²: {wls} · No diploma β = {beta}",
      lblSearch: "Search Commune / Arrondissement",
      searchPlaceholder: "e.g. Thionville, 75111, Île-d'Yeu…",
      lblMetric: "Map Layer",
      lblDensity: "Density Tier",
      lblDept: "Département",
      allDensity: "All Density Tiers",
      d1: "1 — Dense Urban",
      d2: "2 — Intermediate Urban",
      d3: "3 — Rural",
      allDepts: "All 96 Départements",
      metricQuadrant: "Quadrant Typology (Q1–Q4)",
      metricApl: "GP APL 2024 (consults/inhab/yr)",
      metricSvi: "SVI Vulnerability Index (z)",
      metricResid: "Model 1 Residual (Obs − Pred)",
      metricDipl: "No Diploma 15+ (%)",
      metricMed: "Median Standard of Living (€)",
      mapTitle: "EPCI Territorial Choropleth (Metropolitan France)",
      resetZoom: "Reset Zoom",
      detailHeading: "EPCI Profile",
      detailEmpty: "Click any EPCI polygon on the map or search a commune to inspect access, vulnerability, model residuals, and département inequality.",
      noEpciIsland: "Non-EPCI island commune (excluded from EPCI map & regression). Commune APL 2024: {apl24} (2023: {apl23}), pop. {pop}.",
      communeBanner: "Commune {name} ({code}, Dept {dep}) — APL 2024: {apl24} | APL 2023: {apl23} | Parent EPCI: {epci}",
      jumpMap: "Focus on Map",
      quadNames: {
        Q1: "Q1 · Low APL + High Vulnerability",
        Q2: "Q2 · Low APL + Low Vulnerability",
        Q3: "Q3 · High APL + High Vulnerability",
        Q4: "Q4 · High APL + Low Vulnerability",
      },
      quadLegend: {
        Q1: "Q1 (Low APL, High SVI)",
        Q2: "Q2 (Low APL, Low SVI)",
        Q3: "Q3 (High APL, High SVI)",
        Q4: "Q4 (High APL, Low SVI)",
      },
      noEpciTag: "No EPCI",
      scatterTitle: "Access vs. Vulnerability Matrix (1,230 EPCIs)",
      scatterNote: "Dashed lines show Metropolitan medians (APL = {apl}, SVI = {svi}). Click any point to inspect.",
      quadTableTitle: "Quadrant Summary (Median Splits)",
      qthQuad: "Quadrant",
      qthCount: "EPCIs",
      qthPop: "Pop. (Std.)",
      qthU25: "Pop < 2.5",
      qthApl: "Mean APL",
      qthSvi: "Mean SVI",
      quadInsight: "Note: Q3 contains {q3pop}M residents largely in dense urban centers with high GP supply alongside social vulnerability, whereas Q1 concentrates {q1pop}M residents facing both low GP access and elevated vulnerability.",
      outliersTitle: "Model 1 Residual Outliers (Observed − Predicted APL)",
      outNegBtn: "Top 15 Underserved (−)",
      outPosBtn: "Top 15 Oversupplied (+)",
      outliersNote: "Positive residuals cluster in mountain/ski/thermal valleys (e.g. Aure Louron, Massif du Sancy) where seasonal visitor demand inflates GP supply relative to permanent residents. Negative residuals cluster in rural deserts and fast-growing outer Île-de-France belts (e.g. Melun Val de Seine, Val d'Europe). Click any row to jump to the map.",
      othCode: "SIREN",
      othName: "EPCI",
      othDep: "Dept",
      othTier: "Density",
      othObs: "Obs. APL",
      othPred: "Pred. APL",
      othResid: "Residual",
      othSvi: "SVI",
      driversTitle: "Multivariate Regression Specifications (HC3 Robust SEs, n = 1,230)",
      modelBtns: {
        model1_ols_std: "Model 1 (OLS)",
        model1b_parsimonious: "Model 1b (No Med. SL)",
        model2_density_controlled: "Model 2 (+ Density)",
        model3a_wls_pop: "Model 3a (Pop WLS)",
      },
      urbanNuance: "<strong>Urban–periurban nuance:</strong> In Model 1, <code>no_car_pct</code> carries a positive coefficient (β = +0.249) and <code>med_sl</code> a negative one (β = −0.248). This does <em>not</em> mean poverty improves healthcare access; rather, dense urban cores combine lower car ownership with higher GP concentration, whereas wealthier peri-urban commuter belts often exhibit lower GP density. Across all specifications, <code>no_diploma_pct</code> is the dominant driver (14.06% unique variance).",
      forestTitle: "Standardized Effects (β) & 95% HC3 CI",
      semiTitle: "Unique Variance Explained (Semi-Partial R², Model 1)",
      regTableTitle: "Parameter Estimates",
      rthTerm: "Predictor",
      rthSe: "HC3 SE",
      rthP: "p-value",
      rthSr2: "Semi-part. R²",
      corrTitle: "Bivariate Correlation Matrix (r)",
      simDisclaimer: "<strong>Conditional Simulation (Not a Causal Forecast):</strong> Estimates hypothetical shifts in EPCI-level GP access under uniform targeted additions. Does not model GP relocation dynamics, travel-time impedance across commune borders, or induced patient demand.",
      simControlsTitle: "Scenario Parameters",
      lblSimTarget: "Target EPCI Group",
      simTargets: {
        q1: "Q1 Priority Zones (304 EPCIs)",
        all_below_25: "All EPCIs with Mean APL < 2.5",
        all: "All Metropolitan EPCIs (1,230)",
      },
      lblSimDensity: "Restrict by Density Tier",
      lblSimBoost: "Hypothetical APL Addition (+Δ consultations / inhab. / yr)",
      simAssumption: "Approximation assumes an equal +Δ APL shift across communes inside each targeted EPCI, linearly scaling the baseline share of residents under 2.5 toward zero as EPCI mean APL rises above 2.5.",
      simChartTitle: "Baseline vs. Conditional Scenario",
      simKpiTargeted: "Targeted EPCIs",
      simKpiQ1Apl: "Q1 Mean APL (New)",
      simKpiGap: "Q4 − Q1 APL Gap",
      simKpiLifted: "Est. Pop. Lifted ≥ 2.5",
      methodologySummary: "Methodology, Sources & Limitations",
      footerScope: "Metropolitan France (96 Départements · 1,230 EPCIs)",
      footerCredit: 'Built by <a href="https://github.com/nicholas-gabriel" target="_blank" rel="noopener noreferrer">Nicholas Gabriel</a>',
      terms: {
        intercept: "Intercept",
        med_sl: "Median Std. of Living",
        poverty_rate: "Poverty Rate (60%)",
        no_car_pct: "No-Car Households (%)",
        living_alone_pct: "65+ Living Alone (%)",
        single_parent_pct: "Single-Parent Families (%)",
        no_diploma_pct: "No Diploma 15+ (%)",
        density_intermediate: "Density: Intermediate",
        density_rural: "Density: Rural",
        apl_gp_2024: "GP APL 2024",
        pct_under_2_5: "Pop < 2.5 (%)",
        svi: "SVI Index",
        pct_pop_rural: "Rural Pop (%)",
      },
      corrShort: {
        apl_gp_2024: "APL 2024",
        med_sl: "Med. Living",
        poverty_rate: "Poverty",
        no_car_pct: "No Car",
        living_alone_pct: "65+ Alone",
        single_parent_pct: "Single-Par.",
        no_diploma_pct: "No Diploma",
        pct_pop_rural: "Rural %",
      },
      detailLabels: {
        apl24: "GP APL 2024",
        delta: "2023→2024 Δ*",
        u25: "Pop. under 2.5",
        svi: "SVI Score",
        pred: "Model 1 Pred.",
        resid: "Residual (Obs−Pred)",
        secPred: "Socio-Territorial Predictors (2023)",
        secContext: "Territorial & Inequality Context",
        popStd: "Std. Population (2022)",
        age65: "Share Aged 65+ (context only†)",
        ruralShare: "Rural Pop. Share (2026)",
        depD9D1: "Dept D9/D1 Ratio (Filosofi)",
        depGini: "Dept Gini (Filosofi)",
        deltaCaveat: "*1-year change uses distinct DREES standardized populations (2021 vs 2022); do not interpret as long-term trend.",
        ageCaveat: "†Excluded from OLS to avoid circularity with APL age-standardization.",
      },
    },
    fr: {
      title: "AccèsSoins FR",
      subtitle: "Accessibilité potentielle localisée (APL) aux médecins généralistes et vulnérabilité socio-territoriale des EPCI",
      loading: "Chargement des données EPCI métropolitaines…",
      loadError: "Erreur de chargement des fichiers traités. Servez l'application via HTTP (ex. python -m http.server).",
      tabMap: "Carte et typologie",
      tabMatrix: "Matrice et atypiques",
      tabDrivers: "Analyse des facteurs",
      tabScenarios: "Scénarios conditionnels",
      btnExportCsv: "Exporter CSV",
      btnPrint: "Imprimer / PDF",
      btnGlossary: "Guide & Glossaire",
      cueMatrix: "Lecture de la matrice : les points en bas à droite (Q1) cumulent une accessibilité médicale inférieure à la médiane et une vulnérabilité socio-territoriale élevée.",
      cueDrivers: "Lecture : un β négatif indique une APL plus faible lorsque le facteur augmente ; le β positif des ménages sans voiture reflète les centres urbains denses mieux dotés en médecins.",
      cueScenarios: "Lecture : ajustez la cible et le curseur +Δ APL hypothétique pour comparer la situation Q1 de référence à un scénario de rééquilibrage conditionnel.",
      kpi1Label: "EPCI métropolitains",
      kpi1Sub: "96 départements · {pop} M hab. std.",
      kpi2Label: "Pop. métro. sous APL 2,5",
      kpi2Sub: "{pop} M hab. · Réf. DREES MG ≤65 ans : {bench} %",
      kpi3Label: "Zones prioritaires Q1",
      kpi3Sub: "{pop} M hab. (APL faible + IVS élevé)",
      kpi4Label: "Variance Modèle 1 (R²)",
      kpi4Sub: "WLS pondéré pop. R² : {wls} · Sans diplôme β = {beta}",
      lblSearch: "Rechercher une commune / arrondissement",
      searchPlaceholder: "ex. Thionville, 75111, Île-d'Yeu…",
      lblMetric: "Indicateur cartographique",
      lblDensity: "Grille de densité",
      lblDept: "Département",
      allDensity: "Tous niveaux de densité",
      d1: "1 — Urbain dense",
      d2: "2 — Urbain intermédiaire",
      d3: "3 — Rural",
      allDepts: "Les 96 départements",
      metricQuadrant: "Typologie par quadrant (Q1–Q4)",
      metricApl: "APL MG 2024 (consults/hab/an)",
      metricSvi: "Indice de vulnérabilité IVS (z)",
      metricResid: "Résidu Modèle 1 (Obs − Préd)",
      metricDipl: "Sans diplôme 15+ (%)",
      metricMed: "Niveau de vie médian (€)",
      mapTitle: "Carte choroplèthe par EPCI (France métropolitaine)",
      resetZoom: "Réinitialiser le zoom",
      detailHeading: "Profil de l'EPCI",
      detailEmpty: "Cliquez sur un EPCI sur la carte ou recherchez une commune pour consulter l'accessibilité, la vulnérabilité, les résidus et les inégalités départementales.",
      noEpciIsland: "Commune insulaire hors EPCI (exclue de la carte et de la régression). APL commune 2024 : {apl24} (2023 : {apl23}), pop. {pop}.",
      communeBanner: "Commune {name} ({code}, Dép. {dep}) — APL 2024 : {apl24} | APL 2023 : {apl23} | EPCI : {epci}",
      jumpMap: "Voir sur la carte",
      quadNames: {
        Q1: "Q1 · APL faible + Vulnérabilité élevée",
        Q2: "Q2 · APL faible + Vulnérabilité faible",
        Q3: "Q3 · APL élevée + Vulnérabilité élevée",
        Q4: "Q4 · APL élevée + Vulnérabilité faible",
      },
      quadLegend: {
        Q1: "Q1 (APL faible, IVS élevé)",
        Q2: "Q2 (APL faible, IVS faible)",
        Q3: "Q3 (APL élevée, IVS élevé)",
        Q4: "Q4 (APL élevée, IVS faible)",
      },
      noEpciTag: "Hors EPCI",
      scatterTitle: "Matrice Accessibilité vs Vulnérabilité (1 230 EPCI)",
      scatterNote: "Les pointillés indiquent les médianes métropolitaines (APL = {apl}, IVS = {svi}). Cliquez sur un point pour l'inspecter.",
      quadTableTitle: "Synthèse des quadrants (seuils médians)",
      qthQuad: "Quadrant",
      qthCount: "EPCI",
      qthPop: "Pop. (std.)",
      qthU25: "Pop < 2,5",
      qthApl: "APL moy.",
      qthSvi: "IVS moy.",
      quadInsight: "Note : Q3 rassemble {q3pop} M d'habitants surtout dans des pôles urbains denses cumulant offre médicale élevée et précarité sociale, tandis que Q1 concentre {q1pop} M d'habitants exposés au double cumul.",
      outliersTitle: "Territoires atypiques du Modèle 1 (APL observée − prédite)",
      outNegBtn: "Top 15 sous-dotés (−)",
      outPosBtn: "Top 15 sur-dotés (+)",
      outliersNote: "Les résidus positifs correspondent souvent aux vallées touristiques/thermales de montagne (ex. Aure Louron, Massif du Sancy) où la demande saisonnière gonfle l'offre rapportée aux résidents permanents. Les résidus négatifs concernent des zones rurales isolées et la grande couronne francilienne en forte croissance. Cliquez sur une ligne pour zoomer.",
      othCode: "SIREN",
      othName: "EPCI",
      othDep: "Dép.",
      othTier: "Densité",
      othObs: "APL obs.",
      othPred: "APL préd.",
      othResid: "Résidu",
      othSvi: "IVS",
      driversTitle: "Modèles de régression multivariée (Erreurs standard robustes HC3, n = 1 230)",
      modelBtns: {
        model1_ols_std: "Modèle 1 (MCO)",
        model1b_parsimonious: "Modèle 1b (hors niv. vie)",
        model2_density_controlled: "Modèle 2 (+ Densité)",
        model3a_wls_pop: "Modèle 3a (MCP pop.)",
      },
      urbanNuance: "<strong>Nuance urbain–périurbain :</strong> Dans le Modèle 1, <code>no_car_pct</code> a un coefficient positif (β = +0,249) et <code>med_sl</code> un coefficient négatif (β = −0,248). Cela ne signifie <em>pas</em> que la pauvreté améliore l'accès aux soins : les centres urbains denses concentrent à la fois moins de motorisation et davantage de médecins, tandis que des couronnes périurbaines aisées restent moins dotées. Partout, <code>no_diploma_pct</code> domine (14,06 % de variance unique).",
      forestTitle: "Effets standardisés (β) et IC à 95 % (HC3)",
      semiTitle: "Variance unique expliquée (R² semi-partiel, Modèle 1)",
      regTableTitle: "Paramètres estimés",
      rthTerm: "Variable",
      rthSe: "ES HC3",
      rthP: "p-value",
      rthSr2: "R² semi-part.",
      corrTitle: "Matrice de corrélation bivariée (r)",
      simDisclaimer: "<strong>Simulation conditionnelle (non prédictive) :</strong> Estime les variations théoriques d'accessibilité EPCI sous hypothèse d'ajouts ciblés uniformes. Ne modélise ni les flux de praticiens, ni les temps d'accès transfrontaliers, ni la demande induite.",
      simControlsTitle: "Paramètres du scénario",
      lblSimTarget: "Cible d'EPCI",
      simTargets: {
        q1: "Zones prioritaires Q1 (304 EPCI)",
        all_below_25: "Tous les EPCI sous APL moy. 2,5",
        all: "Tous les EPCI métropolitains (1 230)",
      },
      lblSimDensity: "Filtrer par densité",
      lblSimBoost: "Ajout hypothétique d'APL (+Δ consultations / hab. / an)",
      simAssumption: "L'approximation suppose un gain uniforme +Δ d'APL dans les communes de chaque EPCI ciblé, réduisant linéairement la part de population sous 2,5 à mesure que l'APL moyenne dépasse 2,5.",
      simChartTitle: "Référence vs Scénario conditionnel",
      simKpiTargeted: "EPCI ciblés",
      simKpiQ1Apl: "APL moy. Q1 (nouvelle)",
      simKpiGap: "Écart APL Q4 − Q1",
      simKpiLifted: "Pop. estimée ≥ 2,5",
      methodologySummary: "Méthodologie, sources et limites",
      footerScope: "France métropolitaine (96 départements · 1 230 EPCI)",
      footerCredit: 'Conçu par <a href="https://github.com/nicholas-gabriel" target="_blank" rel="noopener noreferrer">Nicholas Gabriel</a>',
      terms: {
        intercept: "Constante",
        med_sl: "Niveau de vie médian",
        poverty_rate: "Taux de pauvreté (60 %)",
        no_car_pct: "Ménages sans voiture (%)",
        living_alone_pct: "65+ vivant seuls (%)",
        single_parent_pct: "Familles monoparentales (%)",
        no_diploma_pct: "Sans diplôme 15+ (%)",
        density_intermediate: "Densité : Intermédiaire",
        density_rural: "Densité : Rural",
        apl_gp_2024: "APL MG 2024",
        pct_under_2_5: "Pop < 2,5 (%)",
        svi: "Indice IVS",
        pct_pop_rural: "Pop. rurale (%)",
      },
      corrShort: {
        apl_gp_2024: "APL 2024",
        med_sl: "Niveau vie",
        poverty_rate: "Pauvreté",
        no_car_pct: "Sans voit.",
        living_alone_pct: "65+ seul",
        single_parent_pct: "Monopar.",
        no_diploma_pct: "Sans dipl.",
        pct_pop_rural: "Rural %",
      },
      detailLabels: {
        apl24: "APL MG 2024",
        delta: "Évolution 23→24*",
        u25: "Pop. sous 2,5",
        svi: "Score IVS",
        pred: "Prédit Modèle 1",
        resid: "Résidu (Obs−Préd)",
        secPred: "Prédicteurs socio-territoriaux (2023)",
        secContext: "Contexte territorial et inégalités",
        popStd: "Population std. (2022)",
        age65: "Part des 65 ans+ (contexte†)",
        ruralShare: "Part pop. rurale (2026)",
        depD9D1: "Ratio D9/D1 Dép. (Filosofi)",
        depGini: "Gini Dép. (Filosofi)",
        deltaCaveat: "*Variation sur 1 an calculée sur deux populations standardisées distinctes (2021 vs 2022) : ne pas interpréter comme tendance.",
        ageCaveat: "†Exclue des MCO pour éviter toute circularité avec la standardisation par âge de l'APL.",
      },
    },
  };

  const GLOSSARY = {
    en: {
      groups: [
        {
          title: "Territorial & Health Terms",
          items: [
            ["APL", "Localised Potential Accessibility (DREES): age-standardized GP consultations available per resident per year, accounting for distance and cross-commune supply/demand."],
            ["2.5 Benchmark", "Common DREES threshold (< 2.5 consultations/inhabitant/yr) used to identify medically underserved communes."],
            ["EPCI", "Établissement public de coopération intercommunale — French intercommunal grouping (1,230 in Metropolitan France), used here to avoid commune-level statistical secrecy."],
            ["Département", "French administrative division (96 in Metropolitan France, coded 01–95 plus 2A/2B)."],
            ["COG", "Code Officiel Géographique — INSEE's official annual geographic code registry (harmonized here to 2026 boundaries)."],
            ["PLM", "Paris, Lyon, Marseille — cities whose municipal arrondissements are rolled up to their parent commune/EPCI for consistent aggregation."],
            ["Filosofi", "INSEE's localized disposable income and poverty dataset (2023 vintage used here)."],
            ["SVI", "Socio-Territorial Vulnerability Index: equal-weighted z-score average of poverty, no-car households, 65+ living alone, single-parent families, no diploma, and inverted median living standard."],
            ["Q1–Q4", "Four quadrants split at Metropolitan medians (APL = 3.172, SVI = +0.026): Q1 (Low APL, High SVI) is the priority cumulative-disadvantage group."],
            ["D9/D1 Ratio", "Interdecile ratio comparing the 90th percentile living standard to the 10th percentile (reported at département level)."],
            ["Gini", "Inequality index from 0 (perfect equality) to 1 (maximum inequality), reported at département level."],
          ],
        },
        {
          title: "Statistics Explained Simply",
          items: [
            ["R²", "Share of total variation in GP APL across EPCIs explained by the regression model (e.g. 0.213 = 21.3%)."],
            ["Standardized β", "Expected change in APL (consultations/inhabitant/yr) for a 1-standard-deviation increase in a predictor, allowing fair comparison across different units."],
            ["HC3 Robust SE", "Heteroskedasticity-consistent standard error (MacKinnon–White HC3) that keeps confidence intervals reliable even when variance differs across EPCIs."],
            ["t / p-value", "t measures how many standard errors a coefficient sits from zero; p-value is the probability of seeing such a result by chance if the true effect were zero."],
            ["VIF", "Variance Inflation Factor — checks overlap among predictors. Values below 5 indicate no problematic multicollinearity."],
            ["Semi-partial R²", "Unique share of APL variance explained by one predictor alone beyond all other predictors in the model."],
            ["Residual", "Observed APL minus Model 1 predicted APL. Negative residuals mean lower access than expected given socio-territorial profile."],
            ["OLS vs. WLS", "OLS weights all 1,230 EPCIs equally; WLS weights each EPCI by its population so larger urban EPCIs carry proportional weight."],
          ],
        },
      ],
      tips: {
        apl: "Localised Potential Accessibility (GP consultations/inhabitant/yr)",
        svi: "Socio-Territorial Vulnerability Index (z-score mean)",
        beta: "Standardized regression coefficient (effect per 1 SD change)",
        hc3: "HC3 heteroskedasticity-robust standard error",
        vif: "Variance Inflation Factor (< 5 = low collinearity)",
        sr2: "Unique variance explained by this predictor alone",
      },
    },
    fr: {
      groups: [
        {
          title: "Termes territoriaux et de santé",
          items: [
            ["APL", "Accessibilité potentielle localisée (DREES) : nombre de consultations de médecine générale accessibles par habitant et par an, standardisé par âge et pondéré par la distance."],
            ["Seuil 2,5", "Seuil de référence DREES (< 2,5 consultations/hab./an) utilisé pour repérer les communes sous-dotées."],
            ["EPCI", "Établissement public de coopération intercommunale (1 230 en France métropolitaine), maille retenue pour éviter le secret statistique communal."],
            ["Département", "Circonscription administrative française (96 en métropole, numérotés 01 à 95 plus 2A/2B)."],
            ["COG", "Code Officiel Géographique de l'INSEE (harmonisé ici sur la géographie 2026)."],
            ["PLM", "Paris, Lyon, Marseille — leurs arrondissements sont agrégés vers la commune/EPCI parente tout en restant cherchables individuellement."],
            ["Filosofi", "Fichier localisé social et fiscal de l'INSEE sur les revenus et la pauvreté (millésime 2023)."],
            ["IVS (SVI)", "Indice de vulnérabilité socio-territoriale : moyenne de z-scores (pauvreté, sans voiture, 65+ seuls, monoparentalité, sans diplôme, niveau de vie inversé)."],
            ["Q1–Q4", "Quatre quadrants définis par les médianes métropolitaines (APL = 3,172, IVS = +0,026) : Q1 (APL faible, IVS élevé) concentre le double cumul."],
            ["Ratio D9/D1", "Rapport interdécile entre le 9e et le 1er décile de niveau de vie (disponible au niveau départemental)."],
            ["Gini", "Indice d'inégalité de 0 (égalité parfaite) à 1 (inégalité maximale), disponible au niveau départemental."],
          ],
        },
        {
          title: "Statistiques expliquées simplement",
          items: [
            ["R²", "Part de la variance totale de l'APL expliquée par le modèle de régression (ex. 0,213 = 21,3 %)."],
            ["β standardisé", "Variation attendue de l'APL pour une hausse d'un écart-type du prédicteur, permettant de comparer des variables d'unités différentes."],
            ["ES robuste HC3", "Erreur standard robuste à l'hétéroscédasticité (HC3), garantissant des intervalles de confiance fiables même si la dispersion varie selon les territoires."],
            ["t / p-value", "t mesure l'écart à zéro en nombre d'erreurs standard ; la p-value indique la probabilité d'observer un tel effet par hasard."],
            ["VIF", "Facteur d'inflation de la variance — mesure la redondance entre prédicteurs (< 5 = pas de colinéarité problématique)."],
            ["R² semi-partiel", "Part unique de variance de l'APL expliquée par une variable seule, au-delà des autres variables du modèle."],
            ["Résidu", "APL observée moins APL prédite par le Modèle 1. Un résidu négatif signale une accessibilité plus faible que prévu."],
            ["MCO vs MCP", "Les MCO (OLS) donnent le même poids aux 1 230 EPCI ; les MCP (WLS) pondèrent chaque EPCI par sa population."],
          ],
        },
      ],
      tips: {
        apl: "Accessibilité potentielle localisée (consults/hab./an)",
        svi: "Indice de vulnérabilité socio-territoriale (moyenne de z-scores)",
        beta: "Coefficient standardisé (effet pour +1 écart-type)",
        hc3: "Erreur standard robuste à l'hétéroscédasticité (HC3)",
        vif: "Facteur d'inflation de la variance (< 5 = faible colinéarité)",
        sr2: "Part unique de variance expliquée par cette variable",
      },
    },
  };

  const state = {
    lang: "en",
    tab: "map",
    metric: "quadrant",
    densityFilter: "all",
    deptFilter: "all",
    selectedEpci: null,
    selectedCommune: null,
    outlierMode: "neg",
    activeModel: "model1_ols_std",
    data: {
      metadata: null,
      epciList: [],
      epciByCode: {},
      depData: {},
      geo: null,
      models: null,
      communes: null,
      communesLoading: false,
    },
    map: null,
    geoLayer: null,
    charts: {
      scatter: null,
      semipartial: null,
      scenario: null,
    },
  };

  // ---------------- Formatters ----------------
  function fmtNum(v, dec = 0) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    const loc = state.lang === "fr" ? "fr-FR" : "en-US";
    return new Intl.NumberFormat(loc, {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(v);
  }

  function fmtSigned(v, dec = 2) {
    const s = fmtNum(Math.abs(v), dec);
    return (v >= 0 ? "+" : "−") + s;
  }

  function fmtP(p) {
    if (p === 0) return "< 1e-16";
    if (p < 0.001) return p.toExponential(2);
    return fmtNum(p, 3);
  }

  function t(key) {
    return I18N[state.lang][key];
  }

  function normText(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  // ---------------- Data Loading ----------------
  async function loadAll() {
    try {
      const [metadata, epciList, depData, geo, models] = await Promise.all([
        fetch("data/processed/metadata.json").then((r) => r.json()),
        fetch("data/processed/epci_data.json").then((r) => r.json()),
        fetch("data/processed/dep_data.json").then((r) => r.json()),
        fetch("data/processed/epci_geo.geojson").then((r) => r.json()),
        fetch("data/processed/model_results.json").then((r) => r.json()),
      ]);
      state.data.metadata = metadata;
      state.data.epciList = epciList;
      state.data.epciByCode = Object.fromEntries(epciList.map((e) => [e.code, e]));
      state.data.depData = depData;
      state.data.geo = geo;
      state.data.models = models;

      document.getElementById("loading-banner").classList.add("hidden");
      populateDeptFilter();
      initMap();
      renderAll();

      // Background pre-load communes_index.json for instant search
      ensureCommunesLoaded();
    } catch (err) {
      console.error(err);
      const b = document.getElementById("loading-banner");
      b.textContent = t("loadError");
    }
  }

  async function ensureCommunesLoaded() {
    if (state.data.communes || state.data.communesLoading) return;
    state.data.communesLoading = true;
    try {
      const list = await fetch("data/processed/communes_index.json").then((r) => r.json());
      state.data.communes = list.map((row) => ({
        code: row[0],
        name: row[1],
        norm: normText(row[1]),
        dep: row[2],
        epci: row[3],
        pop: row[4],
        apl24: row[5],
        apl23: row[6],
      }));
    } catch (e) {
      console.warn("Could not preload communes_index.json", e);
    } finally {
      state.data.communesLoading = false;
    }
  }

  // ---------------- Map Logic ----------------
  function getMetricColor(epci, metric) {
    if (!epci) return "#e2e6eb";
    if (metric === "quadrant") {
      return QUAD_COLORS[epci.quadrant] || "#9aa5b1";
    }
    if (metric === "apl_gp_2024") {
      const v = epci.apl_gp_2024;
      if (v < 2.2) return "#b4534a";
      if (v < 2.8) return "#d38b5d";
      if (v < 3.4) return "#e4c988";
      if (v < 4.2) return "#79a3b1";
      return "#2c5f7c";
    }
    if (metric === "svi") {
      const v = epci.svi;
      if (v < -0.6) return "#3b8272";
      if (v < -0.1) return "#83b0a3";
      if (v < 0.25) return "#e4d8b4";
      if (v < 0.7) return "#cf876c";
      return "#b4534a";
    }
    if (metric === "model1_resid") {
      const v = epci.model1_resid;
      if (v < -0.8) return "#b4534a";
      if (v < -0.25) return "#d89578";
      if (v < 0.25) return "#e9ecef";
      if (v < 0.8) return "#789ec2";
      return "#2b5b84";
    }
    if (metric === "no_diploma_pct") {
      const v = epci.no_diploma_pct;
      if (v < 18) return "#dde8f0";
      if (v < 22) return "#9ebbd6";
      if (v < 26) return "#5d8ab5";
      if (v < 30) return "#2f5d8a";
      return "#16324f";
    }
    if (metric === "med_sl") {
      const v = epci.med_sl;
      if (v < 21000) return "#b4534a";
      if (v < 23000) return "#d6936d";
      if (v < 25000) return "#e2d4a5";
      if (v < 27500) return "#7aa69b";
      return "#2c6b5e";
    }
    return "#9aa5b1";
  }

  function isEpciVisible(epci) {
    if (!epci) return false;
    if (state.densityFilter !== "all" && String(epci.density_cat) !== state.densityFilter) return false;
    if (state.deptFilter !== "all" && epci.dep !== state.deptFilter) return false;
    return true;
  }

  function styleFeature(feat) {
    const code = feat.properties.code;
    const epci = state.data.epciByCode[code];
    const vis = isEpciVisible(epci);
    const isSel = state.selectedEpci === code;
    return {
      fillColor: vis ? getMetricColor(epci, state.metric) : "#e5e9ef",
      fillOpacity: vis ? (isSel ? 0.95 : 0.82) : 0.25,
      color: isSel ? "#0f1e2e" : "#ffffff",
      weight: isSel ? 2.2 : 0.6,
      opacity: isSel ? 1 : 0.85,
    };
  }

  function initMap() {
    if (state.map) return;
    state.map = L.map("epci-map", {
      preferCanvas: true,
      zoomControl: true,
      attributionControl: false,
      minZoom: 5,
      maxZoom: 12,
    });
    state.geoLayer = L.geoJSON(state.data.geo, {
      style: styleFeature,
      onEachFeature: (feat, layer) => {
        layer.on("click", () => selectEpci(feat.properties.code, false));
        layer.on("mouseover", () => {
          const e = state.data.epciByCode[feat.properties.code];
          if (!e) return;
          layer.bindTooltip(
            `<strong>${e.name}</strong> (${e.dep})<br/>APL 2024: ${fmtNum(e.apl_gp_2024, 2)} · ${e.quadrant}`,
            { sticky: true }
          ).openTooltip();
        });
      },
    }).addTo(state.map);
    state.map.fitBounds(state.geoLayer.getBounds(), { padding: [12, 12] });
  }

  function refreshMapStyles(zoomToDept = false) {
    if (!state.geoLayer) return;
    state.geoLayer.setStyle(styleFeature);
    if (zoomToDept) {
      if (state.deptFilter === "all") {
        state.map.fitBounds(state.geoLayer.getBounds(), { padding: [12, 12] });
      } else {
        const layers = [];
        state.geoLayer.eachLayer((l) => {
          const e = state.data.epciByCode[l.feature.properties.code];
          if (e && e.dep === state.deptFilter) layers.push(l);
        });
        if (layers.length) {
          const fg = L.featureGroup(layers);
          state.map.fitBounds(fg.getBounds(), { padding: [20, 20] });
        }
      }
    }
    renderLegend();
    if (zoomToDept && state.map) {
      requestAnimationFrame(() => state.map.invalidateSize());
    }
  }

  function selectEpci(code, zoomTo = true) {
    state.selectedEpci = code;
    refreshMapStyles(false);
    if (zoomTo && state.geoLayer) {
      state.geoLayer.eachLayer((l) => {
        if (l.feature.properties.code === code) {
          state.map.fitBounds(l.getBounds(), { padding: [36, 36], maxZoom: 10 });
        }
      });
    }
    renderDetailPanel();
    if (state.map) {
      requestAnimationFrame(() => state.map.invalidateSize());
    }
  }

  function renderLegend() {
    const host = document.getElementById("map-legend");
    const m = state.metric;
    let items = [];
    if (m === "quadrant") {
      const ql = t("quadLegend");
      items = [
        [QUAD_COLORS.Q1, ql.Q1],
        [QUAD_COLORS.Q2, ql.Q2],
        [QUAD_COLORS.Q3, ql.Q3],
        [QUAD_COLORS.Q4, ql.Q4],
      ];
    } else if (m === "apl_gp_2024") {
      items = [
        ["#b4534a", "< 2.2"],
        ["#d38b5d", "2.2–2.8"],
        ["#e4c988", "2.8–3.4"],
        ["#79a3b1", "3.4–4.2"],
        ["#2c5f7c", "≥ 4.2"],
      ];
    } else if (m === "svi") {
      items = [
        ["#3b8272", "< −0.60"],
        ["#83b0a3", "−0.60..−0.10"],
        ["#e4d8b4", "−0.10..+0.25"],
        ["#cf876c", "+0.25..+0.70"],
        ["#b4534a", "≥ +0.70"],
      ];
    } else if (m === "model1_resid") {
      items = [
        ["#b4534a", "< −0.80"],
        ["#d89578", "−0.80..−0.25"],
        ["#e9ecef", "−0.25..+0.25"],
        ["#789ec2", "+0.25..+0.80"],
        ["#2b5b84", "≥ +0.80"],
      ];
    } else if (m === "no_diploma_pct") {
      items = [
        ["#dde8f0", "< 18%"],
        ["#9ebbd6", "18–22%"],
        ["#5d8ab5", "22–26%"],
        ["#2f5d8a", "26–30%"],
        ["#16324f", "≥ 30%"],
      ];
    } else if (m === "med_sl") {
      items = [
        ["#b4534a", "< 21k €"],
        ["#d6936d", "21k–23k €"],
        ["#e2d4a5", "23k–25k €"],
        ["#7aa69b", "25k–27.5k €"],
        ["#2c6b5e", "≥ 27.5k €"],
      ];
    }
    host.innerHTML = items
      .map(([c, lbl]) => `<span class="legend-item"><span class="legend-swatch" style="background:${c}"></span>${lbl}</span>`)
      .join("");
  }

  function renderDetailPanel() {
    const empty = document.getElementById("detail-empty");
    const body = document.getElementById("detail-body");
    const badge = document.getElementById("detail-quad-badge");
    const epci = state.selectedEpci ? state.data.epciByCode[state.selectedEpci] : null;
    if (!epci) {
      empty.classList.remove("hidden");
      body.classList.add("hidden");
      badge.classList.add("hidden");
      return;
    }
    empty.classList.add("hidden");
    body.classList.remove("hidden");
    badge.classList.remove("hidden");
    badge.textContent = epci.quadrant;
    badge.className = `badge badge-${epci.quadrant}`;

    const dl = t("detailLabels");
    const depInfo = state.data.depData[epci.dep] || {};
    body.innerHTML = `
      <h3 class="detail-title">${epci.name}</h3>
      <div class="detail-sub">SIREN ${epci.code} · Dept ${epci.dep} · ${epci.density_label} (${epci.n_communes} communes)</div>
      <div class="detail-metrics-grid">
        <div class="mini-stat">
          <div class="mini-stat-label">${dl.apl24}</div>
          <div class="mini-stat-val tabular-nums">${fmtNum(epci.apl_gp_2024, 2)}</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">${dl.delta}</div>
          <div class="mini-stat-val tabular-nums">${fmtSigned(epci.apl_gp_delta_23_24, 2)}</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">${dl.u25}</div>
          <div class="mini-stat-val tabular-nums">${fmtNum(epci.pct_under_2_5, 1)}%</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">${dl.svi}</div>
          <div class="mini-stat-val tabular-nums">${fmtSigned(epci.svi, 2)}</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">${dl.pred}</div>
          <div class="mini-stat-val tabular-nums">${fmtNum(epci.model1_pred, 2)}</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">${dl.resid}</div>
          <div class="mini-stat-val tabular-nums">${fmtSigned(epci.model1_resid, 2)}</div>
        </div>
      </div>

      <div class="detail-section-title">${dl.secPred}</div>
      <div class="kv-list tabular-nums">
        <div class="kv-row"><span>${t("terms").med_sl}</span><span>${fmtNum(epci.med_sl, 0)} €</span></div>
        <div class="kv-row"><span>${t("terms").poverty_rate}</span><span>${fmtNum(epci.poverty_rate, 1)} %</span></div>
        <div class="kv-row"><span>${t("terms").no_car_pct}</span><span>${fmtNum(epci.no_car_pct, 1)} %</span></div>
        <div class="kv-row"><span>${t("terms").living_alone_pct}</span><span>${fmtNum(epci.living_alone_pct, 1)} %</span></div>
        <div class="kv-row"><span>${t("terms").single_parent_pct}</span><span>${fmtNum(epci.single_parent_pct, 1)} %</span></div>
        <div class="kv-row"><span>${t("terms").no_diploma_pct}</span><span>${fmtNum(epci.no_diploma_pct, 1)} %</span></div>
      </div>

      <div class="detail-section-title">${dl.secContext}</div>
      <div class="kv-list tabular-nums">
        <div class="kv-row"><span>${dl.popStd}</span><span>${fmtNum(epci.pop_std_2022, 0)}</span></div>
        <div class="kv-row"><span>${dl.age65}</span><span>${fmtNum(epci.pct_age_65_plus, 1)} %</span></div>
        <div class="kv-row"><span>${dl.ruralShare}</span><span>${fmtNum(epci.pct_pop_rural, 1)} %</span></div>
        <div class="kv-row"><span>${dl.depD9D1}</span><span>${depInfo.ir_d9_d1 != null ? fmtNum(depInfo.ir_d9_d1, 2) : "—"}</span></div>
        <div class="kv-row"><span>${dl.depGini}</span><span>${depInfo.gini != null ? fmtNum(depInfo.gini, 3) : "—"}</span></div>
      </div>
      <p class="card-note mt-16" style="margin-bottom:0;font-size:11px;">${dl.deltaCaveat}<br/>${dl.ageCaveat}</p>
    `;
  }

  function populateDeptFilter() {
    const sel = document.getElementById("dept-filter");
    const deps = Object.keys(state.data.depData).sort();
    for (const d of deps) {
      const opt = document.createElement("option");
      opt.value = d;
      opt.textContent = d;
      sel.appendChild(opt);
    }
  }

  // ---------------- Commune Search ----------------
  function handleSearchInput() {
    const input = document.getElementById("commune-search");
    const drop = document.getElementById("commune-results");
    const q = normText(input.value.trim());
    if (q.length < 2) {
      drop.classList.add("hidden");
      return;
    }
    if (!state.data.communes) {
      ensureCommunesLoaded().then(handleSearchInput);
      return;
    }
    const matches = [];
    for (const c of state.data.communes) {
      if (c.code.startsWith(q) || c.norm.includes(q)) {
        matches.push(c);
        if (matches.length >= 14) break;
      }
    }
    if (!matches.length) {
      drop.classList.add("hidden");
      return;
    }
    drop.innerHTML = matches
      .map(
        (c, idx) =>
          `<div class="search-item" data-idx="${idx}" role="option">
            <span><strong>${c.name}</strong> (${c.code})</span>
            <span class="search-item-meta">APL ${fmtNum(c.apl24, 2)} · ${c.epci === "no_epci" ? t("noEpciTag") : c.dep}</span>
          </div>`
      )
      .join("");
    drop.classList.remove("hidden");
    drop.querySelectorAll(".search-item").forEach((el) => {
      el.addEventListener("click", () => {
        const c = matches[Number(el.dataset.idx)];
        input.value = `${c.name} (${c.code})`;
        drop.classList.add("hidden");
        showCommuneCallout(c);
      });
    });
  }

  function showCommuneCallout(c) {
    state.selectedCommune = c;
    const box = document.getElementById("commune-callout");
    box.classList.remove("hidden");
    if (c.epci === "no_epci") {
      box.innerHTML = `<span>${t("noEpciIsland")
        .replace("{apl24}", fmtNum(c.apl24, 2))
        .replace("{apl23}", fmtNum(c.apl23, 2))
        .replace("{pop}", fmtNum(c.pop, 0))}</span>`;
      return;
    }
    const epciObj = state.data.epciByCode[c.epci];
    const epciName = epciObj ? epciObj.name : c.epci;
    box.innerHTML = `
      <span>${t("communeBanner")
        .replace("{name}", c.name)
        .replace("{code}", c.code)
        .replace("{dep}", c.dep)
        .replace("{apl24}", fmtNum(c.apl24, 2))
        .replace("{apl23}", fmtNum(c.apl23, 2))
        .replace("{epci}", epciName)}</span>
      <button type="button" class="btn-ghost" id="callout-jump-btn">${t("jumpMap")}</button>
    `;
    document.getElementById("callout-jump-btn").addEventListener("click", () => {
      selectEpci(c.epci, true);
    });
    selectEpci(c.epci, true);
  }

  // ---------------- Tab 2: Scatter, Quadrants & Outliers ----------------
  function renderTab2() {
    const mr = state.data.models;
    const medApl = mr.quadrant_thresholds.apl_gp_2024_median;
    const medSvi = mr.quadrant_thresholds.svi_median;
    document.getElementById("scatter-note").textContent = t("scatterNote")
      .replace("{apl}", fmtNum(medApl, 3))
      .replace("{svi}", fmtSigned(medSvi, 3));

    const datasets = ["Q1", "Q2", "Q3", "Q4"].map((q) => ({
      label: q,
      data: state.data.epciList
        .filter((e) => e.quadrant === q)
        .map((e) => ({ x: e.svi, y: e.apl_gp_2024, epci: e })),
      backgroundColor: QUAD_COLORS[q] + "99",
      borderColor: QUAD_COLORS[q],
      pointRadius: 3.2,
      pointHoverRadius: 5.5,
    }));

    const medianLinePlugin = {
      id: "medianCrosshair",
      afterDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea) return;
        const xPx = scales.x.getPixelForValue(medSvi);
        const yPx = scales.y.getPixelForValue(medApl);
        ctx.save();
        ctx.strokeStyle = "#334e68";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(xPx, chartArea.top);
        ctx.lineTo(xPx, chartArea.bottom);
        ctx.moveTo(chartArea.left, yPx);
        ctx.lineTo(chartArea.right, yPx);
        ctx.stroke();
        ctx.restore();
      },
    };

    if (state.charts.scatter) state.charts.scatter.destroy();
    const ctx = document.getElementById("quadrant-scatter").getContext("2d");
    state.charts.scatter = new Chart(ctx, {
      type: "scatter",
      data: { datasets },
      plugins: [medianLinePlugin],
      options: {
        animation: false,
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elems) => {
          if (!elems.length) return;
          const el = elems[0];
          const pt = datasets[el.datasetIndex].data[el.index];
          if (pt && pt.epci) {
            switchTab("map");
            selectEpci(pt.epci.code, true);
          }
        },
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (c) => {
                const e = c.raw.epci;
                return `${e.name} (${e.dep}) · APL ${fmtNum(e.apl_gp_2024, 2)}, SVI ${fmtSigned(e.svi, 2)}`;
              },
            },
          },
        },
        scales: {
          x: { title: { display: true, text: t("terms").svi } },
          y: { title: { display: true, text: t("terms").apl_gp_2024 } },
        },
      },
    });

    // Quadrant Table
    const qBody = document.querySelector("#quadrant-table tbody");
    const qs = mr.quadrant_summary;
    qBody.innerHTML = ["Q1", "Q2", "Q3", "Q4"]
      .map((q) => {
        const s = qs[q];
        return `<tr>
          <td><span class="badge badge-${q}">${q}</span> ${t("quadNames")[q].split("·")[1] || ""}</td>
          <td class="num">${fmtNum(s.count)}</td>
          <td class="num">${fmtNum(s.pop_std_2022 / 1e6, 2)} M</td>
          <td class="num">${fmtNum(s.pop_under_2_5 / 1e6, 2)} M</td>
          <td class="num">${fmtNum(s.mean_apl_2024, 3)}</td>
          <td class="num">${fmtSigned(s.mean_svi, 3)}</td>
        </tr>`;
      })
      .join("");

    document.getElementById("quad-insight").textContent = t("quadInsight")
      .replace("{q3pop}", fmtNum(qs.Q3.pop_std_2022 / 1e6, 1))
      .replace("{q1pop}", fmtNum(qs.Q1.pop_std_2022 / 1e6, 1));

    renderOutliersTable();
  }

  function renderOutliersTable() {
    const mr = state.data.models;
    const list = state.outlierMode === "neg" ? mr.outliers_negative_resid : mr.outliers_positive_resid;
    const tbody = document.querySelector("#outliers-table tbody");
    tbody.innerHTML = list
      .map(
        (r) => `<tr data-code="${r.code}">
          <td class="tabular-nums">${r.code}</td>
          <td>${r.name}</td>
          <td>${r.dep}</td>
          <td>${r.density_label}</td>
          <td class="num">${fmtNum(r.apl_gp_2024, 2)}</td>
          <td class="num">${fmtNum(r.model1_pred, 2)}</td>
          <td class="num" style="font-weight:700;color:${r.model1_resid < 0 ? "var(--q1)" : "var(--q4)"}">${fmtSigned(r.model1_resid, 2)}</td>
          <td class="num">${fmtSigned(r.svi, 2)}</td>
        </tr>`
      )
      .join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        switchTab("map");
        selectEpci(tr.dataset.code, true);
      });
    });
  }

  // ---------------- Tab 3: Multivariate Drivers ----------------
  function renderTab3() {
    const mr = state.data.models;
    const mod = mr[state.activeModel];
    const m1 = mr.model1_ols_std;

    document.getElementById("model-stats-bar").innerHTML = `
      <span><strong>n:</strong> ${fmtNum(mod.n)}</span>
      <span><strong>R²:</strong> ${fmtNum(mod.r2, 4)}</span>
      <span><strong>Adj. R²:</strong> ${fmtNum(mod.adj_r2, 4)}</span>
      <span><strong>RMSE:</strong> ${fmtNum(mod.rmse, 3)}</span>
    `;
    document.getElementById("urban-nuance-box").innerHTML = t("urbanNuance");

    // Forest Plot (inline SVG)
    const terms = mod.terms.filter((tm) => tm.term !== "intercept");
    const svgW = 540;
    const rowH = 34;
    const padL = 165;
    const padR = 24;
    const padT = 18;
    const padB = 28;
    const svgH = padT + terms.length * rowH + padB;
    const minVal = -0.85;
    const maxVal = 0.55;
    const xMap = (v) => padL + ((v - minVal) / (maxVal - minVal)) * (svgW - padL - padR);

    let svg = `<svg viewBox="0 0 ${svgW} ${svgH}" width="100%" role="img" aria-label="Coefficient forest plot">`;
    const x0 = xMap(0);
    svg += `<line x1="${x0}" y1="${padT}" x2="${x0}" y2="${svgH - padB}" stroke="#94a3b8" stroke-dasharray="4 3" stroke-width="1.2"/>`;

    terms.forEach((tm, i) => {
      const cy = padT + i * rowH + rowH / 2;
      const xLo = xMap(Math.max(minVal, tm.ci_low));
      const xHi = xMap(Math.min(maxVal, tm.ci_high));
      const xB = xMap(tm.coef);
      const col = tm.p < 0.05 ? (tm.coef < 0 ? "#b4534a" : "#275380") : "#8a99a8";
      const lbl = t("terms")[tm.term] || tm.term;
      svg += `<text x="${padL - 8}" y="${cy + 4}" text-anchor="end" font-size="11.5" fill="#142436">${lbl}</text>`;
      svg += `<line x1="${xLo}" y1="${cy}" x2="${xHi}" y2="${cy}" stroke="${col}" stroke-width="2"/>`;
      svg += `<circle cx="${xB}" cy="${cy}" r="4.5" fill="${col}"/>`;
      svg += `<text x="${xHi + 6}" y="${cy + 3.5}" font-size="10.5" fill="#4a5b6c">${fmtSigned(tm.coef, 2)}</text>`;
    });

    [-0.6, -0.3, 0, 0.3].forEach((tk) => {
      const tx = xMap(tk);
      svg += `<text x="${tx}" y="${svgH - 8}" text-anchor="middle" font-size="10.5" fill="#6e7f91">${fmtNum(tk, 1)}</text>`;
    });
    svg += `</svg>`;
    document.getElementById("forest-plot").innerHTML = svg;

    // Semi-partial R2 Bar Chart
    const srEntries = Object.entries(m1.semi_partial_r2).sort((a, b) => b[1] - a[1]);
    if (state.charts.semipartial) state.charts.semipartial.destroy();
    state.charts.semipartial = new Chart(document.getElementById("semipartial-chart").getContext("2d"), {
      type: "bar",
      data: {
        labels: srEntries.map(([k]) => t("terms")[k] || k),
        datasets: [
          {
            label: "Semi-partial R² (%)",
            data: srEntries.map(([, v]) => +(v * 100).toFixed(2)),
            backgroundColor: srEntries.map(([k]) => (k === "no_diploma_pct" ? "#16324f" : "#6b8cad")),
            borderRadius: 3,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { title: { display: true, text: "%" } } },
      },
    });

    // Parameter Table
    const rBody = document.querySelector("#regression-table tbody");
    const vifs = mod.vifs || (state.activeModel === "model1_ols_std" ? m1.vifs : {});
    rBody.innerHTML = mod.terms
      .map((tm) => {
        const vif = vifs[tm.term] != null ? fmtNum(vifs[tm.term], 2) : "—";
        const sr2 = m1.semi_partial_r2[tm.term] != null ? `${fmtNum(m1.semi_partial_r2[tm.term] * 100, 2)}%` : "—";
        return `<tr>
          <td>${t("terms")[tm.term] || tm.term}</td>
          <td class="num">${fmtSigned(tm.coef, 3)}</td>
          <td class="num">${fmtNum(tm.hc3_se, 3)}</td>
          <td class="num">${fmtSigned(tm.t, 2)}</td>
          <td class="num">${fmtP(tm.p)}</td>
          <td class="num">${vif}</td>
          <td class="num">${sr2}</td>
        </tr>`;
      })
      .join("");

    // Correlation Matrix
    const keys = ["apl_gp_2024", "med_sl", "poverty_rate", "no_car_pct", "living_alone_pct", "single_parent_pct", "no_diploma_pct", "pct_pop_rural"];
    const cm = mr.correlation_matrix;
    const shortLbl = (k) => t("corrShort")[k] || t("terms")[k] || k;
    let html = `<thead><tr><th></th>${keys.map((k) => `<th title="${t("terms")[k] || k}">${shortLbl(k)}</th>`).join("")}</tr></thead><tbody>`;
    for (const a of keys) {
      html += `<tr><td>${t("terms")[a] || a}</td>`;
      for (const b of keys) {
        const val = cm[a][b];
        const alpha = Math.min(Math.abs(val) * 0.45, 0.45);
        const bg = val === 1 ? "#eef2f6" : val > 0 ? `rgba(44, 95, 124, ${alpha})` : `rgba(180, 83, 74, ${alpha})`;
        html += `<td style="background:${bg}">${fmtNum(val, 2)}</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody>`;
    document.getElementById("correlation-table").innerHTML = html;
  }

  // ---------------- Tab 4: Conditional Scenario Simulator ----------------
  function renderTab4() {
    document.getElementById("scenario-disclaimer").innerHTML = t("simDisclaimer");
    document.getElementById("sim-assumption-note").textContent = t("simAssumption");

    const target = document.getElementById("sim-target").value;
    const dens = document.getElementById("sim-density").value;
    const boost = parseFloat(document.getElementById("sim-boost").value);
    document.getElementById("sim-boost-val").textContent = fmtSigned(boost, 2);

    const list = state.data.epciList;
    let targetedCount = 0;
    let baseQ1W = 0, newQ1W = 0, q1Pop = 0;
    let q4W = 0, q4Pop = 0;
    let baseUnder25 = 0, newUnder25 = 0;

    for (const e of list) {
      const pop = e.pop_std_2022;
      const baseU25Pop = pop * (e.pct_under_2_5 / 100.0);
      baseUnder25 += baseU25Pop;

      const matchesTarget =
        (target === "q1" && e.quadrant === "Q1") ||
        (target === "all_below_25" && e.apl_gp_2024 < 2.5) ||
        target === "all";
      const matchesDens = dens === "all" || String(e.density_cat) === dens;
      const apply = matchesTarget && matchesDens;
      if (apply) targetedCount += 1;

      const newApl = e.apl_gp_2024 + (apply ? boost : 0);
      let newU25Pop = baseU25Pop;
      if (apply && boost > 0 && baseU25Pop > 0) {
        // Linear proportional reduction calibrated to how close newApl moves past 2.5
        const gap = Math.max(2.5 - e.apl_gp_2024, 0.35);
        const fracLifted = Math.min(1.0, boost / (gap + 0.5));
        newU25Pop = baseU25Pop * (1.0 - fracLifted);
      }
      newUnder25 += newU25Pop;

      if (e.quadrant === "Q1") {
        q1Pop += pop;
        baseQ1W += e.apl_gp_2024 * pop;
        newQ1W += newApl * pop;
      }
      if (e.quadrant === "Q4") {
        q4Pop += pop;
        q4W += e.apl_gp_2024 * pop;
      }
    }

    const baseQ1Mean = baseQ1W / q1Pop;
    const newQ1Mean = newQ1W / q1Pop;
    const q4Mean = q4W / q4Pop;
    const liftedPop = Math.max(0, baseUnder25 - newUnder25);

    document.getElementById("sim-kpis").innerHTML = `
      <div class="mini-stat">
        <div class="mini-stat-label">${t("simKpiTargeted")}</div>
        <div class="mini-stat-val tabular-nums">${fmtNum(targetedCount)}</div>
      </div>
      <div class="mini-stat">
        <div class="mini-stat-label">${t("simKpiQ1Apl")}</div>
        <div class="mini-stat-val tabular-nums">${fmtNum(newQ1Mean, 2)} <small style="font-weight:400;color:var(--text-muted)">(${fmtNum(baseQ1Mean, 2)})</small></div>
      </div>
      <div class="mini-stat">
        <div class="mini-stat-label">${t("simKpiGap")}</div>
        <div class="mini-stat-val tabular-nums">${fmtNum(q4Mean - newQ1Mean, 2)} <small style="font-weight:400;color:var(--text-muted)">(${fmtNum(q4Mean - baseQ1Mean, 2)})</small></div>
      </div>
      <div class="mini-stat">
        <div class="mini-stat-label">${t("simKpiLifted")}</div>
        <div class="mini-stat-val tabular-nums">${fmtNum(liftedPop / 1e6, 2)} M</div>
      </div>
    `;

    if (state.charts.scenario) state.charts.scenario.destroy();
    const ctx = document.getElementById("scenario-chart").getContext("2d");
    state.charts.scenario = new Chart(ctx, {
      type: "bar",
      data: {
        labels: [
          state.lang === "fr" ? "APL moy. Q1" : "Q1 Mean APL",
          state.lang === "fr" ? "APL moy. Q4 (réf.)" : "Q4 Mean APL (ref.)",
          state.lang === "fr" ? "Pop. sous 2,5 (M)" : "Metro Pop < 2.5 (M)",
        ],
        datasets: [
          {
            label: state.lang === "fr" ? "Référence 2024" : "Baseline 2024",
            data: [+baseQ1Mean.toFixed(2), +q4Mean.toFixed(2), +(baseUnder25 / 1e6).toFixed(2)],
            backgroundColor: "#8a9eb2",
          },
          {
            label: state.lang === "fr" ? "Scénario conditionnel" : "Conditional Scenario",
            data: [+newQ1Mean.toFixed(2), +q4Mean.toFixed(2), +(newUnder25 / 1e6).toFixed(2)],
            backgroundColor: "#16324f",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } },
      },
    });
  }

  // ---------------- KPIs, Methodology & Chrome ----------------
  function renderStaticChrome() {
    document.getElementById("app-title").textContent = t("title");
    document.getElementById("app-subtitle").textContent = t("subtitle");
    document.getElementById("tab-btn-map").textContent = t("tabMap");
    document.getElementById("tab-btn-matrix").textContent = t("tabMatrix");
    document.getElementById("tab-btn-drivers").textContent = t("tabDrivers");
    document.getElementById("tab-btn-scenarios").textContent = t("tabScenarios");
    document.getElementById("btn-export-csv").textContent = t("btnExportCsv");
    document.getElementById("btn-print").textContent = t("btnPrint");
    document.getElementById("btn-glossary").textContent = t("btnGlossary");
    document.getElementById("glossary-title").textContent = t("btnGlossary");
    document.getElementById("cue-tab-matrix").textContent = t("cueMatrix");
    document.getElementById("cue-tab-drivers").textContent = t("cueDrivers");
    document.getElementById("cue-tab-scenarios").textContent = t("cueScenarios");

    const tips = GLOSSARY[state.lang].tips;
    document.querySelectorAll("abbr.term-tip").forEach((el) => {
      const k = el.dataset.tip;
      if (tips[k]) el.title = tips[k];
    });
    const qApl = document.querySelector("#qth-apl abbr");
    const qSvi = document.querySelector("#qth-svi abbr");
    const rSe = document.querySelector("#rth-se abbr");
    const rSr2 = document.querySelector("#rth-sr2 abbr");
    if (qApl) qApl.textContent = t("qthApl");
    if (qSvi) qSvi.textContent = t("qthSvi");
    if (rSe) rSe.textContent = t("rthSe");
    if (rSr2) rSr2.textContent = t("rthSr2");
    renderGlossaryBody();

    document.getElementById("lbl-commune-search").textContent = t("lblSearch");
    document.getElementById("commune-search").placeholder = t("searchPlaceholder");
    document.getElementById("lbl-map-metric").textContent = t("lblMetric");
    document.getElementById("lbl-density-filter").textContent = t("lblDensity");
    document.getElementById("lbl-dept-filter").textContent = t("lblDept");
    document.getElementById("map-title").textContent = t("mapTitle");
    document.getElementById("btn-reset-zoom").textContent = t("resetZoom");
    document.getElementById("detail-heading").textContent = t("detailHeading");
    document.getElementById("detail-empty").textContent = t("detailEmpty");

    // Select option labels
    const metricSel = document.getElementById("map-metric");
    metricSel.options[0].textContent = t("metricQuadrant");
    metricSel.options[1].textContent = t("metricApl");
    metricSel.options[2].textContent = t("metricSvi");
    metricSel.options[3].textContent = t("metricResid");
    metricSel.options[4].textContent = t("metricDipl");
    metricSel.options[5].textContent = t("metricMed");

    const densSel = document.getElementById("density-filter");
    densSel.options[0].textContent = t("allDensity");
    densSel.options[1].textContent = t("d1");
    densSel.options[2].textContent = t("d2");
    densSel.options[3].textContent = t("d3");

    document.getElementById("dept-filter").options[0].textContent = t("allDepts");

    // Tab 2 labels
    document.getElementById("scatter-title").textContent = t("scatterTitle");
    document.getElementById("quad-table-title").textContent = t("quadTableTitle");
    document.getElementById("qth-quad").textContent = t("qthQuad");
    document.getElementById("qth-count").textContent = t("qthCount");
    document.getElementById("qth-pop").textContent = t("qthPop");
    document.getElementById("qth-u25").textContent = t("qthU25");
    document.getElementById("outliers-title").textContent = t("outliersTitle");
    document.getElementById("btn-out-neg").textContent = t("outNegBtn");
    document.getElementById("btn-out-pos").textContent = t("outPosBtn");
    document.getElementById("outliers-note").textContent = t("outliersNote");
    document.getElementById("oth-code").textContent = t("othCode");
    document.getElementById("oth-name").textContent = t("othName");
    document.getElementById("oth-dep").textContent = t("othDep");
    document.getElementById("oth-tier").textContent = t("othTier");
    document.getElementById("oth-obs").textContent = t("othObs");
    document.getElementById("oth-pred").textContent = t("othPred");
    document.getElementById("oth-resid").textContent = t("othResid");
    document.getElementById("oth-svi").textContent = t("othSvi");

    // Tab 3 labels
    document.getElementById("drivers-title").textContent = t("driversTitle");
    document.querySelectorAll("#model-switcher .seg-btn").forEach((b) => {
      b.textContent = t("modelBtns")[b.dataset.model];
    });
    document.getElementById("forest-title").textContent = t("forestTitle");
    document.getElementById("semipartial-title").textContent = t("semiTitle");
    document.getElementById("reg-table-title").textContent = t("regTableTitle");
    document.getElementById("rth-term").textContent = t("rthTerm");
    document.getElementById("rth-p").textContent = t("rthP");
    document.getElementById("corr-title").textContent = t("corrTitle");

    // Tab 4 labels
    document.getElementById("sim-controls-title").textContent = t("simControlsTitle");
    document.getElementById("lbl-sim-target").textContent = t("lblSimTarget");
    const simTarget = document.getElementById("sim-target");
    simTarget.options[0].textContent = t("simTargets").q1;
    simTarget.options[1].textContent = t("simTargets").all_below_25;
    simTarget.options[2].textContent = t("simTargets").all;
    document.getElementById("lbl-sim-density").textContent = t("lblSimDensity");
    const simDens = document.getElementById("sim-density");
    simDens.options[0].textContent = t("allDensity");
    simDens.options[1].textContent = t("d3");
    simDens.options[2].textContent = t("d2");
    simDens.options[3].textContent = t("d1");
    document.getElementById("lbl-sim-boost").textContent = t("lblSimBoost");
    document.getElementById("sim-chart-title").textContent = t("simChartTitle");

    document.getElementById("methodology-summary").textContent = t("methodologySummary");
    document.getElementById("footer-scope").textContent = t("footerScope");
    document.getElementById("footer-credit").innerHTML = t("footerCredit");
  }

  function renderKPIsAndMethodology() {
    const md = state.data.metadata;
    const mr = state.data.models;
    const sb = mr.scenario_baseline;
    const m1 = mr.model1_ols_std;
    const wls = mr.model3a_wls_pop;
    const noDiplBeta = m1.terms.find((x) => x.term === "no_diploma_pct").coef;

    document.getElementById("kpi-1-label").textContent = t("kpi1Label");
    document.getElementById("kpi-1-val").textContent = fmtNum(sb.metro_epci_count);
    document.getElementById("kpi-1-sub").textContent = t("kpi1Sub").replace("{pop}", fmtNum(sb.metro_pop_std_2022 / 1e6, 1));

    const metroU25Pct = (sb.metro_pop_under_2_5 / sb.metro_pop_std_2022) * 100;
    document.getElementById("kpi-2-label").textContent = t("kpi2Label");
    document.getElementById("kpi-2-val").textContent = `${fmtNum(metroU25Pct, 1)}%`;
    document.getElementById("kpi-2-sub").textContent = t("kpi2Sub")
      .replace("{pop}", fmtNum(sb.metro_pop_under_2_5 / 1e6, 1))
      .replace("{bench}", fmtNum(md.qa_benchmarks.drees_france_hors_mayotte_pct_under_2_5, 2));

    document.getElementById("kpi-3-label").textContent = t("kpi3Label");
    document.getElementById("kpi-3-val").textContent = fmtNum(sb.q1_epci_count);
    document.getElementById("kpi-3-sub").textContent = t("kpi3Sub").replace("{pop}", fmtNum(sb.q1_pop_std_2022 / 1e6, 1));

    document.getElementById("kpi-4-label").textContent = t("kpi4Label");
    document.getElementById("kpi-4-val").textContent = fmtNum(m1.r2, 3);
    document.getElementById("kpi-4-sub").textContent = t("kpi4Sub")
      .replace("{wls}", fmtNum(wls.r2, 3))
      .replace("{beta}", fmtSigned(noDiplBeta, 3));

    const isFr = state.lang === "fr";
    const melodiList = Object.entries(md.sources.insee_melodi)
      .map(([id, info]) => `<li><code>${id}</code> (${info.vintage})</li>`)
      .join("");
    const mergers = Object.entries(md.cog_harmonization.epci_mergers_2026)
      .map(([code, m]) => `<li><code>${code}</code> — ${m.name} (${m.note})</li>`)
      .join("");

    document.getElementById("methodology-body").innerHTML = `
      <div>
        <h3>${isFr ? "Sources officielles" : "Official Sources"}</h3>
        <ul>
          <li><strong>DREES APL:</strong> ${md.sources.drees_apl.vintages.join(", ")} (Médecins généralistes, France hors Mayotte)</li>
          ${melodiList}
          <li><strong>INSEE Grille de densité:</strong> ${md.sources.insee_grille_densite.vintage}</li>
          <li><strong>Etalab Contours EPCI:</strong> ${md.sources.etalab_epci_geojson.vintage} (1000m)</li>
        </ul>
      </div>
      <div>
        <h3>${isFr ? "Harmonisation COG et limites" : "COG Harmonization & Limits"}</h3>
        <ul>
          <li>${md.cog_harmonization.plm_arrondissements}</li>
          ${mergers}
          <li>${isFr ? "Exclusions : DOM (971–974, 976) et 4 îles hors EPCI (22016, 29083, 29155, 85113) ; la part 65+ est exclue des MCO (circularité APL)." : "Exclusions: DOM (971–974, 976) & 4 non-EPCI islands (22016, 29083, 29155, 85113); % 65+ is excluded from OLS (APL age-standardization circularity)."}</li>
          <li>${isFr ? "Analyse écologique transversale au niveau EPCI : pas d'inférence causale individuelle." : "Cross-sectional ecological design at EPCI level: no individual-level causal inference."}</li>
        </ul>
      </div>
    `;
  }

  function renderGlossaryBody() {
    const groups = GLOSSARY[state.lang].groups;
    document.getElementById("glossary-body").innerHTML = groups
      .map(
        (g) => `<h3 class="glossary-group-title">${g.title}</h3>` +
          g.items
            .map(([term, def]) => `<div class="glossary-item"><span class="glossary-term">${term}:</span> ${def}</div>`)
            .join("")
      )
      .join("");
  }

  function exportFilteredCsv() {
    const rows = state.data.epciList.filter(isEpciVisible);
    const cols = [
      "code", "name", "dep", "reg", "density_cat", "density_label", "n_communes",
      "pop_std_2022", "apl_gp_2024", "apl_gp_2023", "apl_gp_delta_23_24", "pct_under_2_5",
      "svi", "quadrant", "model1_pred", "model1_resid", "med_sl", "poverty_rate",
      "no_car_pct", "living_alone_pct", "single_parent_pct", "no_diploma_pct", "pct_pop_rural",
    ];
    const esc = (v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `care_access_fr_epci_${state.deptFilter}_${state.densityFilter}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function openGlossary() {
    const bd = document.getElementById("glossary-backdrop");
    bd.classList.remove("hidden");
    bd.setAttribute("aria-hidden", "false");
  }

  function closeGlossary() {
    const bd = document.getElementById("glossary-backdrop");
    bd.classList.add("hidden");
    bd.setAttribute("aria-hidden", "true");
  }

  function renderAll() {
    renderStaticChrome();
    renderKPIsAndMethodology();
    refreshMapStyles(false);
    renderDetailPanel();
    if (state.selectedCommune) showCommuneCallout(state.selectedCommune);
    if (state.tab === "matrix") renderTab2();
    if (state.tab === "drivers") renderTab3();
    if (state.tab === "scenarios") renderTab4();
  }

  function switchTab(tabId) {
    state.tab = tabId;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabId}`));
    if (tabId === "map" && state.map) {
      setTimeout(() => state.map.invalidateSize(), 60);
    } else if (tabId === "matrix") {
      requestAnimationFrame(() => renderTab2());
    } else if (tabId === "drivers") {
      requestAnimationFrame(() => renderTab3());
    } else if (tabId === "scenarios") {
      requestAnimationFrame(() => renderTab4());
    }
  }

  // ---------------- Event Wiring ----------------
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lang = btn.dataset.lang;
      document.documentElement.lang = state.lang;
      document.querySelectorAll(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === state.lang));
      renderAll();
    });
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("map-metric").addEventListener("change", (e) => {
    state.metric = e.target.value;
    refreshMapStyles(false);
  });

  document.getElementById("density-filter").addEventListener("change", (e) => {
    state.densityFilter = e.target.value;
    refreshMapStyles(false);
  });

  document.getElementById("dept-filter").addEventListener("change", (e) => {
    state.deptFilter = e.target.value;
    refreshMapStyles(true);
  });

  document.getElementById("btn-reset-zoom").addEventListener("click", () => {
    state.deptFilter = "all";
    document.getElementById("dept-filter").value = "all";
    refreshMapStyles(true);
  });

  const searchInput = document.getElementById("commune-search");
  searchInput.addEventListener("focus", ensureCommunesLoaded);
  searchInput.addEventListener("input", handleSearchInput);
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrapper")) {
      document.getElementById("commune-results").classList.add("hidden");
    }
  });

  document.getElementById("btn-out-neg").addEventListener("click", () => {
    state.outlierMode = "neg";
    document.getElementById("btn-out-neg").classList.add("active");
    document.getElementById("btn-out-pos").classList.remove("active");
    renderOutliersTable();
  });

  document.getElementById("btn-out-pos").addEventListener("click", () => {
    state.outlierMode = "pos";
    document.getElementById("btn-out-pos").classList.add("active");
    document.getElementById("btn-out-neg").classList.remove("active");
    renderOutliersTable();
  });

  document.querySelectorAll("#model-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeModel = btn.dataset.model;
      document.querySelectorAll("#model-switcher .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.model === state.activeModel));
      renderTab3();
    });
  });

  ["sim-target", "sim-density", "sim-boost"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderTab4);
  });

  document.getElementById("btn-print").addEventListener("click", () => window.print());
  document.getElementById("btn-export-csv").addEventListener("click", exportFilteredCsv);
  document.getElementById("btn-glossary").addEventListener("click", openGlossary);
  document.getElementById("btn-glossary-close").addEventListener("click", closeGlossary);
  document.getElementById("glossary-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "glossary-backdrop") closeGlossary();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeGlossary();
  });

  loadAll();
})();
