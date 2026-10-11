import React, { useState } from 'react';
import {
  Download,
  Upload,
  RotateCw,
  Trash2,
  Cpu,
  BookOpen,
  FlaskConical,
} from 'lucide-react';
import { PRESETS } from '../presets';
import { FORMULA_CATALOG } from '../formulas';

interface ToolbarProps {
  onLoadPreset: (id: string) => void;
  onClear: () => void;
  onRecalculate: () => void;
  onExportCsv: () => void;
  onImportCsv: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onInsertFormula: (syntax: string) => void;
  engine: 'rust_kernel' | 'local_fallback';
  latencyMs: number;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  onLoadPreset,
  onClear,
  onRecalculate,
  onExportCsv,
  onImportCsv,
  onInsertFormula,
  engine,
  latencyMs,
}) => {
  const [showFormulaCatalog, setShowFormulaCatalog] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = ['All', 'Ecology', 'Biochemistry', 'Genetics', 'Biostatistics', 'Pharmacology'];

  const filteredFormulas = selectedCategory === 'All'
    ? FORMULA_CATALOG
    : FORMULA_CATALOG.filter((f) => f.category === selectedCategory);

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-slate-200 select-none">
      {/* Top Brand & Actions Bar */}
      <div className="flex items-center justify-between px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-emerald-400 font-bold tracking-tight text-lg">
            <FlaskConical className="w-5 h-5 text-emerald-400" />
            <span>BioSheet</span>
            <span className="text-xs bg-emerald-950 text-emerald-400 border border-emerald-800 px-1.5 py-0.5 rounded font-mono">
              2.0 LAB
            </span>
          </div>

          <div className="h-4 w-px bg-slate-700 mx-1" />

          {/* Preset Selector */}
          <div className="relative">
            <select
              className="bg-slate-800 hover:bg-slate-750 text-xs text-slate-300 border border-slate-700 rounded px-2.5 py-1.5 cursor-pointer outline-none focus:border-emerald-500 transition-colors"
              onChange={(e) => {
                if (e.target.value) onLoadPreset(e.target.value);
              }}
              defaultValue=""
            >
              <option value="" disabled>
                📂 Load Scientific Dataset...
              </option>
              {PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.category}] {p.title}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Scientific Function Insertion Menu */}
          <button
            onClick={() => setShowFormulaCatalog(!showFormulaCatalog)}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border transition-colors ${
              showFormulaCatalog
                ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
            <span>Bio-Formulas</span>
          </button>
        </div>

        {/* Right Action Icons & Engine Status */}
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-2.5 py-1.5 rounded cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV</span>
            <input type="file" accept=".csv,.tsv" onChange={onImportCsv} className="hidden" />
          </label>

          <button
            onClick={onExportCsv}
            className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-2.5 py-1.5 rounded transition-colors"
            title="Export CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={onRecalculate}
            className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-2.5 py-1.5 rounded transition-colors"
            title="Recalculate Reactive DAG (F9)"
          >
            <RotateCw className="w-3.5 h-3.5 text-blue-400" />
            <span>Recalc (F9)</span>
          </button>

          <button
            onClick={onClear}
            className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300 border border-slate-700 hover:border-rose-800 px-2.5 py-1.5 rounded transition-colors"
            title="Clear All Cells"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-700 mx-1" />

          {/* Engine Status Badge */}
          <div
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border font-mono ${
              engine === 'rust_kernel'
                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                : 'bg-amber-950/70 text-amber-300 border-amber-800'
            }`}
            title={
              engine === 'rust_kernel'
                ? 'Connected to compiled Rust Neumaier Kernel on localhost:4567'
                : 'Using in-browser client fallback kernel'
            }
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{engine === 'rust_kernel' ? 'Rust Core' : 'Client Mode'}</span>
            <span className="text-[10px] text-slate-400">({latencyMs}ms)</span>
          </div>
        </div>
      </div>

      {/* Expanded Scientific Formula Catalog Dropdown */}
      {showFormulaCatalog && (
        <div className="bg-slate-950 border-t border-b border-slate-800 p-3 max-h-80 overflow-y-auto">
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-slate-800">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
              Category:
            </span>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`text-xs px-2 py-0.5 rounded transition-colors ${
                  selectedCategory === cat
                    ? 'bg-emerald-600 text-white font-medium'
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
                className="p-2.5 rounded bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-emerald-600/50 cursor-pointer transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-400 group-hover:text-emerald-300">
                    {f.signature}
                  </span>
                  <span className="text-[10px] px-1 rounded bg-slate-800 text-slate-400">
                    {f.category}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-1 line-clamp-1">{f.description}</p>
                <div className="text-[10px] font-mono text-slate-400 mt-1 bg-slate-950 px-1.5 py-0.5 rounded">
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
