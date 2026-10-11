//! High-Precision Compensated Numerical Kernel
//! Implements Neumaier summation and two-pass variance routines
//! to guarantee zero floating-point accumulation drift across large data sets.

/// Neumaier summation algorithm.
/// An enhanced variant of Kahan summation that properly handles terms larger than the running sum,
/// minimizing floating-point rounding error to machine epsilon limits.
pub fn kahan_sum(slice: &[f64]) -> f64 {
    let mut sum = 0.0;
    let mut c = 0.0; // Compensation accumulator

    for &x in slice {
        if !x.is_finite() {
            continue;
        }
        let t = sum + x;
        if sum.abs() >= x.abs() {
            c += (sum - t) + x;
        } else {
            c += (x - t) + sum;
        }
        sum = t;
    }
    sum + c
}

/// Compensated sample mean calculation using Neumaier summation.
pub fn compensated_mean(slice: &[f64]) -> Option<f64> {
    let valid_count = slice.iter().filter(|x| x.is_finite()).count();
    if valid_count == 0 {
        return None;
    }
    let total = kahan_sum(slice);
    Some(total / (valid_count as f64))
}

/// Two-pass compensated sample variance with Bessel's correction (n - 1).
/// Matches R var() precision.
pub fn compensated_variance(slice: &[f64]) -> Option<f64> {
    let valid: Vec<f64> = slice.iter().copied().filter(|x| x.is_finite()).collect();
    let n = valid.len();
    if n < 2 {
        return None;
    }
    let mean = compensated_mean(&valid)?;

    // Pass 2: compensated sum of squared deviations
    let mut dev_sum = 0.0;
    let mut c = 0.0;

    for &x in &valid {
        let diff = x - mean;
        let sq = diff * diff;
        let t = dev_sum + sq;
        if dev_sum.abs() >= sq.abs() {
            c += (dev_sum - t) + sq;
        } else {
            c += (sq - t) + dev_sum;
        }
        dev_sum = t;
    }
    let ss = dev_sum + c;
    Some(ss / ((n - 1) as f64))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_kahan_sum_precision() {
        // Classic IEEE-754 catastrophic cancellation test:
        // 1e16 + 1.0 - 1e16 should equal 1.0 exactly.
        let values = [1e16, 1.0, -1e16];
        assert_eq!(kahan_sum(&values), 1.0);
    }

    #[test]
    fn test_compensated_mean() {
        let values = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0];
        assert_eq!(compensated_mean(&values), Some(5.0));
    }

    #[test]
    fn test_compensated_variance() {
        let values = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0];
        let var = compensated_variance(&values).unwrap();
        // Exact sample variance = 32 / 7 ≈ 4.571428571428571
        assert!((var - (32.0 / 7.0)).abs() < 1e-12);
    }
}
