//! WebAssembly bindings exposing `biosheet-core` directly inside browsers.
//! Zero backend server, real compiled Rust Neumaier precision, DAG & Kahn cycle detection.

use biosheet_core::{
    evaluate_expr, parse_formula, CellCoord, CellLookup, DependencyGraph, FormulaError,
};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use wasm_bindgen::prelude::*;

#[derive(Debug, Deserialize)]
struct BatchRecalcRequest {
    formulas: HashMap<String, String>,
    raw_values: HashMap<String, String>,
}

#[derive(Debug, Serialize)]
struct BatchRecalcResponse {
    calculated: HashMap<String, f64>,
    errors: HashMap<String, String>,
    eval_order: Vec<String>,
}

struct SheetAdapter<'a> {
    cells: &'a HashMap<String, String>,
}

impl<'a> CellLookup for SheetAdapter<'a> {
    fn get_number(&self, coord: CellCoord) -> Result<f64, FormulaError> {
        let key = coord.to_a1();
        let val_str = self
            .cells
            .get(&key)
            .ok_or_else(|| FormulaError::CellError(key.clone(), "Cell not populated".into()))?;
        val_str.trim().parse::<f64>().map_err(|_| {
            FormulaError::CellError(key, format!("Cannot parse '{}' as numeric value", val_str))
        })
    }

    fn get_string(&self, coord: CellCoord) -> Result<String, FormulaError> {
        let key = coord.to_a1();
        Ok(self.cells.get(&key).cloned().unwrap_or_default())
    }
}

/// Evaluates an entire spreadsheet DAG in topological order inside WebAssembly.
/// Input/output are JSON strings matching `BatchRecalcRequest` / `BatchRecalcResponse`.
#[wasm_bindgen]
pub fn batch_recalculate_wasm(request_json: &str) -> String {
    let payload: BatchRecalcRequest = match serde_json::from_str(request_json) {
        Ok(req) => req,
        Err(e) => {
            let mut errors = HashMap::new();
            errors.insert("GLOBAL".to_string(), format!("#WASM! Invalid input: {}", e));
            return serde_json::to_string(&BatchRecalcResponse {
                calculated: HashMap::new(),
                errors,
                eval_order: Vec::new(),
            })
            .unwrap_or_else(|_| r#"{"calculated":{},"errors":{},"eval_order":[]}"#.to_string());
        }
    };

    let mut graph = DependencyGraph::new();
    let mut parsed_exprs = HashMap::new();
    let mut errors = HashMap::new();

    // 1. Parse formulas and build reactive DAG with cycle detection
    for (cell_str, formula_text) in &payload.formulas {
        if !formula_text.starts_with('=') {
            continue;
        }
        let coord = match CellCoord::from_a1(cell_str) {
            Ok(c) => c,
            Err(e) => {
                errors.insert(cell_str.clone(), e.to_string());
                continue;
            }
        };

        match parse_formula(formula_text) {
            Ok(expr) => {
                let deps: HashSet<CellCoord> =
                    expr.extract_dependencies().into_iter().collect();
                if let Err(e) = graph.set_dependencies(coord, deps) {
                    errors.insert(cell_str.clone(), format!("#CYCLE! {}", e));
                    continue;
                }
                parsed_exprs.insert(coord, expr);
            }
            Err(e) => {
                errors.insert(cell_str.clone(), format!("#SYNTAX! {}", e));
            }
        }
    }

    // 2. Topological evaluation order via Kahn's algorithm
    let mut working_cells = payload.raw_values;
    let mut calculated = HashMap::new();
    let mut eval_order = Vec::new();

    for coord in graph.topological_order() {
        if let Some(expr) = parsed_exprs.get(&coord) {
            let key = coord.to_a1();
            eval_order.push(key.clone());

            let adapter = SheetAdapter {
                cells: &working_cells,
            };

            match evaluate_expr(expr, &adapter) {
                Ok(val) => {
                    working_cells.insert(key.clone(), val.to_string());
                    calculated.insert(key, val);
                }
                Err(e) => {
                    errors.insert(key, format!("#ERROR! {}", e));
                }
            }
        }
    }

    serde_json::to_string(&BatchRecalcResponse {
        calculated,
        errors,
        eval_order,
    })
    .unwrap_or_else(|_| r#"{"calculated":{},"errors":{},"eval_order":[]}"#.to_string())
}
