//! High-precision pure mathematical special functions for scientific distributions
//! Provides Gamma, Incomplete Gamma, Beta, and Incomplete Beta functions
//! without external C libraries or heavy dependencies.

use std::f64::consts::PI;

/// Computes the natural logarithm of the Gamma function ln(Γ(x)) using the Lanczos approximation (g=7, N=9).
/// Precision: ~15 decimal digits for x > 0.
pub fn ln_gamma(x: f64) -> f64 {
    if x <= 0.0 {
        // Reflection formula: Γ(x)Γ(1-x) = π / sin(πx)
        // ln(Γ(x)) = ln(π) - ln(|sin(πx)|) - ln(Γ(1-x))
        let sin_pi_x = (PI * x).sin().abs();
        if sin_pi_x == 0.0 {
            return f64::INFINITY;
        }
        return PI.ln() - sin_pi_x.ln() - ln_gamma(1.0 - x);
    }

    // Lanczos coefficients for g = 7
    const P: [f64; 9] = [
        0.99999999999980993,
        676.5203681218851,
        -1259.1392167224028,
        771.32342877765313,
        -176.61502916214059,
        12.507343278686905,
        -0.13857109585320887,
        9.9843695780195716e-6,
        1.5056327351493116e-7,
    ];

    let z = x - 1.0;
    let mut ag = P[0];
    for (i, &pi) in P.iter().enumerate().skip(1) {
        ag += pi / (z + i as f64);
    }

    let t = z + 7.5;
    (2.0 * PI).sqrt().ln() + (z + 0.5) * t.ln() - t + ag.ln()
}

/// Computes the Gamma function Γ(x)
pub fn gamma(x: f64) -> f64 {
    ln_gamma(x).exp()
}

/// Regularized lower incomplete gamma function P(a, x) = γ(a, x) / Γ(a)
/// and regularized upper incomplete gamma function Q(a, x) = Γ(a, x) / Γ(a) = 1 - P(a, x)
pub fn inc_gamma_lower(a: f64, x: f64) -> f64 {
    if x <= 0.0 {
        return 0.0;
    }
    if a <= 0.0 {
        return f64::NAN;
    }

    if x < a + 1.0 {
        // Series expansion
        let mut sum = 1.0 / a;
        let mut term = 1.0 / a;
        let mut n = 1.0;
        while n < 1000.0 {
            term *= x / (a + n);
            sum += term;
            if term.abs() < sum.abs() * 1e-15 {
                break;
            }
            n += 1.0;
        }
        sum * (-x + a * x.ln() - ln_gamma(a)).exp()
    } else {
        1.0 - inc_gamma_upper(a, x)
    }
}

/// Regularized upper incomplete gamma function Q(a, x) = 1 - P(a, x)
/// Survival function for Chi-Square distribution: P(X > x) = Q(df/2, x/2)
pub fn inc_gamma_upper(a: f64, x: f64) -> f64 {
    if x <= 0.0 {
        return 1.0;
    }
    if a <= 0.0 {
        return f64::NAN;
    }

    if x < a + 1.0 {
        return (1.0 - inc_gamma_lower(a, x)).max(0.0).min(1.0);
    }

    // Continued fraction via Lentz's method
    const TINY: f64 = 1e-30;
    let mut b = x + 1.0 - a;
    let mut c = 1.0 / TINY;
    let mut d = 1.0 / b;
    let mut h = d;

    for i in 1..200 {
        let an = -(i as f64) * (i as f64 - a);
        b += 2.0;
        d = an * d + b;
        if d.abs() < TINY {
            d = TINY;
        }
        c = b + an / c;
        if c.abs() < TINY {
            c = TINY;
        }
        d = 1.0 / d;
        let delta = d * c;
        h *= delta;
        if (delta - 1.0).abs() < 1e-15 {
            break;
        }
    }

    let factor = (-x + a * x.ln() - ln_gamma(a)).exp();
    (factor * h).max(0.0).min(1.0)
}

/// Natural logarithm of Beta function ln(B(a, b)) = ln(Γ(a)) + ln(Γ(b)) - ln(Γ(a+b))
pub fn ln_beta(a: f64, b: f64) -> f64 {
    ln_gamma(a) + ln_gamma(b) - ln_gamma(a + b)
}

/// Regularized Incomplete Beta Function I_x(a, b)
/// Used for Student's t-test and ANOVA F-distribution CDF and p-values
pub fn inc_beta(a: f64, b: f64, x: f64) -> f64 {
    if x <= 0.0 {
        return 0.0;
    }
    if x >= 1.0 {
        return 1.0;
    }
    if a <= 0.0 || b <= 0.0 {
        return f64::NAN;
    }

    // Symmetry transformation if x > (a + 1)/(a + b + 2)
    if x > (a + 1.0) / (a + b + 2.0) {
        return (1.0 - inc_beta(b, a, 1.0 - x)).max(0.0).min(1.0);
    }

    let factor = (a * x.ln() + b * (1.0 - x).ln() - ln_beta(a, b)).exp() / a;

    // Continued fraction (Lentz's method)
    const TINY: f64 = 1e-30;
    let mut c = 1.0;
    let mut d = 1.0 - (a + b) * x / (a + 1.0);
    if d.abs() < TINY {
        d = TINY;
    }
    d = 1.0 / d;
    let mut h = d;

    for m in 1..300 {
        let mf = m as f64;
        // Even step 2m
        let num_even = mf * (b - mf) * x / ((a + 2.0 * mf - 1.0) * (a + 2.0 * mf));
        d = 1.0 + num_even * d;
        if d.abs() < TINY {
            d = TINY;
        }
        c = 1.0 + num_even / c;
        if c.abs() < TINY {
            c = TINY;
        }
        d = 1.0 / d;
        h *= d * c;

        // Odd step 2m + 1
        let num_odd = -(a + mf) * (a + b + mf) * x / ((a + 2.0 * mf) * (a + 2.0 * mf + 1.0));
        d = 1.0 + num_odd * d;
        if d.abs() < TINY {
            d = TINY;
        }
        c = 1.0 + num_odd / c;
        if c.abs() < TINY {
            c = TINY;
        }
        d = 1.0 / d;
        let delta = d * c;
        h *= delta;

        if (delta - 1.0).abs() < 1e-15 {
            break;
        }
    }

    (factor * h).max(0.0).min(1.0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use approx::assert_relative_eq;

    #[test]
    fn test_gamma_function() {
        // Γ(5) = 4! = 24
        assert_relative_eq!(gamma(5.0), 24.0, epsilon = 1e-10);
        // Γ(0.5) = sqrt(π) ≈ 1.772453850905516
        assert_relative_eq!(gamma(0.5), PI.sqrt(), epsilon = 1e-10);
    }

    #[test]
    fn test_chi_square_survival() {
        // Chi-square with df = 1, critical value 3.841 ≈ p = 0.05
        let p = inc_gamma_upper(0.5, 3.8414588 / 2.0);
        assert_relative_eq!(p, 0.05, epsilon = 1e-4);
    }

    #[test]
    fn test_inc_beta() {
        // B(1, 1) = uniform on [0, 1] => Ix(1, 1) = x
        assert_relative_eq!(inc_beta(1.0, 1.0, 0.42), 0.42, epsilon = 1e-12);
    }
}
