# BioSheet 2.0 — Architectural Specification & Engineering Blueprint

> **Mission:** Build a high-performance, laboratory-grade, offline-first desktop spreadsheet application for biological, environmental, biochemical, and medical research. Powered by a pure, compiled Rust numerical engine delivering uncompromising R-level mathematical precision directly into native spreadsheet cells.

---

## 1. System Architecture Overview

```
┌────────────────────────────────────────────────────────────────────────┐
│                        DESKTOP PRESENTATION LAYER                      │
│                (Tauri Shell + High-Speed Canvas Grid)                  │
│                                                                        │
│   • 60/120 FPS infinite spreadsheet canvas scrolling                   │
│   • JetBrains Mono scientific data typography                          │
│   • Live formula autocomplete: =SHANNON, =MICHAELIS, =ANOVA, etc.      │
│   • Instant drag-and-drop cell formula propagation                     │
│   • 100% Offline, zero telemetry, lab-grade data privacy               │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Binary IPC / Direct C ABI
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 BIOSHEET COMPUTATION ENGINE (CORE RUST)                │
│                                                                        │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ 1. Formula Lexer, Parser & Dependency DAG                        │  │
│  │    • Tokenizes cell expressions: =T_TEST(A1:A20, B1:B20)         │  │
│  │    • Directed Acyclic Graph (DAG) for reactive cell dependencies │  │
│  │    • Cycle detection & topological evaluation order              │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ 2. Numerical Precision Kernel                                    │  │
│  │    • Kahan & Neumaier compensated summation (zero drift)         │  │
│  │    • Welford's two-pass algorithm for variance & covariance      │  │
│  │    • High-order numerical quadrature & special functions (Gamma) │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ 3. Domain Biological Modules                                     │  │
│  │    ├── [eco]     Diversity indices, Evenness, Mark-Recapture     │  │
│  │    ├── [biochem] Michaelis-Menten nonlinear fit, Lineweaver-Burk │  │
│  │    ├── [molbio]  Thermodynamic Tm, PCR primer physics, Dilutions │  │
│  │    ├── [biostat] Welch's T-Test, ANOVA, Chi-Square, Regressions  │  │
│  │    └── [pharma]  Hill IC50, Pharmacokinetics (t1/2, Vd, Cl)      │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Scientific Formula Specification

| Category | Function Name | Signature | Mathematical Definition & R Parity |
| :--- | :--- | :--- | :--- |
| **Ecology** | `=SHANNON(range)` | `(counts: &[f64]) -> f64` | $H' = -\sum p_i \ln(p_i)$ (matches `vegan::diversity`) |
| | `=SIMPSON(range)` | `(counts: &[f64]) -> f64` | $1 - D = 1 - \frac{\sum n_i(n_i - 1)}{N(N - 1)}$ |
| | `=PIELOU(range)` | `(counts: &[f64]) -> f64` | $J = H' / \ln(S)$ (strictly bounded $[0, 1]$) |
| | `=RICHNESS(range)` | `(counts: &[f64]) -> usize` | $S = \text{count}(x > 0)$ |
| | `=MARK_RECAPTURE(M, C, R)` | `(M: u64, C: u64, R: u64) -> f64` | Chapman estimator: $N = \frac{(M+1)(C+1)}{R+1} - 1$ |
| **Genetics** | `=HARDY_WEINBERG(p)` | `(p: f64) -> [f64; 3]` | $\{p^2, 2pq, q^2\}$ |
| | `=HW_CHISQ(obsAA, obsAa, obsaa)`| `(...) -> (f64, f64)` | Pearson $\chi^2$ test with 1 degree of freedom |
| **Biochemistry** | `=MICHAELIS(S, Vmax, Km)` | `(S: f64, Vmax: f64, Km: f64) -> f64` | $v = \frac{V_{\max} [S]}{K_m + [S]}$ |
| | `=BEER_LAMBERT(A, eps, l)` | `(A: f64, eps: f64, l: f64) -> f64` | $c = A / (\varepsilon \cdot l)$ |
| **Molecular Bio**| `=DILUTION(C1, V1, C2)` | `(C1: f64, V1: f64, C2: f64) -> f64` | $V_2 = (C_1 \cdot V_1) / C_2$ |
| | `=DNA_TM(seq, na_conc)` | `(seq: &str, na: f64) -> f64` | Nearest-neighbor thermodynamics with salt correction |
| **Statistics** | `=T_TEST(group1, group2)` | `(a: &[f64], b: &[f64]) -> (f64, f64)` | Welch's $t$ with Welch–Satterthwaite $df$ & $p$-value |
| | `=ANOVA(range_matrix)` | `(groups: &[&[f64]]) -> (f64, f64)`| One-way ANOVA $F$-statistic & $p$-value |
| **Pharmacology** | `=HILL_IC50(conc, top, bottom, ic50, hill)` | `(...) -> f64` | $\text{Resp} = \text{Bottom} + \frac{\text{Top} - \text{Bottom}}{1 + ([\text{Conc}] / IC_{50})^{\text{Hill}}}$ |

---

## 3. Technology Stack & Packaging Targets

- **Core Engine:** Pure Rust 1.97+ (`biosheet-core`)
- **Desktop Shell:** Tauri v2 (Rust desktop harness, ultra-lightweight ~15 MB executable)
- **Packaging:**
  - Linux: `.deb`, `.rpm`, `AppImage` (Universal Linux binary)
  - Windows: `.exe` installer / standalone portable binary
  - Architecture: `x86_64` and `aarch64` (ARM64)
