//! Pharmacology and Pharmacokinetics Analytical Routines
//! Provides 4-Parameter Logistic (4PL Hill Equation) dose-response curves,
//! Non-Compartmental PK parameters (AUC trapezoidal rule, kel, t1/2, Vd, Clearance).

use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Error, Debug, PartialEq)]
pub enum PharmaError {
    #[error("Concentration and dose values must be non-negative")]
    NegativeConcentration,
    #[error("Timepoints must be strictly increasing")]
    NonMonotonicTime,
    #[error("Time and concentration arrays must have equal length >= 2")]
    InvalidDataLength,
    #[error("Elimination rate constant must be positive")]
    InvalidRateConstant,
    #[error("Initial concentration C0 must be positive")]
    InvalidC0,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PkSummary {
    pub auc_last: f64,
    pub auc_inf: Option<f64>,
    pub kel: Option<f64>,
    pub half_life: Option<f64>,
    pub c_max: f64,
    pub t_max: f64,
}

/// Computes the 4-Parameter Logistic (4PL / Hill Equation) dose response:
/// Y = Bottom + (Top - Bottom) / (1 + (EC50 / Dose)^HillSlope)
pub fn four_parameter_logistic(
    dose: f64,
    bottom: f64,
    top: f64,
    ec50: f64,
    hill_slope: f64,
) -> Result<f64, PharmaError> {
    if dose <= 0.0 {
        return Ok(bottom);
    }
    if ec50 <= 0.0 {
        return Err(PharmaError::NegativeConcentration);
    }

    let ratio = ec50 / dose;
    let denom = 1.0 + ratio.powf(hill_slope);
    Ok(bottom + (top - bottom) / denom)
}

/// Calculates the first-order elimination rate constant (kel) from two points:
/// kel = (ln(C1) - ln(C2)) / (t2 - t1)
pub fn elimination_rate_constant(t1: f64, c1: f64, t2: f64, c2: f64) -> Result<f64, PharmaError> {
    if t2 <= t1 {
        return Err(PharmaError::NonMonotonicTime);
    }
    if c1 <= 0.0 || c2 <= 0.0 {
        return Err(PharmaError::NegativeConcentration);
    }

    let kel = (c1.ln() - c2.ln()) / (t2 - t1);
    if kel <= 0.0 {
        return Err(PharmaError::InvalidRateConstant);
    }
    Ok(kel)
}

/// Calculates drug elimination half-life: t1/2 = ln(2) / kel
pub fn elimination_half_life(kel: f64) -> Result<f64, PharmaError> {
    if kel <= 0.0 {
        return Err(PharmaError::InvalidRateConstant);
    }
    Ok(std::f64::consts::LN_2 / kel)
}

/// Computes apparent Volume of Distribution (Vd): Vd = Dose / C0
pub fn volume_of_distribution(dose: f64, c0: f64) -> Result<f64, PharmaError> {
    if dose <= 0.0 || c0 <= 0.0 {
        return Err(PharmaError::InvalidC0);
    }
    Ok(dose / c0)
}

/// Computes Systemic Clearance: CL = kel * Vd
pub fn systemic_clearance(kel: f64, vd: f64) -> Result<f64, PharmaError> {
    if kel <= 0.0 {
        return Err(PharmaError::InvalidRateConstant);
    }
    if vd <= 0.0 {
        return Err(PharmaError::InvalidC0);
    }
    Ok(kel * vd)
}

/// Computes Area Under the Curve (AUC) using the linear trapezoidal rule:
/// AUC(0-t_last) = sum( (C_i + C_{i+1}) / 2 * (t_{i+1} - t_i) )
pub fn auc_trapezoidal(time: &[f64], conc: &[f64]) -> Result<f64, PharmaError> {
    let n = time.len();
    if n < 2 || n != conc.len() {
        return Err(PharmaError::InvalidDataLength);
    }

    let mut auc = 0.0;
    for i in 0..(n - 1) {
        let dt = time[i + 1] - time[i];
        if dt <= 0.0 {
            return Err(PharmaError::NonMonotonicTime);
        }
        if conc[i] < 0.0 || conc[i + 1] < 0.0 {
            return Err(PharmaError::NegativeConcentration);
        }
        auc += 0.5 * (conc[i] + conc[i + 1]) * dt;
    }

    Ok(auc)
}

#[cfg(test)]
mod tests {
    use super::*;
    use approx::assert_relative_eq;

    #[test]
    fn test_hill_equation_at_ec50() {
        // At dose = EC50, response should be midway between bottom and top
        let y = four_parameter_logistic(10.0, 0.0, 100.0, 10.0, 1.0).unwrap();
        assert_relative_eq!(y, 50.0, epsilon = 1e-10);
    }

    #[test]
    fn test_pk_elimination_and_half_life() {
        // C1 = 100 at t1 = 0, C2 = 50 at t2 = 2 hours
        let kel = elimination_rate_constant(0.0, 100.0, 2.0, 50.0).unwrap();
        let t_half = elimination_half_life(kel).unwrap();
        assert_relative_eq!(t_half, 2.0, epsilon = 1e-10);
    }

    #[test]
    fn test_auc_trapezoidal() {
        let t = [0.0, 1.0, 2.0, 4.0];
        let c = [10.0, 8.0, 5.0, 1.0];
        // trapezoids:
        // [0,1]: (10+8)/2 * 1 = 9.0
        // [1,2]: (8+5)/2 * 1 = 6.5
        // [2,4]: (5+1)/2 * 2 = 6.0
        // total = 21.5
        let auc = auc_trapezoidal(&t, &c).unwrap();
        assert_relative_eq!(auc, 21.5, epsilon = 1e-10);
    }
}
