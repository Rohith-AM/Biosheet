# 🧪 BioSheet 2.0
> **High-Precision Laboratory Scientific Spreadsheet & Bio-Kinetics Engine**  
> *Engineered in compiled Rust with Neumaier Compensated Mathematics, Reactive DAG Evaluation, and Embedded Laboratory Visualizations.*

[![Rust](https://img.shields.io/badge/Language-Rust%202021-DEA584.svg?style=flat-square&logo=rust)](https://www.rust-lang.org)
[![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript-61DAFB.svg?style=flat-square&logo=react)](https://reactjs.org)
[![Binary Size](https://img.shields.io/badge/Binary%20Size-3.1%20MB-10B981.svg?style=flat-square)](#architecture)
[![Precision](https://img.shields.io/badge/Precision-Neumaier%20%7C%2021--Digit%20Mode-06B6D4.svg?style=flat-square)](#precision-engine)
[![Platform](https://img.shields.io/badge/Platform-Linux%20%7C%20Windows-8B5CF6.svg?style=flat-square)](#installation--deployment)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B.svg?style=flat-square)](LICENSE)

---

## 🎯 The Mission

Standard general-purpose spreadsheets (Excel, Google Sheets) were architected for financial accounting, not molecular biochemistry or spatial ecology. When evaluated across thousands of sequential cellular concentrations, standard floating-point addition accumulates **catastrophic truncation drift**. Furthermore, students are frequently forced to wrestle with Python syntax and package dependencies (`numpy`, `scipy`, `pandas`) for an entire semester before performing a simple Michaelis-Menten regression or Shannon biodiversity index.

**BioSheet 2.0** bridges this gap:
1. **Zero Truncation Drift:** Employs compiled Rust numerical routines with Neumaier compensated summation and two-pass Bessel variance.
2. **Laboratory Native:** Features 20+ built-in biological functions across Ecology, Biochemistry, Genetics, Biostatistics, and Pharmacology.
3. **Ultra-Lightweight & Offline:** A standalone **3.1 MB executable** with zero external C dependencies, zero cloud tracking, and embedded WebUI.

---

## 🏗️ Architecture

```mermaid
flowchart TD
    UI["🖥️ Modern Laboratory WebUI\n(Vite + React + Tailwind + Chart.js)"]
    API["⚡ Axum Local IPC Daemon\n(http://127.0.0.1:4567)"]
    DAG["🕸️ Reactive Dependency Graph\n(Kahn's Topological Sort & Cycle Detection)"]
    CORE["🦀 biosheet-core (Rust)\n(Neumaier Compensated Math Kernel)"]
    CACHE["🧬 UniProt Local Memory Cache\n(~2 KB Payload / 0ms Recalls)"]
    PROJ["💾 .biosheet Project Engine\n(State, Formulas & Range Preservation)"]

    UI <-->|JSON Batch Recalc| API
    API --> DAG
    DAG --> CORE
    UI <--> CACHE
    UI <--> PROJ
```

- **`biosheet-core`**: Standalone, decoupled Rust crate with pure mathematical routines and zero web dependencies.
- **`biosheet-server`**: High-performance Axum daemon embedding the entire production frontend inside its `.rodata` section via `rust-embed`.
- **`biosheet-desktop`**: Virtualized, responsive spreadsheet interface supporting light (*"Paper Clean"*) and dark (*"Lab Dark"*) laboratory environments.

---

## 🔬 Core Innovations

### 1. Neumaier Compensated Summation Kernel
Traditional floating point evaluations discard lower-order bits when accumulating sums across large matrices. BioSheet utilizes an algebraic accumulator tracking discarded residuals:

$$t = \text{sum} + x$$
$$c \mathrel{+}= (x - t) + \text{sum} \quad (\text{if } |x| > |\text{sum}|)$$

This guarantees machine-epsilon precision ($O(\epsilon)$) across millions of cellular iterations without accumulation drift.

### 2. Optional 21-Digit Ultra-Precision Mode
While NASA interplanetary navigation utilizes 15 digits of $\pi$ and the observable universe can be bounded to a hydrogen radius with 37 digits, atomic DNA bond vibrations and enzyme substrate kinetics operate at the subatomic borderline. BioSheet features a 1-click **21-Digit Ultra-Precision Mode** preserving up to 21 significant digits without premature display rounding.

### 3. Lightweight UniProt Database Lookups
Directly query proteins inside any cell without leaving the spreadsheet:
```excel
=UNIPROT("P04637", "name")     --> Cellular tumor antigen p53
=UNIPROT("P04637", "length")   --> 393 aa
=UNIPROT("P04637", "mass")     --> 43.65 kDa
=UNIPROT("P04637", "organism") --> Homo sapiens
```
All queries are cached locally in memory (~2 KB payload) to provide **0 ms latency** across recalculations.

### 4. Reactive Dependency Graph & Cycle Defense
Expressions are parsed into an Abstract Syntax Tree (AST) and resolved using **Kahn's Topological Sorting algorithm**. If a circular dependency is detected (e.g. `A1 = B1 + 1` and `B1 = A1 * 2`), BioSheet immediately isolates the loop and raises `#CYCLE!` rather than deadlocking the system.

---

## 🧬 Biological Formula Library

| Domain | Formula | Description & Equation |
|---|---|---|
| **Ecology** | `=SHANNON(range)` | Shannon-Wiener diversity index: $H' = -\sum (p_i \ln p_i)$ |
| **Ecology** | `=SIMPSON(range)` | Gini-Simpson index: $1 - D = 1 - \frac{\sum n_i(n_i - 1)}{N(N - 1)}$ |
| **Ecology** | `=EVENNESS(range)` | Pielou's species evenness: $J = \frac{H'}{\ln S}$ |
| **Ecology** | `=RICHNESS(range)` | Species richness count: $S = \text{count}(x > 0)$ |
| **Biochemistry** | `=MICHAELIS(S, Vmax, Km)` | Michaelis-Menten velocity: $v = \frac{V_{max}[S]}{K_m + [S]}$ |
| **Biochemistry** | `=BEER_LAMBERT(A, eps, l)`| Spectrophotometric concentration: $c = \frac{A}{\epsilon \cdot l}$ |
| **Biochemistry** | `=DILUTION(C1, V1, V2)` | Serial dilution final concentration: $C_2 = \frac{C_1 V_1}{V_2}$ |
| **Genetics** | `=GC_CONTENT(seq)` | Guanine-Cytosine ratio: $\%GC = \frac{G + C}{\text{Length}} \times 100$ |
| **Genetics** | `=TM(seq, [na_salt])` | DNA melting temperature via Marmur-Doty thermodynamics |
| **Genetics** | `=HARDY_WEINBERG(AA, Aa, aa)` | Chi-square genotype equilibrium test p-value |
| **Biostatistics** | `=T_TEST(group1, group2)` | Welch's two-sample t-test p-value (Satterthwaite df) |
| **Biostatistics** | `=ANOVA(g1, g2, g3...)` | One-way ANOVA F-distribution p-value |
| **Biostatistics** | `=CORRELATION(x, y)` | Pearson product-moment correlation coefficient $r$ |
| **Pharmacology** | `=HILL(dose, bot, top, ec50, s)` | 4-Parameter Logistic (4PL) dose-response model |
| **Pharmacology** | `=AUC(time, conc)` | Non-compartmental PK trapezoidal area under curve |

---

## 📦 Installation & Deployment

### Linux (Ubuntu / Debian / Mint)
Download the Debian package from [Releases](../../releases) or build locally:
```bash
# 1-Click Debian Package Install (885 KB)
sudo dpkg -i biosheet_2.0.0_amd64.deb

# Launch BioSheet from terminal or desktop menu:
biosheet --open
```

### Portable Linux Tarball
```bash
tar -xzf biosheet-2.0-linux-x86_64.tar.gz
./install.sh
```

### Windows (.exe)
Download `biosheet-windows-x86_64.exe` from [GitHub Releases](../../releases).  
*Double-click to launch — it runs the embedded Rust daemon and opens your default browser instantly.*

---

## 🛠️ Building from Source

### Prerequisites
- [Rust toolchain](https://rustup.rs/) (1.75+)
- [Node.js](https://nodejs.org/) (v18+)

```bash
# 1. Clone repository
git clone https://github.com/rohith/biosheet.git
cd biosheet

# 2. Build production frontend
cd biosheet-desktop
npm install
npm run build
cd ..

# 3. Compile standalone release binary
cargo build --release -p biosheet-server

# 4. Run binary (with auto-browser launch)
./target/release/biosheet-server --open
```

### Building Distribution Packages (.deb & .tar.gz)
```bash
./build_dist.sh
```
All outputs are created in the `./dist/` directory.

---

## 💾 Native `.biosheet` File Format

BioSheet introduces an open JSON-based laboratory workbook format:
```json
{
  "app": "BioSheet",
  "version": "2.0",
  "format": "biosheet",
  "precisionMode": "ultra_21",
  "grid": {
    "A1": { "raw": "Substrate [S]", "value": "Substrate [S]" },
    "B1": { "raw": "Velocity V", "value": "Velocity V" },
    "C1": { "raw": "=MICHAELIS(A1, 100, 25)", "value": "28.5714" }
  }
}
```

---

## 📜 License

Distributed under the **MIT License**. Free for academic, institutional, and laboratory usage.

Developed with passion for biology students by **Rohith**, *Azim Premji University*.
