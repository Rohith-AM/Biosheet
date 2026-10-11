//! Formula Lexer, Parser, and AST Evaluation Engine
//! Parses spreadsheet formulas like `=SHANNON(A1:A20)`, `=T_TEST(A1:A10, B1:B10)`,
//! and arithmetic `=A1 * 1.5 + B2`.
//! Integrates directly with DependencyGraph for reactive DAG recalculations.

use thiserror::Error;
use crate::dag::CellCoord;
use crate::precision::{kahan_sum, compensated_mean, compensated_variance};
use crate::eco::{shannon_index, simpson_index, species_richness, pielou_evenness};
use crate::biochem::{michaelis_menten, dilution_c2, beer_lambert_concentration};
use crate::molbio::{hardy_weinberg_test, dna_gc_content, dna_melting_temp};
use crate::biostat::{welch_t_test, one_way_anova, pearson_correlation};
use crate::pharma::{four_parameter_logistic, auc_trapezoidal, elimination_half_life};

#[derive(Error, Debug, PartialEq)]
pub enum FormulaError {
    #[error("Syntax error: {0}")]
    SyntaxError(String),
    #[error("Unknown function: '{0}'")]
    UnknownFunction(String),
    #[error("Invalid number of arguments for '{0}': expected {1}, got {2}")]
    ArgumentCountMismatch(String, usize, usize),
    #[error("Evaluation error: {0}")]
    EvaluationError(String),
    #[error("Cell evaluation error at {0}: {1}")]
    CellError(String, String),
    #[error("Division by zero")]
    DivisionByZero,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Token {
    Number(f64),
    StringLiteral(String),
    Cell(CellCoord),
    Range(CellCoord, CellCoord),
    Identifier(String),
    Plus,
    Minus,
    Star,
    Slash,
    Caret,
    LParen,
    RParen,
    Comma,
    Colon,
    Equal,
}

#[derive(Debug, Clone, PartialEq)]
pub enum BinaryOp {
    Add,
    Sub,
    Mul,
    Div,
    Pow,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Expr {
    Number(f64),
    String(String),
    Cell(CellCoord),
    Range(CellCoord, CellCoord),
    UnaryMinus(Box<Expr>),
    Binary(BinaryOp, Box<Expr>, Box<Expr>),
    Function(String, Vec<Expr>),
}

impl Expr {
    /// Recursively extracts all individual cell coordinates referenced by this expression.
    /// Expands multi-cell ranges (e.g. A1:A3 -> A1, A2, A3).
    pub fn extract_dependencies(&self) -> Vec<CellCoord> {
        let mut deps = Vec::new();
        self.collect_dependencies(&mut deps);
        deps
    }

    fn collect_dependencies(&self, acc: &mut Vec<CellCoord>) {
        match self {
            Expr::Number(_) | Expr::String(_) => {},
            Expr::Cell(coord) => acc.push(*coord),
            Expr::Range(start, end) => {
                for c in start.expand_range_to(end) {
                    acc.push(c);
                }
            }
            Expr::UnaryMinus(inner) => inner.collect_dependencies(acc),
            Expr::Binary(_, left, right) => {
                left.collect_dependencies(acc);
                right.collect_dependencies(acc);
            }
            Expr::Function(_, args) => {
                for arg in args {
                    arg.collect_dependencies(acc);
                }
            }
        }
    }
}

/// Tokenizer for cell formula text
pub struct Lexer<'a> {
    _input: &'a str,
    chars: Vec<char>,
    pos: usize,
}

impl<'a> Lexer<'a> {
    pub fn new(input: &'a str) -> Self {
        Self {
            _input: input,
            chars: input.chars().collect(),
            pos: 0,
        }
    }

    pub fn tokenize(&mut self) -> Result<Vec<Token>, FormulaError> {
        let mut tokens = Vec::new();

        while self.pos < self.chars.len() {
            let ch = self.chars[self.pos];

            if ch.is_whitespace() {
                self.pos += 1;
                continue;
            }

            match ch {
                '=' => { tokens.push(Token::Equal); self.pos += 1; }
                '+' => { tokens.push(Token::Plus); self.pos += 1; }
                '-' => { tokens.push(Token::Minus); self.pos += 1; }
                '*' => { tokens.push(Token::Star); self.pos += 1; }
                '/' => { tokens.push(Token::Slash); self.pos += 1; }
                '^' => { tokens.push(Token::Caret); self.pos += 1; }
                '(' => { tokens.push(Token::LParen); self.pos += 1; }
                ')' => { tokens.push(Token::RParen); self.pos += 1; }
                ',' => { tokens.push(Token::Comma); self.pos += 1; }
                ':' => { tokens.push(Token::Colon); self.pos += 1; }
                '"' => {
                    self.pos += 1;
                    let start = self.pos;
                    while self.pos < self.chars.len() && self.chars[self.pos] != '"' {
                        self.pos += 1;
                    }
                    if self.pos >= self.chars.len() {
                        return Err(FormulaError::SyntaxError("Unterminated string literal".into()));
                    }
                    let s: String = self.chars[start..self.pos].iter().collect();
                    tokens.push(Token::StringLiteral(s));
                    self.pos += 1;
                }
                '0'..='9' | '.' => {
                    let start = self.pos;
                    let mut has_dot = ch == '.';
                    self.pos += 1;
                    while self.pos < self.chars.len() {
                        let c = self.chars[self.pos];
                        if c.is_ascii_digit() {
                            self.pos += 1;
                        } else if c == '.' && !has_dot {
                            has_dot = true;
                            self.pos += 1;
                        } else {
                            break;
                        }
                    }
                    let num_str: String = self.chars[start..self.pos].iter().collect();
                    let num: f64 = num_str.parse().map_err(|_| {
                        FormulaError::SyntaxError(format!("Invalid number literal: '{}'", num_str))
                    })?;
                    tokens.push(Token::Number(num));
                }
                'A'..='Z' | 'a'..='z' | '_' => {
                    let start = self.pos;
                    while self.pos < self.chars.len() {
                        let c = self.chars[self.pos];
                        if c.is_ascii_alphanumeric() || c == '_' {
                            self.pos += 1;
                        } else {
                            break;
                        }
                    }
                    let ident: String = self.chars[start..self.pos].iter().collect();
                    let ident_upper = ident.to_ascii_uppercase();

                    // Check if it's a cell reference (e.g., A1, AA100)
                    if let Ok(coord) = CellCoord::from_a1(&ident_upper) {
                        tokens.push(Token::Cell(coord));
                    } else {
                        tokens.push(Token::Identifier(ident_upper));
                    }
                }
                other => {
                    return Err(FormulaError::SyntaxError(format!("Unexpected character: '{}'", other)));
                }
            }
        }

        // Post-process range tokens: Cell Colon Cell -> Range(Cell1, Cell2)
        let mut processed = Vec::new();
        let mut i = 0;
        while i < tokens.len() {
            if i + 2 < tokens.len() {
                if let (Token::Cell(c1), Token::Colon, Token::Cell(c2)) = (&tokens[i], &tokens[i+1], &tokens[i+2]) {
                    processed.push(Token::Range(*c1, *c2));
                    i += 3;
                    continue;
                }
            }
            processed.push(tokens[i].clone());
            i += 1;
        }

        Ok(processed)
    }
}

/// Recursive descent parser for spreadsheet formulas
pub struct Parser {
    tokens: Vec<Token>,
    pos: usize,
}

impl Parser {
    pub fn new(tokens: Vec<Token>) -> Self {
        Self { tokens, pos: 0 }
    }

    pub fn parse(mut self) -> Result<Expr, FormulaError> {
        if self.tokens.first() == Some(&Token::Equal) {
            self.pos += 1;
        }
        let expr = self.parse_additive()?;
        if self.pos < self.tokens.len() {
            return Err(FormulaError::SyntaxError(format!(
                "Unexpected token after expression: {:?}",
                self.tokens[self.pos]
            )));
        }
        Ok(expr)
    }

    fn peek(&self) -> Option<&Token> {
        self.tokens.get(self.pos)
    }

    fn parse_additive(&mut self) -> Result<Expr, FormulaError> {
        let mut left = self.parse_multiplicative()?;
        while let Some(tok) = self.peek() {
            let op = match tok {
                Token::Plus => BinaryOp::Add,
                Token::Minus => BinaryOp::Sub,
                _ => break,
            };
            self.pos += 1;
            let right = self.parse_multiplicative()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn parse_multiplicative(&mut self) -> Result<Expr, FormulaError> {
        let mut left = self.parse_power()?;
        while let Some(tok) = self.peek() {
            let op = match tok {
                Token::Star => BinaryOp::Mul,
                Token::Slash => BinaryOp::Div,
                _ => break,
            };
            self.pos += 1;
            let right = self.parse_power()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn parse_power(&mut self) -> Result<Expr, FormulaError> {
        let mut left = self.parse_unary()?;
        if let Some(Token::Caret) = self.peek() {
            self.pos += 1;
            let right = self.parse_power()?; // Right-associative
            left = Expr::Binary(BinaryOp::Pow, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn parse_unary(&mut self) -> Result<Expr, FormulaError> {
        if let Some(Token::Minus) = self.peek() {
            self.pos += 1;
            let expr = self.parse_unary()?;
            return Ok(Expr::UnaryMinus(Box::new(expr)));
        }
        self.parse_primary()
    }

    fn parse_primary(&mut self) -> Result<Expr, FormulaError> {
        match self.peek() {
            Some(Token::Number(n)) => {
                let val = *n;
                self.pos += 1;
                Ok(Expr::Number(val))
            }
            Some(Token::StringLiteral(s)) => {
                let val = s.clone();
                self.pos += 1;
                Ok(Expr::String(val))
            }
            Some(Token::Cell(coord)) => {
                let val = *coord;
                self.pos += 1;
                Ok(Expr::Cell(val))
            }
            Some(Token::Range(c1, c2)) => {
                let range = (*c1, *c2);
                self.pos += 1;
                Ok(Expr::Range(range.0, range.1))
            }
            Some(Token::Identifier(name)) => {
                let func_name = name.clone();
                self.pos += 1;
                if let Some(Token::LParen) = self.peek() {
                    self.pos += 1;
                    let mut args = Vec::new();
                    if let Some(Token::RParen) = self.peek() {
                        self.pos += 1;
                        return Ok(Expr::Function(func_name, args));
                    }
                    loop {
                        let arg = self.parse_additive()?;
                        args.push(arg);
                        match self.peek() {
                            Some(Token::Comma) => {
                                self.pos += 1;
                            }
                            Some(Token::RParen) => {
                                self.pos += 1;
                                break;
                            }
                            other => {
                                return Err(FormulaError::SyntaxError(format!(
                                    "Expected ',' or ')' in argument list, got {:?}",
                                    other
                                )));
                            }
                        }
                    }
                    Ok(Expr::Function(func_name, args))
                } else {
                    Err(FormulaError::SyntaxError(format!("Unrecognized identifier without call: {}", func_name)))
                }
            }
            Some(Token::LParen) => {
                self.pos += 1;
                let inner = self.parse_additive()?;
                if let Some(Token::RParen) = self.peek() {
                    self.pos += 1;
                    Ok(inner)
                } else {
                    Err(FormulaError::SyntaxError("Missing closing parenthesis ')'".into()))
                }
            }
            other => Err(FormulaError::SyntaxError(format!("Unexpected primary token: {:?}", other))),
        }
    }
}

/// Helper function to parse formula string directly into AST Expr
pub fn parse_formula(input: &str) -> Result<Expr, FormulaError> {
    let mut lexer = Lexer::new(input);
    let tokens = lexer.tokenize()?;
    let parser = Parser::new(tokens);
    parser.parse()
}

/// Trait for querying cell values from the spreadsheet memory canvas
pub trait CellLookup {
    fn get_number(&self, coord: CellCoord) -> Result<f64, FormulaError>;
    fn get_string(&self, coord: CellCoord) -> Result<String, FormulaError>;
}

/// Evaluates an AST expression given a CellLookup context
pub fn evaluate_expr<L: CellLookup>(expr: &Expr, lookup: &L) -> Result<f64, FormulaError> {
    match expr {
        Expr::Number(n) => Ok(*n),
        Expr::String(_) => Err(FormulaError::EvaluationError("Cannot evaluate raw string as numeric".into())),
        Expr::Cell(coord) => lookup.get_number(*coord),
        Expr::Range(_, _) => Err(FormulaError::EvaluationError("Ranges cannot be directly evaluated to scalar; pass to aggregate function".into())),
        Expr::UnaryMinus(inner) => {
            let val = evaluate_expr(inner, lookup)?;
            Ok(-val)
        }
        Expr::Binary(op, left, right) => {
            let l = evaluate_expr(left, lookup)?;
            let r = evaluate_expr(right, lookup)?;
            match op {
                BinaryOp::Add => Ok(l + r),
                BinaryOp::Sub => Ok(l - r),
                BinaryOp::Mul => Ok(l * r),
                BinaryOp::Div => {
                    if r == 0.0 {
                        Err(FormulaError::DivisionByZero)
                    } else {
                        Ok(l / r)
                    }
                }
                BinaryOp::Pow => Ok(l.powf(r)),
            }
        }
        Expr::Function(name, args) => evaluate_function(name, args, lookup),
    }
}

fn extract_vector<L: CellLookup>(expr: &Expr, lookup: &L) -> Result<Vec<f64>, FormulaError> {
    match expr {
        Expr::Range(c1, c2) => {
            let coords = c1.expand_range_to(c2);
            let mut vals = Vec::with_capacity(coords.len());
            for c in coords {
                vals.push(lookup.get_number(c)?);
            }
            Ok(vals)
        }
        Expr::Cell(c) => Ok(vec![lookup.get_number(*c)?]),
        _ => {
            let val = evaluate_expr(expr, lookup)?;
            Ok(vec![val])
        }
    }
}

fn evaluate_function<L: CellLookup>(name: &str, args: &[Expr], lookup: &L) -> Result<f64, FormulaError> {
    match name {
        "SUM" => {
            let mut all_vals = Vec::new();
            for arg in args {
                all_vals.extend(extract_vector(arg, lookup)?);
            }
            Ok(kahan_sum(&all_vals))
        }
        "AVERAGE" | "MEAN" => {
            let mut all_vals = Vec::new();
            for arg in args {
                all_vals.extend(extract_vector(arg, lookup)?);
            }
            compensated_mean(&all_vals).ok_or_else(|| FormulaError::EvaluationError("Cannot compute average of empty range".into()))
        }
        "VAR" | "VARIANCE" => {
            let mut all_vals = Vec::new();
            for arg in args {
                all_vals.extend(extract_vector(arg, lookup)?);
            }
            compensated_variance(&all_vals).ok_or_else(|| FormulaError::EvaluationError("Requires at least 2 valid values for sample variance".into()))
        }
        "STDEV" => {
            let mut all_vals = Vec::new();
            for arg in args {
                all_vals.extend(extract_vector(arg, lookup)?);
            }
            let var = compensated_variance(&all_vals).ok_or_else(|| FormulaError::EvaluationError("Requires at least 2 valid values for sample standard deviation".into()))?;
            Ok(var.sqrt())
        }
        "COUNT" => {
            let mut count = 0;
            for arg in args {
                count += extract_vector(arg, lookup)?.len();
            }
            Ok(count as f64)
        }
        "SHANNON" => {
            if args.len() != 1 {
                return Err(FormulaError::ArgumentCountMismatch("SHANNON".into(), 1, args.len()));
            }
            let vals = extract_vector(&args[0], lookup)?;
            Ok(shannon_index(&vals))
        }
        "SIMPSON" => {
            if args.len() != 1 {
                return Err(FormulaError::ArgumentCountMismatch("SIMPSON".into(), 1, args.len()));
            }
            let vals = extract_vector(&args[0], lookup)?;
            Ok(simpson_index(&vals))
        }
        "RICHNESS" => {
            if args.len() != 1 {
                return Err(FormulaError::ArgumentCountMismatch("RICHNESS".into(), 1, args.len()));
            }
            let vals = extract_vector(&args[0], lookup)?;
            Ok(species_richness(&vals) as f64)
        }
        "EVENNESS" => {
            if args.len() != 1 {
                return Err(FormulaError::ArgumentCountMismatch("EVENNESS".into(), 1, args.len()));
            }
            let vals = extract_vector(&args[0], lookup)?;
            Ok(pielou_evenness(&vals))
        }
        "MICHAELIS" => {
            if args.len() != 3 {
                return Err(FormulaError::ArgumentCountMismatch("MICHAELIS".into(), 3, args.len()));
            }
            let s = evaluate_expr(&args[0], lookup)?;
            let vmax = evaluate_expr(&args[1], lookup)?;
            let km = evaluate_expr(&args[2], lookup)?;
            michaelis_menten(s, vmax, km).map_err(|e| FormulaError::EvaluationError(e.to_string()))
        }
        "DILUTION" => {
            if args.len() != 3 {
                return Err(FormulaError::ArgumentCountMismatch("DILUTION".into(), 3, args.len()));
            }
            let c1 = evaluate_expr(&args[0], lookup)?;
            let v1 = evaluate_expr(&args[1], lookup)?;
            let v2 = evaluate_expr(&args[2], lookup)?;
            dilution_c2(c1, v1, v2).map_err(|e| FormulaError::EvaluationError(e.to_string()))
        }
        "BEER_LAMBERT" => {
            if args.len() != 3 {
                return Err(FormulaError::ArgumentCountMismatch("BEER_LAMBERT".into(), 3, args.len()));
            }
            let a = evaluate_expr(&args[0], lookup)?;
            let eps = evaluate_expr(&args[1], lookup)?;
            let l = evaluate_expr(&args[2], lookup)?;
            beer_lambert_concentration(a, eps, l).map_err(|e| FormulaError::EvaluationError(e.to_string()))
        }
        "T_TEST" => {
            if args.len() != 2 {
                return Err(FormulaError::ArgumentCountMismatch("T_TEST".into(), 2, args.len()));
            }
            let g1 = extract_vector(&args[0], lookup)?;
            let g2 = extract_vector(&args[1], lookup)?;
            let res = welch_t_test(&g1, &g2).map_err(|e| FormulaError::EvaluationError(e.to_string()))?;
            Ok(res.p_value)
        }
        "ANOVA" => {
            if args.len() < 2 {
                return Err(FormulaError::ArgumentCountMismatch("ANOVA".into(), 2, args.len()));
            }
            let mut groups = Vec::new();
            for arg in args {
                groups.push(extract_vector(arg, lookup)?);
            }
            let group_refs: Vec<&[f64]> = groups.iter().map(|g| g.as_slice()).collect();
            let res = one_way_anova(&group_refs).map_err(|e| FormulaError::EvaluationError(e.to_string()))?;
            Ok(res.p_value)
        }
        "CORRELATION" => {
            if args.len() != 2 {
                return Err(FormulaError::ArgumentCountMismatch("CORRELATION".into(), 2, args.len()));
            }
            let x = extract_vector(&args[0], lookup)?;
            let y = extract_vector(&args[1], lookup)?;
            let res = pearson_correlation(&x, &y).map_err(|e| FormulaError::EvaluationError(e.to_string()))?;
            Ok(res.r)
        }
        "HARDY_WEINBERG" => {
            if args.len() != 3 {
                return Err(FormulaError::ArgumentCountMismatch("HARDY_WEINBERG".into(), 3, args.len()));
            }
            let dom = evaluate_expr(&args[0], lookup)?;
            let het = evaluate_expr(&args[1], lookup)?;
            let rec = evaluate_expr(&args[2], lookup)?;
            let res = hardy_weinberg_test(dom, het, rec).map_err(|e| FormulaError::EvaluationError(e.to_string()))?;
            Ok(res.p_value)
        }
        "HILL" => {
            if args.len() != 5 {
                return Err(FormulaError::ArgumentCountMismatch("HILL".into(), 5, args.len()));
            }
            let dose = evaluate_expr(&args[0], lookup)?;
            let bottom = evaluate_expr(&args[1], lookup)?;
            let top = evaluate_expr(&args[2], lookup)?;
            let ec50 = evaluate_expr(&args[3], lookup)?;
            let slope = evaluate_expr(&args[4], lookup)?;
            four_parameter_logistic(dose, bottom, top, ec50, slope).map_err(|e| FormulaError::EvaluationError(e.to_string()))
        }
        "AUC" => {
            if args.len() != 2 {
                return Err(FormulaError::ArgumentCountMismatch("AUC".into(), 2, args.len()));
            }
            let time = extract_vector(&args[0], lookup)?;
            let conc = extract_vector(&args[1], lookup)?;
            auc_trapezoidal(&time, &conc).map_err(|e| FormulaError::EvaluationError(e.to_string()))
        }
        "HALF_LIFE" => {
            if args.len() != 1 {
                return Err(FormulaError::ArgumentCountMismatch("HALF_LIFE".into(), 1, args.len()));
            }
            let kel = evaluate_expr(&args[0], lookup)?;
            elimination_half_life(kel).map_err(|e| FormulaError::EvaluationError(e.to_string()))
        }
        "GC_CONTENT" => {
            if args.len() != 1 {
                return Err(FormulaError::ArgumentCountMismatch("GC_CONTENT".into(), 1, args.len()));
            }
            let seq = match &args[0] {
                Expr::String(s) => s.clone(),
                Expr::Cell(c) => lookup.get_string(*c)?,
                _ => return Err(FormulaError::EvaluationError("GC_CONTENT requires DNA string literal or cell reference".into())),
            };
            dna_gc_content(&seq).map_err(|e| FormulaError::EvaluationError(e.to_string()))
        }
        "TM" | "MELTING_TEMP" => {
            if args.is_empty() || args.len() > 2 {
                return Err(FormulaError::ArgumentCountMismatch("TM".into(), 1, args.len()));
            }
            let seq = match &args[0] {
                Expr::String(s) => s.clone(),
                Expr::Cell(c) => lookup.get_string(*c)?,
                _ => return Err(FormulaError::EvaluationError("TM requires DNA string literal or cell reference".into())),
            };
            let salt = if args.len() == 2 {
                evaluate_expr(&args[1], lookup)?
            } else {
                0.05
            };
            dna_melting_temp(&seq, salt).map_err(|e| FormulaError::EvaluationError(e.to_string()))
        }
        other => Err(FormulaError::UnknownFunction(other.into())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;
    use approx::assert_relative_eq;

    struct MockSheet {
        data: HashMap<CellCoord, f64>,
    }

    impl CellLookup for MockSheet {
        fn get_number(&self, coord: CellCoord) -> Result<f64, FormulaError> {
            self.data.get(&coord).copied().ok_or_else(|| {
                FormulaError::CellError(coord.to_a1(), "Cell not populated".into())
            })
        }
        fn get_string(&self, _coord: CellCoord) -> Result<String, FormulaError> {
            Ok(String::new())
        }
    }

    #[test]
    fn test_parse_arithmetic() {
        let expr = parse_formula("=A1 * 2 + 10").unwrap();
        let deps = expr.extract_dependencies();
        assert_eq!(deps.len(), 1);
        assert_eq!(deps[0], CellCoord::new(0, 0)); // A1
    }

    #[test]
    fn test_parse_range_dependency() {
        let expr = parse_formula("=SUM(A1:A3)").unwrap();
        let deps = expr.extract_dependencies();
        assert_eq!(deps.len(), 3);
        assert_eq!(deps[0], CellCoord::new(0, 0)); // A1
        assert_eq!(deps[1], CellCoord::new(0, 1)); // A2
        assert_eq!(deps[2], CellCoord::new(0, 2)); // A3
    }

    #[test]
    fn test_evaluate_shannon_formula() {
        let mut mock = MockSheet { data: HashMap::new() };
        // A1=10, A2=20, A3=30
        mock.data.insert(CellCoord::new(0, 0), 10.0);
        mock.data.insert(CellCoord::new(0, 1), 20.0);
        mock.data.insert(CellCoord::new(0, 2), 30.0);

        let expr = parse_formula("=SHANNON(A1:A3)").unwrap();
        let result = evaluate_expr(&expr, &mock).unwrap();
        assert_relative_eq!(result, 1.0114042647073518, epsilon = 1e-10);
    }

    #[test]
    fn test_evaluate_t_test_formula() {
        let mut mock = MockSheet { data: HashMap::new() };
        // A1..A5: 20.5, 21.2, 20.8, 19.9, 21.0
        // B1..B5: 24.1, 24.8, 23.9, 25.0, 24.5
        let g1 = [20.5, 21.2, 20.8, 19.9, 21.0];
        let g2 = [24.1, 24.8, 23.9, 25.0, 24.5];
        for i in 0..5 {
            mock.data.insert(CellCoord::new(0, i as u32), g1[i]);
            mock.data.insert(CellCoord::new(1, i as u32), g2[i]);
        }

        let expr = parse_formula("=T_TEST(A1:A5, B1:B5)").unwrap();
        let p_value = evaluate_expr(&expr, &mock).unwrap();
        assert!(p_value < 0.001);
    }

    #[test]
    fn test_evaluate_biochem_and_molbio_formulas() {
        let mock = MockSheet { data: HashMap::new() };

        // Michaelis-Menten: S=25, Vmax=100, Km=25 -> 50.0
        let expr_mm = parse_formula("=MICHAELIS(25, 100, 25)").unwrap();
        assert_relative_eq!(evaluate_expr(&expr_mm, &mock).unwrap(), 50.0, epsilon = 1e-10);

        // Dilution: C1=10, V1=5, V2=50 -> 1.0
        let expr_dil = parse_formula("=DILUTION(10, 5, 50)").unwrap();
        assert_relative_eq!(evaluate_expr(&expr_dil, &mock).unwrap(), 1.0, epsilon = 1e-10);

        // 4PL Hill: Dose=10, Bottom=0, Top=100, EC50=10, Slope=1 -> 50.0
        let expr_hill = parse_formula("=HILL(10, 0, 100, 10, 1)").unwrap();
        assert_relative_eq!(evaluate_expr(&expr_hill, &mock).unwrap(), 50.0, epsilon = 1e-10);

        // GC Content: ATGCGC -> 66.6666%
        let expr_gc = parse_formula("=GC_CONTENT(\"ATGCGC\")").unwrap();
        assert_relative_eq!(evaluate_expr(&expr_gc, &mock).unwrap(), 66.66666666666667, epsilon = 1e-10);

        // Wallace Melting Temp: ATGC -> 12.0
        let expr_tm = parse_formula("=TM(\"ATGC\")").unwrap();
        assert_relative_eq!(evaluate_expr(&expr_tm, &mock).unwrap(), 12.0, epsilon = 1e-10);
    }

    #[test]
    fn test_dag_cycle_detection_via_formulas() {
        use crate::dag::DependencyGraph;
        let mut graph = DependencyGraph::new();

        // Cell A1 formula: "=B1 + 5"
        let expr_a1 = parse_formula("=B1 + 5").unwrap();
        let deps_a1: std::collections::HashSet<CellCoord> = expr_a1.extract_dependencies().into_iter().collect();
        graph.set_dependencies(CellCoord::new(0, 0), deps_a1).unwrap();

        // Cell B1 formula: "=A1 * 2" -> Introducing this should immediately be rejected with cyclic error!
        let expr_b1 = parse_formula("=A1 * 2").unwrap();
        let deps_b1: std::collections::HashSet<CellCoord> = expr_b1.extract_dependencies().into_iter().collect();
        let err = graph.set_dependencies(CellCoord::new(1, 0), deps_b1).unwrap_err();
        assert!(matches!(err, crate::dag::DagError::CyclicDependency(_)));
    }
}
