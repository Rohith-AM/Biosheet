export interface CellData {
  raw: string;           // The text entered by the user (e.g. "=SHANNON(A1:A10)" or "42.5")
  value: string;         // The displayed string value
  numericValue?: number; // Numeric value if evaluable
  error?: string;        // Error code if any (#CYCLE!, #ERROR!, etc.)
}

export type GridMap = Record<string, CellData>;

export interface SelectionRange {
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
}

export interface FormulaDefinition {
  name: string;
  category: 'Ecology' | 'Biochemistry' | 'Genetics' | 'Biostatistics' | 'Pharmacology' | 'Math';
  signature: string;
  description: string;
  equation: string;
  example: string;
}

export type AppTheme = 'dark' | 'light';

export type PrecisionMode = 'standard_17' | 'ultra_21';

export type EngineType = 'rust_kernel' | 'rust_wasm' | 'local_fallback';

export interface SavedFile {
  id: string;
  name: string;
  format: 'biosheet' | 'csv';
  savedAt: string;
  grid: GridMap;
  precisionMode: PrecisionMode;
}
