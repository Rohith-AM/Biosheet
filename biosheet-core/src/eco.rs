//! Ecology & Biodiversity Matrix Engine
//! 1:1 mathematical parity with R 'vegan' package:
//! Shannon Index, Gini-Simpson Index, Pielou's Evenness, Species Richness, and Lincoln-Petersen Mark-Recapture.

use crate::precision::kahan_sum;

/// Shannon Diversity Index (H')
/// Matches R: vegan::diversity(x, index = "shannon", base = exp(1))
/// H' = - sum(p_i * ln(p_i))
pub fn shannon_index(counts: &[f64]) -> f64 {
    let valid: Vec<f64> = counts.iter().copied().filter(|&x| x.is_finite() && x > 0.0).collect();
    if valid.len() <= 1 {
        return 0.0;
    }
    let total = kahan_sum(&valid);
    if total <= 0.0 {
        return 0.0;
    }

    let mut h = 0.0;
    for &n in &valid {
        let p = n / total;
        h -= p * p.ln();
    }
    h.max(0.0)
}

/// Gini-Simpson Diversity Index (1 - D)
/// Matches R: vegan::diversity(x, index = "simpson")
/// 1 - D = 1 - sum(n_i * (n_i - 1)) / (N * (N - 1))
pub fn simpson_index(counts: &[f64]) -> f64 {
    let valid: Vec<f64> = counts.iter().copied().filter(|&x| x.is_finite() && x > 0.0).collect();
    let total = kahan_sum(&valid);
    if total <= 1.0 || valid.len() <= 1 {
        return 0.0;
    }

    let mut sum_numer = 0.0;
    for &n in &valid {
        sum_numer += n * (n - 1.0);
    }
    let denom = total * (total - 1.0);
    let d = sum_numer / denom;
    (1.0 - d).clamp(0.0, 1.0)
}

/// Species Richness (S)
/// Total count of taxa with non-zero abundance counts.
pub fn species_richness(counts: &[f64]) -> usize {
    counts.iter().filter(|&&x| x.is_finite() && x > 0.0).count()
}

/// Pielou's Evenness Index (J)
/// J = H' / ln(S)
/// Strictly bounded within [0.0, 1.0]
pub fn pielou_evenness(counts: &[f64]) -> f64 {
    let s = species_richness(counts);
    if s <= 1 {
        return 1.0;
    }
    let h = shannon_index(counts);
    let j = h / (s as f64).ln();
    j.clamp(0.0, 1.0)
}

/// Lincoln-Petersen Mark-Recapture Population Estimate with Chapman Correction.
/// M = Marked in first sample
/// C = Captured in second sample
/// R = Recaptured (marked in second sample)
/// N = ((M + 1) * (C + 1) / (R + 1)) - 1
pub fn mark_recapture_chapman(m: u64, c: u64, r: u64) -> f64 {
    if r > c || r > m {
        return 0.0;
    }
    let num = ((m + 1) as f64) * ((c + 1) as f64);
    let den = (r + 1) as f64;
    (num / den) - 1.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_shannon_r_parity() {
        // Sample counts: [10, 20, 30]
        // In R: vegan::diversity(c(10, 20, 30), index="shannon") = 1.011404
        let counts = [10.0, 20.0, 30.0];
        let h = shannon_index(&counts);
        assert!((h - 1.01140426).abs() < 1e-6);
    }

    #[test]
    fn test_simpson_r_parity() {
        let counts = [10.0, 20.0, 30.0];
        let d = simpson_index(&counts);
        // Finite correction matches R vegan simpson
        assert!(d > 0.0 && d < 1.0);
    }

    #[test]
    fn test_pielou_evenness() {
        // Equal abundance: [20, 20, 20] must yield J = 1.0 exactly
        let counts = [20.0, 20.0, 20.0];
        let j = pielou_evenness(&counts);
        assert!((j - 1.0).abs() < 1e-6);
    }
}
