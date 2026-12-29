import React, { useState } from 'react';
import {
  Download,
  Upload,
  RotateCw,
  Trash2,
  Cpu,
  BookOpen,
  FlaskConical,
  Sun,
  Moon,
  LineChart,
  Save,
  FolderOpen,
  Zap,
} from 'lucide-react';
import { FORMULA_CATALOG } from '../formulas';
import { AppTheme, PrecisionMode, EngineType, SavedFile } from '../types';

interface ToolbarProps {
  savedFiles: SavedFile[];
  onLoadSavedFile: (id: string) => void;
  onDeleteSavedFile: (id: string) => void;
  onSaveCurrentToDevice: () => void;
  onClear: () => void;
  onRecalculate: () => void;
  onOpenChart: () => void;
  onExportCsv: () => void;
  onImportCsv: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportBiosheet: () => void;
  onImportBiosheet: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onInsertFormula: (syntax: string) => void;
  engine: EngineType;
  latencyMs: number;
  theme: AppTheme;
  onToggleTheme: () => void;
  precisionMode: PrecisionMode;
  onTogglePrecision: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  savedFiles,
  onLoadSavedFile,
  onDeleteSavedFile,
  onSaveCurrentToDevice,
  onClear,
  onRecalculate,
  onOpenChart,
  onExportCsv,
  onImportCsv,
  onExportBiosheet,
  onImportBiosheet,
  onInsertFormula,
  engine,
  latencyMs,
  theme,
  onToggleTheme,
  precisionMode,
  onTogglePrecision,
}) => {
  const [showFormulaCatalog, setShowFormulaCatalog] = useState(false);
  const [showSavedFiles, setShowSavedFiles] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const isLight = theme === 'light';
  const categories = ['All', 'Ecology', 'Biochemistry', 'Genetics', 'Biostatistics', 'Pharmacology'];

  const filteredFormulas = selectedCategory === 'All'
    ? FORMULA_CATALOG
    : FORMULA_CATALOG.filter((f) => f.category === selectedCategory);

  return (
    <header
      className={`border-b select-none transition-colors ${
        isLight
          ? 'bg-white border-slate-300 text-slate-800'
          : 'bg-slate-900 border-slate-800 text-slate-200'
      }`}
    >
      {/* Top Brand & Actions Bar */}
      <div className="flex items-center justify-between px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 font-bold tracking-tight text-lg text-emerald-600 dark:text-emerald-400">
            <FlaskConical className="w-5 h-5 text-emerald-500" />
            <span>BioSheet</span>
            <span
              className={`text-xs px-1.5 py-0.5 rounded font-mono border ${
                isLight
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-emerald-950 text-emerald-400 border-emerald-800'
              }`}
            >
              2.0 LAB
            </span>
          </div>

          <div className={`h-4 w-px mx-1 ${isLight ? 'bg-slate-300' : 'bg-slate-700'}`} />

          {/* Saved Files on Device (Upload / Reopen / Delete) */}
          <div className="relative">
            <button
              onClick={() => setShowSavedFiles((s) => !s)}
              className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border transition-colors ${
                showSavedFiles
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : isLight
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
              title="Manage files saved on this device"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-500" />
              <span>Saved Files ({savedFiles.length})</span>
            </button>

            {showSavedFiles && (
              <div
                className={`absolute left-0 mt-1.5 w-72 rounded-md border shadow-xl z-50 overflow-hidden ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                <div
                  className={`flex items-center justify-between px-3 py-2 border-b text-[11px] font-semibold ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <span>Device Files</span>
                  <button
                    onClick={() => {
                      onSaveCurrentToDevice();
                    }}
                    className="text-emerald-500 hover:text-emerald-400 font-medium"
                  >
                    + Save Current
                  </button>
                </div>

                {savedFiles.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[11px] text-slate-500">
                    No saved files yet. Open a <strong>.biosheet</strong> or <strong>.csv</strong> file from your device.
                  </div>
                ) : (
                  <ul className="max-h-64 overflow-y-auto divide-y divide-slate-800/40">
                    {savedFiles.map((file) => (
                      <li
                        key={file.id}
                        className={`flex items-center justify-between px-3 py-2 text-xs transition-colors ${
                          isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                        }`}
                      >
                        <button
                          onClick={() => {
                            onLoadSavedFile(file.id);
                            setShowSavedFiles(false);
                          }}
                          className="flex-1 text-left truncate pr-2"
                          title={`Load ${file.name}`}
                        >
                          <div className="font-medium truncate">{file.name}</div>
                          <div className="text-[10px] text-slate-500 uppercase">
                            {file.format} • {new Date(file.savedAt).toLocaleDateString()}
                          </div>
                        </button>
                        <button
                          onClick={() => onDeleteSavedFile(file.id)}
                          className="p-1 rounded text-slate-500 hover:text-rose-500 hover:bg-rose-500/10"
                          title={`Delete ${file.name} from device`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Quick Scientific Function Insertion Menu */}
          <button
            onClick={() => setShowFormulaCatalog(!showFormulaCatalog)}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border transition-colors ${
              showFormulaCatalog
                ? 'bg-emerald-600 text-white border-emerald-600'
                : isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
            <span>Bio-Formulas</span>
          </button>
        </div>

        {/* Right Action Icons & Engine Status */}
        <div className="flex items-center gap-2">
          {/* Native .biosheet Project Save & Open */}
          <button
            onClick={onExportBiosheet}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded font-medium border transition-colors ${
              isLight
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-sm'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600 shadow-sm'
            }`}
            title="Save complete project as native .biosheet file (preserves formulas & DAG)"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save .biosheet</span>
          </button>

          <label
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border cursor-pointer transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Open an existing .biosheet project file"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-500" />
            <span>Open .biosheet</span>
            <input type="file" accept=".biosheet,.json" onChange={onImportBiosheet} className="hidden" />
          </label>

          {/* Theme Toggle Button */}
          <button
            onClick={onToggleTheme}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Toggle Light / Dark mode"
          >
            {isLight ? (
              <>
                <Moon className="w-3.5 h-3.5 text-indigo-600" />
                <span>Lab Dark</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Paper Clean</span>
              </>
            )}
          </button>

          {/* 21-Digit Precision Quick Toggle */}
          <button
            onClick={onTogglePrecision}
            className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border transition-colors ${
              precisionMode === 'ultra_21'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 font-bold shadow-sm'
                : isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Toggle 21-Digit Ultra Precision (NASA / DNA Subatomic Spec)"
          >
            <Zap className={`w-3.5 h-3.5 ${precisionMode === 'ultra_21' ? 'text-emerald-400 fill-emerald-400' : 'text-slate-400'}`} />
            <span>{precisionMode === 'ultra_21' ? '21-Digits' : '17-Digits'}</span>
          </button>

          {/* CSV File Actions */}
          <label
            className={`flex items-center gap-1 text-xs px-2 py-1.5 rounded border cursor-pointer transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Import CSV"
          >
            <Upload className="w-3 h-3" />
            <span>CSV</span>
            <input type="file" accept=".csv,.tsv" onChange={onImportCsv} className="hidden" />
          </label>

          <button
            onClick={onExportCsv}
            className={`flex items-center gap-1 text-xs px-2 py-1.5 rounded border transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Export CSV"
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>

          <button
            onClick={onOpenChart}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border transition-colors ${
              isLight
                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                : 'bg-emerald-950/60 hover:bg-emerald-900 border-emerald-800 text-emerald-300'
            }`}
            title="Open Scientific Plot Visualizer"
          >
            <LineChart className="w-3.5 h-3.5 text-emerald-500" />
            <span>Plot Curve</span>
          </button>

          <button
            onClick={onRecalculate}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Recalculate Reactive DAG (F9)"
          >
            <RotateCw className="w-3.5 h-3.5 text-blue-500" />
            <span>Recalc (F9)</span>
          </button>

          <button
            onClick={onClear}
            className={`flex items-center gap-1.5 text-xs px-2 py-1.5 rounded border transition-colors ${
              isLight
                ? 'bg-slate-100 hover:bg-rose-50 border-slate-300 hover:border-rose-300 text-slate-600 hover:text-rose-600'
                : 'bg-slate-800 hover:bg-rose-950 border-slate-700 hover:border-rose-800 text-slate-400 hover:text-rose-300'
            }`}
            title="Clear All Cells"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <div className={`h-4 w-px mx-1 ${isLight ? 'bg-slate-300' : 'bg-slate-700'}`} />

          {/* Engine Status Badge */}
          <div
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border font-mono ${
              engine === 'rust_kernel' || engine === 'rust_wasm'
                ? isLight
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                : isLight
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-amber-950/70 text-amber-300 border-amber-800'
            }`}
            title={
              engine === 'rust_kernel'
                ? 'Connected to compiled Rust Neumaier Kernel on localhost:4567'
                : engine === 'rust_wasm'
                ? 'Running real compiled Rust biosheet-core via WebAssembly in your browser'
                : 'Using in-browser client fallback kernel'
            }
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>
              {engine === 'rust_kernel'
                ? 'Rust Core'
                : engine === 'rust_wasm'
                ? 'Rust WASM'
                : 'Client Mode'}
            </span>
            <span className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              ({latencyMs}ms)
            </span>
          </div>
        </div>
      </div>

      {/* Expanded Scientific Formula Catalog Dropdown */}
      {showFormulaCatalog && (
        <div
          className={`border-t border-b p-3 max-h-80 overflow-y-auto transition-colors ${
            isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-800'
          }`}
        >
          <div
            className={`flex items-center gap-2 mb-2 pb-2 border-b ${
              isLight ? 'border-slate-200' : 'border-slate-800'
            }`}
          >
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
              Category:
            </span>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`text-xs px-2 py-0.5 rounded transition-colors ${
                  selectedCategory === cat
                    ? 'bg-emerald-600 text-white font-medium'
                    : isLight
                    ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                    : 'bg-slate-850 hover:bg-slate-800 text-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {filteredFormulas.map((f) => (
              <div
                key={f.name}
                onClick={() => {
                  onInsertFormula(f.example);
                  setShowFormulaCatalog(false);
                }}
                className={`p-2.5 rounded border cursor-pointer transition-all group ${
                  isLight
                    ? 'bg-white hover:bg-emerald-50/50 border-slate-250 hover:border-emerald-500 text-slate-800'
                    : 'bg-slate-900 hover:bg-slate-850 border-slate-800 hover:border-emerald-600/50 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {f.signature}
                  </span>
                  <span
                    className={`text-[10px] px-1 rounded ${
                      isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {f.category}
                  </span>
                </div>
                <p
                  className={`text-[11px] mt-1 line-clamp-1 ${
                    isLight ? 'text-slate-600' : 'text-slate-300'
                  }`}
                >
                  {f.description}
                </p>
                <div
                  className={`text-[10px] font-mono mt-1 px-1.5 py-0.5 rounded ${
                    isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-950 text-slate-400'
                  }`}
                >
                  {f.equation}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
