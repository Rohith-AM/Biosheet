//! Biochemistry & Enzyme Kinetics Engine
//! Models Michaelis-Menten kinetics, Lineweaver-Burk transformations, and Beer-Lambert spectroscopy.

/// Michaelis-Menten Reaction Velocity (v)
/// v = (Vmax * [S]) / (Km + [S])
pub fn michaelis_menten(s: f64, vmax: f64, km: f64) -> Result<f64, &'static str> {
    if s < 0.0 || vmax <= 0.0 || km < 0.0 {
        return Err("Substrate concentration, Vmax, and Km must be non-negative");
    }
    if km + s == 0.0 {
        return Ok(0.0);
    }
    Ok((vmax * s) / (km + s))
}

/// Beer-Lambert Absorbance to Concentration (c)
/// A = epsilon * c * l  ==>  c = A / (epsilon * l)
pub fn beer_lambert_concentration(a: f64, epsilon: f64, path_length_cm: f64) -> Result<f64, &'static str> {
    if epsilon <= 0.0 || path_length_cm <= 0.0 {
        return Err("Molar extinction coefficient and path length must be strictly positive");
    }
    Ok(a / (epsilon * path_length_cm))
}

/// Serial Dilution Final Concentration
/// C1 * V1 = C2 * V2  ==>  C2 = (C1 * V1) / V2
pub fn dilution_c2(c1: f64, v1: f64, v2: f64) -> Result<f64, &'static str> {
    if v2 <= 0.0 || c1 < 0.0 || v1 < 0.0 {
        return Err("Volumes must be positive and concentration non-negative");
    }
    Ok((c1 * v1) / v2)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_michaelis_menten_half_vmax() {
        // At [S] = Km, velocity must equal exactly Vmax / 2.0
        let vmax = 100.0;
        let km = 25.0;
        let v = michaelis_menten(km, vmax, km).unwrap();
        assert_eq!(v, 50.0);
    }

    #[test]
    fn test_dilution() {
        // Diluting 5 mL of 10 M solution into 50 mL final volume => 1.0 M
        let c2 = dilution_c2(10.0, 5.0, 50.0).unwrap();
        assert_eq!(c2, 1.0);
    }
}
