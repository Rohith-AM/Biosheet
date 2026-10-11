import { FormulaDefinition } from './types';

export const FORMULA_CATALOG: FormulaDefinition[] = [
  // Ecology
  {
    name: 'SHANNON',
    category: 'Ecology',
    signature: '=SHANNON(range)',
    description: "Shannon-Wiener diversity index H' with R vegan parity.",
    equation: "H' = -∑ (p_i * ln(p_i))",
    example: '=SHANNON(A2:A20)',
  },
  {
    name: 'SIMPSON',
    category: 'Ecology',
    signature: '=SIMPSON(range)',
    description: 'Gini-Simpson diversity index (1 - D).',
    equation: '1 - D = 1 - ∑(n_i*(n_i - 1)) / (N*(N - 1))',
    example: '=SIMPSON(A2:A20)',
  },
  {
    name: 'EVENNESS',
    category: 'Ecology',
    signature: '=EVENNESS(range)',
    description: "Pielou's species evenness J bounded [0.0, 1.0].",
    equation: "J = H' / ln(S)",
    example: '=EVENNESS(A2:A20)',
  },
  {
    name: 'RICHNESS',
    category: 'Ecology',
    signature: '=RICHNESS(range)',
    description: 'Species richness S (count of taxa with non-zero abundance).',
    equation: 'S = count(x > 0)',
    example: '=RICHNESS(A2:A20)',
  },

  // Biochemistry
  {
    name: 'MICHAELIS',
    category: 'Biochemistry',
    signature: '=MICHAELIS(substrate, vmax, km)',
    description: 'Enzyme kinetics reaction velocity via Michaelis-Menten equation.',
    equation: 'v = (Vmax * [S]) / (Km + [S])',
    example: '=MICHAELIS(A2, 100, 25)',
  },
  {
    name: 'DILUTION',
    category: 'Biochemistry',
    signature: '=DILUTION(c1, v1, v2)',
    description: 'Serial dilution final concentration C2.',
    equation: 'C2 = (C1 * V1) / V2',
    example: '=DILUTION(10, 5, 50)',
  },
  {
    name: 'BEER_LAMBERT',
    category: 'Biochemistry',
    signature: '=BEER_LAMBERT(absorbance, molar_extinction, path_length_cm)',
    description: 'Molar concentration from UV-Vis spectrophotometry.',
    equation: 'c = A / (ε * l)',
    example: '=BEER_LAMBERT(0.85, 6200, 1.0)',
  },

  // Genetics & Molecular Biology
  {
    name: 'HARDY_WEINBERG',
    category: 'Genetics',
    signature: '=HARDY_WEINBERG(obs_AA, obs_Aa, obs_aa)',
    description: 'Hardy-Weinberg equilibrium test p-value via Chi-Square (df=1).',
    equation: 'χ² = ∑ (O - E)² / E',
    example: '=HARDY_WEINBERG(36, 48, 16)',
  },
  {
    name: 'GC_CONTENT',
    category: 'Genetics',
    signature: '=GC_CONTENT(dna_sequence_or_cell)',
    description: 'Guanine-Cytosine content percentage (0.0% to 100.0%).',
    equation: '%GC = (G + C) / Length * 100',
    example: '=GC_CONTENT(B2)',
  },
  {
    name: 'TM',
    category: 'Genetics',
    signature: '=TM(dna_sequence_or_cell, [na_salt_molar])',
    description: 'DNA Melting Temperature (°C) via Marmur-Doty salt-adjusted / Wallace rule.',
    equation: 'Tm = 81.5 + 16.6*log10([Na+]) + 0.41*(%GC) - 600/L',
    example: '=TM(B2, 0.05)',
  },

  // Biostatistics
  {
    name: 'T_TEST',
    category: 'Biostatistics',
    signature: '=T_TEST(group1_range, group2_range)',
    description: "Welch's Two-Sample t-test two-tailed p-value with Satterthwaite df.",
    equation: 't = (x̄1 - x̄2) / √(s1²/n1 + s2²/n2)',
    example: '=T_TEST(A2:A15, B2:B15)',
  },
  {
    name: 'ANOVA',
    category: 'Biostatistics',
    signature: '=ANOVA(group1_range, group2_range, ...)',
    description: 'One-Way Analysis of Variance (ANOVA) exact F-distribution p-value.',
    equation: 'F = MS_between / MS_within',
    example: '=ANOVA(A2:A10, B2:B10, C2:C10)',
  },
  {
    name: 'CORRELATION',
    category: 'Biostatistics',
    signature: '=CORRELATION(x_range, y_range)',
    description: 'Pearson product-moment correlation coefficient r with Neumaier compensation.',
    equation: 'r = ∑(dx * dy) / √(∑dx² * ∑dy²)',
    example: '=CORRELATION(A2:A20, B2:B20)',
  },

  // Pharmacology
  {
    name: 'HILL',
    category: 'Pharmacology',
    signature: '=HILL(dose, bottom, top, ec50, hill_slope)',
    description: '4-Parameter Logistic (4PL) dose-response curve response.',
    equation: 'Y = Bottom + (Top - Bottom) / (1 + (EC50/Dose)^Slope)',
    example: '=HILL(A2, 0, 100, 15, 1.2)',
  },
  {
    name: 'AUC',
    category: 'Pharmacology',
    signature: '=AUC(time_range, conc_range)',
    description: 'Non-compartmental Pharmacokinetics Area Under Curve (linear trapezoidal).',
    equation: 'AUC = ∑ (C_i + C_{i+1})/2 * Δt',
    example: '=AUC(A2:A10, B2:B10)',
  },
  {
    name: 'HALF_LIFE',
    category: 'Pharmacology',
    signature: '=HALF_LIFE(kel)',
    description: 'Elimination half-life t1/2 from elimination rate constant kel.',
    equation: 't1/2 = ln(2) / kel',
    example: '=HALF_LIFE(0.346)',
  },

  // Standard Math
  {
    name: 'SUM',
    category: 'Math',
    signature: '=SUM(range)',
    description: 'Neumaier compensated summation (zero floating-point accumulation drift).',
    equation: 'S = ∑ x_i with running error compensation',
    example: '=SUM(A2:A100)',
  },
  {
    name: 'AVERAGE',
    category: 'Math',
    signature: '=AVERAGE(range)',
    description: 'Compensated arithmetic mean.',
    equation: 'x̄ = (∑ x_i) / n',
    example: '=AVERAGE(A2:A100)',
  },
  {
    name: 'VAR',
    category: 'Math',
    signature: '=VAR(range)',
    description: "Two-pass sample variance with Bessel's correction (n - 1).",
    equation: 's² = ∑ (x_i - x̄)² / (n - 1)',
    example: '=VAR(A2:A100)',
  },
  {
    name: 'STDEV',
    category: 'Math',
    signature: '=STDEV(range)',
    description: 'Sample standard deviation.',
    equation: 's = √(s²)',
    example: '=STDEV(A2:A100)',
  },
  {
    name: 'COUNT',
    category: 'Math',
    signature: '=COUNT(range)',
    description: 'Count of non-empty evaluated cells.',
    equation: 'count(range)',
    example: '=COUNT(A2:A100)',
  },
];
