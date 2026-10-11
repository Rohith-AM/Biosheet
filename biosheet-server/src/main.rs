//! BioSheet Native Scientific Server & Desktop Bridge
//! Provides local zero-latency IPC endpoints powered by `biosheet-core`.

use axum::{
    extract::Json,
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Router,
};
use biosheet_core::{
    evaluate_expr, parse_formula, CellCoord, CellLookup, DependencyGraph, FormulaError,
};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::net::SocketAddr;
use tower_http::cors::{Any, CorsLayer};

#[derive(Debug, Deserialize)]
pub struct EvalRequest {
    pub formula: String,
    pub cells: HashMap<String, String>,
}

#[derive(Debug, Serialize)]
pub struct EvalResponse {
    pub value: Option<f64>,
    pub string_value: Option<String>,
    pub dependencies: Vec<String>,
    pub error: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BatchRecalcRequest {
    pub formulas: HashMap<String, String>,
    pub raw_values: HashMap<String, String>,
}

#[derive(Debug, Serialize)]
pub struct BatchRecalcResponse {
    pub calculated: HashMap<String, f64>,
    pub errors: HashMap<String, String>,
    pub eval_order: Vec<String>,
}

/// In-memory cell lookup adapter for biosheet-core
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

async fn health_check() -> impl IntoResponse {
    Json(serde_json::json!({
        "status": "ok",
        "engine": "biosheet-core",
        "precision": "Neumaier compensated double-precision (IEEE-754)",
        "features": [
            "Ecology (Shannon, Simpson, Pielou, Richness, Mark-Recapture)",
            "Biochemistry (Michaelis-Menten, Dilution, Beer-Lambert)",
            "Molecular Biology (Hardy-Weinberg ChiSq, GC content, Tm, Annealing)",
            "Biostatistics (Welch t-test, ANOVA F-test, Pearson correlation)",
            "Pharmacology (4PL Hill equation, Non-compartmental PK AUC, kel, t1/2)",
            "Reactive DAG (Cycle Detection, Kahn topological sort)"
        ]
    }))
}

async fn evaluate_formula_handler(
    Json(payload): Json<EvalRequest>,
) -> Result<Json<EvalResponse>, StatusCode> {
    let expr = match parse_formula(&payload.formula) {
        Ok(e) => e,
        Err(err) => {
            return Ok(Json(EvalResponse {
                value: None,
                string_value: None,
                dependencies: vec![],
                error: Some(err.to_string()),
            }));
        }
    };

    let deps: Vec<String> = expr
        .extract_dependencies()
        .into_iter()
        .map(|c| c.to_a1())
        .collect();

    let adapter = SheetAdapter {
        cells: &payload.cells,
    };

    match evaluate_expr(&expr, &adapter) {
        Ok(val) => Ok(Json(EvalResponse {
            value: Some(val),
            string_value: None,
            dependencies: deps,
            error: None,
        })),
        Err(err) => Ok(Json(EvalResponse {
            value: None,
            string_value: None,
            dependencies: deps,
            error: Some(err.to_string()),
        })),
    }
}

async fn batch_recalculate_handler(
    Json(payload): Json<BatchRecalcRequest>,
) -> Result<Json<BatchRecalcResponse>, StatusCode> {
    let mut graph = DependencyGraph::new();
    let mut parsed_exprs = HashMap::new();
    let mut errors = HashMap::new();

    // 1. Parse all formulas and build reactive DAG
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

    // 2. Topological recalculation order via Kahn's algorithm
    let mut working_cells = payload.raw_values.clone();
    let mut calculated = HashMap::new();
    let mut eval_order_strings = Vec::new();

    let topo_order = graph.topological_order();

    for coord in topo_order {
        if let Some(expr) = parsed_exprs.get(&coord) {
            let key = coord.to_a1();
            eval_order_strings.push(key.clone());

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

    Ok(Json(BatchRecalcResponse {
        calculated,
        errors,
        eval_order: eval_order_strings,
    }))
}

use axum::http::{header, Uri};
use rust_embed::RustEmbed;

#[derive(RustEmbed)]
#[folder = "../biosheet-desktop/dist/"]
struct Assets;

async fn static_handler(uri: Uri) -> impl IntoResponse {
    let mut path = uri.path().trim_start_matches('/').to_string();
    if path.is_empty() {
        path = "index.html".to_string();
    }

    match Assets::get(&path) {
        Some(content) => {
            let mime = mime_guess::from_path(&path).first_or_octet_stream();
            ([(header::CONTENT_TYPE, mime.as_ref())], content.data).into_response()
        }
        None => match Assets::get("index.html") {
            Some(content) => ([(header::CONTENT_TYPE, "text/html")], content.data).into_response(),
            None => (StatusCode::NOT_FOUND, "404 Not Found").into_response(),
        },
    }
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt::init();

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/api/health", get(health_check))
        .route("/api/eval", post(evaluate_formula_handler))
        .route("/api/batch_recalculate", post(batch_recalculate_handler))
        .fallback(static_handler)
        .layer(cors);

    let addr = SocketAddr::from(([127, 0, 0, 1], 4567));
    println!("🧪 BioSheet 2.0 Scientific Kernel Daemon running on http://{}", addr);

    // If launched with --open, launch default browser window
    if std::env::args().any(|arg| arg == "--open") {
        let _ = std::process::Command::new("xdg-open")
            .arg(format!("http://{}", addr))
            .spawn();
    }

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
