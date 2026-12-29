import React from 'react';
import { SelectionRange, GridMap, AppTheme, PrecisionMode, EngineType } from '../types';
import { coordToA1 } from '../engineClient';
import { Activity, Zap } from 'lucide-react';

interface StatusBarProps {
  grid: GridMap;
  selectionRange: SelectionRange | null;
  activeCell: string;
  engine: EngineType;
  latencyMs: number;
  theme: AppTheme;
  precisionMode: PrecisionMode;
  onTogglePrecision: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  grid,
  selectionRange,
  activeCell,
  engine,
  latencyMs,
  theme,
  precisionMode,
  onTogglePrecision,
}) => {
  const isLight = theme === 'light';

  // Compute summary stats for currently selected cells
  const selectedNums: number[] = [];

  if (selectionRange) {
    for (let c = selectionRange.startCol; c <= selectionRange.endCol; c++) {
      for (let r = selectionRange.startRow; r <= selectionRange.endRow; r++) {
        const key = coordToA1(c, r);
        const cell = grid[key];
        if (cell?.numericValue !== undefined && !isNaN(cell.numericValue)) {
          selectedNums.push(cell.numericValue);
        }
      }
    }
  }

  const count = selectedNums.length;
  const sum = selectedNums.reduce((a, b) => a + b, 0);
  const mean = count > 0 ? sum / count : 0;
  const min = count > 0 ? Math.min(...selectedNums) : 0;
  const max = count > 0 ? Math.max(...selectedNums) : 0;

  // Format helper based on precision mode
  const formatNum = (val: number): string => {
    if (precisionMode === 'ultra_21') {
      if (Math.abs(val) >= 1e21 || (Math.abs(val) > 0 && Math.abs(val) < 1e-4)) {
        return val.toPrecision(21);
      }
      const s = val.toPrecision(21);
      return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
    }
    if (Math.abs(val) >= 1e15 || (Math.abs(val) > 0 && Math.abs(val) < 1e-4)) {
      return val.toExponential(4);
    }
    return Number.isInteger(val) ? val.toString() : val.toFixed(4).replace(/\.?0+$/, '');
  };

  // Shannon index on selection if multiple positive values
  let shannon: number | null = null;
  if (count > 1) {
    const pos = selectedNums.filter((x) => x > 0);
    const tot = pos.reduce((a, b) => a + b, 0);
    if (tot > 0) {
      shannon = 0;
      for (const p of pos) {
        const pi = p / tot;
        shannon -= pi * Math.log(pi);
      }
    }
  }

  const selectionText = selectionRange
    ? `${coordToA1(selectionRange.startCol, selectionRange.startRow)}:${coordToA1(
        selectionRange.endCol,
        selectionRange.endRow
      )} (${
        (selectionRange.endCol - selectionRange.startCol + 1) *
        (selectionRange.endRow - selectionRange.startRow + 1)
      } cells)`
    : activeCell;

  return (
    <footer
      className={`border-t px-3 py-1.5 flex items-center justify-between text-[11px] font-mono select-none transition-colors ${
        isLight
          ? 'bg-slate-200 border-slate-300 text-slate-700'
          : 'bg-slate-900 border-slate-800 text-slate-400'
      }`}
    >
      {/* Selection Label & Aggregations */}
      <div className="flex items-center gap-3">
        <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-slate-300'}`}>
          {selectionText}
        </span>
        {count > 0 && (
          <div className="flex items-center gap-3">
            <span>
              Count: <strong className={isLight ? 'text-slate-900' : 'text-slate-200'}>{count}</strong>
            </span>
            <span>
              Sum:{' '}
              <strong className={isLight ? 'text-emerald-700' : 'text-emerald-400'}>
                {formatNum(sum)}
              </strong>
            </span>
            <span>
              Average:{' '}
              <strong className={isLight ? 'text-emerald-700' : 'text-emerald-400'}>
                {formatNum(mean)}
              </strong>
            </span>
            <span>
              Min:{' '}
              <strong className={isLight ? 'text-slate-900' : 'text-slate-200'}>
                {formatNum(min)}
              </strong>
            </span>
            <span>
              Max:{' '}
              <strong className={isLight ? 'text-slate-900' : 'text-slate-200'}>
                {formatNum(max)}
              </strong>
            </span>
            {shannon !== null && (
              <span>
                H':{' '}
                <strong className={isLight ? 'text-cyan-700' : 'text-cyan-400'}>
                  {shannon.toFixed(4)}
                </strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Latency & Precision Badge */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={onTogglePrecision}
          className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
            precisionMode === 'ultra_21'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 font-bold shadow-sm'
              : isLight
              ? 'bg-slate-100 hover:bg-slate-50 border-slate-300 text-slate-600'
              : 'bg-slate-800 hover:bg-slate-750 border-slate-700 text-slate-400'
          }`}
          title="Toggle 21-Digit Ultra-Precision Mode (NASA / DNA Subatomic Spec)"
        >
          <Zap className={`w-3 h-3 ${precisionMode === 'ultra_21' ? 'text-emerald-400 fill-emerald-400' : 'text-slate-400'}`} />
          <span>{precisionMode === 'ultra_21' ? '⚡ 21-Digits (Subatomic Spec)' : 'Standard f64 (17-Digits)'}</span>
        </button>

        <span className={isLight ? 'text-slate-400' : 'text-slate-600'}>•</span>

        <div className={`flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-500'}`}>
          <Activity className={`w-3 h-3 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
          <span>
            Kernel:{' '}
            <span className={`font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
              {engine === 'rust_kernel'
                ? 'Rust Daemon'
                : engine === 'rust_wasm'
                ? 'Rust WASM'
                : 'Client Local'}
            </span>
          </span>
          <span>•</span>
          <span>
            Latency:{' '}
            <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-slate-300'}`}>
              {latencyMs} ms
            </span>
          </span>
        </div>
      </div>
    </footer>
  );
};
