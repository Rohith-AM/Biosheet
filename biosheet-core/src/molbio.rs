//! Molecular Biology and Genetics Analytical Routines
//! Provides Hardy-Weinberg equilibrium test, DNA thermodynamic properties,
//! GC content, and PCR annealing temperature calculations.

use serde::{Deserialize, Serialize};
use thiserror::Error;
use crate::special::inc_gamma_upper;

#[derive(Error, Debug, PartialEq)]
pub enum MolBioError {
    #[error("Zero or negative organism population count provided")]
    InvalidPopulationCount,
    #[error("Invalid nucleotide character encountered: '{0}'")]
    InvalidNucleotide(char),
    #[error("DNA sequence must not be empty")]
    EmptySequence,
    #[error("Salt concentration must be positive")]
    InvalidSaltConcentration,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct HardyWeinbergResult {
    pub p: f64,
    pub q: f64,
    pub expected_aa_dominant: f64,
    pub expected_aa_hetero: f64,
    pub expected_aa_recessive: f64,
    pub chi_square: f64,
    pub df: usize,
    pub p_value: f64,
    pub is_equilibrium: bool,
}

/// Computes Hardy-Weinberg Equilibrium given observed counts of AA, Aa, and aa genotypes.
/// Calculates allele frequencies, expected genotype counts, Chi-Square statistic, and exact p-value.
pub fn hardy_weinberg_test(
    obs_aa_dom: f64,
    obs_hetero: f64,
    obs_aa_rec: f64,
) -> Result<HardyWeinbergResult, MolBioError> {
    if obs_aa_dom < 0.0 || obs_hetero < 0.0 || obs_aa_rec < 0.0 {
        return Err(MolBioError::InvalidPopulationCount);
    }
    let n = obs_aa_dom + obs_hetero + obs_aa_rec;
    if n <= 0.0 {
        return Err(MolBioError::InvalidPopulationCount);
    }

    // Allele frequencies
    let p = (2.0 * obs_aa_dom + obs_hetero) / (2.0 * n);
    let q = 1.0 - p;

    // Expected genotype frequencies under HWE: p^2 * N, 2pq * N, q^2 * N
    let exp_dom = p * p * n;
    let exp_het = 2.0 * p * q * n;
    let exp_rec = q * q * n;

    // Chi-Square statistic
    let mut chi_sq = 0.0;
    if exp_dom > 0.0 {
        chi_sq += (obs_aa_dom - exp_dom).powi(2) / exp_dom;
    }
    if exp_het > 0.0 {
        chi_sq += (obs_hetero - exp_het).powi(2) / exp_het;
    }
    if exp_rec > 0.0 {
        chi_sq += (obs_aa_rec - exp_rec).powi(2) / exp_rec;
    }

    // Degrees of freedom for 2 alleles and 3 genotypes = k - 1 - m = 3 - 1 - 1 = 1
    let df = 1;
    let p_value = inc_gamma_upper(0.5, chi_sq / 2.0);
    let is_equilibrium = p_value >= 0.05;

    Ok(HardyWeinbergResult {
        p,
        q,
        expected_aa_dominant: exp_dom,
        expected_aa_hetero: exp_het,
        expected_aa_recessive: exp_rec,
        chi_square: chi_sq,
        df,
        p_value,
        is_equilibrium,
    })
}

/// Calculates percentage GC content of a nucleotide sequence (0.0% to 100.0%)
pub fn dna_gc_content(seq: &str) -> Result<f64, MolBioError> {
    let clean: Vec<char> = seq
        .chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| c.to_ascii_uppercase())
        .collect();

    if clean.is_empty() {
        return Err(MolBioError::EmptySequence);
    }

    let mut gc_count = 0usize;
    for &ch in &clean {
        match ch {
            'G' | 'C' => gc_count += 1,
            'A' | 'T' | 'U' | 'N' => {},
            other => return Err(MolBioError::InvalidNucleotide(other)),
        }
    }

    Ok((gc_count as f64 / clean.len() as f64) * 100.0)
}

/// Returns the reverse complement of a 5' to 3' DNA sequence
pub fn reverse_complement(seq: &str) -> Result<String, MolBioError> {
    let clean: Vec<char> = seq
        .chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| c.to_ascii_uppercase())
        .collect();

    if clean.is_empty() {
        return Err(MolBioError::EmptySequence);
    }

    let mut rev_comp = Vec::with_capacity(clean.len());
    for &ch in clean.iter().rev() {
        let comp = match ch {
            'A' => 'T',
            'T' => 'A',
            'G' => 'C',
            'C' => 'G',
            'N' => 'N',
            other => return Err(MolBioError::InvalidNucleotide(other)),
        };
        rev_comp.push(comp);
    }

    Ok(rev_comp.into_iter().collect())
}

/// Calculates DNA Melting Temperature (Tm in °C).
/// For short sequences (< 14 nt): Wallace rule: Tm = 2*(A+T) + 4*(G+C)
/// For longer sequences (≥ 14 nt): Salt-adjusted Marmur-Schildkraut-Doty formula:
/// Tm = 81.5 + 16.6 * log10([Na+]) + 0.41 * (%GC) - (600 / Length)
/// Default standard PCR salt concentration: na_salt_molar = 0.05 (50 mM Na+)
pub fn dna_melting_temp(seq: &str, na_salt_molar: f64) -> Result<f64, MolBioError> {
    if na_salt_molar <= 0.0 {
        return Err(MolBioError::InvalidSaltConcentration);
    }

    let clean: Vec<char> = seq
        .chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| c.to_ascii_uppercase())
        .collect();

    let len = clean.len();
    if len == 0 {
        return Err(MolBioError::EmptySequence);
    }

    let mut a_count = 0;
    let mut t_count = 0;
    let mut g_count = 0;
    let mut c_count = 0;

    for &ch in &clean {
        match ch {
            'A' => a_count += 1,
            'T' => t_count += 1,
            'G' => g_count += 1,
            'C' => c_count += 1,
            'N' => {},
            other => return Err(MolBioError::InvalidNucleotide(other)),
        }
    }

    if len < 14 {
        // Wallace Rule
        let tm = 2.0 * (a_count + t_count) as f64 + 4.0 * (g_count + c_count) as f64;
        Ok(tm)
    } else {
        // Marmur-Schildkraut-Doty salt adjusted
        let gc_pct = ((g_count + c_count) as f64 / len as f64) * 100.0;
        let salt_correction = 16.6 * na_salt_molar.log10();
        let tm = 81.5 + salt_correction + 0.41 * gc_pct - (600.0 / len as f64);
        Ok(tm)
    }
}

/// Estimates optimal PCR annealing temperature (Ta) given forward and reverse primer melting temperatures.
/// Based on empirical formulation: Ta = min(Tm1, Tm2) - 5.0 °C
pub fn pcr_annealing_temperature(tm_fwd: f64, tm_rev: f64) -> f64 {
    tm_fwd.min(tm_rev) - 5.0
}

#[cfg(test)]
mod tests {
    use super::*;
    use approx::assert_relative_eq;

    #[test]
    fn test_hardy_weinberg_equilibrium() {
        // Example: 100 individuals -> 36 AA, 48 Aa, 16 aa
        // p = (72 + 48) / 200 = 0.6, q = 0.4
        // Expected: 36, 48, 16 -> Chi-square = 0.0 -> p-value = 1.0
        let res = hardy_weinberg_test(36.0, 48.0, 16.0).unwrap();
        assert_relative_eq!(res.p, 0.6, epsilon = 1e-10);
        assert_relative_eq!(res.q, 0.4, epsilon = 1e-10);
        assert_relative_eq!(res.chi_square, 0.0, epsilon = 1e-10);
        assert_relative_eq!(res.p_value, 1.0, epsilon = 1e-10);
        assert!(res.is_equilibrium);
    }

    #[test]
    fn test_gc_content() {
        let gc = dna_gc_content("ATGCGC").unwrap(); // 4 GC out of 6 = 66.6666%
        assert_relative_eq!(gc, 66.66666666666667, epsilon = 1e-10);
    }

    #[test]
    fn test_reverse_complement() {
        let rev = reverse_complement("ATGCGGT").unwrap();
        assert_eq!(rev, "ACCGCAT");
    }

    #[test]
    fn test_melting_temp() {
        // Short primer: ATGC (Wallace: 2*2 + 4*2 = 12°C)
        let tm = dna_melting_temp("ATGC", 0.05).unwrap();
        assert_relative_eq!(tm, 12.0, epsilon = 1e-10);
    }
}
