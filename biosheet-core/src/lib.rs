//! BioSheet Core Engine — Laboratory-Grade Precision Computing for Biological Science
//! Pure Rust compiled implementation of statistical and computational biology routines.

pub mod precision;
pub mod eco;
pub mod biochem;
pub mod molbio;
pub mod biostat;
pub mod pharma;
pub mod special;
pub mod dag;
pub mod formula;

// Precision primitives
pub use precision::{kahan_sum, compensated_mean, compensated_variance};

// Ecology & Population
pub use eco::{shannon_index, simpson_index, pielou_evenness, species_richness, mark_recapture_chapman};

// Biochemistry
pub use biochem::{michaelis_menten, beer_lambert_concentration, dilution_c2};

// Molecular Biology & Genetics
pub use molbio::{
    hardy_weinberg_test, dna_gc_content, reverse_complement, dna_melting_temp,
    pcr_annealing_temperature, HardyWeinbergResult, MolBioError,
};

// Biostatistics
pub use biostat::{
    welch_t_test, one_way_anova, pearson_correlation, TTestResult, AnovaResult,
    CorrelationResult, BiostatError,
};

// Pharmacology & PK
pub use pharma::{
    four_parameter_logistic, elimination_rate_constant, elimination_half_life,
    volume_of_distribution, systemic_clearance, auc_trapezoidal, PkSummary, PharmaError,
};

// DAG & Cell coordinates
pub use dag::{CellCoord, DependencyGraph, DagError};

// Formula AST & Evaluator
pub use formula::{
    parse_formula, evaluate_expr, CellLookup, Expr, Token, BinaryOp, FormulaError,
};
