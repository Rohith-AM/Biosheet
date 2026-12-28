# 🧪 BioSheet
> **High-Precision Laboratory Scientific Spreadsheet & Bio-Kinetics Engine**  
> *Pure Rust GPU-accelerated native desktop app (egui/wgpu) + lightweight embedded desktop edition — built for 1M+ rows, Neumaier precision, and biological math.*

[![Rust](https://img.shields.io/badge/Language-Rust%202021-DEA584.svg?style=flat-square&logo=rust)](https://www.rust-lang.org)
[![GUI](https://img.shields.io/badge/Native%20GPU-egui%20%2B%20wgpu-10B981.svg?style=flat-square)](#architecture)
[![1M Rows](https://img.shields.io/badge/1M%20Rows-2.25s%20Idle%20%7C%207.27s%20Load-06B6D4.svg?style=flat-square)](#performance)
[![Precision](https://img.shields.io/badge/Precision-Neumaier%20%7C%2021--Digit%20Mode-F59E0B.svg?style=flat-square)](#core-innovations)
[![Platform](https://img.shields.io/badge/Platform-Linux%20%7C%20Windows-8B5CF6.svg?style=flat-square)](#installation--downloads)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B.svg?style=flat-square)](LICENSE)

---

## 🎯 The Mission

Standard general-purpose spreadsheets (Excel, Google Sheets) were architected for financial accounting, not molecular biochemistry or spatial ecology. When evaluated across thousands of sequential cellular concentrations, standard floating-point addition accumulates **catastrophic truncation drift**. Furthermore, students are frequently forced to wrestle with Python syntax and package dependencies (`numpy`, `scipy`, `pandas`) for an entire semester before performing a simple Michaelis-Menten regression or Shannon biodiversity index.

**BioSheet** bridges this gap:
1. **Pure Rust Native GPU Edition (`biosheet-native`):** Zero browser/Chromium overhead, ~15–20 MB baseline RAM, 120 FPS hardware-accelerated grid, and streaming **1M rows (26 MB CSV) in 2.25s** (idle) / **7.27s** (under heavy multitasking load).
2. **Zero Truncation Drift:** Compiled Rust numerical routines with Neumaier compensated summation and two-pass Bessel variance.
3. **Laboratory Native:** 20+ built-in biological functions across Ecology, Biochemistry, Genetics, Biostatistics, and Pharmacology — plus built-in presets, live GPU plots (`egui_plot`), and an interactive Formula Catalog.
4. **Offline-First & Downloadable:** Standalone Linux (`.deb`, `.tar.gz`, binaries) and Windows (`.exe`) releases with zero cloud tracking.

---

## ⚡ Performance

Tested on Linux desktop with a **1,000,000-row CSV (`benchmark_1M.csv`, 26 MB)** using `biosheet-native`:
- **Idle load:** `2.25 s`
- **Heavy multitasking (Chrome, Firefox, Zotero, Obsidian, Tana open):** `7.27 s`
- **Baseline RAM:** `~15–20 MB` (no Chromium / WebView bloat)

---

## 🏗️ Architecture

```mermaid
flowchart TD
    NATIVE["⚡ biosheet-native (Pure Rust GPU)\n(eframe + egui + egui_plot • 1M Row Virtual Grid)"]
    UI["🖥️ Embedded Web Desktop UI\n(Vite + React + Tailwind + Chart.js)"]
    API["🔌 biosheet-server\n(Axum Local IPC • rust-embed)"]
    DAG["🕸️ Reactive Dependency Graph\n(Kahn's Topological Sort & Cycle Detection)"]
    CORE["🦀 biosheet-core (Rust)\n(Neumaier Compensated Math Kernel)"]

    NATIVE --> DAG
    UI <-->|JSON Batch Recalc| API
    API --> DAG
    DAG --> CORE
```

- **`biosheet-native`**: Pure Rust immediate-mode GPU spreadsheet (`egui` / `eframe` / `egui_plot`) with 2D virtualized scrolling, drag selection, column resizing, CSV streaming & export, right-click menu, keyboard shortcuts, and formula autocomplete.
- **`biosheet-core`**: Standalone, decoupled Rust crate with pure mathematical routines and zero UI dependencies.
- **`biosheet-server`**: High-performance Axum daemon embedding the production React frontend via `rust-embed`.
- **`biosheet-desktop`**: Responsive React spreadsheet interface supporting light (*"Paper Clean"*) and dark (*"Lab Dark"*) modes.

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

## 📦 Installation & Downloads

Download the latest binaries directly from [GitHub Releases](https://github.com/Rohith-AM/Biosheet/releases).

### Linux (Ubuntu / Debian / Mint)
```bash
# Install both Native GPU (biosheet-native) & Web Desktop (biosheet):
sudo dpkg -i biosheet_2.0.0_amd64.deb

# Launch Pure Rust GPU Edition (~15 MB RAM, 120 FPS):
biosheet-native

# Or launch Embedded Web Desktop Edition:
biosheet --open
```

### Portable Linux Tarball
```bash
tar -xzf biosheet-2.0-linux-x86_64.tar.gz
./install.sh
```

### Windows (`.exe`)
Download from [GitHub Releases](https://github.com/Rohith-AM/Biosheet/releases):
- **`biosheet-native-windows-x86_64.exe`** — Pure Rust GPU desktop app (recommended)
- **`biosheet-windows-x86_64.exe`** — Embedded server + web desktop UI

---

## 🛠️ Building from Source

### Prerequisites
- [Rust toolchain](https://rustup.rs/) (1.75+)
- [Node.js](https://nodejs.org/) (v18+, only needed for `biosheet-server`)

```bash
# 1. Clone repository
git clone https://github.com/Rohith-AM/Biosheet.git
cd Biosheet

# 2. Build & run Pure Rust GPU Edition
cargo build --release -p biosheet-native
./target/release/biosheet-native

# 3. (Optional) Build Web Desktop Edition
cd biosheet-desktop && npm install && npm run build && cd ..
cargo build --release -p biosheet-server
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
