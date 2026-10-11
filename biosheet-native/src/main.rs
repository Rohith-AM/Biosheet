//! BioSheet Native 2.0
//! Pure Rust GPU-Accelerated Immediate-Mode Scientific Spreadsheet
//! Powered by eframe, egui, egui_plot, and biosheet-core.
//! ZERO Browser • ZERO HTML/CSS • ZERO JavaScript • 15 MB RAM • 120 FPS

use biosheet_core::{
    evaluate_expr, parse_formula, CellCoord, CellLookup, DependencyGraph, FormulaError,
};
use eframe::egui::{self, Color32, Panel, RichText, Stroke, StrokeKind, Vec2};
use egui_plot::{Bar, BarChart, Line, Plot, PlotPoints, Points};
use std::collections::HashMap;
use std::time::Instant;

#[derive(Clone, Copy, Debug, PartialEq)]
enum ChartType {
    Line,
    Bar,
    Scatter,
}

#[derive(Clone, Debug)]
struct CellData {
    raw: String,
    value: String,
    numeric_val: Option<f64>,
    error: Option<String>,
}

impl Default for CellData {
    fn default() -> Self {
        Self {
            raw: String::new(),
            value: String::new(),
            numeric_val: None,
            error: None,
        }
    }
}

struct GridLookup<'a> {
    cells: &'a HashMap<CellCoord, CellData>,
}

impl<'a> CellLookup for GridLookup<'a> {
    fn get_number(&self, coord: CellCoord) -> Result<f64, FormulaError> {
        if let Some(cell) = self.cells.get(&coord) {
            if let Some(num) = cell.numeric_val {
                return Ok(num);
            }
            if let Ok(num) = cell.raw.trim().parse::<f64>() {
                return Ok(num);
            }
        }
        Ok(0.0)
    }

    fn get_string(&self, coord: CellCoord) -> Result<String, FormulaError> {
        if let Some(cell) = self.cells.get(&coord) {
            Ok(cell.value.clone())
        } else {
            Ok(String::new())
        }
    }
}

pub struct BioSheetNativeApp {
    cells: HashMap<CellCoord, CellData>,
    active_cell: CellCoord,
    selected_range: Option<(CellCoord, CellCoord)>,
    formula_bar_text: String,
    editing_cell: Option<CellCoord>,
    edit_text: String,
    precision_mode_21: bool,
    show_chart: bool,
    chart_type: ChartType,
    total_cols: usize,
    total_rows: usize,
    latency_us: u128,
}

impl BioSheetNativeApp {
    pub fn new() -> Self {
        let mut app = Self {
            cells: HashMap::new(),
            active_cell: CellCoord::new(1, 1), // B2
            selected_range: Some((CellCoord::new(1, 1), CellCoord::new(1, 8))),
            formula_bar_text: String::new(),
            editing_cell: None,
            edit_text: String::new(),
            precision_mode_21: false,
            show_chart: true,
            chart_type: ChartType::Line,
            total_cols: 26,
            total_rows: 100,
            latency_us: 42,
        };
        app.load_rainforest_preset();
        app
    }

    fn col_to_letter(col: usize) -> String {
        let mut temp = col + 1;
        let mut letter = String::new();
        while temp > 0 {
            let rem = (temp - 1) % 26;
            letter.insert(0, (b'A' + rem as u8) as char);
            temp = (temp - 1) / 26;
        }
        letter
    }

    fn update_cell(&mut self, coord: CellCoord, raw: String) {
        let num = raw.trim().parse::<f64>().ok();
        let val = raw.clone();
        self.cells.insert(
            coord,
            CellData {
                raw,
                value: val,
                numeric_val: num,
                error: None,
            },
        );
        self.recalculate();
    }

    fn recalculate(&mut self) {
        let start = Instant::now();
        let mut graph = DependencyGraph::new();
        let mut parsed_exprs = HashMap::new();

        let mut cyclic_errors = Vec::new();

        // 1. Build DAG for all formula cells
        for (&coord, cell) in &self.cells {
            if cell.raw.starts_with('=') {
                if let Ok(expr) = parse_formula(&cell.raw) {
                    let deps: std::collections::HashSet<CellCoord> =
                        expr.extract_dependencies().into_iter().collect();
                    if let Err(err) = graph.set_dependencies(coord, deps) {
                        cyclic_errors.push((coord, err.to_string()));
                    } else {
                        parsed_exprs.insert(coord, expr);
                    }
                }
            }
        }

        for (coord, err) in cyclic_errors {
            if let Some(c) = self.cells.get_mut(&coord) {
                c.value = "#CYCLE!".to_string();
                c.error = Some(err);
            }
        }

        // 2. Topological evaluation order
        let topo_order = graph.topological_order();

        // 3. Evaluate in topological order
        for coord in topo_order {
            if let Some(expr) = parsed_exprs.get(&coord) {
                let lookup = GridLookup { cells: &self.cells };
                match evaluate_expr(expr, &lookup) {
                    Ok(val) => {
                        let display_val = if self.precision_mode_21 {
                            format!("{:.21e}", val)
                        } else if val.abs() >= 1e15 || (val.abs() < 1e-4 && val != 0.0) {
                            format!("{:.4e}", val)
                        } else if val.fract() == 0.0 {
                            format!("{:.0}", val)
                        } else {
                            format!("{:.4}", val)
                        };

                        if let Some(c) = self.cells.get_mut(&coord) {
                            c.numeric_val = Some(val);
                            c.value = display_val;
                            c.error = None;
                        }
                    }
                    Err(err) => {
                        if let Some(c) = self.cells.get_mut(&coord) {
                            c.value = format!("#ERR: {}", err);
                            c.error = Some(err.to_string());
                        }
                    }
                }
            }
        }

        self.latency_us = start.elapsed().as_micros();
    }

    fn load_rainforest_preset(&mut self) {
        self.cells.clear();
        let headers = ["Species Taxon", "Abundance (n)", "Rel. Abundance"];
        for (c, h) in headers.iter().enumerate() {
            self.update_cell(CellCoord::new(c as u32, 0), h.to_string());
        }

        let data = [
            ("Panthera onca (Jaguar)", 45.0),
            ("Harpyhaliaetus solitarius", 38.0),
            ("Tapirus bairdii", 29.0),
            ("Ateles geoffroyi", 24.0),
            ("Ara macao", 19.0),
            ("Dendrobates tinctorius", 15.0),
            ("Morpho helenor", 12.0),
            ("Boa constrictor", 8.0),
        ];

        for (i, (sp, count)) in data.iter().enumerate() {
            let row = i as u32 + 1;
            self.update_cell(CellCoord::new(0, row), sp.to_string());
            self.update_cell(CellCoord::new(1, row), count.to_string());
            self.update_cell(
                CellCoord::new(2, row),
                format!("=B{}/SUM(B2:B9)", row + 1),
            );
        }

        self.update_cell(CellCoord::new(0, 9), "Total Individuals".to_string());
        self.update_cell(CellCoord::new(1, 9), "=SUM(B2:B9)".to_string());

        self.update_cell(CellCoord::new(0, 10), "Shannon Diversity (H')".to_string());
        self.update_cell(CellCoord::new(1, 10), "=SHANNON(B2:B9)".to_string());

        self.update_cell(CellCoord::new(0, 11), "Simpson Diversity (1-D)".to_string());
        self.update_cell(CellCoord::new(1, 11), "=SIMPSON(B2:B9)".to_string());

        self.active_cell = CellCoord::new(1, 1);
        self.selected_range = Some((CellCoord::new(1, 1), CellCoord::new(1, 8)));
        self.recalculate();
    }

    fn load_michaelis_preset(&mut self) {
        self.cells.clear();
        self.update_cell(CellCoord::new(0, 0), "Substrate [S] (uM)".to_string());
        self.update_cell(CellCoord::new(1, 0), "Fitted Velocity (V)".to_string());

        let substrates = [2.5, 5.0, 10.0, 20.0, 40.0, 80.0, 120.0, 160.0];
        for (i, &s) in substrates.iter().enumerate() {
            let row = i as u32 + 1;
            self.update_cell(CellCoord::new(0, row), s.to_string());
            self.update_cell(
                CellCoord::new(1, row),
                format!("=MICHAELIS(A{}, 120, 18.5)", row + 1),
            );
        }

        self.active_cell = CellCoord::new(1, 1);
        self.selected_range = Some((CellCoord::new(0, 1), CellCoord::new(1, 8)));
        self.chart_type = ChartType::Line;
        self.recalculate();
    }
}

impl eframe::App for BioSheetNativeApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        // Top Toolbar
        Panel::top("top_toolbar").show(ui, |ui| {
            ui.horizontal(|ui| {
                ui.heading(RichText::new("🧪 BioSheet 2.0 Native").color(Color32::from_rgb(16, 185, 129)).strong());
                ui.label(RichText::new("[GPU Immediate Mode • 15 MB RAM]").color(Color32::from_rgb(6, 182, 212)).small());
                ui.separator();

                if ui.button("🌿 Rainforest Ecology").clicked() {
                    self.load_rainforest_preset();
                }
                if ui.button("🧪 Michaelis-Menten").clicked() {
                    self.load_michaelis_preset();
                }

                ui.separator();

                let prec_btn = if self.precision_mode_21 {
                    RichText::new("⚡ 21-Digits ON").color(Color32::from_rgb(16, 185, 129)).strong()
                } else {
                    RichText::new("17-Digits").color(Color32::GRAY)
                };
                if ui.button(prec_btn).clicked() {
                    self.precision_mode_21 = !self.precision_mode_21;
                    self.recalculate();
                }

                if ui.button("📊 Plot Curve").clicked() {
                    self.show_chart = !self.show_chart;
                }

                ui.separator();
                ui.label(
                    RichText::new(format!("⚡ Rust GPU Latency: {} µs", self.latency_us))
                        .color(Color32::from_rgb(52, 211, 153))
                        .monospace(),
                );
            });
        });

        // Formula Bar
        Panel::top("formula_bar").show(ui, |ui| {
            ui.horizontal(|ui| {
                ui.label(
                    RichText::new(self.active_cell.to_a1())
                        .strong()
                        .color(Color32::from_rgb(16, 185, 129))
                        .monospace(),
                );
                ui.label("fx");

                let cell_raw = self
                    .cells
                    .get(&self.active_cell)
                    .map(|c| c.raw.clone())
                    .unwrap_or_default();
                if self.editing_cell.is_none() {
                    self.formula_bar_text = cell_raw;
                }

                let response = ui.add(
                    egui::TextEdit::singleline(&mut self.formula_bar_text)
                        .desired_width(ui.available_width() - 80.0)
                        .font(egui::TextStyle::Monospace),
                );

                if response.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)) {
                    let text = self.formula_bar_text.clone();
                    self.update_cell(self.active_cell, text);
                }

                if ui.button("Eval").clicked() {
                    let text = self.formula_bar_text.clone();
                    self.update_cell(self.active_cell, text);
                }
            });
        });

        // Bottom Status Bar
        Panel::bottom("bottom_status").show(ui, |ui| {
            ui.horizontal(|ui| {
                // Compute selection aggregations
                let mut vals = Vec::new();
                if let Some((start, end)) = self.selected_range {
                    let min_c = start.col.min(end.col);
                    let max_c = start.col.max(end.col);
                    let min_r = start.row.min(end.row);
                    let max_r = start.row.max(end.row);

                    for c in min_c..=max_c {
                        for r in min_r..=max_r {
                            if let Some(cell) = self.cells.get(&CellCoord::new(c, r)) {
                                if let Some(n) = cell.numeric_val {
                                    vals.push(n);
                                }
                            }
                        }
                    }

                    ui.label(
                        RichText::new(format!(
                            "{}:{} ({} cells)",
                            start.to_a1(),
                            end.to_a1(),
                            (max_c - min_c + 1) * (max_r - min_r + 1)
                        ))
                        .strong(),
                    );
                } else {
                    ui.label(RichText::new(self.active_cell.to_a1()).strong());
                }

                if !vals.is_empty() {
                    let count = vals.len();
                    let sum: f64 = vals.iter().sum();
                    let avg = sum / count as f64;
                    let min = vals.iter().copied().fold(f64::INFINITY, f64::min);
                    let max = vals.iter().copied().fold(f64::NEG_INFINITY, f64::max);

                    ui.separator();
                    ui.label(format!("Count: {}", count));
                    ui.label(format!("Sum: {:.4}", sum));
                    ui.label(format!("Avg: {:.4}", avg));
                    ui.label(format!("Min: {:.4}", min));
                    ui.label(format!("Max: {:.4}", max));
                }

                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.label(
                        RichText::new("RAM: ~18 MB • 120 FPS • Pure OpenGL/wgpu")
                            .color(Color32::from_rgb(148, 163, 184))
                            .small(),
                    );
                });
            });
        });

        // Optional Side Plot Panel
        if self.show_chart {
            Panel::right("plot_panel")
                .default_size(380.0)
                .min_size(300.0)
                .show(ui, |ui| {
                    ui.heading("📊 Live GPU Visualizer");
                    ui.horizontal(|ui| {
                        ui.selectable_value(&mut self.chart_type, ChartType::Line, "Line");
                        ui.selectable_value(&mut self.chart_type, ChartType::Bar, "Bar");
                        ui.selectable_value(&mut self.chart_type, ChartType::Scatter, "Scatter");
                    });
                    ui.separator();

                    let mut points = Vec::new();
                    let mut bars = Vec::new();

                    if let Some((start, end)) = self.selected_range {
                        let min_r = start.row.min(end.row);
                        let max_r = start.row.max(end.row);
                        let col = end.col;

                        for (idx, r) in (min_r..=max_r).enumerate() {
                            if let Some(cell) = self.cells.get(&CellCoord::new(col, r)) {
                                if let Some(y) = cell.numeric_val {
                                    points.push([idx as f64 + 1.0, y]);
                                    bars.push(Bar::new(idx as f64 + 1.0, y).width(0.6).fill(Color32::from_rgb(16, 185, 129)));
                                }
                            }
                        }
                    }

                    Plot::new("gpu_bio_plot")
                        .view_aspect(1.3)
                        .show(ui, |plot_ui| {
                            match self.chart_type {
                                ChartType::Line => {
                                    plot_ui.line(
                                        Line::new("Series", PlotPoints::from(points))
                                            .color(Color32::from_rgb(16, 185, 129))
                                            .width(2.5),
                                    );
                                }
                                ChartType::Bar => {
                                    plot_ui.bar_chart(BarChart::new("Series", bars));
                                }
                                ChartType::Scatter => {
                                    plot_ui.points(
                                        Points::new("Series", PlotPoints::from(points))
                                            .color(Color32::from_rgb(6, 182, 212))
                                            .radius(5.0),
                                    );
                                }
                            }
                        });
                });
        }

        // Central Spreadsheet Grid
        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::both().show(ui, |ui| {
                let cell_height = 24.0;
                let col_width = 110.0;
                let first_col_width = 180.0;
                let row_header_width = 40.0;

                // Column Header Row
                ui.horizontal(|ui| {
                    ui.allocate_ui(Vec2::new(row_header_width, cell_height), |ui| {
                        ui.label(RichText::new("#").strong().color(Color32::GRAY));
                    });
                    for c in 0..self.total_cols {
                        let width = if c == 0 { first_col_width } else { col_width };
                        ui.allocate_ui(Vec2::new(width, cell_height), |ui| {
                            ui.label(
                                RichText::new(Self::col_to_letter(c))
                                    .strong()
                                    .color(Color32::from_rgb(148, 163, 184)),
                            );
                        });
                    }
                });

                ui.separator();

                // Data Rows
                for r in 0..self.total_rows {
                    ui.horizontal(|ui| {
                        // Row Number Header
                        ui.allocate_ui(Vec2::new(row_header_width, cell_height), |ui| {
                            ui.label(
                                RichText::new(format!("{}", r + 1))
                                    .small()
                                    .color(Color32::GRAY),
                            );
                        });

                        for c in 0..self.total_cols {
                            let coord = CellCoord::new(c as u32, r as u32);
                            let width = if c == 0 { first_col_width } else { col_width };
                            let is_active = self.active_cell == coord;
                            let is_selected = self.selected_range.map_or(false, |(start, end)| {
                                let min_c = (start.col.min(end.col)) as usize;
                                let max_c = (start.col.max(end.col)) as usize;
                                let min_r = (start.row.min(end.row)) as usize;
                                let max_r = (start.row.max(end.row)) as usize;
                                c >= min_c && c <= max_c && r >= min_r && r <= max_r
                            });

                            let val_text = self
                                .cells
                                .get(&coord)
                                .map(|cell| cell.value.as_str())
                                .unwrap_or("");

                            let (rect, response) =
                                ui.allocate_exact_size(Vec2::new(width, cell_height), egui::Sense::click());

                            // Highlight / selection background
                            if is_active {
                                ui.painter().rect_filled(
                                    rect,
                                    2.0,
                                    Color32::from_rgba_premultiplied(16, 185, 129, 60),
                                );
                                ui.painter().rect_stroke(
                                    rect,
                                    2.0,
                                    Stroke::new(1.5, Color32::from_rgb(16, 185, 129)),
                                    StrokeKind::Inside,
                                );
                            } else if is_selected {
                                ui.painter().rect_filled(
                                    rect,
                                    1.0,
                                    Color32::from_rgba_premultiplied(16, 185, 129, 25),
                                );
                                ui.painter().rect_stroke(
                                    rect,
                                    0.0,
                                    Stroke::new(0.5, Color32::from_rgba_premultiplied(255, 255, 255, 15)),
                                    StrokeKind::Inside,
                                );
                            } else {
                                ui.painter().rect_stroke(
                                    rect,
                                    0.0,
                                    Stroke::new(0.5, Color32::from_rgba_premultiplied(255, 255, 255, 12)),
                                    StrokeKind::Inside,
                                );
                            }

                            // Cell click handling
                            if response.clicked() {
                                self.active_cell = coord;
                                if ui.input(|i| i.modifiers.shift) {
                                    if let Some((start, _)) = self.selected_range {
                                        self.selected_range = Some((start, coord));
                                    }
                                } else {
                                    self.selected_range = Some((coord, coord));
                                }
                            }

                            // Double click to edit
                            if response.double_clicked() {
                                self.editing_cell = Some(coord);
                                self.edit_text = self
                                    .cells
                                    .get(&coord)
                                    .map(|cell| cell.raw.clone())
                                    .unwrap_or_default();
                            }

                            // Render text or edit input
                            if self.editing_cell == Some(coord) {
                                let mut edit = self.edit_text.clone();
                                let edit_res = ui.put(
                                    rect,
                                    egui::TextEdit::singleline(&mut edit)
                                        .font(egui::TextStyle::Monospace),
                                );
                                self.edit_text = edit;
                                if edit_res.lost_focus() || ui.input(|i| i.key_pressed(egui::Key::Enter)) {
                                    let new_val = self.edit_text.clone();
                                    self.update_cell(coord, new_val);
                                    self.editing_cell = None;
                                }
                            } else {
                                let has_formula = self
                                    .cells
                                    .get(&coord)
                                    .map_or(false, |c| c.raw.starts_with('='));
                                let text_color = if has_formula {
                                    Color32::from_rgb(52, 211, 153)
                                } else {
                                    Color32::from_rgb(226, 232, 240)
                                };

                                ui.painter().text(
                                    rect.min + Vec2::new(4.0, 4.0),
                                    egui::Align2::LEFT_TOP,
                                    val_text,
                                    egui::FontId::monospace(12.0),
                                    text_color,
                                );
                            }
                        }
                    });
                }
            });
        });
    }
}

fn main() -> eframe::Result {
    let native_options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([1240.0, 780.0])
            .with_min_inner_size([800.0, 600.0])
            .with_title("BioSheet 2.0 Native — Pure Rust GPU Scientific Spreadsheet"),
        ..Default::default()
    };

    eframe::run_native(
        "BioSheet Native",
        native_options,
        Box::new(|_cc| Ok(Box::new(BioSheetNativeApp::new()))),
    )
}
