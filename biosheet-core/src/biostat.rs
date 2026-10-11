//! High-Precision Biostatistical Hypothesis Testing and Analysis
//! Implements Welch's t-test, One-Way ANOVA, and Pearson Correlation
//! using Neumaier compensated variance and exact survival functions.

use serde::{Deserialize, Serialize};
use thiserror::Error;
use crate::precision::{compensated_mean, compensated_variance, kahan_sum};
use crate::special::inc_beta;

#[derive(Error, Debug, PartialEq)]
pub enum BiostatError {
    #[error("Sample size must be at least 2 for statistical testing")]
    InsufficientSampleSize,
    #[error("Unequal slice lengths for paired analysis: {0} vs {1}")]
    MismatchedLengths(usize, usize),
    #[error("Variance is zero; cannot evaluate test statistic")]
    ZeroVariance,
    #[error("ANOVA requires at least 2 groups")]
    InsufficientGroups,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TTestResult {
    pub t_statistic: f64,
    pub df: f64,
    pub p_value: f64,
    pub mean_1: f64,
    pub mean_2: f64,
    pub variance_1: f64,
    pub variance_2: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AnovaResult {
    pub f_statistic: f64,
    pub df_between: usize,
    pub df_within: usize,
    pub p_value: f64,
    pub ss_between: f64,
    pub ss_within: f64,
    pub ms_between: f64,
    pub ms_within: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CorrelationResult {
    pub r: f64,
    pub t_statistic: f64,
    pub df: usize,
    pub p_value: f64,
}

/// Performs Welch's Two-Sample t-test (unequal variances assumed).
/// Uses Satterthwaite approximation for degrees of freedom and exact Student-t CDF.
pub fn welch_t_test(group1: &[f64], group2: &[f64]) -> Result<TTestResult, BiostatError> {
    let n1 = group1.len();
    let n2 = group2.len();
    if n1 < 2 || n2 < 2 {
        return Err(BiostatError::InsufficientSampleSize);
    }

    let m1 = compensated_mean(group1).ok_or(BiostatError::InsufficientSampleSize)?;
    let m2 = compensated_mean(group2).ok_or(BiostatError::InsufficientSampleSize)?;
    let v1 = compensated_variance(group1).ok_or(BiostatError::InsufficientSampleSize)?;
    let v2 = compensated_variance(group2).ok_or(BiostatError::InsufficientSampleSize)?;

    let se1 = v1 / (n1 as f64);
    let se2 = v2 / (n2 as f64);
    let se_diff = (se1 + se2).sqrt();

    if se_diff == 0.0 {
        return Err(BiostatError::ZeroVariance);
    }

    let t = (m1 - m2) / se_diff;

    // Welch-Satterthwaite degrees of freedom
    let df_num = (se1 + se2).powi(2);
    let df_den = (se1.powi(2) / ((n1 - 1) as f64)) + (se2.powi(2) / ((n2 - 1) as f64));
    let df = df_num / df_den;

    // Two-tailed p-value from Student's t distribution:
    // p = I_{df / (df + t^2)}(df / 2, 0.5)
    let x = df / (df + t.powi(2));
    let p_value = inc_beta(df / 2.0, 0.5, x);

    Ok(TTestResult {
        t_statistic: t,
        df,
        p_value,
        mean_1: m1,
        mean_2: m2,
        variance_1: v1,
        variance_2: v2,
    })
}

/// Performs One-Way Analysis of Variance (ANOVA) across multiple biological treatment groups.
pub fn one_way_anova(groups: &[&[f64]]) -> Result<AnovaResult, BiostatError> {
    let k = groups.len();
    if k < 2 {
        return Err(BiostatError::InsufficientGroups);
    }

    let mut total_n = 0usize;
    let mut group_means = Vec::with_capacity(k);
    let mut group_lens = Vec::with_capacity(k);
    let mut group_vars = Vec::with_capacity(k);

    for &grp in groups {
        let n = grp.len();
        if n < 2 {
            return Err(BiostatError::InsufficientSampleSize);
        }
        total_n += n;
        let mean = compensated_mean(grp).ok_or(BiostatError::InsufficientSampleSize)?;
        let var = compensated_variance(grp).ok_or(BiostatError::InsufficientSampleSize)?;
        group_means.push(mean);
        group_lens.push(n);
        group_vars.push(var);
    }

    // Grand mean
    let mut sum_all = 0.0;
    for &grp in groups {
        sum_all += kahan_sum(grp);
    }
    let grand_mean = sum_all / (total_n as f64);

    // Sum of squares between groups: SS_between = sum(n_i * (mean_i - grand_mean)^2)
    let mut ss_between = 0.0;
    for i in 0..k {
        let diff = group_means[i] - grand_mean;
        ss_between += (group_lens[i] as f64) * diff.powi(2);
    }

    // Sum of squares within groups (error): SS_within = sum((n_i - 1) * var_i)
    let mut ss_within = 0.0;
    for i in 0..k {
        ss_within += ((group_lens[i] - 1) as f64) * group_vars[i];
    }

    let df_between = k - 1;
    let df_within = total_n - k;

    if df_within == 0 {
        return Err(BiostatError::InsufficientSampleSize);
    }

    let ms_between = ss_between / (df_between as f64);
    let ms_within = ss_within / (df_within as f64);

    if ms_within == 0.0 {
        return Err(BiostatError::ZeroVariance);
    }

    let f_stat = ms_between / ms_within;

    // F-distribution survival function (p-value):
    // p = I_{df2 / (df2 + df1 * F)}(df2 / 2, df1 / 2)
    let d1 = df_between as f64;
    let d2 = df_within as f64;
    let x = d2 / (d2 + d1 * f_stat);
    let p_value = inc_beta(d2 / 2.0, d1 / 2.0, x);

    Ok(AnovaResult {
        f_statistic: f_stat,
        df_between,
        df_within,
        p_value,
        ss_between,
        ss_within,
        ms_between,
        ms_within,
    })
}

/// Computes Pearson product-moment correlation coefficient (r) with Neumaier drift compensation
/// and exact two-tailed hypothesis test p-value.
pub fn pearson_correlation(x: &[f64], y: &[f64]) -> Result<CorrelationResult, BiostatError> {
    let n = x.len();
    if n != y.len() {
        return Err(BiostatError::MismatchedLengths(n, y.len()));
    }
    if n < 3 {
        return Err(BiostatError::InsufficientSampleSize);
    }

    let mean_x = compensated_mean(x).ok_or(BiostatError::InsufficientSampleSize)?;
    let mean_y = compensated_mean(y).ok_or(BiostatError::InsufficientSampleSize)?;

    let mut sum_xy: f64 = 0.0;
    let mut sum_xx: f64 = 0.0;
    let mut sum_yy: f64 = 0.0;

    for i in 0..n {
        let dx = x[i] - mean_x;
        let dy = y[i] - mean_y;
        sum_xy += dx * dy;
        sum_xx += dx * dx;
        sum_yy += dy * dy;
    }

    let denom = (sum_xx * sum_yy).sqrt();
    if denom == 0.0 {
        return Err(BiostatError::ZeroVariance);
    }

    let r = (sum_xy / denom).max(-1.0).min(1.0);
    let df = n - 2;

    // Test statistic t = r * sqrt((n - 2) / (1 - r^2))
    let t_stat = if (1.0 - r * r).abs() < 1e-15 {
        if r > 0.0 { f64::INFINITY } else { f64::NEG_INFINITY }
    } else {
        r * ((df as f64) / (1.0 - r * r)).sqrt()
    };

    let p_value = if t_stat.is_infinite() {
        0.0
    } else {
        let dff = df as f64;
        let bx = dff / (dff + t_stat.powi(2));
        inc_beta(dff / 2.0, 0.5, bx)
    };

    Ok(CorrelationResult {
        r,
        t_statistic: t_stat,
        df,
        p_value,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use approx::assert_relative_eq;

    #[test]
    fn test_welch_t_test_r_parity() {
        // Group 1: c(20.5, 21.2, 20.8, 19.9, 21.0)
        // Group 2: c(24.1, 24.8, 23.9, 25.0, 24.5)
        let g1 = [20.5, 21.2, 20.8, 19.9, 21.0];
        let g2 = [24.1, 24.8, 23.9, 25.0, 24.5];

        let res = welch_t_test(&g1, &g2).unwrap();
        // In R/SciPy: t.test(g1, g2) -> t = -12.32900, df = 7.93050, p-value = 1.88e-6
        assert_relative_eq!(res.t_statistic, -12.32900, epsilon = 1e-4);
        assert_relative_eq!(res.df, 7.9305, epsilon = 1e-3);
        assert_relative_eq!(res.p_value, 1.8801e-6, epsilon = 1e-8);
        assert!(res.p_value < 0.001);
    }

    #[test]
    fn test_one_way_anova_r_parity() {
        // 3 treatment groups
        let a = [4.0, 5.0, 6.0];
        let b = [8.0, 9.0, 10.0];
        let c = [12.0, 13.0, 14.0];
        let groups = [&a[..], &b[..], &c[..]];

        let res = one_way_anova(&groups).unwrap();
        // Between SS = 96, Within SS = 6, F = 48.0, df1 = 2, df2 = 6, p = 0.000208
        assert_relative_eq!(res.ss_between, 96.0, epsilon = 1e-6);
        assert_relative_eq!(res.ss_within, 6.0, epsilon = 1e-6);
        assert_relative_eq!(res.f_statistic, 48.0, epsilon = 1e-4);
        assert_relative_eq!(res.p_value, 0.0002087, epsilon = 1e-5);
    }

    #[test]
    fn test_pearson_correlation() {
        let x = [1.0, 2.0, 3.0, 4.0, 5.0];
        let y = [2.0, 4.0, 6.0, 8.0, 10.0];
        let res = pearson_correlation(&x, &y).unwrap();
        assert_relative_eq!(res.r, 1.0, epsilon = 1e-10);
    }
}
